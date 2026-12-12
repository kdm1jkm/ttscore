import { maximumRoundRobinMembers } from "@ttscore/domain/room/rules";
import { generateRoundRobinVariants } from "@ttscore/domain/room/schedule/round-robin";
import { useEffect, useMemo, useState } from "react";

export function useRoomScheduleVariant(memberCount: number) {
  const [scheduleVariant, setScheduleVariant] = useState(0);
  const scheduleOptions = useMemo(
    () =>
      memberCount > maximumRoundRobinMembers
        ? []
        : generateRoundRobinVariants(
            Array.from({ length: memberCount }, (_, index) =>
              String(index + 1),
            ),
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
