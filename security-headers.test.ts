import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pageHeaders } from "./security-headers";

interface VercelConfig {
  headers: { source: string; headers: { key: string; value: string }[] }[];
}

const vercel = JSON.parse(
  readFileSync(new URL("./vercel.json", import.meta.url), "utf8"),
) as VercelConfig;

describe("vercel.json", () => {
  it("sends exactly the shared page headers on every path", () => {
    const expected = Object.entries(pageHeaders).map(([key, value]) => ({
      key,
      value,
    }));
    expect(vercel.headers).toEqual([{ source: "/(.*)", headers: expected }]);
  });
});

describe("page CSP", () => {
  const csp = pageHeaders["Content-Security-Policy"] ?? "";

  it("never allows eval, inline script or remote origins", () => {
    expect(csp).not.toMatch(/unsafe-|wasm-unsafe-eval|https?:|\*/);
  });

  it("denies framing, plugins, form posts and base changes", () => {
    for (const directive of [
      "default-src 'none'",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "form-action 'none'",
      "base-uri 'none'",
    ]) {
      expect(csp).toContain(directive);
    }
  });
});
