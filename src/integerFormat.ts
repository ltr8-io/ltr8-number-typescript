import {
  BOUNDS,
  constraintsOf,
  heldBounds,
  heldSize,
  heldViolations,
  judge,
  sizeRange,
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
import { writtenOf } from './exact.js';
import {
  admitted,
  isFault,
  judgedWrite,
  readsOf,
  settledRefusal,
  syntaxFault,
  type Fault,
} from './format.js';
import type { LengthConstraint } from './length.js';
import {
  copied,
  GRAMMAR_OPTIONS,
  settledGrammar,
  switched,
  type NumberGrammarOptions,
  type ResolvedNumberGrammarOptions,
} from './options.js';
import { judgedNumber } from './reading.js';
import { spellInteger } from './spell.js';
import { numberFormToBigInt, writtenForm } from './values.js';

/** A bound or the step of an integer format: an exact decimal, or an integer. */
export type IntegerBound = Decimal | bigint;

/**
 * The options of an integer format: the grammar's ({@link NumberGrammarOptions}), and
 *
 * - `allowIntegralDecimals`: whether a decimal whose value is an integer, `1.0`, `1e3` or
 *   `100e-2`, is read as that integer, `1.5` refused still. Off unless given as `true`, and then
 *   every decimal is refused `DECIMAL`, whatever its value.
 * - `size`: the size of an integer, {@link IntegerSize}, unset unless given.
 * - `min`, `exclusiveMin`, `max`, `exclusiveMax` and `multipleOf`: the values admitted, each an
 *   exact decimal or an integer, judged against the exact value read.
 * - `readRefusal` and `writeRefusal`: what a read and a write refuse with, the library's own
 *   errors unless given.
 */
export interface IntegerFormatOptions
  extends NumberGrammarOptions, NumberConstraintOptions<IntegerBound> {
  readonly allowIntegralDecimals?: boolean;
  readonly size?: IntegerSize;
  readonly readRefusal?: IntegerReadRefusal;
  readonly writeRefusal?: IntegerWriteRefusal;
}

/**
 * An integer format's options as they hold: the grammar's, `allowIntegralDecimals`, and the size
 * and each bound where it is set, each as given; no refusal.
 */
export interface ResolvedIntegerFormatOptions
  extends ResolvedNumberGrammarOptions, NumberConstraintOptions<IntegerBound> {
  readonly allowIntegralDecimals: boolean;
  readonly size?: IntegerSize;
}

/**
 * What a read of an integer format refuses with: each method answers the error the read throws,
 * handed the text the read was given, the range read, the format, and why. The library's own,
 * {@link INTEGER_READ_REFUSAL}, answers its errors, which hold nothing of the text.
 */
export interface IntegerReadRefusal {
  /** The text is no integer of the format: why, and where in the text as given. */
  syntax(
    text: string,
    from: number,
    to: number,
    format: IntegerFormat,
    reason: NumberSyntaxReason,
    index: number,
  ): Error;
  /**
   * The text is of a length the format refuses: the option, the text's length in code points,
   * and the bound. Of `read`'s `MAX_LENGTH` where the value's digits broke the bound and the text
   * did not, the count is `undefined`.
   */
  length(
    text: string,
    from: number,
    to: number,
    format: IntegerFormat,
    constraint: LengthConstraint,
    count: number | undefined,
    bound: number,
  ): Error;
  /** The value is outside the format's size. */
  size(text: string, from: number, to: number, format: IntegerFormat, size: IntegerSize): Error;
  /** The value breaks a bound or the step, handed as the format's options hold it. */
  bound(
    text: string,
    from: number,
    to: number,
    format: IntegerFormat,
    constraint: NumberConstraint,
    bound: IntegerBound,
  ): Error;
  /** The value is past what the read holds: `RANGE`, its end, and the number's first character. */
  limit(
    text: string,
    from: number,
    to: number,
    format: IntegerFormat,
    limit: NumberLimit,
    bound: bigint,
    index: number,
  ): Error;
}

/**
 * What a write of an integer format refuses with: each method answers the error the write throws,
 * handed the text the write was given or would have written, never the value.
 */
export interface IntegerWriteRefusal {
  /** The text is no integer of the format, as its read refuses it. */
  syntax(text: string, format: IntegerFormat, reason: NumberSyntaxReason, index: number): Error;
  /** The text is of a length the format refuses: the option, its length and the bound. */
  length(
    format: IntegerFormat,
    constraint: LengthConstraint,
    count: number | undefined,
    bound: number,
  ): Error;
  /** The value is outside the format's size. */
  size(text: string, format: IntegerFormat, size: IntegerSize): Error;
  /** The value breaks a bound or the step. */
  bound(
    text: string,
    format: IntegerFormat,
    constraint: NumberConstraint,
    bound: IntegerBound,
  ): Error;
}

/**
 * Reads the text of an integer under one set of options, and writes one: an immutable object of
 * functions, which may be called apart from it. Every read first reads the text as the grammar's
 * `number`, and refuses it for its length, then for its form; then it refuses, in this order:
 *
 * 1. `SPECIAL_VALUE` at the number's start, for a special value the grammar reads.
 * 2. `DECIMAL` at the point, or at the exponent's letter where there is none, for a decimal; with
 *    `allowIntegralDecimals`, only where its value has a fraction.
 * 3. `SIZE`, for a value outside the size.
 * 4. Of `read`, `MAX_LENGTH` with no count where a decimal is an integer of more digits than
 *    `maxLength` when written out: by default `1e127` is read and `1e128` refused. Of the other
 *    reads, the limit `RANGE`, at the number's first character, past what the read holds.
 * 5. The lower bound, the upper, then the step, each judged against the exact value.
 *
 * No read multiplies out an exponent that makes a value longer than what it judges, so
 * `1e100000000` costs what `1e1` does.
 *
 * A write writes RFC 8259's `int`: a `-` before a negative integer, its digits with no leading
 * zero, and `0` for zero. No switch is used. It refuses where the read of that text would refuse,
 * for the same reason and figures, through the write refusal: a length, a run past
 * `maxIntegerDigits` as `CHARACTER`, a size, a bound or the step.
 */
export interface IntegerFormat {
  /** The options as they hold, a frozen copy. */
  readonly options: ResolvedIntegerFormatOptions;

  /** The integer the range of `text` names, of any size. */
  readonly read: (text: string, from?: number, to?: number) => bigint;
  /** The integer the range of `text` names, or `undefined`. */
  readonly tryRead: (text: string, from?: number, to?: number) => bigint | undefined;
  /** The integer the range of `text` names, of -2^63 to 2^63 - 1. */
  readonly readInt64: (text: string, from?: number, to?: number) => bigint;
  /** The integer the range of `text` names, of -2^63 to 2^63 - 1, or `undefined`. */
  readonly tryReadInt64: (text: string, from?: number, to?: number) => bigint | undefined;
  /** The integer the range of `text` names, of 0 to 2^64 - 1. */
  readonly readUint64: (text: string, from?: number, to?: number) => bigint;
  /** The integer the range of `text` names, of 0 to 2^64 - 1, or `undefined`. */
  readonly tryReadUint64: (text: string, from?: number, to?: number) => bigint | undefined;
  /** The integer the range of `text` names, of -(2^53 - 1) to 2^53 - 1, as a `number`. */
  readonly readSafeInteger: (text: string, from?: number, to?: number) => number;
  /** The integer the range of `text` names, as a `number` that is it exactly, or `undefined`. */
  readonly tryReadSafeInteger: (text: string, from?: number, to?: number) => number | undefined;
  /** The range of `text` as given, where {@link read} reads it. */
  readonly readString: (text: string, from?: number, to?: number) => string;
  /** The range of `text` as given, where {@link read} reads it, or `undefined`. */
  readonly tryReadString: (text: string, from?: number, to?: number) => string | undefined;
  /** Whether {@link read} reads the range of `text`. */
  readonly isValid: (text: string, from?: number, to?: number) => boolean;

  /**
   * The text of an integer.
   *
   * @throws TypeError if `value` is not a `bigint`
   */
  readonly write: (value: bigint) => string;
  /**
   * The text of a safe integer.
   *
   * @throws TypeError if `value` is not a `number` that is a safe integer
   */
  readonly writeSafeInteger: (value: number) => string;
  /** `text` as given, where {@link read} reads it. */
  readonly writeString: (text: string) => string;
  /** Whether {@link write} writes `value`. It never throws for the value it is given. */
  readonly isWritable: (value: bigint) => boolean;
  /** Whether {@link writeSafeInteger} writes `value`. It never throws for the value it is given. */
  readonly isWritableSafeInteger: (value: number) => boolean;
  /** Whether {@link writeString} writes `text`, as {@link isValid} answers. */
  readonly isWritableString: (text: string) => boolean;
}

/** The library's read refusal of an integer format: its own errors. */
export const INTEGER_READ_REFUSAL: IntegerReadRefusal = Object.freeze({
  syntax: (
    _text: string,
    _from: number,
    _to: number,
    _format: IntegerFormat,
    reason: NumberSyntaxReason,
    index: number,
  ) => new NumberSyntaxError(reason, index),
  length: (
    _text: string,
    _from: number,
    _to: number,
    _format: IntegerFormat,
    constraint: LengthConstraint,
    count: number | undefined,
    bound: number,
  ) => new NumberConstraintError(constraint, bound, count),
  size: (_text: string, _from: number, _to: number, _format: IntegerFormat, size: IntegerSize) =>
    new NumberConstraintError('SIZE', size.bits, undefined, size.signed),
  bound: (
    _text: string,
    _from: number,
    _to: number,
    _format: IntegerFormat,
    constraint: NumberConstraint,
  ) => new NumberConstraintError(constraint),
  limit: (
    _text: string,
    _from: number,
    _to: number,
    _format: IntegerFormat,
    limit: NumberLimit,
    bound: bigint,
    index: number,
  ) => new NumberLimitError(limit, bound, index),
});

/** The library's write refusal of an integer format: its own errors. */
export const INTEGER_WRITE_REFUSAL: IntegerWriteRefusal = Object.freeze({
  syntax: (_text: string, _format: IntegerFormat, reason: NumberSyntaxReason, index: number) =>
    new NumberSyntaxError(reason, index),
  length: (
    _format: IntegerFormat,
    constraint: LengthConstraint,
    count: number | undefined,
    bound: number,
  ) => new NumberConstraintError(constraint, bound, count),
  size: (_text: string, _format: IntegerFormat, size: IntegerSize) =>
    new NumberConstraintError('SIZE', size.bits, undefined, size.signed),
  bound: (_text: string, _format: IntegerFormat, constraint: NumberConstraint) =>
    new NumberConstraintError(constraint),
});

const OPTIONS = Object.freeze([
  ...GRAMMAR_OPTIONS,
  'allowIntegralDecimals',
  'size',
  ...BOUNDS,
  'readRefusal',
  'writeRefusal',
] as const);

/** What a read holds: an integer of any size, or one of a range of its own. */
interface Range {
  readonly size?: IntegerSize;
  readonly least: bigint;
  readonly greatest: bigint;
  /** The most digits any integer of the range has. */
  readonly digits: number;
}

function rangeOf(least: bigint, greatest: bigint): Range {
  const most = -least > greatest ? -least : greatest;
  return { least, greatest, digits: most.toString().length };
}

const INT64 = rangeOf(-(2n ** 63n), 2n ** 63n - 1n);
const UINT64 = rangeOf(0n, 2n ** 64n - 1n);
const SAFE = rangeOf(BigInt(Number.MIN_SAFE_INTEGER), BigInt(Number.MAX_SAFE_INTEGER));

/** The point of a decimal, or the `e` of its exponent where it has no point. */
function marker(text: string): number {
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    if (unit === 0x2e || unit === 0x65 || unit === 0x45) {
      return i;
    }
  }
  return text.length;
}

/**
 * Makes an integer format of the options given, each read once into a copy: every switch off,
 * `allowIntegralDecimals` off, and no size, bound or step that is not given.
 *
 * @throws RangeError if a length or a bound on digits is out of its range, the size's bits are
 *   outside 1 to 3,401, or the bounds, the step and the size cannot hold together, in the words of
 *   the first of `numberOptionViolations`
 * @throws TypeError if `options` is not an object, gives an option this format does not take, a
 *   `width` among them, a switch is given and is not a boolean, a length or a bound on digits is
 *   not a number, a size is not one, a bound is not a decimal or a `bigint`, or a refusal is not an
 *   object of the methods its interface names
 */
export function integerFormat(options: IntegerFormatOptions = {}): IntegerFormat {
  const copy = copied(options, OPTIONS);
  const { settings, stated } = settledGrammar(copy);
  const integralDecimals = switched('allowIntegralDecimals', copy.allowIntegralDecimals);
  const size = heldSize(copy.size);
  const bounds = heldBounds(copy, false);
  const first = heldViolations(bounds, size, undefined)[0];
  if (first !== undefined) {
    throw new RangeError(first.message);
  }
  const readRefusal = settledRefusal<IntegerReadRefusal>(
    copy.readRefusal,
    'readRefusal',
    ['syntax', 'length', 'size', 'bound', 'limit'],
    INTEGER_READ_REFUSAL,
  );
  const writeRefusal = settledRefusal<IntegerWriteRefusal>(
    copy.writeRefusal,
    'writeRefusal',
    ['syntax', 'length', 'size', 'bound'],
    INTEGER_WRITE_REFUSAL,
  );
  const constraints = constraintsOf(bounds);
  const sized = size === undefined ? undefined : { ...rangeOf(...sizeRange(size)), size };
  const resolved: ResolvedIntegerFormatOptions = Object.freeze({
    ...stated,
    allowIntegralDecimals: integralDecimals,
    ...(size === undefined ? {} : { size }),
    ...(statedBounds(bounds) as NumberConstraintOptions<IntegerBound>),
  });

  /** The integer of a whole text, held to `range` where one is given, or its fault. */
  const judged = (text: string, range: Range | undefined): bigint | Fault => {
    const form = judgedNumber(text, settings);
    if (isFault(form)) {
      return form;
    }
    let value: bigint;
    let digits: bigint | undefined;
    switch (form.kind) {
      case 'SPECIAL_VALUE':
        return syntaxFault('SPECIAL_VALUE', 0);
      case 'INTEGER':
      case 'BASED_INTEGER':
        value = numberFormToBigInt(form);
        break;
      case 'FLOAT': {
        const written = integralDecimals ? writtenForm(form) : undefined;
        if (written === undefined || written.exponent < 0n) {
          return syntaxFault('DECIMAL', marker(text));
        }
        // The digits the integer has written out, counted before it is made.
        digits = written.digits === '' ? 0n : BigInt(written.digits.length) + written.exponent;
        if (sized !== undefined && digits > BigInt(sized.digits)) {
          return { fault: 'SIZE', size: sized.size };
        }
        if (sized === undefined) {
          if (range !== undefined && digits > BigInt(range.digits)) {
            return limitFault(written.negative, range);
          }
          if (range === undefined && digits > BigInt(settings.maxLength)) {
            return {
              fault: 'LENGTH',
              constraint: 'MAX_LENGTH',
              bound: settings.maxLength,
              count: undefined,
            };
          }
        }
        const magnitude =
          written.digits === '' ? 0n : BigInt(written.digits) * 10n ** written.exponent;
        value = written.negative ? -magnitude : magnitude;
        break;
      }
    }
    if (sized !== undefined && (value < sized.least || value > sized.greatest)) {
      return { fault: 'SIZE', size: sized.size };
    }
    if (range !== undefined) {
      if (value < range.least || value > range.greatest) {
        return limitFault(value < 0n, range);
      }
    } else if (digits !== undefined && digits > BigInt(settings.maxLength)) {
      return {
        fault: 'LENGTH',
        constraint: 'MAX_LENGTH',
        bound: settings.maxLength,
        count: undefined,
      };
    }
    const broken = judge(constraints, writtenOf({ unscaled: value, exponent: 0n }));
    return broken === undefined
      ? value
      : { fault: 'BOUND', constraint: broken.constraint, bound: broken.bound };
  };

  const refuse = (text: string, from: number, to: number, fault: Fault): Error => {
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
          fault.count?.(),
          fault.bound,
        );
      case 'SIZE':
        return readRefusal.size(text, from, to, format, fault.size);
      case 'BOUND':
        return readRefusal.bound(
          text,
          from,
          to,
          format,
          fault.constraint,
          fault.bound as IntegerBound,
        );
      case 'LIMIT':
        return readRefusal.limit(
          text,
          from,
          to,
          format,
          fault.limit,
          fault.bound,
          (fault.index ?? 0) + from,
        );
      case 'CONSTRAINT':
        throw new Error('an integer format refuses no constraint without a figure');
    }
  };

  const refuseWrite = (text: string, fault: Fault): Error => {
    switch (fault.fault) {
      case 'SYNTAX':
        return writeRefusal.syntax(text, format, fault.reason, fault.index);
      case 'LENGTH':
        return writeRefusal.length(format, fault.constraint, fault.count?.(), fault.bound);
      case 'SIZE':
        return writeRefusal.size(text, format, fault.size);
      case 'BOUND':
        return writeRefusal.bound(text, format, fault.constraint, fault.bound as IntegerBound);
      default:
        throw new Error('the write of an integer is refused as its read of any size refuses it');
    }
  };

  const integers = readsOf((text) => judged(text, undefined), refuse);
  const int64s = readsOf((text) => judged(text, INT64), refuse);
  const uint64s = readsOf((text) => judged(text, UINT64), refuse);
  const safeIntegers = readsOf((text) => {
    const value = judged(text, SAFE);
    return typeof value === 'bigint' ? Number(value) : value;
  }, refuse);
  const whole = (text: string): bigint | Fault => judged(text, undefined);

  const format: IntegerFormat = Object.freeze({
    options: resolved,
    read: integers.judged,
    tryRead: integers.quiet,
    readInt64: int64s.judged,
    tryReadInt64: int64s.quiet,
    readUint64: uint64s.judged,
    tryReadUint64: uint64s.quiet,
    readSafeInteger: safeIntegers.judged,
    tryReadSafeInteger: safeIntegers.quiet,
    readString: integers.readString,
    tryReadString: integers.tryReadString,
    isValid: integers.isValid,
    write: (value: bigint): string => {
      if (typeof value !== 'bigint') {
        throw new TypeError('value must be a bigint');
      }
      const answer = judgedWrite(spellInteger(value), whole, settings.maxLength);
      if (typeof answer !== 'string') {
        throw refuseWrite(answer.text, answer.fault);
      }
      return answer;
    },
    writeSafeInteger: (value: number): string => {
      if (!Number.isSafeInteger(value)) {
        throw new TypeError('value must be a number that is a safe integer');
      }
      return admitted(BigInt(value).toString(), whole, refuseWrite);
    },
    writeString: (text: string): string => {
      if (typeof text !== 'string') {
        throw new TypeError('text must be a string');
      }
      return admitted(text, whole, refuseWrite);
    },
    isWritable: (value: bigint): boolean =>
      typeof value === 'bigint' &&
      typeof judgedWrite(spellInteger(value), whole, settings.maxLength) === 'string',
    isWritableSafeInteger: (value: number): boolean =>
      Number.isSafeInteger(value) && !isFault(whole(BigInt(value).toString())),
    isWritableString: (text: string): boolean => integers.isValid(text),
  });
  return format;
}

/** The limit `RANGE` of a value past `range`, at the end of its sign. */
function limitFault(negative: boolean, range: Range): Fault {
  return {
    fault: 'LIMIT',
    limit: 'RANGE',
    bound: negative ? range.least : range.greatest,
    index: 0,
  };
}

/** The integer format of no option: by the family's rule, RFC 8259's reading. */
export const STANDARD_INTEGER_FORMAT: IntegerFormat = integerFormat();
