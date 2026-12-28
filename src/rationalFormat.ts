import { NumberConstraintError, NumberSyntaxError, type NumberSyntaxReason } from './errors.js';
import {
  admitted,
  counted,
  answered,
  checkedValue,
  judgedWrite,
  readsOf,
  settledRefusal,
  type Fault,
} from './format.js';
import type { LengthConstraint } from './length.js';
import {
  copied,
  GRAMMAR_OPTIONS,
  settledGrammar,
  type NumberGrammarOptions,
  type ResolvedNumberGrammarOptions,
} from './options.js';
import { rationalFormToRational, type Rational } from './rational.js';
import { judgedRule } from './reading.js';
import { rational, rationalForm } from './scanner.js';
import { spellRational } from './spell.js';

/**
 * The options of a rational format: the grammar's ({@link NumberGrammarOptions}), of which
 * `allowPlusSign`, `allowSeparators` and `allowLeadingZeros` change what a rational reads, the
 * bounds on digits hold none, and the lengths hold its text; and `readRefusal` and `writeRefusal`,
 * the library's own errors unless given.
 */
export interface RationalFormatOptions extends NumberGrammarOptions {
  readonly readRefusal?: RationalReadRefusal;
  readonly writeRefusal?: RationalWriteRefusal;
}

/**
 * What a read of a rational format refuses with: each method answers the error the read throws,
 * handed the text the read was given, the range read, the format, and why.
 */
export interface RationalReadRefusal {
  /** The text is no rational of the format: why, and where in the text as given. */
  syntax(
    text: string,
    from: number,
    to: number,
    format: RationalFormat,
    reason: NumberSyntaxReason,
    index: number,
  ): Error;
  /** The text is of a length the format refuses: the option, its length and the bound. */
  length(
    text: string,
    from: number,
    to: number,
    format: RationalFormat,
    constraint: LengthConstraint,
    count: number,
    bound: number,
  ): Error;
}

/**
 * What a write of a rational format refuses with: each method answers the error the write throws,
 * handed the text the write was given or would have written, never the value.
 */
export interface RationalWriteRefusal {
  /** The text is no rational of the format, as its read refuses it. */
  syntax(text: string, format: RationalFormat, reason: NumberSyntaxReason, index: number): Error;
  /** The text is of a length the format refuses: the option, its length and the bound. */
  length(format: RationalFormat, constraint: LengthConstraint, count: number, bound: number): Error;
}

/**
 * Reads the text of a rational under one set of options to its terms, as written and not
 * reduced, and writes one: an immutable object of functions, which may be called apart from it.
 * `-6/4` is -6 over 4, and `0/5` 0 over 5. A read refuses for the length, then the form: a special
 * value whole `NAN` or `INFINITY` at the range's start without `allowSpecialValues` and
 * `SPECIAL_VALUE` there with it, and a denominator of zeros alone `CHARACTER` at its first digit.
 *
 * A write writes the numerator, with `-` before a negative one, a slash and the denominator, the
 * terms as given, and is refused for its text's length alone.
 */
export interface RationalFormat {
  /** The options as they hold, a frozen copy. */
  readonly options: ResolvedNumberGrammarOptions;

  /** The rational the range of `text` names, its terms as written. */
  readonly read: (text: string, from?: number, to?: number) => Rational;
  /** The rational the range of `text` names, or `undefined`. */
  readonly tryRead: (text: string, from?: number, to?: number) => Rational | undefined;
  /**
   * What `value` makes of the terms the range of `text` names, the numerator signed and the
   * denominator positive, called once and only where the text is read.
   *
   * @throws TypeError if `value` is not a function, or answers `null` or `undefined`
   */
  readonly readValue: <T>(
    text: string,
    value: (numerator: bigint, denominator: bigint) => T,
    from?: number,
    to?: number,
  ) => T;
  /** What `value` makes of the terms, or `undefined` where the range is refused. */
  readonly tryReadValue: <T>(
    text: string,
    value: (numerator: bigint, denominator: bigint) => T,
    from?: number,
    to?: number,
  ) => T | undefined;
  /** The range of `text` as given, where {@link read} reads it. */
  readonly readString: (text: string, from?: number, to?: number) => string;
  /** The range of `text` as given, where {@link read} reads it, or `undefined`. */
  readonly tryReadString: (text: string, from?: number, to?: number) => string | undefined;
  /** Whether {@link read} reads the range of `text`. */
  readonly isValid: (text: string, from?: number, to?: number) => boolean;

  /**
   * The text of a rational, its terms as given.
   *
   * @throws TypeError if `value` is not an object of a `bigint` numerator and a `bigint`
   *   denominator
   * @throws RangeError if its denominator is not positive
   */
  readonly write: (value: Rational) => string;
  /** The text of the terms given, as {@link write} writes the rational of them. */
  readonly writeParts: (numerator: bigint, denominator: bigint) => string;
  /** `text` as given, where {@link read} reads it. */
  readonly writeString: (text: string) => string;
  /** Whether {@link write} writes `value`. It never throws for the value it is given. */
  readonly isWritable: (value: Rational) => boolean;
  /** Whether {@link writeParts} writes the terms. It never throws for the terms it is given. */
  readonly isWritableParts: (numerator: bigint, denominator: bigint) => boolean;
  /** Whether {@link writeString} writes `text`, as {@link isValid} answers. */
  readonly isWritableString: (text: string) => boolean;
}

/** The library's read refusal of a rational format: its own errors. */
export const RATIONAL_READ_REFUSAL: RationalReadRefusal = Object.freeze({
  syntax: (
    _text: string,
    _from: number,
    _to: number,
    _format: RationalFormat,
    reason: NumberSyntaxReason,
    index: number,
  ) => new NumberSyntaxError(reason, index),
  length: (
    _text: string,
    _from: number,
    _to: number,
    _format: RationalFormat,
    constraint: LengthConstraint,
    count: number,
    bound: number,
  ) => new NumberConstraintError(constraint, bound, count),
});

/** The library's write refusal of a rational format: its own errors. */
export const RATIONAL_WRITE_REFUSAL: RationalWriteRefusal = Object.freeze({
  syntax: (_text: string, _format: RationalFormat, reason: NumberSyntaxReason, index: number) =>
    new NumberSyntaxError(reason, index),
  length: (_format: RationalFormat, constraint: LengthConstraint, count: number, bound: number) =>
    new NumberConstraintError(constraint, bound, count),
});

const OPTIONS = Object.freeze([...GRAMMAR_OPTIONS, 'readRefusal', 'writeRefusal'] as const);

/** Terms read once, by their two fields, or `undefined` where they are not a rational's. */
function termsOf(numerator: unknown, denominator: unknown): readonly [bigint, bigint] | undefined {
  return typeof numerator === 'bigint' && typeof denominator === 'bigint' && denominator > 0n
    ? [numerator, denominator]
    : undefined;
}

/** A rational read once, by its two fields. */
function rationalOf(value: unknown): readonly [unknown, unknown] | undefined {
  if (typeof value !== 'object' || value === null) {
    return undefined;
  }
  const { numerator, denominator } = value as { numerator?: unknown; denominator?: unknown };
  return [numerator, denominator];
}

/** @throws TypeError where the terms are not a rational's: a denominator not positive is none */
function checkedTerms(numerator: unknown, denominator: unknown): readonly [bigint, bigint] {
  if (typeof numerator !== 'bigint' || typeof denominator !== 'bigint') {
    throw new TypeError('numerator and denominator must each be a bigint');
  }
  if (denominator <= 0n) {
    throw new TypeError('denominator must be positive');
  }
  return [numerator, denominator];
}

/**
 * Makes a rational format of the options given, each read once into a copy: every switch off.
 *
 * @throws RangeError if a length or a bound on digits is out of its range
 * @throws TypeError if `options` is not an object, gives an option this format does not take, a
 *   size or a bound among them, an option is of the wrong type, or a refusal is not an object of
 *   the methods its interface names
 */
export function rationalFormat(options: RationalFormatOptions = {}): RationalFormat {
  const copy = copied(options, OPTIONS);
  const { settings, stated } = settledGrammar(copy);
  const readRefusal = settledRefusal<RationalReadRefusal>(
    copy.readRefusal,
    'readRefusal',
    ['syntax', 'length'],
    RATIONAL_READ_REFUSAL,
  );
  const writeRefusal = settledRefusal<RationalWriteRefusal>(
    copy.writeRefusal,
    'writeRefusal',
    ['syntax', 'length'],
    RATIONAL_WRITE_REFUSAL,
  );
  const resolved = Object.freeze(stated);

  const judged = (text: string): Rational | Fault => {
    const judgedText = judgedRule(rational, text, settings);
    return judgedText === true ? rationalFormToRational(rationalForm(text, settings)) : judgedText;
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
          counted(fault.count),
          fault.bound,
        );
      default:
        throw new Error('a rational format refuses for its length and its syntax alone');
    }
  };

  const refuseWrite = (text: string, fault: Fault): Error => {
    switch (fault.fault) {
      case 'SYNTAX':
        return writeRefusal.syntax(text, format, fault.reason, fault.index);
      case 'LENGTH':
        return writeRefusal.length(format, fault.constraint, counted(fault.count), fault.bound);
      default:
        throw new Error('a rational format refuses for its length and its syntax alone');
    }
  };

  const rationals = readsOf(judged, refuse);

  const written = (numerator: bigint, denominator: bigint): string => {
    const answer = judgedWrite(spellRational(numerator, denominator), judged, settings.maxLength);
    if (typeof answer !== 'string') {
      throw refuseWrite(answer.text, answer.fault);
    }
    return answer;
  };
  const writable = (terms: readonly [bigint, bigint] | undefined): boolean =>
    terms !== undefined &&
    typeof judgedWrite(spellRational(terms[0], terms[1]), judged, settings.maxLength) === 'string';

  const format: RationalFormat = Object.freeze({
    options: resolved,
    read: rationals.judged,
    tryRead: rationals.quiet,
    readValue: <T>(
      text: string,
      value: (numerator: bigint, denominator: bigint) => T,
      from?: number,
      to?: number,
    ): T => {
      checkedValue(value);
      const read = rationals.judged(text, from, to);
      return answered(value(read.numerator, read.denominator));
    },
    tryReadValue: <T>(
      text: string,
      value: (numerator: bigint, denominator: bigint) => T,
      from?: number,
      to?: number,
    ): T | undefined => {
      checkedValue(value);
      const read = rationals.quiet(text, from, to);
      return read === undefined ? undefined : answered(value(read.numerator, read.denominator));
    },
    readString: rationals.readString,
    tryReadString: rationals.tryReadString,
    isValid: rationals.isValid,
    write: (value: Rational): string => {
      const fields = rationalOf(value);
      if (fields === undefined) {
        throw new TypeError('value must be a rational: a bigint numerator and denominator');
      }
      return written(...checkedTerms(...fields));
    },
    writeParts: (numerator: bigint, denominator: bigint): string =>
      written(...checkedTerms(numerator, denominator)),
    writeString: (text: string): string => {
      if (typeof text !== 'string') {
        throw new TypeError('text must be a string');
      }
      return admitted(text, judged, refuseWrite);
    },
    isWritable: (value: Rational): boolean => {
      const fields = rationalOf(value);
      return fields !== undefined && writable(termsOf(...fields));
    },
    isWritableParts: (numerator: bigint, denominator: bigint): boolean =>
      writable(termsOf(numerator, denominator)),
    isWritableString: (text: string): boolean => rationals.isValid(text),
  });
  return format;
}

/** The rational format of no option. */
export const STANDARD_RATIONAL_FORMAT: RationalFormat = rationalFormat();
