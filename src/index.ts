/**
 * A number's text, read in full against a grammar of five switches and two lengths, and its
 * value.
 *
 * A grammar takes a text apart into a form: the parts of the number as they are written, digits,
 * separators, radix and sign each as they stand. The value is read from the form, so that equal
 * values read equal: `255` and `0xFF`, `.5` and `0.5`, `1_000` and `1000`.
 *
 * What is exact and what is not: an integer is a `bigint`, a decimal is a {@link Decimal}, a
 * rational is a pair of `bigint`s and a complex number a pair of decimals, each exactly. A float is
 * the nearest to the value, which may be an infinity or a zero: a binary64 is what the functions
 * named `...ToNumber` answer and a parser's `parseNumber` and `parseHexFloat`, and a binary32, held
 * in a `number`, its `parseBinary32` and `parseHexFloat32`. `bigintToSafeInteger` and a parser's
 * `parseSafeInteger` answer a `number` that is exact or refuse. A parser's bounds and step judge the
 * exact value a text writes, never the float it rounds to.
 *
 * A text of more than 128 code points is refused unless the grammar is given another `maxLength`.
 * A refusal is one of three kinds, told apart: a text that is no number, one an option refuses, and
 * a value past a limit of the read that no option moves.
 *
 * This is the whole surface, an explicit list.
 */

// The grammar: five switches and two lengths, and the grammar of JSON, with every switch off.
export {
  JSON_NUMBER_GRAMMAR,
  numberGrammar,
  type NumberGrammar,
  type NumberGrammarOptions,
} from './grammar.js';

// A text read straight to its value and judged against bounds and a step.
export { numberParser, type NumberParser, type NumberParserOptions } from './parser.js';
export {
  numberOptionViolations,
  type NumberConstraintOptions,
  type NumberOptionRule,
  type NumberOptionViolation,
} from './constraints.js';

// Why a text, or the value it writes, was refused: thrown, and as data.
export {
  isNumberParserError,
  NumberConstraintError,
  NumberLimitError,
  NumberSyntaxError,
  type NumberConstraint,
  type NumberConstraintRefusal,
  type NumberLimit,
  type NumberLimitRefusal,
  type NumberParserError,
  type NumberRefusal,
  type NumberSyntaxReason,
  type NumberSyntaxRefusal,
} from './errors.js';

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
