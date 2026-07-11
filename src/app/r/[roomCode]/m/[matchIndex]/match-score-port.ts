import type { MatchDraftSaveResult } from "@/server/rooms";
import type {
  MatchDraft,
  MatchDraftClearPayload,
} from "../../room-match-utils";
import type { displaySideScoreChangeInput } from "./match-display-side";

type MatchScoreChange = ReturnType<typeof displaySideScoreChangeInput>;

export type MatchScorePort = {
  saveScore: (input: MatchScoreChange) => Promise<MatchDraftSaveResult>;
  subscribe: (
    roomCode: string,
    handlers: {
      onDraft: (draft: MatchDraft) => void;
      onDraftClear: (payload: MatchDraftClearPayload) => void;
    },
  ) => () => void;
};
