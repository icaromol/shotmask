// The corpus: synthetic screenshots, every secret and personal datum FAKE (see fake.ts).
// A case is a scene (what is on screen), a language and a visual variant (theme, fonts, size,
// degradation). Everything is derived from the position in the lists below, so the corpus is
// identical on every run.
import type { Category } from "../src/detect/categories.ts";
import {
  apiKey,
  card,
  cnpj,
  connectionString,
  cpf,
  createRng,
  email,
  highEntropy,
  iban,
  ip,
  jwt,
  password,
  phone,
  privateKey,
  type Rng,
} from "./fake.ts";

export type Lang = "en" | "pt";
export type TruthCategory = Exclude<Category, "custom">;

export interface Variant {
  theme: "light" | "dark";
  mono: string;
  text: string;
  size: number;
  // JPEG quality 1-100 and a resampling factor; absent means a lossless PNG at full size.
  jpeg?: number;
  scale?: number;
}

export interface Secret {
  category: TruthCategory;
  text: string;
}

interface Raw {
  html: string;
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

interface Ctx {
  rng: Rng;
  // Picks the English or the Portuguese text.
  t: (en: string, pt: string) => string;
  // Marks a fake secret in the page; its box is measured from the rendered text.
  s: (category: TruthCategory, text: string) => Raw;
  // Template tag: the static parts are HTML, every interpolated value is escaped.
  h: (
    strings: TemplateStringsArray,
    ...values: (string | number | Raw)[]
  ) => Raw;
  lines: (...rows: Raw[]) => Raw;
  join: (rows: Raw[]) => Raw;
  lang: Lang;
}

type Build = (ctx: Ctx) => Raw;

const uuid = (rng: Rng) =>
  [8, 4, 4, 4, 12].map((n) => rng.chars("0123456789abcdef", n)).join("-");

const scenes: { id: string; code: boolean; build: Build }[] = [
  {
    id: "terminal",
    code: true,
    build: ({ rng, t, s, h, lines, lang }) =>
      lines(
        h`<span class="muted">$</span> export AWS_ACCESS_KEY_ID=${s("api-key", apiKey(rng, "aws"))}`,
        h`<span class="muted">$</span> export ${t("GITHUB_TOKEN", "GITLAB_TOKEN")}=${s("api-key", apiKey(rng, lang === "en" ? "github" : "gitlab"))}`,
        h`<span class="muted">$</span> curl -s -H "Authorization: Bearer ${s("jwt", jwt(rng))}" https://api.example.com/v1/me`,
        h`{"status":"ok","client_ip":"${s("ip", ip(rng))}"}`,
        h`<span class="muted">$</span> psql ${s("connection-string", connectionString(rng))}`,
        h`psql (16.4)`,
      ),
  },
  {
    id: "terminal-pass",
    code: true,
    build: ({ rng, t, s, h, lines }) =>
      lines(
        h`<span class="muted"># ${t("test environment credentials", "credenciais do ambiente de teste")}</span>`,
        h`<span class="muted">$</span> echo "${t("password", "senha")}: ${s("password", password(rng))}"`,
        h`<span class="muted">$</span> export SLACK_TOKEN=${s("api-key", apiKey(rng, "slack"))}`,
        h`<span class="muted">$</span> ping ${s("ip", ip(rng))}`,
        h`<span class="muted">$</span> mail -s "${t("report", "relatório")}" ${s("email", email(rng))}`,
        h`<span class="muted">$</span> npm config set //registry.example.com/:_authToken ${s("api-key", apiKey(rng, "npm"))}`,
      ),
  },
  {
    id: "log",
    code: true,
    build: ({ rng, t, s, h, lines }) =>
      lines(
        h`2024-05-01 10:22:31 INFO  ${t("login ok", "login efetuado")} user=${s("email", email(rng))} ip=${s("ip", ip(rng))}`,
        h`2024-05-01 10:22:35 INFO  GET /api/orders/1000234 200 18ms`,
        h`2024-05-01 10:23:02 WARN  ${t("failed login for", "falha de login para")} ${s("email", email(rng))} ${t("from", "origem")} ${s("ip", ip(rng))}`,
        h`2024-05-01 10:23:09 INFO  request ${uuid(rng)} build v2.14.7`,
        h`2024-05-01 10:23:40 ERROR ${t("timeout calling", "timeout ao chamar")} payments.example.com (${s("ip", ip(rng))})`,
      ),
  },
  {
    id: "env",
    code: true,
    build: ({ rng, t, s, h, lines }) =>
      lines(
        h`<span class="muted"># ${t("production settings", "configuração de produção")}</span>`,
        h`APP_ENV=production`,
        h`APP_URL=https://shop.example.com`,
        h`${t("PASSWORD", "SENHA")}=${s("password", password(rng))}`,
        h`DB_${t("PASSWORD", "SENHA")}=${s("password", password(rng))}`,
        h`STRIPE_KEY=${s("api-key", apiKey(rng, "stripe"))}`,
        h`SENDGRID_API_KEY=${s("api-key", apiKey(rng, "sendgrid"))}`,
        h`SECRET_KEY_BASE=${s("high-entropy", highEntropy(rng, "hex"))}`,
        h`DATABASE_URL=${s("connection-string", connectionString(rng))}`,
      ),
  },
  {
    id: "json",
    code: true,
    build: ({ rng, t, s, h, lines }) =>
      lines(
        h`{`,
        h`  "service": "${t("billing", "cobranca")}",`,
        h`  "database": {`,
        h`    "host": "db.example.com",`,
        h`    "user": "app",`,
        h`    "${t("password", "senha")}": "${s("password", password(rng))}"`,
        h`  },`,
        h`  "openai_api_key": "${s("api-key", apiKey(rng, "openai"))}",`,
        h`  "session": "${s("jwt", jwt(rng))}",`,
        h`  "signing_key": "${s("high-entropy", highEntropy(rng, "base64"))}",`,
        h`  "owner": "${s("email", email(rng))}"`,
        h`}`,
      ),
  },
  {
    id: "yaml",
    code: true,
    build: ({ rng, t, s, h, lines }) =>
      lines(
        h`service: ${t("billing", "cobranca")}`,
        h`database:`,
        h`  host: db.example.com`,
        h`  ${t("password", "senha")}: ${s("password", password(rng))}`,
        h`anthropic_key: ${s("api-key", apiKey(rng, "anthropic"))}`,
        h`google_maps_key: ${s("api-key", apiKey(rng, "google"))}`,
        h`session_secret: ${s("high-entropy", highEntropy(rng, "base64"))}`,
        h`admin_contact: ${s("email", email(rng))}`,
        h`allowed_ips:`,
        h`  - ${s("ip", ip(rng))}`,
        h`  - ${s("ip", ip(rng))}`,
      ),
  },
  {
    id: "pem",
    code: true,
    build: ({ rng, t, s, h, lines }) =>
      lines(
        h`<span class="muted"># ${t("deploy key (test only)", "chave de deploy (somente teste)")}</span>`,
        h`${s("private-key", privateKey(rng))}`,
      ),
  },
  {
    id: "chat",
    code: false,
    build: ({ rng, s, h, join, lang }) => {
      const msg = (who: string, time: string, body: Raw) =>
        h`<div class="msg"><b>${who}</b> <span class="muted">${time}</span><div>${body}</div></div>`;
      const en = () => [
        msg("Ana", "10:41", h`can you deploy the hotfix? use this token`),
        msg("Ana", "10:41", h`${s("api-key", apiKey(rng, "github"))}`),
        msg("Bruno", "10:43", h`thanks. what is the staging login again?`),
        msg("Ana", "10:43", h`password: ${s("password", password(rng))}`),
        msg("Bruno", "10:44", h`send the invoice to ${s("email", email(rng))}`),
        msg(
          "Ana",
          "10:45",
          h`call me on ${s("phone", phone(rng))} if it fails`,
        ),
      ];
      const pt = () => [
        msg("Ana", "10:41", h`me manda o token do deploy`),
        msg("Bruno", "10:42", h`${s("api-key", apiKey(rng, "gitlab"))}`),
        msg("Ana", "10:43", h`e a senha do ambiente de testes?`),
        msg("Bruno", "10:43", h`senha: ${s("password", password(rng))}`),
        msg("Ana", "10:44", h`CPF: ${s("cpf-cnpj", cpf(rng))}`),
        msg("Bruno", "10:45", h`me liga no ${s("phone", phone(rng))}`),
      ];
      return h`<div class="chat">${join(lang === "en" ? en() : pt())}</div>`;
    },
  },
  {
    id: "address",
    code: false,
    build: ({ rng, t, s, h }) => {
      const bar = rng.pick([
        () =>
          h`https://app.example.com/reset?token=${s("high-entropy", highEntropy(rng, "hex"))}&amp;email=${s("email", email(rng))}`,
        () =>
          h`https://maps.example.com/embed?key=${s("api-key", apiKey(rng, "google"))}&amp;q=office`,
        () =>
          h`https://app.example.com/callback?access_token=${s("jwt", jwt(rng))}`,
      ])();
      return h`<div class="bar">${bar}</div>
        <h1>${t("Reset your password", "Redefinir senha")}</h1>
        <p>${t("Choose a new password for your account.", "Escolha uma nova senha para a sua conta.")}</p>
        <div class="button">${t("Continue", "Continuar")}</div>`;
    },
  },
  {
    id: "form-contact",
    code: false,
    build: ({ rng, t, s, h, join }) => {
      const field = (label: string, value: Raw) =>
        h`<div class="field"><label>${label}</label><div class="input">${value}</div></div>`;
      const rows = [
        field(t("Full name", "Nome completo"), h`Jane Roe`),
        field(t("E-mail", "E-mail"), h`${s("email", email(rng))}`),
        field(t("Phone", "Telefone"), h`${s("phone", phone(rng))}`),
        field(
          t("Last sign-in from (IP)", "Último acesso (IP)"),
          h`${s("ip", ip(rng))}`,
        ),
      ];
      return h`<h1>${t("Contact details", "Dados de contato")}</h1>${join(rows)}`;
    },
  },
  {
    id: "form-docs",
    code: false,
    build: ({ rng, t, s, h, join }) => {
      const field = (label: string, value: Raw) =>
        h`<div class="field"><label>${label}</label><div class="input">${value}</div></div>`;
      const rows = [
        field(t("Tax ID (CPF)", "CPF"), h`${s("cpf-cnpj", cpf(rng))}`),
        field(t("Company ID (CNPJ)", "CNPJ"), h`${s("cpf-cnpj", cnpj(rng))}`),
        field(
          t("Bank account (IBAN)", "Conta bancária (IBAN)"),
          h`${s("iban", iban(rng))}`,
        ),
        field(t("Bank", "Banco"), h`Example Bank`),
      ];
      return h`<h1>${t("Payment profile", "Perfil de pagamento")}</h1>${join(rows)}`;
    },
  },
  {
    id: "card",
    code: false,
    build: ({ rng, t, s, h }) => {
      const field = (label: string, value: Raw) =>
        h`<div class="field"><label>${label}</label><div class="input">${value}</div></div>`;
      return h`<h1>${t("Pay by card", "Pagar com cartão")}</h1>
        ${field(t("Card number", "Número do cartão"), h`${s("card", card(rng))}`)}
        ${field(t("Name on card", "Nome no cartão"), h`JANE ROE`)}
        <div class="row">${field(t("Expiry", "Validade"), h`08/28`)}${field("CVC", h`123`)}</div>`;
    },
  },
  {
    id: "ticket",
    code: false,
    build: ({ rng, s, h, lang }) =>
      lang === "en"
        ? h`<h1>Support ticket #1000234</h1>
            <p>Hi team, I cannot sign in with ${s("email", email(rng))}. My password: ${s("password", password(rng))}</p>
            <p>The server at ${s("ip", ip(rng))} answers, but the page keeps loading.</p>
            <p class="muted">Opened 2024-05-01 10:22, reference ${uuid(rng)}.</p>`
        : h`<h1>Chamado de suporte #1000234</h1>
            <p>Olá equipe, não consigo entrar com ${s("email", email(rng))}. Minha senha: ${s("password", password(rng))}</p>
            <p>O servidor em ${s("ip", ip(rng))} responde, mas a página não termina de carregar.</p>
            <p class="muted">Aberto em 2024-05-01 10:22, referência ${uuid(rng)}.</p>`,
  },
  {
    id: "git-log",
    code: true,
    build: ({ rng, t, s, h, lines }) =>
      lines(
        h`<span class="muted">commit ${rng.chars("0123456789abcdef", 40)}</span>`,
        h`Author: Jane Roe &lt;${s("email", email(rng))}&gt;`,
        h`Date:   2024-05-01 10:22:31`,
        h``,
        h`    ${t("Fix the login redirect", "Corrige o redirecionamento do login")}`,
        h``,
        h`<span class="muted">commit ${rng.chars("0123456789abcdef", 40)}</span>`,
        h`Author: John Doe &lt;${s("email", email(rng))}&gt;`,
        h`Date:   2024-04-30 17:05:12`,
        h``,
        h`    ${t("Bump version to 2.14.7", "Atualiza a versão para 2.14.7")}`,
      ),
  },
  {
    id: "clean",
    code: false,
    build: ({ t, h }) =>
      h`<h1>${t("Getting started", "Primeiros passos")}</h1>
        <p>${t("Install the package with npm install shotmask and run the build.", "Instale o pacote com npm install shotmask e execute o build.")}</p>
        <p>${t("Version 2.14.7 was released on 2024-05-01 and takes about 12 seconds to build.", "A versão 2.14.7 foi lançada em 2024-05-01 e leva cerca de 12 segundos para compilar.")}</p>
        <p>${t("Open", "Abra")} https://example.com/docs/getting-started ${t("and read the section", "e leia a seção")} getUserAccountSettingsHandler.</p>
        <p class="muted">${t("Order 1000234, 3 items, total 49.90.", "Pedido 1000234, 3 itens, total 49,90.")}</p>`,
  },
];

export const variants: readonly Variant[] = [
  {
    theme: "light",
    mono: "Liberation Mono",
    text: "Liberation Sans",
    size: 16,
  },
  {
    theme: "dark",
    mono: "DejaVu Sans Mono",
    text: "DejaVu Sans",
    size: 16,
    jpeg: 70,
  },
  {
    theme: "light",
    mono: "Liberation Mono",
    text: "Liberation Serif",
    size: 20,
    scale: 0.85,
  },
  { theme: "dark", mono: "Liberation Mono", text: "Liberation Sans", size: 13 },
  {
    theme: "light",
    mono: "DejaVu Sans Mono",
    text: "DejaVu Sans",
    size: 14,
    jpeg: 85,
    scale: 1.25,
  },
  {
    theme: "dark",
    mono: "Liberation Mono",
    text: "Liberation Serif",
    size: 24,
    jpeg: 75,
    scale: 0.9,
  },
];

// Scenes that go into the small committed set: one per area, mixing languages and variants.
const SUBSET = new Set([
  "terminal-en-0",
  "env-pt-1",
  "yaml-en-0",
  "chat-pt-0",
  "address-en-1",
  "form-docs-pt-0",
  "card-en-1",
  "log-pt-1",
  "clean-en-0",
]);

export interface Case {
  id: string;
  scene: string;
  lang: Lang;
  variant: Variant;
  subset: boolean;
  seed: number;
}

export function buildCases(): Case[] {
  const cases: Case[] = [];
  scenes.forEach((scene, sceneIndex) => {
    for (const lang of ["en", "pt"] as const) {
      for (let k = 0; k < 3; k++) {
        const variant =
          variants[
            (sceneIndex + (lang === "en" ? 0 : 3) + k) % variants.length
          ];
        const id = `${scene.id}-${lang}-${k}`;
        cases.push({
          id,
          scene: scene.id,
          lang,
          variant: variant as Variant,
          subset: SUBSET.has(id),
          seed: 1000 + sceneIndex * 10 + (lang === "en" ? 0 : 4) + k,
        });
      }
    }
  });
  return cases;
}

const THEMES = {
  light:
    "--bg:#ffffff;--fg:#1f2328;--muted:#6e7781;--panel:#f6f8fa;--border:#d0d7de;--accent:#0550ae;",
  dark: "--bg:#0d1117;--fg:#e6edf3;--muted:#8b949e;--panel:#161b22;--border:#30363d;--accent:#79c0ff;",
};

export function renderCase(c: Case): { html: string; secrets: Secret[] } {
  const scene = scenes.find((s) => s.id === c.scene);
  if (!scene) throw new Error(`Unknown scene ${c.scene}`);
  const rng = createRng(c.seed);
  const secrets: Secret[] = [];
  const raw = (html: string): Raw => ({ html });
  const ctx: Ctx = {
    rng,
    t: (en, pt) => (c.lang === "en" ? en : pt),
    s: (category, text) => {
      secrets.push({ category, text });
      return raw(
        `<span data-secret="${secrets.length - 1}">${escapeHtml(text)}</span>`,
      );
    },
    h: (strings, ...values) =>
      raw(
        strings.reduce(
          (out, part, i) =>
            out +
            part +
            (i < values.length
              ? typeof values[i] === "object"
                ? (values[i] as Raw).html
                : escapeHtml(String(values[i]))
              : ""),
          "",
        ),
      ),
    lines: (...rows) => raw(`<pre>${rows.map((r) => r.html).join("\n")}</pre>`),
    join: (rows) => raw(rows.map((r) => r.html).join("")),
    lang: c.lang,
  };
  const body = scene.build(ctx).html;
  const v = c.variant;
  const family = scene.code
    ? `"${v.mono}", monospace`
    : `"${v.text}", sans-serif`;
  const html = `<!doctype html><html lang="${c.lang === "en" ? "en" : "pt-BR"}"><head><meta charset="utf-8"><style>
body{margin:0}
#shot{${THEMES[v.theme]}position:absolute;left:0;top:0;box-sizing:border-box;width:max-content;min-width:640px;padding:20px 24px;background:var(--bg);color:var(--fg);font:${v.size}px/1.5 ${family}}
pre{margin:0;font:inherit;white-space:pre}
.muted{color:var(--muted)}
h1{font-size:1.4em;margin:0 0 .6em}
p{margin:0 0 .7em}
.msg{margin:0 0 .8em;padding:.5em .8em;background:var(--panel);border:1px solid var(--border);border-radius:8px}
.chat{min-width:420px}
.bar{padding:.4em .9em;margin-bottom:1.2em;background:var(--panel);border:1px solid var(--border);border-radius:999px;white-space:nowrap}
.button{display:inline-block;padding:.4em 1.2em;background:var(--accent);color:var(--bg);border-radius:6px}
.field{margin:0 0 .9em}
.field label{display:block;color:var(--muted);font-size:.85em;margin-bottom:.2em}
.input{padding:.4em .7em;border:1px solid var(--border);background:var(--panel);border-radius:6px;white-space:pre}
.row{display:flex;gap:1.5em}
</style></head><body><div id="shot">${body}</div></body></html>`;
  return { html, secrets };
}
