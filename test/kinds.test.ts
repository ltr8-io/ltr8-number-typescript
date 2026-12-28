import { describe, expect, it } from 'vitest';
import {
  complexFormat,
  decimalFormat,
  floatFormat,
  integerFormat,
  isNumberParserError,
  JSON_NUMBER_GRAMMAR,
  numberGrammar,
  NumberConstraintError,
  NumberLimitError,
  NumberSyntaxError,
  NumberTextError,
  rationalFormat,
  type Decimal,
  type NumberConstraint,
  type NumberParserError,
} from '../src/index.js';
import { type Refused, refusalOf } from './support.js';

/**
 * The three kinds of refusal: a text that is no number, an option that refuses a text or its value,
 * and a value past a limit of the read that no option moves. Each is answered alike by every entry
 * point of a read: the read, the quiet read and the check.
 */

const d = (unscaled: bigint, exponent = 0): Decimal => ({ unscaled, exponent });

const MIN_INT64 = -(2n ** 63n);
const MAX_INT64 = 2n ** 63n - 1n;
const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);

function thrown(read: () => unknown): unknown {
  try {
    read();
  } catch (error) {
    return error;
  }
  return undefined;
}

/** The three entry points of one read of a format. */
interface Entry {
  readonly read: (text: string) => unknown;
  readonly tryRead: (text: string) => unknown;
  readonly isValid: (text: string) => boolean;
}

type Read =
  | 'safeInteger'
  | 'int64'
  | 'number'
  | 'binary32'
  | 'hexFloat'
  | 'hexFloat32'
  | 'bigInt'
  | 'decimal';

function reads(options: object = {}): Readonly<Record<Read, Entry>> {
  // `allowIntegralDecimals` is the integer format's alone, `refuseOverflow` the float format's,
  // and a format refuses an option it does not take.
  const given = options as Record<string, boolean>;
  const { allowIntegralDecimals, refuseOverflow, ...others } = given;
  const integral = allowIntegralDecimals === undefined ? {} : { allowIntegralDecimals };
  const overflow = refuseOverflow === undefined ? {} : { refuseOverflow };
  const integers = integerFormat({ ...others, ...integral });
  const doubles = floatFormat({ ...others, ...overflow });
  const singles = floatFormat({ ...others, ...overflow, width: 'BINARY32' });
  const decimals = decimalFormat(others);
  return {
    safeInteger: {
      read: integers.readSafeInteger,
      tryRead: integers.tryReadSafeInteger,
      isValid: (text) => integers.tryReadSafeInteger(text) !== undefined,
    },
    int64: {
      read: integers.readInt64,
      tryRead: integers.tryReadInt64,
      isValid: (text) => integers.tryReadInt64(text) !== undefined,
    },
    bigInt: integers,
    number: doubles,
    binary32: singles,
    hexFloat: {
      read: doubles.readHexFloat,
      tryRead: doubles.tryReadHexFloat,
      isValid: doubles.isValidHexFloat,
    },
    hexFloat32: {
      read: singles.readHexFloat,
      tryRead: singles.tryReadHexFloat,
      isValid: singles.isValidHexFloat,
    },
    decimal: decimals,
  };
}

/**
 * Holds every entry point of one read to refusing `text` as `expected`: the error thrown of the
 * class given and of exactly those fields, nothing from the quiet read, and the same as frozen data.
 */
function expectRefused(
  read: Entry,
  text: string,
  kind: typeof NumberSyntaxError | typeof NumberConstraintError | typeof NumberLimitError,
  expected: Refused,
): void {
  const error = thrown(() => read.read(text));
  expect(error, text).toBeInstanceOf(kind);
  expect(isNumberParserError(error), text).toBe(true);
  expect(error, text).toMatchObject(expected);
  expect(Object.keys(error as object).sort(), text).toEqual(
    ['name', ...Object.keys(expected)].sort(),
  );
  expect(read.tryRead(text), text).toBeUndefined();
  expect(read.isValid(text), text).toBe(false);
}

describe('NumberLimitError', () => {
  it('is a RangeError with its own name, its limit, its bound and its index', () => {
    const error = new NumberLimitError('RANGE', MAX_INT64, 0);
    expect(error).toBeInstanceOf(RangeError);
    expect(error).not.toBeInstanceOf(NumberConstraintError);
    expect(error.name).toBe('NumberLimitError');
    expect(error.limit).toBe('RANGE');
    expect(error.bound).toBe(MAX_INT64);
    expect(error.index).toBe(0);
    expect(Object.keys(error).sort()).toEqual(['bound', 'index', 'limit', 'name']);
  });

  it('has no index where the limit names no place', () => {
    const error = new NumberLimitError('EXPONENT', -6176n);
    expect(error).not.toHaveProperty('index');
    expect('index' in error).toBe(false);
    expect(Object.keys(error).sort()).toEqual(['bound', 'limit', 'name']);
  });

  it('states the limit and its bound, and nothing of the text', () => {
    expect(new NumberLimitError('RANGE', MAX_INT64, 0).message).toBe(
      'the integer is greater than 9223372036854775807, the greatest the read holds',
    );
    expect(new NumberLimitError('RANGE', MIN_INT64, 0).message).toBe(
      'the integer is less than -9223372036854775808, the least the read holds',
    );
    expect(new NumberLimitError('EXPONENT', 6144n).message).toBe(
      "the power of ten of the value's leading digit is greater than 6144, the greatest decimal128 holds",
    );
    expect(new NumberLimitError('EXPONENT', -6176n).message).toBe(
      "the power of ten of the value's leading digit is less than -6176, the least decimal128 holds",
    );
  });
});

describe('the limit RANGE', () => {
  const options = { allowRadixPrefixes: true, allowIntegralDecimals: true };
  const { int64, safeInteger, bigInt } = reads(options);

  it('refuses an int64 past either end, at that end, by every entry point', () => {
    for (const [text, bound] of [
      ['9223372036854775808', MAX_INT64],
      ['-9223372036854775809', MIN_INT64],
      ['0x8000000000000000', MAX_INT64],
      ['-0x8000000000000001', MIN_INT64],
      ['1e19', MAX_INT64],
      ['-1e19', MIN_INT64],
      ['1e99999999999', MAX_INT64],
      ['-1e99999999999', MIN_INT64],
    ] as const) {
      expectRefused(int64, text, NumberLimitError, { limit: 'RANGE', bound, index: 0 });
    }
    expect(int64.read('9223372036854775807')).toBe(MAX_INT64);
    expect(int64.read('-9223372036854775808')).toBe(MIN_INT64);
  });

  it('refuses a safe integer past either end, at that end', () => {
    for (const [text, bound] of [
      ['9007199254740992', MAX_SAFE],
      ['-9007199254740992', -MAX_SAFE],
      ['1e16', MAX_SAFE],
      ['-1e99999999999', -MAX_SAFE],
    ] as const) {
      expectRefused(safeInteger, text, NumberLimitError, {
        limit: 'RANGE',
        bound,
        index: 0,
      });
    }
  });

  it('is no option, so a value past it is written', () => {
    expect(integerFormat().write(2n ** 64n)).toBe('18446744073709551616');
    expect(integerFormat().write(-(2n ** 64n))).toBe('-18446744073709551616');
  });

  it('is judged after the size and before the bounds', () => {
    const bounded = integerFormat({ max: d(0n) });
    expect(refusalOf(bounded.readInt64, '9223372036854775808')).toStrictEqual({
      limit: 'RANGE',
      bound: MAX_INT64,
      index: 0,
    });
    expect(refusalOf(bounded.readInt64, '1')).toStrictEqual({ constraint: 'MAX' });
    const sized = integerFormat({ size: { bits: 64, signed: false } });
    expect(refusalOf(sized.readInt64, '9223372036854775808')).toStrictEqual({
      limit: 'RANGE',
      bound: MAX_INT64,
      index: 0,
    });
    expect(refusalOf(sized.readInt64, '-1')).toStrictEqual({
      constraint: 'SIZE',
      bound: 64,
      signed: false,
    });
  });

  it('is no limit of an integer of any size, nor of a grammar', () => {
    const text = '9'.repeat(100);
    expect(bigInt.read(text)).toBe(10n ** 100n - 1n);
    expect(refusalOf(JSON_NUMBER_GRAMMAR.parse, text)).toBeUndefined();
  });
});

describe('the limit EXPONENT', () => {
  const { decimal } = reads();

  it('refuses a decimal past either end, at that end and with no index, by every entry point', () => {
    for (const [text, bound] of [
      ['1e6145', 6144n],
      ['-10e6144', 6144n],
      ['1e-6177', -6176n],
      ['-1e-99999999999999999999', -6176n],
    ] as const) {
      expectRefused(decimal, text, NumberLimitError, { limit: 'EXPONENT', bound });
    }
  });

  it('refuses a value past it that a write is asked to write, as its read would', () => {
    expect(() => decimalFormat().write(d(1n, 7000))).toThrow(
      new NumberLimitError('EXPONENT', 6144n),
    );
    expect(() => decimalFormat().write(d(1n, -7000))).toThrow(
      new NumberLimitError('EXPONENT', -6176n),
    );
  });

  it('is no limit of a float', () => {
    expect(floatFormat({ allowSpecialValues: true }).read('1e6145')).toBe(Infinity);
    expect(floatFormat().read('1e-6177')).toBe(0);
  });
});

describe('the constraint REFUSE_OVERFLOW', () => {
  const all = reads({ refuseOverflow: true, allowSpecialValues: true });
  const refused = { constraint: 'REFUSE_OVERFLOW' } as const;

  it('refuses a finite text that rounds to an infinity, with no bound, by every entry point', () => {
    for (const name of ['number', 'binary32'] as const) {
      expectRefused(all[name], '1e999', NumberConstraintError, refused);
      expectRefused(all[name], '-1e999', NumberConstraintError, refused);
    }
    for (const name of ['hexFloat', 'hexFloat32'] as const) {
      expectRefused(all[name], '0x1p1024', NumberConstraintError, refused);
    }
    expect(refusalOf(all.binary32.read, '1e39')).toStrictEqual(refused);
  });

  it('is so the refusal of a read that reads no infinity, whatever the option', () => {
    const plain = reads();
    for (const name of ['number', 'binary32'] as const) {
      expectRefused(plain[name], '1e999', NumberConstraintError, refused);
    }
  });

  it('is no refusal of an infinity written, which no write rounds', () => {
    const format = floatFormat({ refuseOverflow: true, allowSpecialValues: true });
    expect(format.write(Infinity)).toBe('.inf');
    expect(all.number.read('.inf')).toBe(Infinity);
  });

  it('is off unless given, and changes no read of an integer or a decimal', () => {
    expect(floatFormat({ allowSpecialValues: true }).read('1e999')).toBe(Infinity);
    expect(all.decimal.read('1e999')).toStrictEqual({ unscaled: 1n, exponent: 999 });
  });
});

describe('the figures of a constraint', () => {
  it("are a length's bound and count, of the grammar's reads and of every format read", () => {
    const options = { minLength: 3, maxLength: 5 };
    const grammar = numberGrammar(options);
    const forms: readonly Entry[] = [
      { read: grammar.parse, tryRead: grammar.tryParse, isValid: grammar.isValid },
      {
        read: grammar.parseRational,
        tryRead: grammar.tryParseRational,
        isValid: grammar.isRational,
      },
      {
        read: grammar.parseComplex,
        tryRead: grammar.tryParseComplex,
        isValid: grammar.isComplex,
      },
      rationalFormat(options),
      complexFormat(options),
      ...Object.values(reads(options)),
    ];
    for (const read of forms) {
      expectRefused(read, '12', NumberConstraintError, {
        constraint: 'MIN_LENGTH',
        bound: 3,
        count: 2,
      });
      expectRefused(read, '123456', NumberConstraintError, {
        constraint: 'MAX_LENGTH',
        bound: 5,
        count: 6,
      });
    }
    expect(grammar.isValid('12')).toBe(false);
    expect(grammar.isRational('1/2345')).toBe(false);
    expect(grammar.isComplex('1i')).toBe(false);
  });

  it("are the maxLength alone where an integer's digits written out broke it", () => {
    const { bigInt } = reads({ maxLength: 5, allowIntegralDecimals: true });
    expectRefused(bigInt, '1e5', NumberConstraintError, {
      constraint: 'MAX_LENGTH',
      bound: 5,
    });
    expect(thrown(() => bigInt.read('1e5'))).toMatchObject({
      message: 'the text is a number of more digits than maxLength, 5',
    });
  });

  it("are a size's bits and its sign", () => {
    const { bigInt } = reads({ size: { bits: 8, signed: true } });
    expectRefused(bigInt, '128', NumberConstraintError, {
      constraint: 'SIZE',
      bound: 8,
      signed: true,
    });
    const error = thrown(() => bigInt.read('-129')) as NumberConstraintError;
    expect(error.signed).toBe(true);
    expect(error.message).toBe('the value is outside the signed size of 8 bits');
  });

  it('are absent for every constraint on a value', () => {
    const { int64 } = reads({ min: d(0n), max: d(100n), multipleOf: d(3n) });
    expectRefused(int64, '-3', NumberConstraintError, { constraint: 'MIN' });
    expectRefused(int64, '102', NumberConstraintError, { constraint: 'MAX' });
    expectRefused(int64, '4', NumberConstraintError, { constraint: 'MULTIPLE_OF' });
    const exclusive = reads({ exclusiveMin: d(0n), exclusiveMax: d(100n) });
    expectRefused(exclusive.decimal, '0', NumberConstraintError, {
      constraint: 'EXCLUSIVE_MIN',
    });
    expectRefused(exclusive.decimal, '100', NumberConstraintError, {
      constraint: 'EXCLUSIVE_MAX',
    });
  });

  it('are kept by the constructor of a length and a size alone', () => {
    const constraints: readonly NumberConstraint[] = [
      'MIN_LENGTH',
      'MAX_LENGTH',
      'SIZE',
      'REFUSE_OVERFLOW',
      'MIN',
      'EXCLUSIVE_MIN',
      'MAX',
      'EXCLUSIVE_MAX',
      'MULTIPLE_OF',
    ];
    for (const constraint of constraints) {
      const error = new NumberConstraintError(constraint, 7, 9, true);
      const length = constraint === 'MIN_LENGTH' || constraint === 'MAX_LENGTH';
      const size = constraint === 'SIZE';
      expect('bound' in error, constraint).toBe(length || size);
      expect(error.bound, constraint).toBe(length || size ? 7 : undefined);
      expect(error.count, constraint).toBe(length ? 9 : undefined);
      expect(error.signed, constraint).toBe(size ? true : undefined);
      expect('bound' in new NumberConstraintError(constraint), constraint).toBe(false);
    }
  });
});

describe('isNumberParserError', () => {
  it('is true of each kind, thrown or made', () => {
    for (const error of [
      thrown(() => JSON_NUMBER_GRAMMAR.parse('1x')),
      thrown(() => JSON_NUMBER_GRAMMAR.scan('-')),
      thrown(() => JSON_NUMBER_GRAMMAR.parse('1'.repeat(129))),
      thrown(() => floatFormat({ refuseOverflow: true }).read('1e999')),
      thrown(() => integerFormat().readInt64('9223372036854775808')),
      thrown(() => decimalFormat().read('1e6145')),
      new NumberSyntaxError('END', 0),
      new NumberConstraintError('MAX'),
      new NumberLimitError('EXPONENT', 6144n),
    ]) {
      expect(isNumberParserError(error), String(error)).toBe(true);
    }
  });

  it('is false of any other error, and of what is no error', () => {
    for (const value of [
      new Error('x'),
      new RangeError('x'),
      new SyntaxError('x'),
      new TypeError('text must be a string'),
      new NumberTextError('WIDTH'),
      thrown(() => JSON_NUMBER_GRAMMAR.parse(1 as unknown as string)),
      undefined,
      null,
      'NumberLimitError',
      0,
      { limit: 'RANGE', bound: MAX_INT64, index: 0 },
      { name: 'NumberSyntaxError', reason: 'END', index: 0 },
      refusalOf(JSON_NUMBER_GRAMMAR.parse, '1x'),
    ]) {
      expect(isNumberParserError(value), String(value)).toBe(false);
    }
  });

  it('narrows to the union, which instanceof tells apart', () => {
    const told = (error: NumberParserError): string => {
      if (error instanceof NumberSyntaxError) return `${error.reason} at ${String(error.index)}`;
      if (error instanceof NumberConstraintError) return error.constraint;
      return `${error.limit} past ${String(error.bound)}`;
    };
    const format = integerFormat();
    const answers = ['1x', '1'.repeat(200), '9223372036854775808'].map((text) => {
      const error = thrown(() => format.readInt64(text));
      return isNumberParserError(error) ? told(error) : 'none';
    });
    expect(answers).toEqual(['CHARACTER at 1', 'MAX_LENGTH', 'RANGE past 9223372036854775807']);
  });
});
