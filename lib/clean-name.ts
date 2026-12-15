/**
 * Names people type (display names, team names): turns runs of spaces, tabs
 * and line breaks into one space, then removes control characters and the
 * Unicode direction overrides and isolates (U+202A to U+202E, U+2066 to
 * U+2069), which can make a name show reversed or disguise it in a list.
 * Arabic and other right-to-left text is kept as it is: the browser lays it
 * out without these characters.
 */
export function cleanName(raw: string): string {
  return raw
    .replace(/\s+/g, " ")
    .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/ {2,}/g, " ")
    .trim();
}
