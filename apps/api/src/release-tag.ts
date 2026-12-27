/**
 * 배포된 커밋의 릴리스 태그(vYY.MMDD.R 또는 기존 YY.MM-NN, YY.MM.NN)를 GitHub 공개 API에서 찾는다.
 *
 * main 배포와 태그 생성이 동시에 일어나 빌드 시점에는 태그가 없으므로 실행 중에 조회한다.
 * 찾은 태그는 프로세스가 끝날 때까지 유지하고, 찾지 못하면 retryMs 동안 다시 조회하지 않는다.
 */
export type ReleaseTagResolver = () => Promise<string | null>;

export type ReleaseTagOptions = {
  sourceCommit: string | undefined;
  repository?: string;
  fetch?: typeof fetch;
  now?: () => number;
  retryMs?: number;
};

type GitHubTag = { name: string; commit: { sha: string } };

export function createReleaseTagResolver(
  options: ReleaseTagOptions,
): ReleaseTagResolver {
  const sourceCommit = options.sourceCommit?.trim().toLowerCase() ?? "";
  if (!sourceCommit) return async () => null;

  const repository = options.repository ?? "kdm1jkm/ttscore";
  const fetchImpl = options.fetch ?? fetch;
  const now = options.now ?? Date.now;
  const retryMs = options.retryMs ?? 60_000;
  let found: string | null = null;
  let lastAttemptAt = Number.NEGATIVE_INFINITY;
  let inFlight: Promise<string | null> | null = null;

  async function lookup() {
    try {
      const response = await fetchImpl(
        `https://api.github.com/repos/${repository}/tags?per_page=100`,
        {
          headers: { Accept: "application/vnd.github+json" },
          signal: AbortSignal.timeout(5_000),
        },
      );
      if (!response.ok) return null;
      const tags = (await response.json()) as GitHubTag[];
      return (
        tags.find((tag) => tag.commit.sha.startsWith(sourceCommit))?.name ??
        null
      );
    } catch {
      return null;
    }
  }

  return async () => {
    if (found) return found;
    if (inFlight) return inFlight;
    if (now() - lastAttemptAt < retryMs) return null;
    lastAttemptAt = now();
    inFlight = lookup().then((tag) => {
      found = tag;
      inFlight = null;
      return tag;
    });
    return inFlight;
  };
}
