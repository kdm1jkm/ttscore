import { redirect } from "react-router";
import type { Route } from "./+types/room-fallback";
export function clientLoader({ params }: Route.ClientLoaderArgs) {
  throw redirect(`/r/${params.roomCode}`);
}
export default function Screen() {
  return null;
}
