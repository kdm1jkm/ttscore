"use client";

import { useState } from "react";
import { saveMatchDraftAction } from "@/app/actions/rooms";
import {
  Panel,
  PanelBody,
  SectionHeading,
} from "@/components/ttscore/app-chrome";
import type { RoomSnapshot } from "@/server/rooms";
import { type SetScore, validSetWindow } from "@/server/tournament";
import {
  editableSetsForMatch,
  type MatchSortMode,
  matchSortValue,
} from "./room-match-display";
import {
  type EditPlayer,
  type KeypadTarget,
  MatchSetEditModal,
  type SetEditTarget,
} from "./room-match-set-editor";
import { MatchTable } from "./room-match-table";
import { isFinalMatch, matchOrderIndex } from "./room-match-utils";
import type { MatchDraft } from "./room-matrix-aggregates";

export type { MatchSortMode } from "./room-match-display";

type Match = RoomSnapshot["matches"][number];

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
      sets: editableSetsForMatch(match, matchDrafts, scoringRule),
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
        activeSetIndex: Math.min(
          validSetWindow(sets, scoringRule).progressSetIndex,
          scoringRule.bestOfSets - 1,
        ),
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
    <MatchTable
      matchDrafts={matchDrafts}
      matches={matches}
      memberIndexById={memberIndexById}
      onEditSet={openSetEditor}
      roomCode={roomCode}
      showInput={showInput}
      snapshot={snapshot}
    />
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

function clampScore(score: number) {
  return Number.isFinite(score) ? Math.max(0, Math.min(99, score)) : 0;
}
