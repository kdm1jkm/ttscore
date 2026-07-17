export const competitionDslLimits = {
  maxBytes: 64 * 1024,
  maxDepth: 8,
  maxErrors: 20,
  maxKeyLength: 40,
  maxNodes: 64,
  maxParticipantSources: 64,
  maxRank: 512,
} as const;

export const competitionDslRoomKinds = [
  "round_robin",
  "single_elimination",
] as const;

export type CompetitionDslRoomKind = (typeof competitionDslRoomKinds)[number];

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
  kind: CompetitionDslRoomKind;
  participants: CompetitionDslParticipantSourceDraft[];
  children: CompetitionDslNodeDraftV1[];
};

export type CompetitionDslNodeV1 = {
  key: string;
  kind: CompetitionDslRoomKind;
  participants: CompetitionDslParticipantSource[];
  children: CompetitionDslNodeV1[];
};

export type CompetitionDslDraftV1 = {
  dslVersion: 1;
  root: CompetitionDslNodeDraftV1;
};

export type CompetitionDslV1 = {
  dslVersion: 1;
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
  kind: CompetitionDslRoomKind;
  parentKey: string | null;
  depth: number;
  participants: CompetitionDslParticipantSource[];
};

export type CompetitionDslIrV1 = {
  dslVersion: 1;
  rootKey: string;
  nodes: CompetitionDslCompiledNode[];
};

export type CompiledCompetitionDslV1 = {
  dsl: CompetitionDslV1;
  canonicalJson: string;
  ir: CompetitionDslIrV1;
};
