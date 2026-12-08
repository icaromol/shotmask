// Every value in this file is FAKE. Tokens are random characters with the shape of a real
// format, never issued by any provider; card numbers are Luhn-valid test numbers; CPF, CNPJ
// and IBAN only pass their check digits and belong to nobody; e-mail addresses use the
// reserved example domains; phone numbers and IP addresses follow documentation patterns.
// The values are generated from a seeded generator, so the corpus is identical on every run.

export interface Rng {
  next(): number;
  int(max: number): number;
  pick<T>(items: readonly T[]): T;
  chars(alphabet: string, length: number): string;
}

// mulberry32: tiny, fast, and the same sequence for the same seed everywhere.
export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (max: number) => Math.floor(next() * max);
  return {
    next,
    int,
    pick: (items) => items[int(items.length)] as never,
    chars: (alphabet, length) =>
      Array.from({ length }, () => alphabet[int(alphabet.length)]).join(""),
  };
}

const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const LOWER = "abcdefghijklmnopqrstuvwxyz";
const DIGITS = "0123456789";
const ALNUM = UPPER + LOWER + DIGITS;
const BASE64 = `${ALNUM}+/`;
const BASE64URL = `${ALNUM}-_`;

// Prefixes are split so that this source never contains a literal a secret scanner knows.
export type ApiKeyKind =
  | "aws"
  | "github"
  | "gitlab"
  | "slack"
  | "stripe"
  | "google"
  | "sendgrid"
  | "npm"
  | "anthropic"
  | "openai";

export function apiKey(rng: Rng, kind: ApiKeyKind): string {
  switch (kind) {
    case "aws":
      return `${"AK" + "IA"}${rng.chars(`${UPPER}234567`, 16)}`;
    case "github":
      return `${"gh" + "p_"}${rng.chars(ALNUM, 36)}`;
    case "gitlab":
      return `${"glp" + "at-"}${rng.chars(BASE64URL, 20)}`;
    case "slack":
      return `${"xo" + "xb-"}${rng.chars(DIGITS, 12)}-${rng.chars(DIGITS, 12)}-${rng.chars(ALNUM, 24)}`;
    case "stripe":
      return `${"sk_" + "test_"}${rng.chars(ALNUM, 24)}`;
    case "google":
      return `${"AI" + "za"}${rng.chars(BASE64URL, 35)}`;
    case "sendgrid":
      return `${"SG" + "."}${rng.chars(BASE64URL, 22)}.${rng.chars(BASE64URL, 43)}`;
    case "npm":
      return `${"npm" + "_"}${rng.chars(ALNUM, 36)}`;
    case "anthropic":
      return `${"sk-" + "ant-"}${rng.chars(BASE64URL, 40)}`;
    case "openai":
      return `${"sk-" + "proj-"}${rng.chars(BASE64URL, 40)}`;
  }
}

const base64url = (text: string) => Buffer.from(text).toString("base64url");

export function jwt(rng: Rng): string {
  const header = base64url('{"alg":"HS256","typ":"JWT"}');
  const payload = base64url(
    `{"sub":"fake-user-${rng.int(900) + 100}","iat":17000${rng.int(90000) + 10000}}`,
  );
  return `${header}.${payload}.${rng.chars(BASE64URL, 20)}`;
}

export function highEntropy(rng: Rng, kind: "base64" | "hex"): string {
  if (kind === "hex") return rng.chars("0123456789abcdef", 40);
  // Guarantees the letter and digit the rule asks for, whatever the draw.
  return `${rng.chars(BASE64, 38)}a1`;
}

const PASSWORDS = [
  "Tr0ub4dor&3",
  "hunter2",
  "correct-horse-9",
  "Sup3rS3cret!",
  "qwerty123456",
  "P@ssw0rd2024",
  "letmein-42",
  "Vermelho#77",
];
export const password = (rng: Rng) => rng.pick(PASSWORDS);

export function connectionString(rng: Rng): string {
  const scheme = rng.pick(["postgres", "mysql", "mongodb", "redis"]);
  const user = rng.pick(["app", "shop", "admin", "reports"]);
  const secret = rng.chars(ALNUM, 12);
  return `${scheme}://${user}:${secret}@db${rng.int(9)}.example.com:5432/main`;
}

export function privateKey(rng: Rng, lines = 5): string {
  const body = Array.from({ length: lines }, () => rng.chars(BASE64, 48));
  return [
    "-----BEGIN RSA PRIVATE KEY-----",
    ...body,
    "-----END RSA PRIVATE KEY-----",
  ].join("\n");
}

const luhnDigit = (digits: string): number => {
  let sum = 0;
  let double = true;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i]);
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return (10 - (sum % 10)) % 10;
};

// Card numbers: well-known processor test prefixes completed to a valid Luhn number.
export function card(rng: Rng): string {
  const [prefix, length, groups] = rng.pick([
    ["411111", 16, [4, 4, 4, 4]],
    ["555555", 16, [4, 4, 4, 4]],
    ["378282", 15, [4, 6, 5]],
    ["601111", 16, [4, 4, 4, 4]],
  ] as const);
  const body = prefix + rng.chars(DIGITS, length - prefix.length - 1);
  const digits = body + luhnDigit(body);
  let at = 0;
  return groups
    .map((size) => {
      const part = digits.slice(at, at + size);
      at += size;
      return part;
    })
    .join(" ");
}

function checkDigit(values: number[], weights: number[]): number {
  const sum = values.reduce((total, v, i) => total + v * (weights[i] ?? 0), 0);
  return sum % 11 < 2 ? 0 : 11 - (sum % 11);
}

export function cpf(rng: Rng): string {
  const d = Array.from({ length: 9 }, () => rng.int(10));
  if (d.every((x) => x === d[0])) d[8] = (d[8] ?? 0) + 1;
  d.push(checkDigit(d, [10, 9, 8, 7, 6, 5, 4, 3, 2]));
  d.push(checkDigit(d, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]));
  const s = d.join("");
  return `${s.slice(0, 3)}.${s.slice(3, 6)}.${s.slice(6, 9)}-${s.slice(9)}`;
}

export function cnpj(rng: Rng): string {
  const d = [...Array.from({ length: 8 }, () => rng.int(10)), 0, 0, 0, 1];
  d.push(checkDigit(d, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]));
  d.push(checkDigit(d, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]));
  const s = d.join("");
  return `${s.slice(0, 2)}.${s.slice(2, 5)}.${s.slice(5, 8)}/${s.slice(8, 12)}-${s.slice(12)}`;
}

// Country code, then the BBAN made of letters and digits in the registry layout.
const IBAN_LAYOUTS = {
  GB: "AAAADDDDDDDDDDDDDD",
  DE: "DDDDDDDDDDDDDDDDDD",
  PT: "DDDDDDDDDDDDDDDDDDDDD",
  FR: "DDDDDDDDDDDDDDDDDDDDDDD",
  ES: "DDDDDDDDDDDDDDDDDDDD",
  BR: "DDDDDDDDDDDDDDDDDDDDDDDDD",
} as const;

export function iban(rng: Rng): string {
  const country = rng.pick(
    Object.keys(IBAN_LAYOUTS) as (keyof typeof IBAN_LAYOUTS)[],
  );
  const bban = [...IBAN_LAYOUTS[country]]
    .map((kind) => (kind === "A" ? rng.chars(UPPER, 1) : rng.chars(DIGITS, 1)))
    .join("");
  const numeric = `${bban}${country}00`
    .split("")
    .map((c) => Number.parseInt(c, 36))
    .join("");
  let remainder = 0;
  for (const digit of numeric)
    remainder = (remainder * 10 + Number(digit)) % 97;
  const check = String(98 - remainder).padStart(2, "0");
  return `${country}${check}${bban}`.replace(/(.{4})(?=.)/g, "$1 ");
}

const GIVEN = [
  "ana",
  "joao",
  "maria",
  "pedro",
  "jane",
  "john",
  "lucia",
  "tomas",
];
const FAMILY = ["exemplo", "teste", "ficticia", "demo", "roe", "doe", "sample"];

export function email(rng: Rng): string {
  const domain = rng.pick(["example.com", "example.org", "example.net"]);
  return `${rng.pick(GIVEN)}.${rng.pick(FAMILY)}${rng.int(90) + 10}@${domain}`;
}

export function phone(rng: Rng): string {
  const two = () => String(rng.int(90) + 10);
  return rng.pick([
    () => `+55 (11) 91234-56${two()}`,
    () => `(11) 98765-43${two()}`,
    () => `+1 202 555 01${two()}`,
    () => `(415) 555-01${two()}`,
    () => `+44 20 7946 09${two()}`,
  ])();
}

export function ip(rng: Rng): string {
  return rng.pick([
    () => `203.0.113.${rng.int(250) + 1}`,
    () => `198.51.100.${rng.int(250) + 1}`,
    () => `192.0.2.${rng.int(250) + 1}`,
    () => `10.${rng.int(250)}.${rng.int(250)}.${rng.int(250) + 1}`,
    () =>
      `2001:db8:${rng.chars("0123456789abcdef", 4)}::${rng.chars("0123456789abcdef", 3)}`,
  ])();
}
