import { useEffect, useState } from "react";
import { getVersion } from "@/lib/api-client";
import { type BuildInfo, describeBuild } from "@/lib/build-info";

declare const __APP_BUILD__: BuildInfo;

const linkClassName =
  "inline-flex items-center hover:text-foreground pointer-coarse:min-h-12";

/**
 * 배포 버전 표시. 빌드 HTML은 주소를 모르므로 첫 렌더는 빌드 정보만 쓰고,
 * 마운트 후 주소의 PR 번호와 main 배포의 릴리스 태그를 반영한다.
 */
export function AppVersion() {
  const [context, setContext] = useState<{
    hostname?: string;
    tag?: string | null;
  }>({});

  useEffect(() => {
    const hostname = window.location.hostname;
    setContext({ hostname });
    if (__APP_BUILD__.channel !== "main") return;
    const controller = new AbortController();
    getVersion(controller.signal)
      .then(({ tag }) => setContext({ hostname, tag }))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const label = describeBuild(__APP_BUILD__, context);
  if (!label.href) return <span>{label.text}</span>;
  return (
    <a
      href={label.href}
      target="_blank"
      rel="noreferrer"
      className={linkClassName}
    >
      {label.text}
    </a>
  );
}
