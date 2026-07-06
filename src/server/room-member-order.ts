import type { WithId } from "../lib/id-index.ts";

export type MemberMoveDirection = "up" | "down";

export function memberSortOrderUpdates<Member extends WithId>(
  members: Member[],
) {
  return members.map((member, index) => ({
    memberId: member.id,
    sortOrder: index + 1,
  }));
}

export function memberMoveSwap<Member extends WithId>(
  members: Member[],
  memberId: string,
  direction: MemberMoveDirection,
) {
  const currentIndex = members.findIndex((member) => member.id === memberId);

  if (currentIndex < 0) {
    return null;
  }

  const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
  const current = members[currentIndex];
  const target = members[targetIndex];

  return current && target ? { current, target } : null;
}

export function memberMoveSortOrderUpdates<
  Member extends WithId & { sort_order: number },
>(members: Member[], memberId: string, direction: MemberMoveDirection) {
  const swap = memberMoveSwap(members, memberId, direction);

  return swap
    ? [
        { memberId: swap.current.id, sortOrder: swap.target.sort_order },
        { memberId: swap.target.id, sortOrder: swap.current.sort_order },
      ]
    : [];
}

export function shuffledMemberOrder<Member extends WithId>(
  members: Member[],
  randomIndex: (exclusiveMax: number) => number,
) {
  if (members.length < 2) {
    return members;
  }

  const shuffled = [...members];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const targetIndex = randomIndex(index + 1);
    const current = shuffled[index];
    const target = shuffled[targetIndex];

    if (current && target) {
      shuffled[index] = target;
      shuffled[targetIndex] = current;
    }
  }

  if (shuffled.every((member, index) => member.id === members[index]?.id)) {
    const first = shuffled.shift();

    if (first) {
      shuffled.push(first);
    }
  }

  return shuffled;
}
