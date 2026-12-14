/**
 * The lengths a grammar admits a text of, as they are settled: each is what
 * `String.prototype.length` answers, which of every text that is a number is its characters.
 */
export interface Lengths {
  readonly length?: number;
  readonly minLength?: number;
  /**
   * Not set where a `length` is given and no `maxLength`: a text is then judged by the `length`.
   */
  readonly maxLength?: number;
}

/**
 * The longest text a grammar reads where it is told no other: the library's own limit, and no
 * standard's. A signed integer of 64 bits is at most 20 characters, the shortest text of a binary64
 * about 25 and an unsigned integer of 256 bits 78, separators aside.
 */
const DEFAULT_MAX_LENGTH = 128;

/** A length given, or `undefined`: an integer of `least` or more. */
function settledLength(option: string, value: unknown, least: number): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'number') {
    throw new TypeError(`${option} must be a number`);
  }
  if (!(Number.isInteger(value) && value >= least)) {
    const none = option === 'maxLength' ? ', or Infinity' : '';
    throw new RangeError(`${option} must be an integer of ${String(least)} or more${none}`);
  }
  // Adding 0 makes a length written -0 the zero every other is.
  return value + 0;
}

/**
 * The lengths of options, `maxLength` at its default of 128 where neither it nor a `length` is
 * given.
 *
 * @throws TypeError if a length is given and is not a number
 * @throws RangeError if a length is out of its range, or they admit no text between them
 */
export function settledLengths(options: {
  readonly length?: unknown;
  readonly minLength?: unknown;
  readonly maxLength?: unknown;
}): Lengths {
  const length = settledLength('length', options.length, 1);
  const minLength = settledLength('minLength', options.minLength, 0);
  const maxLength =
    options.maxLength === Number.POSITIVE_INFINITY
      ? Number.POSITIVE_INFINITY
      : (settledLength('maxLength', options.maxLength, 1) ??
        (length === undefined ? DEFAULT_MAX_LENGTH : undefined));
  const conflict = (option: string, side: string, other: string): never => {
    throw new RangeError(`${option} is ${side} ${other}, and no text is of both`);
  };
  if (minLength !== undefined && maxLength !== undefined && minLength > maxLength) {
    conflict('minLength', 'above', 'maxLength');
  }
  if (length !== undefined && minLength !== undefined && length < minLength) {
    conflict('length', 'below', 'minLength');
  }
  if (length !== undefined && maxLength !== undefined && length > maxLength) {
    conflict('length', 'above', 'maxLength');
  }
  return {
    ...(length === undefined ? {} : { length }),
    ...(minLength === undefined ? {} : { minLength }),
    ...(maxLength === undefined ? {} : { maxLength }),
  };
}

/**
 * The most digits an integer read from a decimal may have: `maxLength`, or where a `length` is
 * given in its place, that or the default, whichever is the greater.
 */
export function mostDigits({ length, maxLength }: Lengths): number {
  return maxLength ?? Math.max(DEFAULT_MAX_LENGTH, length ?? 0);
}

/** The option on a text's length that refuses one, in the order they are judged. */
export type LengthConstraint = 'MIN_LENGTH' | 'MAX_LENGTH' | 'LENGTH';

/** The first length `text` is not of, or `undefined`. No character of it is looked at. */
export function brokenLength(
  text: string,
  { length, minLength, maxLength }: Lengths,
): LengthConstraint | undefined {
  if (minLength !== undefined && text.length < minLength) {
    return 'MIN_LENGTH';
  }
  if (maxLength !== undefined && text.length > maxLength) {
    return 'MAX_LENGTH';
  }
  return length !== undefined && text.length !== length ? 'LENGTH' : undefined;
}

const OPTION = { MIN_LENGTH: 'minLength', MAX_LENGTH: 'maxLength', LENGTH: 'length' } as const;

/** Whether a constraint is on a length, and not on a value. */
export function isLengthConstraint(constraint: string): constraint is LengthConstraint {
  return constraint in OPTION;
}

/** The limit a constraint is of, or `undefined` where it is on a value. */
export function limitOf(constraint: string, lengths: Lengths): number | undefined {
  if (constraint === 'MAX_LENGTH') {
    return mostDigits(lengths);
  }
  return isLengthConstraint(constraint) ? lengths[OPTION[constraint]] : undefined;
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
  const stated = `${OPTION[constraint]}${limit === undefined ? '' : `, ${String(limit)}`}`;
  const length = `has a length of ${String(text.length)}`;
  switch (constraint) {
    case 'MIN_LENGTH':
      return `${length}, less than ${stated}`;
    case 'MAX_LENGTH':
      return limit !== undefined && text.length <= limit
        ? `is an integer of more digits than ${stated}`
        : `${length}, more than ${stated}`;
    case 'LENGTH':
      return `${length}, not of ${stated}`;
  }
}
