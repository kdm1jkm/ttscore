import type {
  AdminDeleteResponse,
  AdminResourceItem,
} from "@ttscore/protocol/http/admin";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogActions,
  DialogDescription,
  DialogHeader,
  DialogPanel,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AdminApiError,
  deleteAdminResource,
  isUnauthorized,
} from "@/lib/admin-api-client";
import { adminKindLabels } from "./admin-view-model";

export type AdminDeleteOutcome =
  | { kind: "deleted"; response: AdminDeleteResponse }
  | { kind: "missing" };

export function AdminDeleteDialog({
  item,
  onClose,
  onDone,
  onUnauthorized,
}: {
  item: AdminResourceItem;
  onClose: () => void;
  onDone: (outcome: AdminDeleteOutcome) => void;
  onUnauthorized: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nounObject = adminKindLabels[item.kind].nounObject;

  async function confirm() {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const response = await deleteAdminResource(item.kind, item.id);
      onDone({ kind: "deleted", response });
    } catch (caught) {
      if (isUnauthorized(caught)) {
        onUnauthorized();
      } else if (caught instanceof AdminApiError && caught.status === 404) {
        onDone({ kind: "missing" });
      } else {
        setError("삭제하지 못했습니다. 다시 시도해 주세요.");
        setPending(false);
      }
    }
  }

  return (
    <Dialog closeLabel="삭제 확인 닫기" onClose={pending ? () => {} : onClose}>
      <DialogPanel aria-labelledby="admin-delete-title">
        <DialogHeader>
          <DialogTitle
            id="admin-delete-title"
            className="[word-break:keep-all]"
          >
            ‘{item.name}’ {nounObject} 삭제할까요?
          </DialogTitle>
          <DialogDescription>
            참가자, 경기, 결과가 모두 영구히 지워지고 되돌릴 수 없습니다. 지금
            접속한 사람은 바로 연결이 끊깁니다.
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <p
            className="m-0 text-[13px] leading-5 text-destructive"
            role="alert"
          >
            {error}
          </p>
        ) : null}
        <DialogActions>
          <Button
            disabled={pending}
            onClick={onClose}
            type="button"
            variant="outline"
          >
            취소
          </Button>
          <Button
            disabled={pending}
            onClick={confirm}
            type="button"
            variant="destructive"
          >
            {pending ? "삭제 중" : "영구 삭제"}
          </Button>
        </DialogActions>
      </DialogPanel>
    </Dialog>
  );
}
