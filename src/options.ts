import { settledLengths, type Lengths } from './length.js';
import type { Switches } from './scanner.js';

/**
 * The options of a number's grammar, which every format takes and the grammar itself: seven
 * switches, three bounds on digits and two lengths.
 *
 * Each switch is off unless given as `true`, and off is RFC 8259's reading. The five `allow_`
 * switches each add texts to what the grammar reads, `allowLeadingZeros` too, and
 * `refuseExponent` takes some away:
 *
 * - `allowPlusSign`: a number may open with `+`. An exponent's sign, and the sign between a
 *   complex number's two parts, may be `+` whatever this is.
 * - `allowLeadingPoint`: a decimal fraction may open with its point, `.5`, as a float and as
 *   either magnitude of a complex number.
 * - `allowSeparators`: one `_` may stand between two digits of any run of digits.
 * - `allowRadixPrefixes`: an integer may be written `0x`, `0o` or `0b` with its digits in that
 *   radix.
 * - `allowSpecialValues`: `.nan`, `.inf` and `.infinity` are numbers, an infinity with a sign
 *   or without one. Without it, a text that is one whole is refused `NAN` or `INFINITY`.
 * - `allowLeadingZeros`: an integer part, a rational's numerator and denominator, and each
 *   magnitude of a complex number may open with zeros, read in decimal: `042` is 42. A
 *   denominator of zeros alone is still refused.
 * - `refuseExponent`: no decimal exponent, of `e` or `E`, is read: `1e5` is refused at its `e`. A
 *   hexadecimal float's `p` is not reached.
 *
 * The bounds on digits, of ltr8-io/ltr8-number#72, each unset unless given and each an integer of
 * 1 to 1,024, count the digits of one run of a `number` as written, its leading and trailing zeros
 * among them, and no separator, sign, prefix or exponent's digit. A text past one is refused
 * `CHARACTER` at the digit past it, or at a separator after the last digit it admits, or at the
 * point or the exponent's letter after more integer digits than a decimal may have. They hold
 * `number`, so every typed read of a number and the scan, and no rational, complex number,
 * hexadecimal float, based integer or special value:
 *
 * - `maxIntegerDigits`: the digits of an integer, and of a decimal's integer part where
 *   `maxDecimalIntegerDigits` is not set.
 * - `maxDecimalIntegerDigits`: the digits of a decimal's integer part, a number with a point or an
 *   exponent. At most `maxIntegerDigits`, where that is set.
 * - `maxFractionDigits`: the digits after a decimal's point.
 *
 * The lengths are of the text, in code points: its sign, point, separators, prefix and letters
 * among it, each one. A lone surrogate counts one. Every read but a scan holds them.
 *
 * - `minLength`: the least length admitted, an integer of 0 to 1,024; 0 where it is not given.
 * - `maxLength`: the greatest, an integer of 1 to 1,024, and 128 where it is not given, so that a
 *   `minLength` above 128 needs one. That default is the library's own and no standard's.
 */
export interface NumberGrammarOptions {
  readonly allowPlusSign?: boolean;
  readonly allowLeadingPoint?: boolean;
  readonly allowSeparators?: boolean;
  readonly allowRadixPrefixes?: boolean;
  readonly allowSpecialValues?: boolean;
  readonly allowLeadingZeros?: boolean;
  readonly refuseExponent?: boolean;
  readonly maxIntegerDigits?: number;
  readonly maxDecimalIntegerDigits?: number;
  readonly maxFractionDigits?: number;
  readonly minLength?: number;
  readonly maxLength?: number;
}

/**
 * The grammar's options as they hold: each switch `true` or `false`, each bound on digits where
 * it is set and absent where not, `minLength` 0 where it was not given and `maxLength` 128.
 */
export interface ResolvedNumberGrammarOptions {
  readonly allowPlusSign: boolean;
  readonly allowLeadingPoint: boolean;
  readonly allowSeparators: boolean;
  readonly allowRadixPrefixes: boolean;
  readonly allowSpecialValues: boolean;
  readonly allowLeadingZeros: boolean;
  readonly refuseExponent: boolean;
  readonly maxIntegerDigits?: number;
  readonly maxDecimalIntegerDigits?: number;
  readonly maxFractionDigits?: number;
  readonly minLength: number;
  readonly maxLength: number;
}

/** The switches, the bounds and the lengths a grammar reads by. */
export type Settings = Switches & Lengths;

export const SWITCHES = Object.freeze([
  'allowPlusSign',
  'allowLeadingPoint',
  'allowSeparators',
  'allowRadixPrefixes',
  'allowSpecialValues',
  'allowLeadingZeros',
  'refuseExponent',
] as const);

const DIGIT_BOUNDS = Object.freeze([
  'maxIntegerDigits',
  'maxDecimalIntegerDigits',
  'maxFractionDigits',
] as const);

/** The names of the grammar's options, in the order each is read. */
export const GRAMMAR_OPTIONS = Object.freeze([
  ...SWITCHES,
  ...DIGIT_BOUNDS,
  'minLength',
  'maxLength',
] as const);

const MOST_DIGITS = 1024;

/**
 * Each of `names` read once from `options`, into a plain object the caller judges and keeps: a
 * getter is called once, and the object given is not read again. An own enumerable property of
 * another name is an option `of` does not take, and makes none, unless it is `undefined`, as an
 * option not given is: a size given to `rationalFormat`, a `width` to `integerFormat`, a name no
 * format has. Its value is read once. A property of another name that is inherited, not
 * enumerable or keyed by a symbol is not looked for, as `Object.keys` does not list it.
 *
 * @throws TypeError if `options` is not an object, or it gives an option not among `names`
 */
export function copied(
  options: unknown,
  names: readonly string[],
  of: 'format' | 'grammar' | 'writer' = 'format',
): Readonly<Record<string, unknown>> {
  if (typeof options !== 'object' || options === null) {
    throw new TypeError('options must be an object');
  }
  const given = options as Readonly<Record<string, unknown>>;
  const copy: Record<string, unknown> = {};
  for (const name of names) {
    copy[name] = given[name];
  }
  for (const name of Object.keys(given)) {
    if (!names.includes(name) && given[name] !== undefined) {
      throw new TypeError(`${name} is no option of this ${of}`);
    }
  }
  return copy;
}

/**
 * An option that is on or off, off where it is not given.
 *
 * @throws TypeError if it is given and is not a boolean
 */
export function switched(option: string, value: unknown): boolean {
  if (value !== undefined && typeof value !== 'boolean') {
    throw new TypeError(`${option} must be a boolean`);
  }
  return value === true;
}

/** A bound on digits given, or `undefined`: an integer of 1 to 1,024. */
function digitBound(option: string, value: unknown): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'number') {
    throw new TypeError(`${option} must be a number`);
  }
  if (!(Number.isInteger(value) && value >= 1 && value <= MOST_DIGITS)) {
    throw new RangeError(`${option} must be an integer of 1 to ${String(MOST_DIGITS)}`);
  }
  return value + 0;
}

/**
 * The grammar of options already copied: the settings it reads by, and the options as they hold.
 *
 * @throws TypeError if a switch is given and is not a boolean, or a bound or a length is given
 *   and is not a number
 * @throws RangeError if a bound on digits or a length is out of its range, `maxDecimalIntegerDigits`
 *   is above `maxIntegerDigits`, or `minLength` is above `maxLength`, given or by default
 */
export function settledGrammar(copy: Readonly<Record<string, unknown>>): {
  readonly settings: Settings;
  readonly stated: ResolvedNumberGrammarOptions;
} {
  const switches: Record<(typeof SWITCHES)[number], boolean> = {
    allowPlusSign: false,
    allowLeadingPoint: false,
    allowSeparators: false,
    allowRadixPrefixes: false,
    allowSpecialValues: false,
    allowLeadingZeros: false,
    refuseExponent: false,
  };
  for (const name of SWITCHES) {
    switches[name] = switched(name, copy[name]);
  }
  const maxIntegerDigits = digitBound('maxIntegerDigits', copy.maxIntegerDigits);
  const maxDecimalIntegerDigits = digitBound(
    'maxDecimalIntegerDigits',
    copy.maxDecimalIntegerDigits,
  );
  const maxFractionDigits = digitBound('maxFractionDigits', copy.maxFractionDigits);
  if (
    maxIntegerDigits !== undefined &&
    maxDecimalIntegerDigits !== undefined &&
    maxDecimalIntegerDigits > maxIntegerDigits
  ) {
    throw new RangeError(
      `maxDecimalIntegerDigits, ${String(maxDecimalIntegerDigits)}, is above maxIntegerDigits, ${String(maxIntegerDigits)}`,
    );
  }
  const lengths = settledLengths(copy);
  const unset = Number.POSITIVE_INFINITY;
  const integerDigits = maxIntegerDigits ?? unset;
  const settings: Settings = Object.freeze({
    ...switches,
    integerDigits,
    decimalIntegerDigits: maxDecimalIntegerDigits ?? integerDigits,
    fractionDigits: maxFractionDigits ?? unset,
    ...lengths,
  });
  const stated: ResolvedNumberGrammarOptions = {
    ...switches,
    ...(maxIntegerDigits === undefined ? {} : { maxIntegerDigits }),
    ...(maxDecimalIntegerDigits === undefined ? {} : { maxDecimalIntegerDigits }),
    ...(maxFractionDigits === undefined ? {} : { maxFractionDigits }),
    ...lengths,
  };
  return { settings, stated };
}
