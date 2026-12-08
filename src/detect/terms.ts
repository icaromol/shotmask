import { RE2JS } from "re2js";
import { MAX_TERM_LENGTH, type Term } from "./categories";

export interface TermMatch {
  offset: number;
  length: number;
  category: "custom";
  ruleId: string;
}

export type TermProblem = "empty" | "too-long" | "invalid" | "too-complex";

// Patterns run on RE2, which matches in time proportional to the text and never backtracks,
// so a pattern like (a+)+$ cannot freeze the page. Its cost still grows with the size of the
// compiled program, the text and the number of matches, so each of those is capped.
export const MAX_PROGRAM_SIZE = 1000;
export const MAX_TEXT_LENGTH = 100_000;
export const MAX_MATCHES_PER_TERM = 500;

// A phrase matches across any run of whitespace, since OCR may break or space a line differently.
function source({ mode, value }: Term): string {
  if (mode === "regex") return value;
  return value.split(/\s+/).map(RE2JS.quote).join("\\s+");
}

function compile(term: Term): RE2JS | TermProblem {
  const value = term.value.trim();
  if (value === "") return "empty";
  if (value.length > MAX_TERM_LENGTH) return "too-long";
  try {
    const pattern = RE2JS.compile(
      source({ mode: term.mode, value }),
      RE2JS.CASE_INSENSITIVE,
    );
    return pattern.programSize() > MAX_PROGRAM_SIZE ? "too-complex" : pattern;
  } catch {
    return "invalid";
  }
}

export function checkTerm(term: Term): TermProblem | null {
  const compiled = compile(term);
  return typeof compiled === "string" ? compiled : null;
}

// Every non-overlapping occurrence of each term, by offset. A term that is empty or does not
// compile finds nothing.
export function detectTerms(text: string, terms: readonly Term[]): TermMatch[] {
  const searched = text.slice(0, MAX_TEXT_LENGTH);
  const matches: TermMatch[] = [];
  for (const term of terms) {
    const compiled = compile(term);
    if (typeof compiled === "string") continue;
    const matcher = compiled.matcher(searched);
    for (
      let finds = 0;
      finds < MAX_MATCHES_PER_TERM && matcher.find();
      finds++
    ) {
      const length = matcher.end() - matcher.start();
      if (length === 0) continue;
      matches.push({
        offset: matcher.start(),
        length,
        category: "custom",
        ruleId: `custom-${term.mode}`,
      });
    }
  }
  return matches.sort((a, b) => a.offset - b.offset || b.length - a.length);
}
