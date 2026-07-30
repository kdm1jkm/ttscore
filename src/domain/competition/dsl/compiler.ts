import { compileIr } from "./graph.ts";
import {
  canonicalStringify,
  failure,
  parseCompetitionDslSource,
  zodIssues,
} from "./parser.ts";
import { competitionDslV1Schema } from "./schema.ts";
import { validateCompetitionDslSemantics } from "./semantic.ts";
import type {
  CompetitionDslResult,
  CompiledCompetitionDslV1,
} from "./types.ts";

export function compileCompetitionDsl(
  text: string,
): CompetitionDslResult<CompiledCompetitionDslV1> {
  const parsed = parseCompetitionDslSource(text);
  if (!parsed.success) {
    return parsed;
  }

  const executable = competitionDslV1Schema.safeParse(parsed.data);
  if (!executable.success) {
    return failure(zodIssues(executable.error.issues));
  }

  const semantic = validateCompetitionDslSemantics(executable.data);
  if (!semantic.success) {
    return semantic;
  }

  const canonicalJson = canonicalStringify(executable.data);
  return {
    success: true,
    data: {
      dsl: executable.data,
      canonicalJson,
      ir: compileIr(semantic.data),
    },
  };
}
