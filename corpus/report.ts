import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import type { Mode } from "./run.ts";
import {
  type CategoryStats,
  type ImageScore,
  ratio,
  summarize,
  type Truth,
} from "./score.ts";

export interface Results {
  label: string;
  // Bytes served per language (gzip), which is what a user downloads.
  modelBytes: { eng: number; por: number };
  modes: Record<Mode, { images: ImageScore[]; text: Record<string, string> }>;
}

const START = "<!-- measured:start -->";
const END = "<!-- measured:end -->";

const ORDER = [
  "api-key",
  "jwt",
  "password",
  "private-key",
  "connection-string",
  "high-entropy",
  "card",
  "email",
  "phone",
  "cpf-cnpj",
  "iban",
  "ip",
];

const pct = (n: number) =>
  Number.isNaN(n) ? "n/a" : `${Math.round(n * 100)}%`;
const mb = (bytes: number) => `${(bytes / 1e6).toFixed(1)} MB`;
const table = (rows: string[][]) =>
  [rows[0], rows[0]?.map(() => "---"), ...rows.slice(1)]
    .map((row) => `| ${row?.join(" | ")} |`)
    .join("\n");

function categoryTable(images: ImageScore[]): string {
  const summary = summarize(images);
  const names = [...ORDER.filter((c) => summary[c]), "all"];
  const rows = names.map((name) => {
    const s = summary[name] as CategoryStats;
    return [
      name === "all" ? "**All**" : name,
      String(s.secrets),
      pct(ratio(s.read, s.secrets)),
      pct(ratio(s.detected, s.secrets)),
      pct(ratio(s.full, s.secrets)),
      pct(ratio(s.coverageSum, s.secrets)),
      pct(ratio(s.rightCategory, s.secrets)),
      String(s.proposals),
      pct(ratio(s.rightProposals, s.proposals)),
    ];
  });
  return table([
    [
      "Category",
      "Secrets",
      "OCR exact",
      "Detected",
      "Fully covered",
      "Mean coverage",
      "Right category",
      "Proposals",
      "Precision",
    ],
    ...rows,
  ]);
}

function breakdown(
  title: string,
  images: ImageScore[],
  key: (image: ImageScore) => string,
): string {
  const groups = new Map<string, ImageScore[]>();
  for (const image of images) {
    groups.set(key(image), [...(groups.get(key(image)) ?? []), image]);
  }
  const rows = [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }))
    .map(([name, group]) => {
      const all = summarize(group).all as CategoryStats;
      return [
        name,
        String(group.length),
        String(all.secrets),
        pct(ratio(all.detected, all.secrets)),
        pct(ratio(all.rightProposals, all.proposals)),
      ];
    });
  return table([
    [title, "Images", "Secrets", "Detected", "Precision"],
    ...rows,
  ]);
}

function percentile(sorted: number[], p: number): number {
  return (
    sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 0
  );
}

function timing(
  run: Results["modes"][Mode],
  truths: Map<string, Truth>,
): string {
  const times = run.images.map((i) => i.ms).sort((a, b) => a - b);
  const mean = times.reduce((a, b) => a + b, 0) / times.length;
  const perMegapixel = run.images.map((i) => {
    const t = truths.get(i.id) as Truth;
    return i.ms / ((t.width * t.height) / 1e6);
  });
  const avgMp = perMegapixel.reduce((a, b) => a + b, 0) / perMegapixel.length;
  return table([
    ["Mean", "Median", "p95", "Max", "Mean per megapixel"],
    [
      `${Math.round(mean)} ms`,
      `${Math.round(percentile(times, 0.5))} ms`,
      `${Math.round(percentile(times, 0.95))} ms`,
      `${Math.round(times.at(-1) ?? 0)} ms`,
      `${Math.round(avgMp)} ms`,
    ],
  ]);
}

export function writeReport(
  dir: string,
  resultsDir: string,
  file: string,
): void {
  const truths = new Map<string, Truth>(
    readdirSync(dir)
      .filter((name) => name.endsWith(".json") && !name.startsWith("results-"))
      .map((name) => JSON.parse(readFileSync(`${dir}${name}`, "utf8")) as Truth)
      .map((truth) => [truth.id, truth]),
  );
  const results = readdirSync(resultsDir)
    .filter((name) => name.startsWith("results-"))
    .map(
      (name) =>
        JSON.parse(readFileSync(`${resultsDir}${name}`, "utf8")) as Results,
    )
    .sort(
      (a, b) =>
        Number(b.label === "tessdata_fast") -
        Number(a.label === "tessdata_fast"),
    );
  const main = results.find((r) => r.label === "tessdata_fast") ?? results[0];
  if (!main) throw new Error("No results to report");
  const matched = main.modes.matched.images;
  const secrets = [...truths.values()].reduce(
    (n, t) => n + t.secrets.length,
    0,
  );

  const missed = matched.flatMap((image) =>
    image.secrets.flatMap((s, i) =>
      s.detected
        ? []
        : [
            [
              image.id,
              s.category,
              `\`${(truths.get(image.id) as Truth).secrets[i]?.text[0]}...\``,
              pct(s.coverage),
              s.read ? "yes" : "no",
            ],
          ],
    ),
  );

  const comparison =
    results.length > 1
      ? [
          "### Models compared",
          "",
          "Same corpus, same rules, language matched to the screenshot. Download is the gzip size of the English and Portuguese files.",
          "",
          table([
            [
              "Model",
              "Download",
              "OCR exact",
              "Detected",
              "Fully covered",
              "Precision",
              "Mean time",
            ],
            ...results.map((r) => {
              const all = summarize(r.modes.matched.images)
                .all as CategoryStats;
              const times = r.modes.matched.images.map((i) => i.ms);
              return [
                r.label,
                mb(r.modelBytes.eng + r.modelBytes.por),
                pct(ratio(all.read, all.secrets)),
                pct(ratio(all.detected, all.secrets)),
                pct(ratio(all.full, all.secrets)),
                pct(ratio(all.rightProposals, all.proposals)),
                `${Math.round(times.reduce((a, b) => a + b, 0) / times.length)} ms`,
              ];
            }),
          ]),
          "",
          "Detected, per category:",
          "",
          table([
            ["Category", ...results.map((r) => r.label)],
            ...ORDER.filter((c) => summarize(matched)[c]).map((c) => [
              c,
              ...results.map((r) => {
                const s = summarize(r.modes.matched.images)[c] as CategoryStats;
                return pct(ratio(s.detected, s.secrets));
              }),
            ]),
          ]),
          "",
        ]
      : [];

  const lines = [
    START,
    "",
    "## Setup",
    "",
    `- Model: ${main.label}, the files the app ships (${mb(main.modelBytes.eng)} English + ${mb(main.modelBytes.por)} Portuguese, gzip), Tesseract.js 7.0.0 core, LSTM only.`,
    "- The real worker runs in Chromium through the OCR harness page, then the real detection rules and box mapping (`foundInText`) turn the text into proposals, all categories switched on.",
    "- Languages: the one of the screenshot (what a user picks), and also both together.",
    "- The corpus is drawn by Chromium with system fonts (Liberation, DejaVu), so the full-corpus numbers vary a little from machine to machine. The committed subset is fixed images.",
    "- Times leave out the first load of the worker and the model, and come from one machine (WSL2, 12 GB), so they show relative cost only.",
    "",
    "## Corpus",
    "",
    `${truths.size} synthetic images, ${secrets} fake secrets. Generated by \`corpus/generate.ts\` with seeded random values; nothing is real.`,
    "",
    breakdown("Scene", matched, (i) => i.scene),
    "",
    "## How a secret and a proposal are scored",
    "",
    "- **OCR exact**: the OCR text contains the secret character for character (whitespace aside).",
    "- **Detected**: proposals hide at least 50% of the secret's pixels. This is the recall.",
    "- **Fully covered**: proposals hide at least 90% of the secret's pixels.",
    "- **Mean coverage**: average share of the secret's pixels under a proposal.",
    "- **Right category**: a proposal over the secret has the secret's category.",
    "- **Precision**: share of proposals whose box lies on a secret (at least half of the smaller box overlaps it). Any secret counts, not only one of the proposal's own category. Text that is not a secret but is proposed, such as commit hashes, counts against it. `n/a` means nothing was proposed.",
    "",
    `## Results, ${main.label}, language matched to the screenshot`,
    "",
    categoryTable(matched),
    "",
    `## Results, ${main.label}, English and Portuguese together`,
    "",
    categoryTable(main.modes.both.images),
    "",
    "## Detected, by condition (language matched)",
    "",
    breakdown("Language", matched, (i) => i.language),
    "",
    breakdown("Theme", matched, (i) => i.theme),
    "",
    breakdown("Font size (px)", matched, (i) => String(i.fontSize)),
    "",
    breakdown("Degradation", matched, (i) => i.degradation),
    "",
    "## Time per image (language matched)",
    "",
    timing(main.modes.matched, truths),
    "",
    ...comparison,
    "## Secrets that were not detected (language matched)",
    "",
    missed.length === 0
      ? "None."
      : table([
          ["Image", "Category", "Secret (start)", "Covered", "OCR exact"],
          ...missed,
        ]),
    "",
    END,
  ];
  const generated = lines.join("\n");
  const previous = existsSync(file) ? readFileSync(file, "utf8") : "";
  const from = previous.indexOf(START);
  const to = previous.indexOf(END);
  const next =
    from >= 0 && to > from
      ? previous.slice(0, from) + generated + previous.slice(to + END.length)
      : `# OCR accuracy\n\n${generated}\n`;
  writeFileSync(file, next);
}
