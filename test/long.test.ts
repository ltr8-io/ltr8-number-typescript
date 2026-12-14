import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  complexFormToComplex,
  hexFloatFormToNumber,
  NumberConstraintError,
  numberFormToBigInt,
  numberFormToDecimal,
  numberFormToNumber,
  numberGrammar,
  numberParser,
  NumberSyntaxError,
  rationalFormToRational,
  type Decimal,
  type NumberParserOptions,
} from '../src/index.js';
import { JSON_ANY_LENGTH } from './grammars.js';

/**
 * A numeral longer than the host holds as a `bigint`. Where that length is differs by engine,
 * 323 million digits in V8 and some 315,000 in JavaScriptCore, and so does the error: V8 throws a
 * `SyntaxError` and JavaScriptCore a `RangeError`. So the host is stood in for by one that holds
 * no numeral of more than {@link HELD} characters, and counts those it was asked for: a read
 * that asks for one and answers by its refusal answers otherwise on another host.
 */

/** The characters of the longest integer a bounded read makes: `0b` and 1024 bits. */
const HELD = 1026;
const LONG = 5000;

const GRAMMAR = numberGrammar({
  allowRadixPrefixes: true,
  allowSeparators: true,
  allowSpecialValues: true,
  maxLength: Infinity,
});

const HOSTS = [
  ['V8', () => new SyntaxError('Cannot convert to a BigInt')],
  ['JavaScriptCore', () => new RangeError('Out of memory: BigInt is too big')],
] as const;

let asked = 0;

function holdNoLong(error: () => Error = () => new Error('a long integer was asked for')): void {
  const host = BigInt;
  vi.stubGlobal('BigInt', (value: string | number | bigint) => {
    if (typeof value === 'string' && value.length > HELD) {
      asked++;
      throw error();
    }
    return host(value);
  });
}

beforeEach(() => {
  asked = 0;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function parser(options: Omit<NumberParserOptions, 'grammar'> = {}) {
  return numberParser({ grammar: GRAMMAR, ...options });
}

const dec = (unscaled: bigint, exponent = 0): Decimal => ({ unscaled, exponent });

const RANGE = { reason: 'RANGE', index: 0 };

const LONG_INTEGERS: readonly (readonly [string, string])[] = [
  ['nines', '9'.repeat(LONG)],
  ['negative nines', `-${'9'.repeat(LONG)}`],
  ['a power of ten', `1${'0'.repeat(LONG)}`],
  ['separated nines', `9${'_999'.repeat(LONG / 4)}`],
  ['hexadecimal', `0x${'f'.repeat(LONG)}`],
  ['negative hexadecimal', `-0x1${'0'.repeat(LONG)}`],
  ['octal', `0o${'7'.repeat(LONG)}`],
  ['binary', `0b${'1'.repeat(LONG)}`],
];

describe('a long integer read to a bounded target', () => {
  it.each(LONG_INTEGERS)('is refused by its count of digits: %s', (_, text) => {
    holdNoLong();
    const p = parser({ allowIntegralDecimals: true, min: dec(0n) });
    expect(p.safeIntegerRefusal(text)).toStrictEqual(RANGE);
    expect(p.int64Refusal(text)).toStrictEqual(RANGE);
    expect(p.numberRefusal(text)).toStrictEqual(RANGE);
    expect(p.tryParseSafeInteger(text)).toBeUndefined();
    expect(p.tryParseInt64(text)).toBeUndefined();
    expect(p.tryParseNumber(text)).toBeUndefined();
    expect(() => p.parseInt64(text)).toThrow(NumberSyntaxError);
    const infinite = text.startsWith('-') ? -Infinity : Infinity;
    expect(GRAMMAR.parseBinary32(text)).toBe(infinite);
    expect(numberFormToNumber(GRAMMAR.parse(text))).toBe(infinite);
    expect(asked).toBe(0);
  });

  it('is refused so as a decimal whose value is an integer', () => {
    holdNoLong();
    const p = parser({ allowIntegralDecimals: true });
    for (const text of [`${'9'.repeat(LONG)}.0`, `0.${'9'.repeat(LONG)}e${String(LONG)}`]) {
      expect(p.safeIntegerRefusal(text)).toStrictEqual(RANGE);
      expect(p.int64Refusal(text)).toStrictEqual(RANGE);
    }
    expect(p.parseInt64(`1${'0'.repeat(LONG)}e-${String(LONG)}`)).toBe(1n);
    expect(p.int64Refusal(`0.${'9'.repeat(LONG)}`)).toMatchObject({ reason: 'DECIMAL' });
    expect(asked).toBe(0);
  });

  it('is its value where its length is zeros that open it', () => {
    holdNoLong();
    const p = parser();
    for (const [prefix, digits, value] of [
      ['0x', 'ff', 255],
      ['0o', '17', 15],
      ['0b', '101', 5],
    ] as const) {
      const text = prefix + '0'.repeat(LONG) + digits;
      expect(p.parseSafeInteger(text)).toBe(value);
      expect(p.parseInt64(text)).toBe(BigInt(value));
      expect(p.parseNumber(text)).toBe(value);
      expect(p.parseBigInt(text)).toBe(BigInt(value));
    }
    expect(asked).toBe(0);
  });

  it('is judged on its value at the edge of each target, in every radix', () => {
    const p = parser();
    const spelled = (value: bigint): string[] => [
      value.toString(),
      `0x${value.toString(16)}`,
      `0o${value.toString(8)}`,
      `0b${value.toString(2)}`,
    ];
    const safe = 2n ** 53n;
    const int64 = 2n ** 63n;
    // The least integer that rounds to an infinity is halfway past the largest binary64.
    const infinite = 2n ** 1024n - 2n ** 970n;
    for (const text of spelled(safe - 1n)) expect(p.tryParseSafeInteger(text)).toBe(2 ** 53 - 1);
    for (const text of spelled(safe)) expect(p.safeIntegerRefusal(text)).toStrictEqual(RANGE);
    for (const text of spelled(int64 - 1n)) expect(p.tryParseInt64(text)).toBe(int64 - 1n);
    for (const text of spelled(int64)) {
      expect(p.int64Refusal(text)).toStrictEqual(RANGE);
      expect(p.tryParseInt64(`-${text}`)).toBe(-int64);
    }
    for (const text of spelled(int64 + 1n)) {
      expect(p.int64Refusal(`-${text}`)).toStrictEqual(RANGE);
    }
    for (const text of spelled(infinite - 1n)) {
      expect(p.tryParseNumber(text)).toBe(Number.MAX_VALUE);
    }
    for (const text of spelled(infinite)) expect(p.numberRefusal(text)).toStrictEqual(RANGE);
  });
});

describe('a long decimal read to a number', () => {
  it('is judged exactly by a bound and a step, with no integer of its length made', () => {
    holdNoLong();
    const third = `0.${'3'.repeat(LONG)}`;
    const half = `0.5${'0'.repeat(LONG)}`;
    expect(parser({ max: dec(5n, -1) }).parseNumber(third)).toBe(1 / 3);
    expect(parser({ max: dec(333n, -3) }).numberRefusal(third)).toStrictEqual({
      constraint: 'MAX',
    });
    expect(parser({ multipleOf: dec(1n, -2) }).numberRefusal(third)).toStrictEqual({
      constraint: 'MULTIPLE_OF',
    });
    // A step as fine as the last digit, which every digit then decides.
    expect(parser({ multipleOf: dec(3n, -LONG) }).parseNumber(third)).toBe(1 / 3);
    expect(parser({ multipleOf: dec(9n, -LONG) }).numberRefusal(third)).toStrictEqual({
      constraint: 'MULTIPLE_OF',
    });
    expect(() => parser({ min: dec(4n, -1) }).parseNumber(third)).toThrow(NumberConstraintError);
    expect(parser({ max: dec(5n, -1), multipleOf: dec(25n, -2) }).parseNumber(half)).toBe(0.5);
    expect(parser({ max: dec(5n, -1) }).numberRefusal(`${half}1`)).toStrictEqual({
      constraint: 'MAX',
    });
    expect(parser({ exclusiveMin: dec(5n, -1) }).parseNumber(`${half}1`)).toBe(0.5);
    expect(asked).toBe(0);
  });

  it('is divided by a step as the whole integer is', () => {
    // Lengths about the digits a remainder is taken by at a time.
    for (const length of [1, 999, 1000, 1001, 1999, 2000, 2001, 3500]) {
      const digits = `7${'1234567890'.repeat(350)}`.slice(0, length - 1) + '7';
      for (const step of [3n, 7n, 11n, 97n, 10n ** 20n + 39n, BigInt('9'.repeat(1200))]) {
        const value = BigInt(digits);
        const p = parser({ multipleOf: dec(step) });
        const held = value - (value % step);
        for (const integer of [value, held, held + 1n]) {
          expect(p.bigIntRefusal(integer.toString()) === undefined).toBe(integer % step === 0n);
          expect(p.violation(integer) === undefined).toBe(integer % step === 0n);
        }
      }
    }
  });

  it('has an exponent of any length', () => {
    holdNoLong();
    const p = parser({ allowIntegralDecimals: true, max: dec(1n, Number.MAX_SAFE_INTEGER) });
    const up = `1e${'9'.repeat(LONG)}`;
    const down = `1e-${'9'.repeat(LONG)}`;
    expect(p.numberRefusal(up)).toStrictEqual(RANGE);
    expect(p.parseNumber(down)).toBe(0);
    expect(p.decimalRefusal(up)).toStrictEqual(RANGE);
    expect(p.decimalRefusal(down)).toStrictEqual(RANGE);
    expect(p.int64Refusal(up)).toStrictEqual(RANGE);
    expect(p.int64Refusal(down)).toMatchObject({ reason: 'DECIMAL' });
    // Past every bound an option can state, whose exponent is a safe integer.
    expect(p.bigIntRefusal(up)).toStrictEqual({ constraint: 'MAX' });
    expect(asked).toBe(0);
  });
});

describe('a long hex float', () => {
  it('is the nearest number, with no integer of its length made', () => {
    holdNoLong();
    const read = (text: string): number => hexFloatFormToNumber(GRAMMAR.parseHexFloat(text));
    expect(read(`0x${'f'.repeat(LONG)}p0`)).toBe(Infinity);
    expect(read(`-0x${'f'.repeat(LONG)}p0`)).toBe(-Infinity);
    expect(read(`0x${'f'.repeat(LONG)}p-${String(4 * LONG)}`)).toBe(1);
    expect(read(`0x0.${'0'.repeat(LONG)}1p${String(4 * LONG + 4)}`)).toBe(1);
    expect(read(`0x${'0'.repeat(LONG)}1p0`)).toBe(1);
    expect(read(`0x1p${'9'.repeat(LONG)}`)).toBe(Infinity);
    expect(read(`0x1p-${'9'.repeat(LONG)}`)).toBe(0);
    expect(read(`0x0p${'9'.repeat(LONG)}`)).toBe(0);
    expect(GRAMMAR.parseBinary32(`0x${'f'.repeat(LONG)}p0`)).toBe(Infinity);
    expect(asked).toBe(0);
  });

  it('rounds on its last digit, however far past the ones a number holds', () => {
    // 2^-53 past 1 is halfway to the number after it, 1 + 2^-52.
    const half = `0x1.${'0'.repeat(13)}8${'0'.repeat(LONG)}`;
    const read = (text: string): number => hexFloatFormToNumber(GRAMMAR.parseHexFloat(text));
    expect(read(`${half}p0`)).toBe(1);
    expect(read(`${half}1p0`)).toBe(1 + 2 ** -52);
    expect(read(`0x1.${'0'.repeat(13)}7${'f'.repeat(LONG)}p0`)).toBe(1);
    // The same of the smallest number, whose half is zero or it.
    expect(read(`0x0.8${'0'.repeat(LONG)}p-1074`)).toBe(0);
    expect(read(`0x0.8${'0'.repeat(LONG)}1p-1074`)).toBe(2 ** -1074);
  });
});

describe('an integer longer than the host holds', () => {
  it.each(HOSTS)('is refused by a read as RANGE, whatever the error of %s', (_, error) => {
    holdNoLong(error);
    const p = parser({ allowIntegralDecimals: true });
    for (const [, text] of LONG_INTEGERS) {
      expect(p.bigIntRefusal(text)).toStrictEqual(RANGE);
      expect(p.decimalRefusal(text)).toStrictEqual(RANGE);
      expect(p.tryParseBigInt(text)).toBeUndefined();
      expect(p.tryParseDecimal(text)).toBeUndefined();
      expect(() => p.parseBigInt(text)).toThrow(NumberSyntaxError);
      expect(() => p.parseDecimal(text)).toThrow(NumberSyntaxError);
    }
    expect(p.decimalRefusal(`0.${'3'.repeat(LONG)}`)).toStrictEqual(RANGE);
    expect(p.bigIntRefusal(`${'9'.repeat(LONG)}.0`)).toStrictEqual(RANGE);
  });

  it.each(HOSTS)('is judged first by the bound it breaks, as an integer, on %s', (_, error) => {
    holdNoLong(error);
    const above = parser({ max: dec(10n) });
    const below = parser({ min: dec(-10n) });
    for (const [, text] of LONG_INTEGERS) {
      const negative = text.startsWith('-');
      expect(above.bigIntRefusal(text)).toStrictEqual(negative ? RANGE : { constraint: 'MAX' });
      expect(below.bigIntRefusal(text)).toStrictEqual(negative ? { constraint: 'MIN' } : RANGE);
      // A decimal's digits are no value the host holds, whatever the bounds.
      expect(above.decimalRefusal(text)).toStrictEqual(RANGE);
      expect(below.decimalRefusal(text)).toStrictEqual(RANGE);
    }
    expect(above.decimalRefusal(`99.${'9'.repeat(LONG)}`)).toStrictEqual(RANGE);
  });

  it('is RANGE under a step the host has no room to divide it by', () => {
    holdNoLong(() => new RangeError('Out of memory: BigInt is too big'));
    const p = parser({ multipleOf: dec(3n) });
    const text = `0x${'f'.repeat(LONG)}`;
    expect(p.bigIntRefusal(text)).toStrictEqual(RANGE);
    expect(p.decimalRefusal(text)).toStrictEqual(RANGE);
    expect(p.tryParseBigInt(text)).toBeUndefined();
  });

  it.each(HOSTS)('is a RangeError of the library to a function of a form, on %s', (_, error) => {
    const long = '9'.repeat(LONG);
    holdNoLong(error);
    const refused = new RangeError('the integer is longer than this host holds');
    const integer = JSON_ANY_LENGTH.parse(long);
    const based = GRAMMAR.parse(`0x${'f'.repeat(LONG)}`);
    const float = JSON_ANY_LENGTH.parse(`0.${long}`);
    if (integer.kind !== 'INTEGER' || based.kind !== 'BASED_INTEGER' || float.kind !== 'FLOAT') {
      throw new Error('the forms are not those the test asks of');
    }
    expect(() => numberFormToBigInt(integer)).toThrow(refused);
    expect(() => numberFormToBigInt(based)).toThrow(refused);
    expect(() => numberFormToDecimal(float)).toThrow(refused);
    for (const text of [`${long}/7`, `7/${long}`]) {
      expect(() => rationalFormToRational(JSON_ANY_LENGTH.parseRational(text))).toThrow(refused);
    }
    for (const text of [`${long}+1i`, `1+0.${long}i`]) {
      expect(() => complexFormToComplex(JSON_ANY_LENGTH.parseComplex(text))).toThrow(refused);
    }
  });
});
