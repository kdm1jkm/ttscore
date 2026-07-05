"use client";

import Link from "next/link";
import { useState } from "react";
import { saveMatchDraftAction } from "@/app/actions/rooms";
import {
  Panel,
  PanelBody,
  SectionHeading,
} from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { currentProgressSetIndex } from "@/lib/match-progress";
import type { RoomSnapshot } from "@/server/rooms";
import { countSets, type SetScore } from "@/server/tournament";
import {
  effectiveCompletedSets,
  effectiveDisplaySets,
  effectiveWinnerId,
  hasEffectiveProgress,
  isFinalMatch,
  matchOrderIndex,
} from "./room-match-utils";
import type { MatchDraft } from "./room-matrix-aggregates";

export type MatchSortMode = "index" | "status";
type Match = RoomSnapshot["matches"][number];
type EditPlayer = "A" | "B";
type SetEditTarget = {
  match: Match;
  setIndex: number;
  sets: SetScore[];
};
type KeypadTarget = {
  player: EditPlayer;
};

export function MatchListSection({
  snapshot,
  roomCode,
  memberIndexById,
  matchDrafts,
  embedded = false,
  sortMode = "index",
}: {
  snapshot: RoomSnapshot;
  roomCode: string;
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
  embedded?: boolean;
  sortMode?: MatchSortMode;
}) {
  const scoringRule = snapshot.room.scoringRule;
  const matches = snapshot.matches
    .filter((match) => !snapshot.room.isCompleted || isFinalMatch(match.status))
    .sort(
      (left, right) =>
        matchSortValue(sortMode, left, matchDrafts, scoringRule) -
          matchSortValue(sortMode, right, matchDrafts, scoringRule) ||
        matchOrderIndex(snapshot, left) - matchOrderIndex(snapshot, right),
    );
  const [editTarget, setEditTarget] = useState<SetEditTarget | null>(null);
  const [keypadTarget, setKeypadTarget] = useState<KeypadTarget | null>(null);
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const showInput = !snapshot.room.isCompleted;

  if (matches.length === 0) {
    return null;
  }

  function openSetEditor(match: Match, setIndex: number) {
    setEditTarget({
      match,
      setIndex,
      sets: editableSetsForMatch(match, matchDrafts, setIndex),
    });
    setKeypadTarget(null);
  }

  function openKeypad(player: EditPlayer) {
    if (!editTarget) {
      return;
    }

    setKeypadTarget({
      player,
    });
  }

  function updateEditingScore(
    player: EditPlayer,
    nextValue: (current: number) => number,
  ) {
    setEditTarget((current) => {
      if (!current) {
        return current;
      }

      return {
        ...current,
        sets: current.sets.map((set, index) => {
          if (index !== current.setIndex) {
            return set;
          }

          if (player === "A") {
            return {
              ...set,
              playerAScore: clampScore(nextValue(set.playerAScore)),
            };
          }

          return {
            ...set,
            playerBScore: clampScore(nextValue(set.playerBScore)),
          };
        }),
      };
    });
  }

  function pushKeypadDigit(digit: string) {
    if (!keypadTarget) {
      return;
    }

    updateEditingScore(keypadTarget.player, (current) => {
      const currentText = String(current);
      const nextText = currentText === "0" ? digit : `${currentText}${digit}`;

      return Number.parseInt(nextText.slice(0, 2), 10);
    });
  }

  function backspaceKeypad() {
    if (!keypadTarget) {
      return;
    }

    updateEditingScore(keypadTarget.player, (current) =>
      Number.parseInt(String(current).slice(0, -1) || "0", 10),
    );
  }

  function clearKeypad() {
    if (!keypadTarget) {
      return;
    }

    updateEditingScore(keypadTarget.player, () => 0);
  }

  async function persistEditedSets(target: SetEditTarget, sets: SetScore[]) {
    setSaving(true);
    setSaveError("");

    try {
      await saveMatchDraftAction({
        roomCode,
        matchId: target.match.id,
        activeSetIndex: currentProgressSetIndex(sets, scoringRule),
        sets,
      });
      setEditTarget((current) =>
        current?.match.id === target.match.id &&
        current.setIndex === target.setIndex
          ? target
          : current,
      );
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "점수를 저장하지 못했습니다.",
      );
    } finally {
      setSaving(false);
    }
  }

  function applyKeypadScore() {
    if (!editTarget) {
      return;
    }

    setKeypadTarget(null);
    void persistEditedSets(editTarget, editTarget.sets);
  }

  const content = (
    <div className="isolate w-full min-w-0 max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:thin] [-webkit-overflow-scrolling:touch]">
      <table className="isolate mx-auto w-[min(100%,48rem)] table-auto border-separate border-spacing-0 bg-transparent text-sm [&_tbody_td]:border-b [&_tbody_td]:border-border/55 [&_tbody_tr:last-child>td]:border-b-0 [&_thead_th]:border-b [&_thead_th]:border-border/70">
        <thead className="bg-muted text-muted-foreground">
          <tr>
            <th className="sticky left-0 z-[70] whitespace-nowrap border-r border-border bg-muted px-1.5 py-1.5 text-left text-[13px] font-extrabold min-[621px]:py-2">
              매치
            </th>
            <th className="relative z-0 whitespace-nowrap px-1.5 py-1.5 text-left text-[13px] font-extrabold min-[621px]:py-2">
              스코어
            </th>
            {showInput ? (
              <th className="sticky right-0 z-[70] whitespace-nowrap border-l border-border bg-muted px-1.5 py-1.5 text-center text-[13px] font-extrabold min-[621px]:py-2">
                진행
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {matches.map((match) => {
            const matchIndex = matchOrderIndex(snapshot, match);
            const displayStatus = matchDisplayStatus(
              match,
              matchDrafts,
              scoringRule,
            );
            const isDone = isFinalMatch(displayStatus);
            const setDisplay = matchSetDisplay(match, matchDrafts, scoringRule);

            return (
              <tr
                className={`group ${matchRowClass(displayStatus)}`}
                key={match.id}
              >
                <td
                  className={`sticky left-0 z-[60] min-w-[176px] overflow-hidden border-r border-border px-1.5 py-2 transition max-[620px]:min-w-[156px] ${matchStickyCellClass(
                    displayStatus,
                  )}`}
                >
                  <span className="relative z-10 flex min-w-0 items-baseline gap-2 whitespace-nowrap font-extrabold text-foreground">
                    <span className="shrink-0 font-mono text-[13px] text-muted-foreground">
                      M{matchIndex}
                    </span>
                    <span className="flex min-w-0 items-baseline gap-1.5 truncate">
                      <MemberName
                        index={memberIndexById.get(match.player_a_member_id)}
                        name={match.player_a_name}
                      />
                      <span className="text-muted-foreground">vs</span>
                      <MemberName
                        index={memberIndexById.get(match.player_b_member_id)}
                        name={match.player_b_name}
                      />
                    </span>
                  </span>
                </td>
                <td className="relative z-0 whitespace-nowrap px-1.5 py-2 align-middle">
                  <div className="flex min-w-max items-center justify-start gap-1.5">
                    <strong
                      className={`inline-flex min-w-10 justify-center rounded-md border border-border bg-background px-1 py-0.5 font-mono text-[13px] font-extrabold ${matchScoreClass(
                        displayStatus,
                      )}`}
                    >
                      {setDisplay.setScore}
                    </strong>
                    <MatchSetMiniCards
                      canEdit={showInput}
                      onEdit={(setIndex) => openSetEditor(match, setIndex)}
                      sets={setDisplay.sets}
                    />
                  </div>
                </td>
                {showInput ? (
                  <td className="sticky right-0 z-[60] border-l border-border bg-card px-1.5 py-2 text-center align-middle group-hover:bg-card">
                    <Button
                      asChild
                      className="h-6 shrink-0 px-1.5 text-[13px]"
                      size="sm"
                      variant={isDone ? "outline" : "default"}
                    >
                      <Link href={`/r/${roomCode}/m/${matchIndex}`}>진행</Link>
                    </Button>
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
  const result = (
    <>
      {content}
      {editTarget ? (
        <MatchSetEditModal
          keypadTarget={keypadTarget}
          onApplyKeypad={applyKeypadScore}
          onBackspaceKeypad={backspaceKeypad}
          onClearKeypad={clearKeypad}
          onClose={() => {
            setEditTarget(null);
            setKeypadTarget(null);
            setSaveError("");
          }}
          onCloseKeypad={() => setKeypadTarget(null)}
          onOpenKeypad={openKeypad}
          onPushKeypadDigit={pushKeypadDigit}
          saveError={saveError}
          saving={saving}
          target={editTarget}
        />
      ) : null}
    </>
  );

  if (embedded) {
    return result;
  }

  return (
    <section className="min-w-0">
      <Panel className="min-w-0 overflow-visible">
        <PanelBody className="min-w-0 gap-0 p-0">
          <div className="grid gap-2 py-3">
            <SectionHeading title="경기" meta={`${matches.length} matches`} />
          </div>
          {result}
        </PanelBody>
      </Panel>
    </section>
  );
}

function emptySet(): SetScore {
  return { playerAScore: 0, playerBScore: 0 };
}

function clampScore(score: number) {
  return Number.isFinite(score) ? Math.max(0, Math.min(99, score)) : 0;
}

function editableSetsForMatch(
  match: Match,
  matchDrafts: Record<string, MatchDraft>,
  setIndex: number,
) {
  const draft = isFinalMatch(match.status)
    ? undefined
    : (matchDrafts[match.id] ?? match.draft ?? undefined);
  const source = draft?.sets.length ? draft.sets : match.sets;
  const sets = source.length > 0 ? [...source] : [emptySet()];

  while (sets.length <= setIndex) {
    sets.push(emptySet());
  }

  return sets;
}

function matchSortValue(
  sortMode: MatchSortMode,
  match: RoomSnapshot["matches"][number],
  matchDrafts: Record<string, MatchDraft>,
  scoringRule: RoomSnapshot["room"]["scoringRule"],
) {
  if (sortMode === "index") {
    return 0;
  }

  const status = matchDisplayStatus(match, matchDrafts, scoringRule);

  if (status === "in_progress") {
    return 0;
  }

  if (isFinalMatch(status)) {
    return 2;
  }

  return 1;
}

function matchDisplayStatus(
  match: RoomSnapshot["matches"][number],
  matchDrafts: Record<string, MatchDraft>,
  scoringRule: RoomSnapshot["room"]["scoringRule"],
) {
  if (isFinalMatch(match.status)) {
    return match.status;
  }

  const draft = matchDrafts[match.id] ?? match.draft;

  if (draft && effectiveWinnerId(match, draft.sets, scoringRule)) {
    return "completed";
  }

  return draft && hasEffectiveProgress(draft.sets, scoringRule)
    ? "in_progress"
    : "scheduled";
}

function matchRowClass(status: string) {
  if (status === "in_progress") {
    return "bg-score/10 text-foreground hover:bg-score/15";
  }

  if (isFinalStatus(status)) {
    return "bg-primary/10 text-foreground hover:bg-primary/15";
  }

  return "bg-card text-foreground hover:bg-accent/35";
}

function matchStickyCellClass(status: string) {
  if (status === "in_progress") {
    return "bg-card shadow-[inset_3px_0_0_var(--score)] group-hover:bg-card";
  }

  if (isFinalStatus(status)) {
    return "bg-card shadow-[inset_3px_0_0_var(--primary)] group-hover:bg-card";
  }

  return "bg-card group-hover:bg-card";
}

function matchScoreClass(status: string) {
  if (status === "in_progress") {
    return "text-score";
  }

  if (isFinalStatus(status)) {
    return "text-primary";
  }

  return "text-foreground";
}

function isFinalStatus(status: string) {
  return status === "completed" || status === "corrected";
}

function MemberName({ index, name }: { index?: number; name: string }) {
  return (
    <span className="inline-flex min-w-0 max-w-[8rem] items-baseline gap-1 whitespace-nowrap align-bottom">
      <span className="font-mono text-[11px] text-primary">
        #{index ?? "?"}
      </span>
      <span className="truncate">{name}</span>
    </span>
  );
}

function matchSetDisplay(
  match: RoomSnapshot["matches"][number],
  matchDrafts: Record<string, MatchDraft>,
  scoringRule: RoomSnapshot["room"]["scoringRule"],
) {
  const draft = isFinalMatch(match.status)
    ? undefined
    : (matchDrafts[match.id] ?? match.draft ?? undefined);
  const completedSets = effectiveCompletedSets(
    draft?.sets ?? match.sets,
    scoringRule,
  );
  const displaySets = effectiveDisplaySets(
    draft?.sets ?? match.sets,
    scoringRule,
  );
  const showOpeningZeroSet =
    matchDisplayStatus(match, matchDrafts, scoringRule) === "in_progress";
  const setCounts = countSets(completedSets);
  const setCards = Array.from(
    { length: scoringRule.bestOfSets },
    (_, index) => {
      const set =
        displaySets[index] ??
        (showOpeningZeroSet && index === 0 ? emptySet() : undefined);

      return {
        index,
        playerAScore: set?.playerAScore,
        playerBScore: set?.playerBScore,
      };
    },
  );

  return {
    setScore:
      completedSets.length > 0
        ? `${setCounts.playerASets}:${setCounts.playerBSets}`
        : showOpeningZeroSet
          ? "0:0"
          : "-",
    sets: setCards,
  };
}

function MatchSetMiniCards({
  canEdit,
  onEdit,
  sets,
}: {
  canEdit: boolean;
  onEdit: (setIndex: number) => void;
  sets: Array<{
    index: number;
    playerAScore?: number;
    playerBScore?: number;
  }>;
}) {
  return (
    <div className="flex min-w-max flex-nowrap gap-0.5">
      {sets.map((set) => {
        const playerAScore = set.playerAScore;
        const playerBScore = set.playerBScore;
        const hasScore =
          typeof playerAScore === "number" && typeof playerBScore === "number";
        const className = `rounded-md px-1 py-0.5 font-mono text-[11px] font-extrabold ${
          hasScore
            ? "bg-muted text-muted-foreground"
            : "bg-muted/55 text-muted-foreground/60"
        }`;
        const label = hasScore ? `${playerAScore}-${playerBScore}` : "-:-";

        if (canEdit) {
          return (
            <button
              aria-label={`S${set.index + 1} 세트 점수 수정`}
              className={`${className} border border-transparent transition hover:border-primary/35 hover:bg-accent hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25`}
              key={`set-${set.index + 1}`}
              onClick={() => onEdit(set.index)}
              type="button"
            >
              {label}
            </button>
          );
        }

        return (
          <span className={className} key={`set-${set.index + 1}`}>
            {label}
          </span>
        );
      })}
    </div>
  );
}

function MatchSetEditModal({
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
  target: SetEditTarget;
  keypadTarget: KeypadTarget | null;
  saveError: string;
  saving: boolean;
  onApplyKeypad: () => void;
  onBackspaceKeypad: () => void;
  onClearKeypad: () => void;
  onClose: () => void;
  onCloseKeypad: () => void;
  onOpenKeypad: (player: EditPlayer) => void;
  onPushKeypadDigit: (digit: string) => void;
}) {
  const set = target.sets[target.setIndex] ?? emptySet();

  return (
    <div
      aria-label="세트 점수 수정"
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-center bg-foreground/40 p-4"
      role="dialog"
    >
      <button
        aria-label="세트 점수 수정 닫기"
        className="absolute inset-0"
        onClick={onClose}
        type="button"
      />
      <section className="relative z-10 grid w-full max-w-[20rem] gap-2 rounded-xl border border-border bg-card p-3 text-foreground shadow-xl">
        <button
          aria-label="닫기"
          className="-right-2 -top-2 absolute grid size-7 place-items-center rounded-md border border-border bg-card text-lg font-black leading-none text-muted-foreground shadow-sm transition hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
          onClick={onClose}
          type="button"
        >
          ×
        </button>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-2">
          <ScoreEditButton
            active={keypadTarget?.player === "A"}
            name={target.match.player_a_name}
            onClick={() => onOpenKeypad("A")}
            score={set.playerAScore}
          />
          <span className="grid place-items-center font-mono text-2xl font-black text-muted-foreground/45">
            :
          </span>
          <ScoreEditButton
            active={keypadTarget?.player === "B"}
            name={target.match.player_b_name}
            onClick={() => onOpenKeypad("B")}
            score={set.playerBScore}
          />
        </div>

        {saveError || saving ? (
          <p
            className={`m-0 text-center text-xs font-extrabold ${
              saveError ? "text-destructive" : "text-muted-foreground"
            }`}
          >
            {saveError || "저장 중"}
          </p>
        ) : null}

        {keypadTarget ? (
          <div className="grid gap-2 rounded-lg bg-background p-2">
            <div className="grid grid-cols-3 gap-1.5">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
                <KeypadButton
                  key={digit}
                  onClick={() => onPushKeypadDigit(digit)}
                >
                  {digit}
                </KeypadButton>
              ))}
              <KeypadButton onClick={onBackspaceKeypad}>←</KeypadButton>
              <KeypadButton onClick={() => onPushKeypadDigit("0")}>
                0
              </KeypadButton>
              <KeypadButton onClick={onClearKeypad}>C</KeypadButton>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={onCloseKeypad} type="button" variant="outline">
                취소
              </Button>
              <Button disabled={saving} onClick={onApplyKeypad} type="button">
                적용
              </Button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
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
    <button
      className={`grid min-w-0 gap-1 rounded-lg border p-2 text-center transition hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25 ${
        active
          ? "border-primary bg-primary/10 text-primary"
          : "border-border bg-background text-foreground"
      }`}
      onClick={onClick}
      type="button"
    >
      <span
        className={`truncate text-sm font-extrabold ${
          active ? "text-primary" : "text-muted-foreground"
        }`}
      >
        {name}
      </span>
      <strong
        className={`font-mono text-5xl font-black leading-none ${
          active ? "text-primary" : "text-foreground"
        }`}
      >
        {score}
      </strong>
    </button>
  );
}

function KeypadButton({
  children,
  onClick,
}: {
  children: string;
  onClick: () => void;
}) {
  return (
    <button
      className="grid h-12 place-items-center rounded-lg border border-border bg-card font-mono text-xl font-black text-foreground transition hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25"
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}
