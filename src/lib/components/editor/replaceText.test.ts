import { describe, expect, it } from "vitest";
import { findEdit } from "./replaceText";

describe("findEdit", () => {
  it.each([
    { name: "an insert between the same letters", before: "aa", after: "aaa" },
    { name: "markup around a word", before: "One two three", after: "One **two** three" },
    { name: "a prefix on two lines", before: "one\ntwo", after: "- one\n- two" },
    { name: "text added to nothing", before: "", after: "---" },
  ])("gives an edit that makes the new text: $name", ({ before, after }) => {
    const edit = findEdit(before, after);

    expect(before.slice(0, edit.start) + edit.inserted + before.slice(edit.end)).toBe(after);
  });

  it("leaves out the text that stays the same", () => {
    expect(findEdit("One two three", "One **two three")).toEqual({ start: 4, end: 4, inserted: "**" });
  });
});
