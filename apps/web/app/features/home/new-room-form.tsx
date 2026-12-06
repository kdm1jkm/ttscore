import { useActionState } from "react";
import { Link } from "react-router";
import { Panel, PanelBody } from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { type RoomFormState, useFormActions } from "@/lib/form-actions";

const initialState: RoomFormState = { message: "" };

export function NewRoomForm() {
  const { createOneOnOneRoomAction } = useFormActions();
  const [state, action, pending] = useActionState(
    createOneOnOneRoomAction,
    initialState,
  );

  return (
    <Panel className="border-t border-primary/70">
      <PanelBody className="pt-6 max-[620px]:pt-5">
        <div className="grid gap-2 min-[620px]:grid-cols-2">
          <Button asChild className="h-11 w-full">
            <Link to="/create">만들기</Link>
          </Button>
          <form action={action} className="min-w-0">
            <Button
              aria-busy={pending}
              className="h-11 w-full"
              disabled={pending}
              type="submit"
              variant="outline"
            >
              {pending ? "1:1 경기 만드는 중" : "1:1 경기 바로 만들기"}
            </Button>
          </form>
        </div>
        {state.message ? (
          <p
            aria-live="polite"
            className="m-0 mt-2 text-sm font-bold text-destructive"
            role="alert"
          >
            {state.message}
          </p>
        ) : null}
      </PanelBody>
    </Panel>
  );
}
