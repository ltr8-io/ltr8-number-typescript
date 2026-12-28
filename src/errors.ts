import type { LengthConstraint } from './length.js';

/**
 * What was wrong with a text refused as a number, the first two and the last two of its form and
 * the other two of its value:
 *
 * - `CHARACTER`: a character no text of the form continues with. Every character before it is
 *   as the grammar requires and this one is not, so a construct whose switch is off is refused
 *   here, at its first character, and so is the digit past a bound on digits. The index is that
 *   character. A rational's denominator of zeros alone is refused at its first character.
 * - `END`: the text ends before its form is complete, every character of it as the grammar
 *   requires: an empty text, `-`, `1.`, `1e+`, `0x`. The index is the end of the text, one past
 *   its last character.
 * - `DECIMAL`: a decimal, written with a point or an exponent, read as an integer: refused unless
 *   the format allows an integral decimal, and then where its value is not an integer (`1.5`,
 *   `1e-1`). The index is the point, or the `e` of the exponent where there is no point.
 * - `SPECIAL_VALUE`: `.nan` or an infinity, under `allowSpecialValues`, read by a format whose
 *   value holds none: an integer, a decimal, a hexadecimal float, a rational and a complex number.
 *   The index is the number's first character.
 * - `NAN`: `.nan`, whole, where `allowSpecialValues` is off; and of a read of a float, a NaN
 *   under a bound or a step, which no bound is true or false of. The index is the number's first
 *   character.
 * - `INFINITY`: `.inf` or `.infinity`, signed as the grammar signs a number, whole, where
 *   `allowSpecialValues` is off. The index is the number's first character, its sign where it has
 *   one.
 *
 * A minor version may add a reason; a caller that matches every reason keeps a default case.
 */
export type NumberSyntaxReason =
  'CHARACTER' | 'END' | 'DECIMAL' | 'SPECIAL_VALUE' | 'NAN' | 'INFINITY';

/**
 * The option of a format that refused a text or the value it writes, named for the option, in
 * the order they are judged: the length, then a size, then `refuseOverflow`, then the lower bound,
 * then the upper, then the step.
 *
 * - `MIN_LENGTH`: the text is shorter than `minLength`, whatever it holds.
 * - `MAX_LENGTH`: the text is longer than `maxLength`, whatever it holds; or, of an integer
 *   format's `read` with `allowIntegralDecimals`, the integer has more digits than that when it is
 *   written out with no exponent, as `1e128` has, where the refusal holds no count.
 * - `SIZE`: of the integer reads, the value is outside the format's `size`.
 * - `REFUSE_OVERFLOW`: of a read of a float, a finite text that rounds to an infinity, which the
 *   format refuses where it reads no infinity or `refuseOverflow` is set.
 * - `MIN`: the value is less than `min`.
 * - `EXCLUSIVE_MIN`: the value is not greater than `exclusiveMin`.
 * - `MAX`: the value is greater than `max`.
 * - `EXCLUSIVE_MAX`: the value is not less than `exclusiveMax`.
 * - `MULTIPLE_OF`: the value is not an integer multiple of `multipleOf`.
 * - `MAX_INTEGER_DIGITS`: of a {@link DecimalWriter}, the value once rounded has more digits before
 *   its point than `maxIntegerDigits`.
 *
 * A minor version may add a constraint; a caller that matches every constraint keeps a default
 * case.
 */
export type NumberConstraint =
  | LengthConstraint
  | 'SIZE'
  | 'REFUSE_OVERFLOW'
  | 'MIN'
  | 'EXCLUSIVE_MIN'
  | 'MAX'
  | 'EXCLUSIVE_MAX'
  | 'MULTIPLE_OF'
  | 'MAX_INTEGER_DIGITS';

/**
 * The limit of a read that refused the value a text writes: a bound of the type read to, which no
 * option sets or moves. A value past one is stored another way, or read by another read.
 *
 * - `EXPONENT`: of a decimal format, of each part of a complex format, and of
 *   `numberFormToDecimal` and `complexFormToComplex`, the value is not zero and the power of ten
 *   of its leading digit is outside IEEE 754 decimal128's, subnormals included: -6,176 to 6,144, so
 *   `1e6145` and `1e-6177` are refused. The bound is the end it is past, -6176 or 6144, and there is
 *   no index.
 * - `RANGE`: an integer past what the read holds: -2^63 to 2^63 - 1 of `readInt64`, 0 to
 *   2^64 - 1 of `readUint64`, and -(2^53 - 1) to 2^53 - 1 of `readSafeInteger`. The bound is the
 *   end it is past, by its sign, and the index is the number's first character.
 *
 * A minor version may add a limit; a caller that matches every limit keeps a default case.
 */
export type NumberLimit = 'EXPONENT' | 'RANGE';

/**
 * Why a format refused to write a value that no text of its form spells:
 *
 * - `WIDTH`: a `number` written by a format of binary32 that holds no binary32 exactly, such as
 *   `0.1`, whose nearest binary32 is another number.
 *
 * A minor version may add a reason; a caller that matches every reason keeps a default case.
 */
export type NumberTextReason = 'WIDTH';

/**
 * Thrown by a read of a grammar or of a format, by default, when the text is not of the form read,
 * or names a value the type read to does not take. {@link reason} and {@link index} say what was
 * wrong and where, and are the same in every port of this library. The message is for reading and
 * may change. It states the reason and the index and holds nothing of the text, so that it is safe
 * to log whatever was read: a caller that shows the text quotes it from its own copy, at the index.
 */
export class NumberSyntaxError extends SyntaxError {
  override readonly name = 'NumberSyntaxError';

  /** Why the text was refused. */
  readonly reason: NumberSyntaxReason;

  /**
   * The index, from 0, the {@link reason} names, in the UTF-16 units of the text as given, counted
   * from its start and not from the start of a range read.
   */
  readonly index: number;

  constructor(reason: NumberSyntaxReason, index: number) {
    super(message(reason, index));
    this.reason = reason;
    this.index = index;
  }
}

/**
 * Thrown by a read of a grammar or of a format, by default, when an option refuses a text or the
 * value it writes: its length, a size, `refuseOverflow`, a bound or the step. It has no index. The
 * message names the option and the figures this error holds, and holds nothing of the text.
 */
export class NumberConstraintError extends RangeError {
  override readonly name = 'NumberConstraintError';

  /** The option that refused the text or its value. */
  readonly constraint: NumberConstraint;

  /**
   * The figure the constraint holds: of `MIN_LENGTH` the `minLength`, of `MAX_LENGTH` the
   * `maxLength`, whether it counted the text's code points or an integer's digits, and of `SIZE`
   * the size's bits, and of `MAX_INTEGER_DIGITS` the writer's `maxIntegerDigits`. Absent for every
   * other constraint.
   */
  declare readonly bound?: number;

  /**
   * Of `MIN_LENGTH` and `MAX_LENGTH`, the length of the text, in code points: of the text read, or
   * of the text a write would have written. Absent for every other constraint, and for the
   * `MAX_LENGTH` of an integer whose text is within the bound and whose value's digits broke it.
   */
  declare readonly count?: number;

  /** Of `SIZE`, whether the size is signed. Absent for every other constraint. */
  declare readonly signed?: boolean;

  constructor(constraint: NumberConstraint, bound?: number, count?: number, signed?: boolean) {
    super(broken(constraint, bound, count, signed));
    this.constraint = constraint;
    if (constraint === 'MIN_LENGTH' || constraint === 'MAX_LENGTH') {
      if (bound !== undefined) {
        this.bound = bound;
      }
      if (count !== undefined) {
        this.count = count;
      }
    } else if (constraint === 'SIZE') {
      if (bound !== undefined) {
        this.bound = bound;
      }
      if (signed !== undefined) {
        this.signed = signed;
      }
    } else if (constraint === 'MAX_INTEGER_DIGITS' && bound !== undefined) {
      this.bound = bound;
    }
  }
}

/**
 * Thrown by a read of a format, or by a conversion of a form, by default, when the value a text
 * writes is past a limit of the read, which no option moves: {@link limit} names it, {@link bound}
 * is the end of it the value is past, and {@link index} is where the number starts where the limit
 * names a place. The message names the limit and its bound, and holds nothing of the text.
 */
export class NumberLimitError extends RangeError {
  override readonly name = 'NumberLimitError';

  /** The limit the value is past. */
  readonly limit: NumberLimit;

  /**
   * The end of the limit the value is past: -6176n or 6144n of `EXPONENT`, and of `RANGE` the
   * least or the greatest integer the read holds, by the value's sign.
   */
  readonly bound: bigint;

  /**
   * The index, from 0, the {@link limit} names, in the UTF-16 units of the text as given: the
   * number's first character, of `RANGE`. Absent where the limit names none, as `EXPONENT` does.
   */
  declare readonly index?: number;

  constructor(limit: NumberLimit, bound: bigint, index?: number) {
    super(past(limit, bound));
    this.limit = limit;
    this.bound = bound;
    if (index !== undefined) {
      this.index = index;
    }
  }
}

/**
 * Thrown by a write of a format, by default, when the value is one no text of its form spells:
 * {@link reason} says why. It holds nothing of the value.
 */
export class NumberTextError extends RangeError {
  override readonly name = 'NumberTextError';

  /** Why no text spells the value. */
  readonly reason: NumberTextReason;

  constructor(reason: NumberTextReason) {
    super(unspelt(reason));
    this.reason = reason;
  }
}

/**
 * Every refusal of a read: a {@link NumberSyntaxError}, a {@link NumberConstraintError} or a
 * {@link NumberLimitError}. A union and not a base class, since each extends the host's own error
 * of its kind; {@link isNumberParserError} stands for catching the base, and `instanceof` of each
 * narrows. A later minor version may add a kind, so a caller keeps a default arm.
 */
export type NumberParserError = NumberSyntaxError | NumberConstraintError | NumberLimitError;

/** Whether `error` is one of the three refusals of a read, {@link NumberParserError}. */
export function isNumberParserError(error: unknown): error is NumberParserError {
  return (
    error instanceof NumberSyntaxError ||
    error instanceof NumberConstraintError ||
    error instanceof NumberLimitError
  );
}

function broken(
  constraint: NumberConstraint,
  bound: number | undefined,
  count: number | undefined,
  signed: boolean | undefined,
): string {
  switch (constraint) {
    case 'MIN_LENGTH':
      return bound === undefined
        ? 'the text is shorter than minLength'
        : `the text is shorter than minLength, ${String(bound)} code points`;
    case 'MAX_LENGTH':
      if (bound === undefined) {
        return 'the text is longer than maxLength';
      }
      return count === undefined
        ? `the text is a number of more digits than maxLength, ${String(bound)}`
        : `the text is longer than maxLength, ${String(bound)} code points`;
    case 'SIZE':
      return bound === undefined
        ? 'the value is outside the size'
        : `the value is outside the ${signed === true ? 'signed' : 'unsigned'} size of ${String(bound)} bits`;
    case 'REFUSE_OVERFLOW':
      return 'the value rounds to an infinity, which the format refuses';
    case 'MIN':
      return 'the value is less than min';
    case 'EXCLUSIVE_MIN':
      return 'the value is not greater than exclusiveMin';
    case 'MAX':
      return 'the value is greater than max';
    case 'EXCLUSIVE_MAX':
      return 'the value is not less than exclusiveMax';
    case 'MULTIPLE_OF':
      return 'the value is not a multiple of multipleOf';
    case 'MAX_INTEGER_DIGITS':
      return bound === undefined
        ? 'the value has more digits before its point than maxIntegerDigits'
        : `the value has more digits before its point than maxIntegerDigits, ${String(bound)}`;
  }
}

function past(limit: NumberLimit, bound: bigint): string {
  // The least end of a range is never above 0, and its greatest is above 0: an unsigned read's
  // least is 0.
  const [side, end] = bound <= 0n ? ['less', 'least'] : ['greater', 'greatest'];
  return limit === 'EXPONENT'
    ? `the power of ten of the value's leading digit is ${side} than ${String(bound)}, ` +
        `the ${end} decimal128 holds`
    : `the integer is ${side} than ${String(bound)}, the ${end} the read holds`;
}

function unspelt(reason: NumberTextReason): string {
  const messages: Readonly<Record<NumberTextReason, string>> = {
    WIDTH: 'the number is no binary32, which the format writes',
  };
  return messages[reason];
}

function message(reason: NumberSyntaxReason, index: number): string {
  switch (reason) {
    case 'CHARACTER':
      return `the text has a character out of place at index ${String(index)}`;
    case 'END':
      return `the text ends at index ${String(index)} before its form is complete`;
    case 'DECIMAL':
      return `the text is written as a decimal, at index ${String(index)}, where an integer is read`;
    case 'SPECIAL_VALUE':
      return 'the text is a special value, which the target does not hold';
    case 'NAN':
      return 'the text is a NaN, which the read does not take';
    case 'INFINITY':
      return 'the text is an infinity, which the read does not take';
  }
}
