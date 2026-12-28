import { toWidth, type FloatWidth } from './binary.js';
import {
  BOUNDS,
  heldBounds,
  heldSize,
  heldViolations,
  isBinaryMultiple,
  isMultiple,
  roundedBound,
  statedBounds,
  type HeldBounds,
  type IntegerSize,
  type NumberConstraintOptions,
} from './constraints.js';
import {
  NumberConstraintError,
  NumberSyntaxError,
  NumberTextError,
  type NumberConstraint,
  type NumberSyntaxReason,
  type NumberTextReason,
} from './errors.js';
import type { Exact } from './exact.js';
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
  switched,
  type NumberGrammarOptions,
  type ResolvedNumberGrammarOptions,
} from './options.js';
import { judgedNumber, judgedRule } from './reading.js';
import { hexFloat } from './scanner.js';
import { layout, shortest32, shortest64 } from './spell.js';
import { binaryToNumber, hexFloatValue, numberFormToNumber, writtenForm } from './values.js';

export type { FloatWidth } from './binary.js';

/**
 * The options of a float format: the grammar's ({@link NumberGrammarOptions}), and
 *
 * - `width`: `BINARY64`, IEEE 754's binary64, which a `number` is, where it is not given; or
 *   `BINARY32`, its binary32, which a `number` holds exactly.
 * - `refuseOverflow`: off unless given as `true`. A finite text that rounds to an infinity is
 *   refused for it where the format reads no infinity, without `allowSpecialValues`, whatever this
 *   is; with the switch, it is read as the infinity of its sign, and refused only where this is on.
 * - `size`: a size of an integer, which a float format takes and reads as with none; it makes no
 *   format where the bounds and it cannot hold together.
 * - `min`, `exclusiveMin`, `max` and `exclusiveMax`: the values admitted, each a decimal, a
 *   `bigint` or a `number`, rounded once to the width when the format is made, and judging the
 *   float a text rounds to, not the text's exact value (ltr8-io/ltr8-number#93).
 * - `multipleOf`: admits only an integer multiple of it, judged against the text's exact value,
 *   and not rounded.
 * - `readRefusal` and `writeRefusal`: what a read and a write refuse with, the library's own
 *   errors unless given.
 */
export interface FloatFormatOptions extends NumberGrammarOptions, NumberConstraintOptions {
  readonly width?: FloatWidth;
  readonly refuseOverflow?: boolean;
  readonly size?: IntegerSize;
  readonly readRefusal?: FloatReadRefusal;
  readonly writeRefusal?: FloatWriteRefusal;
}

/**
 * A float format's options as they hold: the grammar's, the width, `refuseOverflow`, and the size
 * and each bound where it is set, each as given and not rounded; no refusal.
 */
export interface ResolvedFloatFormatOptions
  extends ResolvedNumberGrammarOptions, NumberConstraintOptions {
  readonly width: FloatWidth;
  readonly refuseOverflow: boolean;
  readonly size?: IntegerSize;
}

/**
 * What a read of a float format refuses with: each method answers the error the read throws,
 * handed the text the read was given, the range read, the format, and why. The library's own,
 * {@link FLOAT_READ_REFUSAL}, answers its errors, which hold nothing of the text.
 */
export interface FloatReadRefusal {
  /** The text is no float of the format: why, and where in the text as given. */
  syntax(
    text: string,
    from: number,
    to: number,
    format: FloatFormat,
    reason: NumberSyntaxReason,
    index: number,
  ): Error;
  /** The text is of a length the format refuses: the option, its length and the bound. */
  length(
    text: string,
    from: number,
    to: number,
    format: FloatFormat,
    constraint: LengthConstraint,
    count: number,
    bound: number,
  ): Error;
  /** The float breaks a bound: the bound as rounded to the width. */
  bound(
    text: string,
    from: number,
    to: number,
    format: FloatFormat,
    constraint: NumberConstraint,
    bound: number,
  ): Error;
  /** The text breaks a constraint with no figure: `REFUSE_OVERFLOW`, or the step `MULTIPLE_OF`. */
  constraint(
    text: string,
    from: number,
    to: number,
    format: FloatFormat,
    constraint: NumberConstraint,
  ): Error;
}

/**
 * What a write of a float format refuses with: each method answers the error the write throws,
 * handed the text the write was given or would have written, never the value.
 */
export interface FloatWriteRefusal {
  /** The text is no float of the format, as its read refuses it. */
  syntax(text: string, format: FloatFormat, reason: NumberSyntaxReason, index: number): Error;
  /** The text is of a length the format refuses: the option, its length and the bound. */
  length(format: FloatFormat, constraint: LengthConstraint, count: number, bound: number): Error;
  /** The float breaks a bound, rounded to the width. */
  bound(text: string, format: FloatFormat, constraint: NumberConstraint, bound: number): Error;
  /** The text breaks the step. */
  constraint(text: string, format: FloatFormat, constraint: NumberConstraint): Error;
  /** No text of the format spells the value: `WIDTH`, a `number` no binary32 is. */
  unwritable(format: FloatFormat, reason: NumberTextReason): Error;
}

/**
 * Reads the text of a float under one set of options to the float of its width nearest the
 * text's exact value, and writes one: an immutable object of functions, which may be called apart
 * from it. A binary32 is answered as the `number` that holds it exactly.
 *
 * `read` reads the grammar's `number`: a decimal, an integer of any radix, and with
 * `allowSpecialValues` `.nan` and the infinities. `readHexFloat` reads its `hex-float`, which
 * holds no special value and no infinity. Each refuses, in this order: the length; the form, and a
 * special value whole that the switch leaves out, `NAN` or `INFINITY` at the range's start, and of
 * `readHexFloat` `SPECIAL_VALUE` there for one it lets in; `REFUSE_OVERFLOW`, a finite text that
 * rounds to an infinity where the read reads none, or where `refuseOverflow` is on; `NAN` at the
 * range's start, a NaN under any bound or the step; then the lower bound, the upper, each judging
 * the float, and the step, judging the text's exact value. An infinity breaks a bound on its side,
 * and is no multiple of a step.
 *
 * The TypeScript rounds a binary32 twice: to the binary64 nearest the text's exact value, then by
 * `Math.fround`, the host's one conversion to a binary32; its bounds likewise. The hub's
 * `docs/differences.md` states it.
 *
 * A write writes a finite float in its shortest digits, those of its own width, in ECMAScript's
 * Number::toString layout, zero as `0` and negative zero as `-0`; under `refuseExponent` in the
 * plain layout at every power. NaN is `.nan`, and the infinities `.inf` and `-.inf`. It refuses
 * where the read of that text would refuse, for the same reason and figures: so without
 * `allowSpecialValues` NaN is refused `NAN` and an infinity `INFINITY`. A format of binary32
 * refuses a `number` that is no binary32 as `unwritable`, `WIDTH`.
 */
export interface FloatFormat {
  /** The options as they hold, a frozen copy. */
  readonly options: ResolvedFloatFormatOptions;

  /** The float the `number` that the range of `text` is rounds to. */
  readonly read: (text: string, from?: number, to?: number) => number;
  /** The float the range of `text` rounds to, or `undefined`. */
  readonly tryRead: (text: string, from?: number, to?: number) => number | undefined;
  /** The range of `text` as given, where {@link read} reads it. */
  readonly readString: (text: string, from?: number, to?: number) => string;
  /** The range of `text` as given, where {@link read} reads it, or `undefined`. */
  readonly tryReadString: (text: string, from?: number, to?: number) => string | undefined;
  /** Whether {@link read} reads the range of `text`. */
  readonly isValid: (text: string, from?: number, to?: number) => boolean;
  /** The float the `hex-float` that the range of `text` is rounds to. */
  readonly readHexFloat: (text: string, from?: number, to?: number) => number;
  /** The float the `hex-float` that the range of `text` is rounds to, or `undefined`. */
  readonly tryReadHexFloat: (text: string, from?: number, to?: number) => number | undefined;
  /** Whether {@link readHexFloat} reads the range of `text`. */
  readonly isValidHexFloat: (text: string, from?: number, to?: number) => boolean;

  /**
   * The text of a float.
   *
   * @throws TypeError if `value` is not a `number`
   */
  readonly write: (value: number) => string;
  /** `text` as given, where {@link read} reads it. */
  readonly writeString: (text: string) => string;
  /** Whether {@link write} writes `value`. It never throws for the value it is given. */
  readonly isWritable: (value: number) => boolean;
  /** Whether {@link writeString} writes `text`, as {@link isValid} answers. */
  readonly isWritableString: (text: string) => boolean;
}

/** The library's read refusal of a float format: its own errors. */
export const FLOAT_READ_REFUSAL: FloatReadRefusal = Object.freeze({
  syntax: (
    _text: string,
    _from: number,
    _to: number,
    _format: FloatFormat,
    reason: NumberSyntaxReason,
    index: number,
  ) => new NumberSyntaxError(reason, index),
  length: (
    _text: string,
    _from: number,
    _to: number,
    _format: FloatFormat,
    constraint: LengthConstraint,
    count: number,
    bound: number,
  ) => new NumberConstraintError(constraint, bound, count),
  bound: (
    _text: string,
    _from: number,
    _to: number,
    _format: FloatFormat,
    constraint: NumberConstraint,
  ) => new NumberConstraintError(constraint),
  constraint: (
    _text: string,
    _from: number,
    _to: number,
    _format: FloatFormat,
    constraint: NumberConstraint,
  ) => new NumberConstraintError(constraint),
});

/** The library's write refusal of a float format: its own errors. */
export const FLOAT_WRITE_REFUSAL: FloatWriteRefusal = Object.freeze({
  syntax: (_text: string, _format: FloatFormat, reason: NumberSyntaxReason, index: number) =>
    new NumberSyntaxError(reason, index),
  length: (_format: FloatFormat, constraint: LengthConstraint, count: number, bound: number) =>
    new NumberConstraintError(constraint, bound, count),
  bound: (_text: string, _format: FloatFormat, constraint: NumberConstraint) =>
    new NumberConstraintError(constraint),
  constraint: (_text: string, _format: FloatFormat, constraint: NumberConstraint) =>
    new NumberConstraintError(constraint),
  unwritable: (_format: FloatFormat, reason: NumberTextReason) => new NumberTextError(reason),
});

const OPTIONS = Object.freeze([
  ...GRAMMAR_OPTIONS,
  'width',
  'refuseOverflow',
  'size',
  ...BOUNDS,
  'readRefusal',
  'writeRefusal',
] as const);

/** The bounds of a float read, rounded to its width, and its step exact. */
interface FloatBounds {
  readonly lower?: number;
  readonly lowerConstraint: 'MIN' | 'EXCLUSIVE_MIN';
  readonly upper?: number;
  readonly upperConstraint: 'MAX' | 'EXCLUSIVE_MAX';
  readonly step?: Exact;
}

function floatBounds(bounds: HeldBounds, width: FloatWidth): FloatBounds | undefined {
  const lower = bounds.min ?? bounds.exclusiveMin;
  const upper = bounds.max ?? bounds.exclusiveMax;
  const step = bounds.multipleOf;
  if (lower === undefined && upper === undefined && step === undefined) {
    return undefined;
  }
  return {
    ...(lower === undefined ? {} : { lower: roundedBound(lower, width) }),
    lowerConstraint: bounds.exclusiveMin === undefined ? 'MIN' : 'EXCLUSIVE_MIN',
    ...(upper === undefined ? {} : { upper: roundedBound(upper, width) }),
    upperConstraint: bounds.exclusiveMax === undefined ? 'MAX' : 'EXCLUSIVE_MAX',
    ...(step === undefined ? {} : { step: step.exact }),
  };
}

/** What a text is exactly, for the step: its digits, its bits, or an infinity, no multiple. */
type ExactOfText =
  | { readonly kind: 'WRITTEN'; readonly value: ReturnType<typeof writtenForm> }
  | { readonly kind: 'BINARY'; readonly value: ReturnType<typeof hexFloatValue> }
  | { readonly kind: 'NONE' };

/**
 * Makes a float format of the options given, each read once into a copy: of binary64, every
 * switch off, `refuseOverflow` off, and no size, bound or step that is not given.
 *
 * @throws RangeError if a length or a bound on digits is out of its range, `width` is neither
 *   `BINARY64` nor `BINARY32`, a bound is a `number` that is not finite, the size's bits are outside
 *   1 to 3,401, a bound rounds to an infinity of the width, or the bounds, the step and the size
 *   cannot hold together, as rounded, in the words of the first of `numberOptionViolations`
 * @throws TypeError if `options` is not an object, gives an option this format does not take,
 *   `allowIntegralDecimals` among them, an option is of the wrong type, or a refusal is not an
 *   object of the methods its interface names
 */
export function floatFormat(options: FloatFormatOptions = {}): FloatFormat {
  const copy = copied(options, OPTIONS);
  const { settings, stated } = settledGrammar(copy);
  const given = copy.width;
  if (given !== undefined && given !== 'BINARY64' && given !== 'BINARY32') {
    throw new RangeError('width must be BINARY64 or BINARY32');
  }
  const width: FloatWidth = given ?? 'BINARY64';
  const refuseOverflow = switched('refuseOverflow', copy.refuseOverflow);
  const size = heldSize(copy.size);
  const bounds = heldBounds(copy, true);
  const first = heldViolations(bounds, size, width)[0];
  if (first !== undefined) {
    throw new RangeError(first.message);
  }
  const readRefusal = settledRefusal<FloatReadRefusal>(
    copy.readRefusal,
    'readRefusal',
    ['syntax', 'length', 'bound', 'constraint'],
    FLOAT_READ_REFUSAL,
  );
  const writeRefusal = settledRefusal<FloatWriteRefusal>(
    copy.writeRefusal,
    'writeRefusal',
    ['syntax', 'length', 'bound', 'constraint', 'unwritable'],
    FLOAT_WRITE_REFUSAL,
  );
  const judging = floatBounds(bounds, width);
  const resolved: ResolvedFloatFormatOptions = Object.freeze({
    ...stated,
    width,
    refuseOverflow,
    ...(size === undefined ? {} : { size }),
    ...statedBounds(bounds),
  });

  /** The float of a text read, past its form: its overflow, a NaN, its bounds and its step. */
  const judgedFloat = (
    value: number,
    finite: boolean,
    readsInfinity: boolean,
    exact: () => ExactOfText,
  ): number | Fault => {
    if (finite && !Number.isFinite(value) && (!readsInfinity || refuseOverflow)) {
      return { fault: 'CONSTRAINT', constraint: 'REFUSE_OVERFLOW' };
    }
    if (judging === undefined) {
      return value;
    }
    if (Number.isNaN(value)) {
      return syntaxFault('NAN', 0);
    }
    const { lower, upper, step } = judging;
    if (
      lower !== undefined &&
      (judging.lowerConstraint === 'MIN' ? value < lower : value <= lower)
    ) {
      return { fault: 'BOUND', constraint: judging.lowerConstraint, bound: lower };
    }
    if (
      upper !== undefined &&
      (judging.upperConstraint === 'MAX' ? value > upper : value >= upper)
    ) {
      return { fault: 'BOUND', constraint: judging.upperConstraint, bound: upper };
    }
    if (step !== undefined) {
      const of = exact();
      const multiple =
        of.kind === 'WRITTEN'
          ? isMultiple(of.value, step)
          : of.kind === 'BINARY'
            ? isBinaryMultiple(of.value, step)
            : false;
      if (!multiple) {
        return { fault: 'CONSTRAINT', constraint: 'MULTIPLE_OF' };
      }
    }
    return value;
  };

  const judged = (text: string): number | Fault => {
    const form = judgedNumber(text, settings);
    if (isFault(form)) {
      return form;
    }
    const value = toWidth(numberFormToNumber(form), width);
    if (form.kind === 'SPECIAL_VALUE') {
      return judgedFloat(value, false, true, () => ({ kind: 'NONE' }));
    }
    return judgedFloat(value, true, settings.allowSpecialValues, () => ({
      kind: 'WRITTEN',
      value: writtenForm(form),
    }));
  };

  const judgedHex = (text: string): number | Fault => {
    const judgedText = judgedRule(hexFloat, text, settings);
    if (judgedText !== true) {
      return judgedText;
    }
    const exact = hexFloatValue(text);
    const value = toWidth(binaryToNumber(exact), width);
    return judgedFloat(value, true, false, () => ({ kind: 'BINARY', value: exact }));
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
      case 'BOUND':
        return readRefusal.bound(text, from, to, format, fault.constraint, fault.bound as number);
      case 'CONSTRAINT':
        return readRefusal.constraint(text, from, to, format, fault.constraint);
      default:
        throw new Error('a float format refuses for no size and no limit');
    }
  };

  const refuseWrite = (text: string, fault: Fault): Error => {
    switch (fault.fault) {
      case 'SYNTAX':
        return writeRefusal.syntax(text, format, fault.reason, fault.index);
      case 'LENGTH':
        return writeRefusal.length(format, fault.constraint, counted(fault.count), fault.bound);
      case 'BOUND':
        return writeRefusal.bound(text, format, fault.constraint, fault.bound as number);
      case 'CONSTRAINT':
        return writeRefusal.constraint(text, format, fault.constraint);
      default:
        throw new Error('a float format refuses for no size and no limit');
    }
  };

  const floats = readsOf(judged, refuse);
  const hexFloats = readsOf(judgedHex, refuse);

  /** The text a float is written as, or its length past any a format admits; `undefined` if none. */
  const spelt = (value: number): string | { readonly length: number } | undefined => {
    if (Number.isNaN(value)) {
      return '.nan';
    }
    if (!Number.isFinite(value)) {
      return value > 0 ? '.inf' : '-.inf';
    }
    if (width === 'BINARY32' && Math.fround(value) !== value) {
      return undefined;
    }
    if (value === 0) {
      return Object.is(value, -0) ? '-0' : '0';
    }
    const { digits, n } = width === 'BINARY64' ? shortest64(value) : shortest32(value);
    return layout(value < 0, digits, n, settings.refuseExponent);
  };

  /**
   * The text of a write of `value`, or its refusal: a fault of the text spelt, or `undefined`
   * where no text spells it, `WIDTH`.
   */
  const writing = (value: number): string | Unwritten | undefined => {
    const text = spelt(value);
    return text === undefined ? undefined : judgedWrite(text, judged, settings.maxLength);
  };

  const format: FloatFormat = Object.freeze({
    options: resolved,
    read: floats.judged,
    tryRead: floats.quiet,
    readString: floats.readString,
    tryReadString: floats.tryReadString,
    isValid: floats.isValid,
    readHexFloat: hexFloats.judged,
    tryReadHexFloat: hexFloats.quiet,
    isValidHexFloat: hexFloats.isValid,
    write: (value: number): string => {
      if (typeof value !== 'number') {
        throw new TypeError('value must be a number');
      }
      const answer = writing(value);
      if (answer === undefined) {
        throw writeRefusal.unwritable(format, 'WIDTH');
      }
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
    isWritable: (value: number): boolean =>
      typeof value === 'number' && typeof writing(value) === 'string',
    isWritableString: (text: string): boolean => floats.isValid(text),
  });
  return format;
}

/** The float format of no option: binary64, by the family's rule RFC 8259's reading. */
export const STANDARD_FLOAT_FORMAT: FloatFormat = floatFormat();
