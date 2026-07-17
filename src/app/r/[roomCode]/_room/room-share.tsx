import { Check, Copy, QrCode, Share2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { RoomShareUrls } from "@/domain/room-types";
import { copyText } from "@/lib/copy-text";
import { RoomShareQrModal } from "./room-share-qr-modal";

const shareKinds = [
  { label: "편집", value: "edit" },
  { label: "읽기 전용", value: "view" },
] as const;

export function RoomShare({ shareUrls }: { shareUrls: RoomShareUrls }) {
  const [shareCopied, setShareCopied] = useState(false);
  const [shareKind, setShareKind] =
    useState<(typeof shareKinds)[number]["value"]>("edit");
  const [qrOpen, setQrOpen] = useState(false);
  const shareUrl = shareUrls[shareKind];
  const shareLabel =
    shareKinds.find((kind) => kind.value === shareKind)?.label ?? "공유";

  async function copyShareUrl() {
    await copyText(shareUrl);
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 1600);
  }

  return (
    <>
      <section
        aria-label="공유"
        className="flex w-fit max-w-full flex-wrap items-center justify-end gap-1.5 rounded-lg border border-border/70 bg-background/60 p-1.5 max-[620px]:w-full max-[620px]:justify-start max-[520px]:gap-1 max-[520px]:p-1"
      >
        <span className="inline-flex items-center gap-1 px-1.5 font-mono text-[11px] font-extrabold uppercase text-muted-foreground max-[520px]:px-1">
          <Share2 className="h-3 w-3" />
          <span className="max-[520px]:sr-only">공유</span>
        </span>
        <fieldset className="flex overflow-hidden rounded-md border border-border bg-background">
          <legend className="sr-only">공유 링크 권한</legend>
          {shareKinds.map((kind) => (
            <Button
              aria-pressed={shareKind === kind.value}
              className="h-7 rounded-none px-2 text-xs first:rounded-l-[5px] last:rounded-r-[5px]"
              key={kind.value}
              onClick={() => setShareKind(kind.value)}
              size="sm"
              type="button"
              variant={shareKind === kind.value ? "default" : "ghost"}
            >
              {kind.label}
            </Button>
          ))}
        </fieldset>
        <Button
          aria-label={`${shareLabel} URL 복사`}
          onClick={copyShareUrl}
          size="sm"
          type="button"
          variant="outline"
        >
          {shareCopied ? <Check /> : <Copy />}
          <span className="max-[520px]:sr-only">
            {shareCopied ? "복사됨" : "URL 복사"}
          </span>
        </Button>
        <Button
          aria-label={`${shareLabel} QR 표시`}
          onClick={() => setQrOpen(true)}
          size="sm"
          type="button"
          variant="outline"
        >
          <QrCode />
          <span className="max-[520px]:sr-only">QR</span>
        </Button>
      </section>

      {qrOpen ? (
        <RoomShareQrModal
          onClose={() => setQrOpen(false)}
          shareLabel={shareLabel}
          shareUrl={shareUrl}
        />
      ) : null}
    </>
  );
}
