export const competitionDslLimits = {
  maxBytes: 64 * 1024,
  maxDepth: 8,
  maxEntries: 512,
  maxErrors: 20,
  maxKeyLength: 40,
  maxNodes: 64,
  maxParticipantSources: 64,
  maxStringLength: 120,
} as const;

export const competitionDslRoomKinds = [
  "round_robin",
  "single_elimination",
] as const;
export const competitionDslMatchFormats = ["FT1", "FT2", "FT3", "FT4"] as const;
export const competitionDslHandicapFormulas = ["1+1", "2+1"] as const;

export type CompetitionDslRoomKind = (typeof competitionDslRoomKinds)[number];
export type CompetitionDslMatchFormat =
  (typeof competitionDslMatchFormats)[number];
export type CompetitionDslHandicapFormula =
  (typeof competitionDslHandicapFormulas)[number];

export type CompetitionDslRoomSettingsDraft = {
  kind: CompetitionDslRoomKind;
  matchFormat: CompetitionDslMatchFormat | null;
  detailedScoreEnabled: boolean | null;
  handicap: {
    enabled: boolean | null;
    formula: CompetitionDslHandicapFormula | null;
    maxHandicap: number | null;
  };
};

export type CompetitionDslRoomSettings = {
  kind: CompetitionDslRoomKind;
  matchFormat: CompetitionDslMatchFormat;
  detailedScoreEnabled: boolean;
  handicap: {
    enabled: boolean;
    formula: CompetitionDslHandicapFormula;
    maxHandicap: number;
  };
};

export type CompetitionEntriesSourceDraft =
  | {
      source: { kind: "competition_entries" };
      selector: { kind: "all" };
    }
  | {
      source: { kind: "competition_entries" };
      selector: {
        kind: "balanced_partition";
        partitionIndex: number | null;
        partitionCount: number | null;
      };
    };

export type RoomResultSourceDraft = {
  source: { kind: "room_result"; roomKey: string };
  selector: { kind: "rank"; positions: number[] } | { kind: "winner" };
};

export type CompetitionDslParticipantSourceDraft =
  | CompetitionEntriesSourceDraft
  | RoomResultSourceDraft;

export type CompetitionEntriesSource =
  | {
      source: { kind: "competition_entries" };
      selector: { kind: "all" };
    }
  | {
      source: { kind: "competition_entries" };
      selector: {
        kind: "balanced_partition";
        partitionIndex: number;
        partitionCount: number;
      };
    };

export type RoomResultSource = {
  source: { kind: "room_result"; roomKey: string };
  selector: { kind: "rank"; positions: number[] } | { kind: "winner" };
};

export type CompetitionDslParticipantSource =
  | CompetitionEntriesSource
  | RoomResultSource;

export type CompetitionDslNodeDraftV1 = {
  key: string;
  name: string;
  room: CompetitionDslRoomSettingsDraft;
  participants: CompetitionDslParticipantSourceDraft[];
  children: CompetitionDslNodeDraftV1[];
};

export type CompetitionDslNodeV1 = {
  key: string;
  name: string;
  room: CompetitionDslRoomSettings;
  participants: CompetitionDslParticipantSource[];
  children: CompetitionDslNodeV1[];
};

export type CompetitionDslDraftV1 = {
  dslVersion: 1;
  name: string;
  entryLimit: number | null;
  root: CompetitionDslNodeDraftV1;
};

export type CompetitionDslV1 = {
  dslVersion: 1;
  name: string;
  entryLimit: number;
  root: CompetitionDslNodeV1;
};

export type CompetitionDslIssue = {
  code: string;
  message: string;
  path: Array<string | number>;
};

export type CompetitionDslResult<T> =
  | { success: true; data: T }
  | { success: false; issues: CompetitionDslIssue[] };

export type CompetitionDslCompiledNode = {
  key: string;
  name: string;
  parentKey: string | null;
  depth: number;
  room: CompetitionDslRoomSettings;
  participants: CompetitionDslParticipantSource[];
};

export type CompetitionDslIrV1 = {
  dslVersion: 1;
  name: string;
  entryLimit: number;
  rootKey: string;
  nodes: CompetitionDslCompiledNode[];
};

export type CompiledCompetitionDslV1 = {
  dsl: CompetitionDslV1;
  canonicalJson: string;
  ir: CompetitionDslIrV1;
};
