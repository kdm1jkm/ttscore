import type { GeneratedMatch } from "./types.ts";

const scheduleBeamWidth = 48;

export function optimizeRoundOrder(
  rounds: GeneratedMatch[][],
  memberOrder: Map<string, number>,
) {
  const playerIndexById = new Map<string, number>();
  for (const round of rounds) {
    for (const match of round) {
      if (!playerIndexById.has(match.playerAId)) {
        playerIndexById.set(match.playerAId, playerIndexById.size);
      }
      if (!playerIndexById.has(match.playerBId)) {
        playerIndexById.set(match.playerBId, playerIndexById.size);
      }
    }
  }

  const playerCount = playerIndexById.size;
  const lastPlayedAt = new Int32Array(playerCount);
  const optimized: GeneratedMatch[] = [];
  let previousA = -1;
  let previousB = -1;
  const idealGap = Math.max(1, ...rounds.map((round) => round.length));

  for (const round of rounds) {
    const orderedRound = optimizeSingleRound({
      idealGap,
      lastPlayedAt,
      memberOrder,
      nextSequenceIndex: optimized.length + 1,
      playerIndexById,
      previousA,
      previousB,
      round,
    });

    for (const match of orderedRound) {
      const sequenceIndex = optimized.length + 1;
      const sequencedMatch = { ...match, sequenceIndex };
      const a = playerIndexById.get(match.playerAId) ?? -1;
      const b = playerIndexById.get(match.playerBId) ?? -1;

      optimized.push(sequencedMatch);
      if (a >= 0) lastPlayedAt[a] = sequenceIndex;
      if (b >= 0) lastPlayedAt[b] = sequenceIndex;
      previousA = a;
      previousB = b;
    }
  }

  return optimized;
}

function optimizeSingleRound({
  idealGap,
  lastPlayedAt,
  memberOrder,
  nextSequenceIndex,
  playerIndexById,
  previousA,
  previousB,
  round,
}: {
  idealGap: number;
  lastPlayedAt: Int32Array;
  memberOrder: Map<string, number>;
  nextSequenceIndex: number;
  playerIndexById: Map<string, number>;
  previousA: number;
  previousB: number;
  round: GeneratedMatch[];
}) {
  const matchCount = round.length;
  if (matchCount <= 1) {
    return round;
  }

  const matchA = new Int32Array(matchCount);
  const matchB = new Int32Array(matchCount);
  for (let i = 0; i < matchCount; i += 1) {
    const match = round[i];
    matchA[i] = playerIndexById.get(match.playerAId) ?? -1;
    matchB[i] = playerIndexById.get(match.playerBId) ?? -1;
  }

  const matchKeys = round.map(
    (match) =>
      `${match.roundIndex}:${memberIndex(match.playerAId, memberOrder)}:${memberIndex(match.playerBId, memberOrder)}`,
  );
  const sortedMatchIndices = Array.from(
    { length: matchCount },
    (_, i) => i,
  ).sort((left, right) => matchKeys[left].localeCompare(matchKeys[right]));
  const matchRank = new Int32Array(matchCount);
  let currentMatchRank = 0;
  for (let i = 0; i < matchCount; i += 1) {
    if (
      i > 0 &&
      matchKeys[sortedMatchIndices[i]] !== matchKeys[sortedMatchIndices[i - 1]]
    ) {
      currentMatchRank = i;
    }
    matchRank[sortedMatchIndices[i]] = currentMatchRank;
  }

  // 풀리그 라운드 안에서는 각 선수가 최대 한 번만 등장하므로 depth별 비용을 미리 계산한다.
  const stepCost = new Float64Array(matchCount * matchCount);
  for (let depth = 0; depth < matchCount; depth += 1) {
    const sequenceIndex = nextSequenceIndex + depth;
    const rowOffset = depth * matchCount;
    for (let i = 0; i < matchCount; i += 1) {
      const a = matchA[i];
      const b = matchB[i];
      let cost =
        depth === 0 &&
        (a === previousA ||
          a === previousB ||
          b === previousA ||
          b === previousB)
          ? 100_000
          : 0;
      cost += playerStepCost(lastPlayedAt[a], sequenceIndex, idealGap);
      cost += playerStepCost(lastPlayedAt[b], sequenceIndex, idealGap);
      stepCost[rowOffset + i] = cost;
    }
  }

  let beamCount = 1;
  let beamCost = new Float64Array(scheduleBeamWidth);
  let nextBeamCost = new Float64Array(scheduleBeamWidth);
  let beamLexRank = new Int32Array(scheduleBeamWidth);
  let nextBeamLexRank = new Int32Array(scheduleBeamWidth);
  let beamUsed = new Uint8Array(scheduleBeamWidth * matchCount);
  let nextBeamUsed = new Uint8Array(scheduleBeamWidth * matchCount);
  let beamOrder = new Int32Array(scheduleBeamWidth * matchCount);
  let nextBeamOrder = new Int32Array(scheduleBeamWidth * matchCount);

  const maxCandidates = scheduleBeamWidth * matchCount;
  const candCost = new Float64Array(maxCandidates);
  const candParent = new Int32Array(maxCandidates);
  const candMatch = new Int32Array(maxCandidates);
  const heap = new Int32Array(scheduleBeamWidth);
  const topCandidates: number[] = [];
  const lexOrder: number[] = [];

  function compareCandidates(left: number, right: number) {
    const costDiff = candCost[left] - candCost[right];
    if (costDiff !== 0) return costDiff;
    const parentDiff =
      beamLexRank[candParent[left]] - beamLexRank[candParent[right]];
    if (parentDiff !== 0) return parentDiff;
    return matchRank[candMatch[left]] - matchRank[candMatch[right]];
  }

  for (let depth = 0; depth < matchCount; depth += 1) {
    let candCount = 0;
    const rowOffset = depth * matchCount;

    for (let b = 0; b < beamCount; b += 1) {
      const baseCost = beamCost[b];
      const usedOffset = b * matchCount;
      for (let i = 0; i < matchCount; i += 1) {
        if (beamUsed[usedOffset + i] !== 0) continue;
        candCost[candCount] = baseCost + stepCost[rowOffset + i];
        candParent[candCount] = b;
        candMatch[candCount] = i;
        candCount += 1;
      }
    }

    // 최대 힙으로 상위 scheduleBeamWidth개만 추려 전체 정렬 비용을 피한다.
    let heapSize = 0;
    for (let k = 0; k < candCount; k += 1) {
      if (heapSize < scheduleBeamWidth) {
        let pos = heapSize;
        heap[pos] = k;
        heapSize += 1;
        while (pos > 0) {
          const parent = (pos - 1) >> 1;
          if (compareCandidates(heap[pos], heap[parent]) > 0) {
            const tmp = heap[pos];
            heap[pos] = heap[parent];
            heap[parent] = tmp;
            pos = parent;
          } else {
            break;
          }
        }
      } else if (compareCandidates(k, heap[0]) < 0) {
        heap[0] = k;
        let pos = 0;
        while (true) {
          const left = (pos << 1) + 1;
          if (left >= heapSize) break;
          const right = left + 1;
          let largest = left;
          if (
            right < heapSize &&
            compareCandidates(heap[right], heap[left]) > 0
          ) {
            largest = right;
          }
          if (compareCandidates(heap[largest], heap[pos]) > 0) {
            const tmp = heap[pos];
            heap[pos] = heap[largest];
            heap[largest] = tmp;
            pos = largest;
          } else {
            break;
          }
        }
      }
    }

    topCandidates.length = heapSize;
    for (let i = 0; i < heapSize; i += 1) {
      topCandidates[i] = heap[i];
    }
    topCandidates.sort(compareCandidates);

    for (let i = 0; i < heapSize; i += 1) {
      const cand = topCandidates[i];
      const parent = candParent[cand];
      const matchIdx = candMatch[cand];
      nextBeamCost[i] = candCost[cand];

      const srcOffset = parent * matchCount;
      const dstOffset = i * matchCount;
      for (let j = 0; j < matchCount; j += 1) {
        nextBeamUsed[dstOffset + j] = beamUsed[srcOffset + j];
      }
      nextBeamUsed[dstOffset + matchIdx] = 1;

      for (let j = 0; j < depth; j += 1) {
        nextBeamOrder[dstOffset + j] = beamOrder[srcOffset + j];
      }
      nextBeamOrder[dstOffset + depth] = matchIdx;
    }

    // 생존 상태들의 사전순 rank를 O(B log B)로 갱신해 문자열 비교를 제거한다.
    lexOrder.length = heapSize;
    for (let i = 0; i < heapSize; i += 1) {
      lexOrder[i] = i;
    }
    lexOrder.sort((left, right) => {
      const leftCand = topCandidates[left];
      const rightCand = topCandidates[right];
      const parentDiff =
        beamLexRank[candParent[leftCand]] - beamLexRank[candParent[rightCand]];
      if (parentDiff !== 0) return parentDiff;
      return matchRank[candMatch[leftCand]] - matchRank[candMatch[rightCand]];
    });
    let currentLexRank = 0;
    for (let i = 0; i < heapSize; i += 1) {
      if (i > 0) {
        const prevCand = topCandidates[lexOrder[i - 1]];
        const currCand = topCandidates[lexOrder[i]];
        if (
          beamLexRank[candParent[currCand]] !==
            beamLexRank[candParent[prevCand]] ||
          matchRank[candMatch[currCand]] !== matchRank[candMatch[prevCand]]
        ) {
          currentLexRank = i;
        }
      }
      nextBeamLexRank[lexOrder[i]] = currentLexRank;
    }

    beamCount = heapSize;
    [beamCost, nextBeamCost] = [nextBeamCost, beamCost];
    [beamLexRank, nextBeamLexRank] = [nextBeamLexRank, beamLexRank];
    [beamUsed, nextBeamUsed] = [nextBeamUsed, beamUsed];
    [beamOrder, nextBeamOrder] = [nextBeamOrder, beamOrder];
  }

  if (beamCount === 0) {
    return round;
  }

  const result: GeneratedMatch[] = new Array(matchCount);
  for (let i = 0; i < matchCount; i += 1) {
    result[i] = round[beamOrder[i]];
  }
  return result;
}

function playerStepCost(
  lastSequenceIndex: number,
  sequenceIndex: number,
  idealGap: number,
) {
  if (lastSequenceIndex === 0) {
    return 0;
  }
  const gap = sequenceIndex - lastSequenceIndex;
  const distanceFromIdeal = Math.abs(idealGap - gap);
  let cost = distanceFromIdeal * distanceFromIdeal;
  if (gap < idealGap) {
    cost += (idealGap - gap) * 1_000;
  }
  return cost;
}

function memberIndex(memberId: string, memberOrder: Map<string, number>) {
  return String(memberOrder.get(memberId) ?? Number.MAX_SAFE_INTEGER).padStart(
    6,
    "0",
  );
}
