import { Check, Copy, QrCode, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { RoomShareUrls } from "@/domain/room-types";
import { copyText } from "@/lib/copy-text";
import { RoomShareQrModal } from "./room-share-qr-modal";

const shareTargets = [
  { label: "편집", value: "edit" },
  { label: "읽기 전용", value: "view" },
] as const;

export function RoomShare({ shareUrls }: { shareUrls: RoomShareUrls }) {
  const [copiedShareKind, setCopiedShareKind] =
    useState<(typeof shareTargets)[number]["value"]>();
  const [shareKind, setShareKind] =
    useState<(typeof shareTargets)[number]["value"]>("edit");
  const [qrOpen, setQrOpen] = useState(false);
  const copiedResetTimer = useRef<number>(undefined);
  const shareLabel =
    shareTargets.find((target) => target.value === shareKind)?.label ?? "공유";
  const copiedShareLabel = shareTargets.find(
    (target) => target.value === copiedShareKind,
  )?.label;

  useEffect(
    () => () => {
      window.clearTimeout(copiedResetTimer.current);
    },
    [],
  );

  async function copyShareUrl() {
    await copyText(shareUrls[shareKind]);
    window.clearTimeout(copiedResetTimer.current);
    setCopiedShareKind(shareKind);
    copiedResetTimer.current = window.setTimeout(
      () => setCopiedShareKind(undefined),
      1600,
    );
  }

  function showShareQr() {
    setQrOpen(true);
  }

  return (
    <>
      <section aria-label="공유" className="w-fit shrink-0">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" type="button" variant="outline">
              {copiedShareLabel ? <Check /> : <Share2 />}
              <span aria-live="polite">
                {copiedShareLabel ? `${copiedShareLabel} 링크 복사됨` : "공유"}
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuCheckboxItem
              checked={shareKind === "view"}
              onCheckedChange={(checked) =>
                setShareKind(checked ? "view" : "edit")
              }
              onSelect={(event) => event.preventDefault()}
            >
              읽기 전용
            </DropdownMenuCheckboxItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => {
                void copyShareUrl();
              }}
            >
              <Copy />
              {shareLabel} 링크 복사
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={showShareQr}>
              <QrCode />
              {shareLabel} QR 표시
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </section>

      {qrOpen ? (
        <RoomShareQrModal
          onClose={() => setQrOpen(false)}
          shareLabel={shareLabel}
          shareUrl={shareUrls[shareKind]}
        />
      ) : null}
    </>
  );
}
