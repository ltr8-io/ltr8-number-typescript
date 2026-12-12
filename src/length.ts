/**
 * The most characters of a text a grammar reads where it is told no other: the library's own
 * limit, and no standard's. A signed integer of 64 bits is at most 20 characters, the shortest text
 * of a binary64 about 25 and an unsigned integer of 256 bits 78, separators aside.
 */
export const DEFAULT_MAX_TEXT_LENGTH = 128;

/**
 * Whether `text` has more than `limit` code points, a lone surrogate counting as one. No more of
 * the text is looked at than twice the limit, so a text past it costs what the limit does and not
 * what the text does.
 */
export function isLongerThan(text: string, limit: number): boolean {
  // A code point is one UTF-16 unit or two, so the units alone decide outside that range.
  if (text.length <= limit) {
    return false;
  }
  if (text.length > 2 * limit) {
    return true;
  }
  let characters = 0;
  for (let i = 0; i < text.length; i++) {
    characters += 1;
    if ((text.codePointAt(i) ?? 0) > 0xffff) {
      i += 1;
    }
  }
  return characters > limit;
}
