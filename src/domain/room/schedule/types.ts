export type GeneratedMatch = {
  roundIndex: number;
  sequenceIndex: number;
  playerAId: string;
  playerBId: string;
};

export type RoundRobinVariant = {
  index: number;
  matches: GeneratedMatch[];
};
