import {
  brokenLengthText,
  countedOf,
  type LengthConstraint,
  type LengthCounted,
} from './length.js';

/**
 * What was wrong with a text refused as a number, the first two of its form and the other two of
 * its value:
 *
 * - `CHARACTER`: a character no text of the form continues with. Every character before it is
 *   as the grammar requires and this one is not, so a construct whose switch is off is refused
 *   here, at its first character. The index is that character.
 * - `END`: the text ends before its form is complete, every character of it as the grammar
 *   requires: an empty text, `-`, `1.`, `1e+`, `0x`. The index is the end of the text, one past
 *   its last character.
 * - `DECIMAL`: a decimal, written with a point or an exponent, read as an integer: refused unless
 *   the parser allows an integral decimal, and then where its value is not an integer (`1.5`,
 *   `1e-1`). The index is the point, or the `e` of the exponent where there is no point.
 * - `SPECIAL_VALUE`: `.nan` or an infinity read to a target that has none. The index is 0, the
 *   first character of the number.
 *
 * A grammar refuses with the first two only; the other two are a parser's.
 *
 * A minor version may add a reason; a caller that matches every reason keeps a default case.
 */
export type NumberSyntaxReason = 'CHARACTER' | 'END' | 'DECIMAL' | 'SPECIAL_VALUE';

/**
 * The option of a grammar or of a parser that refused a text or the value it writes, in the order
 * they are judged: the length, then `refuseOverflow`, then the lower bound, then the upper, then
 * the step. A decimal's exponent, a limit, is judged where `refuseOverflow` is.
 *
 * - `MIN_LENGTH`: the text is shorter than the grammar's `minLength`, whatever it holds.
 * - `MAX_LENGTH`: the text is longer than the grammar's `maxLength`, whatever it holds; or, of
 *   `parseBigInt` with `allowIntegralDecimals`, the integer has more digits than that when it is
 *   written out with no exponent, as `1e128` has.
 * - `REFUSE_OVERFLOW`: of the four reads of a float, a finite text that rounds to an infinity,
 *   which the parser's `refuseOverflow` refuses.
 * - `MIN`: the value is less than `min`.
 * - `EXCLUSIVE_MIN`: the value is not greater than `exclusiveMin`.
 * - `MAX`: the value is greater than `max`.
 * - `EXCLUSIVE_MAX`: the value is not less than `exclusiveMax`.
 * - `MULTIPLE_OF`: the value is not an integer multiple of `multipleOf`.
 *
 * A minor version may add a constraint;
 * a caller that matches every constraint keeps a default case.
 */
export type NumberConstraint =
  | LengthConstraint
  | 'REFUSE_OVERFLOW'
  | 'MIN'
  | 'EXCLUSIVE_MIN'
  | 'MAX'
  | 'EXCLUSIVE_MAX'
  | 'MULTIPLE_OF';

/**
 * The limit of a read that refused the value a text writes: a bound of the target, which no option
 * sets or moves. A value past one is stored another way, or read by another read.
 *
 * - `EXPONENT`: of `parseDecimal`, and of `numberFormToDecimal` and `complexFormToComplex`, the
 *   value is not zero and the power of ten of its leading digit is outside IEEE 754 decimal128's,
 *   subnormals included: -6,176 to 6,144, so `1e6145` and `1e-6177` are refused. The bound is the
 *   end it is past, -6176 or 6144, and there is no index.
 * - `RANGE`: an integer past what the target holds: -2^63 to 2^63 - 1 of `parseInt64`, and
 *   -(2^53 - 1) to 2^53 - 1 of `parseSafeInteger`. The bound is the end it is past, by its sign,
 *   and the index is 0, the first character of the number.
 *
 * A minor version may add a limit; a caller that matches every limit keeps a default case.
 */
export type NumberLimit = 'EXPONENT' | 'RANGE';

/**
 * Why and where a text is refused as a number, as data: what a grammar's or a parser's
 * `...Refusal` answers and a {@link NumberSyntaxError} states.
 */
export interface NumberSyntaxRefusal {
  /** Why the text was refused. */
  readonly reason: NumberSyntaxReason;
  /**
   * The index, from 0, the {@link reason} names, in the UTF-16 units of the text read. Every
   * reason names one.
   */
  readonly index: number;
}

/**
 * The option that refused a text or the value it writes, as data: what a
 * {@link NumberConstraintError} states. It has no index.
 */
export interface NumberConstraintRefusal {
  /** The option that refused the text or its value. */
  readonly constraint: NumberConstraint;
  /**
   * The figure a length was held to: the `minLength` of `MIN_LENGTH`, and the `maxLength` of
   * `MAX_LENGTH`, whether it counted the text's code points or an integer's digits. Absent for
   * every other constraint.
   */
  readonly bound?: number;
}

/**
 * The limit that refused the value a text writes, as data: what a {@link NumberLimitError}
 * states.
 */
export interface NumberLimitRefusal {
  /** The limit the value is past. */
  readonly limit: NumberLimit;
  /**
   * The end of the limit the value is past: -6176n or 6144n of `EXPONENT`, and of `RANGE` the
   * least or the greatest integer the target holds, by the value's sign.
   */
  readonly bound: bigint;
  /**
   * The index, from 0, the {@link limit} names, in the UTF-16 units of the text read: 0, the
   * first character of the number, of `RANGE`. Absent where the limit names none, as `EXPONENT`
   * does.
   */
  readonly index?: number;
}

/**
 * Why a grammar or a parser refused a text, as data: `'reason' in refusal` where the text is not
 * of the form or names a value the target of the read does not take, `'constraint' in refusal`
 * where an option refused it, and `'limit' in refusal` where its value is past a limit of the read
 * that no option moves. A text past `maxLength` is one an option refused, so it is told apart from
 * one that is no number.
 *
 * A minor version may add a kind of refusal; a caller that matches every kind keeps a default case.
 */
export type NumberRefusal = NumberSyntaxRefusal | NumberConstraintRefusal | NumberLimitRefusal;

/**
 * Thrown by a `parse...` or a `scan` of a grammar, or a `parse...` of a parser, when the text is
 * not of the form read, or names a value the target of the read does not take. {@link reason} and
 * {@link index} say what was wrong and where, and are the same in every port of this library. The
 * message is for reading and may change. It states the reason and the index and holds nothing of
 * the text, so that it is safe to log whatever was read: a caller that shows the text quotes it
 * itself, as ltr8-unicode-units' `quote` does.
 */
export class NumberSyntaxError extends SyntaxError {
  override readonly name = 'NumberSyntaxError';

  /** Why the text was refused. */
  readonly reason: NumberSyntaxReason;

  /**
   * The index, from 0, the {@link reason} names: what `String.prototype.charAt` takes, an index
   * into the UTF-16 units of the text read. Every reason names one. Where the text was read from
   * its start every character before the index is ASCII, so it is the same number counted in code
   * points or in UTF-8 octets; a `scan` from a place in a larger text counts what stands before it
   * too, which may be anything.
   */
  readonly index: number;

  constructor(reason: NumberSyntaxReason, index: number) {
    super(message(reason, index));
    this.reason = reason;
    this.index = index;
  }
}

/**
 * Thrown by a `parse...` of a grammar or of a parser when an option refuses the text for its
 * length, and by one of a parser when an option refuses the value: a different class from
 * {@link NumberSyntaxError}, so that a text that is no number and one the options decline are told
 * apart. {@link constraint} names the option. The message is for reading and may change. It states
 * the option, and the bound of one on a length, and holds nothing of the text or of the value it
 * writes, as a {@link NumberSyntaxError}'s does.
 */
export class NumberConstraintError extends RangeError {
  override readonly name = 'NumberConstraintError';

  /** The option that refused the text or its value. */
  readonly constraint: NumberConstraint;

  /**
   * The figure a length was held to: the `minLength` of `MIN_LENGTH`, and the `maxLength` of
   * `MAX_LENGTH`. Absent for every other constraint.
   */
  declare readonly bound?: number;

  /**
   * `bound` is the value of an option on a length, which the message states, and is kept of
   * `MIN_LENGTH` and `MAX_LENGTH` alone. `counted` says what `MAX_LENGTH` counted: the text's code
   * points, or the digits of an integer written out.
   */
  constructor(
    constraint: NumberConstraint,
    bound?: number,
    counted: LengthCounted = 'CODE_POINTS',
  ) {
    super(broken(constraint, bound, counted));
    this.constraint = constraint;
    if (bound !== undefined && (constraint === 'MIN_LENGTH' || constraint === 'MAX_LENGTH')) {
      this.bound = bound;
    }
  }
}

/**
 * Thrown by a `parse...` of a parser, or by `numberFormToDecimal` and `complexFormToComplex`, when
 * the value a text or a form writes is past a limit of the read, one no option sets or moves: a
 * different class from {@link NumberConstraintError}, so that a value the caller's options decline
 * and one the read cannot hold are told apart. {@link limit} names it, {@link bound} is the end of
 * it the value is past, and {@link index} is where, where it names a place. The message is for
 * reading and may change. It states the limit and its bound, and holds nothing of the text or of
 * the value it writes, as a {@link NumberSyntaxError}'s does.
 */
export class NumberLimitError extends RangeError {
  override readonly name = 'NumberLimitError';

  /** The limit the value is past. */
  readonly limit: NumberLimit;

  /**
   * The end of the limit the value is past: -6176n or 6144n of `EXPONENT`, and of `RANGE` the
   * least or the greatest integer the target holds, by the value's sign.
   */
  readonly bound: bigint;

  /**
   * The index, from 0, the {@link limit} names, in the UTF-16 units of the text read: 0, the
   * first character of the number, of `RANGE`. Absent where the limit names none, as `EXPONENT`
   * does.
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
 * Every error a read of a grammar or of a parser refuses a text with: a {@link NumberSyntaxError},
 * a {@link NumberConstraintError} or a {@link NumberLimitError}. `instanceof` tells them apart.
 *
 * A minor version may add a kind of refusal; a caller that matches every kind keeps a default case.
 */
export type NumberParserError = NumberSyntaxError | NumberConstraintError | NumberLimitError;

/**
 * Whether `error` is a refusal of a read of this library, of any kind: what catching a base class
 * of the three is elsewhere.
 */
export function isNumberParserError(error: unknown): error is NumberParserError {
  return (
    error instanceof NumberSyntaxError ||
    error instanceof NumberConstraintError ||
    error instanceof NumberLimitError
  );
}

/**
 * The error a read of `text` throws for `refusal`, so that what is thrown and what is answered as
 * data are one: a length states what it counted, the text's code points or an integer's digits.
 */
export function refusalError(refusal: NumberRefusal, text: string): NumberParserError {
  if ('reason' in refusal) {
    return new NumberSyntaxError(refusal.reason, refusal.index);
  }
  if ('limit' in refusal) {
    return new NumberLimitError(refusal.limit, refusal.bound, refusal.index);
  }
  const { constraint, bound } = refusal;
  return new NumberConstraintError(constraint, bound, countedOf(text, constraint, bound));
}

function broken(
  constraint: NumberConstraint,
  bound: number | undefined,
  counted: LengthCounted,
): string {
  switch (constraint) {
    case 'MIN_LENGTH':
    case 'MAX_LENGTH':
      return brokenLengthText(constraint, bound, counted);
    case 'REFUSE_OVERFLOW':
      return 'the value rounds to an infinity, which refuseOverflow refuses';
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
  }
}

function past(limit: NumberLimit, bound: bigint): string {
  const [side, end] = bound < 0n ? ['less', 'least'] : ['greater', 'greatest'];
  return limit === 'EXPONENT'
    ? `the power of ten of the value's leading digit is ${side} than ${String(bound)}, ` +
        `the ${end} decimal128 holds`
    : `the integer is ${side} than ${String(bound)}, the ${end} the target holds`;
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
  }
}
