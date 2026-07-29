import { Check, Copy, QrCode, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { RoomShareAppearance } from "@/components/ui/app/r/[roomCode]/_room/room-share";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { copyText } from "@/lib/copy-text";
import type { RoomShareUrls } from "../../../../domain/room/types.ts";
import { RoomShareQrModal } from "./room-share-qr-modal";
import { roomShareUrlAtOrigin } from "./share-url.ts";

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
  const [qrShareUrl, setQrShareUrl] = useState<string | null>(null);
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
    await copyText(currentShareUrl(shareKind));
    window.clearTimeout(copiedResetTimer.current);
    setCopiedShareKind(shareKind);
    copiedResetTimer.current = window.setTimeout(
      () => setCopiedShareKind(undefined),
      1600,
    );
  }

  function showShareQr() {
    setQrShareUrl(currentShareUrl(shareKind));
    setQrOpen(true);
  }

  function currentShareUrl(target: (typeof shareTargets)[number]["value"]) {
    return roomShareUrlAtOrigin(shareUrls[target], window.location.origin);
  }

  function closeQr() {
    setQrOpen(false);
    setQrShareUrl(null);
  }

  return (
    <>
      <RoomShareAppearance as="section" part="section" aria-label="공유">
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
              링크 복사
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={showShareQr}>
              <QrCode />
              QR 표시
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </RoomShareAppearance>

      {qrOpen && qrShareUrl ? (
        <RoomShareQrModal
          onClose={closeQr}
          shareLabel={shareLabel}
          shareUrl={qrShareUrl}
        />
      ) : null}
    </>
  );
}
