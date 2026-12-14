/**
 * The lengths a grammar admits a text of, as they are settled: each is a count of the text's UTF-8
 * bytes, which of every text that is a number is its characters.
 */
export interface Lengths {
  readonly minLength?: number;
  readonly maxLength: number;
}

/**
 * The longest text a grammar reads where it is told no other: the library's own limit, and no
 * standard's. A signed integer of 64 bits is at most 20 characters, the shortest text of a binary64
 * about 25 and an unsigned integer of 256 bits 78, separators aside.
 */
const DEFAULT_MAX_LENGTH = 128;

/** The longest text a grammar may be given to read. A longer one is a parser of its own's work. */
export const LONGEST = 1024;

/** A length given, or `undefined`: an integer of `least` to `most`. */
function settledLength(
  option: string,
  value: unknown,
  least: number,
  most: number,
): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'number') {
    throw new TypeError(`${option} must be a number`);
  }
  if (!(Number.isInteger(value) && value >= least && value <= most)) {
    throw new RangeError(`${option} must be an integer of ${String(least)} to ${String(most)}`);
  }
  // Adding 0 makes a length written -0 the zero every other is.
  return value + 0;
}

/**
 * The lengths of options, `maxLength` at its default of 128 where it is not given.
 *
 * @throws TypeError if a length is given and is not a number
 * @throws RangeError if a length is out of its range, or they admit no text between them
 */
export function settledLengths(options: {
  readonly minLength?: unknown;
  readonly maxLength?: unknown;
}): Lengths {
  const minLength = settledLength('minLength', options.minLength, 0, LONGEST);
  const maxLength = settledLength('maxLength', options.maxLength, 1, LONGEST) ?? DEFAULT_MAX_LENGTH;
  if (minLength === undefined) {
    return { maxLength };
  }
  if (minLength > maxLength) {
    throw new RangeError(
      `minLength, ${String(minLength)}, is above maxLength, ${String(maxLength)}, and no text is of both`,
    );
  }
  return { minLength, maxLength };
}

/** The option on a text's length that refuses one, in the order they are judged. */
export type LengthConstraint = 'MIN_LENGTH' | 'MAX_LENGTH';

/**
 * The UTF-8 bytes of the text, counted no further than past `most`. A lone surrogate, which has
 * no UTF-8, counts three.
 */
function bytesOf(text: string, most: number): number {
  let bytes = 0;
  for (let i = 0; i < text.length && bytes <= most; i++) {
    const point = text.codePointAt(i) ?? 0;
    if (point > 0xffff) {
      bytes += 4;
      i++;
    } else {
      bytes += point < 0x80 ? 1 : point < 0x800 ? 2 : 3;
    }
  }
  return bytes;
}

/**
 * Whether `text` is of more than `most` UTF-8 bytes. A text of `n` units is of `n` to `3n`, so only
 * one between is counted.
 */
function isLonger(text: string, most: number): boolean {
  return text.length > most || (text.length * 3 > most && bytesOf(text, most) > most);
}

/** The first length `text` is not of, or `undefined`. */
export function brokenLength(
  text: string,
  { minLength, maxLength }: Lengths,
): LengthConstraint | undefined {
  if (minLength !== undefined && !isLonger(text, minLength - 1)) {
    return 'MIN_LENGTH';
  }
  return isLonger(text, maxLength) ? 'MAX_LENGTH' : undefined;
}

/** The limit a constraint is of, or `undefined` where it is on a value. */
export function limitOf(constraint: string, lengths: Lengths): number | undefined {
  switch (constraint) {
    case 'MIN_LENGTH':
      return lengths.minLength;
    case 'MAX_LENGTH':
      return lengths.maxLength;
    default:
      return undefined;
  }
}

/**
 * What a text refused for a length is, in words, after the text itself. `limit` is the option's
 * value. A text within `maxLength` that is refused for it names an integer of more digits.
 */
export function brokenLengthText(
  text: string,
  constraint: LengthConstraint,
  limit: number | undefined,
): string {
  const [side, option] =
    constraint === 'MIN_LENGTH' ? ['shorter', 'minLength'] : ['longer', 'maxLength'];
  if (limit === undefined) {
    return `is ${side} than ${option}`;
  }
  return constraint === 'MAX_LENGTH' && !isLonger(text, limit)
    ? `is an integer of more digits than ${option}, ${String(limit)}`
    : `is ${side} than ${option}, ${String(limit)} UTF-8 bytes`;
}
