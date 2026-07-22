import { randomInt } from "node:crypto";
import {
  type RoomOwnership,
  roomOwnershipSchema,
} from "../domain/resource-ownership.ts";
import { canEditRoom } from "../domain/room-access.ts";
import {
  isLatestRoomDocument,
  parseRoomDocument,
  type RoomDocument,
  type RoomDocumentLatest,
  type RoomDocumentMember,
  roomDocumentMatchSchema,
  roomScheduleKind,
} from "../domain/room-document.ts";
import {
  decodeStoredRoomDocument,
  encodeStoredRoomDocument,
} from "../domain/room-document-codec.ts";
import type {
  RoomRealtimeChange,
  RoomRealtimeLiveEvent,
} from "../domain/room-events.ts";
import {
  clampSkillLevel,
  defaultHandicapSettings,
  matchStartingSetScoreFromSkillLevels,
  normalizeHandicapSettings,
} from "../domain/room-handicap.ts";
import {
  matchDraftPersistenceDecision,
  matchDraftRoomRefreshNeeded,
} from "../domain/room-match-draft-decision.ts";
import { createMatchDraftSnapshot } from "../domain/room-match-draft-snapshot.ts";
import type { MemberMoveDirection } from "../domain/room-member-order.ts";
import { roomMessages } from "../domain/room-messages.ts";
import { roomCreateValues } from "../domain/room-model.ts";
import {
  affiliationInput,
  displayNameInput,
  scheduleMemberCountMessage,
} from "../domain/room-rules.ts";
import {
  applyDraftScoreChangeResult,
  clampDraftIndex,
  type DraftScoreChange,
  type DraftSetScore,
  hasDraftSetInput,
  sanitizeDraftSets,
} from "../domain/room-scoring.ts";
import {
  advanceSingleEliminationMatch,
  createSingleEliminationBracket,
  isSingleEliminationComplete,
  scheduledSingleEliminationMatches,
} from "../domain/room-tournament.ts";
import type {
  HandicapSettings,
  MatchDraftSnapshot,
  RoomPhase,
  RoomShareUrls,
  RoomSnapshot,
} from "../domain/room-types.ts";
import {
  isServeSide,
  oppositeServeSide,
  type ServeSide,
} from "../domain/table-tennis-serve.ts";
import {
  generateRoundRobin,
  type MatchFormat,
  nextFinalMatchStatus,
  type ScoringRule,
  type SetScore,
  scoringRuleForFormat,
  winnerSideFromSets,
} from "../domain/tournament.ts";
import type { RoomRealtimePublisher } from "./data/realtime.ts";
import {
  createUuidV7Bytes,
  createUuidV7String,
  isUuidV7Base64Url,
  isUuidV7String,
  uuidBytesToBase64Url,
  uuidBytesToString,
} from "./ids.ts";
import {
  type NewCompetitionRoomRecord,
  RoomAccessCodeConflictError,
  type RoomDocumentStore,
  type RoomRecord,
} from "./room-document-store.ts";
import {
  type LoadedRoom,
  projectRoomRealtimeSnapshot,
  projectRoomSnapshot,
} from "./room-snapshot-projector.ts";

const maximumCasAttempts = 8;
const maximumRoomCreateAttempts = 8;
type RoomDocumentMatch = RoomDocument["matches"][number];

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

export type CompetitionRoomRecordInput = {
  nodeKey: string;
  name: string;
  members: RoomDocumentMember[];
  scheduleKind: "round_robin" | "single_elimination";
  ownership: RoomOwnership;
  matchFormat?: MatchFormat;
  scoringRule?: ScoringRule;
  detailedScoreEnabled?: boolean;
  handicap?: HandicapSettings;
};

export function createCompetitionRoomRecord(
  input: CompetitionRoomRecordInput,
  dependencies: {
    createRoomId?: () => string;
    createRoomAccessCode?: () => string;
  } = {},
): NewCompetitionRoomRecord {
  const matchFormat = input.matchFormat ?? "FT2";
  const values = roomCreateValues({
    date: new Date(0),
    handicap: input.handicap ?? defaultHandicapSettings(),
    matchFormat,
    name: input.name,
    scoringRule: input.scoringRule ?? scoringRuleForFormat(matchFormat),
    detailedScoreEnabled: input.detailedScoreEnabled ?? true,
  });
  const ownership = roomOwnershipSchema.parse(input.ownership);
  const document = parseRoomDocument({
    room: {
      name: values.name,
      matchFormat: values.matchFormat,
      phase: "setup",
      pointRule: pointRuleFromScoringRule(
        JSON.parse(values.scoringRuleJson) as ScoringRule,
      ),
      handicap: normalizeHandicapSettings({
        enabled: values.handicapEnabled === 1,
        formula: values.handicapFormula,
        maxHandicap: values.maxHandicap,
      }),
      scoreMode: values.detailedScoreEnabled === 1 ? "detailed" : "winner_only",
    },
    members: structuredClone(input.members),
    matches: [],
    scheduleKind: input.scheduleKind,
    ownership,
  });
  const stored = encodeStoredRoomDocument(document);
  const createRoomId = dependencies.createRoomId ?? createUuidV7String;
  const createRoomAccessCode =
    dependencies.createRoomAccessCode ??
    (() => uuidBytesToBase64Url(createUuidV7Bytes()));
  const editCode = createRoomAccessCode();
  const viewCode = createRoomAccessCode();
  if (editCode === viewCode) {
    throw new Error("대회 경기방 공유 코드가 중복되었습니다.");
  }
  return {
    nodeKey: input.nodeKey,
    accessCodes: [
      { code: editCode, mode: "edit" },
      { code: viewCode, mode: "view" },
    ],
    data: stored.data,
    metadata: stored.metadata,
    roomId: createRoomId(),
  };
}

/*
 * RoomCreationInput intentionally supports both the public standalone flow
 * and the competition-owned setup path. The latter still uses the dedicated
 * record factory above so its parent metadata remains immutable.
 */
export type SaveMatchDraftInput = {
  activeSetIndex: number;
  matchId: string;
  sets: SetScore[];
};

export type ChangeMatchDraftScoreInput = DraftScoreChange & {
  matchId: string;
};

export type SelectMatchSetWinnerInput = {
  matchId: string;
  setIndex: number;
  winner: "A" | "B";
};

export type MatchSetServerInput = {
  matchId: string;
  setIndex: number;
};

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

export type MatchDraftSaveResult =
  | {
      draft: MatchDraftSnapshot;
      kind: "draft" | "final";
      matchId: string;
      refreshRoom: boolean;
      revision: number;
    }
  | {
      kind: "clear";
      matchId: string;
      refreshRoom: boolean;
      revision: number;
    };

type MatchDraftSaveValue =
  | Omit<Extract<MatchDraftSaveResult, { kind: "draft" | "final" }>, "revision">
  | Omit<Extract<MatchDraftSaveResult, { kind: "clear" }>, "revision">;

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
  private readonly dependencies: {
    createUuid?: () => string;
    createMutationId?: () => string;
    createRoomAccessCode?: () => string;
    createRoomId?: () => string;
    now?: () => Date;
    publisher?: RoomRealtimePublisher;
    randomInt?: (exclusiveMax: number) => number;
  };

  constructor(
    store: RoomDocumentStore,
    dependencies: {
      createUuid?: () => string;
      createMutationId?: () => string;
      createRoomAccessCode?: () => string;
      createRoomId?: () => string;
      now?: () => Date;
      publisher?: RoomRealtimePublisher;
      randomInt?: (exclusiveMax: number) => number;
    } = {},
  ) {
    this.store = store;
    this.dependencies = dependencies;
    this.publisher = dependencies.publisher ?? noopRoomRealtimePublisher;
  }

  async createRoom(input: RoomCreationInput) {
    const matchFormat = input.matchFormat ?? "FT2";
    const memberNames = new Set<string>();
    const members =
      input.members === undefined
        ? []
        : input.members.map((member) => {
            const inputName = displayNameInput(member.displayName);
            if (!inputName.ok) {
              throw new Error(inputName.message);
            }
            if (memberNames.has(inputName.displayName)) {
              throw new Error(roomMessages.duplicateMemberName);
            }
            memberNames.add(inputName.displayName);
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
    const updatedAt = this.now().toISOString();
    return this.mutateMatch(roomCode, input.matchId, (document, match) => {
      assertDraftMode(document, input.sets);
      const sanitizedSets = sanitizeDraftSets(
        input.sets,
        effectiveScoringRule(document),
      );
      const sets =
        document.room.scoreMode === "detailed"
          ? preserveInitialServers(sanitizedSets, effectiveDraftSets(match))
          : sanitizedSets;
      return persistMatchDraftDecision({
        activeSetIndex: input.activeSetIndex,
        document,
        match,
        roomCode,
        sets,
        updatedAt,
      });
    });
  }

  async changeMatchDraftScore(
    roomCode: string,
    input: ChangeMatchDraftScoreInput,
  ) {
    const updatedAt = this.now().toISOString();
    let selectedServer: ServeSide | undefined;
    return this.mutateMatch(
      roomCode,
      input.matchId,
      (document, match) => {
        if (document.room.scoreMode !== "detailed") {
          throw new Error("세트 점수만 기록하는 방입니다.");
        }
        const currentSets = effectiveMatchSets(match);
        const scoringRule = effectiveScoringRule(document);
        const startingSets = seedHandicapStartingSet(
          document,
          match,
          currentSets,
        );
        const setIndex = clampDraftIndex(
          input.setIndex,
          scoringRule.bestOfSets,
        );
        const startingSet = startingSets[setIndex];
        let initialServer: ServeSide;
        if (isServeSide(startingSet?.initialServer)) {
          initialServer = startingSet.initialServer;
        } else {
          selectedServer ??= randomServeSide(
            this.dependencies.randomInt ?? randomInt,
          );
          initialServer = selectedServer;
        }
        const setsWithServer = ensureSetInitialServer(
          startingSets,
          setIndex,
          scoringRule,
          initialServer,
        );
        const { activeSetIndex, sets } = applyDraftScoreChangeResult(
          setsWithServer,
          input,
          scoringRule,
        );
        restoreDetailedZeroBaseline(sets, input.setIndex, scoringRule);
        return persistMatchDraftDecision({
          activeSetIndex,
          document,
          match,
          roomCode,
          sets,
          updatedAt,
        });
      },
      input.clientMutationId,
    );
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
      const scoringRule = effectiveScoringRule(document);
      const sets = effectiveDraftSets(match);
      const setIndex = clampDraftIndex(input.setIndex, scoringRule.bestOfSets);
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
        playerAScore: currentSet.playerAScore ?? 0,
        playerBScore: currentSet.playerBScore ?? 0,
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
      const sets = effectiveDraftSets(match);
      const setIndex = clampDraftIndex(input.setIndex, scoringRule.bestOfSets);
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
        playerAScore: currentSet.playerAScore ?? 0,
        playerBScore: currentSet.playerBScore ?? 0,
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
    return {
      ...result.value,
      revision: result.revision,
    } as MatchDraftSaveResult;
  }

  private async mutateRoom<Value>(
    roomCode: string,
    mutate: (document: RoomDocument) => MutationOutcome<Value>,
    preferredMutationId?: string,
  ): Promise<RoomMutationResult & { value: Value }> {
    const target = await this.requireRoomWriteTarget(roomCode);
    const roomId = target.realtimeKey;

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
          value: outcome.value,
        };
      }
      const validated = encodeStoredRoomDocument(
        parseRoomDocument(document),
        decoded.source,
      );
      const mutationId = preferredMutationId ?? this.createMutationId();
      const provisionalStatus = await publishRoomRealtimeEvent(this.publisher, {
        baseRevision: current.revision,
        change: outcome.change,
        mutationId,
        roomCode: target.realtimeKey,
        status: "provisional",
      });
      if (provisionalStatus === "failed") {
        await publishRoomRealtimeEvent(this.publisher, {
          baseRevision: current.revision,
          mutationId,
          reason: "broadcast-failed",
          roomCode: target.realtimeKey,
          status: "rejected",
        });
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
        await publishRoomRealtimeEvent(this.publisher, {
          baseRevision: current.revision,
          mutationId,
          reason: "storage-failed",
          roomCode: target.realtimeKey,
          status: "rejected",
        });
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
        const authoritativeStatus = await publishRoomRealtimeEvent(
          this.publisher,
          {
            mutationId,
            revision: saved.revision,
            roomCode: target.realtimeKey,
            snapshot,
            status: "authoritative",
          },
        );
        return {
          changed: true,
          realtime: {
            authoritative: authoritativeStatus,
            provisional: provisionalStatus,
          },
          revision: saved.revision,
          value: outcome.value,
        };
      }

      await publishRoomRealtimeEvent(this.publisher, {
        baseRevision: current.revision,
        mutationId,
        reason: "conflict",
        roomCode: target.realtimeKey,
        status: "rejected",
      });
    }

    throw new Error(
      "동시 수정이 많아 저장하지 못했습니다. 다시 시도해 주세요.",
    );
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

function persistMatchDraftDecision({
  activeSetIndex,
  document,
  match,
  roomCode,
  sets,
  updatedAt,
}: {
  activeSetIndex: number;
  document: RoomDocument;
  match: RoomDocumentMatch;
  roomCode: string;
  sets: DraftSetScore[];
  updatedAt: string;
}): MutationOutcome<MatchDraftSaveValue> {
  if (sets.length === 0) {
    throw new Error(roomMessages.missingProgressScore);
  }
  const nextActiveSetIndex = clampDraftIndex(activeSetIndex, sets.length);
  const draft = createMatchDraftSnapshot({
    activeSetIndex: nextActiveSetIndex,
    matchId: match.id,
    roomCode,
    sets,
    updatedAt,
  });
  const decision = matchDraftPersistenceDecision({
    matchFormat: document.room.matchFormat,
    scoringRule: effectiveScoringRule(document),
    sets,
  });
  const refreshRoom =
    decision.kind === "final" ||
    matchDraftRoomRefreshNeeded({
      currentStatus: match.status,
      decisionKind: decision.kind,
    });

  if (decision.kind === "final") {
    const updatedMatch = replaceMatch(document, match, {
      ...matchIdentity(match),
      sets: decision.finalSets,
      status: nextFinalMatchStatus(match.status),
    });
    const bracketChange = advanceRoomElimination(
      document,
      updatedMatch,
      decision.finalSets,
    );
    if (bracketChange) {
      return changed(
        {
          draft,
          kind: "final" as const,
          matchId: match.id,
          refreshRoom: true,
        },
        bracketChange,
      );
    }
    return changed(
      {
        draft,
        kind: "final" as const,
        matchId: match.id,
        refreshRoom: true,
      },
      { kind: "match.updated", match: structuredClone(updatedMatch) },
    );
  }
  if (decision.kind === "clear") {
    const updatedMatch = replaceMatch(document, match, {
      ...matchIdentity(match),
      status: "scheduled",
    });
    return changed(
      {
        kind: "clear" as const,
        matchId: match.id,
        refreshRoom,
      },
      { kind: "match.updated", match: structuredClone(updatedMatch) },
    );
  }

  const updatedMatch = replaceMatch(document, match, {
    ...matchIdentity(match),
    draft: { activeSetIndex: nextActiveSetIndex, sets, updatedAt },
    status: "in_progress",
  });
  return changed(
    {
      draft,
      kind: "draft" as const,
      matchId: match.id,
      refreshRoom,
    },
    { kind: "match.updated", match: structuredClone(updatedMatch) },
  );
}

function advanceRoomElimination(
  document: RoomDocument,
  updatedMatch: RoomDocumentMatch,
  finalSets: SetScore[],
): Extract<RoomRealtimeChange, { kind: "bracket.advanced" }> | null {
  if (
    !isLatestRoomDocument(document) ||
    document.scheduleKind !== "single_elimination" ||
    !document.bracket
  ) {
    return null;
  }
  const bracket = createSingleEliminationBracket(
    document.bracket.participantIds,
    document.bracket.slotCount,
  );
  const matchIdByKey = new Map(
    document.bracket.matchIds.map((entry) => [entry.key, entry.id]),
  );
  const orderedMatches = [...document.matches].sort(
    (left, right) => left.sequenceIndex - right.sequenceIndex,
  );
  for (const current of orderedMatches) {
    if (current.status !== "completed" && current.id !== updatedMatch.id) {
      continue;
    }
    const key = [...matchIdByKey.entries()].find(
      ([, id]) => id === current.id,
    )?.[0];
    if (!key) throw new Error("토너먼트 경기 식별자가 없습니다.");
    const sets =
      current.id === updatedMatch.id
        ? finalSets
        : current.status === "completed" || current.status === "corrected"
          ? current.sets
          : null;
    if (!sets) continue;
    const winnerSide = winnerSideFromSets(sets, effectiveScoringRule(document));
    if (!winnerSide)
      throw new Error("완료된 토너먼트 경기의 승자를 계산할 수 없습니다.");
    const winnerId =
      winnerSide === "A" ? current.playerA.memberId : current.playerB.memberId;
    const next = advanceSingleEliminationMatch(bracket, key, winnerId);
    bracket.matches = next.matches;
  }

  const nextMatches = scheduledSingleEliminationMatches(bracket)
    .filter(
      (candidate) =>
        !document.matches.some(
          (current) => current.id === matchIdByKey.get(candidate.key),
        ),
    )
    .map((candidate, index) => {
      const playerA = document.members.find(
        (member) => member.id === candidate.playerAId,
      );
      const playerB = document.members.find(
        (member) => member.id === candidate.playerBId,
      );
      if (!playerA || !playerB)
        throw new Error("토너먼트 승자의 참가자 snapshot을 찾을 수 없습니다.");
      return {
        id: matchIdByKey.get(candidate.key) ?? "",
        roundIndex: candidate.roundIndex,
        sequenceIndex: document.matches.length + index + 1,
        playerA: persistedPlayerSnapshot(playerA),
        playerB: persistedPlayerSnapshot(playerB),
        status: "scheduled" as const,
      };
    });
  document.matches.push(...nextMatches);
  document.room.phase = isSingleEliminationComplete(bracket)
    ? "completed"
    : "league";
  return {
    kind: "bracket.advanced",
    match: structuredClone(updatedMatch),
    nextMatches: structuredClone(nextMatches),
    phase: document.room.phase,
  };
}

function assertDraftMode(document: RoomDocument, sets: DraftSetScore[]) {
  if (
    (document.room.scoreMode === "detailed" &&
      sets.some((set) => set.winner)) ||
    (document.room.scoreMode === "winner_only" &&
      sets.some((set) => !set.winner))
  ) {
    throw new Error("방의 세트 기록 방식과 입력이 일치하지 않습니다.");
  }
}

function assertDetailedScoreMode(document: RoomDocument) {
  if (document.room.scoreMode !== "detailed") {
    throw new Error("세부 점수 방에서만 서브를 기록할 수 있습니다.");
  }
}

function ensureSetInitialServer(
  sets: DraftSetScore[],
  setIndex: number,
  scoringRule: ScoringRule,
  initialServer: ServeSide,
) {
  const nextSets = structuredClone(sets);
  const index = clampDraftIndex(setIndex, scoringRule.bestOfSets);
  const currentSet = nextSets[index] ?? {};
  if (isServeSide(currentSet.initialServer)) {
    return nextSets;
  }
  ensureSetSlot(nextSets, index);
  nextSets[index] = {
    ...currentSet,
    initialServer,
    playerAScore: currentSet.playerAScore ?? 0,
    playerBScore: currentSet.playerBScore ?? 0,
  };
  return nextSets;
}

function ensureSetSlot(sets: DraftSetScore[], setIndex: number) {
  while (sets.length <= setIndex) {
    sets.push({});
  }
}

function preserveInitialServers(
  sets: DraftSetScore[],
  existingSets: DraftSetScore[],
) {
  return sets.map((set, index) => {
    const existingServer = existingSets[index]?.initialServer;
    if (isServeSide(existingServer)) {
      return { ...set, initialServer: existingServer };
    }
    const { initialServer: _ignored, ...withoutServer } = set;
    return withoutServer;
  });
}

function restoreDetailedZeroBaseline(
  sets: DraftSetScore[],
  setIndex: number,
  scoringRule: ScoringRule,
) {
  const index = clampDraftIndex(setIndex, scoringRule.bestOfSets);
  const currentSet = sets[index];
  if (!currentSet || !isServeSide(currentSet.initialServer)) {
    return;
  }
  sets[index] = {
    ...currentSet,
    playerAScore: currentSet.playerAScore ?? 0,
    playerBScore: currentSet.playerBScore ?? 0,
  };
}

function randomServeSide(randomIndex: (exclusiveMax: number) => number) {
  return randomIndex(2) === 0 ? ("A" as const) : ("B" as const);
}

function currentMatchDraftSaveResult({
  match,
  roomCode,
  updatedAt,
}: {
  match: RoomDocumentMatch;
  roomCode: string;
  updatedAt: string;
}): MatchDraftSaveValue {
  if (match.status === "in_progress") {
    return {
      draft: {
        activeSetIndex: match.draft.activeSetIndex,
        matchId: match.id,
        roomCode,
        sets: structuredClone(match.draft.sets),
        updatedAt: Date.parse(match.draft.updatedAt),
      },
      kind: "draft",
      matchId: match.id,
      refreshRoom: false,
    };
  }

  if (match.status === "completed" || match.status === "corrected") {
    return {
      draft: createMatchDraftSnapshot({
        activeSetIndex: Math.max(match.sets.length - 1, 0),
        matchId: match.id,
        roomCode,
        sets: structuredClone(match.sets),
        updatedAt,
      }),
      kind: "final",
      matchId: match.id,
      refreshRoom: false,
    };
  }

  throw new Error(roomMessages.missingProgressScore);
}

function seedHandicapStartingSet(
  document: RoomDocument,
  match: RoomDocumentMatch,
  sets: DraftSetScore[],
) {
  if (
    sets.length > 1 ||
    (sets.length === 1 && sets[0] && hasDraftSetInput(sets[0]))
  ) {
    return sets;
  }
  const startingScore = matchStartingSetScoreFromSkillLevels({
    playerASkillLevel: match.playerA.skillLevel,
    playerBSkillLevel: match.playerB.skillLevel,
    settings: document.room.handicap,
  });
  if (!("playerAScore" in startingScore)) {
    return sets;
  }

  return [
    {
      ...(startingScore.playerAScore > 0
        ? { playerAScore: startingScore.playerAScore }
        : {}),
      ...(startingScore.playerBScore > 0
        ? { playerBScore: startingScore.playerBScore }
        : {}),
    },
  ];
}

function effectiveMatchSets(match: RoomDocumentMatch) {
  if (match.status === "in_progress") {
    return match.draft.sets;
  }
  if (match.status === "completed" || match.status === "corrected") {
    return match.sets;
  }
  return [];
}

function effectiveDraftSets(match: RoomDocumentMatch): DraftSetScore[] {
  return structuredClone(effectiveMatchSets(match)) as DraftSetScore[];
}

function matchIdentity(match: RoomDocumentMatch) {
  return {
    id: match.id,
    roundIndex: match.roundIndex,
    sequenceIndex: match.sequenceIndex,
    playerA: match.playerA,
    playerB: match.playerB,
  };
}

function replaceMatch(
  document: RoomDocument,
  current: RoomDocumentMatch,
  replacement: unknown,
) {
  const index = document.matches.findIndex((match) => match.id === current.id);
  if (index < 0) {
    throw new Error(roomMessages.matchNotFound);
  }
  const parsed = roomDocumentMatchSchema.parse(replacement);
  document.matches[index] = parsed;
  return parsed;
}

function persistedPlayerSnapshot(
  member: RoomDocument["members"][number] | undefined,
) {
  if (!member) {
    throw new Error(roomMessages.participantSetupClosed);
  }
  return {
    memberId: member.id,
    displayName: member.displayName,
    skillLevel: member.skillLevel,
  };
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

async function publishRoomRealtimeEvent(
  publisher: RoomRealtimePublisher,
  event: RoomRealtimeLiveEvent,
): Promise<RoomRealtimeDeliveryStatus> {
  try {
    await publisher.publish(event);
    return "sent";
  } catch {
    return "failed";
  }
}
