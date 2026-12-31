import {
  BOUNDS,
  constraintsOf,
  heldBounds,
  heldSize,
  heldViolations,
  judge,
  statedBounds,
  type IntegerSize,
  type NumberConstraintOptions,
} from './constraints.js';
import type { Decimal } from './decimal.js';
import {
  NumberConstraintError,
  NumberLimitError,
  NumberSyntaxError,
  type NumberConstraint,
  type NumberLimit,
  type NumberSyntaxReason,
} from './errors.js';
import { exactOf, writtenOf } from './exact.js';
import {
  admitted,
  counted,
  isFault,
  judgedWrite,
  readsOf,
  settledRefusal,
  syntaxFault,
  type Fault,
  type Unwritten,
} from './format.js';
import type { LengthConstraint } from './length.js';
import {
  copied,
  GRAMMAR_OPTIONS,
  settledGrammar,
  type NumberGrammarOptions,
  type ResolvedNumberGrammarOptions,
} from './options.js';
import { judgedNumber } from './reading.js';
import { decimalOf, spellDecimal } from './spell.js';
import { decimalWithin, numberFormToBigInt } from './values.js';

/** A bound or the step of a decimal format: an exact decimal, or an integer. */
export type DecimalBound = Decimal | bigint;

/**
 * The options of a decimal format: the grammar's ({@link NumberGrammarOptions}), and
 *
 * - `size`: a size of an integer, which a decimal format takes and reads as with none; it makes
 *   no format where the bounds and it cannot hold together, as of an integer format.
 * - `min`, `exclusiveMin`, `max`, `exclusiveMax` and `multipleOf`: the values admitted, each an
 *   exact decimal or an integer, judged against the exact value read.
 * - `readRefusal` and `writeRefusal`: what a read and a write refuse with, the library's own
 *   errors unless given.
 */
export interface DecimalFormatOptions
  extends NumberGrammarOptions, NumberConstraintOptions<DecimalBound> {
  readonly size?: IntegerSize;
  readonly readRefusal?: DecimalReadRefusal;
  readonly writeRefusal?: DecimalWriteRefusal;
}

/** A decimal format's options as they hold: the grammar's, and the size and each bound set. */
export interface ResolvedDecimalFormatOptions
  extends ResolvedNumberGrammarOptions, NumberConstraintOptions<DecimalBound> {
  readonly size?: IntegerSize;
}

/**
 * What a read of a decimal format refuses with: each method answers the error the read throws,
 * handed the text the read was given, the range read, the format, and why. The library's own,
 * {@link DECIMAL_READ_REFUSAL}, answers its errors, which hold nothing of the text.
 */
export interface DecimalReadRefusal {
  /** The text is no decimal of the format: why, and where in the text as given. */
  syntax(
    text: string,
    from: number,
    to: number,
    format: DecimalFormat,
    reason: NumberSyntaxReason,
    index: number,
  ): Error;
  /** The text is of a length the format refuses: the option, its length and the bound. */
  length(
    text: string,
    from: number,
    to: number,
    format: DecimalFormat,
    constraint: LengthConstraint,
    count: number,
    bound: number,
  ): Error;
  /** The value breaks a bound or the step, handed as the format's options hold it. */
  bound(
    text: string,
    from: number,
    to: number,
    format: DecimalFormat,
    constraint: NumberConstraint,
    bound: DecimalBound,
  ): Error;
  /**
   * The value's exponent is past decimal128's: `EXPONENT`, the end it is past, and the index the
   * limit names, from the start of the text as given; `undefined`, since `EXPONENT` names no place.
   */
  limit(
    text: string,
    from: number,
    to: number,
    format: DecimalFormat,
    limit: NumberLimit,
    bound: bigint,
    index: number | undefined,
  ): Error;
}

/**
 * What a write of a decimal format refuses with: each method answers the error the write throws,
 * handed the text the write was given or would have written, never the value.
 */
export interface DecimalWriteRefusal {
  /** The text is no decimal of the format, as its read refuses it. */
  syntax(text: string, format: DecimalFormat, reason: NumberSyntaxReason, index: number): Error;
  /** The text is of a length the format refuses: the option, its length and the bound. */
  length(format: DecimalFormat, constraint: LengthConstraint, count: number, bound: number): Error;
  /** The value breaks a bound or the step. */
  bound(
    text: string,
    format: DecimalFormat,
    constraint: NumberConstraint,
    bound: DecimalBound,
  ): Error;
  /**
   * The value's exponent is past decimal128's: `EXPONENT`, the end it is past, and the index the
   * limit names in the text handed; `undefined`, since `EXPONENT` names no place.
   */
  limit(
    text: string,
    format: DecimalFormat,
    limit: NumberLimit,
    bound: bigint,
    index: number | undefined,
  ): Error;
}

/**
 * Reads the text of a decimal under one set of options to its exact value, with its digits as
 * written, and writes one: an immutable object of functions, which may be called apart from it.
 * `1.50` is 150 and -2, `1e3` is 1 and 3, an integer of any radix has exponent 0, and a zero has no
 * power of ten above 0 and none below -6,176. A read refuses for the length, then the form, then
 * `SPECIAL_VALUE` for a special value; then the limit `EXPONENT` where the value's leading digit
 * is outside decimal128's exponents, -6,176 to 6,144, judged from the digits and the exponent
 * before the value is made; then the lower bound, the upper and the step, each exactly.
 *
 * A write writes the General Decimal Arithmetic's scientific string, with a lowercase `e` and a
 * sign on every exponent, its scale kept: 1 and 3 is `1e+3`, 123 and -9 `1.23e-7`, 10000 and -2
 * `100.00`. Under `refuseExponent` it is plain at every exponent: 1 and 3 is `1000`. A zero of a
 * power of ten above 0 is written `0`, and one below the clamp at it, `0e-6176`. It refuses where
 * the read of that text would refuse, for the same reason and figures.
 */
export interface DecimalFormat {
  /** The options as they hold, a frozen copy. */
  readonly options: ResolvedDecimalFormatOptions;

  /** The decimal the range of `text` names, exactly. */
  readonly read: (text: string, from?: number, to?: number) => Decimal;
  /** The decimal the range of `text` names, or `undefined`. */
  readonly tryRead: (text: string, from?: number, to?: number) => Decimal | undefined;
  /** The range of `text` as given, where {@link read} reads it. */
  readonly readString: (text: string, from?: number, to?: number) => string;
  /** The range of `text` as given, where {@link read} reads it, or `undefined`. */
  readonly tryReadString: (text: string, from?: number, to?: number) => string | undefined;
  /** Whether {@link read} reads the range of `text`. */
  readonly isValid: (text: string, from?: number, to?: number) => boolean;

  /**
   * The text of a decimal, which reads back to the same `unscaled` and `exponent`, but for a zero
   * no read gives and a power of ten above 0 under `refuseExponent`.
   *
   * @throws TypeError if `value` is not a decimal: a `bigint` and an exponent that is a safe
   *   integer
   */
  readonly write: (value: Decimal) => string;
  /** `text` as given, where {@link read} reads it. */
  readonly writeString: (text: string) => string;
  /** Whether {@link write} writes `value`. It never throws for the value it is given. */
  readonly isWritable: (value: Decimal) => boolean;
  /** Whether {@link writeString} writes `text`, as {@link isValid} answers. */
  readonly isWritableString: (text: string) => boolean;
}

/** The library's read refusal of a decimal format: its own errors. */
export const DECIMAL_READ_REFUSAL: DecimalReadRefusal = Object.freeze({
  syntax: (
    _text: string,
    _from: number,
    _to: number,
    _format: DecimalFormat,
    reason: NumberSyntaxReason,
    index: number,
  ) => new NumberSyntaxError(reason, index),
  length: (
    _text: string,
    _from: number,
    _to: number,
    _format: DecimalFormat,
    constraint: LengthConstraint,
    count: number,
    bound: number,
  ) => new NumberConstraintError(constraint, bound, count),
  bound: (
    _text: string,
    _from: number,
    _to: number,
    _format: DecimalFormat,
    constraint: NumberConstraint,
  ) => new NumberConstraintError(constraint),
  limit: (
    _text: string,
    _from: number,
    _to: number,
    _format: DecimalFormat,
    limit: NumberLimit,
    bound: bigint,
    index: number | undefined,
  ) => new NumberLimitError(limit, bound, index),
});

/** The library's write refusal of a decimal format: its own errors. */
export const DECIMAL_WRITE_REFUSAL: DecimalWriteRefusal = Object.freeze({
  syntax: (_text: string, _format: DecimalFormat, reason: NumberSyntaxReason, index: number) =>
    new NumberSyntaxError(reason, index),
  length: (_format: DecimalFormat, constraint: LengthConstraint, count: number, bound: number) =>
    new NumberConstraintError(constraint, bound, count),
  bound: (_text: string, _format: DecimalFormat, constraint: NumberConstraint) =>
    new NumberConstraintError(constraint),
  limit: (
    _text: string,
    _format: DecimalFormat,
    limit: NumberLimit,
    bound: bigint,
    index: number | undefined,
  ) => new NumberLimitError(limit, bound, index),
});

const OPTIONS = Object.freeze([
  ...GRAMMAR_OPTIONS,
  'size',
  ...BOUNDS,
  'readRefusal',
  'writeRefusal',
] as const);

/**
 * Makes a decimal format of the options given, each read once into a copy: every switch off, and
 * no size, bound or step that is not given.
 *
 * @throws RangeError if a length or a bound on digits is out of its range, the size's bits are
 *   outside 1 to 3,401, or the bounds, the step and the size cannot hold together, in the words of
 *   the first of `numberOptionViolations`
 * @throws TypeError if `options` is not an object, gives an option this format does not take, a
 *   `width` among them, an option is of the wrong type, or a refusal is not an object of the
 *   methods its interface names
 */
export function decimalFormat(options: DecimalFormatOptions = {}): DecimalFormat {
  const copy = copied(options, OPTIONS);
  const { settings, stated } = settledGrammar(copy);
  const size = heldSize(copy.size);
  const bounds = heldBounds(copy, false);
  const first = heldViolations(bounds, size, undefined)[0];
  if (first !== undefined) {
    throw new RangeError(first.message);
  }
  const readRefusal = settledRefusal<DecimalReadRefusal>(
    copy.readRefusal,
    'readRefusal',
    ['syntax', 'length', 'bound', 'limit'],
    DECIMAL_READ_REFUSAL,
  );
  const writeRefusal = settledRefusal<DecimalWriteRefusal>(
    copy.writeRefusal,
    'writeRefusal',
    ['syntax', 'length', 'bound', 'limit'],
    DECIMAL_WRITE_REFUSAL,
  );
  const constraints = constraintsOf(bounds);
  const resolved: ResolvedDecimalFormatOptions = Object.freeze({
    ...stated,
    ...(size === undefined ? {} : { size }),
    ...(statedBounds(bounds) as NumberConstraintOptions<DecimalBound>),
  });

  const judged = (text: string): Decimal | Fault => {
    const form = judgedNumber(text, settings);
    if (isFault(form)) {
      return form;
    }
    let value: Decimal;
    switch (form.kind) {
      case 'SPECIAL_VALUE':
        return syntaxFault('SPECIAL_VALUE', 0);
      case 'FLOAT':
      case 'INTEGER': {
        const read = decimalWithin(form);
        if (typeof read === 'bigint') {
          return { fault: 'LIMIT', limit: 'EXPONENT', bound: read, index: undefined };
        }
        value = read;
        break;
      }
      case 'BASED_INTEGER':
        value = Object.freeze({ unscaled: numberFormToBigInt(form), exponent: 0 });
        break;
    }
    const broken = judge(constraints, writtenOf(exactOf(value)));
    return broken === undefined
      ? value
      : { fault: 'BOUND', constraint: broken.constraint, bound: broken.bound };
  };

  const decimals = readsOf(judged, (text, from, to, fault): Error => {
    switch (fault.fault) {
      case 'SYNTAX':
        return readRefusal.syntax(text, from, to, format, fault.reason, fault.index + from);
      case 'LENGTH':
        return readRefusal.length(
          text,
          from,
          to,
          format,
          fault.constraint,
          counted(fault.count),
          fault.bound,
        );
      case 'BOUND':
        return readRefusal.bound(
          text,
          from,
          to,
          format,
          fault.constraint,
          fault.bound as DecimalBound,
        );
      case 'LIMIT':
        return readRefusal.limit(
          text,
          from,
          to,
          format,
          fault.limit,
          fault.bound,
          fault.index === undefined ? undefined : fault.index + from,
        );
      default:
        throw new Error('a decimal format refuses for no size and no constraint without a figure');
    }
  });

  const refuseWrite = (text: string, fault: Fault): Error => {
    switch (fault.fault) {
      case 'SYNTAX':
        return writeRefusal.syntax(text, format, fault.reason, fault.index);
      case 'LENGTH':
        return writeRefusal.length(format, fault.constraint, counted(fault.count), fault.bound);
      case 'BOUND':
        return writeRefusal.bound(text, format, fault.constraint, fault.bound as DecimalBound);
      case 'LIMIT':
        return writeRefusal.limit(text, format, fault.limit, fault.bound, fault.index);
      default:
        throw new Error('a decimal format refuses for no size and no constraint without a figure');
    }
  };

  /** The text of a write of `value`, or its refusal. */
  const writing = (held: Decimal): string | Unwritten =>
    judgedWrite(spellDecimal(held, settings.refuseExponent), judged, settings.maxLength);

  const format: DecimalFormat = Object.freeze({
    options: resolved,
    read: decimals.judged,
    tryRead: decimals.quiet,
    readString: decimals.readString,
    tryReadString: decimals.tryReadString,
    isValid: decimals.isValid,
    write: (value: Decimal): string => {
      const held = decimalOf(value);
      if (held === undefined) {
        throw new TypeError(
          'value must be a decimal: a bigint and an exponent that is a safe integer',
        );
      }
      const answer = writing(held);
      if (typeof answer !== 'string') {
        throw refuseWrite(answer.text, answer.fault);
      }
      return answer;
    },
    writeString: (text: string): string => {
      if (typeof text !== 'string') {
        throw new TypeError('text must be a string');
      }
      return admitted(text, judged, refuseWrite);
    },
    isWritable: (value: Decimal): boolean => {
      const held = decimalOf(value);
      return held !== undefined && typeof writing(held) === 'string';
    },
    isWritableString: (text: string): boolean => decimals.isValid(text),
  });
  return format;
}

/** The decimal format of no option: by the family's rule, RFC 8259's reading. */
export const STANDARD_DECIMAL_FORMAT: DecimalFormat = decimalFormat();
