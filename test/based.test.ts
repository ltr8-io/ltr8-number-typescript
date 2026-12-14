import { afterEach, describe, expect, it, vi } from 'vitest';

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

/** Asked only where the host has no room to divide the digits, which none here lacks. */
const notAsked = (): never => {
  throw new Error('the integer was asked for');
};

afterEach(() => {
  vi.unstubAllGlobals();
});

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
          expect(judgeBased(constraints, based(value, bits), notAsked)).toBe(expected);
        }
      }
      expect(judgeBased(constraints, based(many, 4), notAsked)).toBeUndefined();
    }
  });

  it('is a multiple of a step of more bits than are read at a time', () => {
    // About the bits past which fewer are read at a time, so that a host has room for them.
    for (const bits of [499_999n, 500_000n, 500_001n, 900_000n]) {
      const step = 2n ** bits - 1n;
      const constraints = constraintsOf({ multipleOf: dec(step) });
      for (const [value, broken] of [
        [step * 5n, undefined],
        [step * 5n + 1n, 'MULTIPLE_OF'],
        [step * 2n ** 60_001n, undefined],
        [step * 2n ** 60_001n - 2n ** 30_000n, 'MULTIPLE_OF'],
      ] as const) {
        expect(judgeBased(constraints, based(value, 4), notAsked)).toBe(broken);
      }
    }
  });

  it('is judged as the integer where the host has no room to divide the digits', () => {
    const value = 2n ** 20_000n;
    const digits = based(value, 4);
    const steps = [3n, 4n].map((step) => constraintsOf({ multipleOf: dec(step) }));
    const integer = held(value);
    const host = BigInt;
    const refuse = (error: Error): void => {
      vi.stubGlobal('BigInt', (given: string | number) => {
        if (typeof given === 'string' && given.startsWith('0x')) throw error;
        return host(given);
      });
    };
    refuse(new RangeError('Out of memory: BigInt is too big'));
    expect(steps.map((step) => judgeBased(step, digits, () => integer))).toEqual([
      'MULTIPLE_OF',
      undefined,
    ]);
    // The host does not hold it either, so the read is left to say that.
    expect(steps.map((step) => judgeBased(step, digits, () => undefined))).toEqual([
      undefined,
      undefined,
    ]);
    const other = new TypeError('no refusal of a length');
    refuse(other);
    expect(() => judgeBased(steps[0], digits, () => integer)).toThrow(other);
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
    const answers = options.map((o) => judgeBased(constraintsOf(o), based(value, 4), notAsked));
    expect(answers).toEqual([
      undefined,
      'EXCLUSIVE_MIN',
      undefined,
      'EXCLUSIVE_MAX',
      'MIN',
      'MAX',
      'MULTIPLE_OF',
    ]);
    expect(judgeBased(undefined, based(value, 4), notAsked)).toBeUndefined();
  });
});
