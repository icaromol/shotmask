import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pageHeaders } from "../security-headers";
import { renderHeadersConf } from "./headers-conf";

const nginx = readFileSync(new URL("./nginx.conf", import.meta.url), "utf8");

describe("nginx headers snippet", () => {
  const conf = renderHeadersConf();

  it("sends exactly the shared page headers, on every response", () => {
    const expected = Object.entries(pageHeaders).map(
      ([name, value]) => `add_header ${name} "${value}" always;`,
    );
    expect(conf.trimEnd().split("\n")).toEqual(expected);
  });

  it("keeps the strict CSP with WebAssembly compilation", () => {
    expect(conf).toContain("script-src 'self' 'wasm-unsafe-eval';");
  });

  it("refuses a value nginx would read as an escape or a variable", () => {
    expect(() => renderHeadersConf({ "X-Test": 'a "b"' })).toThrow();
    expect(() => renderHeadersConf({ "X-Test": "$host" })).toThrow();
  });
});

describe("docker/nginx.conf", () => {
  it("includes the generated headers in every block that adds headers", () => {
    const blocks = nginx.split(/^ {2}location /m);
    const server = blocks.shift() ?? "";
    expect(server).toContain("include /etc/nginx/shotmask-headers.conf;");
    for (const block of blocks.filter((b) => b.includes("add_header"))) {
      expect(block).toContain("include /etc/nginx/shotmask-headers.conf;");
    }
  });

  it("does not hand-write any page header", () => {
    for (const name of Object.keys(pageHeaders)) {
      expect(nginx).not.toContain(`add_header ${name} `);
    }
  });

  it("serves the OCR models as gzip data, never as encoded content", () => {
    expect(nginx).toContain("application/gzip gz;");
    expect(nginx).not.toMatch(/gzip_types[^;]*application\/gzip/);
  });
});
