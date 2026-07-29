import {
  collectTemplates,
  type ExpandedGraph,
  expandGraph,
  isStrictDescendant,
  resolvePartitionIndex,
  resolveRoomTargets,
  validateExpandedGraph,
  validateRoomKind,
} from "./graph.ts";
import { failure, issue } from "./parser.ts";
import type {
  CompetitionDslCompiledParticipantSource,
  CompetitionDslIssue,
  CompetitionDslResult,
  CompetitionDslV1,
} from "./types.ts";
import { competitionDslLimits } from "./types.ts";

export function validateCompetitionDslSemantics(
  dsl: CompetitionDslV1,
): CompetitionDslResult<ExpandedGraph> {
  const collected = collectTemplates(dsl);
  if (collected.issues.length > 0) {
    return failure(collected.issues);
  }

  if (dsl.root.repeat !== undefined) {
    return failure([
      issue(
        "root_cannot_repeat",
        "root는 반복할 수 없습니다. 반복 node는 root의 자식으로 선언해야 합니다.",
        ["root", "repeat"],
      ),
    ]);
  }

  const graph = expandGraph(collected.templates);
  const graphIssues = validateExpandedGraph(graph);
  if (graphIssues.length > 0) {
    return failure(graphIssues);
  }

  const issues: CompetitionDslIssue[] = [];
  const usedCompetitionPartitions = new Set<string>();
  let competitionEntriesUsed = false;
  let allCompetitionEntriesUsed = false;

  for (const expandedNode of graph.nodes) {
    if (issues.length >= competitionDslLimits.maxErrors) break;

    const info = collected.templates.get(expandedNode.templateKey);
    if (!info) continue;

    validateRoomKind(expandedNode, info.path, issues);
    const normalized: CompetitionDslCompiledParticipantSource[] = [];
    const localRoomSelections = new Set<string>();
    let knownCapacity = 0;
    let hasUnknownCapacity = false;
    let hasAllEntries = false;

    for (const [index, participant] of info.node.participants.entries()) {
      if (issues.length >= competitionDslLimits.maxErrors) break;
      const participantPath = [...info.path, "participants", index];

      if (participant.source.kind === "competition_entries") {
        competitionEntriesUsed = true;
        if (participant.selector.kind === "all") {
          hasAllEntries = true;
          hasUnknownCapacity = true;
          if (allCompetitionEntriesUsed || usedCompetitionPartitions.size > 0) {
            issues.push(
              issue(
                "competition_source_overlap",
                "competition_entries 전체 source와 분할 source는 함께 사용할 수 없습니다.",
                participantPath,
              ),
            );
          }
          allCompetitionEntriesUsed = true;
          normalized.push({
            source: { kind: "competition_entries" },
            selector: { kind: "all" },
          });
          continue;
        }

        if (participant.selector.kind !== "balanced_partition") {
          continue;
        }

        if (hasAllEntries || allCompetitionEntriesUsed) {
          issues.push(
            issue(
              "competition_source_overlap",
              "competition_entries 전체 source와 분할 source는 함께 사용할 수 없습니다.",
              participantPath,
            ),
          );
        }

        const partitionIndex = resolvePartitionIndex(
          participant.selector.partitionIndex,
          expandedNode.repeatIndex,
          participantPath,
          issues,
        );
        if (partitionIndex === null) continue;

        if (
          partitionIndex >= participant.selector.partitionCount ||
          participant.selector.partitionCount < 2
        ) {
          issues.push(
            issue(
              "invalid_partition",
              "partitionIndex는 partitionCount보다 작아야 합니다.",
              [...participantPath, "selector", "partitionIndex"],
            ),
          );
          continue;
        }

        const partitionKey = `${participant.selector.partitionCount}:${partitionIndex}`;
        if (usedCompetitionPartitions.has(partitionKey)) {
          issues.push(
            issue(
              "partition_overlap",
              "같은 competition entries partition을 여러 node에서 사용할 수 없습니다.",
              [...participantPath, "selector"],
            ),
          );
        }
        usedCompetitionPartitions.add(partitionKey);
        knownCapacity += participant.selector.partitionSize;
        normalized.push({
          source: { kind: "competition_entries" },
          selector: {
            kind: "balanced_partition",
            partitionIndex,
            partitionCount: participant.selector.partitionCount,
            partitionSize: participant.selector.partitionSize,
            emptyPolicy: participant.selector.emptyPolicy,
          },
        });
        continue;
      }

      const targetInfo = collected.templates.get(participant.source.roomKey);
      if (!targetInfo) {
        issues.push(
          issue(
            "unknown_room_result_source",
            "room_result source가 존재하지 않는 node를 참조합니다.",
            [...participantPath, "source", "roomKey"],
          ),
        );
        continue;
      }

      if (
        !isStrictDescendant(
          targetInfo.node.key,
          info.node.key,
          collected.parentKeys,
        )
      ) {
        issues.push(
          issue(
            "invalid_room_result_source",
            "room_result source는 현재 node의 descendant여야 합니다.",
            [...participantPath, "source", "roomKey"],
          ),
        );
        continue;
      }

      const selector = participant.selector;
      if (
        selector.kind !== "rank" &&
        selector.kind !== "rank_per_repeat" &&
        selector.kind !== "winner"
      ) {
        continue;
      }
      if (
        (selector.kind === "rank" || selector.kind === "rank_per_repeat") &&
        new Set(selector.positions).size !== selector.positions.length
      ) {
        issues.push(
          issue("duplicate_rank", "rank positions는 중복될 수 없습니다.", [
            ...participantPath,
            "selector",
            "positions",
          ]),
        );
        continue;
      }

      if (
        selector.kind === "rank_per_repeat" &&
        targetInfo.node.repeat === undefined
      ) {
        issues.push(
          issue(
            "repeat_selector_requires_repeat",
            "rank_per_repeat은 repeat이 선언된 descendant에서만 사용할 수 있습니다.",
            [...participantPath, "selector", "kind"],
          ),
        );
        continue;
      }
      if (selector.kind === "rank" && targetInfo.node.repeat !== undefined) {
        issues.push(
          issue(
            "rank_requires_repeat_selector",
            "반복 descendant의 순위를 고를 때는 rank_per_repeat을 사용해야 합니다.",
            [...participantPath, "selector", "kind"],
          ),
        );
        continue;
      }

      const concreteTargets = resolveRoomTargets(
        targetInfo.node,
        expandedNode,
        graph,
        selector.kind,
        participantPath,
        issues,
      );
      if (concreteTargets.length === 0) continue;

      const positions =
        selector.kind === "rank" || selector.kind === "rank_per_repeat"
          ? selector.positions
          : [];
      for (const target of concreteTargets) {
        if (selector.kind === "rank" || selector.kind === "rank_per_repeat") {
          for (const position of positions) {
            if (position > target.slots) {
              issues.push(
                issue(
                  "rank_out_of_range",
                  `rank ${position}은 source node의 slots ${target.slots}를 초과합니다.`,
                  [...participantPath, "selector", "positions"],
                ),
              );
            }
            const selectionKey = `${target.key}:rank:${position}`;
            if (localRoomSelections.has(selectionKey)) {
              issues.push(
                issue(
                  "source_overlap",
                  "같은 Room 결과의 rank를 여러 번 입력으로 사용할 수 없습니다.",
                  participantPath,
                ),
              );
            }
            localRoomSelections.add(selectionKey);
            knownCapacity += 1;
          }
        } else {
          const selectionKey = `${target.key}:winner`;
          if (localRoomSelections.has(selectionKey)) {
            issues.push(
              issue(
                "source_overlap",
                "같은 Room 결과의 winner를 여러 번 입력으로 사용할 수 없습니다.",
                participantPath,
              ),
            );
          }
          localRoomSelections.add(selectionKey);
          knownCapacity += 1;
        }

        normalized.push({
          source: { kind: "room_result", roomKey: target.key },
          selector:
            selector.kind === "winner"
              ? { kind: "winner" }
              : { kind: "rank", positions: [...selector.positions] },
        });
      }
    }

    if (hasAllEntries && info.node.participants.length !== 1) {
      issues.push(
        issue(
          "all_source_must_be_only_participant",
          "competition_entries all은 node의 유일한 participant source여야 합니다.",
          [...info.path, "participants"],
        ),
      );
    }
    if (!hasUnknownCapacity && knownCapacity !== expandedNode.slots) {
      issues.push(
        issue(
          "slot_capacity_mismatch",
          `participant source capacity ${knownCapacity}와 slots ${expandedNode.slots}가 일치해야 합니다.`,
          [...info.path, "slots"],
        ),
      );
    }

    expandedNode.participants = normalized;
  }

  if (
    competitionEntriesUsed &&
    usedCompetitionPartitions.size > 0 &&
    issues.length === 0
  ) {
    const partitionCounts = new Set<number>();
    for (const key of usedCompetitionPartitions) {
      partitionCounts.add(Number(key.split(":")[0]));
    }
    if (partitionCounts.size > 1) {
      issues.push(
        issue(
          "partition_scheme_mismatch",
          "competition entries 분할 source는 하나의 partitionCount 체계만 사용해야 합니다.",
          ["root"],
        ),
      );
    }
  }

  return issues.length > 0 ? failure(issues) : { success: true, data: graph };
}
