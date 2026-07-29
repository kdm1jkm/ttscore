import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";

export function readUiContractSource(path: string, _encoding = "utf8") {
  const absolutePath = isAbsolute(path) ? path : resolve(path);
  const sources = [readFileSync(absolutePath, "utf8")];
  const sourcePath = relative(process.cwd(), absolutePath).replaceAll(
    "\\",
    "/",
  );
  const mirroredPath = appearancePath(sourcePath);

  if (mirroredPath && existsSync(mirroredPath)) {
    sources.push(readFileSync(mirroredPath, "utf8"));
  }

  if (sourcePath.includes("/c/[competitionCode]/competition-console.tsx")) {
    sources.push(
      readFileSync(
        join(process.cwd(), "src/components/ui/competition-tree-node.tsx"),
        "utf8",
      ),
    );
  }

  if (sourcePath.includes("/r/[roomCode]/_matrix/")) {
    sources.push(
      readFileSync(
        join(process.cwd(), "src/components/ui/room-matrix.tsx"),
        "utf8",
      ),
    );
  }

  if (sourcePath === "src/components/ttscore/theme-selector.tsx") {
    sources.push(
      readFileSync(
        join(process.cwd(), "src/components/ui/theme-swatch.tsx"),
        "utf8",
      ),
    );
  }

  return sources.join("\n");
}

function appearancePath(sourcePath: string) {
  if (sourcePath.startsWith("src/app/")) {
    return join(
      process.cwd(),
      sourcePath.replace("src/app/", "src/components/ui/app/"),
    );
  }

  if (sourcePath.startsWith("src/components/ttscore/")) {
    return join(
      process.cwd(),
      sourcePath.replace(
        "src/components/ttscore/",
        "src/components/ui/appearance/ttscore/",
      ),
    );
  }

  return null;
}
