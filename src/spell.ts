import { binaryOf, decimalOfBinary, halfway, isEven, nextDown, nextUp } from './binary.js';
import { LEAST_EXPONENT, type Decimal } from './decimal.js';
import { compareExact, type Exact } from './exact.js';
import { LONGEST } from './length.js';

/**
 * How a format spells the value it writes. Each spelling answers the text, or, where the text
 * would be longer than any length a format admits, its length alone, so that no text of a vast
 * power of ten is built.
 */

/** A text spelt, or the length of one longer than any format admits. */
export type Spelt = string | { readonly length: number };

/**
 * A length of a text not built, counted only where it is asked for, and once: a check asks none.
 */
function lazyLength(count: () => number): { readonly length: number } {
  let held: number | undefined;
  return {
    get length(): number {
      held ??= count();
      return held;
    },
  };
}

/** The most bits of a magnitude of no more digits than the longest text: 2^3400 has 1,024. */
const WRITTEN_BITS = 3400;

/**
 * The decimal digits of a magnitude, or, where it has more than the longest text a format admits,
 * their count alone, counted where it is asked for. No digit of a vast `bigint` is written out: its
 * hexadecimal length, which costs little, bounds the count to two figures, and one power of ten
 * tells which.
 */
export function spellMagnitude(magnitude: bigint): Spelt {
  const hex = magnitude.toString(16).length;
  if (hex * 4 <= WRITTEN_BITS) {
    return magnitude.toString();
  }
  const bits = (hex - 1) * 4 + (magnitude >> BigInt((hex - 1) * 4)).toString(2).length;
  // 2^(bits - 1) <= magnitude, so it has at least this many digits, one fewer for the rounding of
  // the product.
  const least = Math.floor((bits - 1) * Math.LOG10E * Math.LN2);
  if (least <= LONGEST) {
    return magnitude.toString();
  }
  return lazyLength(() => {
    let digits = least;
    let power = 10n ** BigInt(digits);
    while (magnitude >= power) {
      power *= 10n;
      digits++;
    }
    return digits;
  });
}

/** An integer as an integer format writes it: its decimal digits, a `-` before a negative. */
export function spellInteger(value: bigint): Spelt {
  const negative = value < 0n;
  const digits = spellMagnitude(negative ? -value : value);
  if (typeof digits === 'string') {
    return negative ? `-${digits}` : digits;
  }
  return lazyLength(() => (negative ? 1 : 0) + digits.length);
}

/** A decimal read once, by its two fields, or `undefined` where the value is not one. */
export function decimalOf(value: unknown): Decimal | undefined {
  if (typeof value !== 'object' || value === null) {
    return undefined;
  }
  const { unscaled, exponent } = value as { unscaled?: unknown; exponent?: unknown };
  return typeof unscaled === 'bigint' &&
    typeof exponent === 'number' &&
    Number.isSafeInteger(exponent)
    ? { unscaled, exponent: exponent + 0 }
    : undefined;
}

/**
 * A decimal as a decimal format writes it: the General Decimal Arithmetic's scientific string with
 * a lowercase `e` and a sign on every exponent, or, where `plain`, digits and a point alone. A zero
 * of a power of ten above 0 is `0`, and one below the least a read gives, at that least.
 */
export function spellDecimal(value: Decimal, plain: boolean): Spelt {
  const negative = value.unscaled < 0n;
  const spelt = spellMagnitude(negative ? -value.unscaled : value.unscaled);
  if (typeof spelt !== 'string') {
    return lazyLength(() => vastDecimalLength(negative, spelt.length, value.exponent, plain));
  }
  const digits = spelt;
  const sign = negative ? '-' : '';
  let exponent = value.exponent;
  if (value.unscaled === 0n) {
    exponent = exponent > 0 ? 0 : Math.max(exponent, LEAST_EXPONENT);
  }
  const adjusted = exponent + digits.length - 1;
  if (!plain && (exponent > 0 || adjusted < -6)) {
    const rest = digits.length > 1 ? `.${digits.slice(1)}` : '';
    return `${sign}${digits.charAt(0)}${rest}e${adjusted < 0 ? '-' : '+'}${String(Math.abs(adjusted))}`;
  }
  if (exponent === 0) {
    return sign + digits;
  }
  // The length of the plain text, reckoned before any of it is built.
  const length =
    sign.length +
    (exponent > 0
      ? digits.length + exponent
      : digits.length > -exponent
        ? digits.length + 1
        : 2 - exponent);
  if (length > LONGEST) {
    return { length };
  }
  if (exponent > 0) {
    return sign + digits + '0'.repeat(exponent);
  }
  const places = -exponent;
  if (digits.length > places) {
    const at = digits.length - places;
    return `${sign}${digits.slice(0, at)}.${digits.slice(at)}`;
  }
  return `${sign}0.${'0'.repeat(places - digits.length)}${digits}`;
}

/**
 * The length of a decimal's spelling, of a non-zero unscaled value of `count` digits, as
 * {@link spellDecimal} would spell it.
 */
function vastDecimalLength(
  negative: boolean,
  count: number,
  exponent: number,
  plain: boolean,
): number {
  const sign = negative ? 1 : 0;
  const adjusted = exponent + count - 1;
  if (!plain && (exponent > 0 || adjusted < -6)) {
    return sign + count + (count > 1 ? 1 : 0) + 2 + String(Math.abs(adjusted)).length;
  }
  if (exponent >= 0) {
    return sign + count + exponent;
  }
  return sign + (count > -exponent ? count + 1 : 2 - exponent);
}

/** The length of a spelling, in code points: each character spelt is one unit. */
export function speltLength(spelt: Spelt): number {
  return typeof spelt === 'string' ? spelt.length : spelt.length;
}

/**
 * A complex number as a complex format writes it: both parts always, the real part as a decimal
 * is written, then the sign of the imaginary part, its magnitude and `i`. A part's zero has no sign.
 */
export function spellComplex(real: Decimal, imaginary: Decimal, plain: boolean): Spelt {
  const negative = imaginary.unscaled < 0n;
  const magnitude: Decimal = {
    unscaled: negative ? -imaginary.unscaled : imaginary.unscaled,
    exponent: imaginary.exponent,
  };
  const first = spellDecimal(real, plain);
  const second = spellDecimal(magnitude, plain);
  if (typeof first === 'string' && typeof second === 'string') {
    return `${first}${negative ? '-' : '+'}${second}i`;
  }
  return lazyLength(() => speltLength(first) + 1 + speltLength(second) + 1);
}

/** A rational as a rational format writes it: its terms as given, joined by a slash. */
export function spellRational(numerator: bigint, denominator: bigint): Spelt {
  const negative = numerator < 0n;
  const top = spellMagnitude(negative ? -numerator : numerator);
  const bottom = spellMagnitude(denominator);
  if (typeof top === 'string' && typeof bottom === 'string') {
    return `${negative ? '-' : ''}${top}/${bottom}`;
  }
  return lazyLength(() => (negative ? 1 : 0) + top.length + 1 + bottom.length);
}

/**
 * A finite binary64 other than zero in ECMAScript's Number::toString layout, from its shortest
 * digits `digits` and the power `n` of `0.d1...dk times 10^n`, or in the plain layout at every
 * power where `plain`.
 */
export function layout(negative: boolean, digits: string, n: number, plain: boolean): Spelt {
  const sign = negative ? '-' : '';
  const k = digits.length;
  if (k <= n && (n <= 21 || plain)) {
    const length = sign.length + n;
    return length > LONGEST ? { length } : sign + digits + '0'.repeat(n - k);
  }
  if (0 < n && (n <= 21 || plain)) {
    return `${sign}${digits.slice(0, n)}.${digits.slice(n)}`;
  }
  if (n <= 0 && (-6 < n || plain)) {
    const length = sign.length + 2 - n + k;
    return length > LONGEST ? { length } : `${sign}0.${'0'.repeat(-n)}${digits}`;
  }
  const rest = k > 1 ? `.${digits.slice(1)}` : '';
  const power = n - 1;
  return `${sign}${digits.charAt(0)}${rest}e${power < 0 ? '-' : '+'}${String(Math.abs(power))}`;
}

/**
 * The shortest digits of a finite binary64 other than zero, and their power: those
 * `Number.prototype.toString` writes, which ECMAScript defines as the fewest digits that read back
 * to the same `number`, the nearest of several, and of two as near the even.
 */
export function shortest64(value: number): { readonly digits: string; readonly n: number } {
  return digitsOf(Math.abs(value).toExponential());
}

/** The digits and the power of a text of `toExponential`'s form, `d.ddde+x`. */
export function digitsOf(text: string): { readonly digits: string; readonly n: number } {
  const e = text.indexOf('e');
  const mantissa = text.slice(0, e);
  const digits = mantissa.replace('.', '');
  return { digits: trimmed(digits), n: Number(text.slice(e + 1)) + 1 };
}

function trimmed(digits: string): string {
  let end = digits.length;
  while (end > 1 && digits.charCodeAt(end - 1) === 0x30) {
    end -= 1;
  }
  return digits.slice(0, end);
}

/**
 * The shortest digits of a finite binary32 other than zero, held by a `number`, and their power:
 * the fewest decimal digits that round once to the same binary32, the nearest its exact value of
 * several, and of two as near the even; of those, ones that this library's read, which rounds
 * through the binary64 nearest, gives back as well.
 */
export function shortest32(value: number): { readonly digits: string; readonly n: number } {
  const magnitude = Math.abs(value);
  const exact = exactOfNumber(magnitude);
  const below = nextDown(magnitude, 'BINARY32');
  const upward = nextUp(magnitude, 'BINARY32');
  // Above the greatest binary32 the next is 2^128, which a binary64 holds.
  const above = Number.isFinite(upward) ? upward : 2 * magnitude - below;
  const low = halfway(below, magnitude);
  const high = halfway(magnitude, above);
  const even = isEven(magnitude, 'BINARY32');
  const within = (candidate: Exact): boolean => {
    const fromLow = compareExact(candidate, low);
    const toHigh = compareExact(candidate, high);
    return (fromLow > 0 || (fromLow === 0 && even)) && (toHigh < 0 || (toHigh === 0 && even));
  };
  for (let k = 1; k <= 9; k++) {
    const nearest = digitsOf(magnitude.toExponential(k - 1));
    const unit = BigInt(nearest.n - k);
    const base = BigInt(nearest.digits.padEnd(k, '0'));
    let best: { readonly digits: bigint; readonly distance: Exact } | undefined;
    for (const digits of [base - 1n, base, base + 1n]) {
      if (digits <= 0n) {
        continue;
      }
      const candidate: Exact = { unscaled: digits, exponent: unit };
      const text = `${digits.toString()}e${unit.toString()}`;
      if (!within(candidate) || Math.fround(Number(text)) !== magnitude) {
        continue;
      }
      const distance = absolute(difference(candidate, exact));
      const order = best === undefined ? -1 : compareExact(distance, best.distance);
      if (order < 0 || (order === 0 && best !== undefined && (digits & 1n) === 0n)) {
        best = { digits, distance };
      }
    }
    if (best !== undefined) {
      const written = best.digits.toString();
      // A carry, 999 to 1000, adds a digit: the power grows with it.
      const n = Number(unit) + written.length;
      return { digits: trimmed(written), n };
    }
  }
  // Nine digits always tell two binary32s apart, so no float reaches here.
  return digitsOf(magnitude.toExponential(8));
}

function exactOfNumber(value: number): Exact {
  const { mantissa, exponent } = binaryOf(value);
  return decimalOfBinary(mantissa, exponent);
}

function difference(a: Exact, b: Exact): Exact {
  const exponent = a.exponent < b.exponent ? a.exponent : b.exponent;
  return {
    unscaled:
      a.unscaled * 10n ** (a.exponent - exponent) - b.unscaled * 10n ** (b.exponent - exponent),
    exponent,
  };
}

function absolute(value: Exact): Exact {
  return value.unscaled < 0n ? { unscaled: -value.unscaled, exponent: value.exponent } : value;
}
