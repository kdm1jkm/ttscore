"use client";

import { Check, Copy, QrCode } from "lucide-react";
import Image from "next/image";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { Eyebrow } from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";

export function RoomShare({
  roomName,
  shareUrl,
}: {
  roomName: string;
  shareUrl: string;
}) {
  const [shareCopied, setShareCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [qrError, setQrError] = useState("");

  useEffect(() => {
    if (!qrOpen) {
      return;
    }

    let cancelled = false;
    setQrError("");

    QRCode.toDataURL(shareUrl, {
      errorCorrectionLevel: "M",
      margin: 2,
      scale: 8,
      width: 320,
    })
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrError("QR 코드를 만들 수 없습니다.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [qrOpen, shareUrl]);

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
      <div className="mt-3 flex max-w-full flex-wrap items-center gap-2 rounded-lg border border-border/70 bg-background/60 p-2">
        <p className="m-0 min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[13px] font-bold text-muted-foreground">
          참가: {shareUrl}
        </p>
        <Button
          aria-label="참가 URL 복사"
          onClick={copyShareUrl}
          size="sm"
          type="button"
          variant="outline"
        >
          {shareCopied ? <Check /> : <Copy />}
          {shareCopied ? "복사됨" : "복사"}
        </Button>
        <Button
          aria-label="참가 QR 표시"
          onClick={() => setQrOpen(true)}
          size="sm"
          type="button"
          variant="outline"
        >
          <QrCode />
          QR
        </Button>
      </div>

      {qrOpen ? (
        <div
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center bg-foreground/45 p-4"
          role="dialog"
        >
          <div className="grid w-full max-w-[360px] gap-4 rounded-lg border border-border bg-background p-4 shadow-[0_24px_70px_rgba(17,27,23,0.24)]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Eyebrow>참가 QR</Eyebrow>
                <h2 className="m-0 truncate text-lg font-extrabold">
                  {roomName}
                </h2>
              </div>
              <Button
                onClick={() => setQrOpen(false)}
                size="sm"
                type="button"
                variant="outline"
              >
                닫기
              </Button>
            </div>
            <div className="grid place-items-center rounded-lg border border-border bg-white p-4">
              {qrDataUrl ? (
                <Image
                  alt="참가 URL QR 코드"
                  className="h-72 w-72 max-w-full"
                  height={288}
                  src={qrDataUrl}
                  unoptimized
                  width={288}
                />
              ) : (
                <div className="grid h-72 w-72 max-w-full place-items-center font-bold text-muted-foreground">
                  {qrError || "QR 생성 중"}
                </div>
              )}
            </div>
            <p className="m-0 break-all font-mono text-xs font-bold text-muted-foreground">
              {shareUrl}
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}
