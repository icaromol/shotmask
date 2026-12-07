import { PERSONAL_CATEGORIES, type PersonalCategory } from "./categories";
import { overlaps } from "./match";

export interface PersonalMatch {
  offset: number;
  length: number;
  category: PersonalCategory;
  ruleId: string;
}

interface Rule {
  id: string;
  category: PersonalCategory;
  pattern: RegExp;
  // Returns the part of the match to keep (a leading part, so a trailing word can be dropped), or null.
  refine?: (value: string) => string | null;
}

const only =
  (valid: (value: string) => boolean) =>
  (value: string): string | null =>
    valid(value) ? value : null;

const digitsOf = (value: string) => value.replace(/\D/g, "");

// Receita Federal: modulo 11 of the weighted digits; a remainder under 2 gives 0.
function checkDigit(values: number[], weights: number[]): number {
  const sum = values.reduce((total, v, i) => total + v * (weights[i] ?? 0), 0);
  return sum % 11 < 2 ? 0 : 11 - (sum % 11);
}

function isCpf(value: string): boolean {
  const d = digitsOf(value).split("").map(Number);
  if (d.length !== 11 || d.every((x) => x === d[0])) return false;
  const first = checkDigit(d.slice(0, 9), [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  const second = checkDigit(d.slice(0, 10), [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  return first === d[9] && second === d[10];
}

// The alphanumeric CNPJ (from 2026) counts each character as its ASCII code minus 48.
function isCnpj(value: string): boolean {
  const chars = value.replace(/[./-]/g, "");
  if (chars.length !== 14 || /^(\d)\1+$/.test(chars)) return false;
  const v = chars.split("").map((c) => c.charCodeAt(0) - 48);
  const first = checkDigit(
    v.slice(0, 12),
    [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
  );
  const second = checkDigit(
    v.slice(0, 13),
    [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
  );
  return first === v[12] && second === v[13];
}

// SWIFT IBAN registry: country code followed by the total length.
const IBAN_LENGTHS = new Map(
  (
    "AD24 AE23 AL28 AT20 AZ28 BA20 BE16 BG22 BH22 BR29 BY28 CH21 CR22 CY28 CZ24 DE22 DK18 DO28 " +
    "EE20 EG29 ES24 FI18 FO18 FR27 GB22 GE22 GI23 GL18 GR27 GT28 HR21 HU28 IE22 IL23 IQ23 IS26 " +
    "IT27 JO30 KW30 KZ20 LB28 LC32 LI21 LT20 LU20 LV21 LY25 MC27 MD24 ME22 MK19 MR27 MT31 MU30 " +
    "NL18 NO15 PK24 PL28 PS29 PT25 QA29 RO24 RS22 SA24 SC31 SE24 SI19 SK24 SM27 ST25 SV28 TL23 " +
    "TN24 TR26 UA29 VA22 VG24 XK20"
  )
    .split(" ")
    .map((entry) => [entry.slice(0, 2), Number(entry.slice(2))]),
);

// ISO 13616: move the first four characters to the end, read letters as 10 to 35, mod 97 is 1.
function isIban(value: string): boolean {
  const iban = value.replace(/ /g, "");
  if (iban.length !== IBAN_LENGTHS.get(iban.slice(0, 2))) return false;
  let remainder = 0;
  for (const char of iban.slice(4) + iban.slice(0, 4)) {
    const v = Number.parseInt(char, 36);
    remainder = (remainder * (v > 9 ? 100 : 10) + v) % 97;
  }
  return remainder === 1;
}

function trimToIban(value: string): string | null {
  const groups = value.split(" ");
  for (let n = groups.length; n > 0; n--) {
    const candidate = groups.slice(0, n).join(" ");
    if (isIban(candidate)) return candidate;
  }
  return null;
}

// E.164: at most 15 digits, country code included. Trailing groups (a date, a port) are cut off.
function trimToPhone(value: string): string | null {
  let phone = value;
  while (digitsOf(phone).length > 15) {
    const cut = phone.search(/[ .-]\(?\d+\)?$/);
    if (cut < 0) return null;
    phone = phone.slice(0, cut);
  }
  return digitsOf(phone).length >= 8 ? phone : null;
}

// WHATWG URL parser accepts exactly the IPv6 literals that RFC 4291 / 5952 allow.
function isIpv6(value: string): boolean {
  if (!/[0-9a-f]/i.test(value) || value.split(":").length < 3) return false;
  return URL.canParse(`http://[${value}]`);
}

const trimToIpv6 = (value: string): string | null =>
  [value, value.replace(/[.:]$/, "")].find(isIpv6) ?? null;

const OCTET = "(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)";

// Order matters: when two matches overlap, the earlier rule wins.
const rules: readonly Rule[] = [
  {
    // HTML living standard "valid email address", reduced to ASCII with a dotted domain
    id: "email",
    category: "email",
    pattern:
      /(?<![\w.%+-])[\w.%+-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}(?![A-Za-z0-9-])/g,
  },
  {
    // Hex, colons and dots between non-word characters; the URL parser decides if it is an address
    id: "ipv6",
    category: "ip",
    pattern: /(?<![\w:.])[0-9A-Fa-f:.]*:[0-9A-Fa-f:.]*(?![\w:])/g,
    refine: trimToIpv6,
  },
  {
    // Any dotted quad of octets 0-255 without leading zeros; a version such as 1.2.3.4 matches too
    id: "ipv4",
    category: "ip",
    pattern: new RegExp(
      `(?<![\\d.])(?:${OCTET}\\.){3}${OCTET}(?!\\.?\\d)`,
      "g",
    ),
  },
  {
    id: "iban",
    category: "iban",
    pattern:
      /(?<![A-Za-z0-9])[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,4})?(?![A-Za-z0-9])/g,
    refine: trimToIban,
  },
  {
    // 12 digits (letters too since 2026) plus 2 check digits, 00.000.000/0000-00; bare form is upper case
    id: "cnpj",
    category: "cpf-cnpj",
    pattern:
      /(?<![\w.])(?:[0-9A-Z]{2}\.[0-9A-Z]{3}\.[0-9A-Z]{3}\/[0-9A-Z]{4}-\d{2}|[0-9A-Z]{12}\d{2})(?!\w|[.-]\d)/g,
    refine: only(isCnpj),
  },
  {
    // 9 digits plus 2 check digits, 000.000.000-00
    id: "cpf",
    category: "cpf-cnpj",
    pattern: /(?<![\w.])(?:\d{3}\.\d{3}\.\d{3}-\d{2}|\d{11})(?!\w|[.-]\d)/g,
    refine: only(isCpf),
  },
  {
    // E.164: + country code, then groups, e.g. +55 (11) 91234-5678, +1 202 555 0143
    id: "phone-international",
    category: "phone",
    pattern: /(?<![\w+])\+\d{1,3}(?:[ .-]?(?:\(\d{1,4}\)|\d{2,5}))+(?!\d)/g,
    refine: trimToPhone,
  },
  {
    // Anatel: area code 11-99, mobile numbers start with 9: (11) 91234-5678
    id: "phone-br-parentheses",
    category: "phone",
    pattern: /(?<![\d(])\([1-9][1-9]\)\s?9?\d{4}-?\d{4}(?!\d)/g,
  },
  {
    id: "phone-br-spaced",
    category: "phone",
    pattern: /(?<![\d.+-])[1-9][1-9][ .]9?\d{4}-\d{4}(?!\d)/g,
  },
  {
    // NANP: area code starts with 2-9: (202) 555-0143, 202-555-0143, 202.555.0143
    id: "phone-nanp-parentheses",
    category: "phone",
    pattern: /(?<![\d(+-])\([2-9]\d{2}\)[ -]?\d{3}[ -]\d{4}(?!\d)/g,
  },
  {
    id: "phone-nanp",
    category: "phone",
    pattern: /(?<![\d.+-])[2-9]\d{2}[-.]\d{3}[-.]\d{4}(?!\d)/g,
  },
];

export function detectPersonal(
  text: string,
  categories: readonly PersonalCategory[] = PERSONAL_CATEGORIES,
): PersonalMatch[] {
  const found: PersonalMatch[] = [];
  for (const rule of rules) {
    if (!categories.includes(rule.category)) continue;
    for (const m of text.matchAll(rule.pattern)) {
      const value = rule.refine ? rule.refine(m[0]) : m[0];
      if (value === null) continue;
      const match: PersonalMatch = {
        offset: m.index,
        length: value.length,
        category: rule.category,
        ruleId: rule.id,
      };
      if (!found.some((f) => overlaps(f, match))) found.push(match);
    }
  }
  return found.sort((a, b) => a.offset - b.offset);
}
