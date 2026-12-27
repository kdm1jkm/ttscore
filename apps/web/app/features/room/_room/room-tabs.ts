export function roomHref(roomCode: string) {
  return `/r/${roomCode}`;
}

export function roomMatchHref({
  matchIndex,
  roomCode,
}: {
  matchIndex: number;
  roomCode: string;
}) {
  return `${roomHref(roomCode)}/m/${matchIndex}`;
}
