import type { MatchFormat } from "@/server/tournament";

export function settingsFormData(roomCode: string, matchFormat: MatchFormat) {
  const formData = new FormData();

  formData.set("roomCode", roomCode);
  formData.set("matchFormat", matchFormat);

  return formData;
}
