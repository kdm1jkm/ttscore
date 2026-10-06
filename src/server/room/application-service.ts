import { randomInt } from "node:crypto";
import type { MatchFormat } from "../../domain/match/format.ts";
import { scoringRuleForFormat } from "../../domain/match/rules.ts";
import {
  isServeSide,
  oppositeServeSide,
  type ServeSide,
} from "../../domain/match/serve.ts";
import type { ScoringRule } from "../../domain/match/types.ts";
import {
  type RoomOwnership,
  roomOwnershipSchema,
} from "../../domain/resource/ownership.ts";
import { canEditRoom } from "../../domain/room/access.ts";
import {
  isLatestRoomDocument,
  parseRoomDocument,
  type RoomDocument,
  type RoomDocumentLatest,
  roomScheduleKind,
} from "../../domain/room/document.ts";
import {
  decodeStoredRoomDocument,
  encodeStoredRoomDocument,
  roomScoreState,
} from "../../domain/room/document-codec.ts";
import type {
  RoomRealtimeChange,
  RoomRealtimeLiveEvent,
  RoomRealtimeSnapshot,
} from "../../domain/room/events.ts";
import {
  clampSkillLevel,
  defaultHandicapSettings,
  normalizeHandicapSettings,
} from "../../domain/room/handicap.ts";
import type {
  ChangeMatchDraftScoreInput,
  MatchDraftSaveResult,
  MatchSetServerInput,
  SaveMatchDraftInput,
  SelectMatchSetWinnerInput,
} from "../../domain/room/match-results.ts";
import type { MemberMoveDirection } from "../../domain/room/member-order.ts";
import { roomMessages } from "../../domain/room/messages.ts";
import { roomCreateValues } from "../../domain/room/model.ts";
import {
  affiliationInput,
  displayNameInput,
  scheduleMemberCountMessage,
} from "../../domain/room/rules.ts";
import { generateRoundRobin } from "../../domain/room/schedule/round-robin.ts";
import {
  createSingleEliminationBracket,
  scheduledSingleEliminationMatches,
} from "../../domain/room/schedule.ts";
import {
  applyScoreOperation,
  normalizeScoreOperation,
  projectScoreSets,
  type ScoreOperation,
  scoreOperationsEqual,
} from "../../domain/room/score-crdt.ts";
import {
  activeDraftSetIndex,
  clampDraftIndex,
  sanitizeDraftSets,
} from "../../domain/room/scoring.ts";
import type {
  HandicapSettings,
  RoomPhase,
  RoomShareUrls,
  RoomSnapshot,
} from "../../domain/room/types.ts";
import type { RoomRealtimePublisher } from "../data/realtime/composition.ts";
import {
  createUuidV7Bytes,
  createUuidV7String,
  isUuidV7Base64Url,
  isUuidV7String,
  uuidBytesToBase64Url,
  uuidBytesToString,
} from "../ids.ts";
import {
  RoomAccessCodeConflictError,
  type RoomDocumentStore,
  type RoomRecord,
} from "./document-store.ts";
import {
  assertDetailedScoreMode,
  assertDraftMode,
  currentMatchDraftSaveResult,
  effectiveDraftSets,
  effectiveMatchSets,
  ensureSetSlot,
  persistedPlayerSnapshot,
  persistMatchDraftDecision,
  randomServeSide,
} from "./match-mutation.ts";
import {
  type LoadedRoom,
  projectRoomRealtimeSnapshot,
  projectRoomSnapshot,
} from "./snapshot-projector.ts";

const maximumCasAttempts = 8;
const maximumRoomCreateAttempts = 8;
const defaultPublicationBudgetMs = 500;
type RoomDocumentMatch = RoomDocument["matches"][number];
type PublicationTimer = {
  clearTimeout: (timer: unknown) => void;
  setTimeout: (callback: () => void, delayMs: number) => unknown;
};
const defaultPublicationTimer: PublicationTimer = {
  clearTimeout: (timer) =>
    globalThis.clearTimeout(timer as ReturnType<typeof globalThis.setTimeout>),
  setTimeout: (callback, delayMs) => globalThis.setTimeout(callback, delayMs),
};

type CompetitionPhaseInvalidator = (
  invalidation: { readonly competitionId: string },
  options?: { readonly signal?: AbortSignal },
) => Promise<void>;

type RoomApplicationServiceDependencies = {
  clearTimeout?: PublicationTimer["clearTimeout"];
  competitionPhaseInvalidator?: CompetitionPhaseInvalidator;
  createUuid?: () => string;
  createMutationId?: () => string;
  createRoomAccessCode?: () => string;
  createRoomId?: () => string;
  now?: () => Date;
  publicationBudgetMs?: number;
  publisher?: RoomRealtimePublisher;
  randomInt?: (exclusiveMax: number) => number;
  setTimeout?: PublicationTimer["setTimeout"];
};

export type RoomCreationMemberInput = {
  displayName: string;
  skillLevel: number;
};

export type RoomCreationInput = {
  name: string;
  matchFormat?: MatchFormat;
  scoringRule?: ScoringRule;
  detailedScoreEnabled?: boolean;
  handicap?: HandicapSettings;
  scheduleKind?: "round_robin" | "single_elimination";
  ownership?: RoomOwnership;
  members?: RoomCreationMemberInput[];
  scheduleVariant?: number;
  shuffleEnabled?: boolean;
};

/*
 * RoomCreationInput intentionally supports both the public standalone flow
 * and the competition-owned setup path. The latter still uses the dedicated
 * record factory above so its parent metadata remains immutable.
 */

export type RoomMutationResult = {
  changed: boolean;
  realtime: RoomRealtimeDelivery;
  revision: number;
};

export type RoomRealtimeDeliveryStatus = "failed" | "sent" | "skipped";

export type RoomRealtimeDelivery = {
  authoritative: RoomRealtimeDeliveryStatus;
  provisional: RoomRealtimeDeliveryStatus;
};

export type RoomWriteTarget = {
  realtimeKey: string;
  roomCodes: string[];
};

type MatchDraftSaveValue =
  | Omit<
      Extract<MatchDraftSaveResult, { kind: "draft" | "final" }>,
      "revision" | "snapshot"
    >
  | Omit<
      Extract<MatchDraftSaveResult, { kind: "clear" }>,
      "revision" | "snapshot"
    >;

type MutationOutcome<Value> =
  | {
      changed: true;
      change: RoomRealtimeChange;
      value: Value;
    }
  | {
      changed: false;
      value: Value;
    };

export class RoomApplicationService {
  private readonly store: RoomDocumentStore;
  private readonly publisher: RoomRealtimePublisher;
  private readonly dependencies: RoomApplicationServiceDependencies;

  constructor(
    store: RoomDocumentStore,
    dependencies: RoomApplicationServiceDependencies = {},
  ) {
    this.store = store;
    this.dependencies = dependencies;
    this.publisher = dependencies.publisher ?? noopRoomRealtimePublisher;
  }

  async createRoom(input: RoomCreationInput) {
    const matchFormat = input.matchFormat ?? "FT2";
    const members =
      input.members === undefined
        ? []
        : input.members.map((member) => {
            const inputName = displayNameInput(member.displayName);
            if (!inputName.ok) {
              throw new Error(inputName.message);
            }
            return {
              id: this.createUuid(),
              displayName: inputName.displayName,
              skillLevel: clampSkillLevel(member.skillLevel),
            };
          });
    if (input.members !== undefined && members.length < 2) {
      throw new Error(scheduleMemberCountMessage());
    }
    const memberIds = members.map((member) => member.id);
    const scheduledMemberIds =
      input.shuffleEnabled === true
        ? shuffledIds(memberIds, this.dependencies.randomInt ?? randomInt)
        : memberIds;
    const membersById = new Map(members.map((member) => [member.id, member]));
    const matches =
      input.members === undefined
        ? []
        : generateRoundRobin(scheduledMemberIds, input.scheduleVariant).map(
            (match) => ({
              id: this.createUuid(),
              roundIndex: match.roundIndex,
              sequenceIndex: match.sequenceIndex,
              playerA: persistedPlayerSnapshot(
                membersById.get(match.playerAId),
              ),
              playerB: persistedPlayerSnapshot(
                membersById.get(match.playerBId),
              ),
              status: "scheduled" as const,
            }),
          );
    const phase: RoomPhase = matches.length > 0 ? "league" : "setup";
    const values = roomCreateValues({
      ...input,
      date: this.now(),
      handicap: input.handicap ?? defaultHandicapSettings(),
      matchFormat,
      scoringRule: input.scoringRule ?? scoringRuleForFormat(matchFormat),
    });
    const scheduleKind = input.scheduleKind ?? "round_robin";
    const ownership = roomOwnershipSchema.parse(
      input.ownership ?? { ownershipMode: "standalone" },
    );
    const document = parseRoomDocument({
      room: {
        name: values.name,
        matchFormat: values.matchFormat,
        phase,
        archived: false,
        pointRule: pointRuleFromScoringRule(
          JSON.parse(values.scoringRuleJson) as ScoringRule,
        ),
        handicap: normalizeHandicapSettings({
          enabled: values.handicapEnabled === 1,
          formula: values.handicapFormula,
          maxHandicap: values.maxHandicap,
        }),
        scoreMode:
          values.detailedScoreEnabled === 1 ? "detailed" : "winner_only",
      },
      members,
      matches,
      scheduleKind,
      ownership,
    });
    const stored = encodeStoredRoomDocument(document);

    for (let attempt = 0; attempt < maximumRoomCreateAttempts; attempt += 1) {
      const editCode = this.createRoomAccessCode();
      const viewCode = this.createRoomAccessCode();
      if (editCode === viewCode) {
        continue;
      }
      try {
        await this.store.insert({
          accessCodes: [
            { code: editCode, mode: "edit" },
            { code: viewCode, mode: "view" },
          ],
          data: stored.data,
          metadata: stored.metadata,
          roomId: this.createRoomId(),
        });
        return editCode;
      } catch (error) {
        if (error instanceof RoomAccessCodeConflictError) {
          continue;
        }
        throw error;
      }
    }

    throw new Error("공유 코드를 만들지 못했습니다. 다시 시도해 주세요.");
  }

  async findRoom(roomCode: string): Promise<LoadedRoom | null> {
    const access = await this.resolveAccessCode(roomCode);
    if (!access) {
      return null;
    }
    const record = await this.store.find(access.roomId);
    return record
      ? {
          access: access.mode,
          code: access.code,
          document: decodeStoredRoomDocument(storedDocumentFrom(record))
            .document,
          realtimeKey: access.roomId,
          record,
        }
      : null;
  }

  async loadRoomSnapshot(
    roomCode: string,
    origin = "",
  ): Promise<RoomSnapshot | null> {
    const loaded = await this.findRoom(roomCode);
    if (!loaded) {
      return null;
    }
    const shareUrls =
      loaded.access === "edit"
        ? roomShareUrls(
            await this.store.findAccessCodes(loaded.record.roomId),
            origin,
          )
        : undefined;
    return projectRoomSnapshot({ ...loaded, origin, shareUrls });
  }

  async requireRoomWriteTarget(roomCode: string): Promise<RoomWriteTarget> {
    const access = await this.resolveAccessCode(roomCode);
    if (!access) {
      throw new Error("경기방을 찾을 수 없습니다.");
    }
    if (!canEditRoom(access.mode)) {
      throw new Error(roomMessages.readOnlyAccess);
    }
    const accessCodes = await this.store.findAccessCodes(access.roomId);
    return {
      realtimeKey: access.roomId,
      roomCodes: accessCodes.map((accessCode) => accessCode.code),
    };
  }

  async addMember(
    roomCode: string,
    displayName: string,
    skillLevel = 10,
    affiliation?: string,
  ) {
    const input = displayNameInput(displayName);
    if (!input.ok) {
      throw new Error(input.message);
    }
    const normalizedAffiliation = affiliationInput(affiliation).affiliation;
    const memberId = this.createUuid();

    return this.mutateRoom(roomCode, (document) => {
      assertParticipantSetupEditable(document);
      const member = {
        id: memberId,
        displayName: input.displayName,
        skillLevel: clampSkillLevel(skillLevel),
        ...(normalizedAffiliation
          ? { affiliation: normalizedAffiliation }
          : {}),
      };
      document.members.push(member);
      return changed(undefined, { kind: "member.added", member });
    });
  }

  async deleteMember(roomCode: string, memberId: string) {
    requireMemberId(memberId);
    return this.mutateRoom(roomCode, (document) => {
      assertParticipantSetupEditable(document);
      const index = document.members.findIndex(
        (member) => member.id === memberId,
      );
      if (index < 0) {
        throw new Error(roomMessages.memberNotFound);
      }
      document.members.splice(index, 1);
      return changed(undefined, { kind: "member.removed", memberId });
    });
  }

  async moveMember(
    roomCode: string,
    memberId: string,
    direction: MemberMoveDirection,
  ) {
    requireMemberId(memberId);
    return this.mutateRoom(roomCode, (document) => {
      assertParticipantSetupEditable(document);
      const index = document.members.findIndex(
        (member) => member.id === memberId,
      );
      if (index < 0) {
        throw new Error(roomMessages.memberNotFound);
      }
      const target = direction === "up" ? index - 1 : index + 1;
      if (!document.members[target]) {
        return unchanged(undefined);
      }
      [document.members[index], document.members[target]] = [
        document.members[target],
        document.members[index],
      ];
      return changed(undefined, {
        kind: "members.reordered",
        memberIds: document.members.map((member) => member.id),
      });
    });
  }

  async shuffleMembers(roomCode: string) {
    let fixedOrder: string[] | undefined;
    return this.mutateRoom(roomCode, (document) => {
      assertParticipantSetupEditable(document);
      if (document.members.length < 2) {
        return unchanged(undefined);
      }
      fixedOrder ??= shuffledIds(
        document.members.map((member) => member.id),
        this.dependencies.randomInt ?? randomInt,
      );
      const byId = new Map(
        document.members.map((member) => [member.id, member]),
      );
      if (
        fixedOrder.length !== document.members.length ||
        fixedOrder.some((id) => !byId.has(id))
      ) {
        throw new Error(roomMessages.participantSetupClosed);
      }
      document.members = fixedOrder.map((id) => {
        const member = byId.get(id);
        if (!member) {
          throw new Error(roomMessages.participantSetupClosed);
        }
        return member;
      });
      return changed(undefined, {
        kind: "members.reordered",
        memberIds: document.members.map((member) => member.id),
      });
    });
  }
  async updateMemberSkillLevel(
    roomCode: string,
    memberId: string,
    skillLevel: number,
  ) {
    requireMemberId(memberId);
    return this.mutateRoom(roomCode, (document) => {
      assertParticipantSetupEditable(document);
      const member = document.members.find(
        (candidate) => candidate.id === memberId,
      );
      if (!member) {
        throw new Error(roomMessages.memberNotFound);
      }
      member.skillLevel = clampSkillLevel(skillLevel);
      return changed(undefined, {
        kind: "member.skill-updated",
        memberId,
        skillLevel: member.skillLevel,
      });
    });
  }

  async updateRoomMatchFormat(
    roomCode: string,
    input: { matchFormat: MatchFormat; scoringRule: ScoringRule },
  ) {
    return this.mutateRoom(roomCode, (document) => {
      assertRoomOpen(document);
      if (document.matches.length > 0) {
        return unchanged(undefined);
      }
      document.room.matchFormat = input.matchFormat;
      document.room.pointRule = pointRuleFromScoringRule(input.scoringRule);
      return changed(undefined, {
        kind: "room.match-format-updated",
        matchFormat: document.room.matchFormat,
        pointRule: document.room.pointRule,
      });
    });
  }

  async updateRoomHandicapSettings(roomCode: string, input: HandicapSettings) {
    const handicap = normalizeHandicapSettings(input);
    return this.mutateRoom(roomCode, (document) => {
      assertRoomOpen(document);
      if (document.matches.length > 0) {
        return unchanged(undefined);
      }
      document.room.handicap = handicap;
      return changed(undefined, {
        handicap: document.room.handicap,
        kind: "room.handicap-updated",
      });
    });
  }

  async updateRoomDetailedScoreSetting(
    roomCode: string,
    detailedScoreEnabled: boolean,
  ) {
    return this.mutateRoom(roomCode, (document) => {
      assertRoomOpen(document);
      if (document.matches.length > 0) {
        return unchanged(undefined);
      }
      document.room.scoreMode = detailedScoreEnabled
        ? "detailed"
        : "winner_only";
      return changed(undefined, {
        kind: "room.score-mode-updated",
        scoreMode: document.room.scoreMode,
      });
    });
  }

  async generateSchedule(
    roomCode: string,
    input: { scheduleVariant?: number; shuffleEnabled?: boolean } = {},
  ) {
    let preparedMatches: RoomDocumentMatch[] | undefined;
    let preparedBracket: RoomDocumentLatest["bracket"] | undefined;
    let preparedSourceMemberIds: string[] | undefined;
    let preparedMemberIds: string[] | undefined;
    return this.mutateRoom(roomCode, (document) => {
      assertRoomOpen(document);
      if (document.matches.length > 0) {
        throw new Error(roomMessages.duplicateSchedule);
      }
      if (document.members.length < 2) {
        throw new Error(scheduleMemberCountMessage());
      }
      const currentMemberIds = document.members.map((member) => member.id);
      preparedSourceMemberIds ??= currentMemberIds;
      if (
        preparedSourceMemberIds.length !== currentMemberIds.length ||
        preparedSourceMemberIds.some(
          (id, index) => id !== currentMemberIds[index],
        )
      ) {
        throw new Error(roomMessages.participantSetupClosed);
      }
      const membersById = new Map(
        document.members.map((member) => [member.id, member]),
      );
      preparedMemberIds ??=
        input.shuffleEnabled === true
          ? shuffledIds(
              preparedSourceMemberIds,
              this.dependencies.randomInt ?? randomInt,
            )
          : preparedSourceMemberIds;
      if (
        preparedMatches === undefined &&
        roomScheduleKind(document) === "single_elimination"
      ) {
        if (!isLatestRoomDocument(document)) {
          throw new Error("최신 토너먼트 경기방 문서가 필요합니다.");
        }
        const bracket = createSingleEliminationBracket(preparedMemberIds);
        const matchIds = bracket.matches.map((match) => ({
          key: match.key,
          id: this.createUuid(),
        }));
        preparedBracket = {
          slotCount: bracket.slotCount,
          participantIds: [...bracket.participantIds],
          matchIds,
        };
        const matchIdByKey = new Map(
          matchIds.map((entry) => [entry.key, entry.id]),
        );
        preparedMatches = scheduledSingleEliminationMatches(bracket).map(
          (match, index) => {
            const playerA = membersById.get(match.playerAId ?? "");
            const playerB = membersById.get(match.playerBId ?? "");
            return {
              id: matchIdByKey.get(match.key) ?? this.createUuid(),
              roundIndex: match.roundIndex,
              sequenceIndex: index + 1,
              playerA: persistedPlayerSnapshot(playerA),
              playerB: persistedPlayerSnapshot(playerB),
              status: "scheduled" as const,
            };
          },
        );
        document.bracket = structuredClone(preparedBracket);
      } else if (preparedMatches === undefined) {
        preparedMatches = generateRoundRobin(
          preparedMemberIds,
          input.scheduleVariant,
        ).map((match) => {
          return {
            id: this.createUuid(),
            roundIndex: match.roundIndex,
            sequenceIndex: match.sequenceIndex,
            playerA: persistedPlayerSnapshot(membersById.get(match.playerAId)),
            playerB: persistedPlayerSnapshot(membersById.get(match.playerBId)),
            status: "scheduled" as const,
          };
        });
      } else if (
        roomScheduleKind(document) === "single_elimination" &&
        isLatestRoomDocument(document) &&
        preparedBracket
      ) {
        document.bracket = structuredClone(preparedBracket);
      }
      document.matches = structuredClone(preparedMatches);
      document.room.phase = "league";
      return changed(undefined, {
        kind: "schedule.generated",
        matches: structuredClone(document.matches),
        phase: "league",
        ...(roomScheduleKind(document) === "single_elimination"
          ? { scheduleKind: "single_elimination" as const }
          : {}),
      });
    });
  }

  async completeRoom(roomCode: string) {
    return this.mutateRoom(roomCode, (document) => {
      assertRoomOpen(document);
      document.room.phase = "completed";
      return changed(undefined, { kind: "room.completed", phase: "completed" });
    });
  }

  async saveMatchDraft(roomCode: string, input: SaveMatchDraftInput) {
    if ("operation" in input) {
      if (input.matchId !== input.operation.matchId)
        throw new Error(roomMessages.matchNotFound);
      return this.approveScoreOperation(
        roomCode,
        input.operation,
        input.initialServers,
      );
    }
    const updatedAt = this.now().toISOString();
    return this.mutateMatch(roomCode, input.matchId, (document, match) => {
      if (document.room.scoreMode === "detailed")
        throw new Error(
          "최신 상태를 다시 조회해 주세요. 상세 점수는 증감 연산으로 저장해야 합니다.",
        );
      assertDraftMode(document, input.sets);
      return persistMatchDraftDecision({
        activeSetIndex: input.activeSetIndex,
        document,
        match,
        roomCode,
        sets: sanitizeDraftSets(input.sets, effectiveScoringRule(document)),
        updatedAt,
      });
    });
  }

  async changeMatchDraftScore(
    roomCode: string,
    input: ChangeMatchDraftScoreInput,
  ) {
    return this.approveScoreOperation(roomCode, input);
  }

  private async approveScoreOperation(
    roomCode: string,
    input: ScoreOperation,
    initialServers?: Array<{ setIndex: number; initialServer: ServeSide }>,
  ): Promise<MatchDraftSaveResult> {
    const operation = normalizeScoreOperation(input);
    const updatedAt = this.now().toISOString();
    const selectedServers: Record<number, ServeSide> = {};
    const result = await this.mutateRoom(
      roomCode,
      (document) => {
        const state = roomScoreState(document);
        const approved = state.operations[operation.id];
        if (approved && !scoreOperationsEqual(approved, operation))
          throw new Error(
            "같은 점수 연산 ID에 다른 내용을 사용할 수 없습니다.",
          );
        const match = document.matches.find(
          (candidate) => candidate.id === operation.matchId,
        );
        if (!match) throw new Error(roomMessages.matchNotFound);
        if (approved)
          return unchanged(
            currentMatchDraftSaveResult({ match, roomCode, updatedAt }),
          );
        assertRoomOpen(document);
        assertDetailedScoreMode(document);
        const rule = effectiveScoringRule(document);
        if (
          state.matches[match.id]?.generation !== operation.generation ||
          operation.changes.some((change) => change.setIndex >= rule.bestOfSets)
        )
          throw new Error(
            "점수 대상이 올바르지 않습니다. 최신 상태를 다시 조회해 주세요.",
          );
        if (
          initialServers?.some(
            (entry) =>
              !Number.isInteger(entry.setIndex) ||
              entry.setIndex < 0 ||
              entry.setIndex >= rule.bestOfSets ||
              !isServeSide(entry.initialServer),
          ) ||
          (initialServers &&
            new Set(initialServers.map((entry) => entry.setIndex)).size !==
              initialServers.length)
        )
          throw new Error("서브 변경 요청이 올바르지 않습니다.");
        document.scoreState = applyScoreOperation(state, operation);
        const currentSets = effectiveDraftSets(match);
        for (const entry of initialServers ?? []) {
          ensureSetSlot(currentSets, entry.setIndex);
          currentSets[entry.setIndex] = {
            ...currentSets[entry.setIndex],
            initialServer: entry.initialServer,
          };
        }
        const sets = projectScoreSets(
          document.scoreState,
          match.id,
          currentSets,
        );
        for (const change of operation.changes) {
          if (!isServeSide(sets[change.setIndex]?.initialServer)) {
            selectedServers[change.setIndex] ??= randomServeSide(
              this.dependencies.randomInt ?? randomInt,
            );
            sets[change.setIndex] = {
              ...sets[change.setIndex],
              initialServer: selectedServers[change.setIndex],
            };
          }
        }
        const outcome = persistMatchDraftDecision({
          activeSetIndex: activeDraftSetIndex(sets, rule),
          document,
          match,
          roomCode,
          sets,
          updatedAt,
        });
        return changed(outcome.value, { kind: "score.changed", operation });
      },
      operation.id,
    );
    const realtimeWarning = realtimeDeliveryWarning(result.realtime);
    return {
      ...result.value,
      revision: result.revision,
      snapshot: result.snapshot,
      ...(realtimeWarning ? { realtimeWarning } : {}),
    };
  }

  async selectMatchSetWinner(
    roomCode: string,
    input: SelectMatchSetWinnerInput,
  ) {
    const updatedAt = this.now().toISOString();
    return this.mutateMatch(roomCode, input.matchId, (document, match) => {
      if (document.room.scoreMode === "detailed") {
        throw new Error("세트 세부 점수를 기록하는 방입니다.");
      }
      const setIndex = clampDraftIndex(
        input.setIndex,
        effectiveScoringRule(document).bestOfSets,
      );
      const sets = structuredClone(effectiveMatchSets(match)).slice(
        0,
        effectiveScoringRule(document).bestOfSets,
      );
      while (sets.length <= setIndex) {
        sets.push({});
      }
      sets[setIndex] = { winner: input.winner };
      return persistMatchDraftDecision({
        activeSetIndex: Math.min(
          setIndex + 1,
          effectiveScoringRule(document).bestOfSets - 1,
        ),
        document,
        match,
        roomCode,
        sets,
        updatedAt,
      });
    });
  }

  async ensureMatchSetInitialServer(
    roomCode: string,
    input: MatchSetServerInput,
  ) {
    const updatedAt = this.now().toISOString();
    let selectedServer: ServeSide | undefined;
    return this.mutateMatch(roomCode, input.matchId, (document, match) => {
      assertDetailedScoreMode(document);
      if (match.status === "completed" || match.status === "corrected") {
        return unchanged(
          currentMatchDraftSaveResult({ match, roomCode, updatedAt }),
        );
      }
      const scoringRule = effectiveScoringRule(document);
      document.scoreState = roomScoreState(document);
      const setIndex = clampDraftIndex(input.setIndex, scoringRule.bestOfSets);
      const currentSets = effectiveDraftSets(match);
      ensureSetSlot(currentSets, setIndex);
      const sets = projectScoreSets(document.scoreState, match.id, currentSets);
      const currentSet = sets[setIndex] ?? {};
      if (isServeSide(currentSet.initialServer)) {
        return unchanged(
          currentMatchDraftSaveResult({ match, roomCode, updatedAt }),
        );
      }

      selectedServer ??= randomServeSide(
        this.dependencies.randomInt ?? randomInt,
      );
      ensureSetSlot(sets, setIndex);
      sets[setIndex] = {
        ...currentSet,
        initialServer: selectedServer,
      };
      return persistMatchDraftDecision({
        activeSetIndex: setIndex,
        document,
        match,
        roomCode,
        sets,
        updatedAt,
      });
    });
  }

  async swapMatchSetServer(roomCode: string, input: MatchSetServerInput) {
    const updatedAt = this.now().toISOString();
    let selectedServer: ServeSide | undefined;
    return this.mutateMatch(roomCode, input.matchId, (document, match) => {
      assertDetailedScoreMode(document);
      const scoringRule = effectiveScoringRule(document);
      document.scoreState = roomScoreState(document);
      const setIndex = clampDraftIndex(input.setIndex, scoringRule.bestOfSets);
      const currentSets = effectiveDraftSets(match);
      ensureSetSlot(currentSets, setIndex);
      const sets = projectScoreSets(document.scoreState, match.id, currentSets);
      const currentSet = sets[setIndex] ?? {};
      let currentServer: ServeSide;
      if (isServeSide(currentSet.initialServer)) {
        currentServer = currentSet.initialServer;
      } else {
        selectedServer ??= randomServeSide(
          this.dependencies.randomInt ?? randomInt,
        );
        currentServer = selectedServer;
      }
      ensureSetSlot(sets, setIndex);
      sets[setIndex] = {
        ...currentSet,
        initialServer: oppositeServeSide(currentServer),
      };
      return persistMatchDraftDecision({
        activeSetIndex: setIndex,
        document,
        match,
        roomCode,
        sets,
        updatedAt,
      });
    });
  }

  private async mutateMatch(
    roomCode: string,
    matchId: string,
    mutate: (
      document: RoomDocument,
      match: RoomDocumentMatch,
    ) => MutationOutcome<MatchDraftSaveValue>,
    preferredMutationId?: string,
  ): Promise<MatchDraftSaveResult> {
    if (!isUuidV7String(matchId)) {
      throw new Error(roomMessages.matchNotFound);
    }
    const result = await this.mutateRoom(
      roomCode,
      (document) => {
        assertRoomOpen(document);
        const match = document.matches.find(
          (candidate) => candidate.id === matchId,
        );
        if (!match) {
          throw new Error(roomMessages.matchNotFound);
        }
        return mutate(document, match);
      },
      preferredMutationId,
    );
    const realtimeWarning = realtimeDeliveryWarning(result.realtime);
    return {
      ...result.value,
      ...(realtimeWarning ? { realtimeWarning } : {}),
      revision: result.revision,
      snapshot: result.snapshot,
    } as MatchDraftSaveResult;
  }

  private async mutateRoom<Value>(
    roomCode: string,
    mutate: (document: RoomDocument) => MutationOutcome<Value>,
    preferredMutationId?: string,
  ): Promise<
    RoomMutationResult & { value: Value; snapshot: RoomRealtimeSnapshot }
  > {
    const target = await this.requireRoomWriteTarget(roomCode);
    const roomId = target.realtimeKey;
    let publicationBudget:
      | { readonly controller: AbortController; readonly timeout: unknown }
      | undefined;

    try {
      for (let attempt = 0; attempt < maximumCasAttempts; attempt += 1) {
        const current = await this.store.find(roomId);
        if (!current) {
          throw new Error("경기방을 찾을 수 없습니다.");
        }
        const decoded = decodeStoredRoomDocument(storedDocumentFrom(current));
        const document = structuredClone(decoded.document);
        const outcome = mutate(document);
        if (!outcome.changed) {
          return {
            changed: false,
            realtime: {
              authoritative: "skipped",
              provisional: "skipped",
            },
            revision: current.revision,
            snapshot: projectRoomRealtimeSnapshot({
              document: decoded.document,
              realtimeKey: target.realtimeKey,
              record: current,
            }),
            value: outcome.value,
          };
        }
        if (!publicationBudget) {
          const controller = new AbortController();
          const setTimeout =
            this.dependencies.setTimeout ?? defaultPublicationTimer.setTimeout;
          publicationBudget = {
            controller,
            timeout: setTimeout(
              () => controller.abort(),
              this.dependencies.publicationBudgetMs ??
                defaultPublicationBudgetMs,
            ),
          };
        }
        document.scoreState = roomScoreState(document);
        const validated = encodeStoredRoomDocument(
          parseRoomDocument(document),
          decoded.source,
        );
        const mutationId = preferredMutationId ?? this.createMutationId();
        const provisionalStatus = await publishRoomRealtimeEvent(
          this.publisher,
          {
            baseRevision: current.revision,
            change: outcome.change,
            mutationId,
            roomCode: target.realtimeKey,
            status: "provisional",
          },
          publicationBudget.controller.signal,
        );
        if (provisionalStatus === "failed") {
          await publishRoomRealtimeEvent(
            this.publisher,
            {
              baseRevision: current.revision,
              mutationId,
              reason: "broadcast-failed",
              roomCode: target.realtimeKey,
              status: "rejected",
            },
            publicationBudget.controller.signal,
          );
        }

        let saved: RoomRecord | null;
        try {
          saved = await this.store.replace(
            roomId,
            target.realtimeKey,
            current.revision,
            validated,
          );
        } catch (error) {
          await publishRoomRealtimeEvent(
            this.publisher,
            {
              baseRevision: current.revision,
              mutationId,
              reason: "storage-failed",
              roomCode: target.realtimeKey,
              status: "rejected",
            },
            publicationBudget.controller.signal,
          );
          throw error;
        }
        if (saved) {
          const savedDocument = decodeStoredRoomDocument(
            storedDocumentFrom(saved),
          ).document;
          const snapshot = projectRoomRealtimeSnapshot({
            document: savedDocument,
            realtimeKey: target.realtimeKey,
            record: saved,
          });
          const authoritativePublication = publishRoomRealtimeEvent(
            this.publisher,
            {
              mutationId,
              revision: saved.revision,
              roomCode: target.realtimeKey,
              snapshot,
              status: "authoritative",
            },
            publicationBudget.controller.signal,
          );
          const competitionPhaseInvalidator =
            this.dependencies.competitionPhaseInvalidator;
          const competitionId =
            (saved.metadata.schemaVersion === 4 ||
              saved.metadata.schemaVersion === 5) &&
            saved.metadata.ownershipMode === "competition_owned"
              ? saved.metadata.ownerCompetitionId
              : null;
          const publicationSignal = publicationBudget.controller.signal;
          const competitionInvalidation =
            current.metadata.phase !== saved.metadata.phase &&
            competitionId !== null &&
            competitionPhaseInvalidator
              ? Promise.resolve()
                  .then(() =>
                    competitionPhaseInvalidator(
                      { competitionId },
                      { signal: publicationSignal },
                    ),
                  )
                  .then<RoomRealtimeDeliveryStatus, RoomRealtimeDeliveryStatus>(
                    () => "sent",
                    () => "failed",
                  )
              : Promise.resolve<RoomRealtimeDeliveryStatus>("skipped");
          const [roomAuthoritativeStatus, competitionInvalidationStatus] =
            await Promise.all([
              authoritativePublication,
              competitionInvalidation,
            ]);
          const authoritativeStatus =
            roomAuthoritativeStatus === "failed" ||
            competitionInvalidationStatus === "failed"
              ? "failed"
              : roomAuthoritativeStatus;
          return {
            changed: true,
            realtime: {
              authoritative: authoritativeStatus,
              provisional: provisionalStatus,
            },
            revision: saved.revision,
            snapshot,
            value: outcome.value,
          };
        }

        await publishRoomRealtimeEvent(
          this.publisher,
          {
            baseRevision: current.revision,
            mutationId,
            reason: "conflict",
            roomCode: target.realtimeKey,
            status: "rejected",
          },
          publicationBudget.controller.signal,
        );
      }

      throw new Error(
        "동시 수정이 많아 저장하지 못했습니다. 다시 시도해 주세요.",
      );
    } finally {
      if (publicationBudget) {
        const clearTimeout =
          this.dependencies.clearTimeout ??
          defaultPublicationTimer.clearTimeout;
        clearTimeout(publicationBudget.timeout);
      }
    }
  }

  private createUuid() {
    return this.dependencies.createUuid?.() ?? createUuidV7String();
  }

  private createMutationId() {
    return this.dependencies.createMutationId?.() ?? createUuidV7String();
  }

  private createRoomAccessCode() {
    return (
      this.dependencies.createRoomAccessCode?.() ??
      uuidBytesToBase64Url(createUuidV7Bytes(this.now()))
    );
  }

  private createRoomId() {
    return (
      this.dependencies.createRoomId?.() ??
      uuidBytesToString(createUuidV7Bytes(this.now()))
    );
  }

  private async resolveAccessCode(roomCode: string) {
    if (!isUuidV7Base64Url(roomCode)) {
      return null;
    }
    return this.store.findAccessCode(roomCode);
  }

  private now() {
    return this.dependencies.now?.() ?? new Date();
  }
}

function storedDocumentFrom(record: Pick<RoomRecord, "data" | "metadata">) {
  return { data: record.data, metadata: record.metadata };
}

function effectiveScoringRule(document: RoomDocument) {
  return scoringRuleForFormat(
    document.room.matchFormat,
    document.room.pointRule,
  );
}

function pointRuleFromScoringRule(rule: ScoringRule) {
  return { targetPoints: rule.targetPoints, winBy: rule.winBy };
}

function assertRoomOpen(document: RoomDocument) {
  if (document.room.phase === "completed") {
    throw new Error(roomMessages.roomClosed);
  }
}

function assertParticipantSetupEditable(document: RoomDocument) {
  assertRoomOpen(document);
  if (document.room.phase !== "setup" || document.matches.length > 0) {
    throw new Error(roomMessages.participantSetupClosed);
  }
}

function requireMemberId(memberId: string) {
  if (!isUuidV7String(memberId)) {
    throw new Error(roomMessages.memberNotFound);
  }
}

function shuffledIds(
  memberIds: string[],
  randomIndex: (exclusiveMax: number) => number,
) {
  const shuffled = [...memberIds];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const targetIndex = randomIndex(index + 1);
    [shuffled[index], shuffled[targetIndex]] = [
      shuffled[targetIndex],
      shuffled[index],
    ];
  }
  if (shuffled.every((id, index) => id === memberIds[index])) {
    const first = shuffled.shift();
    if (first) {
      shuffled.push(first);
    }
  }
  return shuffled;
}

function roomShareUrls(
  accessCodes: Array<{ code: string; mode: "edit" | "view" }>,
  origin: string,
): RoomShareUrls {
  const editCode = accessCodes.find(
    (accessCode) => accessCode.mode === "edit",
  )?.code;
  const viewCode = accessCodes.find(
    (accessCode) => accessCode.mode === "view",
  )?.code;
  if (!editCode || !viewCode) {
    throw new Error("저장된 공유 코드를 읽을 수 없습니다.");
  }
  const baseUrl = `${origin.replace(/\/+$/, "")}/r/`;
  return { edit: `${baseUrl}${editCode}`, view: `${baseUrl}${viewCode}` };
}

function changed<Value>(
  value: Value,
  change: RoomRealtimeChange,
): MutationOutcome<Value> {
  return { changed: true, change, value };
}

function unchanged<Value>(value: Value): MutationOutcome<Value> {
  return { changed: false, value };
}

const noopRoomRealtimePublisher: RoomRealtimePublisher = {
  async publish() {},
};

function realtimeDeliveryWarning(
  delivery: RoomRealtimeDelivery,
): MatchDraftSaveResult["realtimeWarning"] {
  return delivery.provisional === "failed" ||
    delivery.authoritative === "failed"
    ? "broadcast-delayed"
    : undefined;
}

async function publishRoomRealtimeEvent(
  publisher: RoomRealtimePublisher,
  event: RoomRealtimeLiveEvent,
  signal: AbortSignal,
): Promise<RoomRealtimeDeliveryStatus> {
  if (signal.aborted) {
    return "failed";
  }
  try {
    await publisher.publish(event, { signal });
    return "sent";
  } catch {
    return "failed";
  }
}
