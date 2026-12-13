import { randomInt } from "node:crypto";
import type { MatchFormat } from "@ttscore/domain/match/format";
import { scoringRuleForFormat } from "@ttscore/domain/match/rules";
import {
  executeRoomCommand,
  type RoomCommand,
  shuffledIds,
} from "@ttscore/domain/room/commands";
import {
  parseRoomDocument,
  type RoomDocument,
  type RoomDocumentMatch,
} from "@ttscore/domain/room/document";
import { playerSnapshot } from "@ttscore/domain/room/elimination";
import {
  clampSkillLevel,
  defaultHandicapSettings,
  defaultSkillLevel,
  normalizeHandicapSettings,
} from "@ttscore/domain/room/handicap";
import { roomNameOrDefault } from "@ttscore/domain/room/model";
import { projectRoomState } from "@ttscore/domain/room/projection";
import { displayNameInput } from "@ttscore/domain/room/rules";
import { generateRoundRobin } from "@ttscore/domain/room/schedule/round-robin";
import type { HandicapSettings } from "@ttscore/domain/room/types";
import type {
  InternalLiveFlushBody,
  InternalRoomCommandBody,
  InternalRoomCommandResponse,
  InternalRoomStateResponse,
  internalInvalidateTargetSchema,
} from "@ttscore/protocol/http/internal";
import type {
  CreateRoomBody,
  CreateRoomResponse,
  RoomBootstrapResponse,
} from "@ttscore/protocol/http/rooms";
import { sanitizeRoomName } from "@ttscore/protocol/primitives";
import type { z } from "zod";
import {
  findCompetitionCodes,
  findCompetitionRow,
} from "../competitions/repository.ts";
import type { CompetitionService } from "../competitions/service.ts";
import { type Db, retryOnUniqueViolation } from "../db/client.ts";
import { ApiFailure, notFound, toApiFailure } from "../errors.ts";
import {
  createAccessCode,
  createUuidV7String,
  isUuidV7Base64Url,
} from "../ids.ts";
import {
  applyLiveFlush,
  findCommandResult,
  findRoomAccess,
  findRoomCodes,
  findRoomRow,
  insertCommandResult,
  insertRoom,
  loadLiveMatches,
  loadRoom,
  pointReplayKey,
  pruneCommandLog,
  pruneLiveAfterChanges,
  rememberFinalPointOps,
  type StoredCommandResult,
  updateCommandResult,
  writeRoomChanges,
} from "./repository.ts";

type InvalidateTarget = z.infer<typeof internalInvalidateTargetSchema>;

const maximumCreateAttempts = 8;
export const commandLogRetentionMs = 7 * 24 * 60 * 60 * 1000;

export type RoomServiceDeps = {
  db: Db;
  now: () => number;
  competitions: Pick<CompetitionService, "advanceCompetition">;
  /** 자동 대회 진행 실패를 기록한다(room 명령은 실패시키지 않는다). */
  onAutoAdvanceError?: (error: unknown) => void;
};

type DraftInput = {
  name: string;
  matchFormat: MatchFormat;
  detailedScoreEnabled: boolean;
  handicap: HandicapSettings;
  members?: Array<{ displayName: string; skillLevel: number }>;
  scheduleVariant?: number;
  shuffleEnabled?: boolean;
};

export function createRoomService(deps: RoomServiceDeps) {
  const { db, now } = deps;

  function buildDocument(input: DraftInput): RoomDocument {
    const members = (input.members ?? []).map((member) => {
      const name = displayNameInput(member.displayName);
      if (!name.ok) throw new ApiFailure("validation", name.message);
      return {
        id: createUuidV7String(),
        displayName: name.displayName,
        skillLevel: clampSkillLevel(member.skillLevel),
      };
    });
    const membersById = new Map(members.map((member) => [member.id, member]));
    const memberIds = members.map((member) => member.id);
    const scheduledIds =
      input.shuffleEnabled === true
        ? shuffledIds(memberIds, (max) => randomInt(max))
        : memberIds;
    const matches: RoomDocumentMatch[] =
      members.length >= 2
        ? generateRoundRobin(scheduledIds, input.scheduleVariant).map(
            (match) => ({
              id: createUuidV7String(),
              roundIndex: match.roundIndex,
              sequenceIndex: match.sequenceIndex,
              playerA: playerSnapshot(membersById.get(match.playerAId)),
              playerB: playerSnapshot(membersById.get(match.playerBId)),
              status: "scheduled",
            }),
          )
        : [];
    const rule = scoringRuleForFormat(input.matchFormat);
    try {
      return parseRoomDocument({
        room: {
          name: roomNameOrDefault(
            sanitizeRoomName(input.name),
            new Date(now()),
          ),
          matchFormat: input.matchFormat,
          pointRule: { targetPoints: rule.targetPoints, winBy: rule.winBy },
          handicap: normalizeHandicapSettings(input.handicap),
          phase: matches.length > 0 ? "league" : "setup",
          scoreMode: input.detailedScoreEnabled ? "detailed" : "winner_only",
        },
        members,
        matches,
        scheduleKind: "round_robin",
        ownership: { ownershipMode: "standalone" },
      });
    } catch {
      throw new ApiFailure("validation", "설정을 확인해 주세요.");
    }
  }

  function draftFromBody(body: CreateRoomBody): DraftInput {
    switch (body.kind) {
      case "blank":
        return {
          name: body.name,
          matchFormat: "FT2",
          detailedScoreEnabled: true,
          handicap: defaultHandicapSettings(),
        };
      case "setup":
        return { ...body.draft };
      case "one-on-one":
        return {
          name: "",
          matchFormat: "FT2",
          detailedScoreEnabled: true,
          handicap: { enabled: false },
          members: [
            { displayName: "참가자 1", skillLevel: defaultSkillLevel },
            { displayName: "참가자 2", skillLevel: defaultSkillLevel },
          ],
          scheduleVariant: 0,
          shuffleEnabled: false,
        };
    }
  }

  function competitionInvalidations(
    competitionId: string,
    mutation: InvalidateTarget["mutation"],
  ): InvalidateTarget[] {
    const competition = findCompetitionRow(db, competitionId);
    if (!competition) return [];
    return [
      { kind: "competition", id: competitionId, mutation },
      ...(competition.ownerEventId
        ? [{ kind: "event" as const, id: competition.ownerEventId, mutation }]
        : []),
    ];
  }

  return {
    createRoom(body: CreateRoomBody): CreateRoomResponse {
      const document = buildDocument(draftFromBody(body));
      return retryOnUniqueViolation(maximumCreateAttempts, () => {
        const roomId = createUuidV7String();
        const editCode = createAccessCode();
        const viewCode = createAccessCode();
        db.transaction(
          (tx) =>
            insertRoom(tx, {
              roomId,
              document,
              editCode,
              viewCode,
              now: now(),
            }),
          { behavior: "immediate" },
        );
        return { editCode, viewCode, roomId };
      });
    },

    getRoomBootstrap(code: string, origin: string): RoomBootstrapResponse {
      if (!isUuidV7Base64Url(code))
        throw notFound("페이지를 찾을 수 없습니다.");
      return db.transaction((tx) => {
        const access = findRoomAccess(tx, code);
        if (!access) throw notFound("페이지를 찾을 수 없습니다.");
        const loaded = loadRoom(tx, access.roomId);
        if (!loaded) throw notFound("페이지를 찾을 수 없습니다.");
        const live = loadLiveMatches(tx, loaded.row.id, loaded.document);
        const base = origin.replace(/\/+$/, "");
        const codes =
          access.mode === "edit" ? findRoomCodes(tx, loaded.row.id) : null;
        return {
          access: access.mode,
          code,
          roomId: loaded.row.id,
          ...(codes
            ? {
                shareUrls: {
                  edit: `${base}/r/${codes.edit}`,
                  view: `${base}/r/${codes.view}`,
                },
              }
            : {}),
          revision: loaded.row.revision,
          liveVersion: loaded.row.liveVersion,
          // domain RoomState는 protocol roomStateSchema와 같은 모양이다(테스트가 schema로 검증한다).
          state: projectRoomState({
            roomId: loaded.row.id,
            revision: loaded.row.revision,
            document: loaded.document,
            live,
          }) as RoomBootstrapResponse["state"],
        };
      });
    },

    getInternalRoomState(roomId: string): InternalRoomStateResponse {
      return db.transaction((tx) => {
        const loaded = loadRoom(tx, roomId);
        if (!loaded) throw notFound("페이지를 찾을 수 없습니다.");
        const live = loadLiveMatches(tx, roomId, loaded.document);
        const competitionId = loaded.row.ownerCompetitionId;
        const competition = competitionId
          ? findCompetitionRow(tx, competitionId)
          : undefined;
        return {
          doc: loaded.document,
          revision: loaded.row.revision,
          live: live.map((match) => ({
            matchId: match.matchId,
            activeSetIndex: match.activeSetIndex,
            committedSetCount: match.committedSetCount,
            cells: match.cells,
            appliedOpIds: match.appliedOpIds.slice(-256),
            appliedOpDigests: match.appliedOpDigests,
          })),
          liveEpoch: loaded.row.liveEpoch,
          liveVersion: loaded.row.liveVersion,
          ...(competition
            ? {
                competition: {
                  id: competition.id,
                  name: competition.name,
                  viewCode: findCompetitionCodes(tx, competition.id).view,
                  ...(competition.ownerEventId
                    ? { ownerEventId: competition.ownerEventId }
                    : {}),
                },
              }
            : {}),
        };
      });
    },

    /**
     * actor 명령을 단일 IMMEDIATE 트랜잭션으로 실행한다. 같은 commandId는 저장된 결과를 재생하고,
     * revision이 다르면 409 conflict를 돌려준다. 대회 경기방이 완료되면 커밋 뒤 대회를 자동 진행한다.
     */
    executeInternalRoomCommand(
      roomId: string,
      body: InternalRoomCommandBody,
    ): InternalRoomCommandResponse {
      const outcome = db.transaction(
        (tx) => {
          const replay = findCommandResult(tx, roomId, body.commandId);
          if (replay) return { replayed: true as const, result: replay };

          const command = body.command as RoomCommand;
          if (
            command.type === "match.sets.correct" &&
            command.opId === body.commandId
          ) {
            const applied = findCommandResult(
              tx,
              roomId,
              pointReplayKey(command.matchId, command.opId),
            );
            if (applied) return { replayed: true as const, result: applied };
          }
          const loaded = loadRoom(tx, roomId);
          if (!loaded) throw notFound("페이지를 찾을 수 없습니다.");
          const { row } = loaded;
          if (row.revision !== body.expectedRevision) {
            throw new ApiFailure("conflict", undefined, {
              revision: row.revision,
            });
          }
          const timestamp = now();
          const executed = executeRoomCommand(loaded.document, command, {
            now: () => new Date(timestamp),
            createId: createUuidV7String,
            randomInt: (max) => randomInt(max),
          });

          if (!executed.changed) {
            if (body.liveSnapshot) {
              applyLiveFlush(
                tx,
                row,
                loaded.document,
                body.liveSnapshot,
                timestamp,
              );
            }
            const result: StoredCommandResult = {
              revision: row.revision,
              changes: [],
              invalidate: [],
            };
            insertCommandResult(tx, roomId, body.commandId, result, timestamp);
            return { replayed: false as const, result };
          }

          const revision = row.revision + 1;
          writeRoomChanges(
            tx,
            roomId,
            executed.doc,
            executed.changes,
            revision,
            timestamp,
          );
          if (body.liveSnapshot) {
            applyLiveFlush(
              tx,
              { ...row, revision },
              // 방 종료와 함께 넘어온 마지막 원본은 종료 직전 규칙으로 같은 트랜잭션에 기록한다.
              command.type === "room.complete" ? loaded.document : executed.doc,
              body.liveSnapshot,
              timestamp,
            );
          }
          const prunedMatchIds = executed.changes.flatMap((change) =>
            change.kind === "match.updated" ||
            change.kind === "bracket.advanced"
              ? [change.match.id]
              : [],
          );
          if (command.type === "set.commit" && body.liveSnapshot) {
            const final = executed.doc.matches.find(
              (match) => match.id === command.matchId,
            );
            if (final && "sets" in final) {
              const live = body.liveSnapshot.matches.find(
                (entry) => entry.matchId === command.matchId,
              );
              if (live)
                rememberFinalPointOps(
                  tx,
                  roomId,
                  command.matchId,
                  live.recentOpIds,
                  revision,
                  timestamp,
                );
            }
          }
          pruneLiveAfterChanges(tx, roomId, executed.doc, prunedMatchIds);

          const result: StoredCommandResult = {
            revision,
            changes: executed.changes,
            invalidate: [],
          };
          insertCommandResult(tx, roomId, body.commandId, result, timestamp);
          return {
            replayed: false as const,
            result,
            phaseEdge: executed.phaseEdge,
            ownerCompetitionId: row.ownerCompetitionId,
            ownerNodeKey: row.ownerNodeKey,
          };
        },
        { behavior: "immediate" },
      );

      if (outcome.replayed) return { ...outcome.result, replayed: true };
      const { result } = outcome;
      if (
        "phaseEdge" in outcome &&
        outcome.phaseEdge &&
        outcome.ownerCompetitionId
      ) {
        const invalidate = competitionInvalidations(
          outcome.ownerCompetitionId,
          "competition.room-updated",
        );
        if (outcome.phaseEdge.to === "completed" && outcome.ownerNodeKey) {
          try {
            const advanced = deps.competitions.advanceCompetition(
              { competitionId: outcome.ownerCompetitionId },
              outcome.ownerNodeKey,
              undefined,
              result.revision,
            );
            if (advanced.changed) {
              invalidate.push(
                ...competitionInvalidations(
                  outcome.ownerCompetitionId,
                  "competition.room-advanced",
                ),
              );
            }
          } catch (error) {
            deps.onAutoAdvanceError?.(toApiFailure(error));
          }
        }
        result.invalidate = invalidate;
        // 재생 결과도 같은 무효화 대상을 돌려주도록 로그를 갱신한다.
        db.transaction(
          (tx) => updateCommandResult(tx, roomId, body.commandId, result),
          { behavior: "immediate" },
        );
      }
      return { ...result, replayed: false };
    },

    /** Path A write-behind. 오래된 epoch/version은 무시한다. */
    flushInternalLive(roomId: string, body: InternalLiveFlushBody) {
      return db.transaction(
        (tx) => {
          const loaded = loadRoom(tx, roomId);
          if (!loaded) throw notFound("페이지를 찾을 수 없습니다.");
          const applied = applyLiveFlush(
            tx,
            loaded.row,
            loaded.document,
            body,
            now(),
          );
          const current = findRoomRow(tx, roomId);
          return {
            applied,
            liveEpoch: current?.liveEpoch ?? null,
            liveVersion: current?.liveVersion ?? 0,
          };
        },
        { behavior: "immediate" },
      );
    },

    /** 보관 기간(7일)이 지난 명령 로그를 지운다. */
    pruneCommandLog(retentionMs = commandLogRetentionMs) {
      return pruneCommandLog(db, now() - retentionMs);
    },
  };
}

export type RoomService = ReturnType<typeof createRoomService>;
