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

/**
 * The values a parser admits, each an exact decimal and each unset where it is absent:
 *
 * - `min`: the least value admitted.
 * - `exclusiveMin`: the value every value admitted is greater than.
 * - `max`: the greatest value admitted.
 * - `exclusiveMax`: the value every value admitted is less than.
 * - `multipleOf`: admits only an integer multiple of it, `0.01` for a price. Greater than zero.
 *
 * Each has at most 1,024 digits and an exponent of -8,192 to 8,192.
 *
 * A bound is a {@link Decimal} and never a `number`, which holds neither `0.1` nor an integer
 * past 2^53: `decimalFromBigInt` makes one of an integer, and a parser's `parseDecimal` one of
 * a text.
 */
export interface NumberConstraintOptions {
  readonly min?: Decimal;
  readonly exclusiveMin?: Decimal;
  readonly max?: Decimal;
  readonly exclusiveMax?: Decimal;
  readonly multipleOf?: Decimal;
}

/**
 * What is wrong with options that make no parser, as {@link numberOptionViolations} reports it:
 *
 * - `OUT_OF_RANGE`: an option has more than 1,024 digits or an exponent outside -8,192 to 8,192; or
 *   `multipleOf` is zero or less, and a step is greater than zero.
 * - `CONFLICT`: {@link NumberOptionViolation.option} and {@link NumberOptionViolation.other}
 *   admit no value between them: `exclusiveMin` set with `min` or `exclusiveMax` with `max`, a
 *   lower bound is one or the other; the lower bound greater than the upper; the two bounds one
 *   value that the exclusive one excludes; or no integer multiple of `multipleOf` within the
 *   bounds, where `other` is the lower bound.
 *
 * A minor version may add a reason; a caller that matches every reason keeps a default case.
 */
export type NumberOptionRule = 'OUT_OF_RANGE' | 'CONFLICT';

/** One reason options make no parser, as frozen plain data. */
export interface NumberOptionViolation {
  /** What is wrong. */
  readonly rule: NumberOptionRule;
  /**
   * The option at fault, named as the options object spells it: the exclusive bound of a side set
   * twice, the option that is out of range, `multipleOf` where it has no multiple within the
   * bounds, the lower bound found above the upper, and the exclusive bound that excludes the one
   * value the bounds are.
   */
  readonly option: keyof NumberConstraintOptions;
  /** For `CONFLICT`: the option it admits no value with. Absent otherwise. */
  readonly other?: keyof NumberConstraintOptions;
  /** The index of a list entry at fault: never present, no option being a list. */
  readonly index?: number;
  /** The violation in words, for reading: it may change. */
  readonly message: string;
}

const BOUNDS = Object.freeze(['min', 'exclusiveMin', 'max', 'exclusiveMax', 'multipleOf'] as const);

/** The bounds that are set, each checked to be a decimal, as frozen copies in a frozen object. */
export function settledBounds(options: NumberConstraintOptions): NumberConstraintOptions {
  const given: unknown = options;
  if (typeof given !== 'object' || given === null) {
    throw new TypeError('options must be an object');
  }
  const settled: { -readonly [K in keyof NumberConstraintOptions]: Decimal } = {};
  for (const option of BOUNDS) {
    const value: unknown = options[option];
    if (value === undefined) {
      continue;
    }
    if (typeof value !== 'object' || value === null) {
      throw new TypeError(`${option} must be a decimal`);
    }
    const { unscaled, exponent } = value as { unscaled?: unknown; exponent?: unknown };
    if (typeof unscaled !== 'bigint' || typeof exponent !== 'number') {
      throw new TypeError(`${option} must be a decimal: a bigint and an exponent`);
    }
    if (!Number.isSafeInteger(exponent)) {
      throw new TypeError(`${option} must be a decimal whose exponent is a safe integer`);
    }
    // Adding 0 makes the exponent written -0 the zero every other is.
    settled[option] = Object.freeze({ unscaled, exponent: exponent + 0 });
  }
  return Object.freeze(settled);
}

const MOST_DIGITS = 1024;
const BEYOND = 10n ** BigInt(MOST_DIGITS);
const MOST_EXPONENT = 8192;

/** What makes a bound too large to be one, in words, or `undefined` where nothing does. */
function outOfSize({ unscaled, exponent }: Decimal): string | undefined {
  if (unscaled >= BEYOND || unscaled <= -BEYOND) {
    return `more than ${String(MOST_DIGITS)} digits`;
  }
  return Math.abs(exponent) > MOST_EXPONENT
    ? `the exponent ${String(exponent)}, and one is -${String(MOST_EXPONENT)} to ${String(MOST_EXPONENT)}`
    : undefined;
}

/** A decimal as a message shows it: its digits, and its exponent where it has one. */
function shown(value: Decimal): string {
  return value.exponent === 0
    ? value.unscaled.toString()
    : `${value.unscaled.toString()}e${String(value.exponent)}`;
}

/**
 * Every reason `options` admit no value, in the order they are judged: each option of too many
 * digits or too large an exponent, and where there is one nothing else; a lower bound set twice, an
 * upper bound set twice, a `multipleOf` that is not positive, and then, of a lower and an upper
 * bound each set once, the lower above the upper, the two one value that an exclusive bound
 * excludes, or no multiple of a positive `multipleOf` within them. Empty where `numberParser` makes
 * a parser of them.
 *
 * Bounds that admit only fractions, a `min` of 0.2 under a `max` of 0.8, are no violation: a
 * read of an integer then refuses every value.
 *
 * @returns a new array of frozen violations, which the caller may change
 * @throws TypeError if `options` is not an object, or a bound is set and is not a decimal: a
 *   `bigint` and an exponent that is a safe integer
 */
export function numberOptionViolations(
  options: NumberConstraintOptions = {},
): NumberOptionViolation[] {
  const { min, exclusiveMin, max, exclusiveMax, multipleOf } = settledBounds(options);
  const violations: NumberOptionViolation[] = [];
  for (const option of BOUNDS) {
    const bound = options[option];
    const size = bound === undefined ? undefined : outOfSize(bound);
    if (size !== undefined) {
      violations.push(
        Object.freeze({ rule: 'OUT_OF_RANGE', option, message: `${option} has ${size}` }),
      );
    }
  }
  if (violations.length > 0) {
    return violations;
  }
  if (min !== undefined && exclusiveMin !== undefined) {
    violations.push(
      Object.freeze({
        rule: 'CONFLICT',
        option: 'exclusiveMin',
        other: 'min',
        message: `min ${shown(min)} and exclusiveMin ${shown(exclusiveMin)} are both set, and a lower bound is one or the other`,
      }),
    );
  }
  if (max !== undefined && exclusiveMax !== undefined) {
    violations.push(
      Object.freeze({
        rule: 'CONFLICT',
        option: 'exclusiveMax',
        other: 'max',
        message: `max ${shown(max)} and exclusiveMax ${shown(exclusiveMax)} are both set, and an upper bound is one or the other`,
      }),
    );
  }
  const positive = multipleOf !== undefined && multipleOf.unscaled > 0n;
  if (multipleOf !== undefined && !positive) {
    violations.push(
      Object.freeze({
        rule: 'OUT_OF_RANGE',
        option: 'multipleOf',
        message: `multipleOf ${shown(multipleOf)} is not greater than zero, and a step is`,
      }),
    );
  }
  // A side set twice has no one bound to hold against the other side.
  const lowerOption = exclusiveMin === undefined ? 'min' : 'exclusiveMin';
  const upperOption = exclusiveMax === undefined ? 'max' : 'exclusiveMax';
  const lower = min === undefined ? exclusiveMin : exclusiveMin === undefined ? min : undefined;
  const upper = max === undefined ? exclusiveMax : exclusiveMax === undefined ? max : undefined;
  if (lower === undefined || upper === undefined) {
    return violations;
  }
  const bounds = `${lowerOption} ${shown(lower)} and ${upperOption} ${shown(upper)}`;
  const lowerExclusive = lowerOption === 'exclusiveMin';
  const upperExclusive = upperOption === 'exclusiveMax';
  const order = compareExact(exactOf(lower), exactOf(upper));
  if (order > 0) {
    violations.push(
      Object.freeze({
        rule: 'CONFLICT',
        option: lowerOption,
        other: upperOption,
        message: `${bounds} leave nothing between them: the lower is greater than the upper`,
      }),
    );
  } else if (order === 0 && (lowerExclusive || upperExclusive)) {
    violations.push(
      Object.freeze({
        rule: 'CONFLICT',
        option: lowerExclusive ? lowerOption : upperOption,
        other: lowerExclusive ? upperOption : lowerOption,
        message: `${bounds} leave nothing between them: they are one value, which an exclusive bound excludes`,
      }),
    );
  } else if (
    multipleOf !== undefined &&
    positive &&
    !holdsMultiple(
      exactOf(lower),
      lowerExclusive,
      exactOf(upper),
      upperExclusive,
      exactOf(multipleOf),
    )
  ) {
    violations.push(
      Object.freeze({
        rule: 'CONFLICT',
        option: 'multipleOf',
        other: lowerOption,
        message: `${bounds} leave no multiple of multipleOf ${shown(multipleOf)} between them`,
      }),
    );
  }
  return violations;
}

/**
 * The greatest power of ten that tells a multiple from any other value. A step of 1,024 digits is
 * less than two to this power, so it has no more twos among its factors, nor fives, and a greater
 * power of ten divides by it only where this one does.
 */
const MOST_PLACES = 3402n;

/** Whether `value` is an integer multiple of the step. */
function isMultiple(value: Written, step: Exact): boolean {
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
function isBinaryMultiple({ mantissa, exponent }: Binary, step: Exact): boolean {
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
function holdsMultiple(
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

/** The bounds and the step a parser judges a value by, prepared once. */
export interface Constraints {
  readonly lower?: Written;
  readonly lowerConstraint: 'MIN' | 'EXCLUSIVE_MIN';
  readonly upper?: Written;
  readonly upperConstraint: 'MAX' | 'EXCLUSIVE_MAX';
  readonly step?: Exact;
}

/** The constraints of settled options that hold together, or `undefined` where none is set. */
export function constraintsOf(options: NumberConstraintOptions): Constraints | undefined {
  const lower = options.min ?? options.exclusiveMin;
  const upper = options.max ?? options.exclusiveMax;
  if (lower === undefined && upper === undefined && options.multipleOf === undefined) {
    return undefined;
  }
  return {
    ...(lower === undefined ? {} : { lower: writtenOf(exactOf(lower)) }),
    lowerConstraint: options.exclusiveMin === undefined ? 'MIN' : 'EXCLUSIVE_MIN',
    ...(upper === undefined ? {} : { upper: writtenOf(exactOf(upper)) }),
    upperConstraint: options.exclusiveMax === undefined ? 'MAX' : 'EXCLUSIVE_MAX',
    ...(options.multipleOf === undefined ? {} : { step: exactOf(options.multipleOf) }),
  };
}

/**
 * The first constraint a value breaks, the lower bound, then the upper, then the step, or
 * `undefined` where every one admits it.
 */
export function judge(
  constraints: Constraints | undefined,
  value: Written,
): NumberConstraint | undefined {
  return firstBroken(constraints, value, compareWritten, isMultiple);
}

/** {@link judge} of a value written in binary. */
export function judgeBinary(
  constraints: Constraints | undefined,
  value: Binary,
): NumberConstraint | undefined {
  return firstBroken(constraints, value, compareBinary, isBinaryMultiple);
}

function firstBroken<V>(
  constraints: Constraints | undefined,
  value: V,
  compare: (value: V, bound: Written) => number,
  multiple: (value: V, step: Exact) => boolean,
): NumberConstraint | undefined {
  if (constraints === undefined) {
    return undefined;
  }
  const { lower, upper, step } = constraints;
  if (lower !== undefined) {
    const order = compare(value, lower);
    if (constraints.lowerConstraint === 'EXCLUSIVE_MIN' ? order <= 0 : order < 0) {
      return constraints.lowerConstraint;
    }
  }
  if (upper !== undefined) {
    const order = compare(value, upper);
    if (constraints.upperConstraint === 'EXCLUSIVE_MAX' ? order >= 0 : order > 0) {
      return constraints.upperConstraint;
    }
  }
  return step !== undefined && !multiple(value, step) ? 'MULTIPLE_OF' : undefined;
}

/**
 * The first constraint a value that is no number breaks. `NaN` lies within no bound, an infinity
 * lies beyond every bound on its side and within every bound on the other, and none of the three
 * is a multiple.
 */
export function judgeSpecial(
  constraints: Constraints | undefined,
  value: number,
): NumberConstraint | undefined {
  if (constraints === undefined) {
    return undefined;
  }
  if (constraints.lower !== undefined && !(value > 0)) {
    return constraints.lowerConstraint;
  }
  if (constraints.upper !== undefined && !(value < 0)) {
    return constraints.upperConstraint;
  }
  return constraints.step === undefined ? undefined : 'MULTIPLE_OF';
}
