import type { Decimal } from './decimal.js';
import type { ComplexForm, NumberSign } from './forms.js';
import { MATCH, number, numberForm, refusal, type Switches } from './scanner.js';
import { heldDecimal } from './values.js';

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
 * What a magnitude may be written with under any grammar: a point to open it, and separators.
 * The other switches reach nothing a magnitude holds.
 */
const MAGNITUDE: Switches = Object.freeze({
  allowPlusSign: false,
  allowLeadingPoint: true,
  allowSeparators: true,
  allowRadixPrefixes: false,
  allowSpecialValues: false,
});

const NOT_A_MAGNITUDE = 'a magnitude of the form is not an unsigned integer or float';

/** The decimal a magnitude is, with the sign written before it. */
function part(sign: NumberSign | undefined, magnitude: string): Decimal {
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
  const { unscaled, exponent } = heldDecimal(form);
  return Object.freeze({ unscaled: sign === 'MINUS' ? -unscaled : unscaled, exponent });
}

/**
 * The complex number a complex form is, each part exact and with the digits it is written with:
 * `3+4i` is 3 and 4, `-3.5-2e1j` is -3.5 and -2e1, and `-2.5j`, which has no real part, is 0
 * and -2.5.
 *
 * @throws NumberLimitError of `EXPONENT` if a part's exponent is outside decimal128's, as
 *   `numberFormToDecimal` refuses it, the whole being refused and no part rounded or made a zero
 * @throws RangeError if a part has more than 1,024 digits, likewise; or if a magnitude is not an
 *   unsigned integer or float, which no form the grammar gives has
 */
export function complexFormToComplex(form: ComplexForm): Complex {
  return Object.freeze({
    real: form.realMagnitude === undefined ? ZERO : part(form.realSign, form.realMagnitude),
    imaginary: part(form.imaginarySign, form.imaginaryMagnitude),
  });
}
