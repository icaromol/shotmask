import { describe, expect, it } from "vitest";
import { localeIds } from "./locales";

type Tree = { [key: string]: string | Tree };

// Raw text: the i18n build plugin turns imported message files into compiled functions.
const files = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>("./messages/*.json", {
      eager: true,
      query: "?raw",
      import: "default",
    }),
  ).map(([path, text]) => [path, JSON.parse(text) as Tree]),
);

function flatten(tree: Tree, prefix = ""): Map<string, string> {
  const result = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") result.set(path, value);
    else for (const [p, v] of flatten(value, path)) result.set(p, v);
  }
  return result;
}

const source = flatten(files["./messages/en.json"] ?? {});

describe("message files", () => {
  it("has one file per supported locale", () => {
    expect(Object.keys(files).sort()).toEqual(
      localeIds.map((id) => `./messages/${id}.json`).sort(),
    );
  });

  for (const id of localeIds) {
    describe(id, () => {
      const messages = flatten(files[`./messages/${id}.json`] ?? {});

      it("has every key en.json has", () => {
        expect([...source.keys()].filter((k) => !messages.has(k))).toEqual([]);
      });

      it("has no key en.json doesn't have", () => {
        expect([...messages.keys()].filter((k) => !source.has(k))).toEqual([]);
      });

      it("has no empty string", () => {
        expect([...messages].filter(([, v]) => v.trim() === "")).toEqual([]);
      });
    });
  }
});
