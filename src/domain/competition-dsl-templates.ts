import { canonicalStringify } from "./competition-dsl-compiler.ts";
import type {
  CompetitionDslDraftV1,
  CompetitionDslNodeDraftV1,
  CompetitionDslParticipantSourceDraft,
  CompetitionDslRoomKind,
  CompetitionDslRoomSettingsDraft,
} from "./competition-dsl-types.ts";

export const competitionDslTemplateKinds = [
  "round_robin_only",
  "single_elimination_only",
  "groups_to_knockout",
  "multi_stage_groups_to_finals",
] as const;

export type CompetitionDslTemplateKind =
  (typeof competitionDslTemplateKinds)[number];

export function createCompetitionDslTemplate(
  kind: CompetitionDslTemplateKind,
): CompetitionDslDraftV1 {
  return structuredClone(templates[kind]());
}

export function createCompetitionDslTemplateJson(
  kind: CompetitionDslTemplateKind,
) {
  return JSON.stringify(createCompetitionDslTemplate(kind), null, 2);
}

export function canonicalCompetitionDslTemplate(
  kind: CompetitionDslTemplateKind,
) {
  return canonicalStringify(createCompetitionDslTemplate(kind));
}

const templates: Record<
  CompetitionDslTemplateKind,
  () => CompetitionDslDraftV1
> = {
  round_robin_only: () => draft("round-robin", "round_robin", [allEntries()]),
  single_elimination_only: () =>
    draft("knockout", "single_elimination", [allEntries()]),
  groups_to_knockout: () =>
    draft(
      "finals",
      "single_elimination",
      [ranked("group-a"), ranked("group-b")],
      [
        node("group-a", "round_robin", [partition(0, 2)]),
        node("group-b", "round_robin", [partition(1, 2)]),
      ],
    ),
  multi_stage_groups_to_finals: () =>
    draft(
      "finals",
      "single_elimination",
      [winner("semifinal-a"), winner("semifinal-b")],
      [
        node(
          "semifinal-a",
          "single_elimination",
          [ranked("group-a"), ranked("group-b")],
          [
            node("group-a", "round_robin", [partition(0, 4)]),
            node("group-b", "round_robin", [partition(1, 4)]),
          ],
        ),
        node(
          "semifinal-b",
          "single_elimination",
          [ranked("group-c"), ranked("group-d")],
          [
            node("group-c", "round_robin", [partition(2, 4)]),
            node("group-d", "round_robin", [partition(3, 4)]),
          ],
        ),
      ],
    ),
};

function draft(
  rootKey: string,
  kind: CompetitionDslRoomKind,
  participants: CompetitionDslParticipantSourceDraft[],
  children: CompetitionDslNodeDraftV1[] = [],
): CompetitionDslDraftV1 {
  return {
    dslVersion: 1,
    name: "",
    entryLimit: null,
    root: node(rootKey, kind, participants, children),
  };
}

function node(
  key: string,
  kind: CompetitionDslRoomKind,
  participants: CompetitionDslParticipantSourceDraft[],
  children: CompetitionDslNodeDraftV1[] = [],
): CompetitionDslNodeDraftV1 {
  return {
    key,
    name: "",
    room: emptyRoom(kind),
    participants,
    children,
  };
}

function emptyRoom(
  kind: CompetitionDslRoomKind,
): CompetitionDslRoomSettingsDraft {
  return {
    kind,
    matchFormat: null,
    detailedScoreEnabled: null,
    handicap: {
      enabled: null,
      formula: null,
      maxHandicap: null,
    },
  };
}

function allEntries(): CompetitionDslParticipantSourceDraft {
  return {
    source: { kind: "competition_entries" },
    selector: { kind: "all" },
  };
}

function partition(
  partitionIndex: number,
  partitionCount: number,
): CompetitionDslParticipantSourceDraft {
  return {
    source: { kind: "competition_entries" },
    selector: {
      kind: "balanced_partition",
      partitionIndex,
      partitionCount,
    },
  };
}

function ranked(roomKey: string): CompetitionDslParticipantSourceDraft {
  return {
    source: { kind: "room_result", roomKey },
    selector: { kind: "rank", positions: [] },
  };
}

function winner(roomKey: string): CompetitionDslParticipantSourceDraft {
  return {
    source: { kind: "room_result", roomKey },
    selector: { kind: "winner" },
  };
}
