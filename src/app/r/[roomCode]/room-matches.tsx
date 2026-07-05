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
import {
  completedSetPrefix,
  countSets,
  type SetScore,
} from "@/server/tournament";
import { isFinalMatch, matchOrderIndex } from "./room-match-utils";
import type { MatchDraft } from "./room-matrix-aggregates";

export type MatchSortMode = "index" | "status";
type Match = RoomSnapshot["matches"][number];
type EditPlayer = "A" | "B";
type SetEditTarget = {
  match: Match;
  matchIndex: number;
  setIndex: number;
  sets: SetScore[];
};
type KeypadTarget = {
  draft: string;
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
  const matches = snapshot.matches
    .filter((match) => !snapshot.room.isCompleted || isFinalMatch(match.status))
    .sort(
      (left, right) =>
        matchSortValue(sortMode, left) - matchSortValue(sortMode, right) ||
        matchOrderIndex(snapshot, left) - matchOrderIndex(snapshot, right),
    );
  const [editTarget, setEditTarget] = useState<SetEditTarget | null>(null);
  const [keypadTarget, setKeypadTarget] = useState<KeypadTarget | null>(null);
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const showInput = !snapshot.room.isCompleted;
  const scoringRule = snapshot.room.scoringRule;

  if (matches.length === 0) {
    return null;
  }

  function openSetEditor(match: Match, matchIndex: number, setIndex: number) {
    setEditTarget({
      match,
      matchIndex,
      setIndex,
      sets: editableSetsForMatch(match, matchDrafts, setIndex),
    });
    setKeypadTarget(null);
  }

  function openKeypad(player: EditPlayer) {
    if (!editTarget) {
      return;
    }

    const set = editTarget.sets[editTarget.setIndex] ?? emptySet();
    setKeypadTarget({
      player,
      draft: String(player === "A" ? set.playerAScore : set.playerBScore),
    });
  }

  function pushKeypadDigit(digit: string) {
    setKeypadTarget((current) => {
      if (!current) {
        return current;
      }

      const next = current.draft === "0" ? digit : `${current.draft}${digit}`;

      return { ...current, draft: next.slice(0, 2) };
    });
  }

  function backspaceKeypad() {
    setKeypadTarget((current) =>
      current
        ? { ...current, draft: current.draft.slice(0, -1) || "0" }
        : current,
    );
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
    if (!editTarget || !keypadTarget) {
      return;
    }

    const score = clampScore(Number.parseInt(keypadTarget.draft || "0", 10));
    const nextSets = editTarget.sets.map((set, index) => {
      if (index !== editTarget.setIndex) {
        return set;
      }

      return keypadTarget.player === "A"
        ? { ...set, playerAScore: score }
        : { ...set, playerBScore: score };
    });
    const nextTarget = { ...editTarget, sets: nextSets };

    setKeypadTarget(null);
    void persistEditedSets(nextTarget, nextSets);
  }

  const content = (
    <div className="isolate w-full min-w-0 max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:thin] [-webkit-overflow-scrolling:touch]">
      <table className="isolate mx-auto w-[min(100%,48rem)] table-auto border-separate border-spacing-0 bg-transparent text-sm [&_tbody_td]:border-b [&_tbody_td]:border-border/55 [&_tbody_tr:last-child>td]:border-b-0 [&_thead_th]:border-b [&_thead_th]:border-border/70">
        <thead className="bg-muted text-muted-foreground">
          <tr>
            <th className="sticky left-0 z-[70] whitespace-nowrap border-r border-border bg-muted px-1.5 py-1.5 text-left text-[13px] font-extrabold min-[621px]:py-2">
              매치
            </th>
            <th className="relative z-0 whitespace-nowrap px-1.5 py-1.5 text-center text-[13px] font-extrabold min-[621px]:py-2">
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
            const isDone = isFinalMatch(match.status);
            const setDisplay = matchSetDisplay(match, matchDrafts, scoringRule);

            return (
              <tr
                className={`group ${matchRowClass(match.status)}`}
                key={match.id}
              >
                <td
                  className={`sticky left-0 z-[60] min-w-[176px] overflow-hidden border-r border-border px-1.5 py-2 transition max-[620px]:min-w-[156px] ${matchStickyCellClass(
                    match.status,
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
                  <div className="flex min-w-max items-center justify-center gap-1.5">
                    <strong
                      className={`inline-flex min-w-10 justify-center rounded-md border border-border bg-background px-1 py-0.5 font-mono text-[13px] font-extrabold ${matchScoreClass(
                        match.status,
                      )}`}
                    >
                      {setDisplay.setScore}
                    </strong>
                    <MatchSetMiniCards
                      canEdit={showInput}
                      onEdit={(setIndex) =>
                        openSetEditor(match, matchIndex, setIndex)
                      }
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
          onClearKeypad={() =>
            setKeypadTarget((current) =>
              current ? { ...current, draft: "0" } : current,
            )
          }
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
) {
  if (sortMode === "index") {
    return 0;
  }

  if (match.status === "in_progress") {
    return 0;
  }

  if (isFinalMatch(match.status)) {
    return 2;
  }

  return 1;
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
  const sets = completedSetPrefix(draft?.sets ?? match.sets, scoringRule);
  const setCounts = countSets(sets);
  const setCards = Array.from(
    { length: scoringRule.bestOfSets },
    (_, index) => {
      const set = sets[index];

      return {
        index,
        playerAScore: set?.playerAScore,
        playerBScore: set?.playerBScore,
      };
    },
  );

  return {
    setScore:
      sets.length > 0
        ? `${setCounts.playerASets}:${setCounts.playerBSets}`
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
      <section className="relative z-10 grid w-full max-w-sm gap-3 rounded-xl border border-border bg-card p-4 text-foreground shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="m-0 font-mono text-sm font-extrabold text-foreground">
              M{target.matchIndex} · S{target.setIndex + 1}
            </h2>
            <p className="m-0 truncate text-sm font-bold text-muted-foreground">
              {target.match.player_a_name} vs {target.match.player_b_name}
            </p>
          </div>
          <span className="text-xs font-extrabold text-muted-foreground">
            {saving ? "저장 중" : ""}
          </span>
        </div>

        <p
          className={`m-0 min-h-4 text-xs font-extrabold ${
            saveError ? "text-destructive" : "text-transparent"
          }`}
        >
          {saveError || " "}
        </p>

        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-2">
          <ScoreEditButton
            name={target.match.player_a_name}
            onClick={() => onOpenKeypad("A")}
            score={set.playerAScore}
          />
          <span className="grid place-items-center font-mono text-2xl font-black text-muted-foreground/45">
            :
          </span>
          <ScoreEditButton
            name={target.match.player_b_name}
            onClick={() => onOpenKeypad("B")}
            score={set.playerBScore}
          />
        </div>

        {keypadTarget ? (
          <div className="grid gap-2 rounded-lg border border-border bg-background p-2">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <span className="truncate text-sm font-extrabold text-muted-foreground">
                {keypadTarget.player === "A"
                  ? target.match.player_a_name
                  : target.match.player_b_name}
              </span>
              <strong className="font-mono text-3xl font-black leading-none text-foreground">
                {keypadTarget.draft}
              </strong>
            </div>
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

        <div className="flex justify-end">
          <Button onClick={onClose} type="button" variant="outline">
            닫기
          </Button>
        </div>
      </section>
    </div>
  );
}

function ScoreEditButton({
  name,
  score,
  onClick,
}: {
  name: string;
  score: number;
  onClick: () => void;
}) {
  return (
    <button
      className="grid min-w-0 gap-1 rounded-lg border border-border bg-background p-2 text-center transition hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25"
      onClick={onClick}
      type="button"
    >
      <span className="truncate text-sm font-extrabold text-muted-foreground">
        {name}
      </span>
      <strong className="font-mono text-5xl font-black leading-none text-foreground">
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
