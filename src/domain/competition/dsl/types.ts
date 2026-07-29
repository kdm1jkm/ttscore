export const competitionDslLimits = {
  maxBytes: 64 * 1024,
  maxDepth: 8,
  maxErrors: 20,
  maxKeyLength: 40,
  maxNodes: 64,
  maxParticipantSources: 64,
  maxRank: 512,
  maxRepeat: 64,
  maxSlots: 512,
} as const;

export const competitionDslRoomKinds = [
  "round_robin",
  "single_elimination",
] as const;

export type CompetitionDslRoomKind = (typeof competitionDslRoomKinds)[number];

export type CompetitionDslEmptyPolicy = "allow" | "reject";

export type CompetitionDslRepeatIndexToken = {
  kind: "repeat_index";
};

export type CompetitionDslPartitionIndex =
  | number
  | CompetitionDslRepeatIndexToken;

export type CompetitionDslParticipantSourceDraft =
  | {
      source: { kind: "competition_entries" };
      selector: { kind: "all" };
    }
  | {
      source: { kind: "competition_entries" };
      selector: {
        kind: "balanced_partition";
        partitionIndex: CompetitionDslPartitionIndex | null;
        partitionCount: number | null;
        partitionSize: number | null;
        emptyPolicy: CompetitionDslEmptyPolicy | null;
      };
    }
  | {
      source: { kind: "room_result"; roomKey: string };
      selector:
        | { kind: "rank"; positions: number[] }
        | { kind: "rank_per_repeat"; positions: number[] }
        | { kind: "winner" };
    };

export type CompetitionDslParticipantSource =
  | {
      source: { kind: "competition_entries" };
      selector: { kind: "all" };
    }
  | {
      source: { kind: "competition_entries" };
      selector: {
        kind: "balanced_partition";
        partitionIndex: CompetitionDslPartitionIndex;
        partitionCount: number;
        partitionSize: number;
        emptyPolicy: CompetitionDslEmptyPolicy;
      };
    }
  | {
      source: { kind: "room_result"; roomKey: string };
      selector:
        | { kind: "rank"; positions: number[] }
        | { kind: "rank_per_repeat"; positions: number[] }
        | { kind: "winner" };
    };

export type CompetitionDslNodeDraftV1 = {
  key: string;
  kind: CompetitionDslRoomKind;
  slots: number | null;
  repeat?: number | null;
  participants: CompetitionDslParticipantSourceDraft[];
  children: CompetitionDslNodeDraftV1[];
};

export type CompetitionDslNodeV1 = {
  key: string;
  kind: CompetitionDslRoomKind;
  slots: number;
  repeat?: number;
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

export type CompetitionDslCompiledParticipantSource =
  | Extract<
      CompetitionDslParticipantSource,
      { source: { kind: "competition_entries" } }
    >
  | {
      source: { kind: "room_result"; roomKey: string };
      selector: { kind: "rank"; positions: number[] } | { kind: "winner" };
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
  slots: number;
  parentKey: string | null;
  depth: number;
  participants: CompetitionDslCompiledParticipantSource[];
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
