import { describe, expect, it, vi } from 'vitest';
import {
  COMPLEX_READ_REFUSAL,
  complexFormat,
  DECIMAL_READ_REFUSAL,
  DECIMAL_WRITE_REFUSAL,
  decimalFormat,
  decimalWriter,
  FLOAT_READ_REFUSAL,
  FLOAT_WRITE_REFUSAL,
  floatFormat,
  INTEGER_READ_REFUSAL,
  INTEGER_WRITE_REFUSAL,
  integerFormat,
  JSON_NUMBER_GRAMMAR,
  NumberConstraintError,
  numberGrammar,
  NumberLimitError,
  numberOptionViolations,
  NumberSyntaxError,
  NumberTextError,
  RATIONAL_READ_REFUSAL,
  RATIONAL_WRITE_REFUSAL,
  rationalFormat,
  STANDARD_COMPLEX_FORMAT,
  STANDARD_DECIMAL_FORMAT,
  STANDARD_FLOAT_FORMAT,
  STANDARD_INTEGER_FORMAT,
  STANDARD_RATIONAL_FORMAT,
  type ComplexReadRefusal,
  type ComplexWriteRefusal,
  type Decimal,
  type DecimalReadRefusal,
  type DecimalWriteRefusal,
  type FloatReadRefusal,
  type FloatWriteRefusal,
  type IntegerFormat,
  type IntegerReadRefusal,
  type IntegerWriteRefusal,
  type RationalWriteRefusal,
} from '../src/index.js';
import { refusalOf } from './support.js';
import { seeded } from './grammars.js';

/**
 * The five formats: each made from its own options; each read, quiet read and check, of a string
 * and of a range of a larger one; each write and its check; what a caller's refusal is handed; the
 * write rule; and the options, read once and checked where the format is made.
 */

const d = (unscaled: bigint, exponent = 0): Decimal => ({ unscaled, exponent });

function thrown(run: () => unknown): unknown {
  try {
    run();
  } catch (error) {
    return error;
  }
  throw new Error('nothing was thrown');
}

/** A caller's error, which carries what its refusal was handed. */
class Handed extends Error {
  constructor(readonly args: readonly unknown[]) {
    super('refused');
  }
}

/** What the refusal a read or a write threw was handed, or the error where it is another. */
function handed(run: () => unknown): readonly unknown[] {
  const error = thrown(run);
  if (!(error instanceof Handed)) {
    throw new Error(`no refusal of the caller was thrown: ${String(error)}`);
  }
  return error.args;
}

const HANDING_INTEGER_READ: IntegerReadRefusal = {
  syntax: (...args) => new Handed(['syntax', ...args]),
  length: (...args) => new Handed(['length', ...args]),
  size: (...args) => new Handed(['size', ...args]),
  bound: (...args) => new Handed(['bound', ...args]),
  limit: (...args) => new Handed(['limit', ...args]),
};

const HANDING_INTEGER_WRITE: IntegerWriteRefusal = {
  syntax: (...args) => new Handed(['syntax', ...args]),
  length: (...args) => new Handed(['length', ...args]),
  size: (...args) => new Handed(['size', ...args]),
  bound: (...args) => new Handed(['bound', ...args]),
};

const HANDING_DECIMAL_READ: DecimalReadRefusal = {
  syntax: (...args) => new Handed(['syntax', ...args]),
  length: (...args) => new Handed(['length', ...args]),
  bound: (...args) => new Handed(['bound', ...args]),
  limit: (...args) => new Handed(['limit', ...args]),
};

const HANDING_DECIMAL_WRITE: DecimalWriteRefusal = {
  syntax: (...args) => new Handed(['syntax', ...args]),
  length: (...args) => new Handed(['length', ...args]),
  bound: (...args) => new Handed(['bound', ...args]),
  limit: (...args) => new Handed(['limit', ...args]),
};

const HANDING_FLOAT_READ: FloatReadRefusal = {
  syntax: (...args) => new Handed(['syntax', ...args]),
  length: (...args) => new Handed(['length', ...args]),
  bound: (...args) => new Handed(['bound', ...args]),
  constraint: (...args) => new Handed(['constraint', ...args]),
};

const HANDING_FLOAT_WRITE: FloatWriteRefusal = {
  syntax: (...args) => new Handed(['syntax', ...args]),
  length: (...args) => new Handed(['length', ...args]),
  bound: (...args) => new Handed(['bound', ...args]),
  constraint: (...args) => new Handed(['constraint', ...args]),
  unwritable: (...args) => new Handed(['unwritable', ...args]),
};

const HANDING_COMPLEX_READ: ComplexReadRefusal = {
  syntax: (...args) => new Handed(['syntax', ...args]),
  length: (...args) => new Handed(['length', ...args]),
  limit: (...args) => new Handed(['limit', ...args]),
};

const HANDING_COMPLEX_WRITE: ComplexWriteRefusal = {
  syntax: (...args) => new Handed(['syntax', ...args]),
  length: (...args) => new Handed(['length', ...args]),
  limit: (...args) => new Handed(['limit', ...args]),
};

const HANDING_RATIONAL_WRITE: RationalWriteRefusal = {
  syntax: (...args) => new Handed(['syntax', ...args]),
  length: (...args) => new Handed(['length', ...args]),
};

/** A refusal whose every method fails the test where it is called. */
function never(names: readonly string[]): unknown {
  const refusal: Record<string, () => never> = {};
  for (const name of names) {
    refusal[name] = () => {
      throw new Error(`the refusal's ${name} was called`);
    };
  }
  return refusal;
}

/** The grammar's options of no switch, which every format of no option states. */
const GRAMMAR = JSON_NUMBER_GRAMMAR.options;

describe('the format of no option', () => {
  it('of each type states the options in force', () => {
    expect(integerFormat().options).toStrictEqual({ ...GRAMMAR, allowIntegralDecimals: false });
    expect(decimalFormat().options).toStrictEqual(GRAMMAR);
    expect(floatFormat().options).toStrictEqual({
      ...GRAMMAR,
      width: 'BINARY64',
      refuseOverflow: false,
    });
    expect(rationalFormat().options).toStrictEqual(GRAMMAR);
    expect(complexFormat().options).toStrictEqual(GRAMMAR);
  });

  it('is the standard format of its type, frozen as its options are', () => {
    for (const [standard, made] of [
      [STANDARD_INTEGER_FORMAT, integerFormat()],
      [STANDARD_DECIMAL_FORMAT, decimalFormat({})],
      [STANDARD_FLOAT_FORMAT, floatFormat()],
      [STANDARD_RATIONAL_FORMAT, rationalFormat({})],
      [STANDARD_COMPLEX_FORMAT, complexFormat()],
    ] as const) {
      expect(standard.options).toStrictEqual(made.options);
      expect(Object.isFrozen(standard)).toBe(true);
      expect(Object.isFrozen(standard.options)).toBe(true);
      for (const text of ['1', '-0', '1.5', '1/2', '1+2i', '1e999', 'x', '']) {
        expect(standard.tryReadString(text)).toBe(made.tryReadString(text));
        expect(standard.isValid(text)).toBe(made.isValid(text));
      }
    }
  });

  it('reads as one made again from its options', () => {
    for (const format of [
      integerFormat({ allowRadixPrefixes: true, size: { bits: 16, signed: false }, max: 999n }),
      floatFormat({ width: 'BINARY32', min: d(-1n), refuseOverflow: true }),
      decimalFormat({ refuseExponent: true, maxLength: 9 }),
    ]) {
      const again =
        'width' in format.options
          ? floatFormat(format.options)
          : 'allowIntegralDecimals' in format.options
            ? integerFormat(format.options)
            : decimalFormat(format.options);
      expect(again.options).toStrictEqual(format.options);
      for (const text of ['0x10', '1000', '-2', '1.5', '1e40', '123456789']) {
        expect(again.isValid(text), text).toBe(format.isValid(text));
      }
    }
  });

  it('has its functions taken from it and called apart', () => {
    const { read, readInt64, write, isWritable } = integerFormat();
    expect(read('12')).toBe(12n);
    expect(readInt64('-12')).toBe(-12n);
    expect(write(12n)).toBe('12');
    expect(isWritable(12n)).toBe(true);
    const { readValue, writeParts } = rationalFormat();
    expect(readValue('1/2', (n, m) => [n, m])).toStrictEqual([1n, 2n]);
    expect(writeParts(1n, 2n)).toBe('1/2');
  });
});

describe('the reads', () => {
  const formats = {
    integer: integerFormat(),
    decimal: decimalFormat(),
    float: floatFormat(),
    rational: rationalFormat(),
    complex: complexFormat(),
  };

  it('read a range, each index into the whole text', () => {
    expect(formats.integer.read('[12]', 1, 3)).toBe(12n);
    expect(formats.integer.readInt64('[12]', 1, 3)).toBe(12n);
    expect(formats.integer.readSafeInteger('[12]', 1, 3)).toBe(12);
    expect(formats.decimal.read('x1.50x', 1, 5)).toStrictEqual(d(150n, -2));
    expect(formats.float.read('x0.5x', 1, 4)).toBe(0.5);
    expect(formats.float.readHexFloat('x0x1p1x', 1, 6)).toBe(2);
    expect(formats.rational.read('(1/2)', 1, 4)).toStrictEqual({ numerator: 1n, denominator: 2n });
    expect(formats.complex.readString('(1+2i)', 1, 5)).toBe('1+2i');
    expect(refusalOf(formats.integer.read, '[1x]', 1, 3)).toStrictEqual({
      reason: 'CHARACTER',
      index: 2,
    });
    expect(refusalOf(formats.decimal.read, '[1.]', 1, 3)).toStrictEqual({
      reason: 'END',
      index: 3,
    });
    expect(refusalOf(formats.integer.readInt64, '[9223372036854775808]', 1, 20)).toStrictEqual({
      limit: 'RANGE',
      bound: 2n ** 63n - 1n,
      index: 1,
    });
    // A range is judged as its own text: the characters around it are not read.
    expect(formats.integer.read('1234', 1, 3)).toBe(23n);
    expect(formats.integer.isValid('x', 0, 0)).toBe(false);
  });

  it('hold a range to its own length, counted in its code points', () => {
    const short = integerFormat({ maxLength: 3 });
    expect(short.read('9'.repeat(10), 2, 5)).toBe(999n);
    expect(refusalOf(short.read, `\u{1F600}1234\u{1F600}`, 2, 6)).toStrictEqual({
      constraint: 'MAX_LENGTH',
      bound: 3,
      count: 4,
    });
  });

  it('throw RangeError for a range that is not one of the text, quiet or not', () => {
    const format = formats.integer;
    for (const [from, to] of [
      [-1, undefined],
      [3, undefined],
      [0.5, undefined],
      [Number.NaN, undefined],
      [null, undefined],
      [0, 3],
      [2, 1],
      [0, null],
      [0, 1.5],
    ] as const) {
      const range = [from, to] as unknown as [number, number];
      for (const read of [
        format.read,
        format.tryRead,
        format.readInt64,
        format.tryReadUint64,
        format.readString,
        format.tryReadString,
        format.isValid,
        formats.float.isValidHexFloat,
        formats.rational.tryRead,
        formats.complex.isValid,
      ]) {
        expect(() => read('12', ...range), `${String(from)}, ${String(to)}`).toThrow(RangeError);
      }
    }
    // Only undefined is a bound absent.
    expect(format.read('12', undefined, undefined)).toBe(12n);
    expect(format.read('12', 1)).toBe(2n);
  });

  it('answer what a quiet read and a check of a value that is no text answer: nothing', () => {
    for (const value of [12, 12n, null, undefined, {}, ['1']]) {
      const text = value as string;
      for (const format of Object.values(formats)) {
        expect(format.tryRead(text)).toBeUndefined();
        expect(format.tryReadString(text)).toBeUndefined();
        expect(format.isValid(text)).toBe(false);
        expect(() => format.read(text)).toThrow(new TypeError('text must be a string'));
      }
    }
  });

  it('answer the text as given, of a string', () => {
    expect(integerFormat({ allowRadixPrefixes: true }).readString('0x1F')).toBe('0x1F');
    expect(floatFormat({ allowSpecialValues: true }).readString('-.infinity')).toBe('-.infinity');
    expect(rationalFormat().readString('6/4')).toBe('6/4');
  });

  it('of a size, read the values of its bits alone', () => {
    const signed = integerFormat({ size: { bits: 8, signed: true } });
    const unsigned = integerFormat({ size: { bits: 8, signed: false } });
    expect(signed.read('-128')).toBe(-128n);
    expect(signed.read('127')).toBe(127n);
    for (const text of ['128', '-129']) {
      expect(refusalOf(signed.read, text)).toStrictEqual({
        constraint: 'SIZE',
        bound: 8,
        signed: true,
      });
    }
    expect(unsigned.read('255')).toBe(255n);
    expect(refusalOf(unsigned.read, '-1')).toStrictEqual({
      constraint: 'SIZE',
      bound: 8,
      signed: false,
    });
    // The digits of an integral decimal are counted against the size before the value is built.
    const integral = integerFormat({
      size: { bits: 64, signed: true },
      allowIntegralDecimals: true,
    });
    expect(refusalOf(integral.read, '1e99999999999')).toStrictEqual({
      constraint: 'SIZE',
      bound: 64,
      signed: true,
    });
  });

  it('of an unsigned 64 bits read 0 to 2^64 - 1, and refuse the rest at the end passed', () => {
    const format = integerFormat();
    expect(format.readUint64('18446744073709551615')).toBe(2n ** 64n - 1n);
    expect(refusalOf(format.readUint64, '18446744073709551616')).toStrictEqual({
      limit: 'RANGE',
      bound: 2n ** 64n - 1n,
      index: 0,
    });
    const below = thrown(() => format.readUint64('-1')) as NumberLimitError;
    expect(below).toMatchObject({ limit: 'RANGE', bound: 0n, index: 0 });
    expect(below.message).toBe('the integer is less than 0, the least the read holds');
  });

  it('of a rational and a complex, answer the value as written, and a value of the caller', () => {
    expect(formats.rational.read('6/4')).toStrictEqual({ numerator: 6n, denominator: 4n });
    expect(formats.rational.readValue('-6/4', (n, m) => `${String(n)} over ${String(m)}`)).toBe(
      '-6 over 4',
    );
    expect(formats.rational.tryReadValue('6/0', () => 'none')).toBeUndefined();
    // A real alone is a complex of no imaginary part, and an imaginary alone of no real one.
    expect(formats.complex.read('42')).toStrictEqual({ real: d(42n), imaginary: d(0n) });
    expect(formats.complex.read('-2.5i')).toStrictEqual({ real: d(0n), imaginary: d(-25n, -1) });
    expect(formats.complex.readValue('1-2e3j', (re, im) => [re, im])).toStrictEqual([
      d(1n),
      d(-2n, 3),
    ]);
  });
});

describe('the writes', () => {
  it('write a float in the shortest digits that read back to it, in the ECMAScript layout', () => {
    const format = floatFormat();
    for (const [value, text] of [
      [0, '0'],
      [-0, '-0'],
      [0.1, '0.1'],
      [1 / 3, '0.3333333333333333'],
      [100, '100'],
      [1e21, '1e+21'],
      [1.23e22, '1.23e+22'],
      [1e-7, '1e-7'],
      [1.5e-7, '1.5e-7'],
      [123456789, '123456789'],
      [Number.MAX_VALUE, '1.7976931348623157e+308'],
      [Number.MIN_VALUE, '5e-324'],
      [-2.5, '-2.5'],
    ] as const) {
      expect(format.write(value), String(value)).toBe(text);
    }
  });

  it('write a binary32 in its own shortest digits, and refuse a number no binary32 holds', () => {
    const format = floatFormat({ width: 'BINARY32' });
    for (const [value, text] of [
      [Math.fround(0.1), '0.1'],
      [Math.fround(1 / 3), '0.33333334'],
      [Math.fround(3.4028234663852886e38), '3.4028235e+38'],
      [Math.fround(1.4e-45), '1e-45'],
      [16777216, '16777216'],
      // Halfway between two spellings of eight digits, each of which reads back: the even one.
      [1048576.25, '1048576.2'],
      [1048576.75, '1048576.8'],
      [-0, '-0'],
    ] as const) {
      expect(format.write(value), String(value)).toBe(text);
      expect(format.read(text)).toBe(value);
    }
    for (const value of [0.1, 1 / 3, 16777217, 3.5e38]) {
      expect(format.isWritable(value), String(value)).toBe(false);
      const error = thrown(() => format.write(value));
      expect(error).toBeInstanceOf(NumberTextError);
      expect(error).toBeInstanceOf(RangeError);
      expect(error).toMatchObject({ reason: 'WIDTH' });
    }
  });

  it('write every binary32 so that its read gives it back', () => {
    const format = floatFormat({ width: 'BINARY32', allowSpecialValues: true });
    const random = seeded(32);
    const view = new DataView(new ArrayBuffer(4));
    for (let i = 0; i < 20_000; i++) {
      view.setUint32(0, Math.floor(random() * 0x100000000));
      const value = view.getFloat32(0);
      if (Number.isNaN(value)) {
        continue;
      }
      const text = format.write(value);
      expect(Object.is(format.read(text), value), text).toBe(true);
      // No shorter text reads back to it: one digit fewer, rounded either way, is another.
      const digits = text.replace(/^-/u, '').replace(/e.*$/u, '').replace('.', '');
      const significant = digits.replace(/^0+/u, '').replace(/0+$/u, '');
      if (significant.length > 1 && Number.isFinite(value)) {
        const shorter = Math.fround(Number(value.toPrecision(significant.length - 1)));
        expect(shorter === value, text).toBe(false);
      }
    }
  });

  it('write a special value where the format reads one, and refuse it where not', () => {
    const special = floatFormat({ allowSpecialValues: true });
    expect(special.write(Number.NaN)).toBe('.nan');
    expect(special.write(Infinity)).toBe('.inf');
    expect(special.write(-Infinity)).toBe('-.inf');
    const plain = floatFormat();
    expect(refusalOf(plain.write, Number.NaN)).toStrictEqual({ reason: 'NAN', index: 0 });
    expect(refusalOf(plain.write, -Infinity)).toStrictEqual({ reason: 'INFINITY', index: 0 });
    expect(plain.isWritable(Infinity)).toBe(false);
  });

  it('write a decimal with its scale kept, a lowercase e and a sign on the exponent', () => {
    const format = decimalFormat();
    for (const [value, text] of [
      [d(12345n, -2), '123.45'],
      [d(150n, -2), '1.50'],
      [d(1n, 3), '1e+3'],
      [d(123n, 3), '1.23e+5'],
      [d(1n, -6), '0.000001'],
      [d(1n, -7), '1e-7'],
      [d(123n, -9), '1.23e-7'],
      [d(-5n), '-5'],
      [d(0n), '0'],
      [d(0n, -2), '0.00'],
      [d(0n, -7), '0e-7'],
      [d(0n, 3), '0'],
      [d(0n, -6177), '0e-6176'],
    ] as const) {
      expect(format.write(value), text).toBe(text);
      expect(format.read(text)).toStrictEqual(value.unscaled === 0n ? format.read(text) : value);
    }
    expect(refusalOf(format.write, d(1n, 6145))).toStrictEqual({ limit: 'EXPONENT', bound: 6144n });
  });

  it('write a decimal plain where the format reads no exponent, and refuse it past the length', () => {
    const format = decimalFormat({ refuseExponent: true });
    expect(format.write(d(1n, 3))).toBe('1000');
    expect(format.write(d(123n, -9))).toBe('0.000000123');
    expect(format.read('1000')).toStrictEqual(d(1000n));
    // A plain text of a vast exponent is counted and refused, and never built: `-0.`, the zeros
    // and the digit.
    expect(refusalOf(format.write, d(1n, 1_000_000_000))).toStrictEqual({
      constraint: 'MAX_LENGTH',
      bound: 128,
      count: 1_000_000_001,
    });
    expect(refusalOf(format.write, d(-1n, -1_000_000_000))).toStrictEqual({
      constraint: 'MAX_LENGTH',
      bound: 128,
      count: 1_000_000_003,
    });
    // 1 and -6176 is 6,178 characters, which no format admits: refused with that count, unbuilt.
    expect(refusalOf(format.write, d(1n, -6176))).toStrictEqual({
      constraint: 'MAX_LENGTH',
      bound: 128,
      count: 6178,
    });
    // The longest a format admits is written: 1,024 code points, and one more refused.
    const longest = decimalFormat({ refuseExponent: true, maxLength: 1024 });
    expect(longest.write(d(1n, 1023))).toBe(`1${'0'.repeat(1023)}`);
    expect(longest.write(d(-1n, -1021))).toHaveLength(1024);
    expect(refusalOf(longest.write, d(1n, 1024))).toStrictEqual({
      constraint: 'MAX_LENGTH',
      bound: 1024,
      count: 1025,
    });
  });

  it('count a complex too long to write, its i among the characters', () => {
    const plain = complexFormat({ refuseExponent: true });
    // 1 and 2,000 zeros, a sign, a digit and the i.
    expect(refusalOf(() => plain.writeParts(d(1n, 2000), d(-1n)), undefined)).toStrictEqual({
      constraint: 'MAX_LENGTH',
      bound: 128,
      count: 2004,
    });
    expect(refusalOf(() => plain.writeParts(d(1n), d(1n, 2000)), undefined)).toStrictEqual({
      constraint: 'MAX_LENGTH',
      bound: 128,
      count: 2004,
    });
  });

  it('refuse a vast bigint for its length, the count exact, without its digits written out', () => {
    const decimalToString = vi.spyOn(BigInt.prototype, 'toString');
    const vast = 10n ** 100_000n;
    const length = (count: number) => ({ constraint: 'MAX_LENGTH', bound: 128, count });
    expect(refusalOf(integerFormat().write, vast)).toStrictEqual(length(100_001));
    expect(refusalOf(integerFormat().write, -vast + 1n)).toStrictEqual(length(100_001));
    expect(refusalOf(integerFormat().write, -vast)).toStrictEqual(length(100_002));
    expect(integerFormat().isWritable(vast)).toBe(false);
    expect(refusalOf(() => rationalFormat().writeParts(-vast, vast - 1n), undefined)).toStrictEqual(
      length(200_003),
    );
    expect(rationalFormat().isWritableParts(1n, vast)).toBe(false);
    // 1, a point, 100,000 digits, e+ and 100003.
    expect(refusalOf(decimalFormat().write, d(vast, 3))).toStrictEqual(length(100_010));
    expect(refusalOf(decimalFormat().write, d(vast, -3))).toStrictEqual(length(100_002));
    expect(refusalOf(decimalFormat({ refuseExponent: true }).write, d(-vast, 5))).toStrictEqual(
      length(100_007),
    );
    expect(refusalOf(decimalFormat({ refuseExponent: true }).write, d(vast, -3))).toStrictEqual(
      length(100_002),
    );
    expect(refusalOf(() => complexFormat().writeParts(d(vast), d(-1n)), undefined)).toStrictEqual(
      length(100_004),
    );
    // No decimal digits of a value of more than 1,024 were written: only its hexadecimal.
    const decimal = decimalToString.mock.calls
      .map((call, i) => [call, decimalToString.mock.results[i]?.value] as const)
      .filter(([call]) => call[0] === undefined || call[0] === 10)
      .map(([, text]) => String(text).length);
    decimalToString.mockRestore();
    expect(Math.max(...decimal)).toBeLessThan(1100);
    // A bigint at the longest is written; one digit more is refused.
    const longest = integerFormat({ maxLength: 1024 });
    expect(longest.write(-(10n ** 1022n))).toHaveLength(1024);
    expect(longest.write(2n ** 3400n)).toHaveLength(1024);
    // The count reckoned without the digits is theirs, at each power of ten and of two about it.
    for (let power = 1020; power <= 1100; power++) {
      for (const base of [10n ** BigInt(power), 2n ** BigInt(power * 4)]) {
        for (const value of [base - 1n, base, base + 1n, -base]) {
          const text = value.toString();
          expect(refusalOf(longest.write, value)).toStrictEqual(
            text.length <= 1024
              ? undefined
              : { constraint: 'MAX_LENGTH', bound: 1024, count: text.length },
          );
        }
      }
    }
    for (const [value, count] of [
      [2n ** 3402n, 1025],
      [-(2n ** 3402n), 1026],
      [10n ** 1030n, 1031],
      [10n ** 1030n - 1n, 1030],
    ] as const) {
      expect(refusalOf(longest.write, value)).toStrictEqual({
        constraint: 'MAX_LENGTH',
        bound: 1024,
        count,
      });
    }
  });

  it('write a complex with both parts, and a rational as given, not reduced', () => {
    const complex = complexFormat();
    expect(complex.write({ real: d(42n), imaginary: d(0n) })).toBe('42+0i');
    expect(complex.writeParts(d(-15n, -1), d(-2n, 3))).toBe('-1.5-2e+3i');
    expect(complex.writeParts(d(0n), d(1n))).toBe('0+1i');
    const rational = rationalFormat();
    expect(rational.write({ numerator: 2n, denominator: 4n })).toBe('2/4');
    expect(rational.writeParts(-2n, 4n)).toBe('-2/4');
    expect(rational.writeParts(0n, 7n)).toBe('0/7');
    // A denominator not positive is no rational's: a TypeError, as any value that is none.
    expect(() => rational.writeParts(1n, 0n)).toThrow(
      new TypeError('denominator must be positive'),
    );
    expect(() => rational.write({ numerator: 1n, denominator: -2n })).toThrow(TypeError);
    expect(rational.isWritableParts(1n, -1n)).toBe(false);
  });

  it('write an integer and a safe integer, and check what is no value of their type', () => {
    const format = integerFormat();
    expect(format.write(-12n)).toBe('-12');
    expect(format.writeSafeInteger(12)).toBe('12');
    expect(format.writeSafeInteger(-0)).toBe('0');
    for (const value of [1.5, 2 ** 53, Number.NaN, '12', 12n]) {
      expect(format.isWritableSafeInteger(value as number)).toBe(false);
      expect(() => format.writeSafeInteger(value as number)).toThrow(TypeError);
    }
    for (const value of [12, '12', null, undefined]) {
      expect(format.isWritable(value as unknown as bigint)).toBe(false);
      expect(() => format.write(value as unknown as bigint)).toThrow(TypeError);
    }
  });

  it('write a text as given where the format reads it, and refuse it where not', () => {
    const based = integerFormat({ allowRadixPrefixes: true });
    expect(based.writeString('0x10')).toBe('0x10');
    expect(refusalOf(integerFormat().writeString, '0x10')).toStrictEqual({
      reason: 'CHARACTER',
      index: 1,
    });
    expect(integerFormat().isWritableString('0x10')).toBe(false);
    expect(integerFormat().isWritableString(12 as unknown as string)).toBe(false);
    expect(decimalFormat().writeString('1.50')).toBe('1.50');
    expect(refusalOf(floatFormat().writeString, '1e400')).toStrictEqual({
      constraint: 'REFUSE_OVERFLOW',
    });
  });

  it('are held to the format: its length, its size and its bounds, counted as it writes', () => {
    expect(refusalOf(integerFormat({ maxLength: 3 }).write, 12345n)).toStrictEqual({
      constraint: 'MAX_LENGTH',
      bound: 3,
      count: 5,
    });
    expect(refusalOf(integerFormat({ minLength: 3 }).write, 1n)).toStrictEqual({
      constraint: 'MIN_LENGTH',
      bound: 3,
      count: 1,
    });
    expect(refusalOf(integerFormat({ size: { bits: 8, signed: true } }).write, 128n)).toStrictEqual(
      { constraint: 'SIZE', bound: 8, signed: true },
    );
    expect(refusalOf(floatFormat({ max: 1 }).write, 2)).toStrictEqual({ constraint: 'MAX' });
    expect(refusalOf(decimalFormat({ multipleOf: d(5n) }).write, d(7n))).toStrictEqual({
      constraint: 'MULTIPLE_OF',
    });
  });
});

describe('the write rule', () => {
  it('reads back what a format writes, as the same value', () => {
    const random = seeded(20261228);
    const below = (n: number): number => Math.floor(random() * n);
    const integers = integerFormat();
    const decimals = decimalFormat();
    const floats = floatFormat({ allowSpecialValues: true });
    const view = new DataView(new ArrayBuffer(8));
    for (let i = 0; i < 20_000; i++) {
      const unscaled = BigInt(below(2 ** 40) - 2 ** 39) * 10n ** BigInt(below(20));
      expect(integers.read(integers.write(unscaled))).toBe(unscaled);
      const decimal = d(unscaled, below(200) - 100);
      expect(decimals.read(decimals.write(decimal))).toStrictEqual(decimal);
      view.setUint32(0, Math.floor(random() * 0x100000000));
      view.setUint32(4, Math.floor(random() * 0x100000000));
      const float = view.getFloat64(0);
      const read = floats.read(floats.write(float));
      expect(Object.is(read, float) || (Number.isNaN(read) && Number.isNaN(float))).toBe(true);
    }
  });

  it('writes what its check admits, and refuses what it does not', () => {
    const format = floatFormat({ min: 0, max: 10, multipleOf: d(5n, -1) });
    for (const value of [0, 0.5, 9.5, 10, 10.5, -0.5, 0.25, Number.NaN, Infinity]) {
      const writable = format.isWritable(value);
      if (writable) {
        expect(format.read(format.write(value))).toBe(value);
      } else {
        expect(() => format.write(value), String(value)).toThrow();
      }
    }
    expect(format.isWritable(-0)).toBe(true);
    expect(format.write(-0)).toBe('-0');
  });
});

describe('a refusal of the caller', () => {
  it('of a read is handed the very text, its range, the format and why', () => {
    const format = integerFormat({
      readRefusal: HANDING_INTEGER_READ,
      maxLength: 5,
      size: { bits: 8, signed: false },
      max: 200n,
    });
    const text = '[1x]';
    const args = handed(() => format.read(text, 1, 3));
    expect(args).toStrictEqual(['syntax', text, 1, 3, format, 'CHARACTER', 2]);
    expect(args[1]).toBe(text);
    const long = '\u{1F600}123456';
    expect(handed(() => format.read(long, 2))).toStrictEqual([
      'length',
      long,
      2,
      long.length,
      format,
      'MAX_LENGTH',
      6,
      5,
    ]);
    expect(handed(() => format.read('-1'))).toStrictEqual([
      'size',
      '-1',
      0,
      2,
      format,
      { bits: 8, signed: false },
    ]);
    expect(handed(() => format.read('201'))).toStrictEqual([
      'bound',
      '201',
      0,
      3,
      format,
      'MAX',
      200n,
    ]);
  });

  it("of an integer's digits written out is handed no count, and of a limit its index", () => {
    const format = integerFormat({
      readRefusal: HANDING_INTEGER_READ,
      allowIntegralDecimals: true,
      maxLength: 5,
    });
    expect(handed(() => format.read('1e9'))).toStrictEqual([
      'length',
      '1e9',
      0,
      3,
      format,
      'MAX_LENGTH',
      undefined,
      5,
    ]);
    expect(handed(() => format.readInt64(' 1e19', 1))).toStrictEqual([
      'limit',
      ' 1e19',
      1,
      5,
      format,
      'RANGE',
      2n ** 63n - 1n,
      1,
    ]);
  });

  it("of a float is handed the bound rounded to the width, and the step's constraint alone", () => {
    const format = floatFormat({
      readRefusal: HANDING_FLOAT_READ,
      width: 'BINARY32',
      max: d(1n, -1),
      multipleOf: d(1n, -3),
    });
    expect(handed(() => format.read('0.2'))).toStrictEqual([
      'bound',
      '0.2',
      0,
      3,
      format,
      'MAX',
      Math.fround(0.1),
    ]);
    expect(handed(() => format.read('0.0005'))).toStrictEqual([
      'constraint',
      '0.0005',
      0,
      6,
      format,
      'MULTIPLE_OF',
    ]);
    expect(handed(() => format.read('1e99'))).toStrictEqual([
      'constraint',
      '1e99',
      0,
      4,
      format,
      'REFUSE_OVERFLOW',
    ]);
  });

  it('of a decimal and a complex is handed the limit, its bound and no index', () => {
    const decimal = decimalFormat({ readRefusal: HANDING_DECIMAL_READ, min: d(0n) });
    expect(handed(() => decimal.read('1e6145'))).toStrictEqual([
      'limit',
      '1e6145',
      0,
      6,
      decimal,
      'EXPONENT',
      6144n,
      undefined,
    ]);
    expect(handed(() => decimal.read('-1'))).toStrictEqual([
      'bound',
      '-1',
      0,
      2,
      decimal,
      'MIN',
      d(0n),
    ]);
    const complex = complexFormat({ readRefusal: HANDING_COMPLEX_READ });
    expect(handed(() => complex.read('1e-6177i'))).toStrictEqual([
      'limit',
      '1e-6177i',
      0,
      8,
      complex,
      'EXPONENT',
      -6176n,
      undefined,
    ]);
  });

  it("of a limit is handed the index the library's own error answers, whole and ranged", () => {
    const integer = integerFormat({ readRefusal: HANDING_INTEGER_READ });
    const decimal = decimalFormat({
      readRefusal: HANDING_DECIMAL_READ,
      writeRefusal: HANDING_DECIMAL_WRITE,
    });
    const complex = complexFormat({
      readRefusal: HANDING_COMPLEX_READ,
      writeRefusal: HANDING_COMPLEX_WRITE,
    });
    const own = {
      integer: integerFormat(),
      decimal: decimalFormat(),
      complex: complexFormat(),
    };
    // Each pair is a caller's refusal and the library's own, asked the same: the index the hook is
    // handed last, and the error's, absent where the limit names no place.
    const pairs: readonly [string, () => unknown, () => unknown, number | undefined][] = [
      [
        'RANGE',
        () => integer.readInt64('-99999999999999999999'),
        () => own.integer.readInt64('-99999999999999999999'),
        0,
      ],
      [
        'RANGE ranged',
        () => integer.readUint64('xx-1', 2),
        () => own.integer.readUint64('xx-1', 2),
        2,
      ],
      ['EXPONENT', () => decimal.read('1e6145'), () => own.decimal.read('1e6145'), undefined],
      [
        'EXPONENT ranged',
        () => decimal.read('[1e-6177]', 1, 8),
        () => own.decimal.read('[1e-6177]', 1, 8),
        undefined,
      ],
      [
        'EXPONENT written',
        () => decimal.write(d(1n, 6145)),
        () => own.decimal.write(d(1n, 6145)),
        undefined,
      ],
      [
        'EXPONENT of a text written',
        () => decimal.writeString('1e6145'),
        () => own.decimal.writeString('1e6145'),
        undefined,
      ],
      [
        'EXPONENT of a part',
        () => complex.read('1+1e6145i'),
        () => own.complex.read('1+1e6145i'),
        undefined,
      ],
      [
        'EXPONENT of a part ranged',
        () => complex.read(' 1e-6177j', 1),
        () => own.complex.read(' 1e-6177j', 1),
        undefined,
      ],
      [
        'EXPONENT of a part written',
        () => complex.writeParts(d(1n, 6145), d(0n)),
        () => own.complex.writeParts(d(1n, 6145), d(0n)),
        undefined,
      ],
      [
        'EXPONENT of a complex text written',
        () => complex.writeString('1e-6177+1i'),
        () => own.complex.writeString('1e-6177+1i'),
        undefined,
      ],
    ];
    for (const [name, caller, library, index] of pairs) {
      const args = handed(caller);
      expect(args[0], name).toBe('limit');
      // A write's hook is handed six, and a read's eight: the index is always the last.
      expect(args.length, name).toBe(name.includes('written') ? 6 : 8);
      expect(args.at(-1), name).toBe(index);
      const error = thrown(library);
      expect(error, name).toBeInstanceOf(NumberLimitError);
      expect((error as NumberLimitError).index, name).toBe(index);
      expect('index' in (error as object), name).toBe(index !== undefined);
      expect((error as NumberLimitError).bound, name).toBe(args.at(-2));
    }
  });

  it('of a read is never called by a quiet read or a check', () => {
    const integer = integerFormat({
      readRefusal: never(['syntax', 'length', 'size', 'bound', 'limit']) as IntegerReadRefusal,
      max: 5n,
    });
    for (const text of ['x', '6', '9'.repeat(200), '99999999999999999999']) {
      expect(integer.tryRead(text)).toBeUndefined();
      expect(integer.tryReadInt64(text)).toBeUndefined();
      expect(integer.isValid(text)).toBe(false);
    }
    const float = floatFormat({
      readRefusal: never(['syntax', 'length', 'bound', 'constraint']) as FloatReadRefusal,
      max: 5,
    });
    expect(float.tryRead('6')).toBeUndefined();
    expect(float.isValidHexFloat('0x1p99')).toBe(false);
  });

  it('of a write is handed the text spelt, or of a length its count alone, never the value', () => {
    const integer = integerFormat({
      writeRefusal: HANDING_INTEGER_WRITE,
      maxLength: 3,
      max: 100n,
    });
    expect(handed(() => integer.write(1234n))).toStrictEqual([
      'length',
      integer,
      'MAX_LENGTH',
      4,
      3,
    ]);
    expect(handed(() => integer.write(101n))).toStrictEqual(['bound', '101', integer, 'MAX', 100n]);
    expect(handed(() => integer.writeString('1x'))).toStrictEqual([
      'syntax',
      '1x',
      integer,
      'CHARACTER',
      1,
    ]);
    const float = floatFormat({ writeRefusal: HANDING_FLOAT_WRITE, width: 'BINARY32', max: 1 });
    expect(handed(() => float.write(0.1))).toStrictEqual(['unwritable', float, 'WIDTH']);
    expect(handed(() => float.write(2))).toStrictEqual(['bound', '2', float, 'MAX', 1]);
    expect(handed(() => float.write(Number.NaN))).toStrictEqual([
      'syntax',
      '.nan',
      float,
      'NAN',
      0,
    ]);
    const decimal = decimalFormat({ writeRefusal: HANDING_DECIMAL_WRITE, refuseExponent: true });
    expect(handed(() => decimal.write(d(1n, -6176)))).toStrictEqual([
      'length',
      decimal,
      'MAX_LENGTH',
      6178,
      128,
    ]);
    // Its length is judged first, as the read's: written with an exponent, the limit.
    expect(handed(() => decimal.write(d(1n, 6145)))).toStrictEqual([
      'length',
      decimal,
      'MAX_LENGTH',
      6146,
      128,
    ]);
    const scientific = decimalFormat({ writeRefusal: HANDING_DECIMAL_WRITE });
    expect(handed(() => scientific.write(d(1n, 6145)))).toStrictEqual([
      'limit',
      '1e+6145',
      scientific,
      'EXPONENT',
      6144n,
      undefined,
    ]);
    const rational = rationalFormat({ writeRefusal: HANDING_RATIONAL_WRITE, maxLength: 3 });
    expect(handed(() => rational.writeParts(10n, 30n))).toStrictEqual([
      'length',
      rational,
      'MAX_LENGTH',
      5,
      3,
    ]);
  });

  it('of a write is called by no check', () => {
    const format = integerFormat({
      writeRefusal: never(['syntax', 'length', 'size', 'bound']) as IntegerWriteRefusal,
      max: 5n,
    });
    expect(format.isWritable(6n)).toBe(false);
    expect(format.isWritableString('6')).toBe(false);
    expect(format.isWritableSafeInteger(6)).toBe(false);
  });

  it('answers the error thrown, which the format throws as it is', () => {
    const mine = new Error('mine');
    const format = rationalFormat({
      readRefusal: { syntax: () => mine, length: () => mine },
    });
    expect(thrown(() => format.read('x'))).toBe(mine);
  });

  it('of the library is frozen', () => {
    for (const refusal of [
      INTEGER_READ_REFUSAL,
      INTEGER_WRITE_REFUSAL,
      DECIMAL_READ_REFUSAL,
      DECIMAL_WRITE_REFUSAL,
      FLOAT_READ_REFUSAL,
      FLOAT_WRITE_REFUSAL,
      RATIONAL_READ_REFUSAL,
      RATIONAL_WRITE_REFUSAL,
      COMPLEX_READ_REFUSAL,
    ]) {
      expect(Object.isFrozen(refusal)).toBe(true);
    }
    expect(
      INTEGER_READ_REFUSAL.syntax('secret', 0, 6, STANDARD_INTEGER_FORMAT, 'CHARACTER', 0),
    ).toStrictEqual(new NumberSyntaxError('CHARACTER', 0));
  });

  it('may narrow its parameters, as a method may', () => {
    // A method's parameters are checked both ways, so a caller may take the reasons it knows.
    const narrow: FloatReadRefusal = {
      syntax: (
        _t,
        _f,
        _to,
        _format,
        reason: 'CHARACTER' | 'END' | 'NAN' | 'INFINITY' | 'DECIMAL' | 'SPECIAL_VALUE',
      ) => new Handed([reason]),
      length: () => new Handed(['length']),
      bound: () => new Handed(['bound']),
      constraint: () => new Handed(['constraint']),
    };
    expect(handed(() => floatFormat({ readRefusal: narrow }).read('x'))).toStrictEqual([
      'CHARACTER',
    ]);
  });
});

describe('the options', () => {
  it('make no format where they cannot hold together, a RangeError apart from a refusal', () => {
    for (const [make, message] of [
      [
        () => integerFormat({ size: { bits: 8, signed: true }, max: 200n }),
        'max 200 is outside the size of 8 bits',
      ],
      [
        () => integerFormat({ size: { bits: 0, signed: true } }),
        'size.bits must be an integer of 1 to 3401',
      ],
      [
        () => floatFormat({ max: d(1n, 400) }),
        'max 1e400 rounds to an infinity of BINARY64, and a bound is finite',
      ],
      [
        () => floatFormat({ width: 'BINARY32', min: d(1n, 39) }),
        'min 1e39 rounds to an infinity of BINARY32, and a bound is finite',
      ],
      [() => floatFormat({ width: 'X' as 'BINARY64' }), 'width must be BINARY64 or BINARY32'],
      [
        () => decimalFormat({ min: d(2n), max: d(1n) }),
        'min 2 and max 1 leave nothing between them: the lower is greater than the upper',
      ],
    ] as const) {
      const error = thrown(make);
      expect(error).toBeInstanceOf(RangeError);
      expect(error).not.toBeInstanceOf(NumberConstraintError);
      expect(error).toMatchObject({ message });
    }
    expect(() => integerFormat({ size: { bits: 8 } } as never)).toThrow(TypeError);
    expect(() => floatFormat({ refuseOverflow: 1 } as never)).toThrow(
      new TypeError('refuseOverflow must be a boolean'),
    );
    expect(() => integerFormat(null as never)).toThrow(new TypeError('options must be an object'));
  });

  it('refuse an option the format does not take, and pass over one given as undefined', () => {
    const size = { bits: 8, signed: true };
    // The README: "`number`, `scan`, `rational` and `complex` take no size"; a width is the float
    // format's alone; and a name no format has is no option of any.
    for (const make of [
      () => rationalFormat({ size } as never),
      () => complexFormat({ size } as never),
      () => numberGrammar({ size } as never),
      () => integerFormat({ width: 'BINARY32' } as never),
      () => decimalFormat({ width: 'BINARY32' } as never),
      () => floatFormat({ allowIntegralDecimals: true } as never),
      () => rationalFormat({ min: d(0n) } as never),
      () => integerFormat({ refuseOverflow: true } as never),
      () => decimalWriter({ size } as never),
      () => floatFormat({ maxLenght: 5 } as never),
    ]) {
      expect(make).toThrow(TypeError);
    }
    expect(() => complexFormat({ size } as never)).toThrow(
      new TypeError('size is no option of this format'),
    );
    // A size is the float's and the decimal's, which read as with none (The size of an integer).
    expect(floatFormat({ size }).read('300')).toBe(300);
    expect(decimalFormat({ size }).isValid('300')).toBe(true);
    expect(rationalFormat({ size: undefined } as never).isValid('1/2')).toBe(true);
    expect(integerFormat({ width: undefined } as never).read('7')).toBe(7n);
  });

  it('name the grammar and the writer in the refusal of an option they do not take', () => {
    expect(() => numberGrammar({ size: { bits: 8, signed: true } } as never)).toThrow(
      new TypeError('size is no option of this grammar'),
    );
    expect(() => decimalWriter({ width: 'BINARY32' } as never)).toThrow(
      new TypeError('width is no option of this writer'),
    );
  });

  it('refuse an option they do not take at its default value too', () => {
    expect(() => floatFormat({ ...integerFormat().options })).toThrow(
      new TypeError('allowIntegralDecimals is no option of this format'),
    );
    expect(() => floatFormat({ allowIntegralDecimals: false } as never)).toThrow(TypeError);
    expect(floatFormat({ ...floatFormat().options }).read('1.5')).toBe(1.5);
  });

  it('look for an own enumerable option alone, and not one inherited or not enumerable', () => {
    // An inherited name no format has is not looked for: the format is made.
    const inherited = Object.create({ bogus: 1 }) as object;
    expect(rationalFormat(inherited as never).isValid('1/2')).toBe(true);
    // Nor is an own one that is not enumerable.
    const hidden = Object.defineProperty({}, 'bogus', { value: 1, enumerable: false });
    expect(complexFormat(hidden as never).isValid('1+2i')).toBe(true);
    // A class instance whose getter of a size is on its prototype: a rational takes no size, and
    // the getter is not looked for, so the format is made and the getter is never called.
    let calls = 0;
    class Options {
      get size() {
        calls += 1;
        return { bits: 8, signed: true };
      }
    }
    expect(rationalFormat(new Options() as never).isValid('1/2')).toBe(true);
    expect(calls).toBe(0);
    // An own enumerable one is refused, whatever its prototype.
    const own = Object.assign(Object.create({ bogus: 1 }) as object, { bogus: 2 });
    expect(() => rationalFormat(own as never)).toThrow(
      new TypeError('bogus is no option of this format'),
    );
  });

  it('read an option they do not take once, and judge it by its one answer', () => {
    // A getter that answers undefined and then a value: read once, the option is not given.
    let calls = 0;
    const options = {
      get bogus() {
        calls += 1;
        return calls === 1 ? undefined : 1;
      },
    };
    expect(integerFormat(options as never).read('7')).toBe(7n);
    expect(calls).toBe(1);
  });

  it('of a float judge the bounds as rounded to its width', () => {
    // Bounds one float apart once rounded, with nothing between them where one is exclusive.
    expect(
      numberOptionViolations({
        exclusiveMin: 1,
        exclusiveMax: 1 + Number.EPSILON,
        width: 'BINARY64',
      }),
    ).toMatchObject([{ rule: 'CONFLICT', option: 'exclusiveMin', other: 'exclusiveMax' }]);
    // Bounds that are two decimals and one float once rounded.
    expect(
      numberOptionViolations({
        min: d(1n),
        exclusiveMax: d(10000000000000001n, -16),
        width: 'BINARY64',
      }),
    ).toMatchObject([{ rule: 'CONFLICT', option: 'exclusiveMax', other: 'min' }]);
    expect(
      numberOptionViolations({ min: d(1n), exclusiveMax: d(10000000000000001n, -16) }),
    ).toStrictEqual([]);
    // A step whose multiples no float between the bounds rounds to.
    expect(
      numberOptionViolations({
        min: d(1n, -1),
        max: d(1n, -1),
        multipleOf: d(1n, -2),
        width: 'BINARY64',
      }),
    ).toStrictEqual([]);
    expect(() => numberOptionViolations({ width: 'BINARY16' } as never)).toThrow(RangeError);
  });

  // Beside the greatest finite float the values that round into the bounds end at the point
  // halfway to the next power of two, which rounds to the infinity: 2^1024 - 2^970 of a binary64
  // and 2^128 - 2^103 of a binary32, of either sign.
  describe('of a float judge a step beside the greatest float', () => {
    const binary32 = d(34028234663852886n, 22);
    const binary64 = d(17976931348623157n, 292);
    const negative = (value: Decimal): Decimal => ({ ...value, unscaled: -value.unscaled });

    it.each([
      ['BINARY32', negative(binary32), negative(binary32), d(8n, 39)],
      ['BINARY32', binary32, binary32, d(9n, 38)],
      ['BINARY32', d(34028230607370965n, 22), binary32, d(28n, 130)],
      ['BINARY64', binary64, binary64, d(1n, 308)],
      ['BINARY64', negative(binary64), negative(binary64), d(1n, 308)],
      ['BINARY64', negative(binary64), d(-17976931348623155n, 292), d(1n, 308)],
    ] as const)('and make no format of %s from %o to %o by %o', (width, min, max, multipleOf) => {
      const options = { width, min, max, multipleOf };
      expect(numberOptionViolations(options)).toMatchObject([
        { rule: 'CONFLICT', option: 'multipleOf', other: 'min' },
      ]);
      expect(() => floatFormat(options)).toThrow(RangeError);
    });

    // Each with a text that is a multiple of the step and whose float is within the bounds.
    it.each([
      ['BINARY32', negative(binary32), negative(binary32), binary32, '-3.4028234663852886e38'],
      ['BINARY32', binary32, binary32, d(17014117331926443n, 22), '3.4028234663852886e38'],
      ['BINARY32', d(34028230607370965n, 22), binary32, d(1n, 10), '3.4028234e38'],
      ['BINARY64', binary64, binary64, binary64, '1.7976931348623157e308'],
      ['BINARY64', negative(binary64), negative(binary64), binary64, '-1.7976931348623157e308'],
      [
        'BINARY64',
        negative(binary64),
        d(-17976931348623153n, 292),
        binary64,
        '-1.7976931348623157e308',
      ],
      ['BINARY64', negative(binary64), binary64, d(1n, 308), '1e308'],
    ] as const)(
      'and make a format of %s from %o to %o by %o, which reads %s',
      (width, min, max, multipleOf, text) => {
        const options = { width, min, max, multipleOf };
        expect(numberOptionViolations(options)).toStrictEqual([]);
        expect(floatFormat(options).read(text)).toBe(floatFormat({ width }).read(text));
      },
    );

    // The bounds hold the greatest float of a sign alone, inclusive or exclusive from the float
    // beside it. A step one under the point has its multiple there, and one at it or over it none.
    it.each(
      (['BINARY64', 'BINARY32'] as const).flatMap((width) =>
        [false, true].flatMap((below) =>
          [false, true].flatMap((exclusive) =>
            [-1n, 0n, 1n].map((past) => [width, below, exclusive, past] as const),
          ),
        ),
      ),
    )(
      'of %s, negative %s, exclusive %s, by a step %s from the point',
      (width, below, exclusive, past) => {
        const [float, ulp, point] =
          width === 'BINARY64'
            ? [Number.MAX_VALUE, 2 ** 971, (2n ** 54n - 1n) * 2n ** 970n]
            : [Math.fround(3.4028234663852886e38), 2 ** 104, (2n ** 25n - 1n) * 2n ** 103n];
        const beside = float - ulp;
        const options = below
          ? { width, min: -float, ...(exclusive ? { exclusiveMax: -beside } : { max: -float }) }
          : { width, max: float, ...(exclusive ? { exclusiveMin: beside } : { min: float }) };
        const found = numberOptionViolations({ ...options, multipleOf: d(point + past) });
        if (past < 0n) {
          expect(found).toStrictEqual([]);
        } else {
          expect(found).toMatchObject([{ rule: 'CONFLICT', option: 'multipleOf' }]);
        }
      },
    );
  });

  it('of a size bound its values, and are refused where a bound is outside it', () => {
    expect(numberOptionViolations({ size: { bits: 8, signed: false }, min: -1n })).toMatchObject([
      { rule: 'CONFLICT', option: 'min', other: 'size' },
    ]);
    expect(numberOptionViolations({ size: { bits: 8, signed: false }, max: 255n })).toStrictEqual(
      [],
    );
  });
});

describe('the second fix round', () => {
  /** Options of which `name` answers `first` and then `second`, read so as many times as asked. */
  function twice(
    name: string,
    first: unknown,
    second: unknown,
  ): { readonly reads: number } & object {
    let reads = 0;
    const options = {};
    Object.defineProperty(options, name, {
      enumerable: true,
      get: () => {
        reads++;
        return reads === 1 ? first : second;
      },
    });
    Object.defineProperty(options, 'reads', { get: () => reads });
    return options as { readonly reads: number };
  }

  it('a factory reads each option once, and builds the format of the first value it read', () => {
    for (const [make, name, first, second, probe] of [
      [integerFormat, 'maxLength', 3, 2000, (f: IntegerFormat) => f.isValid('1234')],
      [integerFormat, 'max', 5n, 0n, (f: IntegerFormat) => f.isValid('5')],
      [
        integerFormat,
        'size',
        { bits: 8, signed: true },
        { bits: 0, signed: true },
        (f: IntegerFormat) => f.isValid('127'),
      ],
      [integerFormat, 'allowRadixPrefixes', true, 1, (f: IntegerFormat) => f.isValid('0x1')],
      [integerFormat, 'multipleOf', 2n, 0n, (f: IntegerFormat) => f.isValid('4')],
    ] as const) {
      const options = twice(name, first, second);
      const format = make(options as never);
      expect(options.reads, name).toBe(1);
      expect(probe(format), name).toBe(name === 'maxLength' ? false : true);
    }
    const width = twice('width', 'BINARY32', 'BINARY64');
    expect(floatFormat(width as never).options.width).toBe('BINARY32');
    expect(width.reads).toBe(1);
    const bound = twice('max', d(1n, 38), d(1n, 400));
    expect(floatFormat(bound as never).read('1e38')).toBe(1e38);
    expect(bound.reads).toBe(1);
  });

  it('a factory reads a refusal and each of its methods once', () => {
    let reads = 0;
    const refusal = {
      get syntax() {
        reads++;
        return () => new Handed([reads]);
      },
      length: () => new Handed(['length']),
    };
    const format = rationalFormat({ readRefusal: refusal });
    expect(reads).toBe(1);
    expect(handed(() => format.read('x'))).toStrictEqual([1]);
    expect(handed(() => format.read('y'))).toStrictEqual([1]);
    expect(reads).toBe(1);
  });

  it('a refusal method reassigned after the format is made changes nothing', () => {
    const refusal: { syntax: () => Error; length: () => Error } = {
      syntax: () => new Handed(['first']),
      length: () => new Handed(['length']),
    };
    const format = rationalFormat({ readRefusal: refusal });
    refusal.syntax = () => new Handed(['second']);
    expect(handed(() => format.read('x'))).toStrictEqual(['first']);
  });

  it("a refusal's method is called with the caller's object as this", () => {
    const refusal = {
      name: 'mine',
      syntax(this: { name: string }) {
        return new Handed([this.name]);
      },
      length() {
        return new Handed(['length']);
      },
    };
    expect(handed(() => rationalFormat({ readRefusal: refusal }).read('x'))).toStrictEqual([
      'mine',
    ]);
    expect(() =>
      rationalFormat({ readRefusal: { syntax: 1, length: () => mineError() } } as never),
    ).toThrow(TypeError);
  });

  it('a check and a write read the value once, by its fields, into a snapshot', () => {
    let reads = 0;
    const value = {
      get unscaled() {
        reads++;
        return reads === 1 ? 5n : 7n;
      },
      exponent: 0,
    };
    const format = decimalFormat({ multipleOf: d(5n) });
    expect(format.write(value)).toBe('5');
    expect(reads).toBe(1);
    expect(format.isWritable(value)).toBe(false);
    const proxied = new Proxy(d(5n), {});
    expect(format.write(proxied)).toBe('5');
    const { proxy, revoke } = Proxy.revocable(d(5n), {});
    revoke();
    // A throw of the caller's own passes through a check.
    expect(() => format.isWritable(proxy)).toThrow(TypeError);
    const parts = {
      real: d(1n),
      get imaginary() {
        reads++;
        return reads % 2 === 0 ? d(2n) : ('x' as unknown as Decimal);
      },
    };
    reads = 1;
    expect(complexFormat().write(parts)).toBe('1+2i');
  });
});

function mineError(): Error {
  return new Error('mine');
}
