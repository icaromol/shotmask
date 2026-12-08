import { describe, expect, it } from "vitest";
import { localeIds } from "./locales";

type Tree = { [key: string]: string | Tree };

const files = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>("./messages/*.json", {
      eager: true,
      query: "?raw",
      import: "default",
    }),
  ).map(([path, text]) => [path, JSON.parse(text) as Tree]),
);

function flatten(tree: Tree, prefix = ""): [string, string][] {
  return Object.entries(tree).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === "string" ? [[path, value]] : flatten(value, path);
  });
}

// The README promises the app never says "100% safe". Detection is not a guarantee.
const GUARANTEE =
  /100\s?%|guarantee|foolproof|fail-?safe|garant(e|a|ia|imos|ido)\b|infal[ií]vel|à prova de/i;

for (const id of localeIds) {
  const messages = flatten(files[`./messages/${id}.json`] ?? {});

  describe(`${id} privacy and detection text`, () => {
    it("never promises a guarantee or 100% safety", () => {
      expect(messages.filter(([, text]) => GUARANTEE.test(text))).toEqual([]);
    });

    it("says nothing about analytics, tracking or accounts that the app does not do", () => {
      const claims = messages.filter(([, text]) =>
        /analytic|telemetr|tracking|rastre|cookie/i.test(text),
      );
      expect(claims).toEqual([]);
    });

    it("keeps the detection messages free of the review sentence the export panel carries", () => {
      const notice = messages.find(
        ([key]) => key === "export.reviewNotice",
      )?.[1];
      expect(notice).toBeDefined();
      const clause = (notice ?? "").split(",")[0] ?? "";
      const repeats = messages.filter(
        ([key, text]) => key.startsWith("detect.") && text.includes(clause),
      );
      expect(repeats).toEqual([]);
    });
  });
}
