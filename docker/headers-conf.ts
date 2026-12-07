import { pageHeaders } from "../security-headers.ts";

// Renders the page headers as an nginx snippet. The image build writes it from
// security-headers.ts, so the container never has a second hand-kept copy.
export function renderHeadersConf(
  headers: Readonly<Record<string, string>> = pageHeaders,
): string {
  const lines = Object.entries(headers).map(([name, value]) => {
    // Inside an nginx double-quoted string these would be escapes or variables.
    if (/["\\$]/.test(`${name}${value}`)) {
      throw new Error(
        `Header ${name} has a character the nginx snippet cannot quote`,
      );
    }
    return `add_header ${name} "${value}" always;`;
  });
  return `${lines.join("\n")}\n`;
}

if (import.meta.main) {
  process.stdout.write(renderHeadersConf());
}
