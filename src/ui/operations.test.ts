import { describe, expect, it } from "vitest";
import {
  addOperation,
  canRedo,
  canUndo,
  clampRegion,
  containsPoint,
  createOperationsState,
  DEFAULT_COVER,
  deleteOperation,
  hitTestHandle,
  mergeHistory,
  moveOperation,
  moveRegionBy,
  redo,
  regionFromPoints,
  resizeOperation,
  resizeRegionFromHandle,
  undo,
} from "./operations";

const bounds = { width: 100, height: 50 };
const region = { x: 10, y: 10, width: 20, height: 10 };

describe("region geometry", () => {
  it("normalises a drag in any direction", () => {
    expect(
      regionFromPoints({ x: 80, y: 40 }, { x: 20, y: 10 }, bounds),
    ).toEqual({ x: 20, y: 10, width: 60, height: 30 });
  });

  it("clamps a drag to the image bounds", () => {
    expect(
      regionFromPoints({ x: -10, y: -5 }, { x: 120, y: 70 }, bounds),
    ).toEqual({ x: 0, y: 0, width: 100, height: 50 });
  });

  it("clamps a region that is partly outside the image", () => {
    expect(
      clampRegion({ x: 90, y: -5, width: 40, height: 20 }, bounds),
    ).toEqual({ x: 60, y: 0, width: 40, height: 20 });
  });

  it("moves a region without leaving the image", () => {
    expect(moveRegionBy(region, 90, 100, bounds)).toEqual({
      x: 80,
      y: 40,
      width: 20,
      height: 10,
    });
  });

  it("resizes from the dragged corner and keeps the opposite corner fixed", () => {
    expect(
      resizeRegionFromHandle(region, "se", { x: 60, y: 40 }, bounds),
    ).toEqual({ x: 10, y: 10, width: 50, height: 30 });
    expect(
      resizeRegionFromHandle(region, "nw", { x: 0, y: 0 }, bounds),
    ).toEqual({ x: 0, y: 0, width: 30, height: 20 });
    expect(
      resizeRegionFromHandle(region, "ne", { x: 50, y: 0 }, bounds),
    ).toEqual({ x: 10, y: 0, width: 40, height: 20 });
    expect(
      resizeRegionFromHandle(region, "sw", { x: 0, y: 40 }, bounds),
    ).toEqual({ x: 0, y: 10, width: 30, height: 30 });
  });

  it("finds a corner handle inside the tolerance only", () => {
    expect(hitTestHandle(region, { x: 11, y: 11 }, 3)).toBe("nw");
    expect(hitTestHandle(region, { x: 29, y: 9 }, 3)).toBe("ne");
    expect(hitTestHandle(region, { x: 12, y: 19 }, 3)).toBe("sw");
    expect(hitTestHandle(region, { x: 31, y: 21 }, 3)).toBe("se");
    expect(hitTestHandle(region, { x: 20, y: 15 }, 3)).toBeNull();
  });

  it("tests whether a point is inside a region", () => {
    expect(containsPoint(region, { x: 10, y: 10 })).toBe(true);
    expect(containsPoint(region, { x: 30, y: 20 })).toBe(true);
    expect(containsPoint(region, { x: 9, y: 15 })).toBe(false);
    expect(containsPoint(region, { x: 31, y: 15 })).toBe(false);
  });
});

describe("operations state", () => {
  it("adds a region with an id and the default cover", () => {
    const state = addOperation(createOperationsState(), region);
    expect(state.operations).toEqual([{ id: 1, region, cover: DEFAULT_COVER }]);
    expect(state.nextId).toBe(2);
    expect(canUndo(state)).toBe(true);
    expect(canRedo(state)).toBe(false);
  });

  it("ignores an empty region", () => {
    const initial = createOperationsState();
    expect(addOperation(initial, { x: 1, y: 1, width: 0, height: 10 })).toBe(
      initial,
    );
  });

  it("undoes and redoes an add", () => {
    const added = addOperation(createOperationsState(), region);
    const undone = undo(added);
    expect(undone.operations).toEqual([]);
    expect(canRedo(undone)).toBe(true);
    expect(redo(undone).operations).toEqual(added.operations);
  });

  it("undoes and redoes a move", () => {
    const added = addOperation(createOperationsState(), region);
    const moved = moveOperation(added, 1, 5, 5, bounds);
    expect(moved.operations[0]?.region).toEqual({
      x: 15,
      y: 15,
      width: 20,
      height: 10,
    });
    expect(undo(moved).operations[0]?.region).toEqual(region);
    expect(redo(undo(moved)).operations[0]?.region).toEqual({
      x: 15,
      y: 15,
      width: 20,
      height: 10,
    });
  });

  it("does not record a move that changes nothing", () => {
    const added = addOperation(createOperationsState(), region);
    expect(moveOperation(added, 1, 0, 0, bounds)).toBe(added);
  });

  it("undoes and redoes a resize", () => {
    const added = addOperation(createOperationsState(), region);
    const resized = resizeOperation(added, 1, "se", { x: 50, y: 40 }, bounds);
    expect(resized.operations[0]?.region).toEqual({
      x: 10,
      y: 10,
      width: 40,
      height: 30,
    });
    expect(undo(resized).operations[0]?.region).toEqual(region);
  });

  it("undoes and redoes a delete", () => {
    const added = addOperation(createOperationsState(), region);
    const deleted = deleteOperation(added, 1);
    expect(deleted.operations).toEqual([]);
    expect(undo(deleted).operations).toEqual(added.operations);
    expect(redo(undo(deleted)).operations).toEqual([]);
  });

  it("ignores an operation id that does not exist", () => {
    const added = addOperation(createOperationsState(), region);
    expect(deleteOperation(added, 99)).toBe(added);
    expect(moveOperation(added, 99, 1, 1, bounds)).toBe(added);
  });

  it("clears the redo list when a new action follows an undo", () => {
    const added = addOperation(createOperationsState(), region);
    const undone = undo(added);
    const second = addOperation(undone, { x: 50, y: 20, width: 10, height: 5 });
    expect(canRedo(second)).toBe(false);
    expect(second.operations).toHaveLength(1);
    expect(second.operations[0]?.id).toBe(2);
  });

  it("returns the same state when there is nothing to undo or redo", () => {
    const initial = createOperationsState();
    expect(undo(initial)).toBe(initial);
    expect(redo(initial)).toBe(initial);
  });
});

describe("mergeHistory", () => {
  it("folds consecutive edits into one undo step", () => {
    const start = addOperation(createOperationsState(), region);
    const first = moveOperation(start, 1, 1, 0, bounds);
    const second = mergeHistory(first, moveOperation(first, 1, 1, 0, bounds));
    expect(second.operations[0]?.region.x).toBe(12);
    expect(undo(second).operations[0]?.region).toEqual(region);
  });

  it("keeps the state as is when the edit changed nothing", () => {
    const start = addOperation(createOperationsState(), region);
    const same = moveOperation(start, 1, 0, 0, bounds);
    expect(mergeHistory(start, same)).toBe(same);
  });
});
