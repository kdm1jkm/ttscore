import { Check, Copy, QrCode, Share2 } from "lucide-react";
import { Fragment, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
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
  const [shareCopied, setShareCopied] = useState(false);
  const [shareKind, setShareKind] =
    useState<(typeof shareTargets)[number]["value"]>("edit");
  const [qrOpen, setQrOpen] = useState(false);
  const shareLabel =
    shareTargets.find((target) => target.value === shareKind)?.label ?? "공유";

  async function copyShareUrl(target: (typeof shareTargets)[number]["value"]) {
    await copyText(shareUrls[target]);
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 1600);
  }

  function showShareQr(target: (typeof shareTargets)[number]["value"]) {
    setShareKind(target);
    setQrOpen(true);
  }

  return (
    <>
      <section aria-label="공유" className="w-fit shrink-0">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" type="button" variant="outline">
              {shareCopied ? <Check /> : <Share2 />}
              {shareCopied ? "복사됨" : "공유"}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {shareTargets.map((target, index) => (
              <Fragment key={target.value}>
                {index > 0 ? <DropdownMenuSeparator /> : null}
                <DropdownMenuItem
                  onSelect={() => {
                    void copyShareUrl(target.value);
                  }}
                >
                  <Copy />
                  {target.label} 링크 복사
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => showShareQr(target.value)}>
                  <QrCode />
                  {target.label} QR 표시
                </DropdownMenuItem>
              </Fragment>
            ))}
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
