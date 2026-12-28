import { GREATEST_EXPONENT, LEAST_EXPONENT, type Decimal } from './decimal.js';
import { NumberLimitError } from './errors.js';
import { written, writtenOf, type Binary, type Written } from './exact.js';
import type {
  BasedIntegerForm,
  ExponentPart,
  FloatForm,
  IntegerForm,
  NumberForm,
} from './forms.js';
import { LONGEST } from './length.js';

/**
 * What a form's value is. A form is the text taken apart, so two forms of one number differ:
 * `255` and `0xFF`, `.5` and `0.5`, `1_000` and `1000`. Each pair is one value here.
 */

const SEPARATOR = 0x5f;
const ZERO = 0x30;

function isDigit(unit: number, radix: 2 | 8 | 10 | 16): boolean {
  switch (radix) {
    case 10:
      return unit >= 0x30 && unit <= 0x39;
    case 16:
      return (
        (unit >= 0x30 && unit <= 0x39) ||
        (unit >= 0x41 && unit <= 0x46) ||
        (unit >= 0x61 && unit <= 0x66)
      );
    case 8:
      return unit >= 0x30 && unit <= 0x37;
    case 2:
      return unit === 0x30 || unit === 0x31;
  }
}

/**
 * A run of digits with its separators left out. Each unit is judged here, since the host's
 * readers of digits take more than digits: `BigInt` reads space around them and a prefix.
 *
 * @throws RangeError if `run` is empty or holds anything but digits of `radix` and separators
 */
export function plainDigits(run: string, radix: 2 | 8 | 10 | 16): string {
  if (typeof run !== 'string') {
    throw new TypeError('the digits of a form must be a string');
  }
  let plain = '';
  let from = 0;
  for (let i = 0; i < run.length; i++) {
    const unit = run.charCodeAt(i);
    if (unit === SEPARATOR) {
      plain += run.slice(from, i);
      from = i + 1;
    } else if (!isDigit(unit, radix)) {
      throw new RangeError(`the digits of a form are not all digits of radix ${String(radix)}`);
    }
  }
  plain = from === 0 ? run : plain + run.slice(from);
  if (plain.length === 0) {
    throw new RangeError('a form has no digit where it must have one');
  }
  return plain;
}

/** The exponent a part states, with its sign. */
function exponentValue(part: ExponentPart): bigint {
  const magnitude = BigInt(plainDigits(part.digits, 10));
  return part.sign === 'MINUS' ? -magnitude : magnitude;
}

const RADIXES = {
  HEX: { radix: 16, prefix: '0x' },
  OCTAL: { radix: 8, prefix: '0o' },
  BINARY: { radix: 2, prefix: '0b' },
} as const;

/** The integer the digits of an integer form or a based integer form are, its sign aside. */
function integerMagnitude(form: IntegerForm | BasedIntegerForm): bigint {
  if (form.kind === 'INTEGER') {
    return BigInt(plainDigits(form.digits, 10));
  }
  // A form may come from code that is not typed, so a kind or a radix the type excludes is refused.
  if (!Object.hasOwn(RADIXES, form.radix)) {
    throw new TypeError('not an integer form or a based integer form');
  }
  const { radix, prefix } = RADIXES[form.radix];
  return BigInt(prefix + plainDigits(form.digits, radix));
}

/**
 * The integer an integer form or a based integer form is, exactly: `255` and `0xFF` are both
 * 255n, and `-0` is 0n.
 *
 * @throws TypeError if `form` is neither kind
 * @throws RangeError if its digits are not digits of its radix, which no form the grammar gives is
 */
export function numberFormToBigInt(form: IntegerForm | BasedIntegerForm): bigint {
  const magnitude = integerMagnitude(form);
  return form.sign === 'MINUS' ? -magnitude : magnitude;
}

/**
 * The decimal a float form is, exactly, with the digits it is written with: `1.50` is 150 and
 * -2, `.5` is 5 and -1, `1e5` is 1 and 5, and `6.02e23` is 602 and 21. A decimal has no negative
 * zero, so `-0.0` is 0 and -1. A zero has no power of ten above 0, so `0e3` is 0 and 0, and none
 * below decimal128's least, so `0e-9999` is 0 and -6,176.
 *
 * @throws TypeError if `form` is not a float form
 * @throws NumberLimitError of `EXPONENT` if the decimal is not zero and the power of ten of its
 *   leading digit is outside IEEE 754 decimal128's, -6,176 to 6,144, as that of `1e6145` and of
 *   `1e-6177` is, with the end it is past as its `bound` and no index, as `parseDecimal` refuses
 *   it.
 * @throws RangeError if the form has more than 1,024 digits: a form does not say what grammar read
 *   it, so its digits are held to the most a grammar's text has, and no text has more. Also if its
 *   digits are not decimal digits, which no form the grammar gives is.
 */
export function numberFormToDecimal(form: FloatForm): Decimal {
  const kind: string = form.kind;
  if (kind !== 'FLOAT') {
    throw new TypeError('not a float form');
  }
  return heldDecimal(form);
}

/**
 * The decimal a form is, or a `RangeError` where it has more digits than any text may, or a
 * {@link NumberLimitError} of `EXPONENT` where its exponent is outside decimal128's.
 */
export function heldDecimal(form: IntegerForm | FloatForm): Decimal {
  const value = heldWithin(form);
  if (typeof value === 'bigint') {
    throw new NumberLimitError('EXPONENT', value);
  }
  return value;
}

/**
 * The decimal a form is, or the end of decimal128's exponents it is past, as a `bigint`; or a
 * `RangeError` where it has more digits than any text may.
 */
export function heldWithin(form: IntegerForm | FloatForm): Decimal | bigint {
  const { digits, exponent } = decimalDigits(form);
  if (digits.length > LONGEST) {
    throw new RangeError(`the form has more than ${String(LONGEST)} digits`);
  }
  return decimalWithinDecimal128(form, digits, exponent);
}

/**
 * The decimal a form is, or, where it is not zero and the power of ten of its leading digit is
 * outside {@link LEAST_EXPONENT} to {@link GREATEST_EXPONENT}, the end it is past, as a `bigint`.
 * It is judged on the digits and the exponent, before an integer is made of them, so an exponent of
 * any length costs nothing. A zero keeps no power of ten above 0 and none below
 * {@link LEAST_EXPONENT}.
 */
export function decimalWithin(form: IntegerForm | FloatForm): Decimal | bigint {
  const { digits, exponent } = decimalDigits(form);
  return decimalWithinDecimal128(form, digits, exponent);
}

function decimalDigits(form: IntegerForm | FloatForm): {
  readonly digits: string;
  readonly exponent: bigint;
} {
  return form.kind === 'INTEGER'
    ? { digits: plainDigits(form.digits, 10), exponent: 0n }
    : floatDigits(form);
}

const LEAST = BigInt(LEAST_EXPONENT);
const GREATEST = BigInt(GREATEST_EXPONENT);

function decimalWithinDecimal128(
  form: IntegerForm | FloatForm,
  digits: string,
  exponent: bigint,
): Decimal | bigint {
  let first = 0;
  while (first < digits.length && digits.charCodeAt(first) === ZERO) {
    first += 1;
  }
  const count = digits.length - first;
  let power = exponent;
  if (count === 0) {
    // Zero times a power of ten is zero: above 0 it writes no digit more, and below decimal128's
    // least it is the zero decimal128 holds.
    power = power > 0n ? 0n : power < LEAST ? LEAST : power;
  } else {
    const leading = BigInt(count - 1) + exponent;
    if (leading < LEAST) {
      return LEAST;
    }
    if (leading > GREATEST) {
      return GREATEST;
    }
  }
  const magnitude = BigInt(digits);
  return Object.freeze({
    unscaled: form.sign === 'MINUS' ? -magnitude : magnitude,
    exponent: Number(power),
  });
}

/**
 * Every digit of a float form, as it is written, and the power of ten they are multiplied by. The
 * digits of the exponent are read and never multiplied out.
 */
export function floatDigits(form: FloatForm): {
  readonly digits: string;
  readonly exponent: bigint;
} {
  const integerDigits = form.integerPart === undefined ? '' : plainDigits(form.integerPart, 10);
  const fractionDigits =
    form.fractionDigits === undefined ? '' : plainDigits(form.fractionDigits, 10);
  const digits = plainDigits(integerDigits + fractionDigits, 10);
  const stated = form.exponent === undefined ? 0n : exponentValue(form.exponent);
  return { digits, exponent: stated - BigInt(fractionDigits.length) };
}

/** The exact value a form that is a number writes, as its digits. */
export function writtenForm(form: IntegerForm | BasedIntegerForm | FloatForm): Written {
  if (form.kind === 'BASED_INTEGER') {
    return writtenOf({ unscaled: numberFormToBigInt(form), exponent: 0n });
  }
  const negative = form.sign === 'MINUS';
  if (form.kind === 'INTEGER') {
    return written(negative, plainDigits(form.digits, 10), 0n);
  }
  const { digits, exponent } = floatDigits(form);
  return written(negative, digits, exponent);
}

/**
 * The `number` nearest to what a form is, an IEEE 754 binary64, which is exact only where the
 * value is one a binary64 holds:
 *
 * - `.nan` is `NaN`, and an infinity is `Infinity` or `-Infinity` by its sign.
 * - An integer or a based integer past 2^53 is rounded to the nearest, ties to the even one, and
 *   to an infinity where it is past what a binary64 holds.
 * - A float is read as the host reads decimal text, to the nearest, and to an infinity or to
 *   zero where it is past what a binary64 holds.
 * - A minus sign before a zero gives `-0`: `-0`, `-0.0` and `-0x0`.
 *
 * @throws TypeError if `form` is of no kind of number form
 * @throws RangeError if its digits are not digits of its radix, which no form the grammar gives is
 */
export function numberFormToNumber(form: NumberForm): number {
  let magnitude: number;
  switch (form.kind) {
    case 'SPECIAL_VALUE':
      magnitude = form.special === 'NAN' ? Number.NaN : Number.POSITIVE_INFINITY;
      break;
    case 'INTEGER':
    case 'BASED_INTEGER':
      // Through the integer, whose rounding to a `number` the language fixes.
      magnitude = Number(integerMagnitude(form));
      break;
    case 'FLOAT': {
      const integerDigits =
        form.integerPart === undefined ? '0' : plainDigits(form.integerPart, 10);
      const fraction =
        form.fractionDigits === undefined ? '' : `.${plainDigits(form.fractionDigits, 10)}`;
      const exponent =
        form.exponent === undefined
          ? ''
          : `e${form.exponent.sign === 'MINUS' ? '-' : ''}${plainDigits(form.exponent.digits, 10)}`;
      magnitude = Number(integerDigits + fraction + exponent);
      break;
    }
    default:
      throw new TypeError('not a number form');
  }
  return form.sign === 'MINUS' ? -magnitude : magnitude;
}

/** The exact value of `text`, which the grammar's `hex-float` has read in full. */
export function hexFloatValue(text: string): Binary {
  const plain = text.replaceAll('_', '');
  const p = Math.max(plain.indexOf('p'), plain.indexOf('P'));
  const [whole = '', fraction = ''] = plain.slice(plain.indexOf('x') + 1, p).split('.');
  return {
    negative: plain.startsWith('-'),
    mantissa: BigInt(`0x${whole}${fraction}`),
    // Each hexadecimal digit after the point is four binary places.
    exponent: BigInt(plain.slice(p + 1)) - 4n * BigInt(fraction.length),
  };
}

/**
 * The `number` nearest to a value written in binary, an IEEE 754 binary64, ties to the even one. A
 * value of at most 53 significant bits within a binary64's range is that `number` exactly; one past
 * the range is an infinity or zero. A minus sign before a zero gives `-0`.
 *
 * It is integer arithmetic alone, so the answer does not depend on how the host reads or rounds
 * text.
 */
export function binaryToNumber({ negative, mantissa, exponent }: Binary): number {
  const magnitude = nearestBinary64(mantissa, exponent);
  return negative ? -magnitude : magnitude;
}

/** The exponent of the lowest bit of a subnormal binary64, and of the lowest of the largest. */
const MIN_QUANTUM = -1074n;
const MAX_QUANTUM = 971n;

/**
 * The binary64 nearest to `mantissa` times two to the power `exponent`, ties to the even one,
 * for `mantissa` not negative. No number larger than the answer's 54 bits or than `mantissa` is
 * made, whatever `exponent` is.
 */
function nearestBinary64(mantissa: bigint, exponent: bigint): number {
  if (mantissa === 0n) {
    return 0;
  }
  const bits = BigInt(mantissa.toString(2).length);
  // The value is at least two to the power `leading` and less than twice that.
  const leading = bits - 1n + exponent;
  if (leading > 1023n) {
    return Number.POSITIVE_INFINITY;
  }
  if (leading < MIN_QUANTUM - 1n) {
    return 0;
  }
  // The answer is a whole number of quanta: 53 bits of them, or fewer where it is subnormal.
  const normal = leading - 52n;
  let quantum = normal > MIN_QUANTUM ? normal : MIN_QUANTUM;
  let count: bigint;
  const shift = exponent - quantum;
  if (shift >= 0n) {
    count = mantissa << shift;
  } else {
    const dropped = -shift;
    count = mantissa >> dropped;
    const remainder = mantissa & ((1n << dropped) - 1n);
    const half = 1n << (dropped - 1n);
    if (remainder > half || (remainder === half && (count & 1n) === 1n)) {
      count += 1n;
    }
  }
  if (count === 1n << 53n) {
    count = 1n << 52n;
    quantum += 1n;
  }
  if (quantum > MAX_QUANTUM) {
    return Number.POSITIVE_INFINITY;
  }
  // The bits of the answer: the exponent field above 52 bits of fraction. A subnormal has the
  // field 0 and its count as the fraction; any other has the 53rd bit of its count implied.
  const field = count >> 52n === 0n ? 0n : quantum + 1075n;
  const view = new DataView(new ArrayBuffer(8));
  view.setBigUint64(0, (field << 52n) | (count & ((1n << 52n) - 1n)));
  return view.getFloat64(0);
}

/**
 * Writes a `number` as text the grammar with every switch on reads back to it: `NaN` as
 * `.nan`, the infinities as `.inf` and `-.inf`, each of which `allowSpecialValues` reads with no
 * other switch, the zeros as `0.0` and `-0.0`, and any other
 * as the shortest decimal that reads back to the same `number`, the host's own, with `.0` after
 * it where it has neither a point nor an exponent, so that the text is a float's and not an
 * integer's. A finite `number` is so written as a number of RFC 8259.
 *
 * @throws TypeError if `value` is not a `number`
 */
export function floatText(value: number): string {
  if (typeof value !== 'number') {
    throw new TypeError('value must be a number');
  }
  if (Number.isNaN(value)) {
    return '.nan';
  }
  if (!Number.isFinite(value)) {
    return value > 0 ? '.inf' : '-.inf';
  }
  if (value === 0) {
    return Object.is(value, -0) ? '-0.0' : '0.0';
  }
  const text = String(value);
  return text.includes('.') || text.includes('e') ? text : `${text}.0`;
}
