import Image from "next/image";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { RoomShareQrModalAppearance } from "@/components/ui/app/r/[roomCode]/_room/room-share-qr-modal";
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
      <RoomShareQrModalAppearance
        as={DialogPanel}
        part="dialogPanel"
        aria-label={`${shareLabel} QR`}
      >
        <RoomShareQrModalAppearance as="div" part="div1">
          <Button onClick={onClose} size="sm" type="button" variant="outline">
            닫기
          </Button>
        </RoomShareQrModalAppearance>
        <RoomShareQrModalAppearance as="div" part="div2">
          {qrDataUrl ? (
            <RoomShareQrModalAppearance
              as={Image}
              part="image"
              alt={`${shareLabel} URL QR 코드`}
              height={288}
              src={qrDataUrl}
              unoptimized
              width={288}
            />
          ) : (
            <RoomShareQrModalAppearance as="div" part="div3">
              {qrError}
            </RoomShareQrModalAppearance>
          )}
        </RoomShareQrModalAppearance>
      </RoomShareQrModalAppearance>
    </Dialog>
  );
}
