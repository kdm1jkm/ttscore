import { Children, type ReactNode } from "react";
import Markdown from "react-markdown";
import { Shell } from "@/components/ttscore/app-chrome";
import changelog from "../../../../CHANGELOG.md?raw";

const CATEGORY_DOT_CLASS = {
  New: "bg-primary",
  Improve: "bg-muted-foreground/55",
  Fix: "bg-destructive",
} as const;

type ChangelogCategory = keyof typeof CATEGORY_DOT_CLASS;

const CATEGORY_PREFIX_PATTERN = /^\[(New|Improve|Fix)\]\s+/;

function parseChangelogItem(children: ReactNode): {
  category: ChangelogCategory | null;
  content: ReactNode;
} {
  const items = Children.toArray(children);
  const first = items[0];

  if (typeof first !== "string") {
    return { category: null, content: children };
  }

  const match = CATEGORY_PREFIX_PATTERN.exec(first);
  if (!match) {
    return { category: null, content: children };
  }

  const category = match[1] as ChangelogCategory;
  const remainder = first.slice(match[0].length);
  const content = remainder ? [remainder, ...items.slice(1)] : items.slice(1);

  return { category, content };
}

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
            ul: ({ children }) => <ul className="space-y-2">{children}</ul>,
            li: ({ children }) => {
              const { category, content } = parseChangelogItem(children);

              if (!category) {
                return <li className="ml-4 list-disc pl-2">{children}</li>;
              }

              return (
                <li className="grid grid-cols-[64px_1fr] items-start gap-2">
                  <span className="inline-flex h-7 items-center gap-1 text-xs font-medium whitespace-nowrap text-muted-foreground">
                    <span
                      aria-hidden="true"
                      className={`size-1.5 shrink-0 rounded-full ${CATEGORY_DOT_CLASS[category]}`}
                    />
                    {category}
                  </span>
                  <span className="min-w-0">{content}</span>
                </li>
              );
            },
          }}
        >
          {changelog}
        </Markdown>
      </article>
    </Shell>
  );
}
