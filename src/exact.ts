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
