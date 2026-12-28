import type { Decimal } from './decimal.js';
import type { ComplexForm, NumberSign } from './forms.js';
import { MATCH, number, numberForm, refusal, type Switches } from './scanner.js';
import { NumberLimitError } from './errors.js';
import { heldWithin } from './values.js';

/**
 * An exact complex number: a real part and an imaginary part, each an exact decimal with the
 * digits it is written with. Two are the same number where `compareDecimals` answers 0 for each
 * part. It is plain data: any object of this shape is one.
 */
export interface Complex {
  readonly real: Decimal;
  readonly imaginary: Decimal;
}

const ZERO: Decimal = Object.freeze({ unscaled: 0n, exponent: 0 });

/**
 * What a magnitude may be written with under any grammar: a point to open it, separators and
 * leading zeros, and an exponent. The other switches reach nothing a magnitude holds, and no bound
 * on digits holds one.
 */
const MAGNITUDE: Switches = Object.freeze({
  allowPlusSign: false,
  allowLeadingPoint: true,
  allowSeparators: true,
  allowRadixPrefixes: false,
  allowSpecialValues: false,
  allowLeadingZeros: true,
  refuseExponent: false,
  integerDigits: Number.POSITIVE_INFINITY,
  decimalIntegerDigits: Number.POSITIVE_INFINITY,
  fractionDigits: Number.POSITIVE_INFINITY,
});

const NOT_A_MAGNITUDE = 'a magnitude of the form is not an unsigned integer or float';

/**
 * The decimal a magnitude is, with the sign written before it, or the end of decimal128's
 * exponents it is past.
 */
function part(sign: NumberSign | undefined, magnitude: string): Decimal | bigint {
  if (typeof magnitude !== 'string') {
    throw new TypeError('the magnitude of a form must be a string');
  }
  // A magnitude is an unsigned integer or float, so the rule that reads those takes it apart.
  if (refusal(number(magnitude, 0, MAGNITUDE), magnitude) !== MATCH) {
    throw new RangeError(NOT_A_MAGNITUDE);
  }
  const form = numberForm(magnitude, MAGNITUDE);
  if (form.sign !== undefined) {
    throw new RangeError(NOT_A_MAGNITUDE);
  }
  if (form.kind !== 'INTEGER' && form.kind !== 'FLOAT') {
    throw new RangeError(NOT_A_MAGNITUDE);
  }
  const held = heldWithin(form);
  if (typeof held === 'bigint') {
    return held;
  }
  const { unscaled, exponent } = held;
  return Object.freeze({ unscaled: sign === 'MINUS' ? -unscaled : unscaled, exponent });
}

/**
 * The complex number a complex form is, as {@link complexFormToComplex} answers it, or, where a
 * part's exponent is outside decimal128's, the end it is past, of the real part first.
 */
export function complexWithin(form: ComplexForm): Complex | bigint {
  const real = form.realMagnitude === undefined ? ZERO : part(form.realSign, form.realMagnitude);
  if (typeof real === 'bigint') {
    return real;
  }
  const imaginary =
    form.imaginaryMagnitude === undefined
      ? ZERO
      : part(form.imaginarySign, form.imaginaryMagnitude);
  return typeof imaginary === 'bigint' ? imaginary : Object.freeze({ real, imaginary });
}

/**
 * The complex number a complex form is, each part exact and with the digits it is written with:
 * `3+4i` is 3 and 4, `-3.5-2e1j` is -3.5 and -2e1, `-2.5j`, which has no real part, is 0
 * and -2.5, and `42`, a real alone, which has no imaginary part, 42 and 0. A part not written is
 * the zero of no sign, unscaled 0 and exponent 0.
 *
 * @throws NumberLimitError of `EXPONENT` if a part's exponent is outside decimal128's, as
 *   `numberFormToDecimal` refuses it, the whole being refused and no part rounded or made a zero
 * @throws RangeError if a part has more than 1,024 digits, likewise; or if a magnitude is not an
 *   unsigned integer or float, which no form the grammar gives has
 */
export function complexFormToComplex(form: ComplexForm): Complex {
  const value = complexWithin(form);
  if (typeof value === 'bigint') {
    throw new NumberLimitError('EXPONENT', value);
  }
  return value;
}
