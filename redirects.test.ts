import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

interface Redirect {
  source: string;
  has: { type: string; value: string }[];
  destination: string;
  permanent: boolean;
}

const { redirects } = JSON.parse(
  readFileSync(new URL("./vercel.json", import.meta.url), "utf8"),
) as { redirects: Redirect[] };

// The sources are plain regular expressions, so no path-to-regexp is needed.
function target(path: string): string | undefined {
  for (const { source, destination } of redirects) {
    const match = new RegExp(`^${source}$`).exec(path);
    if (match) return destination.replace("$1", match[1] ?? "");
  }
  return undefined;
}

describe("vercel.json redirects", () => {
  it("are permanent and only apply to the old production host", () => {
    for (const redirect of redirects) {
      expect(redirect.permanent).toBe(true);
      expect(redirect.has).toEqual([
        { type: "host", value: "shotmask.vercel.app" },
      ]);
    }
  });

  it.each([
    ["/", "https://mask.mcpic.app/"],
    ["/pt", "https://mask.mcpic.app/pt/"],
    ["/pt/", "https://mask.mcpic.app/pt/"],
    ["/pt-BR", "https://mask.mcpic.app/pt/"],
    ["/pt-BR/", "https://mask.mcpic.app/pt/"],
    ["/pt-BR/anything", "https://mask.mcpic.app/pt/"],
    ["/ptx", "https://mask.mcpic.app/ptx"],
    ["/favicon.ico", "https://mask.mcpic.app/favicon.ico"],
  ])("sends %s to %s", (path, url) => {
    expect(target(path)).toBe(url);
  });

  it("leaves Search Console verification files on the old host", () => {
    expect(target("/google1234abcd.html")).toBeUndefined();
  });
});
