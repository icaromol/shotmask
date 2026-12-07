import type { SecretCategory } from "./secrets";

export const PERSONAL_CATEGORIES = [
  "email",
  "phone",
  "cpf-cnpj",
  "iban",
  "ip",
] as const;

export type PersonalCategory = (typeof PERSONAL_CATEGORIES)[number];

export type Category = SecretCategory | PersonalCategory;

// What the user switches on and off: every secret category together, and each personal one.
export const TOGGLES = ["secrets", ...PERSONAL_CATEGORIES] as const;

export type Toggle = (typeof TOGGLES)[number];

export function toggleOf(category: Category): Toggle {
  return (PERSONAL_CATEGORIES as readonly string[]).includes(category)
    ? (category as PersonalCategory)
    : "secrets";
}
