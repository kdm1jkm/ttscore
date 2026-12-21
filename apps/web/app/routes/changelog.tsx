import Markdown from "react-markdown";
import { Shell } from "@/components/ttscore/app-chrome";
import changelog from "../../../../CHANGELOG.md?raw";

export default function Changelog() {
  return (
    <Shell className="max-w-[720px] py-8">
      <article className="text-base leading-7 [overflow-wrap:anywhere] [word-break:keep-all]">
        <Markdown
          skipHtml
          components={{
            h1: ({ children }) => (
              <h1 className="text-2xl font-semibold">{children}</h1>
            ),
            h2: ({ children }) => (
              <h2 className="mt-8 mb-2 text-lg font-semibold">{children}</h2>
            ),
            ul: ({ children }) => (
              <ul className="list-disc space-y-2 pl-6">{children}</ul>
            ),
          }}
        >
          {changelog}
        </Markdown>
      </article>
    </Shell>
  );
}
