import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  adminResourceLink,
  formatKstDateTime,
  formatSecretKey,
  lockMessage,
  newPasswordProblem,
  normalizeTotpCode,
  searchError,
  searchToQuery,
  summarizeUsage,
} from "../app/features/admin/admin-view-model.ts";

describe("admin view model", () => {
  test("builds share links per resource kind", () => {
    assert.equal(
      adminResourceLink(
        "room",
        "ABCDEFGHIJKLMNOPQRSTUV",
        "https://ttscore.app",
      ),
      "https://ttscore.app/r/ABCDEFGHIJKLMNOPQRSTUV",
    );
  });

  test("shows times in Korea Standard Time", () => {
    assert.equal(
      formatKstDateTime(Date.parse("2026-12-11T15:00:00Z")),
      "2026-12-12 00:00",
    );
    assert.equal(
      formatKstDateTime(Date.parse("2026-12-11T14:59:00Z")),
      "2026-12-11 23:59",
    );
  });

  test("turns the search form into a list query without empty values", () => {
    assert.deepEqual(searchToQuery({ q: "  리그 ", from: "", to: "" }), {
      q: "리그",
    });
    assert.deepEqual(
      searchToQuery({ q: " ", from: "2026-12-01", to: "2026-12-02" }),
      { from: "2026-12-01", to: "2026-12-02" },
    );
  });

  test("explains invalid searches and login locks", () => {
    assert.equal(
      searchError({ q: "", from: "2026-12-02", to: "2026-12-01" }),
      "시작일이 종료일보다 늦습니다.",
    );
    assert.equal(searchError({ q: "a", from: "", to: "" }), null);
    assert.match(lockMessage(900), /15분 뒤/);
    assert.match(lockMessage(null), /잠시 후/);
    assert.match(lockMessage(1), /잠시 후/);
  });

  test("formats authenticator keys and codes for entry", () => {
    assert.equal(
      formatSecretKey("JBSWY3DPEHPK3PXPJBSW"),
      "JBSW Y3DP EHPK 3PXP JBSW",
    );
    assert.equal(normalizeTotpCode("012 345"), "012345");
    assert.equal(normalizeTotpCode("12-34-5678"), "123456");
  });

  test("summarizes usage into today, 7 days, and 8 weeks", () => {
    const bucket = (start: string, created: number, used: number) => ({
      start,
      created,
      used,
    });
    const daily = [1, 2, 3, 4, 5, 6, 7].map((day) =>
      bucket(`2026-12-0${day}`, day, day > 5 ? 1 : 0),
    );
    const weekly = Array.from({ length: 8 }, (_, index) =>
      bucket(`2026-10-${10 + index}`, 10, 2),
    );
    assert.deepEqual(summarizeUsage({ daily, weekly }), [
      { label: "오늘", created: 7, used: 1 },
      { label: "최근 7일", created: 28, used: 2 },
      { label: "최근 8주", created: 80, used: 16 },
    ]);
  });

  test("checks only that a new password is present and confirmed", () => {
    assert.equal(newPasswordProblem("a", "a"), null);
    assert.match(newPasswordProblem("", "") ?? "", /입력해/);
    assert.match(newPasswordProblem("abc", "abd") ?? "", /다릅니다/);
  });
});
