type MemberWithId = { id: string };

export function shuffledMemberOrder<Member extends MemberWithId>(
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
