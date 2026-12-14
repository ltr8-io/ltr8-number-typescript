/**
 * Whether a text is longer or shorter than a limit, in the bytes of its UTF-8: a count every
 * language makes alike, where the units of a string are its host's own. A lone surrogate, which has
 * no UTF-8, counts three.
 *
 * Each question starts from the text's UTF-16 units, as if each were a byte, and adds what each is
 * beyond one: at most two bytes. It stops where the units left can no longer change the answer, so
 * a text far from its limit is not read at all. Nothing here answers how long a text is.
 */

/** Whether the UTF-8 of `text` is of more than `maxBytes` bytes. */
export function isLongerThan(text: string, maxBytes: number): boolean {
  let spare = maxBytes - text.length;
  for (let i = 0; spare >= 0 && spare < 2 * (text.length - i); i++) {
    const unit = text.charCodeAt(i);
    if (unit >= 0x800) {
      spare -= 2;
      if (isPair(text, i, unit)) {
        i++;
      }
    } else if (unit >= 0x80) {
      spare--;
    }
  }
  return spare < 0;
}

/** Whether the UTF-8 of `text` is of fewer than `minBytes` bytes. */
export function isShorterThan(text: string, minBytes: number): boolean {
  let missing = minBytes - text.length;
  for (let i = 0; missing > 0 && missing <= 2 * (text.length - i); i++) {
    const unit = text.charCodeAt(i);
    if (unit >= 0x800) {
      missing -= 2;
      if (isPair(text, i, unit)) {
        i++;
      }
    } else if (unit >= 0x80) {
      missing--;
    }
  }
  return missing > 0;
}

/**
 * Whether `unit`, at `index`, is the first half of a surrogate pair: one code point of four bytes,
 * two beyond its two units.
 */
function isPair(text: string, index: number, unit: number): boolean {
  if (unit < 0xd800 || unit > 0xdbff) {
    return false;
  }
  const next = text.charCodeAt(index + 1);
  return next >= 0xdc00 && next <= 0xdfff;
}
