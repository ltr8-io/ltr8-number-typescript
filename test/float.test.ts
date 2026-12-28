import { afterEach, describe, expect, it, vi } from 'vitest';
import { type Decimal, type NumberConstraintOptions, type NumberGrammar } from '../src/index.js';
import { type Reads, readsOf, refusalOf } from './support.js';
import { ALL_ON as ALL_ON_GRAMMAR, grammarOf, JSON_LONGEST, seeded } from './grammars.js';

/**
 * The four reads of a float: each answers the nearest; an overflow is an infinity where the read
 * reads one and is refused where it does not; a bound, rounded to the width, judges the float, and
 * the step judges the exact value of the text (ltr8-io/ltr8-number#93).
 */
const ALL_ON = readsOf(ALL_ON_GRAMMAR);
const REFUSING = readsOf(ALL_ON_GRAMMAR, { refuseOverflow: true });
const DECIMALS = readsOf(JSON_LONGEST);

const OVERFLOW = { constraint: 'REFUSE_OVERFLOW' };

/** A decimal from its text. */
function d(text: string): Decimal {
  return DECIMALS.parseDecimal(text);
}

function all(options: NumberConstraintOptions<Decimal>): Reads {
  return readsOf(ALL_ON_GRAMMAR, { ...options });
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
    // Past them: zero with the sign.
    ['0x1p-1076', 0],
    ['-0x1p-1076', -0],
    ['0x1p-99999999999999999999', 0],
    // Halfway between two is the even one; the least above or below halfway is the nearer.
    ['0x1.00000000000008p0', 1],
    ['0x1.000000000000081p0', 1.0000000000000002],
    ['0x1.00000000000018p0', 1.0000000000000004],
    ['0x1.00000000000017fp0', 1.0000000000000002],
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

  // A hexadecimal float holds no infinity, so one that rounds to an infinity is refused, under
  // every switch and with or without the option.
  it.each(['0x1p1024', '-0x1p1024', '0x1p99999999999999999999', '0x1.fffffffffffff8p1023'])(
    'refuses %s, which rounds to an infinity, for the overflow',
    (text) => {
      for (const reads of [ALL_ON, REFUSING, readsOf({})]) {
        expect(refusalOf(reads.parseHexFloat, text)).toStrictEqual(OVERFLOW);
        expect(reads.tryParseHexFloat(text)).toBeUndefined();
      }
    },
  );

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
    expect(refusalOf(ALL_ON.parseHexFloat, '1.5')).toStrictEqual({ reason: 'CHARACTER', index: 0 });
    expect(refusalOf(ALL_ON.parseHexFloat, '0xFF')).toStrictEqual({ reason: 'END', index: 4 });
    // A special value whole is refused for what it is: one the switch admits holds no hex float,
    // and one it leaves out is refused as the grammar's `number` refuses it.
    expect(refusalOf(ALL_ON.parseHexFloat, '.inf')).toStrictEqual({
      reason: 'SPECIAL_VALUE',
      index: 0,
    });
    expect(refusalOf(readsOf({}).parseHexFloat, '.inf')).toStrictEqual({
      reason: 'INFINITY',
      index: 0,
    });
    expect(refusalOf(readsOf({}).parseHexFloat, '.nan')).toStrictEqual({ reason: 'NAN', index: 0 });
    expect(ALL_ON.tryParseHexFloat('0x1.8')).toBeUndefined();
  });

  it('reads by the separators and the plus sign of its grammar, and by no other switch', () => {
    const read = (grammar: NumberGrammar, text: string): number | undefined =>
      readsOf(grammar).tryParseHexFloat(text);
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
      const parser = readsOf(grammarOf(mask));
      const index = (mask & 8) === 0 ? 1 : 3;
      for (const read of [parser.parseBinary32, parser.parseNumber]) {
        expect(refusalOf(read, '0x1p0'), String(mask)).toStrictEqual({
          reason: 'CHARACTER',
          index,
        });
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
  ])('reads %s as the nearest, %s', (text, expected) => {
    expect(bits32(ALL_ON.parseHexFloat32(text))).toBe(expected);
  });

  it('refuses a text that rounds to an infinity for the overflow', () => {
    for (const text of ['0x1.ffffffp127', '-0x1p99999999999999999999']) {
      expect(refusalOf(ALL_ON.parseHexFloat32, text)).toStrictEqual(OVERFLOW);
    }
  });

  it('refuses what is no hexadecimal float', () => {
    expect(refusalOf(ALL_ON.parseHexFloat32, '0x1p')).toStrictEqual({ reason: 'END', index: 4 });
    expect(refusalOf(ALL_ON.parseHexFloat32, '0x1p0f')).toStrictEqual({
      reason: 'CHARACTER',
      index: 5,
    });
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
    expect(refusalOf(readsOf({}).parseBinary32, below)).toStrictEqual(OVERFLOW);
    expect(refusalOf(ALL_ON.parseHexFloat32, '-0x1.fffffefffffffffp127')).toStrictEqual(OVERFLOW);
    expect(refusalOf(REFUSING.parseBinary32, below)).toStrictEqual(OVERFLOW);
    // A bound is rounded so too: that point rounds to an infinity, and makes no format.
    const halfway = d('340282356779733661637539395458142568448');
    expect(() => all({ exclusiveMax: halfway }).parseBinary32(below)).toThrow(RangeError);
    expect(() => all({ max: d(below) }).parseBinary32(below)).toThrow(RangeError);
  });
});

describe('refuseOverflow', () => {
  const LEAST_PAST: readonly (readonly [(p: Reads) => (t: string) => unknown, string])[] = [
    [(p) => p.parseNumber, '1.797693134862315808e308'],
    [(p) => p.parseBinary32, '340282356779733661637539395458142568448'],
  ];

  it('refuses a finite text that rounds to an infinity, of either sign, and is off by default', () => {
    for (const [read, text] of LEAST_PAST) {
      for (const signed of [text, `-${text}`]) {
        expect(refusalOf(read(REFUSING), signed), signed).toStrictEqual(OVERFLOW);
        expect(refusalOf(read(ALL_ON), signed), signed).toBeUndefined();
        // A read that reads no infinity refuses it whatever the option.
        expect(refusalOf(read(readsOf({})), signed), signed).toStrictEqual(OVERFLOW);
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

  it('is judged before the bounds and the step, and a bound refuses the infinity it admits', () => {
    const options = { max: d('10'), multipleOf: d('7') };
    const refusing = readsOf(ALL_ON_GRAMMAR, { refuseOverflow: true, ...options });
    expect(refusalOf(refusing.parseNumber, '1e999')).toStrictEqual(OVERFLOW);
    expect(refusalOf(refusing.parseHexFloat, '0x1p1024')).toStrictEqual(OVERFLOW);
    // With the special values and no option, the text is the infinity, which breaks the bound.
    expect(refusalOf(all(options).parseNumber, '1e999')).toStrictEqual({ constraint: 'MAX' });
    expect(refusalOf(all(options).parseHexFloat, '0x1p1024')).toStrictEqual(OVERFLOW);
    expect(refusalOf(readsOf({}, options).parseNumber, '1e999')).toStrictEqual(OVERFLOW);
    // A bound is rounded to the width once, where the format is made: one that rounds to an
    // infinity makes none, and one below the point an overflow begins is the greatest float.
    const halfway32 = 2n ** 128n - 2n ** 103n;
    const start32 = halfway32 - 2n ** 74n;
    const start64 = 2n ** 1024n - 2n ** 970n;
    const at = (unscaled: bigint): Reads => all({ max: { unscaled, exponent: 0 } });
    const greatest32 = Math.fround(3.4028234663852886e38);
    expect(() => at(halfway32).parseBinary32('1')).toThrow(RangeError);
    // Rounded twice, through the binary64 that is the point halfway, as the TypeScript rounds.
    expect(() => at(start32).parseBinary32('1')).toThrow(RangeError);
    expect(refusalOf(at(start32 - 1n).parseBinary32, String(start32))).toStrictEqual({
      constraint: 'MAX',
    });
    expect(at(start32 - 1n).parseBinary32(String(start32 - 1n))).toBe(greatest32);
    expect(() => at(start64).parseNumber('1')).toThrow(RangeError);
    expect(refusalOf(at(start64 - 1n).parseNumber, String(start64))).toStrictEqual({
      constraint: 'MAX',
    });
    expect(at(start64 - 1n).parseNumber(String(start64 - 1n))).toBe(Number.MAX_VALUE);
    // 3.4028235e38 rounds to the greatest binary32, so a text that rounds to it is within.
    const between = all({ max: d('3.4028235e38') });
    expect(between.parseBinary32('3.4028235e38')).toBe(greatest32);
    expect(between.parseBinary32('3.40282356e38')).toBe(greatest32);
    expect(refusalOf(between.parseNumber, '3.40282357e38')).toStrictEqual({ constraint: 'MAX' });
    expect(refusalOf(all({ max: d('1e308') }).parseNumber, '.inf')).toStrictEqual({
      constraint: 'MAX',
    });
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

describe('a bound and a step on a hexadecimal float', () => {
  it('judge, the bound its float and the step its exact value', () => {
    // The binary64 and the binary32 of each are 1.
    const above = '0x1.00000000000000000001p0';
    const below = '0x0.ffffffffffffffffffffp0';
    for (const read of ['parseHexFloat', 'parseHexFloat32'] as const) {
      const refused = (options: NumberConstraintOptions<Decimal>, text: string): unknown =>
        refusalOf(all(options)[read], text);
      expect(refused({ max: d('1') }, above)).toBeUndefined();
      expect(refused({ max: d('1') }, below)).toBeUndefined();
      expect(refused({ exclusiveMax: d('1') }, below)).toStrictEqual({
        constraint: 'EXCLUSIVE_MAX',
      });
      expect(refused({ min: d('1') }, below)).toBeUndefined();
      expect(refused({ exclusiveMin: d('1') }, above)).toStrictEqual({
        constraint: 'EXCLUSIVE_MIN',
      });
      expect(refused({ multipleOf: d('1') }, above)).toStrictEqual({ constraint: 'MULTIPLE_OF' });
      expect(refused({ multipleOf: d('0.5') }, '0x1.8p0')).toBeUndefined();
      expect(refused({ multipleOf: d('5e-1') }, '0x1.4p0')).toStrictEqual({
        constraint: 'MULTIPLE_OF',
      });
      expect(refused({ exclusiveMin: d('0') }, '0x1p-99999')).toStrictEqual({
        constraint: 'EXCLUSIVE_MIN',
      });
      expect(refused({ exclusiveMin: d('0') }, '0x1p-149')).toBeUndefined();
      expect(refused({ exclusiveMin: d('0') }, '-0x0p0')).toStrictEqual({
        constraint: 'EXCLUSIVE_MIN',
      });
    }
  });

  it('agree with the floats and the fractions they are', () => {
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
      // Every such value is a binary64, which its fraction is exactly.
      const float = Number(value.numerator) / Number(value.denominator);
      // Half of the bounds are the value itself, or its neighbour, which a power of ten writes.
      const places = power < 0 ? -power : 0;
      const near = value.numerator * (10n ** BigInt(places) / value.denominator);
      const bound: Decimal =
        below(2) === 0
          ? { unscaled: near + BigInt(below(3) - 1), exponent: -places }
          : { unscaled: BigInt(below(2_000) - 1_000), exponent: below(40) - 20 };
      // The bound judges the float, against the bound rounded to a binary64.
      const rounded = Number(`${String(bound.unscaled)}e${String(bound.exponent)}`);
      const side = Math.sign(float - rounded);
      equal += side === 0 ? 1 : 0;
      const expected = {
        min: side < 0 ? 'MIN' : undefined,
        exclusiveMin: side <= 0 ? 'EXCLUSIVE_MIN' : undefined,
        max: side > 0 ? 'MAX' : undefined,
        exclusiveMax: side >= 0 ? 'EXCLUSIVE_MAX' : undefined,
      };
      for (const option of ['min', 'exclusiveMin', 'max', 'exclusiveMax'] as const) {
        const refused = refusalOf(all({ [option]: bound }).parseHexFloat, text);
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
      if ((refusalOf(all({ multipleOf: step }).parseHexFloat, text) === undefined) !== multiple) {
        wrong.push(`${text} by ${String(step.unscaled)}e${String(step.exponent)}`);
      }
    }
    expect(wrong).toEqual([]);
    expect(equal).toBeGreaterThan(500);
    expect(multiples).toBeGreaterThan(500);
  }, 60_000);

  it('judge every digit of a long fraction, by the step', () => {
    // 1 + 16^-n, which a decimal writes exactly with 4n digits after the point, and whose float
    // is 1, as is that of the texts either side of it.
    for (const n of [50, 64, 200]) {
      const text = (last: string): string => `0x1.${'0'.repeat(n - 1)}${last}p0`;
      const value: Decimal = {
        unscaled: (16n ** BigInt(n) + 1n) * 5n ** BigInt(4 * n),
        exponent: -4 * n,
      };
      for (const read of ['parseHexFloat', 'parseHexFloat32'] as const) {
        const at = all({ min: value, max: value, multipleOf: value });
        expect(refusalOf(at[read], text('1'))).toBeUndefined();
        expect(refusalOf(at[read], text('0'))).toStrictEqual({ constraint: 'MULTIPLE_OF' });
        expect(refusalOf(at[read], text('2'))).toStrictEqual({ constraint: 'MULTIPLE_OF' });
        const step = all({ multipleOf: { unscaled: 5n ** BigInt(4 * n), exponent: -4 * n } });
        expect(refusalOf(step[read], text('1'))).toBeUndefined();
        expect(refusalOf(step[read], `${text('1').slice(0, -2)}8p0`)).toStrictEqual({
          constraint: 'MULTIPLE_OF',
        });
      }
    }
  });

  it('make no format of a bound that rounds to an infinity, and round the least to zero', () => {
    const greatest: Decimal = { unscaled: 10n ** 1024n - 1n, exponent: 8192 };
    const least: Decimal = { unscaled: 1n, exponent: -8192 };
    expect(() => all({ max: greatest }).parseHexFloat('0x1p0')).toThrow(RangeError);
    const outer = all({ exclusiveMin: least });
    expect(refusalOf(outer.parseHexFloat, '0x1p-1074')).toBeUndefined();
    expect(refusalOf(outer.parseHexFloat, '0x1p-1076')).toStrictEqual({
      constraint: 'EXCLUSIVE_MIN',
    });
  });

  it('tell a multiple of as many twos as a step has', () => {
    const twos = all({ multipleOf: { unscaled: 2n ** 1000n, exponent: 0 } });
    expect(refusalOf(twos.parseHexFloat, '0x1p999')).toStrictEqual({ constraint: 'MULTIPLE_OF' });
    expect(refusalOf(twos.parseHexFloat, '0x1p1000')).toBeUndefined();
    expect(refusalOf(twos.parseHexFloat, '0x1p1023')).toBeUndefined();
    const five = `0x${(5n ** 20n).toString(16)}`;
    const tens = all({ multipleOf: { unscaled: 2n ** 900n, exponent: 20 } });
    expect(refusalOf(tens.parseHexFloat, `${five}p919`)).toStrictEqual({
      constraint: 'MULTIPLE_OF',
    });
    expect(refusalOf(tens.parseHexFloat, `${five}p920`)).toBeUndefined();
    // The step judges the exact value, though the float of each is zero.
    const least = all({ multipleOf: { unscaled: 1n, exponent: -8192 } });
    expect(refusalOf(least.parseHexFloat, '0x1p-8192')).toBeUndefined();
    expect(refusalOf(least.parseHexFloat, '0x1p-8193')).toStrictEqual({
      constraint: 'MULTIPLE_OF',
    });
  });

  // Written out, a power of two of a few characters has tens of thousands of digits, or more than
  // the host can hold.
  it('write out no exponent far from them', () => {
    const write = vi.spyOn(BigInt.prototype, 'toString');
    const parser = all({ min: d('-10'), max: d('10') });
    const step = all({ multipleOf: d('0.1') });
    expect(refusalOf(parser.parseHexFloat, '0x1p400')).toStrictEqual({ constraint: 'MAX' });
    expect(refusalOf(parser.parseHexFloat, '-0x1p400')).toStrictEqual({ constraint: 'MIN' });
    for (const exponent of ['30000', '99999999999', '9'.repeat(900)]) {
      expect(refusalOf(parser.parseHexFloat, `0x1p${exponent}`)).toStrictEqual(OVERFLOW);
      expect(refusalOf(parser.parseHexFloat, `-0x1p${exponent}`)).toStrictEqual(OVERFLOW);
      expect(refusalOf(parser.parseHexFloat, `0x1p-${exponent}`)).toBeUndefined();
      expect(refusalOf(step.parseHexFloat, `0x1p${exponent}`)).toStrictEqual(OVERFLOW);
      expect(refusalOf(step.parseHexFloat, `0x1p-${exponent}`)).toStrictEqual({
        constraint: 'MULTIPLE_OF',
      });
    }
    const longest = Math.max(...write.mock.results.map(({ value }) => (value as string).length));
    expect(longest).toBeLessThan(20);
  });
});
