import type { Decimal } from './decimal.js';
import { NumberConstraintError } from './errors.js';
import { copied } from './options.js';
import { decimalOf } from './spell.js';

/**
 * The rule a {@link DecimalWriter} rounds a tie by: to the even digit, or away from zero. A minor
 * version may add a rule; a caller that matches every rule keeps a default case.
 */
export type DecimalRounding = 'HALF_EVEN' | 'HALF_AWAY_FROM_ZERO';

/**
 * The options of a {@link DecimalWriter}, of ltr8-io/ltr8-number#72:
 *
 * - `maxFractionDigits`: the most places written, 0 to 1,024; a value of more is rounded to this
 *   many by `rounding`. Unset unless given, and then no value is rounded.
 * - `minFractionDigits`: the fewest places written, with zeros where the value has fewer, 0 to
 *   `maxFractionDigits`, or to 1,024 where that is unset. 0 unless given.
 * - `rounding`: the rule at a tie, `'HALF_EVEN'` unless given.
 * - `maxIntegerDigits`: the most digits before the point, once rounded, 1 to 1,024; a value of more
 *   is refused. Unset unless given.
 *
 * RFC 9651's decimal is `{ maxFractionDigits: 3, minFractionDigits: 1, maxIntegerDigits: 12 }`.
 */
export interface DecimalWriterOptions {
  readonly maxFractionDigits?: number;
  readonly minFractionDigits?: number;
  readonly rounding?: DecimalRounding;
  readonly maxIntegerDigits?: number;
}

/** A writer's options as they hold: each that is set, `minFractionDigits` and `rounding` always. */
export interface ResolvedDecimalWriterOptions {
  readonly maxFractionDigits?: number;
  readonly minFractionDigits: number;
  readonly rounding: DecimalRounding;
  readonly maxIntegerDigits?: number;
}

/**
 * A writer of an exact decimal to a number of places, as plain text and never with an exponent:
 * an optional `-`, the integer digits with no leading zero (`0` for none), and, where there is a
 * fraction digit to write, a `.` and the fraction. Trailing zeros are dropped down to
 * `minFractionDigits`, so the number is written and not its scale. A zero, and any value that
 * rounds to one, has no sign. The text is a number of RFC 8259 that reads back to the number
 * written, once rounded. It takes an exact decimal and never a binary float: a caller with a
 * `number` converts it through its shortest text first, `decimalFromNumber`.
 */
export interface DecimalWriter {
  readonly options: ResolvedDecimalWriterOptions;

  /**
   * `value` rounded to `maxFractionDigits` and written. A value whose digits all lie more than one
   * place below the last place kept rounds to zero, whatever its exponent, and its digits before
   * the point are counted from its digits and its exponent before any is written, so no power of
   * ten of its exponent is built. With no `maxIntegerDigits`, nothing bounds the text of a value
   * of a vast positive exponent, nor, with no `maxFractionDigits`, of a vast negative one: a
   * text longer than a string holds, 2^29 - 24 characters as in V8, is refused before any of it is
   * built.
   *
   * @throws NumberConstraintError naming `MAX_INTEGER_DIGITS`, whose `bound` is the writer's
   *   `maxIntegerDigits`, where the value once rounded has more digits than that before its point;
   *   it holds nothing of the value
   * @throws TypeError if `value` is no decimal: a `bigint` `unscaled` and a safe integer `exponent`
   * @throws RangeError where the text would be longer than a string holds, its message giving the
   *   length and the most
   */
  readonly write: (value: Decimal) => string;
}

/** The most places, and the most digits before the point, a writer is given. */
const MOST_DIGITS = 1024;

const ROUNDINGS: readonly DecimalRounding[] = ['HALF_EVEN', 'HALF_AWAY_FROM_ZERO'];

/** A count of digits given, or `undefined`: an integer of `least` to `most`. */
function digitsGiven(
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
  return value + 0;
}

/**
 * Makes a writer of an exact decimal to places. Each option is read once, into a copy that the
 * writer judges, keeps and states.
 *
 * @throws TypeError if `options` is not an object, gives an option the writer does not take, a
 *   count is not a number, or `rounding` is not a string
 * @throws RangeError if a count is out of its range, or `rounding` names no rule
 */
export function decimalWriter(options: DecimalWriterOptions = {}): DecimalWriter {
  const copy = copied(
    options,
    ['maxFractionDigits', 'minFractionDigits', 'rounding', 'maxIntegerDigits'],
    'writer',
  );
  const maxFractionDigits = digitsGiven(
    'maxFractionDigits',
    copy.maxFractionDigits,
    0,
    MOST_DIGITS,
  );
  const minFractionDigits =
    digitsGiven('minFractionDigits', copy.minFractionDigits, 0, maxFractionDigits ?? MOST_DIGITS) ??
    0;
  const maxIntegerDigits = digitsGiven('maxIntegerDigits', copy.maxIntegerDigits, 1, MOST_DIGITS);
  const given = copy.rounding;
  if (given !== undefined && typeof given !== 'string') {
    throw new TypeError('rounding must be a string');
  }
  if (given !== undefined && !ROUNDINGS.includes(given as DecimalRounding)) {
    throw new RangeError("rounding must be 'HALF_EVEN' or 'HALF_AWAY_FROM_ZERO'");
  }
  const rounding: DecimalRounding = (given as DecimalRounding | undefined) ?? 'HALF_EVEN';
  const zero = minFractionDigits === 0 ? '0' : `0.${'0'.repeat(minFractionDigits)}`;
  const stated: ResolvedDecimalWriterOptions = Object.freeze({
    ...(maxFractionDigits === undefined ? {} : { maxFractionDigits }),
    minFractionDigits,
    rounding,
    ...(maxIntegerDigits === undefined ? {} : { maxIntegerDigits }),
  });

  const write = (value: Decimal): string => {
    const held = decimalOf(value);
    if (held === undefined) {
      throw new TypeError(
        'value must be a decimal: a bigint unscaled and an exponent that is a safe integer',
      );
    }
    if (held.unscaled === 0n) {
      return zero;
    }
    const negative = held.unscaled < 0n;
    let magnitude = negative ? -held.unscaled : held.unscaled;
    let digits = magnitude.toString();
    let exponent = held.exponent;
    if (maxFractionDigits !== undefined && -exponent > maxFractionDigits) {
      const dropped = -exponent - maxFractionDigits;
      const precision = digits.length;
      if (dropped > precision) {
        return zero;
      }
      let kept: bigint;
      let up: boolean;
      if (dropped === precision) {
        // Below one unit of the last place kept: compared with half of it, 5 and zeros.
        kept = 0n;
        const half = magnitude - 5n * 10n ** BigInt(precision - 1);
        up = half > 0n || (half === 0n && rounding === 'HALF_AWAY_FROM_ZERO');
      } else {
        // A divisor of fewer digits than the value's own.
        const unit = 10n ** BigInt(dropped);
        kept = magnitude / unit;
        const half = 2n * (magnitude % unit) - unit;
        up = half > 0n || (half === 0n && (rounding === 'HALF_AWAY_FROM_ZERO' || kept % 2n === 1n));
      }
      magnitude = up ? kept + 1n : kept;
      if (magnitude === 0n) {
        return zero;
      }
      digits = magnitude.toString();
      exponent = -maxFractionDigits;
    }
    if (maxIntegerDigits !== undefined && digits.length + exponent > maxIntegerDigits) {
      throw new NumberConstraintError('MAX_INTEGER_DIGITS', maxIntegerDigits);
    }
    return (negative ? '-' : '') + plain(digits, exponent, minFractionDigits, negative);
  };

  return Object.freeze({ options: stated, write });
}

/**
 * The longest string the host holds, V8's, in UTF-16 units: 2^29 - 24. A text longer is refused
 * before any of it is built, in the library's words, where the host would refuse it as it is built.
 */
const LONGEST_STRING = 2 ** 29 - 24;

/** @throws RangeError where the text would be longer than a string holds */
function held(length: number): void {
  if (length > LONGEST_STRING) {
    throw new RangeError(
      `the text would be ${String(length)} characters long, longer than a string holds, ${String(LONGEST_STRING)}`,
    );
  }
}

/**
 * The digits of a non-zero magnitude times ten to `exponent`, as plain text: the point placed by
 * the exponent, the fraction's trailing zeros dropped down to `least` and zeros added up to it.
 * Its length, with a sign where `negative`, is reckoned before any of it is built.
 *
 * @throws RangeError where the text would be longer than a string holds
 */
function plain(digits: string, exponent: number, least: number, negative: boolean): string {
  const n = digits.length;
  const scale = -exponent;
  const sign = negative ? 1 : 0;
  if (scale <= 0) {
    held(sign + n - scale + (least > 0 ? 1 + least : 0));
    return digits + '0'.repeat(-scale) + (least > 0 ? `.${'0'.repeat(least)}` : '');
  }
  let trailing = 0;
  while (trailing < n && trailing < scale && digits.charCodeAt(n - 1 - trailing) === 0x30) {
    trailing++;
  }
  const fraction = scale - trailing;
  const written = Math.max(fraction, least);
  held(sign + (n > scale ? n - scale : 1) + (written === 0 ? 0 : 1 + written));
  const whole = n > scale ? digits.slice(0, n - scale) : '0';
  if (written === 0) {
    return whole;
  }
  const places =
    n < scale
      ? '0'.repeat(scale - n) + digits.slice(0, n - trailing)
      : digits.slice(n - scale, n - trailing);
  return `${whole}.${places}${'0'.repeat(written - fraction)}`;
}
