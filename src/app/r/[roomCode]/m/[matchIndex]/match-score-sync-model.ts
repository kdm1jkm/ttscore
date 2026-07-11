import type { MatchDraftSaveResult } from "@/server/rooms";
import type { MatchDraft } from "../../room-match-utils";

export type SavedMatchStateTarget = {
  clearRemoteDraft: () => void;
  replaceWithRemote: (draft: MatchDraft) => void;
};

export function applySavedMatchState(
  saved: MatchDraftSaveResult,
  target: SavedMatchStateTarget,
) {
  if ("draft" in saved) {
    target.replaceWithRemote(saved.draft);
    return;
  }

  target.clearRemoteDraft();
}
