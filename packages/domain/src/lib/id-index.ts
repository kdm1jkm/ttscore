export type WithId = { id: string };

export function idIndexById<Item extends WithId>(items: Item[]) {
  return new Map(items.map((item, index) => [item.id, index + 1]));
}
