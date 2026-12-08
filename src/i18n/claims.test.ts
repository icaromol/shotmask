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
  /100\s?%|guarantee|foolproof|fail-?safe|garant\w*|infal[ií]vel|à prova de/i;

// Any wording of "detection can miss text", so a rephrased repeat is caught too.
const MISSES =
  /can miss|miss(es)? (text|things)|deixar (texto|coisas) passar|look at the whole image|olhe a imagem inteira/i;
const MISSES_NONE = /does not mean|não quer dizer/;

describe("the claim checks themselves", () => {
  it("flag a guarantee and a repeat of the warning, and let the notice through", () => {
    expect(GUARANTEE.test("Your data is 100% safe")).toBe(true);
    expect(GUARANTEE.test("Dados garantidos")).toBe(true);
    expect(GUARANTEE.test("Automatic detection can miss text")).toBe(false);
    expect(
      MISSES.test("Detection can miss things, so look at the whole image"),
    ).toBe(true);
    expect(
      MISSES.test(
        "A detecção pode deixar coisas passar, então olhe a imagem inteira",
      ),
    ).toBe(true);
    expect(MISSES.test("Nothing is covered until you accept it")).toBe(false);
  });
});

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

    it("says the detection can miss text only in the notice and in the empty-result message", () => {
      const repeats = messages
        .filter(
          ([key]) => key.startsWith("detect.") || key === "export.incomplete",
        )
        // A run that found nothing is the one place the warning is worth saying again.
        .filter(([key]) => key !== "detect.none")
        .filter(([, text]) => MISSES.test(text));
      expect(repeats).toEqual([]);
      expect(messages.find(([key]) => key === "detect.none")?.[1]).toMatch(
        MISSES_NONE,
      );
    });
  });
}
