import { describe, expect, it } from 'vitest';

import { constraintsOf, judge, judgeBased } from '../src/constraints.js';
import {
  compareBased,
  compareWritten,
  decimalOf,
  prefixed,
  writtenOf,
  type Based,
} from '../src/exact.js';
import type { Decimal, NumberConstraintOptions } from '../src/index.js';

/**
 * A based integer judged on the digits that write it, with no integer of their length made, held to
 * the same integer judged as the host holds it.
 */

const RADIX = { 1: 2, 3: 8, 4: 16 } as const;
const BITS = [1, 3, 4] as const;

const dec = (unscaled: bigint, exponent = 0): Decimal => ({ unscaled, exponent });

function based(value: bigint, bits: 1 | 3 | 4): Based {
  const magnitude = value < 0n ? -value : value;
  return { negative: value < 0n, digits: magnitude.toString(RADIX[bits]), bits };
}

const held = (value: bigint) => writtenOf({ unscaled: value, exponent: 0n });

/** Integers of the lengths about what is read at a time, 24,000 bits and 7,000 decimal digits. */
const INTEGERS: readonly bigint[] = [1, 2, 23_999, 24_000, 24_001, 48_000, 48_003, 100_000].flatMap(
  (bits) => {
    const power = 2n ** BigInt(bits);
    return [power, power - 1n, power / 3n + 1n, 10n ** BigInt(Math.floor(bits * 0.30103))];
  },
);

describe('a based integer, judged on its digits', () => {
  it('has the decimal digits of the integer it is', () => {
    for (const value of INTEGERS) {
      for (const bits of BITS) {
        expect(BigInt(prefixed(based(value, bits).digits, bits))).toBe(value);
        expect(decimalOf(based(-value, bits))).toStrictEqual(held(-value));
      }
    }
  });

  it('is ordered as the integer is, beside a value as close as one', () => {
    for (const value of INTEGERS) {
      const bounds = [value - 1n, value, value + 1n, value * 2n, value / 2n, value * 10n, 0n, 1n];
      for (const bound of [...bounds, ...bounds.map((b) => -b)]) {
        for (const signed of [value, -value]) {
          const order = compareWritten(held(signed), held(bound));
          expect(compareBased(based(signed, 4), held(bound))).toBe(order);
        }
      }
    }
  });

  it('is ordered beside a value with a fraction or an exponent', () => {
    const value = 10n ** 10_000n;
    for (const bound of [
      { unscaled: 1n, exponent: 10_000n },
      { unscaled: 10n ** 10_001n + 1n, exponent: -1n },
      { unscaled: 10n ** 10_001n - 1n, exponent: -1n },
      { unscaled: 1n, exponent: BigInt(Number.MAX_SAFE_INTEGER) },
      { unscaled: 1n, exponent: BigInt(Number.MIN_SAFE_INTEGER) },
    ]) {
      const other = writtenOf(bound);
      expect(compareBased(based(value, 4), other)).toBe(compareWritten(held(value), other));
    }
  });

  it('is a multiple of what the integer is one of', () => {
    const steps = [
      dec(7n),
      dec(48n),
      dec(25n, -2),
      dec(3n, -5),
      dec(10n),
      dec(1n, 3),
      dec(7n, 1000),
      dec(7n, 1001),
      dec(1n, 5000),
    ];
    for (const multipleOf of steps) {
      const constraints = constraintsOf({ multipleOf });
      const step =
        multipleOf.exponent < 0
          ? multipleOf.unscaled
          : multipleOf.unscaled * 10n ** BigInt(multipleOf.exponent);
      const many = (2n ** 30_000n / step) * step;
      for (const value of [many, -many, many + 1n, many + step / 2n, many + 2n ** 2000n]) {
        for (const bits of BITS) {
          const expected = judge(constraints, held(value));
          expect(judgeBased(constraints, based(value, bits))).toBe(expected);
        }
      }
      expect(judgeBased(constraints, based(many, 4))).toBeUndefined();
    }
  });

  it('breaks the lower bound, then the upper, then the step, as the integer does', () => {
    const value = 2n ** 20_000n;
    const options: readonly NumberConstraintOptions[] = [
      { min: dec(value) },
      { exclusiveMin: dec(value) },
      { max: dec(value) },
      { exclusiveMax: dec(value) },
      { min: dec(value + 1n), multipleOf: dec(3n) },
      { max: dec(value - 1n), multipleOf: dec(3n) },
      { max: dec(value), multipleOf: dec(3n) },
    ];
    const answers = options.map((o) => judgeBased(constraintsOf(o), based(value, 4)));
    expect(answers).toEqual([
      undefined,
      'EXCLUSIVE_MIN',
      undefined,
      'EXCLUSIVE_MAX',
      'MIN',
      'MAX',
      'MULTIPLE_OF',
    ]);
    expect(judgeBased(undefined, based(value, 4))).toBeUndefined();
  });
});
