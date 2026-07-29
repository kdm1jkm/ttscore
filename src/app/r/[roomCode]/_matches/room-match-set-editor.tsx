import { RoomMatchSetEditorAppearance } from "@/components/ui/app/r/[roomCode]/_matches/room-match-set-editor";
import { Button } from "@/components/ui/button";
import { NumberKeypadCore } from "@/components/ui/number-keypad";
import { emptySetScore } from "../../../../domain/match/set-window.ts";
import type {
  MatchSetEditPlayer,
  MatchSetEditTarget,
  MatchSetKeypadTarget,
} from "./use-match-set-editor";

export function MatchSetEditModal({
  target,
  keypadTarget,
  saveError,
  saving,
  onApplyKeypad,
  onBackspaceKeypad,
  onClearKeypad,
  onClose,
  onCloseKeypad,
  onOpenKeypad,
  onPushKeypadDigit,
}: {
  target: MatchSetEditTarget;
  keypadTarget: MatchSetKeypadTarget | null;
  saveError: string;
  saving: boolean;
  onApplyKeypad: () => void;
  onBackspaceKeypad: () => void;
  onClearKeypad: () => void;
  onClose: () => void;
  onCloseKeypad: () => void;
  onOpenKeypad: (player: MatchSetEditPlayer) => void;
  onPushKeypadDigit: (digit: string) => void;
}) {
  const set = target.sets[target.setIndex] ?? emptySetScore();

  return (
    <RoomMatchSetEditorAppearance
      as="div"
      part="div1"
      aria-label="세트 점수 수정"
      aria-modal="true"
      role="dialog"
    >
      <RoomMatchSetEditorAppearance
        as="button"
        part="button1"
        aria-label="세트 점수 수정 닫기"
        onClick={onClose}
        type="button"
      />
      <RoomMatchSetEditorAppearance as="section" part="section">
        <RoomMatchSetEditorAppearance
          as="button"
          part="button2"
          aria-label="닫기"
          onClick={onClose}
          type="button"
        >
          ×
        </RoomMatchSetEditorAppearance>
        <RoomMatchSetEditorAppearance as="div" part="div2">
          <ScoreEditButton
            active={keypadTarget?.player === "A"}
            name={target.match.player_a_name}
            onClick={() => onOpenKeypad("A")}
            score={set.playerAScore}
          />
          <RoomMatchSetEditorAppearance as="span" part="span">
            :
          </RoomMatchSetEditorAppearance>
          <ScoreEditButton
            active={keypadTarget?.player === "B"}
            name={target.match.player_b_name}
            onClick={() => onOpenKeypad("B")}
            score={set.playerBScore}
          />
        </RoomMatchSetEditorAppearance>

        {saveError || saving ? (
          <RoomMatchSetEditorAppearance
            as="p"
            part={["status", saveError ? "statusError" : "statusSaving"]}
          >
            {saveError || "저장 중"}
          </RoomMatchSetEditorAppearance>
        ) : null}

        {keypadTarget ? (
          <RoomMatchSetEditorAppearance as="div" part="div3">
            <NumberKeypadCore
              buttonSurface="card"
              disabled={saving}
              onBackspace={onBackspaceKeypad}
              onClear={onClearKeypad}
              onDigit={onPushKeypadDigit}
            />
            <RoomMatchSetEditorAppearance as="div" part="div4">
              <Button onClick={onCloseKeypad} type="button" variant="outline">
                취소
              </Button>
              <Button disabled={saving} onClick={onApplyKeypad} type="button">
                적용
              </Button>
            </RoomMatchSetEditorAppearance>
          </RoomMatchSetEditorAppearance>
        ) : null}
      </RoomMatchSetEditorAppearance>
    </RoomMatchSetEditorAppearance>
  );
}

function ScoreEditButton({
  active,
  name,
  score,
  onClick,
}: {
  active: boolean;
  name: string;
  score: number;
  onClick: () => void;
}) {
  return (
    <RoomMatchSetEditorAppearance
      as="button"
      part={["scoreButton", active ? "scoreButtonActive" : "scoreButtonIdle"]}
      onClick={onClick}
      type="button"
    >
      <RoomMatchSetEditorAppearance
        as="span"
        part={["playerName", active ? "playerNameActive" : "playerNameIdle"]}
      >
        {name}
      </RoomMatchSetEditorAppearance>
      <RoomMatchSetEditorAppearance
        as="strong"
        part={["score", active ? "scoreActive" : "scoreIdle"]}
      >
        {score}
      </RoomMatchSetEditorAppearance>
    </RoomMatchSetEditorAppearance>
  );
}
