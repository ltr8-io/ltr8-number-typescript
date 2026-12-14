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
 * A value is compared and divided in this form, so that a text is judged without an integer of
 * its length made: a host holds no integer past a length of its own, JavaScriptCore none of
 * 315,653 digits, and one it does hold costs more than its digits to make.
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

/** As many digits as are read into one integer at a time. */
const CHUNK = 1000;

/** The remainder of an integer, given as its digits, over `modulus`, which is above zero. */
export function remainder(digits: string, modulus: bigint): bigint {
  let rest = 0n;
  for (let at = 0; at < digits.length; at += CHUNK) {
    const chunk = digits.slice(at, at + CHUNK);
    rest = (rest * 10n ** BigInt(chunk.length) + BigInt(chunk)) % modulus;
  }
  return rest;
}

/**
 * An integer of a radix that is a power of two, as the plain digits that write it: none a zero
 * before the others, `bits` the bits each is. It is compared and divided in this form so that one
 * longer than a host holds is judged as any other is.
 */
export interface Based {
  readonly negative: boolean;
  readonly digits: string;
  readonly bits: 1 | 3 | 4;
}

const PREFIX = { 1: '0b', 3: '0o', 4: '0x' } as const;

/** The plain digits of `value` as the host reads them, its sign aside. */
export function prefixed(digits: string, bits: 1 | 3 | 4): string {
  return PREFIX[bits] + digits;
}

/** Bits read at a time: a multiple of the bits of a digit of every radix. */
const CHUNK_BITS = 24_000;
/** Bits read at a time where the modulus has more than {@link WIDE}, which leave it more room. */
const WIDE_CHUNK_BITS = 2_400;
const WIDE = 500_000n;
/** Decimal digits of one limb of {@link decimalOf}, some as many bits as a chunk has. */
const LIMB = 7_000;

/**
 * The decimal digits of a based integer, made of no integer longer than two limbs. Its time grows
 * as the square of the length, so {@link compareBased} asks it only of a value that a bound as long
 * stands beside.
 */
export function decimalOf(value: Based): Written {
  const size = CHUNK_BITS / value.bits;
  const base = 10n ** BigInt(LIMB);
  const limbs: bigint[] = [];
  for (let at = 0; at < value.digits.length; at += size) {
    const chunk = value.digits.slice(at, at + size);
    const factor = 1n << BigInt(chunk.length * value.bits);
    let carry = BigInt(prefixed(chunk, value.bits));
    for (let i = 0; i < limbs.length; i++) {
      const limb = (limbs[i] ?? 0n) * factor + carry;
      carry = limb / base;
      limbs[i] = limb - carry * base;
    }
    while (carry > 0n) {
      limbs.push(carry % base);
      carry /= base;
    }
  }
  const digits = limbs
    .reverse()
    .map((limb) => limb.toString().padStart(LIMB, '0'))
    .join('');
  return written(value.negative, digits, 0n);
}

/** The logarithm of two to the base ten is between these two, over {@link LOG_SCALE}. */
const LOG_LOW = 30102999566398119n;
const LOG_HIGH = 30102999566398120n;
const LOG_SCALE = 10n ** 17n;

/** Bits of an integer that every host holds, so that one no longer is not asked of it. */
const ALWAYS_HELD = 1_000_000n;

/**
 * Whether this host may hold an integer of `length` decimal digits, from its length alone: false
 * only where it does not. The host is asked for a power of two no greater than the integer, which
 * it refuses at once, where a power of ten past what it holds costs it seconds before it stops.
 */
export function mayHold(length: bigint): boolean {
  // The bits of the least integer of that length, or one less.
  const bits = ((length - 1n) * LOG_SCALE) / LOG_HIGH;
  if (bits <= ALWAYS_HELD) {
    return true;
  }
  try {
    return 1n << bits > 0n;
  } catch {
    return false;
  }
}

/** Orders a based integer, which is not zero, against a value as {@link compareWritten} does. */
export function compareBased(a: Based, b: Written): number {
  const signA = a.negative ? -1 : 1;
  const signB = b.digits === '' ? 0 : b.negative ? -1 : 1;
  if (signA !== signB) {
    return signA < signB ? -1 : 1;
  }
  // `a` is at least two to one less than `bits` and less than two to `bits`; `b` so of ten and
  // `lead`. Only where the two ranges meet do the digits decide.
  const first = Number(prefixed(a.digits.charAt(0), a.bits)).toString(2).length;
  const bits = BigInt(a.digits.length - 1) * BigInt(a.bits) + BigInt(first);
  const lead = BigInt(b.digits.length) + b.exponent;
  if (bits * LOG_HIGH <= (lead - 1n) * LOG_SCALE) {
    return -signA;
  }
  if ((bits - 1n) * LOG_LOW >= lead * LOG_SCALE) {
    return signA;
  }
  return compareWritten(decimalOf(a), b);
}

/** The remainder of a based integer's magnitude over `modulus`, which is above zero. */
export function basedRemainder(value: Based, modulus: bigint): bigint {
  const size = (modulus >> WIDE === 0n ? CHUNK_BITS : WIDE_CHUNK_BITS) / value.bits;
  let rest = 0n;
  for (let at = 0; at < value.digits.length; at += size) {
    const chunk = value.digits.slice(at, at + size);
    const shifted = rest << BigInt(chunk.length * value.bits);
    rest = (shifted + BigInt(prefixed(chunk, value.bits))) % modulus;
  }
  return rest;
}

/** A decimal as an exact value. */
export function exactOf(value: Decimal): Exact {
  return { unscaled: value.unscaled, exponent: BigInt(value.exponent) };
}

/** The count of decimal digits of `value`, its sign aside; 1 for zero. */
export function digitCount(value: bigint): number {
  return (value < 0n ? -value : value).toString().length;
}

/** -1, 0 or 1 as `value` is negative, zero or positive. */
export function signOf(value: bigint): -1 | 0 | 1 {
  return value < 0n ? -1 : value > 0n ? 1 : 0;
}

/**
 * The place of the leading digit of a value that is not zero: its magnitude is at least ten to
 * the power one less than this, and less than ten to the power this.
 */
export function leadingPlace(value: Exact): bigint {
  return BigInt(digitCount(value.unscaled)) + value.exponent;
}

/**
 * Orders two exact values by the numbers they are: negative where `a` is less than `b`, positive
 * where it is greater, and 0 where they are one number, however each is written.
 */
export function compareExact(a: Exact, b: Exact): number {
  return compareWritten(writtenOf(a), writtenOf(b));
}
