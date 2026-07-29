import { RoomCompleteDialogAppearance } from "@/components/ui/app/r/[roomCode]/_controls/room-complete-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogActions,
  DialogDescription,
  DialogHeader,
  DialogPanel,
  DialogTitle,
} from "@/components/ui/dialog";
import { completeRoomAction } from "../../../_actions/room/actions.ts";

export function CompleteRoomDialog({
  onClose,
  roomCode,
}: {
  onClose: () => void;
  roomCode: string;
}) {
  return (
    <Dialog closeLabel="경기 종료 확인 닫기" onClose={onClose}>
      <DialogPanel aria-labelledby="complete-room-title">
        <DialogHeader>
          <DialogTitle id="complete-room-title">대회를 종료할까요?</DialogTitle>
          <DialogDescription>
            종료 후에는 점수를 입력하거나 정정할 수 없고 결과만 볼 수 있습니다.
          </DialogDescription>
        </DialogHeader>
        <DialogActions>
          <Button onClick={onClose} type="button" variant="outline">
            취소
          </Button>
          <form action={completeRoomAction}>
            <input type="hidden" name="roomCode" value={roomCode} />
            <RoomCompleteDialogAppearance
              as={Button}
              part="button"
              type="submit"
              variant="destructive"
            >
              종료
            </RoomCompleteDialogAppearance>
          </form>
        </DialogActions>
      </DialogPanel>
    </Dialog>
  );
}
