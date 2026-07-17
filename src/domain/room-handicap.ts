import type {
  HandicapFormula,
  HandicapSettings,
  MatchPlayers,
  MemberSnapshot,
  RoomSnapshot,
} from "./room-types.ts";
import type { SetScore } from "./tournament.ts";

export type { HandicapFormula, HandicapSettings } from "./room-types.ts";

export type MatchHandicap = {
  playerA: number;
  playerB: number;
};

const defaultHandicapFormula = "1+1" satisfies HandicapFormula;
const defaultMaxHandicap = 5;
const minSkillLevel = 1;
const maxSkillLevel = 10;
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
  return value === "1+1" || value === "2+1";
}

export function clampSkillLevel(value: unknown) {
  const numeric = Number(value);

  if (!Number.isFinite(numeric)) {
    return maxSkillLevel;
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
  return clampSkillLevel(member.skillLevel ?? maxSkillLevel);
}

export function memberSkillLevelFromRow(member: {
  skill_level?: number | null;
}) {
  return clampSkillLevel(member.skill_level ?? maxSkillLevel);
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

  const playerASkill = playerASkillLevel ?? maxSkillLevel;
  const playerBSkill = playerBSkillLevel ?? maxSkillLevel;
  const diff = Math.abs(playerASkill - playerBSkill);

  if (diff === 0) {
    return emptyMatchHandicap();
  }

  const formulaBonus = settings.formula === "2+1" ? 1 : 0;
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
  if (!room.handicapEnabled) {
    return { enabled: false };
  }

  return {
    enabled: true,
    formula: room.handicapFormula,
    maxHandicap: room.maxHandicap,
  };
}

function emptyMatchHandicap(): MatchHandicap {
  return { playerA: 0, playerB: 0 };
}
