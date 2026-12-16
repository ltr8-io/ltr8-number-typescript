import { OUTSIDE_DECIMAL128 } from './decimal.js';
import { brokenLengthText, type LengthConstraint } from './length.js';

/**
 * What was wrong with a text refused as a number, the first two of its form and the other three
 * of its value:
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
 * - `RANGE`: a value the target does not hold: an integer past it, or, with `refuseOverflow`, a
 *   finite number that rounds to an infinity. The index is 0, the first character of the number.
 *
 * A grammar refuses with the first two only; the other three are a parser's.
 *
 * A minor version may add a reason; a caller that matches every reason keeps a default case.
 */
export type NumberSyntaxReason = 'CHARACTER' | 'END' | 'DECIMAL' | 'SPECIAL_VALUE' | 'RANGE';

/**
 * The option of a grammar or of a parser, or the limit of a read, that refused a text or the value
 * it writes, in the order they are judged: the length, then a decimal's exponent, then the lower
 * bound, then the upper, then the step.
 *
 * - `MIN_LENGTH`: the text is shorter than the grammar's `minLength`, whatever it holds.
 * - `MAX_LENGTH`: the text is longer than the grammar's `maxLength`, whatever it holds; or, of
 *   `parseBigInt` with `allowIntegralDecimals`, the integer has more digits than that when it is
 *   written out with no exponent, as `1e128` has.
 * - `EXPONENT`: of `parseDecimal`, the value is not zero and the power of ten of its leading digit
 *   is outside IEEE 754 decimal128's, subnormals included: -6,176 to 6,144, so `1e6145` and
 *   `1e-6177` are refused. It is a limit of the library, which no option sets or changes.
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
  LengthConstraint | 'EXPONENT' | 'MIN' | 'EXCLUSIVE_MIN' | 'MAX' | 'EXCLUSIVE_MAX' | 'MULTIPLE_OF';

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
}

/**
 * Why a grammar or a parser refused a text, as data: `'reason' in refusal` where the text is not
 * of the form or names a value the target of the read does not hold, `'constraint' in refusal`
 * where an option refused it. A text past `maxLength` is one an option refused, so it is told
 * apart from one that is no number.
 */
export type NumberRefusal = NumberSyntaxRefusal | NumberConstraintRefusal;

/**
 * Thrown by a `parse...` or a `scan` of a grammar, or a `parse...` of a parser, when the text is
 * not of the form read, or names a value the target of the read does not hold. {@link reason} and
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
 * the option, and the limit of one on a length, and holds nothing of the text or of the value it
 * writes, as a {@link NumberSyntaxError}'s does.
 */
export class NumberConstraintError extends RangeError {
  override readonly name = 'NumberConstraintError';

  /** The option that refused the text or its value. */
  readonly constraint: NumberConstraint;

  /**
   * `limit` is the value of an option on a length, which the message states. `counted` says what
   * `MAX_LENGTH` counted: the text's code points, or the digits of an integer written out.
   */
  constructor(
    constraint: NumberConstraint,
    limit?: number,
    counted: 'CODE_POINTS' | 'DIGITS' = 'CODE_POINTS',
  ) {
    super(broken(constraint, limit, counted));
    this.constraint = constraint;
  }
}

function broken(
  constraint: NumberConstraint,
  limit: number | undefined,
  counted: 'CODE_POINTS' | 'DIGITS',
): string {
  switch (constraint) {
    case 'MIN_LENGTH':
    case 'MAX_LENGTH':
      return brokenLengthText(constraint, limit, counted);
    case 'EXPONENT':
      return OUTSIDE_DECIMAL128;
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
    case 'RANGE':
      return 'the text is outside the range the target holds';
  }
}
