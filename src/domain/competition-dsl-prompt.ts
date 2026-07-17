import {
  type CompetitionDslTemplateKind,
  createCompetitionDslTemplateJson,
} from "./competition-dsl-templates.ts";
import { competitionDslLimits } from "./competition-dsl-types.ts";

export const competitionDslPromptMaxRequestLength = 4_000;

export function createCompetitionDslPrompt(input: {
  template: CompetitionDslTemplateKind;
  userRequest: string;
}) {
  const userRequest = input.userRequest
    .trim()
    .slice(0, competitionDslPromptMaxRequestLength);
  const template = createCompetitionDslTemplateJson(input.template);

  return [
    "TTScore Competition DSL v1 JSON을 작성하세요.",
    "",
    "반드시 지킬 규칙:",
    "- 설명이나 Markdown 코드 블록 없이 JSON object 하나만 출력합니다.",
    '- 최상위 필드는 "dslVersion", "root"만 사용합니다.',
    '- dslVersion은 1이고 node.kind는 "round_robin" 또는 "single_elimination"입니다.',
    '- node는 "key", "kind", "participants", "children"만 가집니다.',
    '- participant source는 "competition_entries" 또는 descendant node의 "room_result"만 사용합니다.',
    '- selector는 "all", "balanced_partition", "rank", "winner"만 사용합니다.',
    "- room_result는 현재 node의 descendant key만 참조합니다.",
    "- node key는 소문자로 시작하고 소문자·숫자·하이픈만 사용하며 전체에서 고유해야 합니다.",
    `- 최대 ${competitionDslLimits.maxNodes}개 node, 깊이 ${competitionDslLimits.maxDepth}, rank ${competitionDslLimits.maxRank}까지입니다.`,
    "- DB ID, UUID, URL, access code, revision, JavaScript, SQL, 정규식과 실행 표현식을 넣지 않습니다.",
    "- 이름, 참가 정원, 경기 세트 형식, 상세 점수와 핸디캡 등 구조가 아닌 값은 넣지 않습니다.",
    "- null과 빈 rank positions를 실제 구조값으로 모두 채웁니다.",
    "",
    "사용자 요구:",
    "<user_request>",
    userRequest || "요구가 비어 있습니다. 템플릿의 구조를 유지해 완성하세요.",
    "</user_request>",
    "",
    "기준 템플릿:",
    template,
  ].join("\n");
}
