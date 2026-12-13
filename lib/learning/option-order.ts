/*
 * Options that refer to each other ("All of the above", "(a) and (b)",
 * "None of the above") only make sense in their written order, so such a
 * question must set `shuffle_options: false` and is shown with A–D labels.
 * Safe for server and browser code (the editor checks it as you type).
 */

const REFERS_TO_OTHERS = [
  /\b(?:all|none|neither|both) of the (?:above|options|answers)\b/i,
  /\(\s*[a-d]\s*\)\s*(?:,|and|or|&)\s*\(\s*[a-d]\s*\)/i,
  /\b(?:[Oo]ptions?|[Aa]nswers?)\s+[A-D]\s*(?:,|and|or|&)\s*[A-D]\b/,
  /^\s*(?:[Bb]oth\s+)?[A-D]\s*(?:and|&)\s*[A-D]\s*\.?\s*$/,
];

export function refersToOtherOptions(text: string): boolean {
  return REFERS_TO_OTHERS.some((re) => re.test(text));
}

/** True when any option mentions the others, so the order must stay fixed. */
export function needsFixedOrder(options: { text: string }[]): boolean {
  return options.some((o) => refersToOtherOptions(o.text));
}

export const FIXED_ORDER_MESSAGE =
  "An option refers to the others (“All of the above”, “(a) and (b)”, “None of the above”): keep the option order (shuffle_options: false).";
