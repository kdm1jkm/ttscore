"use client";

import { useEffect, useMemo, useState } from "react";
import type { RoomSnapshot } from "@/server/rooms";
import { generateRoundRobinVariants } from "@/server/tournament";

export function useRoomScheduleVariant(members: RoomSnapshot["members"]) {
  const [scheduleVariant, setScheduleVariant] = useState(0);
  const scheduleOptions = useMemo(
    () =>
      generateRoundRobinVariants(members.map((_, index) => String(index + 1))),
    [members],
  );

  useEffect(() => {
    if (
      scheduleOptions.length > 0 &&
      !scheduleOptions.some((option) => option.index === scheduleVariant)
    ) {
      setScheduleVariant(0);
    }
  }, [scheduleOptions, scheduleVariant]);

  return { scheduleOptions, scheduleVariant, setScheduleVariant };
}
