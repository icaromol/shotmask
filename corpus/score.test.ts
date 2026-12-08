import { describe, expect, it } from "vitest";
import {
  failures,
  type Proposal,
  scoreImage,
  summarize,
  type Truth,
  unionArea,
} from "./score.ts";

const box = (x: number, y: number, width: number, height: number) => ({
  x,
  y,
  width,
  height,
});

const truth: Truth = {
  id: "t",
  scene: "s",
  language: "en",
  theme: "light",
  fonts: "f",
  fontSize: 16,
  degradation: {},
  image: "t.png",
  width: 200,
  height: 100,
  secrets: [
    {
      category: "password",
      text: ["hunter", " 2"],
      boxes: [box(10, 10, 100, 20)],
    },
    {
      category: "email",
      text: ["a@exam", "ple.com"],
      boxes: [box(10, 50, 100, 20)],
    },
  ],
};

describe("unionArea", () => {
  it("counts overlaps once", () => {
    expect(unionArea([box(0, 0, 10, 10), box(5, 5, 10, 10)])).toBe(175);
  });

  it("is zero without boxes", () => {
    expect(unionArea([])).toBe(0);
  });
});

describe("scoreImage", () => {
  const proposals: Proposal[] = [
    { category: "password", box: box(8, 8, 104, 24) },
    { category: "high-entropy", box: box(10, 50, 40, 20) },
    { category: "ip", box: box(150, 80, 30, 10) },
  ];
  const score = scoreImage(truth, "pass hunter2 x", proposals, 12);

  it("reads the secret text ignoring whitespace", () => {
    expect(score.secrets.map((s) => s.read)).toEqual([true, false]);
  });

  it("measures how much of the secret the boxes cover", () => {
    expect(score.secrets[0]).toMatchObject({
      coverage: 1,
      detected: true,
      full: true,
      rightCategory: true,
    });
    expect(score.secrets[1]).toMatchObject({
      coverage: 0.4,
      detected: false,
      full: false,
      rightCategory: false,
    });
  });

  it("marks a proposal off every secret as wrong", () => {
    expect(score.proposals.map((p) => p.right)).toEqual([true, true, false]);
  });
});

describe("failures", () => {
  const summary = summarize([
    scoreImage(
      truth,
      "",
      [
        { category: "password", box: box(10, 10, 100, 20) },
        { category: "ip", box: box(150, 80, 30, 10) },
      ],
      1,
    ),
  ]);

  it("passes when every threshold is met", () => {
    expect(
      failures(summary, { recall: { password: 1 }, precision: 0.5 }),
    ).toEqual([]);
  });

  it("names each threshold that is missed", () => {
    expect(
      failures(summary, {
        recall: { password: 1, email: 0.5, jwt: 0.1 },
        precision: 0.9,
      }),
    ).toEqual([
      "email recall 0.00 is below 0.5",
      "jwt recall n/a is below 0.1",
      "precision 0.50 is below 0.9",
    ]);
  });
});
