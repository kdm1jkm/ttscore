import Image from "next/image";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogPanel } from "@/components/ui/dialog";

export function RoomShareQrModal({
  onClose,
  shareLabel,
  shareUrl,
}: {
  onClose: () => void;
  shareLabel: string;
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
    <Dialog closeLabel="QR 모달 닫기" onClose={onClose}>
      <DialogPanel
        aria-label={`${shareLabel} QR`}
        className="max-w-[360px] gap-3 bg-background"
      >
        <div className="flex justify-end">
          <Button onClick={onClose} size="sm" type="button" variant="outline">
            닫기
          </Button>
        </div>
        <div className="grid place-items-center rounded-lg border border-border bg-qr-background p-4">
          {qrDataUrl ? (
            <Image
              alt={`${shareLabel} URL QR 코드`}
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
      </DialogPanel>
    </Dialog>
  );
}
