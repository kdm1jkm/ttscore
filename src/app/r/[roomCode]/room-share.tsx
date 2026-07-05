"use client";

import { Check, Copy, QrCode, Share2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { RoomShareQrModal } from "./room-share-qr-modal";

export function RoomShare({ shareUrl }: { shareUrl: string }) {
  const [shareCopied, setShareCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  async function copyShareUrl() {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl);
    } else {
      const textarea = document.createElement("textarea");
      textarea.value = shareUrl;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.append(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 1600);
  }

  return (
    <>
      <section
        aria-label="공유"
        className="flex w-fit max-w-full flex-wrap items-center justify-end gap-1.5 rounded-lg border border-border/70 bg-background/60 p-1.5 max-[520px]:gap-1 max-[520px]:p-1"
      >
        <span className="inline-flex items-center gap-1 px-1.5 font-mono text-[11px] font-extrabold uppercase text-muted-foreground max-[520px]:px-1">
          <Share2 className="h-3 w-3" />
          <span className="max-[520px]:sr-only">공유</span>
        </span>
        <Button
          aria-label="참가 URL 복사"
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
          aria-label="참가 QR 표시"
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
          shareUrl={shareUrl}
        />
      ) : null}
    </>
  );
}
