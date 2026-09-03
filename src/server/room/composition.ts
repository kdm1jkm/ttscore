import "server-only";

import type {
  ChangeMatchDraftScoreInput,
  MatchSetServerInput,
  SaveMatchDraftInput,
  SelectMatchSetWinnerInput,
} from "../../domain/room/match-results.ts";
import {
  supabaseEventCompetitionRealtimePublisher,
  supabaseRoomRealtimePublisher,
} from "../data/realtime/composition.ts";
import { getCompetitionDocumentStore } from "../data/supabase/competition-store.ts";
import { getRoomDocumentStore } from "../data/supabase/room-store.ts";
import { RoomApplicationService } from "./application-service.ts";
import { createCompetitionPhaseInvalidator } from "./competition-phase-invalidator.ts";

let service: RoomApplicationService | undefined;

export function getRoomApplicationService() {
  service ??= new RoomApplicationService(getRoomDocumentStore(), {
    competitionPhaseInvalidator: createCompetitionPhaseInvalidator(
      getCompetitionDocumentStore(),
      supabaseEventCompetitionRealtimePublisher,
    ),
    publisher: supabaseRoomRealtimePublisher,
  });
  return service;
}

export const createRoom = (
  input: Parameters<RoomApplicationService["createRoom"]>[0],
) => getRoomApplicationService().createRoom(input);
export const getRoomByCode = (roomCode: string) =>
  getRoomApplicationService().findRoom(roomCode);
export const loadRoomSnapshot = (roomCode: string, origin = "") =>
  getRoomApplicationService().loadRoomSnapshot(roomCode, origin);
export const requireRoomWriteTarget = (roomCode: string) =>
  getRoomApplicationService().requireRoomWriteTarget(roomCode);
export const addMember = (
  roomCode: string,
  displayName: string,
  skillLevel?: number,
  affiliation?: string,
) =>
  getRoomApplicationService().addMember(
    roomCode,
    displayName,
    skillLevel,
    affiliation,
  );
export const deleteMember = (roomCode: string, memberId: string) =>
  getRoomApplicationService().deleteMember(roomCode, memberId);
export const moveMember = (
  roomCode: string,
  memberId: string,
  direction: Parameters<RoomApplicationService["moveMember"]>[2],
) => getRoomApplicationService().moveMember(roomCode, memberId, direction);
export const updateMemberSkillLevel = (
  roomCode: string,
  memberId: string,
  skillLevel: number,
) =>
  getRoomApplicationService().updateMemberSkillLevel(
    roomCode,
    memberId,
    skillLevel,
  );
export const updateRoomMatchFormat = (
  roomCode: string,
  input: Parameters<RoomApplicationService["updateRoomMatchFormat"]>[1],
) => getRoomApplicationService().updateRoomMatchFormat(roomCode, input);
export const updateRoomHandicapSettings = (
  roomCode: string,
  input: Parameters<RoomApplicationService["updateRoomHandicapSettings"]>[1],
) => getRoomApplicationService().updateRoomHandicapSettings(roomCode, input);
export const updateRoomDetailedScoreSetting = (
  roomCode: string,
  detailedScoreEnabled: boolean,
) =>
  getRoomApplicationService().updateRoomDetailedScoreSetting(
    roomCode,
    detailedScoreEnabled,
  );
export const generateSchedule = (
  roomCode: string,
  input?: Parameters<RoomApplicationService["generateSchedule"]>[1],
) => getRoomApplicationService().generateSchedule(roomCode, input);
export const completeRoom = (roomCode: string) =>
  getRoomApplicationService().completeRoom(roomCode);
export const saveMatchDraft = (roomCode: string, input: SaveMatchDraftInput) =>
  getRoomApplicationService().saveMatchDraft(roomCode, input);
export const changeMatchDraftScore = (
  roomCode: string,
  input: ChangeMatchDraftScoreInput,
) => getRoomApplicationService().changeMatchDraftScore(roomCode, input);
export const selectMatchSetWinner = (
  roomCode: string,
  input: SelectMatchSetWinnerInput,
) => getRoomApplicationService().selectMatchSetWinner(roomCode, input);
export const ensureMatchSetInitialServer = (
  roomCode: string,
  input: MatchSetServerInput,
) => getRoomApplicationService().ensureMatchSetInitialServer(roomCode, input);
export const swapMatchSetServer = (
  roomCode: string,
  input: MatchSetServerInput,
) => getRoomApplicationService().swapMatchSetServer(roomCode, input);

export type {
  RoomRealtimeChange,
  RoomRealtimeLiveEvent,
} from "../../domain/room/events.ts";
export type {
  ChangeMatchDraftScoreInput,
  MatchSetServerInput,
  SaveMatchDraftInput,
  SelectMatchSetWinnerInput,
} from "../../domain/room/match-results.ts";
export type {
  MatchDraftSnapshot,
  MatchRow,
  MemberSnapshot,
  RoomSnapshot,
} from "../../domain/room/types.ts";
export type {
  RoomMutationResult,
  RoomWriteTarget,
} from "./application-service.ts";
export { RoomApplicationService } from "./application-service.ts";
