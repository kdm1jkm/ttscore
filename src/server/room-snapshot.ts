import { getRoomByCode } from "./room-lookup.ts";
import { loadMatchSnapshots } from "./room-match-queries.ts";
import { loadRoomMembers } from "./room-members.ts";
import { createRoomSnapshotService } from "./room-snapshot-service.ts";

// SQLite is wired only at this composition root. The application service and
// projector do not depend on the database implementation.
export const loadRoomSnapshot = createRoomSnapshotService({
  findRoomByCode: getRoomByCode,
  loadMatches: loadMatchSnapshots,
  loadMembers: loadRoomMembers,
});
