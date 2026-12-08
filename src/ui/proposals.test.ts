import { describe, expect, it } from "vitest";
import {
  addOperation,
  createOperationsState,
  redo,
  solidCover,
  undo,
} from "./operations";
import { addOperations, isCovered } from "./proposals";

const a = { x: 10, y: 10, width: 20, height: 10 };
const b = { x: 50, y: 10, width: 20, height: 10 };

describe("addOperations", () => {
  it("adds every region as one undo step", () => {
    const state = addOperations(
      createOperationsState(),
      [a, b],
      solidCover("#ffffff"),
    );
    expect(state.operations.map((item) => item.region)).toEqual([a, b]);
    expect(state.operations.map((item) => item.id)).toEqual([1, 2]);
    expect(state.operations.map((item) => item.cover)).toEqual([
      solidCover("#ffffff"),
      solidCover("#ffffff"),
    ]);

    const undone = undo(state);
    expect(undone.operations).toEqual([]);
    expect(redo(undone).operations).toEqual(state.operations);
  });

  it("keeps the earlier history intact", () => {
    const before = addOperation(createOperationsState(), a);
    const after = addOperations(before, [b], solidCover("#000000"));
    expect(undo(after).operations).toEqual(before.operations);
    expect(undo(undo(after)).operations).toEqual([]);
  });

  it("returns the same state when there is nothing to add", () => {
    const state = createOperationsState();
    expect(addOperations(state, [], solidCover("#000000"))).toBe(state);
  });
});

describe("isCovered", () => {
  it("is true when one region contains the box, give or take a pixel", () => {
    expect(isCovered(a, [a])).toBe(true);
    expect(isCovered(a, [{ x: 0, y: 0, width: 100, height: 100 }])).toBe(true);
    expect(isCovered(a, [{ x: 11, y: 10, width: 19, height: 10 }])).toBe(true);
  });

  it("is false for a box a region covers only in part", () => {
    expect(isCovered(a, [{ x: 10, y: 10, width: 10, height: 10 }])).toBe(false);
    expect(isCovered(a, [{ x: 10, y: 10, width: 18, height: 10 }])).toBe(false);
    expect(isCovered(a, [{ x: 10, y: 10, width: 20, height: 7 }])).toBe(false);
    expect(isCovered(a, [{ x: 28, y: 10, width: 20, height: 10 }])).toBe(false);
  });

  it("is false when no single region contains the box, even if several together do", () => {
    const left = { x: 10, y: 10, width: 10, height: 10 };
    const right = { x: 20, y: 10, width: 10, height: 10 };
    expect(isCovered(a, [left, right])).toBe(false);
  });

  it("is false for a box away from every region", () => {
    expect(isCovered(a, [b])).toBe(false);
    expect(isCovered(a, [])).toBe(false);
  });
});
