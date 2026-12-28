import { NumberConstraintError, NumberSyntaxError } from './errors.js';
import { checkedText, isFault, part, rangeOf, readsOf, type Fault, type Reads } from './format.js';
import type { ComplexForm, NumberForm, RationalForm } from './forms.js';
import {
  copied,
  GRAMMAR_OPTIONS,
  settledGrammar,
  type NumberGrammarOptions,
  type ResolvedNumberGrammarOptions,
  type Settings,
} from './options.js';
import { judgedNumber, judgedRule, scanned } from './reading.js';
import { complex, complexForm, hexFloat, rational, rationalForm } from './scanner.js';

export type { NumberGrammarOptions, ResolvedNumberGrammarOptions } from './options.js';

/**
 * A number grammar: its options, and the reads of a text against it to its form. There are
 * three forms, each read only through its own reads: `number`, which is one of four alternatives
 * no two of which match one text, and beside it a rational and a complex number, neither of
 * which `parse` reads. Nor does it read a hexadecimal float, which has no form: `isHexFloat`
 * answers whether a text is one, and a float format's `readHexFloat` reads its value.
 *
 * Each read takes a text and a range of it, `from` 0 and `to` the text's end where they are not
 * given, and reads the whole range or nothing: a range the grammar does not match in full is
 * refused, never read as the number it begins with. `scan` and `tryScan` alone read a `number` out
 * of a larger text. Every index a refusal holds counts into the text as given.
 *
 * - `parse...` answers the form. It throws a {@link NumberConstraintError} whose constraint is
 *   `MIN_LENGTH` or `MAX_LENGTH`, with the bound and the count, for a text of a length the options
 *   do not admit, judged before any character is read, so whether or not the text is of the form.
 *   Any other it refuses with a {@link NumberSyntaxError}: `CHARACTER` or `END` at the first
 *   character no text of the form continues with; `NAN` or `INFINITY` at the range's start for a
 *   special value whole that `allowSpecialValues` leaves out; and of a rational or a complex
 *   number, `SPECIAL_VALUE` there for one it lets in, which neither holds. It throws a `TypeError`
 *   for a text that is not a string, and a `RangeError` for a range that is not one of it.
 * - `tryParse...` answers the form, or `undefined` where the text is refused or is not a string.
 * - `isValid`, `isRational` and `isComplex` answer whether the text is of the form.
 *
 * A scan holds no length: it makes nothing, and its answer is where the number ends. It tells
 * whether a text past `maxLength` has a number's form: `tryScan(text) === text.length`.
 *
 * It is frozen, holds no state, and its reads may be called apart from it.
 */
export interface NumberGrammar {
  /** The options as they hold, a frozen copy. */
  readonly options: ResolvedNumberGrammarOptions;

  /** The `number` that the range of `text` is in full, as its form. */
  readonly parse: (text: string, from?: number, to?: number) => NumberForm;
  /** The `number` that the range of `text` is in full, as its form, or `undefined`. */
  readonly tryParse: (text: string, from?: number, to?: number) => NumberForm | undefined;
  /** Whether the range of `text` is a `number` in full. */
  readonly isValid: (text: string, from?: number, to?: number) => boolean;

  /**
   * Where the `number` that opens `text` at `from` ends, for a tokenizer reading one out of a
   * larger text: the index after it, whose character, or the end of the range, continues no
   * `number`. It is never refused for a length. `from` is 0 and `to` the text's end unless given,
   * and the index answered counts from the start of `text`, as `from` does.
   *
   * It commits as `parse` does and never gives back a point or an exponent it took: `12,` ends
   * at 2 and `01` at 1, while `1.x` is refused at its `x`, not read as `1`. Nor does it end between
   * two digits that a bound on digits parts, or before a point or an exponent's letter that a
   * decimal's bound refuses: under a `maxIntegerDigits` of 3, `1234` is refused at 3.
   *
   * @throws NumberSyntaxError where the text stops being a `number` before one is whole: at the
   *   first character no `number` continues with, as `CHARACTER`, or at the end of the range, as
   *   `END`; and, where `allowSpecialValues` is off and the grammar with it on would end after a
   *   special value, `NAN` or `INFINITY` at `from`. Its index counts from the start of `text`.
   * @throws TypeError if `text` is not a string
   * @throws RangeError if the range is not one of the text
   */
  readonly scan: (text: string, from?: number, to?: number) => number;
  /**
   * Where the `number` that opens `text` at `from` ends, or `undefined` where {@link scan}
   * refuses it or `text` is not a string.
   *
   * @throws RangeError if the range is not one of the text
   */
  readonly tryScan: (text: string, from?: number, to?: number) => number | undefined;

  /**
   * Whether the range of `text` is a `hex-float` in full, whatever its value. It is the one
   * question a grammar answers of one: a float format's `readHexFloat` reads its value, and it has
   * no form.
   */
  readonly isHexFloat: (text: string, from?: number, to?: number) => boolean;

  /** The `rational` that the range of `text` is in full, as its form. */
  readonly parseRational: (text: string, from?: number, to?: number) => RationalForm;
  /** The `rational` that the range of `text` is in full, as its form, or `undefined`. */
  readonly tryParseRational: (text: string, from?: number, to?: number) => RationalForm | undefined;
  /** Whether the range of `text` is a `rational` in full. */
  readonly isRational: (text: string, from?: number, to?: number) => boolean;

  /**
   * The `complex` that the range of `text` is in full, as its form: a real and an imaginary
   * part, an imaginary part alone, or a real part alone, which is a complex number whose imaginary
   * part is zero.
   */
  readonly parseComplex: (text: string, from?: number, to?: number) => ComplexForm;
  /** The `complex` that the range of `text` is in full, as its form, or `undefined`. */
  readonly tryParseComplex: (text: string, from?: number, to?: number) => ComplexForm | undefined;
  /** Whether the range of `text` is a `complex` in full. */
  readonly isComplex: (text: string, from?: number, to?: number) => boolean;
}

/** The library's own error for a fault of a grammar's read, each index moved by `from`. */
export function grammarError(fault: Fault, from: number): Error {
  switch (fault.fault) {
    case 'SYNTAX':
      return new NumberSyntaxError(fault.reason, fault.index + from);
    case 'LENGTH':
      return new NumberConstraintError(fault.constraint, fault.bound, fault.count?.());
    default:
      throw new Error('a grammar refuses for its length and its syntax alone');
  }
}

/** The reads of a form judged by `judge`, each fault thrown as the library's own error. */
function grammarReads<F>(judge: (text: string) => F | Fault): Reads<F> {
  return readsOf(judge, (_text, from, _to, fault) => grammarError(fault, from));
}

/**
 * Makes the grammar of the options given, every switch off and every bound unset that is not
 * given, of the texts whose length the options admit. Each option is read once, into a copy. In
 * ABNF (RFC 5234), except that a quoted string matches its exact characters and not either case:
 * the radix prefixes and the special values are lower case only, and `e`/`E` and `p`/`P` are each
 * written out. A rule marked with a switch is absent where the switch is off; the bounds on digits
 * ({@link NumberGrammarOptions}) narrow `natural`, `digits` and `decimal` of `number` alone.
 *
 * ```
 * number          = special-value / based-integer / decimal / integer
 * lead-sign       = "+" / "-"                         ; "+" only with allowPlusSign
 * sign            = "+" / "-"
 * sep             = "_"                               ; only with allowSeparators
 * digits          = DIGIT *( [sep] DIGIT )
 * natural         = "0" / ( nonzero-digit *( [sep] DIGIT ) )
 *                 / digits                            ; only with allowLeadingZeros
 * nonzero-digit   = %x31-39
 * integer         = [lead-sign] natural
 * based-integer   = [lead-sign] ( "0x" hex-digits / "0o" octal-digits / "0b" binary-digits )
 *                                                     ; only with allowRadixPrefixes
 * hex-digits      = HEXDIG *( [sep] HEXDIG )
 * octal-digits    = ODIGIT *( [sep] ODIGIT )
 * binary-digits   = BDIGIT *( [sep] BDIGIT )
 * decimal         = [lead-sign] natural "." digits [ exponent ]
 *                 / [lead-sign] "." digits [ exponent ]   ; only with allowLeadingPoint
 *                 / [lead-sign] natural exponent
 * exponent        = ( "e" / "E" ) [sign] digits       ; none with refuseExponent
 * special-value   = [lead-sign] infinity / ".nan"     ; only with allowSpecialValues
 * infinity        = ".inf" / ".infinity"
 *
 * rational        = [lead-sign] natural "/" denominator
 * denominator     = nonzero-digit *( [sep] DIGIT )
 *                 / *( "0" [sep] ) nonzero-digit *( [sep] DIGIT )
 *                                                     ; only with allowLeadingZeros
 * hex-float       = [lead-sign] "0x" hex-digits [ "." hex-digits ] hex-exponent
 *                 / [lead-sign] "0x" "." hex-digits hex-exponent
 * hex-exponent    = ( "p" / "P" ) [sign] digits
 * complex         = [lead-sign] magnitude sign magnitude imag-unit
 *                 / [lead-sign] magnitude imag-unit
 *                 / [lead-sign] magnitude          ; a real alone
 * magnitude       = natural [ "." digits ] [ exponent ]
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
 * `.inf`. A denominator whose run is whole and of zeros alone is refused at its first character.
 *
 * @throws RangeError if a length or a bound on digits is out of its range,
 *   `maxDecimalIntegerDigits` is above `maxIntegerDigits`, or `minLength` is above `maxLength`,
 *   given or by default
 * @throws TypeError if `options` is not an object, gives an option the grammar does not take, a
 *   size or a bound on the value among them, a switch is given and is not a boolean, or a length or
 *   a bound is given and is not a number
 */
export function numberGrammar(options: NumberGrammarOptions = {}): NumberGrammar {
  const { settings, stated } = settledGrammar(copied(options, GRAMMAR_OPTIONS, 'grammar'));
  return grammarOf(settings, Object.freeze(stated));
}

/** The grammar of settled options. */
export function grammarOf(settings: Settings, stated: ResolvedNumberGrammarOptions): NumberGrammar {
  const numbers = grammarReads((text) => judgedNumber(text, settings));
  const formed =
    <F>(rule: typeof rational, form: (text: string, switches: Settings) => F) =>
    (text: string): F | Fault => {
      const judged = judgedRule(rule, text, settings);
      return judged === true ? form(text, settings) : judged;
    };
  const rationals = grammarReads(formed(rational, rationalForm));
  const complexes = grammarReads(formed(complex, complexForm));
  const hexFloats = grammarReads((text) => {
    const judged = judgedRule(hexFloat, text, settings);
    return judged === true ? Object.freeze({}) : judged;
  });
  /** The end of the `number` opening the range, into the text, or its fault. */
  const scan = (text: string, from: number, to: number): number | Fault => {
    const end = scanned(part(text, from, to), settings);
    return isFault(end) ? end : end + from;
  };
  return Object.freeze({
    options: stated,
    parse: numbers.judged,
    tryParse: numbers.quiet,
    isValid: numbers.isValid,
    scan: (text: string, from?: number, to?: number): number => {
      const plain = checkedText(text);
      const [start, end] = rangeOf(plain, from, to);
      const answer = scan(plain, start, end);
      if (isFault(answer)) {
        throw grammarError(answer, start);
      }
      return answer;
    },
    tryScan: (text: string, from?: number, to?: number): number | undefined => {
      if (typeof text !== 'string') {
        return undefined;
      }
      const [start, end] = rangeOf(text, from, to);
      const answer = scan(text, start, end);
      return isFault(answer) ? undefined : answer;
    },
    isHexFloat: hexFloats.isValid,
    parseRational: rationals.judged,
    tryParseRational: rationals.quiet,
    isRational: rationals.isValid,
    parseComplex: complexes.judged,
    tryParseComplex: complexes.quiet,
    isComplex: complexes.isValid,
  });
}

/**
 * The grammar with every switch off and no bound on digits, whose `number` is exactly that of
 * JSON, RFC 8259 section 6: an optional minus, an integer part with no leading zero, an optional
 * fraction of at least one digit, and an optional exponent of at least one digit. Its texts are of
 * at most 128 code points, the default, which RFC 8259 does not say; `numberGrammar({ maxLength })`
 * makes one of another bound.
 */
export const JSON_NUMBER_GRAMMAR: NumberGrammar = numberGrammar();
