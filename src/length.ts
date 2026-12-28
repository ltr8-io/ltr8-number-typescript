import {
  codePointLength,
  isLongerThanCodePoints,
  isShorterThanCodePoints,
} from '@ltr8/unicode-units';

/**
 * The lengths a grammar admits a text of, as they are settled: each is a count of the text's code
 * points, a lone surrogate counting one, which of every text that is a number is its characters.
 * `minLength` is 0 where none was given.
 */
export interface Lengths {
  readonly minLength: number;
  readonly maxLength: number;
}

/**
 * The longest text a grammar reads where it is told no other: the library's own bound, and no
 * standard's. A signed integer of 64 bits is at most 20 characters, the shortest text of a binary64
 * about 25 and an unsigned integer of 256 bits 78, separators aside.
 */
export const DEFAULT_MAX_LENGTH = 128;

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
 * The lengths of options already copied: `minLength`, 0 to 1,024, 0 where unset; `maxLength`, 1 to
 * 1,024, 128 where unset; and the least no more than the greatest, given or by default.
 *
 * @throws TypeError if one is given that is not a number
 * @throws RangeError if one is out of its range, or `minLength` is above `maxLength`
 */
export function settledLengths(options: {
  readonly minLength?: unknown;
  readonly maxLength?: unknown;
}): Lengths {
  const minLength = settledLength('minLength', options.minLength, 0, LONGEST) ?? 0;
  const maxLength = settledLength('maxLength', options.maxLength, 1, LONGEST) ?? DEFAULT_MAX_LENGTH;
  if (minLength > maxLength) {
    throw new RangeError(
      `minLength, ${String(minLength)}, is above maxLength, ${String(maxLength)}, and no text is of both`,
    );
  }
  return { minLength, maxLength };
}

/** The option on a text's length. */
export type LengthConstraint = 'MIN_LENGTH' | 'MAX_LENGTH';

/**
 * A length a text breaks: the option, its bound, and the count of the text's length in code points,
 * made where it is called, so that a read that refuses quietly counts no more of the text than the
 * bound; or, of an integer whose value's digits broke `maxLength` where its text did not, no count.
 */
export interface LengthFault {
  readonly fault: 'LENGTH';
  readonly constraint: LengthConstraint;
  readonly bound: number;
  readonly count: (() => number) | undefined;
}

/**
 * The first length `text` breaks, `minLength` before `maxLength`, or `undefined`. Each is judged
 * without counting more of the text than the bound, and the count is made only where the refusal
 * that holds it is made.
 */
export function brokenLength(
  text: string,
  { minLength, maxLength }: Lengths,
): LengthFault | undefined {
  if (minLength > 0 && isShorterThanCodePoints(text, minLength)) {
    return {
      fault: 'LENGTH',
      constraint: 'MIN_LENGTH',
      bound: minLength,
      count: () => codePointLength(text),
    };
  }
  return isLongerThanCodePoints(text, maxLength)
    ? {
        fault: 'LENGTH',
        constraint: 'MAX_LENGTH',
        bound: maxLength,
        count: () => codePointLength(text),
      }
    : undefined;
}
