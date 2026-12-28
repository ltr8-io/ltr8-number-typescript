import type { Binary, Exact } from './exact.js';

/**
 * The two widths of IEEE 754 a float format reads to, and what a bound of one is rounded to. A
 * `number` holds a binary32 exactly, so both are `number`s.
 */
export type FloatWidth = 'BINARY64' | 'BINARY32';

const VIEW = new DataView(new ArrayBuffer(8));

/** The bits of a binary64, as an unsigned integer. */
function bits64(value: number): bigint {
  VIEW.setFloat64(0, value);
  return VIEW.getBigUint64(0);
}

function ofBits64(bits: bigint): number {
  VIEW.setBigUint64(0, bits);
  return VIEW.getFloat64(0);
}

function bits32(value: number): number {
  VIEW.setFloat32(0, value);
  return VIEW.getUint32(0);
}

function ofBits32(bits: number): number {
  VIEW.setUint32(0, bits);
  return VIEW.getFloat32(0);
}

/** The value of the width nearest a `number`: itself of binary64, and `Math.fround` of binary32. */
export function toWidth(value: number, width: FloatWidth): number {
  return width === 'BINARY64' ? value : Math.fround(value);
}

/**
 * The least float of the width above `value`, a float of it that is not NaN: the least subnormal
 * above either zero, and an infinity above the greatest finite float.
 */
export function nextUp(value: number, width: FloatWidth): number {
  if (value === Number.POSITIVE_INFINITY) {
    return value;
  }
  if (value === 0) {
    return width === 'BINARY64' ? Number.MIN_VALUE : ofBits32(1);
  }
  if (width === 'BINARY64') {
    const bits = bits64(value);
    return ofBits64(value > 0 ? bits + 1n : bits - 1n);
  }
  const bits = bits32(value);
  return ofBits32(value > 0 ? bits + 1 : bits - 1);
}

/** The greatest float of the width below `value`, as {@link nextUp} answers above it. */
export function nextDown(value: number, width: FloatWidth): number {
  return -nextUp(-value, width);
}

/** Whether a finite float's significand is even, as the tie between it and a neighbour goes. */
export function isEven(value: number, width: FloatWidth): boolean {
  if (value === 0) {
    return true;
  }
  return width === 'BINARY64' ? (bits64(value) & 1n) === 0n : (bits32(value) & 1) === 0;
}

/** A finite `number` written in binary: its significand and its power of two. */
export function binaryOf(value: number): Binary {
  const bits = bits64(value);
  const negative = bits >> 63n === 1n;
  const field = (bits >> 52n) & 0x7ffn;
  const fraction = bits & ((1n << 52n) - 1n);
  return field === 0n
    ? { negative, mantissa: fraction, exponent: -1074n }
    : { negative, mantissa: fraction | (1n << 52n), exponent: field - 1075n };
}

/** The value halfway between two finite `number`s, exactly, as an integer and a power of ten. */
export function halfway(a: number, b: number): Exact {
  const x = binaryOf(a);
  const y = binaryOf(b);
  const exponent = x.exponent < y.exponent ? x.exponent : y.exponent;
  const sum =
    (x.negative ? -x.mantissa : x.mantissa) * (1n << (x.exponent - exponent)) +
    (y.negative ? -y.mantissa : y.mantissa) * (1n << (y.exponent - exponent));
  return decimalOfBinary(sum, exponent - 1n);
}

/** `mantissa` times two to the power `exponent`, as an integer and a power of ten. */
export function decimalOfBinary(mantissa: bigint, exponent: bigint): Exact {
  // A negative power of two is that power of five over the same power of ten.
  return exponent >= 0n
    ? { unscaled: mantissa << exponent, exponent: 0n }
    : { unscaled: mantissa * 5n ** -exponent, exponent };
}
