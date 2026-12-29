import {
  decimalOfBinary,
  halfway,
  isEven,
  nextDown,
  nextUp,
  toWidth,
  type FloatWidth,
} from './binary.js';
import type { Decimal } from './decimal.js';
import type { NumberConstraint } from './errors.js';
import {
  compareBinary,
  compareExact,
  compareWritten,
  exactOf,
  writtenOf,
  type Binary,
  type Exact,
  type Written,
} from './exact.js';
import { decimalFromNumber } from './narrowing.js';

/**
 * A bound or a step a format is given: a {@link Decimal}, exact; a `bigint`, an exact integer;
 * or, of a float format, a `number`, the binary64 it is. Each has at most 1,024 digits and a power
 * of ten of -8,192 to 8,192.
 */
export type NumberBound = Decimal | bigint | number;

/**
 * The values a format admits, each unset where it is absent:
 *
 * - `min`: the least value admitted.
 * - `exclusiveMin`: the value every value admitted is greater than.
 * - `max`: the greatest value admitted.
 * - `exclusiveMax`: the value every value admitted is less than.
 * - `multipleOf`: admits only an integer multiple of it, `0.01` for a price. Greater than zero.
 */
export interface NumberConstraintOptions<B extends NumberBound = NumberBound> {
  readonly min?: B;
  readonly exclusiveMin?: B;
  readonly max?: B;
  readonly exclusiveMax?: B;
  readonly multipleOf?: B;
}

/**
 * The size of an integer, of ltr8-io/ltr8-number#84: `bits`, 1 to 3,401, and `signed`. With N bits
 * a signed size holds -2^(N-1) to 2^(N-1) - 1, and an unsigned one 0 to 2^N - 1. It judges the
 * value of an integer read, never a bit pattern: `-1` is outside every unsigned size.
 */
export interface IntegerSize {
  readonly bits: number;
  readonly signed: boolean;
}

/** The most bits of a size: 2^3401 has 1,024 digits, the most a bound has. */
export const MOST_BITS = 3401;

/**
 * What is wrong with options that make no format, as {@link numberOptionViolations} reports it:
 *
 * - `OUT_OF_RANGE`: an option has more than 1,024 digits or an exponent outside -8,192 to 8,192;
 *   `multipleOf` is zero or less, and a step is greater than zero; a size's `bits` is outside 1 to
 *   3,401; or, of a float, a bound rounds to an infinity of the width.
 * - `CONFLICT`: {@link NumberOptionViolation.option} and {@link NumberOptionViolation.other}
 *   admit no value between them: `exclusiveMin` set with `min` or `exclusiveMax` with `max`, a
 *   lower bound is one or the other; a bound outside the size; the lower bound greater than the
 *   upper; the two one value that the exclusive one excludes, or, of a float, no float between
 *   them; or no integer multiple of `multipleOf` within the bounds, where `other` is the lower
 *   bound. A size's end stands for a bound not given.
 *
 * A minor version may add a reason; a caller that matches every reason keeps a default case.
 */
export type NumberOptionRule = 'OUT_OF_RANGE' | 'CONFLICT';

/** An option {@link numberOptionViolations} judges. */
export type NumberOptionName = keyof NumberConstraintOptions | 'size';

/** One reason options make no format, as frozen plain data. */
export interface NumberOptionViolation {
  /** What is wrong. */
  readonly rule: NumberOptionRule;
  /**
   * The option at fault, named as the options object spells it: the exclusive bound of a side set
   * twice, the option that is out of range, `multipleOf` where it has no multiple within the
   * bounds, the lower bound found above the upper, the exclusive bound that excludes the one value
   * the bounds are, and a bound outside the size.
   */
  readonly option: NumberOptionName;
  /** For `CONFLICT`: the option it admits no value with. Absent otherwise. */
  readonly other?: NumberOptionName;
  /** The index of a list entry at fault: never present, no option being a list. */
  readonly index?: number;
  /** The violation in words, for reading: it may change. */
  readonly message: string;
}

/** The options of a format {@link numberOptionViolations} judges. */
export interface NumberOptionsJudged extends NumberConstraintOptions {
  readonly size?: IntegerSize;
  /** Of a float format: the width its bounds are rounded to. Absent of any other. */
  readonly width?: FloatWidth;
}

export const BOUNDS = Object.freeze([
  'min',
  'exclusiveMin',
  'max',
  'exclusiveMax',
  'multipleOf',
] as const);

/** A bound as given, copied and checked, with its exact value. */
export interface HeldBound {
  readonly given: NumberBound;
  readonly exact: Exact;
}

/** The bounds of a format, each read once, as given and as exact values. */
export type HeldBounds = Partial<Record<(typeof BOUNDS)[number], HeldBound>>;

/**
 * A bound or a step given, copied and checked: a decimal frozen, a `bigint` and a finite `number`
 * as they are, and the exact value of each.
 *
 * @throws TypeError if it is none of a decimal, a `bigint` and a `number`, or `number` is not one
 *   of the kinds `kinds` names
 * @throws RangeError if it is a `number` that is not finite
 */
export function heldBound(option: string, value: unknown, numbers: boolean): HeldBound {
  if (typeof value === 'bigint') {
    return { given: value, exact: { unscaled: value, exponent: 0n } };
  }
  if (typeof value === 'number') {
    if (!numbers) {
      throw new TypeError(`${option} must be a decimal or a bigint`);
    }
    if (!Number.isFinite(value)) {
      throw new RangeError(`${option} must be a finite number`);
    }
    // Adding 0 makes a bound written -0 the zero every other is.
    return { given: value + 0, exact: exactOf(decimalFromNumber(value)) };
  }
  if (typeof value !== 'object' || value === null) {
    throw new TypeError(
      `${option} must be a decimal${numbers ? ', a bigint or a number' : ' or a bigint'}`,
    );
  }
  const { unscaled, exponent } = value as { unscaled?: unknown; exponent?: unknown };
  if (typeof unscaled !== 'bigint' || typeof exponent !== 'number') {
    throw new TypeError(`${option} must be a decimal: a bigint and an exponent`);
  }
  if (!Number.isSafeInteger(exponent)) {
    throw new TypeError(`${option} must be a decimal whose exponent is a safe integer`);
  }
  // Adding 0 makes the exponent written -0 the zero every other is.
  const given = Object.freeze({ unscaled, exponent: exponent + 0 });
  return { given, exact: exactOf(given) };
}

/** Each bound of `copy` that is set, held. */
export function heldBounds(copy: Readonly<Record<string, unknown>>, numbers: boolean): HeldBounds {
  const held: { -readonly [K in keyof HeldBounds]: HeldBound } = {};
  for (const option of BOUNDS) {
    const value = copy[option];
    if (value !== undefined) {
      held[option] = heldBound(option, value, numbers);
    }
  }
  return held;
}

/** The bounds as a format states them: each that is set, as given. */
export function statedBounds(held: HeldBounds): NumberConstraintOptions {
  const stated: { -readonly [K in keyof NumberConstraintOptions]: NumberBound } = {};
  for (const option of BOUNDS) {
    const bound = held[option];
    if (bound !== undefined) {
      stated[option] = bound.given;
    }
  }
  return stated;
}

/**
 * A size given, copied and checked, or `undefined`: `bits` and `signed` each read once.
 *
 * @throws TypeError if it is given and is not an object of a `number` `bits` and a boolean
 *   `signed`
 */
export function heldSize(value: unknown): IntegerSize | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'object' || value === null) {
    throw new TypeError('size must be an object of bits and signed');
  }
  const { bits, signed } = value as { bits?: unknown; signed?: unknown };
  if (typeof bits !== 'number') {
    throw new TypeError('size.bits must be a number');
  }
  if (typeof signed !== 'boolean') {
    throw new TypeError('size.signed must be a boolean');
  }
  return Object.freeze({ bits: bits + 0, signed });
}

/** The least and the greatest integer a size holds. */
export function sizeRange({ bits, signed }: IntegerSize): readonly [bigint, bigint] {
  const n = BigInt(bits);
  return signed ? [-(1n << (n - 1n)), (1n << (n - 1n)) - 1n] : [0n, (1n << n) - 1n];
}

const MOST_DIGITS = 1024;
const BEYOND = 10n ** BigInt(MOST_DIGITS);
const MOST_EXPONENT = 8192n;

/** What makes a bound too large to be one, in words, or `undefined` where nothing does. */
function outOfSize({ unscaled, exponent }: Exact): string | undefined {
  if (unscaled >= BEYOND || unscaled <= -BEYOND) {
    return `more than ${String(MOST_DIGITS)} digits`;
  }
  return exponent > MOST_EXPONENT || exponent < -MOST_EXPONENT
    ? `the exponent ${String(exponent)}, and one is -${String(MOST_EXPONENT)} to ${String(MOST_EXPONENT)}`
    : undefined;
}

/** An exact value as a message shows it: its digits, and its exponent where it has one. */
function shown(value: Exact): string {
  return value.exponent === 0n
    ? value.unscaled.toString()
    : `${value.unscaled.toString()}e${String(value.exponent)}`;
}

/** A side of the values admitted: its exact end, whether that end is excluded, and its option. */
interface Side {
  readonly exact: Exact;
  readonly exclusive: boolean;
  readonly option: NumberOptionName;
  /** Of a float, the end rounded to the width; `undefined` of any other read. */
  readonly float?: number;
}

/** A float's bound, rounded once to the width as a `number` is, from its exact value. */
export function roundedBound(bound: HeldBound, width: FloatWidth): number {
  const { given } = bound;
  const nearest =
    typeof given === 'number'
      ? given
      : typeof given === 'bigint'
        ? Number(given)
        : Number(`${given.unscaled.toString()}e${String(given.exponent)}`);
  return toWidth(nearest, width);
}

function violation(
  rule: NumberOptionRule,
  option: NumberOptionName,
  message: string,
  other?: NumberOptionName,
): NumberOptionViolation {
  return Object.freeze(
    other === undefined ? { rule, option, message } : { rule, option, other, message },
  );
}

/** The exact value of a finite float. */
function exactOfFloat(value: number): Exact {
  return exactOf(decimalFromNumber(value));
}

/**
 * Every reason held options admit no value, in the order they are judged: each bound of too many
 * digits or too large an exponent, a size of bits outside 1 to 3,401, and where there is one
 * nothing else; a lower bound set twice, an upper bound set twice, a `multipleOf` that is not
 * positive; of a float, a bound that rounds to an infinity; a bound outside the size; and then, of
 * the lower and the upper bound, a size's end standing for one not given, the lower above the
 * upper, the two one value that an exclusive bound excludes or, of a float, no float between
 * them, or no multiple of a positive `multipleOf` within them.
 */
export function heldViolations(
  bounds: HeldBounds,
  size: IntegerSize | undefined,
  width: FloatWidth | undefined,
): NumberOptionViolation[] {
  const out: NumberOptionViolation[] = [];
  for (const option of BOUNDS) {
    const bound = bounds[option];
    const fault = bound === undefined ? undefined : outOfSize(bound.exact);
    if (fault !== undefined) {
      out.push(violation('OUT_OF_RANGE', option, `${option} has ${fault}`));
    }
  }
  if (
    size !== undefined &&
    !(Number.isInteger(size.bits) && size.bits >= 1 && size.bits <= MOST_BITS)
  ) {
    out.push(
      violation(
        'OUT_OF_RANGE',
        'size',
        `size.bits must be an integer of 1 to ${String(MOST_BITS)}`,
      ),
    );
  }
  if (out.length > 0) {
    return out;
  }
  const { min, exclusiveMin, max, exclusiveMax, multipleOf } = bounds;
  if (min !== undefined && exclusiveMin !== undefined) {
    out.push(
      violation(
        'CONFLICT',
        'exclusiveMin',
        `min ${shown(min.exact)} and exclusiveMin ${shown(exclusiveMin.exact)} are both set, and a lower bound is one or the other`,
        'min',
      ),
    );
  }
  if (max !== undefined && exclusiveMax !== undefined) {
    out.push(
      violation(
        'CONFLICT',
        'exclusiveMax',
        `max ${shown(max.exact)} and exclusiveMax ${shown(exclusiveMax.exact)} are both set, and an upper bound is one or the other`,
        'max',
      ),
    );
  }
  const positive = multipleOf !== undefined && multipleOf.exact.unscaled > 0n;
  if (multipleOf !== undefined && !positive) {
    out.push(
      violation(
        'OUT_OF_RANGE',
        'multipleOf',
        `multipleOf ${shown(multipleOf.exact)} is not greater than zero, and a step is`,
      ),
    );
  }
  // A bound set twice and a step that is none still let the sides be judged; a bound that is no
  // float, or is outside the size, leaves no side to judge.
  const judged = out.length;
  const rounded: Partial<Record<(typeof BOUNDS)[number], number>> = {};
  if (width !== undefined) {
    for (const option of ['min', 'exclusiveMin', 'max', 'exclusiveMax'] as const) {
      const bound = bounds[option];
      if (bound === undefined) {
        continue;
      }
      const float = roundedBound(bound, width);
      if (!Number.isFinite(float)) {
        out.push(
          violation(
            'OUT_OF_RANGE',
            option,
            `${option} ${shown(bound.exact)} rounds to an infinity of ${width}, and a bound is finite`,
          ),
        );
      }
      rounded[option] = float;
    }
  }
  const range = size === undefined ? undefined : sizeRange(size);
  if (range !== undefined) {
    for (const option of ['min', 'exclusiveMin', 'max', 'exclusiveMax'] as const) {
      const bound = bounds[option];
      if (
        bound !== undefined &&
        (compareExact(bound.exact, { unscaled: range[0], exponent: 0n }) < 0 ||
          compareExact(bound.exact, { unscaled: range[1], exponent: 0n }) > 0)
      ) {
        out.push(
          violation(
            'CONFLICT',
            option,
            `${option} ${shown(bound.exact)} is outside the size of ${String(size?.bits)} bits`,
            'size',
          ),
        );
      }
    }
  }
  if (out.length > judged) {
    return out;
  }
  const lower = side(bounds, rounded, 'min', 'exclusiveMin', range?.[0], width);
  const upper = side(bounds, rounded, 'max', 'exclusiveMax', range?.[1], width);
  if (lower === undefined || upper === undefined) {
    return out;
  }
  const between = `${lower.option} ${shown(lower.exact)} and ${upper.option} ${shown(upper.exact)}`;
  const order =
    lower.float !== undefined && upper.float !== undefined
      ? Math.sign(lower.float - upper.float)
      : compareExact(lower.exact, upper.exact);
  if (order > 0) {
    out.push(
      violation(
        'CONFLICT',
        lower.option,
        `${between} leave nothing between them: the lower is greater than the upper`,
        upper.option,
      ),
    );
    return out;
  }
  if (order === 0 && (lower.exclusive || upper.exclusive)) {
    out.push(
      violation(
        'CONFLICT',
        lower.exclusive ? lower.option : upper.option,
        `${between} leave nothing between them: they are one value, which an exclusive bound excludes`,
        lower.exclusive ? upper.option : lower.option,
      ),
    );
    return out;
  }
  if (width !== undefined && lower.float !== undefined && upper.float !== undefined) {
    const least = lower.exclusive ? nextUp(lower.float, width) : lower.float;
    const greatest = upper.exclusive ? nextDown(upper.float, width) : upper.float;
    if (least > greatest) {
      out.push(
        violation(
          'CONFLICT',
          lower.option,
          `${between} leave no float of ${width} between them`,
          upper.option,
        ),
      );
      return out;
    }
    if (positive && !floatHoldsMultiple(least, greatest, width, multipleOf.exact)) {
      out.push(
        violation(
          'CONFLICT',
          'multipleOf',
          `${between} leave no float of ${width} that a multiple of multipleOf ${shown(multipleOf.exact)} rounds to`,
          lower.option,
        ),
      );
    }
    return out;
  }
  if (
    positive &&
    !holdsMultiple(lower.exact, lower.exclusive, upper.exact, upper.exclusive, multipleOf.exact)
  ) {
    out.push(
      violation(
        'CONFLICT',
        'multipleOf',
        `${between} leave no multiple of multipleOf ${shown(multipleOf.exact)} between them`,
        lower.option,
      ),
    );
  }
  return out;
}

/**
 * A side of the values admitted: its bound, inclusive or exclusive, or the size's end where none
 * is given, or `undefined` where neither is, or the bound is set twice. Of a float, a size's end
 * that rounds to an infinity bounds nothing.
 */
function side(
  bounds: HeldBounds,
  rounded: Partial<Record<(typeof BOUNDS)[number], number>>,
  inclusive: 'min' | 'max',
  exclusive: 'exclusiveMin' | 'exclusiveMax',
  end: bigint | undefined,
  width: FloatWidth | undefined,
): Side | undefined {
  const a = bounds[inclusive];
  const b = bounds[exclusive];
  if (a !== undefined && b !== undefined) {
    return undefined;
  }
  const bound = a ?? b;
  const option = a === undefined ? exclusive : inclusive;
  if (bound !== undefined) {
    const float = rounded[option];
    return width === undefined || float === undefined
      ? { exact: bound.exact, exclusive: a === undefined, option }
      : { exact: exactOfFloat(float), exclusive: a === undefined, option, float };
  }
  if (end === undefined) {
    return undefined;
  }
  const exact = { unscaled: end, exponent: 0n };
  if (width === undefined) {
    return { exact, exclusive: false, option: 'size' };
  }
  const float = toWidth(Number(end), width);
  return Number.isFinite(float)
    ? { exact: exactOfFloat(float), exclusive: false, option: 'size', float }
    : undefined;
}

/**
 * Whether a multiple of the step has a float of the width from `least` to `greatest`: whether one
 * lies among the exact values that round into them, from halfway below the least to halfway above
 * the greatest, each end held where a value at it rounds into them, ties going to the even float.
 * Beside the greatest finite float of either sign the end is the point halfway to the next power of
 * two, which is not held, since a value there rounds to the infinity.
 */
function floatHoldsMultiple(
  least: number,
  greatest: number,
  width: FloatWidth,
  step: Exact,
): boolean {
  const below = nextDown(least, width);
  const above = nextUp(greatest, width);
  const point = overflowPoint(width);
  const [low, lowExclusive] = Number.isFinite(below)
    ? [halfway(below, least), !isEven(least, width)]
    : [{ unscaled: -point.unscaled, exponent: point.exponent }, true];
  const [high, highExclusive] = Number.isFinite(above)
    ? [halfway(greatest, above), !isEven(greatest, width)]
    : [point, true];
  return holdsMultiple(low, lowExclusive, high, highExclusive, step);
}

/**
 * The least value that rounds to the infinity of the width: halfway from the greatest finite float
 * to the next power of two, 2^1024 - 2^970 of a binary64 and 2^128 - 2^103 of a binary32.
 */
function overflowPoint(width: FloatWidth): Exact {
  return width === 'BINARY64'
    ? decimalOfBinary((1n << 54n) - 1n, 970n)
    : decimalOfBinary((1n << 25n) - 1n, 103n);
}

/**
 * Every reason `options` make no format, as {@link NumberOptionViolation}s: the bounds and the
 * size of an integer format or a decimal format, judged on their exact values, and of a float
 * format, where `width` is given, its bounds rounded once to the width. The options of any format,
 * `format.options` among them, may be given as they are: an option this judges nothing of is
 * passed over. Empty where the format's factory makes a format of them, as far as these options
 * go.
 *
 * Bounds that admit only fractions, a `min` of 0.2 under a `max` of 0.8, are no violation: a
 * read of an integer then refuses every value.
 *
 * @returns a new array of frozen violations, which the caller may change
 * @throws TypeError if `options` is not an object, a bound is set and is not a decimal, a `bigint`
 *   or a `number`, or a size is set and is not an object of a number `bits` and a boolean `signed`
 * @throws RangeError if a bound is a `number` that is not finite, or `width` is given and is
 *   neither `BINARY64` nor `BINARY32`
 */
export function numberOptionViolations(options: NumberOptionsJudged = {}): NumberOptionViolation[] {
  const given: unknown = options;
  if (typeof given !== 'object' || given === null) {
    throw new TypeError('options must be an object');
  }
  const copy: Record<string, unknown> = {};
  for (const option of [...BOUNDS, 'size', 'width'] as const) {
    copy[option] = (given as Readonly<Record<string, unknown>>)[option];
  }
  const width = copy.width;
  if (width !== undefined && width !== 'BINARY64' && width !== 'BINARY32') {
    throw new RangeError('width must be BINARY64 or BINARY32');
  }
  return heldViolations(heldBounds(copy, true), heldSize(copy.size), width);
}

/** The bounds and the step a read judges a value by, prepared once. */
export interface Constraints<B> {
  readonly lower?: Written;
  readonly lowerConstraint: 'MIN' | 'EXCLUSIVE_MIN';
  readonly lowerBound?: B;
  readonly upper?: Written;
  readonly upperConstraint: 'MAX' | 'EXCLUSIVE_MAX';
  readonly upperBound?: B;
  readonly step?: Exact;
  readonly stepBound?: B;
}

/** The exact constraints of held bounds, or `undefined` where none is set. */
export function constraintsOf(bounds: HeldBounds): Constraints<NumberBound> | undefined {
  const lower = bounds.min ?? bounds.exclusiveMin;
  const upper = bounds.max ?? bounds.exclusiveMax;
  const step = bounds.multipleOf;
  if (lower === undefined && upper === undefined && step === undefined) {
    return undefined;
  }
  return {
    ...(lower === undefined ? {} : { lower: writtenOf(lower.exact), lowerBound: lower.given }),
    lowerConstraint: bounds.exclusiveMin === undefined ? 'MIN' : 'EXCLUSIVE_MIN',
    ...(upper === undefined ? {} : { upper: writtenOf(upper.exact), upperBound: upper.given }),
    upperConstraint: bounds.exclusiveMax === undefined ? 'MAX' : 'EXCLUSIVE_MAX',
    ...(step === undefined ? {} : { step: step.exact, stepBound: step.given }),
  };
}

/** A constraint broken, and the bound or the step as the format holds it. */
export interface Broken<B> {
  readonly constraint: NumberConstraint;
  readonly bound: B;
}

/**
 * The first constraint an exact value breaks, the lower bound, then the upper, then the step, or
 * `undefined` where every one admits it.
 */
export function judge<B>(
  constraints: Constraints<B> | undefined,
  value: Written,
): Broken<B> | undefined {
  return firstBroken(constraints, value, compareWritten, isMultiple);
}

/** {@link judge} of a value written in binary. */
export function judgeBinary<B>(
  constraints: Constraints<B> | undefined,
  value: Binary,
): Broken<B> | undefined {
  return firstBroken(constraints, value, compareBinary, isBinaryMultiple);
}

function firstBroken<B, V>(
  constraints: Constraints<B> | undefined,
  value: V,
  compare: (value: V, bound: Written) => number,
  multiple: (value: V, step: Exact) => boolean,
): Broken<B> | undefined {
  if (constraints === undefined) {
    return undefined;
  }
  const { lower, upper, step } = constraints;
  if (lower !== undefined) {
    const order = compare(value, lower);
    if (constraints.lowerConstraint === 'EXCLUSIVE_MIN' ? order <= 0 : order < 0) {
      return { constraint: constraints.lowerConstraint, bound: constraints.lowerBound as B };
    }
  }
  if (upper !== undefined) {
    const order = compare(value, upper);
    if (constraints.upperConstraint === 'EXCLUSIVE_MAX' ? order >= 0 : order > 0) {
      return { constraint: constraints.upperConstraint, bound: constraints.upperBound as B };
    }
  }
  return step !== undefined && !multiple(value, step)
    ? { constraint: 'MULTIPLE_OF', bound: constraints.stepBound as B }
    : undefined;
}

/**
 * The greatest power of ten that tells a multiple from any other value. A step of 1,024 digits is
 * less than two to this power, so it has no more twos among its factors, nor fives, and a greater
 * power of ten divides by it only where this one does.
 */
const MOST_PLACES = 3402n;

/** Whether `value` is an integer multiple of the step. */
export function isMultiple(value: Written, step: Exact): boolean {
  if (value.digits === '') {
    return true;
  }
  // The value's last digit is not zero, so a step of a higher place does not divide it.
  return (
    value.exponent >= step.exponent &&
    divides(step, { unscaled: BigInt(value.digits), exponent: value.exponent })
  );
}

/** Whether the step's digits divide the value's, once the two are at one exponent. */
function divides({ unscaled, exponent }: Exact, value: Exact): boolean {
  const places = value.exponent - exponent;
  if (places < 0n) {
    return value.unscaled % (unscaled * 10n ** -places) === 0n;
  }
  const scale = 10n ** (places < MOST_PLACES ? places : MOST_PLACES);
  return ((value.unscaled % unscaled) * scale) % unscaled === 0n;
}

/**
 * {@link isMultiple} of a value written in binary. No power of two is made that is past the twos a
 * step may have among its factors, and no negative one past the step's own places.
 */
export function isBinaryMultiple({ mantissa, exponent }: Binary, step: Exact): boolean {
  if (mantissa === 0n) {
    return true;
  }
  const twos = BigInt((mantissa & -mantissa).toString(2).length - 1);
  const odd = mantissa >> twos;
  const power = twos + exponent;
  if (power >= 0n) {
    const most = MOST_PLACES + (step.exponent > 0n ? step.exponent : 0n);
    return divides(step, { unscaled: odd << (power < most ? power : most), exponent: 0n });
  }
  // An odd number over a power of two has as many decimal places as that power.
  return power >= step.exponent && divides(step, { unscaled: odd * 5n ** -power, exponent: power });
}

/**
 * Whether an integer multiple of the step lies within the bounds, where the lower is less than
 * the upper, or equal to it with both inclusive.
 */
export function holdsMultiple(
  lower: Exact,
  lowerExclusive: boolean,
  upper: Exact,
  upperExclusive: boolean,
  step: Exact,
): boolean {
  // The three as integers of one place, the lowest of theirs.
  const place = [lower.exponent, upper.exponent, step.exponent].reduce((a, b) => (a < b ? a : b));
  const [low, high, size] = [lower, upper, step].map(
    ({ unscaled, exponent }) => unscaled * 10n ** (exponent - place),
  ) as [bigint, bigint, bigint];
  // The greatest multiple the upper bound admits: the remainder has the sign of `high`.
  const rest = high % size;
  const below = rest < 0n ? high - rest - size : high - rest;
  const greatest = upperExclusive && rest === 0n ? high - size : below;
  return greatest > low || (greatest === low && !lowerExclusive);
}
