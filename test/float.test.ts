import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  numberParser,
  type Decimal,
  type NumberConstraintOptions,
  type NumberGrammar,
  type NumberParser,
} from '../src/index.js';
import { ALL_ON as ALL_ON_GRAMMAR, grammarOf, JSON_LONGEST, seeded } from './grammars.js';

/**
 * The four reads of a float: each answers the nearest, an overflow is an infinity or is refused,
 * and a bound and a step judge the exact value of the text.
 */
const ALL_ON = numberParser({ grammar: ALL_ON_GRAMMAR });
const REFUSING = numberParser({ grammar: ALL_ON_GRAMMAR, refuseOverflow: true });
const DECIMALS = numberParser({ grammar: JSON_LONGEST });

const OVERFLOW = { constraint: 'REFUSE_OVERFLOW' };

/** A decimal from its text. */
function d(text: string): Decimal {
  return DECIMALS.parseDecimal(text);
}

function all(options: NumberConstraintOptions): NumberParser {
  return numberParser({ grammar: ALL_ON_GRAMMAR, ...options });
}

/** A `number` as text that tells `-0` from `0`. */
function told(value: number): string {
  return Object.is(value, -0) ? '-0' : String(value);
}

function bits32(value: number): string {
  // Writing the bits rounds, so that the value is a binary32 already is asked first.
  expect(value).toBe(Math.fround(value));
  const view = new DataView(new ArrayBuffer(4));
  view.setFloat32(0, value);
  return view.getUint32(0).toString(16).padStart(8, '0');
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('parseHexFloat', () => {
  const values: readonly (readonly [string, number])[] = [
    ['0x1.8p3', 12],
    ['0x.8p1', 1],
    ['0x1p0', 1],
    ['0x1P3', 8],
    ['0xAp-1', 5],
    ['0xa.8p0', 10.5],
    ['-0x1.8p1', -3],
    ['+0x1p+3', 8],
    ['0x1_0p3', 128],
    ['0x1p1_0', 1024],
    ['0x0p0', 0],
    ['-0x0p0', -0],
    ['0x0.0p99999', 0],
    ['-0x.0p-99999', -0],
    // The ends of a binary64's range.
    ['0x1.fffffffffffffp1023', Number.MAX_VALUE],
    ['0x1p-1022', 2.2250738585072014e-308],
    ['0x1p-1074', Number.MIN_VALUE],
    ['-0x1p-1074', -Number.MIN_VALUE],
    ['0x0.8p-1073', Number.MIN_VALUE],
    // Past them: an infinity, or zero with the sign.
    ['0x1p1024', Number.POSITIVE_INFINITY],
    ['-0x1p1024', Number.NEGATIVE_INFINITY],
    ['0x1p99999999999999999999', Number.POSITIVE_INFINITY],
    ['0x1p-1076', 0],
    ['-0x1p-1076', -0],
    ['0x1p-99999999999999999999', 0],
    // Halfway between two is the even one; the least above or below halfway is the nearer.
    ['0x1.00000000000008p0', 1],
    ['0x1.000000000000081p0', 1.0000000000000002],
    ['0x1.00000000000018p0', 1.0000000000000004],
    ['0x1.00000000000017fp0', 1.0000000000000002],
    ['0x1.fffffffffffff8p1023', Number.POSITIVE_INFINITY],
    ['0x1.fffffffffffff7fp1023', Number.MAX_VALUE],
    ['0x1p-1075', 0],
    ['0x1.0000000000001p-1075', Number.MIN_VALUE],
    ['0x1.8p-1074', 1e-323],
    ['0x1.4p-1074', Number.MIN_VALUE],
    ['0x2.8p-1074', 1e-323],
    ['0x123456789abcdefp0', 81985529216486900],
  ];

  it.each(values)('reads %s to the nearest number', (text, value) => {
    expect(told(ALL_ON.parseHexFloat(text))).toBe(told(value));
  });

  it('reads an integer mantissa as the integer rounds', () => {
    const random = seeded(11);
    for (let i = 0; i < 2_000; i++) {
      let digits = '';
      const length = 1 + Math.floor(random() * 40);
      for (let d = 0; d < length; d++) {
        digits += Math.floor(random() * 16).toString(16);
      }
      const exponent = Math.floor(random() * 80);
      expect(ALL_ON.parseHexFloat(`0x${digits}p${String(exponent)}`)).toBe(
        Number(BigInt(`0x${digits}`) << BigInt(exponent)),
      );
    }
  });

  // Every binary64 is a hex float of 13 digits after the point, which reads back to it.
  it('reads back every number written from its bits', () => {
    const random = seeded(12);
    const view = new DataView(new ArrayBuffer(8));
    for (let i = 0; i < 5_000; i++) {
      view.setUint32(0, Math.floor(random() * 0x100000000));
      view.setUint32(4, Math.floor(random() * 0x100000000));
      // One in eight is made subnormal, which random bits almost never are.
      if (i % 8 === 0) {
        view.setUint16(0, view.getUint16(0) & 0x800f);
      }
      const value = view.getFloat64(0);
      if (!Number.isFinite(value)) {
        continue;
      }
      const bits = view.getBigUint64(0);
      const field = Number((bits >> 52n) & 0x7ffn);
      const fraction = (bits & ((1n << 52n) - 1n)).toString(16).padStart(13, '0');
      const text =
        (value < 0 || Object.is(value, -0) ? '-' : '') +
        (field === 0 ? `0x0.${fraction}p-1022` : `0x1.${fraction}p${String(field - 1023)}`);
      expect(told(ALL_ON.parseHexFloat(text))).toBe(told(value));
    }
  });

  it('refuses what is no hexadecimal float', () => {
    expect(ALL_ON.hexFloatRefusal('1.5')).toStrictEqual({ reason: 'CHARACTER', index: 0 });
    expect(ALL_ON.hexFloatRefusal('0xFF')).toStrictEqual({ reason: 'END', index: 4 });
    expect(ALL_ON.hexFloatRefusal('.inf')).toStrictEqual({ reason: 'CHARACTER', index: 0 });
    expect(ALL_ON.tryParseHexFloat('0x1.8')).toBeUndefined();
  });

  it('reads by the separators and the plus sign of its grammar, and by no other switch', () => {
    const read = (grammar: NumberGrammar, text: string): number | undefined =>
      numberParser({ grammar }).tryParseHexFloat(text);
    const [off, plus, separators, rest] = [0, 1, 4, 26].map(grammarOf) as [
      NumberGrammar,
      NumberGrammar,
      NumberGrammar,
      NumberGrammar,
    ];
    expect(read(off, '-0x.8p1')).toBe(-1);
    expect(read(off, '+0x1p0')).toBeUndefined();
    expect(read(plus, '+0x1p0')).toBe(1);
    expect(read(off, '0x1_0p0')).toBeUndefined();
    expect(read(separators, '0x1_0p0')).toBe(16);
    expect(read(rest, '+0x1p0')).toBeUndefined();
    expect(read(rest, '0x1_0p0')).toBeUndefined();
  });
});

describe('parseBinary32', () => {
  it.each([
    ['1', '3f800000'],
    ['-0', '80000000'],
    ['0.1', '3dcccccd'],
    ['0x1F', '41f80000'],
    ['1_000.5', '447a2000'],
    ['1e39', '7f800000'],
    ['-1e-46', '80000000'],
    ['-.inf', 'ff800000'],
  ])('reads %s as the nearest, %s', (text, expected) => {
    expect(bits32(ALL_ON.parseBinary32(text))).toBe(expected);
  });

  it('reads .nan as NaN', () => {
    expect(ALL_ON.parseBinary32('.nan')).toBeNaN();
  });

  it('refuses a hexadecimal float, under every switch', () => {
    for (let mask = 0; mask < 32; mask++) {
      const parser = numberParser({ grammar: grammarOf(mask) });
      const index = (mask & 8) === 0 ? 1 : 3;
      for (const refusal of [parser.binary32Refusal, parser.numberRefusal]) {
        expect(refusal('0x1p0'), String(mask)).toStrictEqual({ reason: 'CHARACTER', index });
      }
    }
  });
});

describe('parseHexFloat32', () => {
  it.each([
    ['0x1.8p3', '41400000'],
    ['-0x0p0', '80000000'],
    ['0x1p-149', '00000001'],
    ['0x1p-150', '00000000'],
    ['-0x1.8p-149', '80000002'],
    ['0x1.fffffep127', '7f7fffff'],
    ['0x1.ffffffp127', '7f800000'],
    ['-0x1p99999999999999999999', 'ff800000'],
  ])('reads %s as the nearest, %s', (text, expected) => {
    expect(bits32(ALL_ON.parseHexFloat32(text))).toBe(expected);
  });

  it('refuses what is no hexadecimal float', () => {
    expect(ALL_ON.hexFloat32Refusal('0x1p')).toStrictEqual({ reason: 'END', index: 4 });
    expect(ALL_ON.hexFloat32Refusal('0x1p0f')).toStrictEqual({ reason: 'CHARACTER', index: 5 });
    expect(ALL_ON.tryParseHexFloat32('1')).toBeUndefined();
  });
});

describe('a binary32', () => {
  // Through the nearest binary64, which is the point halfway between two binary32 values.
  it('is rounded twice', () => {
    expect(bits32(ALL_ON.parseHexFloat32('0x1.000001000000001p0'))).toBe('3f800000');
    expect(bits32(ALL_ON.parseBinary32('1.0000000596046447753906251'))).toBe('3f800000');
  });

  it('is so an infinity for a text just below the point an overflow begins at', () => {
    const below = '340282356779733661637539395458142568447';
    expect(ALL_ON.parseBinary32(below)).toBe(Infinity);
    expect(ALL_ON.parseHexFloat32('-0x1.fffffefffffffffp127')).toBe(-Infinity);
    expect(REFUSING.binary32Refusal(below)).toStrictEqual(OVERFLOW);
    expect(REFUSING.hexFloat32Refusal('-0x1.fffffefffffffffp127')).toStrictEqual(OVERFLOW);
    // A bound judges the text, which is below that point, and not the infinity.
    const halfway = d('340282356779733661637539395458142568448');
    expect(all({ exclusiveMax: halfway }).parseBinary32(below)).toBe(Infinity);
  });
});

describe('refuseOverflow', () => {
  const LEAST_PAST: readonly (readonly [(p: NumberParser) => (t: string) => unknown, string])[] = [
    [(p) => p.numberRefusal, '1.797693134862315808e308'],
    [(p) => p.hexFloatRefusal, '0x1.fffffffffffff8p1023'],
    [(p) => p.binary32Refusal, '340282356779733661637539395458142568448'],
    [(p) => p.hexFloat32Refusal, '0x1.ffffffp127'],
  ];

  it('refuses a finite text that rounds to an infinity, of either sign, and is off by default', () => {
    for (const [refusal, text] of LEAST_PAST) {
      for (const signed of [text, `-${text}`]) {
        expect(refusal(REFUSING)(signed), signed).toStrictEqual(OVERFLOW);
        expect(refusal(ALL_ON)(signed), signed).toBeUndefined();
      }
    }
  });

  it('reads the greatest, a zero and a special value', () => {
    expect(REFUSING.parseNumber('1.7976931348623157e308')).toBe(Number.MAX_VALUE);
    expect(REFUSING.parseHexFloat('0x1.fffffffffffff7fp1023')).toBe(Number.MAX_VALUE);
    expect(bits32(REFUSING.parseBinary32('3.4028235e38'))).toBe('7f7fffff');
    expect(bits32(REFUSING.parseHexFloat32('0x1.fffffep127'))).toBe('7f7fffff');
    expect(told(REFUSING.parseNumber('-1e-400'))).toBe('-0');
    expect(told(REFUSING.parseBinary32('1e-400'))).toBe('0');
    expect(told(REFUSING.parseHexFloat('0x1p-99999'))).toBe('0');
    for (const read of [REFUSING.parseNumber, REFUSING.parseBinary32]) {
      expect(read('.inf')).toBe(Infinity);
      expect(read('-.infinity')).toBe(-Infinity);
      expect(read('.nan')).toBeNaN();
    }
  });

  it('changes no read but those of a float', () => {
    expect(REFUSING.parseDecimal('1e400')).toStrictEqual({ unscaled: 1n, exponent: 400 });
    expect(REFUSING.parseInt64('1')).toBe(1n);
  });

  it('is judged before the bounds and the step, and no bound takes its place', () => {
    const options = { max: d('10'), multipleOf: d('7') };
    const refusing = numberParser({ grammar: ALL_ON_GRAMMAR, refuseOverflow: true, ...options });
    expect(refusing.numberRefusal('1e999')).toStrictEqual(OVERFLOW);
    expect(refusing.hexFloatRefusal('0x1p1024')).toStrictEqual(OVERFLOW);
    expect(all(options).numberRefusal('1e999')).toStrictEqual({ constraint: 'MAX' });
    expect(all(options).hexFloatRefusal('0x1p1024')).toStrictEqual({ constraint: 'MAX' });
    // A bound where an overflow begins, or past it, admits a text that is an infinity, though no
    // infinity. One past the greatest float and short of there does not. An overflow begins at the
    // point halfway from the greatest float to the next power of two, and for a binary32, rounded
    // twice through the nearest binary64, 2^74 below it.
    const halfway32 = 2n ** 128n - 2n ** 103n;
    const start32 = halfway32 - 2n ** 74n;
    const start64 = 2n ** 1024n - 2n ** 970n;
    const at = (unscaled: bigint): NumberParser => all({ max: { unscaled, exponent: 0 } });
    const greatest32 = Math.fround(3.4028234663852886e38);
    expect(at(halfway32).parseBinary32(String(halfway32))).toBe(Infinity);
    expect(at(start32).parseBinary32(String(start32))).toBe(Infinity);
    expect(at(halfway32 - 1n).parseBinary32(String(start32))).toBe(Infinity);
    expect(at(start32 - 1n).binary32Refusal(String(start32))).toStrictEqual({ constraint: 'MAX' });
    expect(at(start32 - 1n).parseBinary32(String(start32 - 1n))).toBe(greatest32);
    expect(at(start64).parseNumber(String(start64))).toBe(Infinity);
    expect(at(start64 - 1n).numberRefusal(String(start64))).toStrictEqual({ constraint: 'MAX' });
    expect(at(start64 - 1n).parseNumber(String(start64 - 1n))).toBe(Number.MAX_VALUE);
    const between = all({ max: d('3.4028235e38') });
    expect(between.binary32Refusal('3.4028236e38')).toStrictEqual({ constraint: 'MAX' });
    expect(between.parseBinary32('3.4028235e38')).toBe(Math.fround(3.4028235e38));
    const wide = all({ max: d('1e400') });
    expect(wide.parseNumber('1e350')).toBe(Infinity);
    expect(wide.parseBinary32('1e350')).toBe(Infinity);
    expect(wide.parseHexFloat('0x1p1100')).toBe(Infinity);
    expect(wide.numberRefusal('.inf')).toStrictEqual({ constraint: 'MAX' });
  });
});

// -- The exact value of a hexadecimal float ----------------------------------------------------

interface Fraction {
  readonly numerator: bigint;
  readonly denominator: bigint;
}

function fraction(mantissa: bigint, base: bigint, exponent: number): Fraction {
  return exponent < 0
    ? { numerator: mantissa, denominator: base ** BigInt(-exponent) }
    : { numerator: mantissa * base ** BigInt(exponent), denominator: 1n };
}

function order(a: Fraction, b: Fraction): number {
  const difference = a.numerator * b.denominator - b.numerator * a.denominator;
  return difference < 0n ? -1 : difference > 0n ? 1 : 0;
}

describe('a bound and a step on a hexadecimal float', () => {
  it('judge its exact value, and not the float it rounds to', () => {
    // The binary64 and the binary32 of each are 1.
    const above = '0x1.00000000000000000001p0';
    const below = '0x0.ffffffffffffffffffffp0';
    for (const refusal of ['hexFloatRefusal', 'hexFloat32Refusal'] as const) {
      expect(all({ max: d('1') })[refusal](above)).toStrictEqual({ constraint: 'MAX' });
      expect(all({ max: d('1') })[refusal](below)).toBeUndefined();
      expect(all({ min: d('1') })[refusal](below)).toStrictEqual({ constraint: 'MIN' });
      expect(all({ exclusiveMin: d('1') })[refusal](above)).toBeUndefined();
      expect(all({ multipleOf: d('1') })[refusal](above)).toStrictEqual({
        constraint: 'MULTIPLE_OF',
      });
      expect(all({ multipleOf: d('0.5') })[refusal]('0x1.8p0')).toBeUndefined();
      expect(all({ multipleOf: d('5e-1') })[refusal]('0x1.4p0')).toStrictEqual({
        constraint: 'MULTIPLE_OF',
      });
      expect(all({ exclusiveMin: d('0') })[refusal]('0x1p-99999')).toBeUndefined();
      expect(all({ exclusiveMin: d('0') })[refusal]('-0x0p0')).toStrictEqual({
        constraint: 'EXCLUSIVE_MIN',
      });
    }
  });

  it('agree with the fractions the two are', () => {
    const random = seeded(20261214);
    const below = (count: number): number => Math.floor(random() * count);
    const wrong: string[] = [];
    let equal = 0;
    let multiples = 0;
    for (let i = 0; i < 6_000; i++) {
      const negative = below(2) === 0;
      const mantissa = BigInt(below(i % 2 === 0 ? 40 : 2 ** 40));
      const power = below(120) - 60;
      const text = `${negative ? '-' : ''}0x${mantissa.toString(16)}p${String(power)}`;
      const value = fraction(negative ? -mantissa : mantissa, 2n, power);
      // Half of the bounds are the value itself, or its neighbour, which a power of ten writes.
      const places = power < 0 ? -power : 0;
      const near = value.numerator * (10n ** BigInt(places) / value.denominator);
      const bound: Decimal =
        below(2) === 0
          ? { unscaled: near + BigInt(below(3) - 1), exponent: -places }
          : { unscaled: BigInt(below(2_000) - 1_000), exponent: below(40) - 20 };
      const side = order(value, fraction(bound.unscaled, 10n, bound.exponent));
      equal += side === 0 ? 1 : 0;
      const expected = {
        min: side < 0 ? 'MIN' : undefined,
        exclusiveMin: side <= 0 ? 'EXCLUSIVE_MIN' : undefined,
        max: side > 0 ? 'MAX' : undefined,
        exclusiveMax: side >= 0 ? 'EXCLUSIVE_MAX' : undefined,
      };
      for (const option of ['min', 'exclusiveMin', 'max', 'exclusiveMax'] as const) {
        const refused = all({ [option]: bound }).hexFloatRefusal(text);
        const broken = refused && 'constraint' in refused ? refused.constraint : undefined;
        if (broken !== expected[option]) {
          wrong.push(`${text} under ${option} ${String(bound.unscaled)}e${String(bound.exponent)}`);
        }
      }
      const step: Decimal = { unscaled: BigInt(1 + below(40)), exponent: below(50) - 45 };
      const size = fraction(step.unscaled, 10n, step.exponent);
      const multiple =
        (value.numerator * size.denominator) % (value.denominator * size.numerator) === 0n;
      multiples += multiple ? 1 : 0;
      if ((all({ multipleOf: step }).hexFloatRefusal(text) === undefined) !== multiple) {
        wrong.push(`${text} by ${String(step.unscaled)}e${String(step.exponent)}`);
      }
    }
    expect(wrong).toEqual([]);
    expect(equal).toBeGreaterThan(500);
    expect(multiples).toBeGreaterThan(500);
  }, 60_000);

  it('judge every digit of a long fraction', () => {
    // 1 + 16^-n, which a decimal writes exactly with 4n digits after the point.
    for (const n of [50, 64, 200]) {
      const text = (last: string): string => `0x1.${'0'.repeat(n - 1)}${last}p0`;
      const value: Decimal = {
        unscaled: (16n ** BigInt(n) + 1n) * 5n ** BigInt(4 * n),
        exponent: -4 * n,
      };
      for (const refusal of ['hexFloatRefusal', 'hexFloat32Refusal'] as const) {
        const at = all({ min: value, max: value, multipleOf: value });
        expect(at[refusal](text('1'))).toBeUndefined();
        expect(at[refusal](text('0'))).toStrictEqual({ constraint: 'MIN' });
        expect(at[refusal](text('2'))).toStrictEqual({ constraint: 'MAX' });
        const under = all({ exclusiveMax: value });
        expect(under[refusal](text('1'))).toStrictEqual({ constraint: 'EXCLUSIVE_MAX' });
        expect(under[refusal](text('0'))).toBeUndefined();
        const step = all({ multipleOf: { unscaled: 5n ** BigInt(4 * n), exponent: -4 * n } });
        expect(step[refusal](text('1'))).toBeUndefined();
        expect(step[refusal](`${text('1').slice(0, -2)}8p0`)).toStrictEqual({
          constraint: 'MULTIPLE_OF',
        });
      }
    }
  });

  it('hold at the greatest and the least bound there may be', () => {
    const greatest: Decimal = { unscaled: 10n ** 1024n - 1n, exponent: 8192 };
    const least: Decimal = { unscaled: 1n, exponent: -8192 };
    const outer = all({ exclusiveMin: least, max: greatest });
    expect(outer.hexFloatRefusal('0x1p30614')).toBeUndefined();
    expect(outer.hexFloatRefusal('0x1p30615')).toStrictEqual({ constraint: 'MAX' });
    expect(outer.hexFloatRefusal('0x1p-27213')).toBeUndefined();
    expect(outer.hexFloatRefusal('0x1p-27214')).toStrictEqual({ constraint: 'EXCLUSIVE_MIN' });
  });

  it('tell a multiple of as many twos as a step has', () => {
    // 2^3401 times 10^8192, the most a step may have: a multiple needs its fives as well.
    const twos = all({ multipleOf: { unscaled: 2n ** 3401n, exponent: 0 } });
    expect(twos.hexFloatRefusal('0x1p3400')).toStrictEqual({ constraint: 'MULTIPLE_OF' });
    expect(twos.hexFloatRefusal('0x1p3401')).toBeUndefined();
    expect(twos.hexFloatRefusal('0x1p99999999999')).toBeUndefined();
    const five = `0x${(5n ** 400n).toString(16)}`;
    const tens = all({ multipleOf: { unscaled: 2n ** 3401n, exponent: 400 } });
    expect(tens.hexFloatRefusal(`${five}p3800`)).toStrictEqual({ constraint: 'MULTIPLE_OF' });
    expect(tens.hexFloatRefusal(`${five}p3801`)).toBeUndefined();
    expect(tens.hexFloatRefusal(`${five}p99999999999`)).toBeUndefined();
    const least = all({ multipleOf: { unscaled: 1n, exponent: -8192 } });
    expect(least.hexFloatRefusal('0x1p-8192')).toBeUndefined();
    expect(least.hexFloatRefusal('0x1p-8193')).toStrictEqual({ constraint: 'MULTIPLE_OF' });
    expect(least.hexFloatRefusal('0x1p99999999999')).toBeUndefined();
  });

  // Written out, a power of two of a few characters has tens of thousands of digits, or more than
  // the host can hold.
  it('write out no exponent far from them', () => {
    const write = vi.spyOn(BigInt.prototype, 'toString');
    const parser = all({ min: d('-10'), max: d('10') });
    const step = all({ multipleOf: d('0.1') });
    for (const exponent of ['400', '30000', '99999999999', '9'.repeat(900)]) {
      expect(parser.hexFloatRefusal(`0x1p${exponent}`)).toStrictEqual({ constraint: 'MAX' });
      expect(parser.hexFloatRefusal(`-0x1p${exponent}`)).toStrictEqual({ constraint: 'MIN' });
      expect(parser.hexFloatRefusal(`0x1p-${exponent}`)).toBeUndefined();
      expect(step.hexFloatRefusal(`0x1p${exponent}`)).toBeUndefined();
      expect(step.hexFloatRefusal(`0x1p-${exponent}`)).toStrictEqual({
        constraint: 'MULTIPLE_OF',
      });
    }
    const longest = Math.max(...write.mock.results.map(({ value }) => (value as string).length));
    expect(longest).toBeLessThan(20);
  });
});
