import { createHash } from "node:crypto";

export function hashCompetitionDsl(canonicalJson: string) {
  return createHash("sha256").update(canonicalJson, "utf8").digest("hex");
}
