import { describe, expect, it } from 'vitest';
import {
  isNumberParserError,
  JSON_NUMBER_GRAMMAR,
  numberGrammar,
  numberParser,
  NumberConstraintError,
  NumberLimitError,
  NumberSyntaxError,
  type Decimal,
  type NumberConstraint,
  type NumberParser,
  type NumberParserError,
  type NumberRefusal,
} from '../src/index.js';

/**
 * The three kinds of refusal: a text that is no number, an option that refuses a text or its value,
 * and a value past a limit of the read that no option moves. Each is answered alike by every entry
 * point of a read, as an error and as data.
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

/** The three entry points of one read of a parser. */
interface Reads {
  readonly parse: (text: string) => unknown;
  readonly tryParse: (text: string) => unknown;
  readonly refusal: (text: string) => NumberRefusal | undefined;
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

function reads(parser: NumberParser): Readonly<Record<Read, Reads>> {
  const p = parser;
  return {
    safeInteger: {
      parse: p.parseSafeInteger,
      tryParse: p.tryParseSafeInteger,
      refusal: p.safeIntegerRefusal,
    },
    int64: { parse: p.parseInt64, tryParse: p.tryParseInt64, refusal: p.int64Refusal },
    number: { parse: p.parseNumber, tryParse: p.tryParseNumber, refusal: p.numberRefusal },
    binary32: { parse: p.parseBinary32, tryParse: p.tryParseBinary32, refusal: p.binary32Refusal },
    hexFloat: { parse: p.parseHexFloat, tryParse: p.tryParseHexFloat, refusal: p.hexFloatRefusal },
    hexFloat32: {
      parse: p.parseHexFloat32,
      tryParse: p.tryParseHexFloat32,
      refusal: p.hexFloat32Refusal,
    },
    bigInt: { parse: p.parseBigInt, tryParse: p.tryParseBigInt, refusal: p.bigIntRefusal },
    decimal: { parse: p.parseDecimal, tryParse: p.tryParseDecimal, refusal: p.decimalRefusal },
  };
}

/**
 * Holds every entry point of one read to refusing `text` as `expected`: the error thrown of the
 * class given and of exactly those fields, nothing from the quiet read, and the same as frozen data.
 */
function expectRefused(
  read: Reads,
  text: string,
  kind: typeof NumberSyntaxError | typeof NumberConstraintError | typeof NumberLimitError,
  expected: NumberRefusal,
): void {
  const error = thrown(() => read.parse(text));
  expect(error, text).toBeInstanceOf(kind);
  expect(isNumberParserError(error), text).toBe(true);
  expect(error, text).toMatchObject(expected);
  expect(Object.keys(error as object).sort(), text).toEqual(
    ['name', ...Object.keys(expected)].sort(),
  );
  expect(read.tryParse(text), text).toBeUndefined();
  const data = read.refusal(text);
  expect(data, text).toStrictEqual(expected);
  expect(Object.isFrozen(data), text).toBe(true);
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
      'the integer is greater than 9223372036854775807, the greatest the target holds',
    );
    expect(new NumberLimitError('RANGE', MIN_INT64, 0).message).toBe(
      'the integer is less than -9223372036854775808, the least the target holds',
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
  const parser = numberParser({
    grammar: numberGrammar({ allowRadixPrefixes: true }),
    allowIntegralDecimals: true,
  });
  const { int64, safeInteger } = reads(parser);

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
    expect(parser.parseInt64('9223372036854775807')).toBe(MAX_INT64);
    expect(parser.parseInt64('-9223372036854775808')).toBe(MIN_INT64);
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

  it('is no option, so a value past it breaks none', () => {
    expect(parser.violation(2n ** 64n)).toBeUndefined();
    expect(parser.violation(-(2n ** 64n))).toBeUndefined();
  });

  it('is judged before the bounds', () => {
    const bounded = numberParser({ grammar: JSON_NUMBER_GRAMMAR, max: d(0n) });
    expect(bounded.int64Refusal('9223372036854775808')).toStrictEqual({
      limit: 'RANGE',
      bound: MAX_INT64,
      index: 0,
    });
    expect(bounded.int64Refusal('1')).toStrictEqual({ constraint: 'MAX' });
  });

  it('is no limit of an integer of any size, nor of a grammar', () => {
    const text = '9'.repeat(100);
    expect(parser.parseBigInt(text)).toBe(10n ** 100n - 1n);
    expect(JSON_NUMBER_GRAMMAR.refusal(text)).toBeUndefined();
  });
});

describe('the limit EXPONENT', () => {
  const parser = numberParser({ grammar: JSON_NUMBER_GRAMMAR });
  const { decimal } = reads(parser);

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

  it('is no option, so a value past it breaks none', () => {
    expect(parser.violation(d(1n, 7000))).toBeUndefined();
    expect(parser.violation(d(1n, -7000))).toBeUndefined();
  });

  it('is no limit of a float', () => {
    expect(parser.parseNumber('1e6145')).toBe(Infinity);
    expect(parser.parseNumber('1e-6177')).toBe(0);
  });
});

describe('the constraint REFUSE_OVERFLOW', () => {
  const finite = numberParser({ grammar: JSON_NUMBER_GRAMMAR, refuseOverflow: true });
  const all = reads(finite);
  const refused = { constraint: 'REFUSE_OVERFLOW' } as const;

  it('refuses a finite text that rounds to an infinity, with no bound, by every entry point', () => {
    for (const name of ['number', 'binary32'] as const) {
      expectRefused(all[name], '1e999', NumberConstraintError, refused);
      expectRefused(all[name], '-1e999', NumberConstraintError, refused);
    }
    for (const name of ['hexFloat', 'hexFloat32'] as const) {
      expectRefused(all[name], '0x1p1024', NumberConstraintError, refused);
    }
    expect(all.binary32.refusal('1e39')).toStrictEqual(refused);
  });

  it('is no constraint on a value held, which no read rounds', () => {
    expect(finite.violation(Infinity)).toBeUndefined();
    expect(finite.violation(d(1n, 999))).toBeUndefined();
  });

  it('is off unless given, and changes no read of an integer or a decimal', () => {
    const plain = numberParser({ grammar: JSON_NUMBER_GRAMMAR });
    expect(plain.parseNumber('1e999')).toBe(Infinity);
    expect(finite.parseDecimal('1e999')).toStrictEqual({ unscaled: 1n, exponent: 999 });
  });
});

describe('the bound of a constraint', () => {
  it("is a length's figure, of the grammar's reads and of every parser read", () => {
    const grammar = numberGrammar({ minLength: 3, maxLength: 5 });
    const short = { constraint: 'MIN_LENGTH', bound: 3 } as const;
    const long = { constraint: 'MAX_LENGTH', bound: 5 } as const;
    const forms: readonly Reads[] = [
      { parse: grammar.parse, tryParse: grammar.tryParse, refusal: grammar.refusal },
      {
        parse: grammar.parseRational,
        tryParse: grammar.tryParseRational,
        refusal: grammar.rationalRefusal,
      },
      {
        parse: grammar.parseComplex,
        tryParse: grammar.tryParseComplex,
        refusal: grammar.complexRefusal,
      },
      ...Object.values(reads(numberParser({ grammar }))),
    ];
    for (const read of forms) {
      expectRefused(read, '12', NumberConstraintError, short);
      expectRefused(read, '123456', NumberConstraintError, long);
    }
    expect(grammar.isValid('12')).toBe(false);
    expect(grammar.isRational('1/2345')).toBe(false);
    expect(grammar.isComplex('1i')).toBe(false);
  });

  it("is the maxLength an integer's digits were held to", () => {
    const parser = numberParser({
      grammar: numberGrammar({ maxLength: 5 }),
      allowIntegralDecimals: true,
    });
    expectRefused(reads(parser).bigInt, '1e5', NumberConstraintError, {
      constraint: 'MAX_LENGTH',
      bound: 5,
    });
    expect(thrown(() => parser.parseBigInt('1e5'))).toMatchObject({
      message: 'the text is a number of more digits than maxLength, 5',
    });
  });

  it('is absent for every constraint on a value', () => {
    const parser = numberParser({
      grammar: JSON_NUMBER_GRAMMAR,
      min: d(0n),
      max: d(100n),
      multipleOf: d(3n),
    });
    const { int64 } = reads(parser);
    expectRefused(int64, '-3', NumberConstraintError, { constraint: 'MIN' });
    expectRefused(int64, '102', NumberConstraintError, { constraint: 'MAX' });
    expectRefused(int64, '4', NumberConstraintError, { constraint: 'MULTIPLE_OF' });
    const exclusive = numberParser({
      grammar: JSON_NUMBER_GRAMMAR,
      exclusiveMin: d(0n),
      exclusiveMax: d(100n),
    });
    expectRefused(reads(exclusive).decimal, '0', NumberConstraintError, {
      constraint: 'EXCLUSIVE_MIN',
    });
    expectRefused(reads(exclusive).decimal, '100', NumberConstraintError, {
      constraint: 'EXCLUSIVE_MAX',
    });
    expect(parser.violation(-3n)).toBe('MIN');
  });

  it('is kept by the constructor of a length alone', () => {
    const constraints: readonly NumberConstraint[] = [
      'MIN_LENGTH',
      'MAX_LENGTH',
      'REFUSE_OVERFLOW',
      'MIN',
      'EXCLUSIVE_MIN',
      'MAX',
      'EXCLUSIVE_MAX',
      'MULTIPLE_OF',
    ];
    for (const constraint of constraints) {
      const error = new NumberConstraintError(constraint, 7);
      const length = constraint === 'MIN_LENGTH' || constraint === 'MAX_LENGTH';
      expect('bound' in error, constraint).toBe(length);
      expect(error.bound, constraint).toBe(length ? 7 : undefined);
      expect('bound' in new NumberConstraintError(constraint), constraint).toBe(false);
    }
  });
});

describe('isNumberParserError', () => {
  it('is true of each kind, thrown or made', () => {
    const parser = numberParser({ grammar: JSON_NUMBER_GRAMMAR, refuseOverflow: true });
    for (const error of [
      thrown(() => JSON_NUMBER_GRAMMAR.parse('1x')),
      thrown(() => JSON_NUMBER_GRAMMAR.scan('-')),
      thrown(() => JSON_NUMBER_GRAMMAR.parse('1'.repeat(129))),
      thrown(() => parser.parseNumber('1e999')),
      thrown(() => parser.parseInt64('9223372036854775808')),
      thrown(() => parser.parseDecimal('1e6145')),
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
      thrown(() => JSON_NUMBER_GRAMMAR.parse(1 as unknown as string)),
      undefined,
      null,
      'NumberLimitError',
      0,
      { limit: 'RANGE', bound: MAX_INT64, index: 0 },
      { name: 'NumberSyntaxError', reason: 'END', index: 0 },
      JSON_NUMBER_GRAMMAR.refusal('1x'),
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
    const parser = numberParser({ grammar: JSON_NUMBER_GRAMMAR });
    const answers = ['1x', '1'.repeat(200), '9223372036854775808'].map((text) => {
      const error = thrown(() => parser.parseInt64(text));
      return isNumberParserError(error) ? told(error) : 'none';
    });
    expect(answers).toEqual(['CHARACTER at 1', 'MAX_LENGTH', 'RANGE past 9223372036854775807']);
  });
});
