import { useEffect, useMemo, useState } from "react";
import { generateRoundRobinVariants } from "../../../../domain/room/schedule/round-robin.ts";

export function useRoomScheduleVariant(memberCount: number) {
  const [scheduleVariant, setScheduleVariant] = useState(0);
  const scheduleOptions = useMemo(
    () =>
      generateRoundRobinVariants(
        Array.from({ length: memberCount }, (_, index) => String(index + 1)),
      ),
    [memberCount],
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
