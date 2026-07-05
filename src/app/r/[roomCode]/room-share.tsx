"use client";

import { Check, Copy, QrCode, Share2 } from "lucide-react";
import Image from "next/image";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

export function RoomShare({ shareUrl }: { shareUrl: string }) {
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
        <div
          aria-label="참가 QR"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center p-4"
          role="dialog"
        >
          <button
            aria-label="QR 모달 닫기"
            className="absolute inset-0 bg-foreground/45"
            onClick={() => setQrOpen(false)}
            type="button"
          />
          <div className="relative z-10 grid w-full max-w-[360px] gap-3 rounded-lg border border-border bg-background p-4 shadow-[0_24px_70px_rgba(17,27,23,0.24)]">
            <div className="flex justify-end">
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
                <div className="grid h-72 w-72 max-w-full place-items-center text-center text-sm font-bold text-muted-foreground">
                  {qrError}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
