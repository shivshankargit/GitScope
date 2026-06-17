import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { validateUsername, formatDBDate } from "../helpers/validators.js";

describe("Validators Helper", () => {
  describe("validateUsername", () => {
    test("returns true for valid usernames", () => {
      const validCases = [
        "torvalds",
        "a",
        "my-username-123",
        "123",
        "user-with-hyphens",
      ];
      for (const username of validCases) {
        const result = validateUsername(username);
        assert.equal(result.valid, true, `Should be valid: ${username}`);
        assert.equal(result.sanitized, username.toLowerCase());
      }
    });

    test("trims and sanitizes username", () => {
      const result = validateUsername("  Torvalds  ");
      assert.equal(result.valid, true);
      assert.equal(result.sanitized, "torvalds");
    });

    test("returns false for empty or missing usernames", () => {
      const invalidCases = ["", "   ", null, undefined, 123];
      for (const username of invalidCases) {
        const result = validateUsername(username);
        assert.equal(result.valid, false, `Should be invalid: ${username}`);
        assert.equal(result.reason, "Username is required.");
      }
    });

    test("returns false for invalid GitHub username formats", () => {
      const invalidCases = [
        "-invalid", // cannot start with hyphen
        "invalid-", // cannot end with hyphen
        "double--hyphen", // no consecutive hyphens
        "invalid_chars!", // only alphanumeric and hyphens
        "way-too-long-username-that-exceeds-39-characters-in-total",
      ];
      for (const username of invalidCases) {
        const result = validateUsername(username);
        assert.equal(result.valid, false, `Should be invalid: ${username}`);
        assert.equal(result.reason, "Invalid GitHub username format.");
      }
    });
  });

  describe("formatDBDate", () => {
    test("returns null if input is falsy", () => {
      assert.equal(formatDBDate(null), null);
      assert.equal(formatDBDate(undefined), null);
      assert.equal(formatDBDate(""), null);
    });

    test("returns a Date object for valid ISO strings", () => {
      const dateStr = "2023-10-01T12:00:00.000Z";
      const dateObj = formatDBDate(dateStr);
      assert.ok(dateObj instanceof Date);
      assert.equal(dateObj.toISOString(), dateStr);
    });
  });
});
