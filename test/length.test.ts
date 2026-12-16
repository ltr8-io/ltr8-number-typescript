import { readFileSync } from 'node:fs';

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  decimalText,
  JSON_NUMBER_GRAMMAR,
  NumberConstraintError,
  NumberLimitError,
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

/** The refusal of a text longer than `bound`, the grammar's `maxLength`. */
function tooLong(bound = 128): object {
  return { constraint: 'MAX_LENGTH', bound };
}

/** The refusal of a decimal past decimal128's exponents, at the end it is past. */
function outside(text: string): object {
  return { limit: 'EXPONENT', bound: text.includes('e-') ? -6176n : 6144n };
}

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
          expect(answered, name).toStrictEqual(tooLong());
          expect(Object.isFrozen(answered), name).toBe(true);
          expect(tryParse(text), name).toBeUndefined();
          const error = thrownBy(() => parse(text));
          expect(error, name).toBeInstanceOf(NumberConstraintError);
          expect(error, name).toMatchObject(tooLong());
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
    expect(thrownBy(() => parser.parseDecimal('1e-6177'))).toMatchObject({
      message:
        "the power of ten of the value's leading digit is less than -6176, the least decimal128 holds",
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
    expect(new NumberLimitError('EXPONENT', 6144n).message).toBe(
      "the power of ten of the value's leading digit is greater than 6144, the greatest decimal128 holds",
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
        expect(refusal({ minLength: size + 1 }), said).toEqual({
          constraint: 'MIN_LENGTH',
          bound: size + 1,
        });
        if (size > 1) {
          expect(refusal({ maxLength: size - 1 }), said).toEqual(tooLong(size - 1));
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
      expect(JSON_NUMBER_GRAMMAR.refusal(past), character).toStrictEqual(tooLong());
      expect(numberGrammar({ minLength: 128 }).refusal(within), character).toMatchObject({
        reason: 'CHARACTER',
      });
      expect(numberGrammar({ minLength: 129, maxLength: 129 }).refusal(within)).toEqual({
        constraint: 'MIN_LENGTH',
        bound: 129,
      });
    }
    const parser = numberParser({ grammar: numberGrammar({ maxLength: 3 }) });
    expect(parser.bigIntRefusal('12\u{1f600}')).toEqual({ reason: 'CHARACTER', index: 2 });
    expect(parser.bigIntRefusal('123\u{1f600}')).toStrictEqual(tooLong(3));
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
    expect(numberParser({ grammar }).bigIntRefusal(text)).toStrictEqual(tooLong(200));
    const bounded = numberParser({ grammar, min });
    expect(bounded.bigIntRefusal(text)).toStrictEqual(tooLong(200));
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
        expect(answered, name).toStrictEqual({ constraint, bound: 5 });
        expect(Object.isFrozen(answered), name).toBe(true);
        expect(tryParse(text), name).toBeUndefined();
        expect(
          thrownBy(() => parse(text)),
          name,
        ).toMatchObject({ name: 'NumberConstraintError', constraint, bound: 5 });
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
  const NINES = 10n ** 120n - 1n;

  it("is held to decimal128's exponents: its leading digit's power of ten is -6,176 to 6,144", () => {
    for (const [text, unscaled, exponent] of [
      ['1e6144', 1n, 6144],
      ['-1e6144', -1n, 6144],
      ['9.99e6144', 999n, 6142],
      ['12e6143', 12n, 6143],
      ['0.1e6145', 1n, 6144],
      ['1e-6176', 1n, -6176],
      ['-1e-6176', -1n, -6176],
      ['12e-6177', 12n, -6177],
      ['.5e-6175', 5n, -6176],
      ['0.01e-6174', 1n, -6176],
      [`${'9'.repeat(120)}e6025`, NINES, 6025],
      [`${'9'.repeat(120)}e-6176`, NINES, -6176],
      // A literal's length and a value's size are two bounds.
      ['1e128', 1n, 128],
      ['1e-128', 1n, -128],
      ['1e1024', 1n, 1024],
      ['1e4932', 1n, 4932],
    ] as const) {
      expect(parser.parseDecimal(text), text).toStrictEqual({ unscaled, exponent });
      expect(Object.isFrozen(parser.parseDecimal(text)), text).toBe(true);
    }
    for (const text of [
      '1e6145',
      '-1e6145',
      '10e6144',
      '0.1e6146',
      '9.99e6145',
      '1e-6177',
      '-1e-6177',
      '.5e-6176',
      '0.01e-6175',
      `${'9'.repeat(120)}e6026`,
      '1e2147483649',
      '1e9007199254740993',
      '1e-99999999999999999999999999',
    ]) {
      expect(parser.decimalRefusal(text), text).toStrictEqual(outside(text));
      expect(Object.isFrozen(parser.decimalRefusal(text)), text).toBe(true);
      expect(parser.tryParseDecimal(text), text).toBeUndefined();
      const error = thrownBy(() => parser.parseDecimal(text));
      expect(error, text).toBeInstanceOf(NumberLimitError);
      expect(error, text).toMatchObject(outside(text));
      expect(error, text).not.toHaveProperty('index');
    }
  });

  it('is judged by the power of ten that decimalText writes its leading digit at', () => {
    for (const digits of ['5', '50', '0.5', '0.005', '12.50', '100', '10.0']) {
      for (const base of [6144, -6176]) {
        for (let exponent = base - 4; exponent <= base + 4; exponent++) {
          const text = `${digits}e${String(exponent)}`;
          const form = float(parser.options.grammar, text);
          const value = decimalWithin(form);
          const at = leadingPower(text);
          if (typeof value === 'bigint') {
            expect(value, text).toBe(at < -6176 ? -6176n : 6144n);
            expect(at < -6176 || at > 6144, text).toBe(true);
          } else {
            expect(leadingPower(decimalText(value)), text).toBe(at);
            expect(at >= -6176 && at <= 6144, text).toBe(true);
          }
        }
      }
    }
  });

  it('is a zero whatever its exponent, of no power of ten above 0 nor below -6,176', () => {
    for (const text of ['0e3', '-0e3', '0e700000000', '0.00e3', '0.00e2', '0e9999999999999']) {
      expect(parser.parseDecimal(text), text).toStrictEqual({ unscaled: 0n, exponent: 0 });
    }
    expect(parser.parseDecimal('0.00')).toStrictEqual({ unscaled: 0n, exponent: -2 });
    expect(parser.parseDecimal('0.00e1')).toStrictEqual({ unscaled: 0n, exponent: -1 });
    expect(parser.parseDecimal('0e-6176')).toStrictEqual({ unscaled: 0n, exponent: -6176 });
    for (const text of ['0e-6177', '-0e-9999', '0.00e-6175', '0e-99999999999999999999']) {
      expect(parser.parseDecimal(text), text).toStrictEqual({ unscaled: 0n, exponent: -6176 });
    }
  });

  it('is so judged after the length and the form, and before the bounds', () => {
    const bounded = numberParser({ ...parser.options, max: { unscaled: 1n, exponent: 0 } });
    expect(bounded.decimalRefusal('1e6145')).toStrictEqual(outside('1e6145'));
    expect(bounded.decimalRefusal('1e6144')).toStrictEqual({ constraint: 'MAX' });
    expect(bounded.decimalRefusal('1e6145x')).toMatchObject({ reason: 'CHARACTER' });
    const short = numberParser({ grammar: numberGrammar({ maxLength: 5 }) });
    expect(short.decimalRefusal('1e6145')).toStrictEqual(tooLong(5));
    // A value that is held is judged by the options alone, which name no exponent.
    expect(bounded.violation({ unscaled: -1n, exponent: 5000 })).toBeUndefined();
    expect(bounded.violation({ unscaled: -1n, exponent: 7000 })).toBeUndefined();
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

  it('is held alike read from a text or from a form, a form to the longest text', () => {
    const grammar = numberGrammar({ maxLength: LONGEST });
    const longest = numberParser({ grammar });
    for (const exponent of [6144, -6176, 1024, -1024]) {
      const value = { unscaled: 1n, exponent };
      expect(longest.parseDecimal(`1e${String(exponent)}`)).toStrictEqual(value);
      expect(numberFormToDecimal(float(grammar, `1e${String(exponent)}`))).toStrictEqual(value);
    }
    expect(numberFormToDecimal(float(grammar, '0e-9999'))).toStrictEqual({
      unscaled: 0n,
      exponent: -6176,
    });
    for (const text of ['1e6145', '1e-6177', `1e${'9'.repeat(1000)}`]) {
      expect(longest.decimalRefusal(text), text).toStrictEqual(outside(text));
      // The conversion throws the limit the read refuses with, its bound and its message alike.
      let thrown: unknown;
      try {
        numberFormToDecimal(float(grammar, text));
      } catch (error) {
        thrown = error;
      }
      expect(thrown, text).toBeInstanceOf(NumberLimitError);
      expect(thrown, text).toMatchObject(outside(text));
      expect('index' in (thrown as NumberLimitError), text).toBe(false);
      expect(() => longest.parseDecimal(text), text).toThrow((thrown as Error).message);
    }
    // No text of a grammar has more digits, but a form a program builds may.
    expect(numberFormToDecimal({ kind: 'FLOAT', integerPart: '1'.repeat(LONGEST) })).toStrictEqual({
      unscaled: BigInt('1'.repeat(LONGEST)),
      exponent: 0,
    });
    expect(() =>
      numberFormToDecimal({ kind: 'FLOAT', integerPart: '1'.repeat(LONGEST + 1) }),
    ).toThrow(new RangeError('the form has more than 1024 digits'));
  });

  function float(grammar: NumberGrammar, text: string): FloatForm {
    const form = grammar.parse(text);
    if (form.kind !== 'FLOAT') {
      throw new Error(`${text} is no float`);
    }
    return form;
  }

  /**
   * The power of ten of the leading digit of the non-zero number `text` writes, counted from its
   * digits as a reader would: where the first digit that is not 0 stands from the point.
   */
  function leadingPower(text: string): number {
    const [mantissa = '', stated = '0'] = text.replace(/^-/u, '').split('e');
    const [whole = '', fraction = ''] = mantissa.split('.');
    const integral = whole.replace(/^0+/u, '');
    const at =
      integral.length > 0
        ? integral.length - 1
        : -1 - (fraction.length - fraction.replace(/^0+/u, '').length);
    return at + Number(stated);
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
      expect(parser.bigIntRefusal(text), text).toStrictEqual(tooLong());
      expect(parser.tryParseBigInt(text), text).toBeUndefined();
      expect(() => parser.parseBigInt(text), text).toThrow(NumberConstraintError);
      expect(
        thrownBy(() => parser.parseBigInt(text)),
        text,
      ).toMatchObject(tooLong());
    }
  });

  it('is so judged after DECIMAL and before the bounds', () => {
    const bounded = numberParser({
      ...parser.options,
      max: { unscaled: 1n, exponent: 0 },
    });
    expect(bounded.bigIntRefusal('1e128')).toStrictEqual(tooLong());
    expect(bounded.bigIntRefusal('1e127')).toStrictEqual({ constraint: 'MAX' });
    expect(bounded.bigIntRefusal('1e-128')).toMatchObject({ reason: 'DECIMAL' });
    expect(numberParser({ grammar: JSON_NUMBER_GRAMMAR }).bigIntRefusal('1e128')).toMatchObject({
      reason: 'DECIMAL',
    });
  });

  it('is so judged by no other read', () => {
    expect(parser.int64Refusal('1e128')).toStrictEqual({
      limit: 'RANGE',
      bound: 2n ** 63n - 1n,
      index: 0,
    });
    expect(parser.safeIntegerRefusal('1e128')).toStrictEqual({
      limit: 'RANGE',
      bound: 2n ** 53n - 1n,
      index: 0,
    });
    const short = numberParser({
      grammar: numberGrammar({ maxLength: 3 }),
      allowIntegralDecimals: true,
    });
    expect(short.bigIntRefusal('1e9')).toStrictEqual(tooLong(3));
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
      expect(longest.bigIntRefusal(text)).toStrictEqual(tooLong(LONGEST));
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
    ]);
    // Every figure in words, from the first of a length to the last, but those of a float.
    const prose = readme
      .slice(readme.indexOf('Every switch is off'), readme.indexOf('## Requirements'))
      .replace(/^## A float\n[^]*?(?=^## )/mu, '')
      .replace(/```[^]*?```/gu, '')
      .replace(/[\d.]*e-?\d+|256 bits|IEEE 754/gu, '');
    const figures = new Set([...prose.matchAll(/\d[\d,]*\d{2}/gu)].map(([figure]) => figure));
    expect([...figures].sort()).toEqual([
      '1,024',
      String(most),
      String(most + 1),
      '6,144',
      '6,176',
      '6,177',
      '8,192',
    ]);
    // A decimal's exponents, and the digits decimalText writes of the smallest.
    const exact = numberParser({ grammar: JSON_NUMBER_GRAMMAR });
    expect(exact.parseDecimal('1e6144')).toStrictEqual({ unscaled: 1n, exponent: 6144 });
    expect(exact.decimalRefusal('1e6145')).toStrictEqual({ limit: 'EXPONENT', bound: 6144n });
    expect(exact.decimalRefusal('1e-6177')).toStrictEqual({ limit: 'EXPONENT', bound: -6176n });
    expect(exact.parseDecimal('0e-9999')).toStrictEqual({ unscaled: 0n, exponent: -6176 });
    expect(decimalText(exact.parseDecimal('1e-6176')).replace('.', '')).toHaveLength(6177);
    expect(numberGrammar({ maxLength: LONGEST }).isValid('1'.repeat(LONGEST))).toBe(true);
    expect(() => numberGrammar({ maxLength: LONGEST + 1 })).toThrow(RangeError);
    expect(JSON_NUMBER_GRAMMAR.isValid('1'.repeat(most))).toBe(true);
    expect(JSON_NUMBER_GRAMMAR.isValid('1'.repeat(most + 1))).toBe(false);
    expect(readme).toContain(`1e${String(most)}`);
  });
});
