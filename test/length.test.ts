import { readFileSync } from 'node:fs';

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  decimalText,
  JSON_NUMBER_GRAMMAR,
  NumberConstraintError,
  numberFormToDecimal,
  numberGrammar,
  numberParser,
  NumberSyntaxError,
  type FloatForm,
  type NumberGrammar,
  type NumberParser,
} from '../src/index.js';
import { decimalWithin } from '../src/values.js';

/** The lengths a grammar admits a text of, at most 128 unless it is given another. */

const TOO_LONG = { constraint: 'MAX_LENGTH' };

/** The longest text a grammar may be given to read. */
const LONGEST = 1024;

type Read = readonly [
  name: string,
  parse: (text: string) => unknown,
  tryParse: (text: string) => unknown,
  refusal: (text: string) => unknown,
];

/** Every read of a grammar and of a parser of it, a scan apart. */
function readsOf(grammar: NumberGrammar): readonly Read[] {
  const p: NumberParser = numberParser({ grammar, allowIntegralDecimals: true });
  return [
    ['number', grammar.parse, grammar.tryParse, grammar.refusal],
    ['rational', grammar.parseRational, grammar.tryParseRational, grammar.rationalRefusal],
    ['complex', grammar.parseComplex, grammar.tryParseComplex, grammar.complexRefusal],
    ['safe integer', p.parseSafeInteger, p.tryParseSafeInteger, p.safeIntegerRefusal],
    ['int64', p.parseInt64, p.tryParseInt64, p.int64Refusal],
    ['binary64', p.parseNumber, p.tryParseNumber, p.numberRefusal],
    ['binary32', p.parseBinary32, p.tryParseBinary32, p.binary32Refusal],
    ['hex float', p.parseHexFloat, p.tryParseHexFloat, p.hexFloatRefusal],
    ['hex float 32', p.parseHexFloat32, p.tryParseHexFloat32, p.hexFloat32Refusal],
    ['integer', p.parseBigInt, p.tryParseBigInt, p.bigIntRefusal],
    ['decimal', p.parseDecimal, p.tryParseDecimal, p.decimalRefusal],
  ];
}

function thrownBy(run: () => unknown): unknown {
  try {
    run();
  } catch (error) {
    return error;
  }
  return undefined;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a text past the limit', () => {
  it('is refused for its length by every read, whether or not it is a number', () => {
    for (const grammar of [JSON_NUMBER_GRAMMAR, numberGrammar({ allowSeparators: true })]) {
      for (const [name, parse, tryParse, refusal] of readsOf(grammar)) {
        for (const text of ['1'.repeat(129), 'x'.repeat(129), `${'1'.repeat(127)}/3`]) {
          const answered = refusal(text);
          expect(answered, name).toStrictEqual(TOO_LONG);
          expect(Object.isFrozen(answered), name).toBe(true);
          expect(tryParse(text), name).toBeUndefined();
          const error = thrownBy(() => parse(text));
          expect(error, name).toBeInstanceOf(NumberConstraintError);
          expect(error, name).toMatchObject(TOO_LONG);
          expect(error, name).not.toHaveProperty('index');
        }
        expect(refusal('x'.repeat(128)), name).toStrictEqual({ reason: 'CHARACTER', index: 0 });
        expect(
          thrownBy(() => parse('x'.repeat(128))),
          name,
        ).toBeInstanceOf(NumberSyntaxError);
      }
      const long = '1'.repeat(129);
      expect(grammar.isValid(long)).toBe(false);
      expect(grammar.isHexFloat(`0x1p${long}`)).toBe(false);
      expect(grammar.isRational(`1/${long}`)).toBe(false);
      expect(grammar.isComplex(`${long}i`)).toBe(false);
    }
  });

  it('says what it is past, and nothing of the text', () => {
    const parser = numberParser({ grammar: JSON_NUMBER_GRAMMAR, allowIntegralDecimals: true });
    expect(thrownBy(() => parser.parseBigInt('1'.repeat(1e6)))).toMatchObject({
      message: 'the text is longer than maxLength, 128 code points',
    });
    expect(thrownBy(() => parser.parseBigInt('1e128'))).toMatchObject({
      message: 'the text is a number of more digits than maxLength, 128',
    });
    expect(thrownBy(() => parser.parseDecimal('1e-128'))).toMatchObject({
      message: 'the text is a number of more digits than maxLength, 128',
    });
    expect(thrownBy(() => JSON_NUMBER_GRAMMAR.parse('1'.repeat(129)))).toMatchObject({
      message: 'the text is longer than maxLength, 128 code points',
    });
    expect(thrownBy(() => JSON_NUMBER_GRAMMAR.parse('\u20ac'.repeat(129)))).toMatchObject({
      message: 'the text is longer than maxLength, 128 code points',
    });
    const short = numberParser({ ...parser.options, grammar: numberGrammar({ maxLength: 5 }) });
    expect(thrownBy(() => short.parseBigInt('100e9'))).toMatchObject({
      message: 'the text is a number of more digits than maxLength, 5',
    });
    expect(new NumberConstraintError('MAX_LENGTH').message).toBe(
      'the text is longer than maxLength',
    );
    expect(new NumberConstraintError('MAX_LENGTH', 5, 'DIGITS').message).toBe(
      'the text is a number of more digits than maxLength, 5',
    );
  });

  it('costs what the limit does, and not what the text does', () => {
    const texts = [300, 3_000_000].map((length) => '1'.repeat(length));
    const unit = vi.spyOn(String.prototype, 'charCodeAt');
    const point = vi.spyOn(String.prototype, 'codePointAt');
    const looks = texts.map((text) => {
      unit.mockClear();
      point.mockClear();
      for (const [, , tryParse, refusal] of readsOf(JSON_NUMBER_GRAMMAR)) {
        tryParse(text);
        refusal(text);
      }
      return unit.mock.calls.length + point.mock.calls.length;
    });
    expect(looks).toEqual([0, 0]);
  });

  it('is told by its code points, a character or a lone surrogate counting one', () => {
    for (const [character, points] of [
      ['\u007f', 1],
      ['\u0080', 1],
      ['\u07ff', 1],
      ['\u0800', 1],
      ['\uffff', 1],
      ['\u{10000}', 1],
      ['\u{10ffff}', 1],
      ['\ud800', 1],
      ['\udfff', 1],
      ['\udc00\ud800', 2],
    ] as const) {
      for (const before of ['', '\u20ac']) {
        const text = `${before}${character}`;
        const size = points + (before === '' ? 0 : 1);
        const said = `${JSON.stringify(text)}, ${String(size)}`;
        const refusal = (options: object): unknown => numberGrammar(options).refusal(text);
        expect(refusal({ minLength: size, maxLength: size }), said).toMatchObject({ index: 0 });
        expect(refusal({ minLength: size + 1 }), said).toEqual({ constraint: 'MIN_LENGTH' });
        if (size > 1) {
          expect(refusal({ maxLength: size - 1 }), said).toEqual(TOO_LONG);
        }
      }
    }
  });

  it('admits a text past the limit in UTF-8 bytes and within it in code points', () => {
    for (const character of ['\u20ac', '\u{1f600}', '\ud800']) {
      const within = character.repeat(128);
      const past = character.repeat(129);
      expect(JSON_NUMBER_GRAMMAR.refusal(within), character).toEqual({
        reason: 'CHARACTER',
        index: 0,
      });
      expect(JSON_NUMBER_GRAMMAR.refusal(past), character).toStrictEqual(TOO_LONG);
      expect(numberGrammar({ minLength: 128 }).refusal(within), character).toMatchObject({
        reason: 'CHARACTER',
      });
      expect(numberGrammar({ minLength: 129, maxLength: 129 }).refusal(within)).toEqual({
        constraint: 'MIN_LENGTH',
      });
    }
    const parser = numberParser({ grammar: numberGrammar({ maxLength: 3 }) });
    expect(parser.bigIntRefusal('12\u{1f600}')).toEqual({ reason: 'CHARACTER', index: 2 });
    expect(parser.bigIntRefusal('123\u{1f600}')).toStrictEqual(TOO_LONG);
  });

  it('is scanned, whatever the limit', () => {
    const text = `${'1'.repeat(500)},`;
    for (const grammar of [JSON_NUMBER_GRAMMAR, numberGrammar({ maxLength: 1 })]) {
      expect(grammar.scan(text)).toBe(500);
      expect(grammar.tryScan(text)).toBe(500);
      expect(grammar.scanRefusal(text)).toBeUndefined();
      expect(grammar.scanRefusal(`-${' '.repeat(500)}`)).toEqual({ reason: 'CHARACTER', index: 1 });
    }
  });
});

describe('maxLength', () => {
  it('is stated as decided', () => {
    expect(JSON_NUMBER_GRAMMAR.options.maxLength).toBe(128);
    expect(numberGrammar({ maxLength: LONGEST }).options.maxLength).toBe(LONGEST);
    expect(numberGrammar({ maxLength: undefined as unknown as number }).options).toStrictEqual(
      JSON_NUMBER_GRAMMAR.options,
    );
  });

  it('makes no grammar where it is no integer of 1 to 1024', () => {
    for (const limit of [0, -0, -1, 1025, Infinity, -Infinity, NaN, 1.5, 0.5, 128.0001]) {
      const error = thrownBy(() => numberGrammar({ maxLength: limit }));
      expect(error, String(limit)).toBeInstanceOf(RangeError);
      expect(error, String(limit)).not.toBeInstanceOf(NumberConstraintError);
    }
    expect(thrownBy(() => numberGrammar({ maxLength: 0 }))).toMatchObject({
      message: 'maxLength must be an integer of 1 to 1024',
    });
    for (const limit of ['128', 128n, null, true, {}]) {
      expect(() => numberGrammar({ maxLength: limit as unknown as number })).toThrow(TypeError);
    }
    expect(numberGrammar({ maxLength: 1 }).isValid('1')).toBe(true);
    const longest = numberGrammar({ maxLength: LONGEST });
    expect(longest.isValid('1'.repeat(LONGEST))).toBe(true);
    expect(longest.isValid('1'.repeat(LONGEST + 1))).toBe(false);
  });

  it('has a default that no minLength raises', () => {
    expect(() => numberGrammar({ minLength: 129 })).toThrow(
      new RangeError('minLength, 129, is above maxLength, 128, and no text is of both'),
    );
    expect(numberGrammar({ minLength: 128 }).options).toMatchObject({ maxLength: 128 });
    expect(numberGrammar({ minLength: 129, maxLength: 129 }).isValid('1'.repeat(129))).toBe(true);
  });

  it('is the limit of a parser of the grammar, and no bound raises it', () => {
    const grammar = numberGrammar({ maxLength: 200 });
    const min = { unscaled: 10n ** 1000n, exponent: 0 };
    const text = '1'.repeat(201);
    expect(numberParser({ grammar }).parseBigInt(text.slice(1))).toBe(BigInt(text.slice(1)));
    expect(numberParser({ grammar }).bigIntRefusal(text)).toStrictEqual(TOO_LONG);
    const bounded = numberParser({ grammar, min });
    expect(bounded.bigIntRefusal(text)).toStrictEqual(TOO_LONG);
    expect(bounded.bigIntRefusal('1')).toStrictEqual({ constraint: 'MIN' });
    // A value that is held is judged by the bounds alone, however many digits it has.
    expect(bounded.violation(min)).toBeUndefined();
  });
});

describe('minLength', () => {
  it('refuses a text by every read, whether or not it is a number', () => {
    const grammar = numberGrammar({ minLength: 5 });
    const constraint = 'MIN_LENGTH';
    for (const [name, parse, tryParse, refusal] of readsOf(grammar)) {
      for (const text of ['1234', 'x', '']) {
        const answered = refusal(text);
        expect(answered, name).toStrictEqual({ constraint });
        expect(Object.isFrozen(answered), name).toBe(true);
        expect(tryParse(text), name).toBeUndefined();
        expect(
          thrownBy(() => parse(text)),
          name,
        ).toMatchObject({ name: 'NumberConstraintError', constraint });
      }
      expect(refusal('xxxxx'), name).toStrictEqual({ reason: 'CHARACTER', index: 0 });
    }
    expect(grammar.isValid('1234')).toBe(false);
    expect(grammar.isValid('12345')).toBe(true);
    expect(grammar.scan('1234,')).toBe(4);
  });

  it('is of the text alone, and not of the digits of an integer', () => {
    const grammar = numberGrammar({ minLength: 3 });
    const parser = numberParser({ grammar, allowIntegralDecimals: true });
    expect(parser.parseBigInt('1.0')).toBe(1n);
    expect(parser.violation(1n)).toBeUndefined();
  });

  it('is stated by the message', () => {
    const grammar = numberGrammar({ minLength: 5 });
    const message = 'the text is shorter than minLength, 5 code points';
    expect(thrownBy(() => grammar.parse('1'))).toMatchObject({ message });
    expect(thrownBy(() => numberParser({ grammar }).parseInt64('1'))).toMatchObject({ message });
    expect(new NumberConstraintError('MIN_LENGTH').message).toBe(
      'the text is shorter than minLength',
    );
  });

  it('makes no grammar where it is no integer of 0 to 1024, or is above maxLength', () => {
    const error = (minLength: unknown): unknown =>
      thrownBy(() => numberGrammar({ minLength: minLength as number, maxLength: 5 }));
    for (const limit of [-1, 6, 1025, 1.5, NaN, Infinity, -Infinity]) {
      expect(error(limit), String(limit)).toBeInstanceOf(RangeError);
    }
    for (const limit of ['5', 5n, null, true, {}]) {
      expect(error(limit)).toBeInstanceOf(TypeError);
    }
    expect(error(1025)).toMatchObject({ message: 'minLength must be an integer of 0 to 1024' });
    expect(numberGrammar({ minLength: 5, maxLength: 5 }).isValid('12345')).toBe(true);
    expect(numberGrammar({ minLength: -0 }).options.minLength).toBe(0);
    expect(numberGrammar({ minLength: 0 }).refusal('')).toEqual({ reason: 'END', index: 0 });
  });

  it('is not stated where it is not given', () => {
    const none = { minLength: undefined } as unknown as object;
    expect(numberGrammar(none).options).toStrictEqual(JSON_NUMBER_GRAMMAR.options);
  });
});

describe('a decimal read exactly', () => {
  const parser = numberParser({ grammar: numberGrammar({ allowLeadingPoint: true }) });

  it('is held to the limit on its digits as written out, its sign and its point aside', () => {
    for (const [text, unscaled, exponent] of [
      ['1e127', 1n, 127],
      ['-1e127', -1n, 127],
      ['12e126', 12n, 126],
      ['0.1e128', 1n, 127],
      ['1.5e127', 15n, 126],
      ['1e-127', 1n, -127],
      ['-1e-127', -1n, -127],
      ['12e-127', 12n, -127],
      ['.5e-126', 5n, -127],
      ['0e-127', 0n, -127],
      ['0.00e-125', 0n, -127],
      [`${'9'.repeat(120)}e-120`, 10n ** 120n - 1n, -120],
      [`${'9'.repeat(120)}e-127`, 10n ** 120n - 1n, -127],
      [`${'9'.repeat(120)}e8`, 10n ** 120n - 1n, 8],
    ] as const) {
      expect(parser.parseDecimal(text), text).toStrictEqual({ unscaled, exponent });
      expect(Object.isFrozen(parser.parseDecimal(text)), text).toBe(true);
    }
    for (const text of [
      '1e128',
      '-1e128',
      '12e127',
      '0.1e129',
      '1e-128',
      '-1e-128',
      '12e-128',
      '.5e-127',
      '0e-128',
      '0.00e-126',
      `${'9'.repeat(120)}e9`,
      `${'9'.repeat(120)}e-128`,
      '1e2147483649',
      '1e-99999999999999999999999999',
    ]) {
      expect(parser.decimalRefusal(text), text).toStrictEqual(TOO_LONG);
      expect(Object.isFrozen(parser.decimalRefusal(text)), text).toBe(true);
      expect(parser.tryParseDecimal(text), text).toBeUndefined();
      expect(() => parser.parseDecimal(text), text).toThrow(NumberConstraintError);
    }
  });

  it('has the digits that decimalText writes of it', () => {
    // A limit of one less than it has refuses it, whatever the digits, the point and the exponent.
    for (const digits of ['0', '5', '50', '0.0', '0.5', '0.005', '12.50', '100', '10.0']) {
      for (let exponent = -12; exponent <= 12; exponent++) {
        const text = `${digits}e${String(exponent)}`;
        const value = parser.parseDecimal(text);
        const count = decimalText(value).replace('.', '').length;
        const form = float(parser.options.grammar, text);
        expect(decimalWithin(form, count), text).toStrictEqual(value);
        expect(decimalWithin(form, count - 1), text).toBeUndefined();
      }
    }
  });

  it('is a plain zero where a power of ten above 0 stands beside one', () => {
    for (const text of ['0e3', '-0e3', '0e700000000', '0.00e3', '0.00e2']) {
      expect(parser.parseDecimal(text), text).toStrictEqual({ unscaled: 0n, exponent: 0 });
    }
    expect(parser.parseDecimal('0.00')).toStrictEqual({ unscaled: 0n, exponent: -2 });
    expect(parser.parseDecimal('0.00e1')).toStrictEqual({ unscaled: 0n, exponent: -1 });
  });

  it('is so judged after the form and before the bounds', () => {
    const bounded = numberParser({ ...parser.options, max: { unscaled: 1n, exponent: 0 } });
    expect(bounded.decimalRefusal('1e128')).toStrictEqual(TOO_LONG);
    expect(bounded.decimalRefusal('1e127')).toStrictEqual({ constraint: 'MAX' });
    expect(bounded.decimalRefusal('1e128x')).toMatchObject({ reason: 'CHARACTER' });
    // A value that is held is judged by the bounds alone.
    expect(bounded.violation({ unscaled: -1n, exponent: 5000 })).toBeUndefined();
  });

  it('is judged by its text alone where it is written with no exponent', () => {
    const based = numberParser({ grammar: numberGrammar({ allowRadixPrefixes: true }) });
    expect(based.parseDecimal(`0x${'f'.repeat(126)}`)).toStrictEqual({
      unscaled: 16n ** 126n - 1n,
      exponent: 0,
    });
    expect(parser.parseDecimal('9'.repeat(128)).unscaled).toBe(10n ** 128n - 1n);
    expect(parser.parseDecimal(`0.${'0'.repeat(126)}`)).toStrictEqual({
      unscaled: 0n,
      exponent: -126,
    });
  });

  it('is of as many digits as the longest text, read from a text or from a form', () => {
    const grammar = numberGrammar({ maxLength: LONGEST });
    const longest = numberParser({ grammar });
    for (const exponent of [1023, -1023]) {
      const value = { unscaled: 1n, exponent };
      expect(longest.parseDecimal(`1e${String(exponent)}`)).toStrictEqual(value);
      expect(numberFormToDecimal(float(grammar, `1e${String(exponent)}`))).toStrictEqual(value);
    }
    for (const text of ['1e1024', '1e-1024', '0e-1024', `1e${'9'.repeat(1000)}`]) {
      expect(longest.decimalRefusal(text), text).toStrictEqual(TOO_LONG);
      expect(() => numberFormToDecimal(float(grammar, text)), text).toThrow(
        new RangeError('the decimal has more than 1024 digits when written out'),
      );
    }
  });

  function float(grammar: NumberGrammar, text: string): FloatForm {
    const form = grammar.parse(text);
    if (form.kind !== 'FLOAT') {
      throw new Error(`${text} is no float`);
    }
    return form;
  }
});

describe('an integer read from a decimal', () => {
  const parser = numberParser({ grammar: JSON_NUMBER_GRAMMAR, allowIntegralDecimals: true });

  it('is held to the limit on its digits, its sign and its zeros aside', () => {
    expect(parser.parseBigInt('1e127')).toBe(10n ** 127n);
    expect(parser.parseBigInt('-1e127')).toBe(-(10n ** 127n));
    expect(parser.parseBigInt('0.001e130')).toBe(10n ** 127n);
    expect(parser.parseBigInt('0e700000000')).toBe(0n);
    for (const text of ['1e128', '-1e128', '12e127', '0.1e129', '1e700000000', '1e9999999999999']) {
      expect(parser.bigIntRefusal(text), text).toStrictEqual(TOO_LONG);
      expect(parser.tryParseBigInt(text), text).toBeUndefined();
      expect(() => parser.parseBigInt(text), text).toThrow(NumberConstraintError);
    }
  });

  it('is so judged after DECIMAL and before the bounds', () => {
    const bounded = numberParser({
      ...parser.options,
      max: { unscaled: 1n, exponent: 0 },
    });
    expect(bounded.bigIntRefusal('1e128')).toStrictEqual(TOO_LONG);
    expect(bounded.bigIntRefusal('1e127')).toStrictEqual({ constraint: 'MAX' });
    expect(bounded.bigIntRefusal('1e-128')).toMatchObject({ reason: 'DECIMAL' });
    expect(numberParser({ grammar: JSON_NUMBER_GRAMMAR }).bigIntRefusal('1e128')).toMatchObject({
      reason: 'DECIMAL',
    });
  });

  it('is so judged by no other read', () => {
    expect(parser.int64Refusal('1e128')).toStrictEqual({ reason: 'RANGE', index: 0 });
    expect(parser.safeIntegerRefusal('1e128')).toStrictEqual({ reason: 'RANGE', index: 0 });
    const short = numberParser({
      grammar: numberGrammar({ maxLength: 3 }),
      allowIntegralDecimals: true,
    });
    expect(short.bigIntRefusal('1e9')).toStrictEqual(TOO_LONG);
    expect(short.parseInt64('1e9')).toBe(10n ** 9n);
    expect(short.parseSafeInteger('1e9')).toBe(1e9);
    expect(parser.parseNumber('1e128')).toBe(1e128);
    expect(JSON_NUMBER_GRAMMAR.refusal('1e128')).toBeUndefined();
  });

  it('is of as many digits as the longest text', () => {
    const longest = numberParser({
      grammar: numberGrammar({ maxLength: LONGEST }),
      allowIntegralDecimals: true,
    });
    expect(longest.parseBigInt('1e1023')).toBe(10n ** 1023n);
    for (const text of ['1e1024', '1e700000000', `1e${'9'.repeat(1000)}`]) {
      expect(longest.bigIntRefusal(text)).toStrictEqual(TOO_LONG);
    }
    expect(longest.parseBigInt(`0e${'9'.repeat(1000)}`)).toBe(0n);
  });
});

describe('README.md', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');

  it('states the limits the library holds, wherever it states one', () => {
    const most = JSON_NUMBER_GRAMMAR.options.maxLength;
    const rows = [
      ...readme.matchAll(/^\| .* \| +(\d+) +\| +([\d,]+) +\| Code points of the text.*\|$/gmu),
    ];
    expect(rows.map((row) => row.slice(1))).toEqual([
      [String(most), '1,024'],
      [String(most), '1,024'],
      [String(most), '1,024'],
    ]);
    // Every figure in words, from the first of a length to the last, but those of a float.
    const prose = readme
      .slice(readme.indexOf('Every switch is off'), readme.indexOf('## Requirements'))
      .replace(/^## A float\n[^]*?(?=^## )/mu, '')
      .replace(/```[^]*?```/gu, '')
      .replace(/1e-?\d+|256 bits/gu, '');
    const figures = new Set([...prose.matchAll(/\d[\d,]*\d{2}/gu)].map(([figure]) => figure));
    expect([...figures].sort()).toEqual(['1,024', String(most), String(most + 1), '8,192']);
    expect(numberGrammar({ maxLength: LONGEST }).isValid('1'.repeat(LONGEST))).toBe(true);
    expect(() => numberGrammar({ maxLength: LONGEST + 1 })).toThrow(RangeError);
    expect(JSON_NUMBER_GRAMMAR.isValid('1'.repeat(most))).toBe(true);
    expect(JSON_NUMBER_GRAMMAR.isValid('1'.repeat(most + 1))).toBe(false);
    expect(readme).toContain(`1e${String(most)}`);
  });
});
