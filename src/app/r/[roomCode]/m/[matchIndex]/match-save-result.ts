import type { MatchDraftSaveResult } from "@/server/rooms";

export function savedMatchDraft(saved: MatchDraftSaveResult) {
  return "draft" in saved ? saved.draft : null;
}
