import { describe, expect, it } from "vitest";

import { RATINGS, meaningOf } from "./rating";

// Derived from the Experience rating table in shortlist.data.md's Enumerations.
describe("what a rating means", () => {
  it("has a meaning for each of the nine, a half-star taking the one above it", () => {
    expect(RATINGS.map((rating) => [rating, meaningOf(rating)])).toEqual([
      [1, "Won't return"],
      [1.5, "Avoid if possible"],
      [2, "Avoid if possible"],
      [2.5, "Won't seek it out but happy to return"],
      [3, "Won't seek it out but happy to return"],
      [3.5, "Worth going back"],
      [4, "Worth going back"],
      [4.5, "Standout favorite"],
      [5, "Standout favorite"],
    ]);
  });
});
