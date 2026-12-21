import { index, type RouteConfig, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("changelog", "routes/changelog.tsx"),
  route("create", "routes/create.tsx"),
  route("admin", "routes/admin.tsx"),
  route("e/:eventCode", "routes/event.tsx"),
  route("c/:competitionCode", "routes/competition.tsx"),
  route("r/:roomCode", "routes/room-layout.tsx", [
    index("routes/room-index.tsx"),
    route("m/:matchIndex", "routes/match.tsx"),
    route(":tab", "routes/room-tab.tsx"),
    route("*", "routes/room-fallback.tsx"),
  ]),
] satisfies RouteConfig;
