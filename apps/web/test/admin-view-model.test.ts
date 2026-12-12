import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  adminResourceLink,
  formatBucketStart,
  formatKstDateTime,
  formatSecretKey,
  lockMessage,
  newPasswordProblem,
  normalizeTotpCode,
  searchError,
  searchToQuery,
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
    assert.equal(formatBucketStart("2026-12-07"), "12.07");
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

  test("checks only the length and the confirmation of a new password", () => {
    assert.match(newPasswordProblem("short", "short") ?? "", /12자 이상/);
    assert.match(
      newPasswordProblem("long enough pw", "long enough pv") ?? "",
      /다릅니다/,
    );
    assert.equal(newPasswordProblem("aaaaaaaaaaaa", "aaaaaaaaaaaa"), null);
  });
});
