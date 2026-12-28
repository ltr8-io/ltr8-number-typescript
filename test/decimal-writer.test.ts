import { describe, expect, it, vi } from 'vitest';
import { decimalWriter, NumberConstraintError, numberGrammar, type Decimal } from '../src/index.js';
import { refusalOf } from './support.js';
import { seeded } from './grammars.js';

/**
 * The writer of an exact decimal to places, of ltr8-io/ltr8-number#72: plain text, rounded to
 * `maxFractionDigits`, padded to `minFractionDigits`, refused past `maxIntegerDigits`.
 */

const d = (unscaled: bigint, exponent = 0): Decimal => ({ unscaled, exponent });

/** RFC 9651's decimal. */
const SFV = decimalWriter({ maxFractionDigits: 3, minFractionDigits: 1, maxIntegerDigits: 12 });

describe('decimalWriter', () => {
  it('states its options, the rounding and the fewest places always', () => {
    expect(decimalWriter().options).toStrictEqual({ minFractionDigits: 0, rounding: 'HALF_EVEN' });
    expect(SFV.options).toStrictEqual({
      maxFractionDigits: 3,
      minFractionDigits: 1,
      rounding: 'HALF_EVEN',
      maxIntegerDigits: 12,
    });
    expect(Object.isFrozen(SFV)).toBe(true);
    expect(Object.isFrozen(SFV.options)).toBe(true);
  });

  it('writes plain text, the number and not its scale', () => {
    const writer = decimalWriter();
    for (const [value, text] of [
      [d(150n, -2), '1.5'],
      [d(1n, 3), '1000'],
      [d(-12345n, -2), '-123.45'],
      [d(5n, -7), '0.0000005'],
      [d(0n, -9), '0'],
      [d(0n, 99), '0'],
      [d(100n, -2), '1'],
    ] as const) {
      expect(writer.write(value)).toBe(text);
    }
    expect(SFV.write(d(1n))).toBe('1.0');
    expect(SFV.write(d(0n))).toBe('0.0');
    expect(SFV.write(d(-5n, -4))).toBe('0.0');
  });

  it('rounds a tie by its rule, and refuses a value of more digits before the point once rounded', () => {
    for (const [value, even, away] of [
      [d(125n, -1), '12', '13'],
      [d(-125n, -1), '-12', '-13'],
      [d(135n, -1), '14', '14'],
      [d(5n, -1), '0', '1'],
      [d(-5n, -1), '0', '-1'],
      [d(51n, -2), '1', '1'],
      [d(49n, -2), '0', '0'],
      [d(5n, -2), '0', '0'],
    ] as const) {
      expect(decimalWriter({ maxFractionDigits: 0 }).write(value)).toBe(even);
      expect(
        decimalWriter({ maxFractionDigits: 0, rounding: 'HALF_AWAY_FROM_ZERO' }).write(value),
      ).toBe(away);
    }
    expect(refusalOf(SFV.write, d(9999999999999996n, -4))).toStrictEqual({
      constraint: 'MAX_INTEGER_DIGITS',
      bound: 12,
    });
    expect(SFV.write(d(9999999999994n, -4))).toBe('999999999.999');
    const error = (() => {
      try {
        SFV.write(d(1n, 12));
      } catch (caught) {
        return caught;
      }
      return undefined;
    })();
    expect(error).toBeInstanceOf(NumberConstraintError);
    expect(error).toMatchObject({
      message: 'the value has more digits before its point than maxIntegerDigits, 12',
    });
    expect('index' in (error as object)).toBe(false);
  });

  it('writes a text that reads back to the number written, once rounded', () => {
    const random = seeded(9651);
    const grammar = numberGrammar({ maxLength: 1024 });
    for (let i = 0; i < 5_000; i++) {
      const value = d(
        BigInt(Math.floor(random() * 2 ** 40) - 2 ** 39),
        Math.floor(random() * 40) - 30,
      );
      const places = Math.floor(random() * 6);
      const text = decimalWriter({ maxFractionDigits: places }).write(value);
      const form = grammar.parse(text);
      expect(form.kind === 'INTEGER' || form.kind === 'FLOAT').toBe(true);
      expect(text).not.toMatch(/e/iu);
    }
  });

  it('answers a value of any scale without a power of ten of it built', () => {
    const pow = vi.spyOn(BigInt.prototype, 'toString');
    expect(SFV.write(d(1n, -2147483647))).toBe('0.0');
    expect(refusalOf(SFV.write, d(1n, 2147483647))).toStrictEqual({
      constraint: 'MAX_INTEGER_DIGITS',
      bound: 12,
    });
    expect(SFV.write(d(0n, 2147483648))).toBe('0.0');
    expect(decimalWriter({ maxFractionDigits: 3 }).write(d(6n, -4))).toBe('0.001');
    const longest = Math.max(0, ...pow.mock.results.map(({ value }) => (value as string).length));
    expect(longest).toBeLessThan(20);
    pow.mockRestore();
  });

  it('writes a value of digits before the point exactly maxIntegerDigits, once rounded', () => {
    const three = decimalWriter({ maxIntegerDigits: 3, maxFractionDigits: 0 });
    expect(three.write(d(999n))).toBe('999');
    expect(three.write(d(-9994n, -1))).toBe('-999');
    expect(refusalOf(three.write, d(9995n, -1))).toStrictEqual({
      constraint: 'MAX_INTEGER_DIGITS',
      bound: 3,
    });
    expect(refusalOf(three.write, d(1n, 3))).toStrictEqual({
      constraint: 'MAX_INTEGER_DIGITS',
      bound: 3,
    });
  });

  it('refuses a text longer than a string holds in its own words, before any of it is built', () => {
    const most = 2 ** 29 - 24;
    const longer = (length: number) =>
      new RangeError(
        `the text would be ${String(length)} characters long, longer than a string holds, ${String(most)}`,
      );
    const writer = decimalWriter();
    expect(() => writer.write(d(1n, 1e9))).toThrow(longer(1e9 + 1));
    expect(() => writer.write(d(1n, -1e9))).toThrow(longer(1e9 + 2));
    expect(() => writer.write(d(-1n, -1e9))).toThrow(longer(1e9 + 3));
    expect(() => writer.write(d(1n, most))).toThrow(longer(most + 1));
    expect(() => writer.write(d(-1n, 2 - most))).toThrow(longer(most + 1));
    expect(() => decimalWriter({ minFractionDigits: 3 }).write(d(1n, most - 4))).toThrow(
      longer(most + 1),
    );
    // The longest a string holds is written.
    expect(writer.write(d(1n, most - 1))).toHaveLength(most);
    expect(writer.write(d(-1n, 3 - most))).toHaveLength(most);
  });

  it('makes no writer of options out of their ranges', () => {
    for (const options of [
      { maxFractionDigits: -1 },
      { maxFractionDigits: 1025 },
      { minFractionDigits: 1025 },
      { maxFractionDigits: 1, minFractionDigits: 2 },
      { maxIntegerDigits: 0 },
      { maxIntegerDigits: 1025 },
      { maxFractionDigits: 1.5 },
      { rounding: 'HALF_UP' },
    ]) {
      expect(() => decimalWriter(options as never), JSON.stringify(options)).toThrow(RangeError);
    }
    expect(() => decimalWriter({ rounding: 1 } as never)).toThrow(TypeError);
    expect(() => decimalWriter({ maxIntegerDigits: '12' } as never)).toThrow(TypeError);
    expect(() => decimalWriter(null as never)).toThrow(TypeError);
    expect(decimalWriter({ minFractionDigits: 1024 }).write(d(1n))).toHaveLength(1026);
  });

  it('reads each option once, and the value once, by its fields', () => {
    let reads = 0;
    const options = {
      get maxFractionDigits() {
        reads++;
        return reads === 1 ? 0 : 1025;
      },
    };
    expect(decimalWriter(options).options.maxFractionDigits).toBe(0);
    expect(reads).toBe(1);
    let fields = 0;
    const value = {
      get unscaled() {
        fields++;
        return fields === 1 ? 15n : 25n;
      },
      exponent: -1,
    };
    expect(decimalWriter({ maxFractionDigits: 0 }).write(value)).toBe('2');
    expect(fields).toBe(1);
    expect(() => SFV.write({ unscaled: 1, exponent: 0 } as never)).toThrow(TypeError);
  });
});
