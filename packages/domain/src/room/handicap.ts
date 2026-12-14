import { z } from "zod";
import type { SetScore } from "../match/types.ts";
import type {
  HandicapFormula,
  HandicapSettings,
  MatchPlayers,
  MemberSnapshot,
  RoomSnapshot,
} from "./types.ts";

export type { HandicapFormula, HandicapSettings } from "./types.ts";

export type MatchHandicap = {
  playerA: number;
  playerB: number;
};

const defaultHandicapFormula = "1+1" satisfies HandicapFormula;
const defaultMaxHandicap = 5;
export const minSkillLevel = -3;
export const maxSkillLevel = 8;
export const defaultSkillLevel = maxSkillLevel;
export const skillLevels: readonly number[] = Array.from(
  { length: maxSkillLevel - minSkillLevel + 1 },
  (_, index) => minSkillLevel + index,
);
export const skillLevelSchema = z
  .number()
  .int()
  .min(minSkillLevel)
  .max(maxSkillLevel);
const minMaxHandicap = 0;
const maxMaxHandicap = 10;

export function defaultHandicapSettings(): HandicapSettings {
  return { enabled: false };
}

export function normalizeHandicapSettings(
  input: { enabled?: boolean; formula?: unknown; maxHandicap?: unknown } = {},
): HandicapSettings {
  if (!input.enabled) {
    return { enabled: false };
  }

  return {
    enabled: true,
    formula: isHandicapFormula(input.formula)
      ? input.formula
      : defaultHandicapFormula,
    maxHandicap: clampMaxHandicap(input.maxHandicap),
  };
}

export function isHandicapFormula(value: unknown): value is HandicapFormula {
  return (
    typeof value === "string" &&
    /^[1-9]\d*\+1$/.test(value) &&
    Number.isSafeInteger(Number(value.slice(0, -2)))
  );
}

export function clampSkillLevel(value: unknown) {
  const numeric = Number(value);

  if (!Number.isFinite(numeric)) {
    return defaultSkillLevel;
  }

  return Math.min(maxSkillLevel, Math.max(minSkillLevel, Math.trunc(numeric)));
}

function clampMaxHandicap(value: unknown) {
  const numeric = Number(value);

  if (!Number.isFinite(numeric)) {
    return defaultMaxHandicap;
  }

  return Math.min(
    maxMaxHandicap,
    Math.max(minMaxHandicap, Math.trunc(numeric)),
  );
}

export function memberSkillLevel(member: { skillLevel?: number | null }) {
  return clampSkillLevel(member.skillLevel ?? defaultSkillLevel);
}

export function memberSkillLevelFromRow(member: {
  skill_level?: number | null;
}) {
  return clampSkillLevel(member.skill_level ?? defaultSkillLevel);
}

export function memberSkillLevelsById(members: MemberSnapshot[]) {
  const levels = new Map<string, number>();

  for (const member of members) {
    levels.set(member.id, memberSkillLevel(member));
  }

  return levels;
}

export function matchHandicap({
  match,
  settings,
  skillLevelsById,
}: {
  match: MatchPlayers;
  settings: HandicapSettings;
  skillLevelsById: Map<string, number>;
}): MatchHandicap {
  return matchHandicapFromSkillLevels({
    playerASkillLevel: skillLevelsById.get(match.player_a_member_id),
    playerBSkillLevel: skillLevelsById.get(match.player_b_member_id),
    settings,
  });
}

export function matchHandicapFromSkillLevels({
  playerASkillLevel,
  playerBSkillLevel,
  settings,
}: {
  playerASkillLevel: number | undefined;
  playerBSkillLevel: number | undefined;
  settings: HandicapSettings;
}): MatchHandicap {
  if (!settings.enabled) {
    return emptyMatchHandicap();
  }

  const playerASkill = playerASkillLevel ?? defaultSkillLevel;
  const playerBSkill = playerBSkillLevel ?? defaultSkillLevel;
  const diff = Math.abs(playerASkill - playerBSkill);

  if (diff === 0) {
    return emptyMatchHandicap();
  }

  const formulaBonus = Number(settings.formula.slice(0, -2)) - 1;
  const handicap = Math.min(settings.maxHandicap, diff + formulaBonus);

  return playerASkill > playerBSkill
    ? { playerA: handicap, playerB: 0 }
    : { playerA: 0, playerB: handicap };
}

export function matchStartingSetScore(input: {
  match: MatchPlayers;
  settings: HandicapSettings;
  skillLevelsById: Map<string, number>;
}): SetScore {
  const handicap = matchHandicap(input);

  return {
    playerAScore: handicap.playerA,
    playerBScore: handicap.playerB,
  };
}

export function matchStartingSetScoreFromSkillLevels(input: {
  playerASkillLevel: number;
  playerBSkillLevel: number;
  settings: HandicapSettings;
}): SetScore {
  const handicap = matchHandicapFromSkillLevels(input);

  return {
    playerAScore: handicap.playerA,
    playerBScore: handicap.playerB,
  };
}

export function effectiveSetScore(
  set: SetScore,
  handicap: MatchHandicap,
): SetScore {
  if ("winner" in set) {
    return set;
  }

  return {
    playerAScore: set.playerAScore + handicap.playerA,
    playerBScore: set.playerBScore + handicap.playerB,
  };
}

export function effectiveSetScores(sets: SetScore[], handicap: MatchHandicap) {
  if (handicap.playerA === 0 && handicap.playerB === 0) {
    return sets;
  }

  return sets.map((set) => effectiveSetScore(set, handicap));
}

export function snapshotHandicapSettings(
  room: RoomSnapshot["room"],
): HandicapSettings {
  return structuredClone(room.handicap);
}

function emptyMatchHandicap(): MatchHandicap {
  return { playerA: 0, playerB: 0 };
}
