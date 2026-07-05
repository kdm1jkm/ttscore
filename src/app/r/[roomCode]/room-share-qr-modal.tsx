"use client";

import Image from "next/image";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

export function RoomShareQrModal({
  onClose,
  shareUrl,
}: {
  onClose: () => void;
  shareUrl: string;
}) {
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [qrError, setQrError] = useState("");

  useEffect(() => {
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
  }, [shareUrl]);

  return (
    <div
      aria-label="참가 QR"
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-center p-4"
      role="dialog"
    >
      <button
        aria-label="QR 모달 닫기"
        className="absolute inset-0 bg-foreground/45"
        onClick={onClose}
        type="button"
      />
      <div className="relative z-10 grid w-full max-w-[360px] gap-3 rounded-lg border border-border bg-background p-4 shadow-[0_24px_70px_rgba(17,27,23,0.24)]">
        <div className="flex justify-end">
          <Button onClick={onClose} size="sm" type="button" variant="outline">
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
  );
}
