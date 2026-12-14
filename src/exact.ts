import type { Decimal } from './decimal.js';

/**
 * An exact value that is held: `unscaled` times ten to the power `exponent`, the exponent of any
 * size.
 */
export interface Exact {
  readonly unscaled: bigint;
  readonly exponent: bigint;
}

/**
 * An exact value as the digits that write it: `digits` times ten to the power `exponent`, with no
 * zero before or after them, so that a number has one such value. Zero is no digits and the
 * exponent 0.
 *
 * Two are compared in this form, so that no exponent, which may be of any size, is multiplied out.
 */
export interface Written {
  readonly negative: boolean;
  readonly digits: string;
  readonly exponent: bigint;
}

const ZERO = 0x30;

/** The value of a run of plain decimal digits, the last of them in the place `exponent` states. */
export function written(negative: boolean, digits: string, exponent: bigint): Written {
  let first = 0;
  while (first < digits.length && digits.charCodeAt(first) === ZERO) {
    first += 1;
  }
  if (first === digits.length) {
    return { negative: false, digits: '', exponent: 0n };
  }
  let end = digits.length;
  while (digits.charCodeAt(end - 1) === ZERO) {
    end -= 1;
  }
  const zeros = digits.length - end;
  return {
    negative,
    digits: digits.slice(first, end),
    exponent: zeros === 0 ? exponent : exponent + BigInt(zeros),
  };
}

/** A value that is held, as its digits. */
export function writtenOf(value: Exact): Written {
  const negative = value.unscaled < 0n;
  const magnitude = negative ? -value.unscaled : value.unscaled;
  return written(negative, magnitude.toString(), value.exponent);
}

/**
 * Orders two values by the numbers they are: negative where `a` is less than `b`, positive where
 * it is greater, and 0 where they are one number.
 */
export function compareWritten(a: Written, b: Written): number {
  const signA = a.digits === '' ? 0 : a.negative ? -1 : 1;
  const signB = b.digits === '' ? 0 : b.negative ? -1 : 1;
  if (signA !== signB) {
    return signA < signB ? -1 : 1;
  }
  if (signA === 0) {
    return 0;
  }
  // The place of the leading digit decides wherever it differs. Where it is the same, the digits
  // stand place under place, so the two are ordered as their digits are as text: the one that
  // runs out first is the lesser, the other going on to a digit that is not zero.
  const leadA = BigInt(a.digits.length) + a.exponent;
  const leadB = BigInt(b.digits.length) + b.exponent;
  if (leadA !== leadB) {
    return leadA < leadB ? -signA : signA;
  }
  return a.digits === b.digits ? 0 : a.digits < b.digits ? -signA : signA;
}

/** A decimal as an exact value. */
export function exactOf(value: Decimal): Exact {
  return { unscaled: value.unscaled, exponent: BigInt(value.exponent) };
}

/**
 * Orders two exact values by the numbers they are: negative where `a` is less than `b`, positive
 * where it is greater, and 0 where they are one number, however each is written.
 */
export function compareExact(a: Exact, b: Exact): number {
  return compareWritten(writtenOf(a), writtenOf(b));
}

/**
 * A finite value as a hexadecimal float writes it: `mantissa`, never negative, times two to the
 * power `exponent`, which is of any size.
 */
export interface Binary {
  readonly negative: boolean;
  readonly mantissa: bigint;
  readonly exponent: bigint;
}

const BITS_PER_DIGIT = Math.log2(10);

/**
 * Orders a value written in binary and one written in decimal, as {@link compareWritten} does. Where
 * the size of the two decides, as it does of every exponent far from the other's, no power is
 * multiplied out: a power of two of a few characters has tens of thousands of digits.
 */
export function compareBinary(a: Binary, b: Written): number {
  if (a.mantissa !== 0n && b.digits !== '' && a.negative === b.negative) {
    const sign = a.negative ? -1 : 1;
    // `a` is at least two to the power `lead` and less than twice that, and `b` less than ten to
    // the power `place` and at least a tenth of that. The 1 and the 2 are more than the rounding.
    const lead = Number(BigInt(a.mantissa.toString(2).length) + a.exponent) - 1;
    const place = b.digits.length + Number(b.exponent);
    if (lead > place * BITS_PER_DIGIT + 1) {
      return sign;
    }
    if (lead < (place - 1) * BITS_PER_DIGIT - 2) {
      return -sign;
    }
  } else if (a.mantissa !== 0n) {
    // One is of the other sign, or zero.
    return a.negative ? -1 : 1;
  }
  return compareWritten(writtenBinary(a), b);
}

function writtenBinary({ negative, mantissa, exponent }: Binary): Written {
  // A negative power of two is that power of five over the same power of ten.
  return mantissa === 0n
    ? written(negative, '', 0n)
    : exponent >= 0n
      ? written(negative, (mantissa << exponent).toString(), 0n)
      : written(negative, (mantissa * 5n ** -exponent).toString(), exponent);
}
