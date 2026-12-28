import { describe, expect, it } from 'vitest';

import { NumberConstraintError } from '../../src/index.js';
import { FORMATS, numberAdapter, ROUNDED_TWICE, TWICE_ANSWERS } from './number.js';
import { type Hub, hubCases, type HubCase, openHub, outcomeOf } from './suite.js';

/**
 * The port rounds a binary32 twice (the hub's `docs/differences.md`), and the README holds such a
 * port, "on a `binary32` or a `hex-float32` case that accepts a text, to the binary32 nearest the
 * binary64 nearest the text's exact value" (Allowed differences). Here that answer is worked out
 * for every such case from the case alone: the list of differences is the cases where it is not
 * the one stated, and on each the port gives it.
 */

const SUITE = hubCases('ltr8-number');
const OPENED = 'directory' in SUITE ? openHub(numberAdapter(), SUITE.directory) : undefined;
const HUB: Hub | undefined = OPENED === undefined || 'faults' in OPENED ? undefined : OPENED;
const ALL: readonly HubCase[] = HUB?.suite.files.flatMap((file) => file.cases) ?? [];

/** The answer of a read: the bits of the binary32, or the constraint it is refused for. */
type Held = { readonly bits: string } | { readonly constraint: string };

function bits32(value: number): string {
  const view = new DataView(new ArrayBuffer(4));
  view.setFloat32(0, value);
  return view.getUint32(0).toString(16).padStart(8, '0');
}

/** The binary64 nearest `negative`, `mantissa` times 2^`exponent`, ties to the even one. */
function nearestOfBinary(negative: boolean, mantissa: bigint, exponent: bigint): number {
  const sign = negative ? -1 : 1;
  if (mantissa === 0n) return sign * 0;
  let m = mantissa;
  let e = exponent;
  // The power of two of the leading bit, and where the 53 bits it keeps end.
  const top = BigInt(m.toString(2).length - 1) + e;
  const least = top - 52n < -1074n ? -1074n : top - 52n;
  if (top > 1023n) return sign * Infinity;
  // A value below half the least binary64 above zero is that zero.
  if (top < -1075n) return sign * 0;
  if (e < least) {
    const shift = least - e;
    const kept = m >> shift;
    const rest = m - (kept << shift);
    const half = 1n << (shift - 1n);
    m = rest > half || (rest === half && (kept & 1n) === 1n) ? kept + 1n : kept;
    e = least;
  }
  if (BigInt(m.toString(2).length - 1) + e > 1023n) return sign * Infinity;
  return sign * Number(m) * 2 ** Number(e);
}

/** The binary64 nearest a text the case's options let `binary32` or `hex-float32` read. */
function nearestBinary64(input: string): number {
  const plain = input.replace(/_/gu, '');
  const negative = plain.startsWith('-');
  const unsigned = plain.replace(/^[+-]/u, '');
  const hex = /^0x([0-9a-f]*)(?:\.([0-9a-f]*))?p([+-]?[0-9]+)$/iu.exec(unsigned);
  if (hex !== null) {
    const whole = hex[1] ?? '';
    const fraction = hex[2] ?? '';
    const exponent = BigInt(hex[3] ?? '0') - 4n * BigInt(fraction.length);
    return nearestOfBinary(negative, BigInt(`0x${whole}${fraction}0`) / 16n, exponent);
  }
  if (/^0[xob]/iu.test(unsigned)) {
    // `BigInt` reads the prefix, and a `bigint` is made a `number` to the nearest, ties to even.
    const value = Number(BigInt(unsigned));
    return negative ? -value : value;
  }
  // The host reads decimal text to the nearest binary64.
  return Number(plain);
}

/** The value of a bound, a decimal text, rounded as such a port rounds it. */
function bound(text: unknown): number | undefined {
  return typeof text === 'string' ? Math.fround(Number(text)) : undefined;
}

/**
 * What the README holds such a port to: the binary32 nearest the binary64 nearest the text; where
 * that is an infinity the text does not say and the read reads none or the case sets
 * `refuse_overflow`, the constraint `refuse_overflow`, judged first; then each bound, rounded so,
 * judging that binary32. The step judges the exact value, as every port's does, so a case that
 * sets one is held to the answer it states.
 */
function heldTwice(c: HubCase, stated: string): Held {
  const options = c.options ?? {};
  // A special value is no rounding: it reads as what it says (A float).
  if (/^[+-]?\.(?:inf|infinity|nan)$/iu.test(c.input ?? '')) return { bits: stated };
  const value = Math.fround(nearestBinary64(c.input ?? ''));
  if (!Number.isFinite(value)) {
    // `binary32` reads an infinity only with `allow_special_values`, and `hex-float32` none under
    // any switch (A float).
    const readsInfinity = c.format === 'binary32' && options.allow_special_values === true;
    if (!readsInfinity || options.refuse_overflow === true) {
      return { constraint: 'refuse_overflow' };
    }
    return { bits: bits32(value) };
  }
  if (options.multiple_of !== undefined) return { bits: stated };
  const min = bound(options.min);
  const exclusiveMin = bound(options.exclusive_min);
  const max = bound(options.max);
  const exclusiveMax = bound(options.exclusive_max);
  if (min !== undefined && value < min) return { constraint: 'min' };
  if (exclusiveMin !== undefined && value <= exclusiveMin) return { constraint: 'exclusive_min' };
  if (max !== undefined && value > max) return { constraint: 'max' };
  if (exclusiveMax !== undefined && value >= exclusiveMax) return { constraint: 'exclusive_max' };
  return { bits: bits32(value) };
}

/** The cases of `binary32` and `hex-float32` that accept a text, with the binary32 they state. */
const ACCEPTING = ALL.flatMap((c) =>
  (c.format === 'binary32' || c.format === 'hex-float32') &&
  c.input !== undefined &&
  c.refused === undefined &&
  typeof c.accepted === 'string'
    ? [{ c, stated: c.accepted }]
    : [],
);

/** What the port's format of the case's options reads of its text. */
function portRead(c: HubCase): Held | string {
  const format = FORMATS[c.format];
  if (format === undefined) return 'no format';
  const made = outcomeOf(() => format.make(c.options, false) as Record<string, unknown>);
  if ('thrown' in made) return 'no format was made';
  const read = made.value[c.format === 'hex-float32' ? 'readHexFloat' : 'read'];
  if (typeof read !== 'function') return 'no read';
  const answer = outcomeOf(() => Reflect.apply(read, made.value, [c.input]) as unknown);
  if ('value' in answer) return { bits: bits32(answer.value as number) };
  if (answer.thrown instanceof NumberConstraintError) {
    return { constraint: answer.thrown.constraint.toLowerCase() };
  }
  return `threw ${String(answer.thrown)}`;
}

describe.skipIf(HUB === undefined)('a binary32 rounded twice', () => {
  it('differs from what the suite states on the cases listed, and on no other', () => {
    expect(ACCEPTING.length).toBe(944);
    const differing = ACCEPTING.filter(
      ({ c, stated }) => JSON.stringify(heldTwice(c, stated)) !== JSON.stringify({ bits: stated }),
    ).map(({ c }) => c.id);
    expect(differing.sort()).toEqual([...ROUNDED_TWICE].sort());
  });

  it('is what the port reads on each case listed', () => {
    const listed = ACCEPTING.filter(({ c }) => ROUNDED_TWICE.includes(c.id));
    expect(listed).toHaveLength(ROUNDED_TWICE.length);
    for (const { c, stated } of listed) {
      expect(portRead(c), c.id).toEqual(heldTwice(c, stated));
    }
  });

  it('is what each difference states the port answers', () => {
    for (const { c, stated } of ACCEPTING.filter(({ c }) => ROUNDED_TWICE.includes(c.id))) {
      const answer = TWICE_ANSWERS[c.id];
      const held = heldTwice(c, stated);
      expect(
        answer?.refused === undefined
          ? { bits: answer?.accepted }
          : { constraint: answer.refused.constraint },
        c.id,
      ).toEqual(held);
    }
  });

  it('is what the port reads on every other case that accepts a text', () => {
    for (const { c, stated } of ACCEPTING) {
      if (ROUNDED_TWICE.includes(c.id)) continue;
      expect(portRead(c), c.id).toEqual({ bits: stated });
    }
  });
});
