import { describe, expect, it } from "vitest";
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import { i18n } from "../i18n";
import ptBR from "../i18n/messages/pt-BR.json";
import ExportPanel from "./ExportPanel.vue";
import { addOperation, createOperationsState, solidCover } from "./operations";

i18n.global.setLocaleMessage("pt-BR", ptBR);

const bitmap = {} as ImageBitmap;
const region = { x: 0, y: 0, width: 20, height: 10 };

async function render(locale: "en" | "pt-BR", marked: boolean) {
  i18n.global.locale.value = locale;
  const operations = marked
    ? addOperation(createOperationsState(), region, solidCover("#000000"))
        .operations
    : [];
  const app = createSSRApp(ExportPanel, {
    bitmap,
    name: "shot.png",
    operations,
    pending: 0,
    detecting: false,
    incomplete: false,
  });
  app.use(i18n);
  return renderToString(app);
}

const notice = {
  en: [
    "Review before you share.",
    "Automatic detection can miss text, and no tool catches everything.",
  ],
  "pt-BR": [
    "Revise antes de compartilhar.",
    "A detecção automática pode deixar texto passar, e nenhuma ferramenta pega tudo.",
  ],
} as const;

describe("the review notice in the export panel", () => {
  for (const locale of ["en", "pt-BR"] as const) {
    for (const marked of [false, true]) {
      it(`shows once in ${locale} with ${marked ? "a" : "no"} marked region`, async () => {
        const html = await render(locale, marked);
        for (const part of notice[locale]) {
          expect(html.split(part)).toHaveLength(2);
        }
      });
    }

    it(`names the download button in ${locale} through aria-describedby`, async () => {
      const html = await render(locale, true);
      expect(html).toMatch(/<p id="review-notice"/);
      expect(html).toMatch(/<button[^>]*aria-describedby="review-notice"/);
    });
  }

  it("is plain text: not an alert, not a live region, no control of its own", async () => {
    const html = await render("en", false);
    const paragraph = html.match(
      /<p id="review-notice"[^>]*>[\s\S]*?<\/p>/,
    )?.[0];
    expect(paragraph).toBeDefined();
    expect(paragraph).not.toMatch(/role=|aria-live|<button|<input/);
    // The strong label carries the meaning without colour.
    expect(paragraph).toContain("<strong>");
  });

  it("adds no step to the export: with no region the download is enabled, with one the old checkbox stays the only gate", async () => {
    const empty = await render("en", false);
    expect(empty).not.toMatch(/<button[^>]*disabled/);
    expect(empty).not.toContain('type="checkbox"');

    const marked = await render("en", true);
    expect(marked.match(/type="checkbox"/g)).toHaveLength(1);
  });
});
