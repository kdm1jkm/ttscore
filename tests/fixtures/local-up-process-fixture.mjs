import { runLocalUpCli } from "../../scripts/local-up.mjs";

const outcome = process.argv[2] ?? "interrupted";
if (!new Set(["normal", "interrupted", "failure"]).has(outcome)) {
  throw new Error(`Unsupported fixture outcome: ${outcome}`);
}

setInterval(() => {}, 1_000);

await runLocalUpCli({
  args: ["dev"],
  runLocalUpImpl: async ({ mode }) => {
    console.log("fixture:cleanup-complete");
    if (outcome === "failure") {
      throw new Error("fixture:run-failed");
    }
    return {
      config: {
        mode,
        projectName: "ttscore-dev-0123456789abcdef",
        appPort: 30_000,
      },
      interrupted: outcome === "interrupted",
    };
  },
});

console.log("fixture:unexpected-continuation");
