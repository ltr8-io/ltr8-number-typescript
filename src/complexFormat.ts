import { complexWithin, type Complex } from './complex.js';
import type { Decimal } from './decimal.js';
import {
  NumberConstraintError,
  NumberLimitError,
  NumberSyntaxError,
  type NumberLimit,
  type NumberSyntaxReason,
} from './errors.js';
import {
  admitted,
  counted,
  answered,
  checkedValue,
  judgedWrite,
  readsOf,
  settledRefusal,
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
import { judgedRule } from './reading.js';
import { complex, complexForm } from './scanner.js';
import { decimalOf, spellComplex } from './spell.js';

/**
 * The options of a complex format: the grammar's ({@link NumberGrammarOptions}), of which the
 * bounds on digits hold none, and the lengths hold its text; and `readRefusal` and
 * `writeRefusal`, the library's own errors unless given.
 */
export interface ComplexFormatOptions extends NumberGrammarOptions {
  readonly readRefusal?: ComplexReadRefusal;
  readonly writeRefusal?: ComplexWriteRefusal;
}

/**
 * What a read of a complex format refuses with: each method answers the error the read throws,
 * handed the text the read was given, the range read, the format, and why.
 */
export interface ComplexReadRefusal {
  /** The text is no complex number of the format: why, and where in the text as given. */
  syntax(
    text: string,
    from: number,
    to: number,
    format: ComplexFormat,
    reason: NumberSyntaxReason,
    index: number,
  ): Error;
  /** The text is of a length the format refuses: the option, its length and the bound. */
  length(
    text: string,
    from: number,
    to: number,
    format: ComplexFormat,
    constraint: LengthConstraint,
    count: number,
    bound: number,
  ): Error;
  /**
   * A part's exponent is past decimal128's: `EXPONENT`, the end it is past, and the index the limit
   * names, from the start of the text as given; `undefined`, since `EXPONENT` names no place.
   */
  limit(
    text: string,
    from: number,
    to: number,
    format: ComplexFormat,
    limit: NumberLimit,
    bound: bigint,
    index: number | undefined,
  ): Error;
}

/**
 * What a write of a complex format refuses with: each method answers the error the write throws,
 * handed the text the write was given or would have written, never the value.
 */
export interface ComplexWriteRefusal {
  /** The text is no complex number of the format, as its read refuses it. */
  syntax(text: string, format: ComplexFormat, reason: NumberSyntaxReason, index: number): Error;
  /** The text is of a length the format refuses: the option, its length and the bound. */
  length(format: ComplexFormat, constraint: LengthConstraint, count: number, bound: number): Error;
  /**
   * A part's exponent is past decimal128's: `EXPONENT`, the end it is past, and the index the limit
   * names in the text handed; `undefined`, since `EXPONENT` names no place.
   */
  limit(
    text: string,
    format: ComplexFormat,
    limit: NumberLimit,
    bound: bigint,
    index: number | undefined,
  ): Error;
}

/**
 * Reads the text of a complex number under one set of options to its two parts, each exact and
 * with the digits it is written with, and writes one: an immutable object of functions, which may
 * be called apart from it. `3+4i` is 3 and 4, `-2.5j` 0 and -2.5, and `42`, a real alone, 42 and
 * 0. A read refuses for the length, then the form, a special value whole `NAN` or `INFINITY` at the
 * range's start without `allowSpecialValues` and `SPECIAL_VALUE` there with it; then the limit
 * `EXPONENT` where a part's leading digit is outside decimal128's exponents, the real part's first.
 *
 * A write writes both parts always: the real part as a decimal format writes it, then `+` or `-`,
 * the sign of the imaginary part, its magnitude as a decimal format writes it, and `i`. So 42 and 0
 * is `42+0i`, and 0 and -2 `0-2i`. Under `refuseExponent` each part is plain. It refuses where the
 * read of that text would refuse.
 */
export interface ComplexFormat {
  /** The options as they hold, a frozen copy. */
  readonly options: ResolvedNumberGrammarOptions;

  /** The complex number the range of `text` names. */
  readonly read: (text: string, from?: number, to?: number) => Complex;
  /** The complex number the range of `text` names, or `undefined`. */
  readonly tryRead: (text: string, from?: number, to?: number) => Complex | undefined;
  /**
   * What `value` makes of the two parts the range of `text` names, called once and only where the
   * text is read.
   *
   * @throws TypeError if `value` is not a function, or answers `null` or `undefined`
   */
  readonly readValue: <T>(
    text: string,
    value: (real: Decimal, imaginary: Decimal) => T,
    from?: number,
    to?: number,
  ) => T;
  /** What `value` makes of the two parts, or `undefined` where the range is refused. */
  readonly tryReadValue: <T>(
    text: string,
    value: (real: Decimal, imaginary: Decimal) => T,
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
   * The text of a complex number.
   *
   * @throws TypeError if `value` is not an object of two decimals, `real` and `imaginary`
   */
  readonly write: (value: Complex) => string;
  /** The text of the two parts given, as {@link write} writes the complex number of them. */
  readonly writeParts: (real: Decimal, imaginary: Decimal) => string;
  /** `text` as given, where {@link read} reads it. */
  readonly writeString: (text: string) => string;
  /** Whether {@link write} writes `value`. It never throws for the value it is given. */
  readonly isWritable: (value: Complex) => boolean;
  /** Whether {@link writeParts} writes the parts. It never throws for the parts it is given. */
  readonly isWritableParts: (real: Decimal, imaginary: Decimal) => boolean;
  /** Whether {@link writeString} writes `text`, as {@link isValid} answers. */
  readonly isWritableString: (text: string) => boolean;
}

/** The library's read refusal of a complex format: its own errors. */
export const COMPLEX_READ_REFUSAL: ComplexReadRefusal = Object.freeze({
  syntax: (
    _text: string,
    _from: number,
    _to: number,
    _format: ComplexFormat,
    reason: NumberSyntaxReason,
    index: number,
  ) => new NumberSyntaxError(reason, index),
  length: (
    _text: string,
    _from: number,
    _to: number,
    _format: ComplexFormat,
    constraint: LengthConstraint,
    count: number,
    bound: number,
  ) => new NumberConstraintError(constraint, bound, count),
  limit: (
    _text: string,
    _from: number,
    _to: number,
    _format: ComplexFormat,
    limit: NumberLimit,
    bound: bigint,
    index: number | undefined,
  ) => new NumberLimitError(limit, bound, index),
});

/** The library's write refusal of a complex format: its own errors. */
export const COMPLEX_WRITE_REFUSAL: ComplexWriteRefusal = Object.freeze({
  syntax: (_text: string, _format: ComplexFormat, reason: NumberSyntaxReason, index: number) =>
    new NumberSyntaxError(reason, index),
  length: (_format: ComplexFormat, constraint: LengthConstraint, count: number, bound: number) =>
    new NumberConstraintError(constraint, bound, count),
  limit: (
    _text: string,
    _format: ComplexFormat,
    limit: NumberLimit,
    bound: bigint,
    index: number | undefined,
  ) => new NumberLimitError(limit, bound, index),
});

const OPTIONS = Object.freeze([...GRAMMAR_OPTIONS, 'readRefusal', 'writeRefusal'] as const);

/** A complex number read once, by its two fields, each a decimal read once. */
function partsOf(value: unknown): readonly [Decimal, Decimal] | undefined {
  if (typeof value !== 'object' || value === null) {
    return undefined;
  }
  const { real, imaginary } = value as { real?: unknown; imaginary?: unknown };
  return heldParts(real, imaginary);
}

function heldParts(real: unknown, imaginary: unknown): readonly [Decimal, Decimal] | undefined {
  const a = decimalOf(real);
  if (a === undefined) {
    return undefined;
  }
  const b = decimalOf(imaginary);
  return b === undefined ? undefined : [a, b];
}

const NOT_PARTS =
  'the parts must each be a decimal: a bigint and an exponent that is a safe integer';

/**
 * Makes a complex format of the options given, each read once into a copy: every switch off.
 *
 * @throws RangeError if a length or a bound on digits is out of its range
 * @throws TypeError if `options` is not an object, gives an option this format does not take, a
 *   size or a bound among them, an option is of the wrong type, or a refusal is not an object of
 *   the methods its interface names
 */
export function complexFormat(options: ComplexFormatOptions = {}): ComplexFormat {
  const copy = copied(options, OPTIONS);
  const { settings, stated } = settledGrammar(copy);
  const readRefusal = settledRefusal<ComplexReadRefusal>(
    copy.readRefusal,
    'readRefusal',
    ['syntax', 'length', 'limit'],
    COMPLEX_READ_REFUSAL,
  );
  const writeRefusal = settledRefusal<ComplexWriteRefusal>(
    copy.writeRefusal,
    'writeRefusal',
    ['syntax', 'length', 'limit'],
    COMPLEX_WRITE_REFUSAL,
  );
  const resolved = Object.freeze(stated);

  const judged = (text: string): Complex | Fault => {
    const judgedText = judgedRule(complex, text, settings);
    if (judgedText !== true) {
      return judgedText;
    }
    const value = complexWithin(complexForm(text, settings));
    return typeof value === 'bigint'
      ? { fault: 'LIMIT', limit: 'EXPONENT', bound: value, index: undefined }
      : value;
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
        throw new Error('a complex format refuses for no bound and no size');
    }
  };

  const refuseWrite = (text: string, fault: Fault): Error => {
    switch (fault.fault) {
      case 'SYNTAX':
        return writeRefusal.syntax(text, format, fault.reason, fault.index);
      case 'LENGTH':
        return writeRefusal.length(format, fault.constraint, counted(fault.count), fault.bound);
      case 'LIMIT':
        return writeRefusal.limit(text, format, fault.limit, fault.bound, fault.index);
      default:
        throw new Error('a complex format refuses for no bound and no size');
    }
  };

  const complexes = readsOf(judged, refuse);

  const writing = (parts: readonly [Decimal, Decimal]): string | Unwritten =>
    judgedWrite(
      spellComplex(parts[0], parts[1], settings.refuseExponent),
      judged,
      settings.maxLength,
    );
  const written = (parts: readonly [Decimal, Decimal] | undefined): string => {
    if (parts === undefined) {
      throw new TypeError(NOT_PARTS);
    }
    const answer = writing(parts);
    if (typeof answer !== 'string') {
      throw refuseWrite(answer.text, answer.fault);
    }
    return answer;
  };
  const writable = (parts: readonly [Decimal, Decimal] | undefined): boolean =>
    parts !== undefined && typeof writing(parts) === 'string';

  const format: ComplexFormat = Object.freeze({
    options: resolved,
    read: complexes.judged,
    tryRead: complexes.quiet,
    readValue: <T>(
      text: string,
      value: (real: Decimal, imaginary: Decimal) => T,
      from?: number,
      to?: number,
    ): T => {
      checkedValue(value);
      const read = complexes.judged(text, from, to);
      return answered(value(read.real, read.imaginary));
    },
    tryReadValue: <T>(
      text: string,
      value: (real: Decimal, imaginary: Decimal) => T,
      from?: number,
      to?: number,
    ): T | undefined => {
      checkedValue(value);
      const read = complexes.quiet(text, from, to);
      return read === undefined ? undefined : answered(value(read.real, read.imaginary));
    },
    readString: complexes.readString,
    tryReadString: complexes.tryReadString,
    isValid: complexes.isValid,
    write: (value: Complex): string => written(partsOf(value)),
    writeParts: (real: Decimal, imaginary: Decimal): string => written(heldParts(real, imaginary)),
    writeString: (text: string): string => {
      if (typeof text !== 'string') {
        throw new TypeError('text must be a string');
      }
      return admitted(text, judged, refuseWrite);
    },
    isWritable: (value: Complex): boolean => writable(partsOf(value)),
    isWritableParts: (real: Decimal, imaginary: Decimal): boolean =>
      writable(heldParts(real, imaginary)),
    isWritableString: (text: string): boolean => complexes.isValid(text),
  });
  return format;
}

/** The complex format of no option. */
export const STANDARD_COMPLEX_FORMAT: ComplexFormat = complexFormat();
