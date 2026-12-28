/**
 * A number's text, read in full against a grammar of seven switches, three bounds on digits and two
 * lengths, and its value; and a value written as text.
 *
 * A grammar takes a text apart into a form: the parts of the number as they are written, digits,
 * separators, radix and sign each as they stand. A format reads a text straight to its value, one
 * format a type: an integer, a decimal, a float of binary64 or binary32, a rational and a complex
 * number, each made from its own options and each writing its value back as text.
 *
 * What is exact and what is not: an integer is a `bigint`, a decimal is a {@link Decimal}, a
 * rational is a pair of `bigint`s and a complex number a pair of decimals, each exactly. A float is
 * the nearest to the value, which may be an infinity or a zero, a binary32 held in a `number`. A
 * format's bounds and step judge the exact value a text writes, but for a float's bounds, which are
 * rounded to its width and judge the float.
 *
 * A text of more than 128 code points is refused unless the options give another `maxLength`. A
 * refusal is one of three kinds, told apart: a text that is no number, one an option refuses, and a
 * value past a limit of the read that no option moves. A write refuses where the read of the text it
 * would write refuses, and a float format of binary32 a `number` that is no binary32.
 *
 * This is the whole surface, an explicit list.
 */

// The grammar, and the grammar of JSON, with every switch off.
export {
  JSON_NUMBER_GRAMMAR,
  numberGrammar,
  type NumberGrammar,
  type NumberGrammarOptions,
  type ResolvedNumberGrammarOptions,
} from './grammar.js';

// The formats, one a type.
export {
  INTEGER_READ_REFUSAL,
  INTEGER_WRITE_REFUSAL,
  integerFormat,
  STANDARD_INTEGER_FORMAT,
  type IntegerBound,
  type IntegerFormat,
  type IntegerFormatOptions,
  type IntegerReadRefusal,
  type IntegerWriteRefusal,
  type ResolvedIntegerFormatOptions,
} from './integerFormat.js';
export {
  DECIMAL_READ_REFUSAL,
  DECIMAL_WRITE_REFUSAL,
  decimalFormat,
  STANDARD_DECIMAL_FORMAT,
  type DecimalBound,
  type DecimalFormat,
  type DecimalFormatOptions,
  type DecimalReadRefusal,
  type DecimalWriteRefusal,
  type ResolvedDecimalFormatOptions,
} from './decimalFormat.js';
export {
  decimalWriter,
  type DecimalRounding,
  type DecimalWriter,
  type DecimalWriterOptions,
  type ResolvedDecimalWriterOptions,
} from './decimalWriter.js';
export {
  FLOAT_READ_REFUSAL,
  FLOAT_WRITE_REFUSAL,
  floatFormat,
  STANDARD_FLOAT_FORMAT,
  type FloatFormat,
  type FloatFormatOptions,
  type FloatReadRefusal,
  type FloatWidth,
  type FloatWriteRefusal,
  type ResolvedFloatFormatOptions,
} from './floatFormat.js';
export {
  RATIONAL_READ_REFUSAL,
  RATIONAL_WRITE_REFUSAL,
  rationalFormat,
  STANDARD_RATIONAL_FORMAT,
  type RationalFormat,
  type RationalFormatOptions,
  type RationalReadRefusal,
  type RationalWriteRefusal,
} from './rationalFormat.js';
export {
  COMPLEX_READ_REFUSAL,
  COMPLEX_WRITE_REFUSAL,
  complexFormat,
  STANDARD_COMPLEX_FORMAT,
  type ComplexFormat,
  type ComplexFormatOptions,
  type ComplexReadRefusal,
  type ComplexWriteRefusal,
} from './complexFormat.js';

// The bounds, the step and the size a format is made with, and why options make none.
export {
  numberOptionViolations,
  type IntegerSize,
  type NumberBound,
  type NumberConstraintOptions,
  type NumberOptionName,
  type NumberOptionRule,
  type NumberOptionsJudged,
  type NumberOptionViolation,
} from './constraints.js';

// Why a text, or the value it writes, was refused.
export {
  isNumberParserError,
  NumberConstraintError,
  NumberLimitError,
  NumberSyntaxError,
  NumberTextError,
  type NumberConstraint,
  type NumberLimit,
  type NumberParserError,
  type NumberSyntaxReason,
  type NumberTextReason,
} from './errors.js';
export type { LengthConstraint } from './length.js';

// The forms a grammar takes a text apart into.
export type {
  BasedIntegerForm,
  ComplexForm,
  ExponentPart,
  FloatForm,
  IntegerForm,
  NumberForm,
  NumberRadix,
  NumberSign,
  RationalForm,
  SpecialValueForm,
  SpecialValueKind,
} from './forms.js';

// What a form's value is, and a `number` written back.
export {
  floatText,
  numberFormToBigInt,
  numberFormToDecimal,
  numberFormToNumber,
} from './values.js';

// The exact values the host has no type for.
export { compareDecimals, decimalText, type Decimal } from './decimal.js';
export {
  compareRationals,
  rational,
  rationalFormToRational,
  rationalText,
  type Rational,
} from './rational.js';
export { complexFormToComplex, type Complex } from './complex.js';

// An exact value as another of the host's kinds of number.
export {
  bigintToSafeInteger,
  decimalFromBigInt,
  decimalFromNumber,
  decimalToNumber,
} from './narrowing.js';
