import { isLongerThanCodePoints, isShorterThanCodePoints } from '@ltr8/unicode-units';

/**
 * The lengths a grammar admits a text of, as they are settled: each is a count of the text's code
 * points, a lone surrogate counting one, which of every text that is a number is its characters.
 */
export interface Lengths {
  readonly minLength?: number;
  readonly maxLength: number;
}

/**
 * The longest text a grammar reads where it is told no other: the library's own bound, and no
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

/**
 * The option on a text's length that refuses one, in the order they are judged.
 *
 * A minor version may add a constraint;
 * a caller that matches every constraint keeps a default case.
 */
export type LengthConstraint = 'MIN_LENGTH' | 'MAX_LENGTH';

/** A text's refusal for its length: the option broken, and the figure it holds a length to. */
export interface LengthRefusal {
  readonly constraint: LengthConstraint;
  readonly bound: number;
}

/** The first length `text` is not of, with the figure it was held to, or `undefined`. */
export function brokenLength(
  text: string,
  { minLength, maxLength }: Lengths,
): LengthRefusal | undefined {
  if (minLength !== undefined && isShorterThanCodePoints(text, minLength)) {
    return { constraint: 'MIN_LENGTH', bound: minLength };
  }
  return isLongerThanCodePoints(text, maxLength)
    ? { constraint: 'MAX_LENGTH', bound: maxLength }
    : undefined;
}

/**
 * What `MAX_LENGTH` counted: the text's code points, or the digits of the value it writes, written
 * out with no exponent, where the text is within `maxLength` and its value is not.
 */
export type LengthCounted = 'CODE_POINTS' | 'DIGITS';

/** What `text`, refused for `constraint`, was counted in: the digits where it is within `bound`. */
export function countedOf(
  text: string,
  constraint: string,
  bound: number | undefined,
): LengthCounted {
  return constraint === 'MAX_LENGTH' && bound !== undefined && !isLongerThanCodePoints(text, bound)
    ? 'DIGITS'
    : 'CODE_POINTS';
}

/** What a text refused for a length is, in words. `bound` is the option's value. */
export function brokenLengthText(
  constraint: LengthConstraint,
  bound: number | undefined,
  counted: LengthCounted,
): string {
  const [side, option] =
    constraint === 'MIN_LENGTH' ? ['shorter', 'minLength'] : ['longer', 'maxLength'];
  if (bound === undefined) {
    return `the text is ${side} than ${option}`;
  }
  return constraint === 'MAX_LENGTH' && counted === 'DIGITS'
    ? `the text is a number of more digits than ${option}, ${String(bound)}`
    : `the text is ${side} than ${option}, ${String(bound)} code points`;
}
