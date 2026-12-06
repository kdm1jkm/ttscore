import { roomCommandInputSchema } from "@ttscore/protocol/ws/client";
import { useRoomSyncActions, useRoomSyncStoreApi } from "./room-sync-provider";
export function useRoomFormActions() {
  const { sendCommand } = useRoomSyncActions();
  const store = useRoomSyncStoreApi();
  async function run(command: unknown) {
    try {
      await sendCommand(roomCommandInputSchema.parse(command));
      return "";
    } catch (e) {
      const message = e instanceof Error ? e.message : "변경하지 못했습니다.";
      store.setState({ lastError: message });
      return message;
    }
  }
  const field = (f: FormData, k: string) => String(f.get(k) ?? "");
  return {
    async addMemberAction(_: { message: string }, f: FormData) {
      return {
        message: await run({
          type: "member.add",
          displayName: field(f, "displayName").trim(),
          skillLevel: Number(f.get("skillLevel")),
          affiliation: field(f, "affiliation").trim() || undefined,
        }),
      };
    },
    async deleteMemberAction(f: FormData) {
      await run({ type: "member.remove", memberId: f.get("memberId") });
    },
    async moveMemberAction(f: FormData) {
      await run({
        type: "member.move",
        memberId: f.get("memberId"),
        direction: f.get("direction"),
      });
    },
    async updateMemberSkillLevelAction(f: FormData) {
      await run({
        type: "member.skill",
        memberId: f.get("memberId"),
        skillLevel: Number(f.get("skillLevel")),
      });
    },
    async updateMatchFormatAction(f: FormData) {
      await run({
        type: "room.match-format",
        matchFormat: f.get("matchFormat"),
      });
    },
    async updateHandicapSettingsAction(f: FormData) {
      await run({
        type: "room.handicap",
        handicap: f.has("handicapEnabled")
          ? {
              enabled: true,
              formula: f.get("handicapFormula"),
              maxHandicap: Number(f.get("maxHandicap")),
            }
          : { enabled: false },
      });
    },
    async updateDetailedScoreSettingAction(f: FormData) {
      await run({
        type: "room.score-mode",
        scoreMode: f.has("detailedScoreEnabled") ? "detailed" : "winner_only",
      });
    },
    async generateScheduleAction(f: FormData) {
      await run({
        type: "schedule.generate",
        scheduleVariant: Number(f.get("scheduleVariant")),
        shuffle: f.has("shuffleEnabled"),
      });
    },
    async completeRoomAction() {
      await run({ type: "room.complete" });
    },
  };
}
