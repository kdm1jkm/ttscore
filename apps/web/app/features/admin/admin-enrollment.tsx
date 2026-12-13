import type { AdminEnrollment as AdminEnrollmentData } from "@ttscore/protocol/http/admin";
import { Check, Copy, ExternalLink } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/copy-text";
import { formatSecretKey } from "./admin-view-model";

/**
 * 인증 앱 등록 정보. 다른 기기로 찍을 QR, 같은 휴대폰에서 바로 여는 링크,
 * 직접 입력용 키를 함께 보여 준다. QR은 화면 안에서 그려 비밀 값을 밖으로 보내지 않는다.
 */
export function AdminEnrollment({
  enrollment,
}: {
  enrollment: AdminEnrollmentData;
}) {
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    let cancelled = false;
    setQrDataUrl("");
    QRCode.toDataURL(enrollment.otpauthUri, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 384,
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [enrollment.otpauthUri]);

  async function copyKey() {
    await copyText(enrollment.secret);
    window.clearTimeout(timer.current);
    setCopied(true);
    timer.current = window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="grid gap-2">
      {qrDataUrl ? (
        <div className="grid place-items-center bg-qr-background p-2">
          <img
            alt="인증 앱 등록 QR 코드"
            className="h-48 w-48"
            height={192}
            src={qrDataUrl}
            width={192}
          />
        </div>
      ) : null}
      <p className="m-0 font-mono text-sm leading-6 break-all text-foreground">
        {formatSecretKey(enrollment.secret)}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={copyKey} size="sm" type="button" variant="outline">
          {copied ? <Check /> : <Copy />}
          <span aria-live="polite">{copied ? "복사됨" : "키 복사"}</span>
        </Button>
        <Button asChild size="sm" variant="outline">
          <a href={enrollment.otpauthUri}>
            <ExternalLink />
            인증 앱에서 열기
          </a>
        </Button>
      </div>
    </div>
  );
}
