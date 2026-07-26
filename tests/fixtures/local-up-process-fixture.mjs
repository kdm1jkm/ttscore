import { runLocalUpCli } from "../../scripts/local-up.mjs";

setInterval(() => {}, 1_000);

await runLocalUpCli({
  args: ["dev"],
  runLocalUpImpl: async ({ mode }) => {
    console.log("fixture:cleanup-complete");
    return {
      config: {
        mode,
        projectName: "ttscore-dev-0123456789abcdef",
        appPort: 30_000,
      },
      interrupted: true,
    };
  },
});

console.log("fixture:unexpected-continuation");
