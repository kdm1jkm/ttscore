/** 빌드 시점에 vite.config.ts가 주입하는 배포 채널과 커밋. */
export type BuildChannel = "main" | "dev" | "pr" | "local";
export type BuildInfo = { channel: BuildChannel; sha: string };

export type VersionLabel = { text: string; href: string | null };

const repositoryUrl = "https://github.com/kdm1jkm/ttscore";

/** PR 미리보기 주소(`pr-12.ttscore…`, `12.ttscore-prev…`)의 첫 레이블에서 PR 번호를 읽는다. */
export function previewPullNumber(hostname: string): number | null {
  const match = /^(?:pr-)?(\d+)\./.exec(hostname);
  return match ? Number(match[1]) : null;
}

/** footer에 표시할 버전 문구와 GitHub 링크를 만든다. */
export function describeBuild(
  build: BuildInfo,
  context: { hostname?: string; tag?: string | null } = {},
): VersionLabel {
  const sha = build.sha.slice(0, 7);
  const commitHref = sha ? `${repositoryUrl}/commit/${build.sha}` : null;
  const withSha = (prefix: string) => (sha ? `${prefix} · ${sha}` : prefix);

  switch (build.channel) {
    case "main":
      return context.tag
        ? {
            text: context.tag,
            href: `${repositoryUrl}/releases/tag/${context.tag}`,
          }
        : { text: withSha("main"), href: commitHref };
    case "dev":
      return { text: withSha("dev"), href: commitHref };
    case "pr": {
      const pull = context.hostname
        ? previewPullNumber(context.hostname)
        : null;
      return pull === null
        ? { text: withSha("PR"), href: commitHref }
        : {
            text: withSha(`PR #${pull}`),
            href: `${repositoryUrl}/pull/${pull}`,
          };
    }
    case "local":
      return { text: withSha("local"), href: null };
  }
}
