import {
  NumberSyntaxError,
  refusalError,
  type NumberRefusal,
  type NumberSyntaxReason,
  type NumberSyntaxRefusal,
} from './errors.js';
import type { ComplexForm, NumberForm, RationalForm } from './forms.js';
import { brokenLength, settledLengths, type Lengths } from './length.js';
import {
  complex,
  complexForm,
  hexFloat,
  MATCH,
  number,
  numberForm,
  rational,
  rationalForm,
  refusal,
  type Switches,
} from './scanner.js';

/**
 * The options of a number grammar: five switches and two lengths. Each switch is off unless given
 * as `true`, and each adds texts to what the grammar reads and takes none away:
 *
 * - `allowPlusSign`: a number may open with `+`. An exponent's sign, and the sign between a
 *   complex number's two parts, may be `+` whatever this is.
 * - `allowLeadingPoint`: a decimal fraction may open with its point, `.5`, as a float and as
 *   either magnitude of a complex number.
 * - `allowSeparators`: one `_` may stand between two digits of any run of digits.
 * - `allowRadixPrefixes`: an integer may be written `0x`, `0o` or `0b` with its digits in that
 *   radix.
 * - `allowSpecialValues`: `.nan`, `.inf` and `.infinity` are numbers, an infinity with a sign
 *   or without one.
 *
 * The lengths are of the text, in code points: its sign, point, separators, prefix and letters
 * among it, each one. A lone surrogate counts one. Every read but a scan holds them.
 *
 * - `minLength`: the least length admitted, an integer of 0 to 1,024.
 * - `maxLength`: the greatest, an integer of 1 to 1,024, and 128 where it is not given, so that a
 *   `minLength` above 128 needs one. That default is the library's own and no standard's.
 */
export interface NumberGrammarOptions {
  readonly allowPlusSign?: boolean;
  readonly allowLeadingPoint?: boolean;
  readonly allowSeparators?: boolean;
  readonly allowRadixPrefixes?: boolean;
  readonly allowSpecialValues?: boolean;
  readonly minLength?: number;
  readonly maxLength?: number;
}

/**
 * A number grammar: its options, and the entry points that read a text against it. There are
 * three forms, each read only through its own entry points: `number`, which is one of four
 * alternatives no two of which match one text, and beside it a rational and a complex number,
 * neither of which `parse` reads. Nor does it read a hexadecimal float, which has no form:
 * `isHexFloat` answers whether a text is one.
 *
 * Each form has four entry points, which read the whole text or nothing: a text the grammar does
 * not match in full is refused, never read as the number it begins with. `scan`, `tryScan` and
 * `scanRefusal` alone read a `number` out of a larger text.
 *
 * - `parse...` answers the form. It throws a {@link NumberConstraintError} whose constraint is
 *   `MIN_LENGTH` or `MAX_LENGTH`, and whose `bound` is the `minLength` or `maxLength`, for a text
 *   of a length the options do not admit, judged before any character is read, so whether or not
 *   the text is of the form. Any other it refuses with a {@link NumberSyntaxError} whose reason is
 *   `CHARACTER` or `END` and whose index is the first character no text of the form continues with.
 *   It throws a `TypeError` for an argument that is not a string. A grammar refuses for no limit: a
 *   `NumberLimitError` is a parser's.
 * - `tryParse...` answers the form, or `undefined`. It throws nothing: an argument that is not a
 *   string is refused as any other.
 * - `is...` answers whether the text is of the form, and throws nothing.
 * - `...Refusal` answers why and where its `parse...` would refuse the text, as data and without an
 *   error made: the constraint and the bound the {@link NumberConstraintError} states, or the
 *   reason and the index the {@link NumberSyntaxError} does, frozen, or `undefined` where the
 *   `parse...` would answer a form. `'constraint' in refusal` tells a text of a length not
 *   admitted, which may be of the form, from one that is not. No form is made. It is named as its
 *   `parse...` is, less the `parse`: `refusal` beside `parse`, `rationalRefusal` beside
 *   `parseRational`. It throws a `TypeError` for an argument that is not a string.
 *
 * A scan holds no length: it makes nothing, and its answer is where the number ends. It tells
 * whether a text past `maxLength` has a number's form: `tryScan(text) === text.length`.
 *
 * It is frozen, holds no state, and its entry points may be called apart from it.
 */
export interface NumberGrammar {
  /**
   * The switches as decided, each `true` or `false`, and the lengths: each as it was given, and
   * `maxLength` at 128 where it was not.
   */
  readonly options: Readonly<
    Required<Omit<NumberGrammarOptions, 'minLength'>> & Pick<NumberGrammarOptions, 'minLength'>
  >;

  /** The `number` that `text` is in full, as its form. */
  readonly parse: (text: string) => NumberForm;
  /** The `number` that `text` is in full, as its form, or `undefined`. */
  readonly tryParse: (text: string) => NumberForm | undefined;
  /** Whether `text` is a `number` in full. */
  readonly isValid: (text: string) => boolean;
  /** Why and where {@link parse} would refuse `text`, or `undefined` where it would not. */
  readonly refusal: (text: string) => NumberRefusal | undefined;

  /**
   * Where the `number` that opens `text` at `from` ends, for a tokenizer reading one out of a
   * larger text: the index after it, whose character, or the end, continues no `number`. It is
   * never refused for a length. `from`
   * is 0 unless given, and the index answered counts from the start of `text`, as `from` does.
   *
   * It commits as `parse` does and never gives back a point or an exponent it took: `12,` ends
   * at 2 and `01` at 1, while `1.x` is refused at its `x`, not read as `1`.
   *
   * @throws NumberSyntaxError where the text stops being a `number` before one is whole: at the
   *   first character no `number` continues with, as `CHARACTER`, or at the end of the text, as
   *   `END`. Its index counts from the start of `text`.
   * @throws TypeError if `text` is not a string or `from` is not an integer
   * @throws RangeError if `from` is not within `text`, its end included
   */
  readonly scan: (text: string, from?: number) => number;
  /**
   * Where the `number` that opens `text` at `from` ends, or `undefined` where {@link scan}
   * throws. It throws nothing.
   */
  readonly tryScan: (text: string, from?: number) => number | undefined;
  /**
   * Why and where {@link scan} would refuse the `number` that opens `text` at `from`, as data and
   * without an error made: the reason and the index the `NumberSyntaxError` states, the index
   * counted from the start of `text`, frozen; or `undefined` where {@link scan} would answer an
   * end.
   *
   * @throws TypeError if `text` is not a string or `from` is not an integer
   * @throws RangeError if `from` is not within `text`, its end included
   */
  readonly scanRefusal: (text: string, from?: number) => NumberSyntaxRefusal | undefined;

  /**
   * Whether `text` is a `hex-float` in full, whatever its value. It is the one question a grammar
   * answers of one: a parser's `parseHexFloat` and `parseHexFloat32` read its value, and it has no
   * form.
   */
  readonly isHexFloat: (text: string) => boolean;

  /** The `rational` that `text` is in full, as its form. */
  readonly parseRational: (text: string) => RationalForm;
  /** The `rational` that `text` is in full, as its form, or `undefined`. */
  readonly tryParseRational: (text: string) => RationalForm | undefined;
  /** Whether `text` is a `rational` in full. */
  readonly isRational: (text: string) => boolean;
  /** Why and where {@link parseRational} would refuse `text`, or `undefined` where it would not. */
  readonly rationalRefusal: (text: string) => NumberRefusal | undefined;

  /** The `complex` that `text` is in full, as its form. */
  readonly parseComplex: (text: string) => ComplexForm;
  /** The `complex` that `text` is in full, as its form, or `undefined`. */
  readonly tryParseComplex: (text: string) => ComplexForm | undefined;
  /** Whether `text` is a `complex` in full. */
  readonly isComplex: (text: string) => boolean;
  /** Why and where {@link parseComplex} would refuse `text`, or `undefined` where it would not. */
  readonly complexRefusal: (text: string) => NumberRefusal | undefined;
}

const SWITCHES = [
  'allowPlusSign',
  'allowLeadingPoint',
  'allowSeparators',
  'allowRadixPrefixes',
  'allowSpecialValues',
] as const;

/** The switches and the lengths a grammar reads by. */
export type Settings = Switches & Lengths;

/** Each switch as given, or off, no combination of them being refused, and the lengths. */
function decided(options: NumberGrammarOptions): Settings {
  const given: unknown = options;
  if (typeof given !== 'object' || given === null) {
    throw new TypeError('options must be an object');
  }
  const settings = {
    allowPlusSign: false,
    allowLeadingPoint: false,
    allowSeparators: false,
    allowRadixPrefixes: false,
    allowSpecialValues: false,
    ...settledLengths(options),
  };
  for (const name of SWITCHES) {
    const allow: unknown = options[name];
    if (allow !== undefined && typeof allow !== 'boolean') {
      throw new TypeError(`${name} must be a boolean`);
    }
    settings[name] = allow === true;
  }
  return Object.freeze(settings);
}

/**
 * Makes the grammar of the switches given, every other being off, of the texts whose length the
 * options admit. In ABNF (RFC 5234), except that a quoted string matches its exact characters and
 * not either case: the radix prefixes and the special values are lower case only, and `e`/`E` and
 * `p`/`P` are each written out. A rule marked with a switch is absent where the switch is off.
 *
 * ```
 * number          = special-value / based-integer / float / integer
 * lead-sign       = "+" / "-"                         ; "+" only with allowPlusSign
 * sign            = "+" / "-"
 * sep             = "_"                               ; only with allowSeparators
 * digits          = DIGIT *( [sep] DIGIT )
 * decimal-natural = "0" / ( nonzero-digit *( [sep] DIGIT ) )
 * nonzero-digit   = %x31-39
 * integer         = [lead-sign] decimal-natural
 * based-integer   = [lead-sign] ( "0x" hex-digits / "0o" octal-digits / "0b" binary-digits )
 *                                                     ; only with allowRadixPrefixes
 * hex-digits      = HEXDIG *( [sep] HEXDIG )
 * octal-digits    = ODIGIT *( [sep] ODIGIT )
 * binary-digits   = BDIGIT *( [sep] BDIGIT )
 * float           = [lead-sign] decimal-float
 * decimal-float   = decimal-natural "." digits [ exponent ]
 *                 / "." digits [ exponent ]           ; only with allowLeadingPoint
 *                 / decimal-natural exponent
 * exponent        = ( "e" / "E" ) [sign] digits
 * special-value   = [lead-sign] infinity / ".nan"     ; only with allowSpecialValues
 * infinity        = ".inf" / ".infinity"
 *
 * rational        = [lead-sign] decimal-natural "/" denominator
 * denominator     = nonzero-digit *( [sep] DIGIT )
 * hex-float       = [lead-sign] "0x" hex-digits [ "." hex-digits ] hex-exponent
 *                 / [lead-sign] "0x" "." hex-digits hex-exponent
 * hex-exponent    = ( "p" / "P" ) [sign] digits
 * complex         = [lead-sign] magnitude sign magnitude imag-unit
 *                 / [lead-sign] magnitude imag-unit
 * magnitude       = decimal-natural [ "." digits ] [ exponent ]
 *                 / "." digits [ exponent ]           ; only with allowLeadingPoint
 * imag-unit       = "i" / "j"
 *
 * DIGIT = %x30-39    ODIGIT = %x30-37    BDIGIT = "0" / "1"    HEXDIG = DIGIT / %x41-46 / %x61-66
 * ```
 *
 * The hex float is C99's hexadecimal floating constant, the form IEEE 754 names for a
 * hexadecimal significand, except that its prefix is lower case only, a digit follows a point,
 * it has no suffix, and it may open with a sign. Its `0x` is its own and not a radix prefix:
 * `allowRadixPrefixes` does not govern it, and nor does `allowLeadingPoint` its `0x.8p1`. The
 * special values are those of YAML's core schema, in lower case only, with `.infinity` beside
 * `.inf`.
 *
 * @throws RangeError if a length is out of its range, or `minLength` is above `maxLength`, given or
 *   by default
 * @throws TypeError if `options` is not an object, a switch is given and is not a boolean, or a
 *   length is given and is not a number
 */
export function numberGrammar(options: NumberGrammarOptions = {}): NumberGrammar {
  const settings = decided(options);
  const numbers = entryPoints(number, numberForm, settings);
  const rationals = entryPoints(rational, rationalForm, settings);
  const complexes = entryPoints(complex, complexForm, settings);
  /** The end of the `number` at `from`, or the complement of the index it is refused at. */
  const scanned = (text: string, from: number): number => {
    if (typeof text !== 'string') {
      throw new TypeError('text must be a string');
    }
    if (!Number.isInteger(from)) {
      throw new TypeError('from must be an integer');
    }
    if (from < 0 || from > text.length) {
      throw new RangeError('from must be within the text');
    }
    return number(text, from, settings);
  };
  const grammar: NumberGrammar = Object.freeze({
    options: settings,
    parse: numbers.parse,
    tryParse: numbers.tryParse,
    isValid: numbers.is,
    refusal: numbers.refusal,
    scan: (text: string, from = 0): number => {
      const end = scanned(text, from);
      if (end < 0) {
        throw new NumberSyntaxError(reasonAt(~end, text), ~end);
      }
      return end;
    },
    tryScan: (text: string, from = 0): number | undefined => {
      if (typeof text !== 'string' || !Number.isInteger(from) || from < 0 || from > text.length) {
        return undefined;
      }
      const end = number(text, from, settings);
      return end < 0 ? undefined : end;
    },
    scanRefusal: (text: string, from = 0): NumberSyntaxRefusal | undefined => {
      const end = scanned(text, from);
      return end < 0 ? refusedAt(~end, text) : undefined;
    },
    isHexFloat: (text: string): boolean => isOf(hexFloat, text, settings),
    parseRational: rationals.parse,
    tryParseRational: rationals.tryParse,
    isRational: rationals.is,
    rationalRefusal: rationals.refusal,
    parseComplex: complexes.parse,
    tryParseComplex: complexes.tryParse,
    isComplex: complexes.is,
    complexRefusal: complexes.refusal,
  });
  SETTINGS_OF.set(grammar, settings);
  return grammar;
}

/** The settings of each grammar made here, which a parser reads by and no other object has. */
const SETTINGS_OF = new WeakMap<object, Settings>();

/** The settings of a grammar {@link numberGrammar} made, or `undefined` for any other value. */
export function settingsOf(grammar: unknown): Settings | undefined {
  return typeof grammar === 'object' && grammar !== null ? SETTINGS_OF.get(grammar) : undefined;
}

/** Why a text is refused at `index`: its end, or a character no text of the form continues with. */
function reasonAt(index: number, text: string): NumberSyntaxReason {
  return index === text.length ? 'END' : 'CHARACTER';
}

/** The refusal of `text` at `index`, as the data a `NumberSyntaxError` states; frozen. */
function refusedAt(index: number, text: string): NumberSyntaxRefusal {
  return Object.freeze({ reason: reasonAt(index, text), index });
}

/**
 * A rule of the grammar: the end of what it reads from `at`, or the complement of an index.
 *
 * A minor version may add a reason; a caller that matches every reason keeps a default case.
 */
export type Rule = (text: string, at: number, switches: Switches) => number;

/** Whether `text` is, in full and within the lengths, what `rule` reads. */
function isOf(rule: Rule, text: string, settings: Settings): boolean {
  return (
    typeof text === 'string' &&
    brokenLength(text, settings) === undefined &&
    refusal(rule(text, 0, settings), text) === MATCH
  );
}

/** The four entry points of one form: its rule, and what takes apart a text the rule read. */
function entryPoints<F>(
  rule: Rule,
  form: (text: string, switches: Switches) => F,
  settings: Settings,
): {
  readonly parse: (text: string) => F;
  readonly tryParse: (text: string) => F | undefined;
  readonly is: (text: string) => boolean;
  readonly refusal: (text: string) => NumberRefusal | undefined;
} {
  const is = (text: string): boolean => isOf(rule, text, settings);
  return {
    parse: (text) => {
      if (typeof text !== 'string') {
        throw new TypeError('text must be a string');
      }
      const broken = brokenLength(text, settings);
      if (broken !== undefined) {
        throw refusalError(broken, text);
      }
      const index = refusal(rule(text, 0, settings), text);
      if (index !== MATCH) {
        throw new NumberSyntaxError(reasonAt(index, text), index);
      }
      return form(text, settings);
    },
    tryParse: (text) => (is(text) ? form(text, settings) : undefined),
    is,
    refusal: (text) => {
      if (typeof text !== 'string') {
        throw new TypeError('text must be a string');
      }
      const broken = brokenLength(text, settings);
      if (broken !== undefined) {
        return Object.freeze(broken);
      }
      const index = refusal(rule(text, 0, settings), text);
      return index === MATCH ? undefined : refusedAt(index, text);
    },
  };
}

/**
 * The grammar with every switch off, whose `number` is exactly that of JSON, RFC 8259 section 6: an
 * optional minus, an integer part with no leading zero, an optional fraction of at least one digit,
 * and an optional exponent of at least one digit. Its texts are of at most 128 code points, the
 * default, which RFC 8259 does not say; `numberGrammar({ maxLength })` makes one of another bound.
 */
export const JSON_NUMBER_GRAMMAR: NumberGrammar = numberGrammar();
