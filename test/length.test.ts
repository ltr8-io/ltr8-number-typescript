import { readFileSync } from 'node:fs';

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  JSON_NUMBER_GRAMMAR,
  NumberConstraintError,
  numberGrammar,
  numberParser,
  NumberSyntaxError,
  type NumberGrammar,
  type NumberParser,
} from '../src/index.js';

/** The lengths a grammar admits a text of, at most 128 unless it is given another. */

const TOO_LONG = { constraint: 'MAX_LENGTH' };

const ANY = numberGrammar({ maxLength: Infinity });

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
    ['hex float', grammar.parseHexFloat, grammar.tryParseHexFloat, grammar.hexFloatRefusal],
    ['rational', grammar.parseRational, grammar.tryParseRational, grammar.rationalRefusal],
    ['complex', grammar.parseComplex, grammar.tryParseComplex, grammar.complexRefusal],
    ['binary32', grammar.parseBinary32, grammar.tryParseBinary32, grammar.binary32Refusal],
    ['safe integer', p.parseSafeInteger, p.tryParseSafeInteger, p.safeIntegerRefusal],
    ['int64', p.parseInt64, p.tryParseInt64, p.int64Refusal],
    ['binary64', p.parseNumber, p.tryParseNumber, p.numberRefusal],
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
      expect(grammar.isBinary32(long)).toBe(false);
      expect(grammar.isHexFloat(`0x1p${long}`)).toBe(false);
      expect(grammar.isRational(`1/${long}`)).toBe(false);
      expect(grammar.isComplex(`${long}i`)).toBe(false);
    }
  });

  it('says what it is past, and quotes no more of it than any refused text', () => {
    const parser = numberParser({ grammar: JSON_NUMBER_GRAMMAR, allowIntegralDecimals: true });
    expect(thrownBy(() => parser.parseBigInt('1'.repeat(1e6)))).toMatchObject({
      message: `"${'1'.repeat(40)}..." has a length of 1000000, more than maxLength, 128`,
    });
    expect(thrownBy(() => parser.parseBigInt('1e128'))).toMatchObject({
      message: '"1e128" is an integer of more digits than maxLength, 128',
    });
    expect(thrownBy(() => JSON_NUMBER_GRAMMAR.parse('1'.repeat(129)))).toMatchObject({
      message: `"${'1'.repeat(40)}..." has a length of 129, more than maxLength, 128`,
    });
    expect(new NumberConstraintError('MAX_LENGTH', '1').message).toBe(
      '"1" has a length of 1, more than maxLength',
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

  it('is told by what String.prototype.length answers, whatever its characters', () => {
    expect(JSON_NUMBER_GRAMMAR.refusal('\u{1F600}'.repeat(64))).toMatchObject({ index: 0 });
    expect(JSON_NUMBER_GRAMMAR.refusal('\u{1F600}'.repeat(65))).toStrictEqual(TOO_LONG);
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
    expect(ANY.options.maxLength).toBe(Infinity);
    expect(numberGrammar({ maxLength: undefined as unknown as number }).options).toStrictEqual(
      JSON_NUMBER_GRAMMAR.options,
    );
  });

  it('makes no grammar where it is no integer of 1 or more, nor Infinity', () => {
    for (const limit of [0, -0, -1, -Infinity, NaN, 1.5, 0.5, 128.0001]) {
      const error = thrownBy(() => numberGrammar({ maxLength: limit }));
      expect(error, String(limit)).toBeInstanceOf(RangeError);
      expect(error, String(limit)).not.toBeInstanceOf(NumberConstraintError);
    }
    expect(thrownBy(() => numberGrammar({ maxLength: 0 }))).toMatchObject({
      message: 'maxLength must be an integer of 1 or more, or Infinity',
    });
    for (const limit of ['128', 128n, null, true, {}]) {
      expect(() => numberGrammar({ maxLength: limit as unknown as number })).toThrow(TypeError);
    }
    expect(numberGrammar({ maxLength: 1 }).isValid('1')).toBe(true);
    expect(numberGrammar({ maxLength: Number.MAX_VALUE }).isValid('1')).toBe(true);
  });

  it('has a default that a length takes the place of, and nothing raises', () => {
    expect(() => numberGrammar({ minLength: 129 })).toThrow(
      new RangeError('minLength is above maxLength, and no text is of both'),
    );
    expect(numberGrammar({ minLength: 128 }).options).toMatchObject({ maxLength: 128 });
    expect(numberGrammar({ minLength: 129, maxLength: Infinity }).isValid('1'.repeat(129))).toBe(
      true,
    );
    const grammar = numberGrammar({ minLength: 200, length: 300 });
    expect(grammar.options).not.toHaveProperty('maxLength');
    expect(grammar.isValid('1'.repeat(300))).toBe(true);
    expect(grammar.refusal('1'.repeat(301))).toStrictEqual({ constraint: 'LENGTH' });
    expect(numberGrammar({ length: 5 }).refusal('1'.repeat(129))).toStrictEqual({
      constraint: 'LENGTH',
    });
  });

  it('is the limit of a parser of the grammar, and no bound raises it', () => {
    const grammar = numberGrammar({ maxLength: 200 });
    const min = { unscaled: 10n ** 5000n, exponent: 0 };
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

describe('minLength and length', () => {
  it('refuse a text by every read, before any character of it is read', () => {
    const least = numberGrammar({ minLength: 5 });
    const one = numberGrammar({ length: 5 });
    for (const [grammar, constraint, texts] of [
      [least, 'MIN_LENGTH', ['1234', 'x', '']],
      [one, 'LENGTH', ['1234', '123456', 'x', '']],
    ] as const) {
      const unit = vi.spyOn(String.prototype, 'charCodeAt');
      for (const [name, parse, tryParse, refusal] of readsOf(grammar)) {
        for (const text of texts) {
          const answered = refusal(text);
          expect(answered, name).toStrictEqual({ constraint });
          expect(Object.isFrozen(answered), name).toBe(true);
          expect(tryParse(text), name).toBeUndefined();
          expect(unit, name).not.toHaveBeenCalled();
          expect(
            thrownBy(() => parse(text)),
            name,
          ).toMatchObject({ name: 'NumberConstraintError', constraint });
          unit.mockClear();
        }
        expect(refusal('xxxxx'), name).toStrictEqual({ reason: 'CHARACTER', index: 0 });
        unit.mockClear();
      }
      expect(grammar.isValid('1234')).toBe(false);
      expect(grammar.isValid('12345')).toBe(true);
      expect(grammar.scan('1234,')).toBe(4);
      unit.mockRestore();
    }
    expect(least.isValid('123456')).toBe(true);
  });

  it('are judged the least, the greatest, then the one', () => {
    const grammar = numberGrammar({ minLength: 3, maxLength: 7, length: 5 });
    const answers = ['12', '1234', '12345', '123456', '12345678'].map((text) =>
      grammar.refusal(text),
    );
    expect(answers).toEqual([
      { constraint: 'MIN_LENGTH' },
      { constraint: 'LENGTH' },
      undefined,
      { constraint: 'LENGTH' },
      { constraint: 'MAX_LENGTH' },
    ]);
  });

  it('are of the text alone, and not of the digits of an integer', () => {
    for (const options of [{ length: 3 }, { minLength: 3 }]) {
      const parser = numberParser({ grammar: numberGrammar(options), allowIntegralDecimals: true });
      expect(parser.parseBigInt('1e9')).toBe(10n ** 9n);
      expect(parser.parseBigInt('1.0')).toBe(1n);
      expect(parser.violation(1n)).toBeUndefined();
    }
  });

  it('are stated by the message', () => {
    for (const [options, message] of [
      [{ minLength: 5 }, '"1" has a length of 1, less than minLength, 5'],
      [{ length: 5 }, '"1" has a length of 1, not of length, 5'],
    ] as const) {
      const grammar = numberGrammar(options);
      expect(thrownBy(() => grammar.parse('1'))).toMatchObject({ message });
      expect(thrownBy(() => numberParser({ grammar }).parseInt64('1'))).toMatchObject({ message });
    }
    expect(new NumberConstraintError('LENGTH', '1').message).toBe(
      '"1" has a length of 1, not of length',
    );
  });

  it('make no grammar where they are out of range, or admit no text between them', () => {
    const error = (options: object): unknown => thrownBy(() => numberGrammar(options));
    for (const limit of [-1, 1.5, NaN, Infinity, -Infinity]) {
      for (const option of ['minLength', 'length']) {
        expect(error({ [option]: limit }), option).toBeInstanceOf(RangeError);
      }
    }
    for (const limit of ['5', 5n, null, true, {}]) {
      for (const option of ['minLength', 'length']) {
        expect(error({ [option]: limit }), option).toBeInstanceOf(TypeError);
      }
    }
    expect(error({ length: 0 })).toBeInstanceOf(RangeError);
    expect(numberGrammar({ minLength: -0 }).options.minLength).toBe(0);
    expect(numberGrammar({ minLength: 0 }).refusal('')).toEqual({ reason: 'END', index: 0 });
    for (const [options, message] of [
      [{ minLength: 6, maxLength: 5 }, 'minLength is above maxLength'],
      [{ minLength: 6, length: 5 }, 'length is below minLength'],
      [{ maxLength: 4, length: 5 }, 'length is above maxLength'],
    ] as const) {
      expect(error(options)).toBeInstanceOf(RangeError);
      expect(error(options)).toMatchObject({ message: `${message}, and no text is of both` });
    }
    expect(numberGrammar({ minLength: 5, maxLength: 5, length: 5 }).isValid('12345')).toBe(true);
  });

  it('are not stated where they are not given', () => {
    const none = { minLength: undefined, length: undefined } as unknown as object;
    expect(numberGrammar(none).options).toStrictEqual(JSON_NUMBER_GRAMMAR.options);
    expect(Object.keys(numberGrammar({ length: 5 }).options)).not.toContain('minLength');
  });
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

  it('is held to the greater of the default and a length that takes its place', () => {
    const digits = (options: object, most: number): void => {
      const grammar = numberGrammar(options);
      const { bigIntRefusal, parseBigInt } = numberParser({ grammar, allowIntegralDecimals: true });
      const text = (zeros: number): string =>
        `1e${String(zeros).padStart((grammar.options.length ?? 5) - 2, '0')}`;
      expect(parseBigInt(text(most - 1))).toBe(10n ** BigInt(most - 1));
      expect(bigIntRefusal(text(most))).toStrictEqual(TOO_LONG);
      expect(thrownBy(() => parseBigInt(text(most)))).toMatchObject({
        message: expect.stringMatching(
          new RegExp(`is an integer of more digits than maxLength, ${String(most)}$`, 'u'),
        ) as unknown,
      });
    };
    digits({ length: 5 }, 128);
    digits({ length: 300 }, 300);
    digits({ length: 5, maxLength: 9 }, 9);
    digits({ minLength: 5 }, 128);
  });

  it('is so judged by no other read', () => {
    expect(parser.int64Refusal('1e128')).toStrictEqual({ reason: 'RANGE', index: 0 });
    expect(parser.safeIntegerRefusal('1e128')).toStrictEqual({ reason: 'RANGE', index: 0 });
    expect(parser.parseNumber('1e128')).toBe(1e128);
    expect(parser.parseDecimal('1e128')).toStrictEqual({ unscaled: 1n, exponent: 128 });
  });

  it('is of any length the host holds where there is no limit', () => {
    const any = numberParser({ grammar: ANY, allowIntegralDecimals: true });
    expect(any.parseBigInt('1e5000')).toBe(10n ** 5000n);
    expect(any.bigIntRefusal('1e700000000')).toStrictEqual({ reason: 'RANGE', index: 0 });
  });
});

describe('README.md', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');

  it('states the limit the library holds', () => {
    const rows = [...readme.matchAll(/^\| .* \| +(\d+) +\| characters.*\|$/gmu)];
    const prose = [...readme.matchAll(/(\d+)\s+where\s+it\s+is\s+not\s+given/gu)];
    expect([rows.length, prose.length]).toEqual([2, 1]);
    const figures = [...rows, ...prose].map((row) => Number(row[1]));
    for (const figure of figures) expect(figure).toBe(JSON_NUMBER_GRAMMAR.options.maxLength);
    const [limit = 0] = figures;
    expect(JSON_NUMBER_GRAMMAR.isValid('1'.repeat(limit))).toBe(true);
    expect(JSON_NUMBER_GRAMMAR.isValid('1'.repeat(limit + 1))).toBe(false);
    expect(readme).toContain(`1e${String(limit)}`);
  });
});
