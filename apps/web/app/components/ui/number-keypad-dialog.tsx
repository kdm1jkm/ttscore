import { Button } from "@/components/ui/button";
import { Dialog, DialogActions, DialogPanel } from "@/components/ui/dialog";
import { NumberKeypadCore, type NumberKeypadDigit } from "./number-keypad";

export function NumberKeypadDialog({
  applyDisabled = false,
  applyLabel = "적용",
  ariaLabel = "숫자 입력",
  cancelLabel = "취소",
  displayLabel,
  displayValue,
  onApply,
  onBackspace,
  onClear,
  onClose,
  onDigit,
}: {
  applyDisabled?: boolean;
  applyLabel?: string;
  ariaLabel?: string;
  cancelLabel?: string;
  displayLabel?: string;
  displayValue: string;
  onApply: () => void;
  onBackspace: () => void;
  onClear: () => void;
  onClose: () => void;
  onDigit: (digit: NumberKeypadDigit) => void;
}) {
  return (
    <Dialog closeLabel={`${ariaLabel} 닫기`} onClose={onClose}>
      <DialogPanel aria-label={ariaLabel} className="max-w-[18rem] gap-3 p-3">
        <div className="grid gap-1 border-b border-border px-3 pb-3 text-center">
          {displayLabel ? (
            <span className="text-xs font-medium text-muted-foreground">
              {displayLabel}
            </span>
          ) : null}
          <strong className="font-mono text-4xl font-semibold leading-none">
            {displayValue}
          </strong>
        </div>
        <NumberKeypadCore
          ariaLabel={`${ariaLabel} 키패드`}
          buttonClassName="h-14"
          disabled={applyDisabled}
          onBackspace={onBackspace}
          onClear={onClear}
          onDigit={onDigit}
        />
        <DialogActions>
          <Button onClick={onClose} type="button" variant="outline">
            {cancelLabel}
          </Button>
          <Button disabled={applyDisabled} onClick={onApply} type="button">
            {applyLabel}
          </Button>
        </DialogActions>
      </DialogPanel>
    </Dialog>
  );
}
