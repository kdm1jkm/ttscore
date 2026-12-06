import type { ApiError } from "@ttscore/protocol/errors";
import { createRoomDraftSchema } from "@ttscore/protocol/http/rooms";
import { useNavigate, useRevalidator } from "react-router";
import * as api from "./api-client";
export type CompetitionFormState = {
  message: string;
  revision?: number;
  issues?: ApiError["error"]["issues"];
  status?: "draft" | "compiled" | "running" | "completed";
  started?: boolean;
  conflict?: "stale-revision";
};
export type ResourceFormState = CompetitionFormState;
export type RoomFormState = { message: string };
const value = (f: FormData, key: string) => String(f.get(key) ?? "");
const code = (f: FormData) => value(f, "code");
const revision = (f: FormData) => ({
  expectedRevision: Number(f.get("expectedRevision")),
});
export function useFormActions() {
  const navigate = useNavigate();
  const { revalidate } = useRevalidator();
  async function go(prefix: string, result: { editCode: string }) {
    await navigate(`/${prefix}/${result.editCode}`);
    return undefined;
  }
  function wrap(
    run: (f: FormData) => Promise<Partial<CompetitionFormState> | undefined>,
  ) {
    return async (
      _: CompetitionFormState,
      f: FormData,
    ): Promise<CompetitionFormState> => {
      try {
        const result = await run(f);
        if (result) await revalidate();
        return { message: "저장했습니다.", ...result };
      } catch (e) {
        return {
          message: e instanceof Error ? e.message : "저장하지 못했습니다.",
          ...(e instanceof api.ApiClientError
            ? {
                issues: e.issues,
                conflict:
                  e.code === "stale_revision" ? "stale-revision" : undefined,
              }
            : {}),
        };
      }
    };
  }
  return {
    createOneOnOneRoomAction: wrap(async () =>
      go("r", await api.createRoom({ kind: "one-on-one" })),
    ),
    createRoomWithSetupAction: wrap(async (f) =>
      go(
        "r",
        await api.createRoom({
          kind: "setup",
          draft: createRoomDraftSchema.parse(JSON.parse(value(f, "draft"))),
        }),
      ),
    ),
    createEventAction: wrap(async (f) =>
      go("e", await api.createEvent({ name: value(f, "name") })),
    ),
    createStandaloneCompetitionAction: wrap(async (f) =>
      go("c", await api.createCompetition({ name: value(f, "name") })),
    ),
    createEventCompetitionAction: wrap(async (f) =>
      go(
        "c",
        await api.createEventCompetition(code(f), { name: value(f, "name") }),
      ),
    ),
    updateEventNameAction: wrap(async (f) =>
      api.updateEventName(code(f), { ...revision(f), name: value(f, "name") }),
    ),
    saveCompetitionDslAction: wrap(async (f) =>
      api.saveCompetitionDsl(code(f), {
        ...revision(f),
        dslText: value(f, "dsl"),
      }),
    ),
    applyCompetitionDslAction: wrap(async (f) =>
      api.compileCompetitionDsl(code(f), {
        ...revision(f),
        dslText: value(f, "dsl"),
      }),
    ),
    saveCompetitionEntriesAction: wrap(async (f) =>
      api.saveCompetitionEntries(code(f), {
        ...revision(f),
        entriesText: value(f, "entries"),
      }),
    ),
    startCompetitionAction: wrap(async (f) =>
      api.startCompetition(code(f), revision(f)),
    ),
    advanceCompetitionAction: wrap(async (f) =>
      api.advanceCompetition(code(f), value(f, "nodeKey"), revision(f)),
    ),
  };
}
