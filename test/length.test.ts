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
import { isLongerThan } from '../src/length.js';

/** The limit on a text's length, 128 characters unless the grammar is given another. */

const TOO_LONG = { constraint: 'MAX_TEXT_LENGTH' };

const ANY = numberGrammar({ maxTextLength: Infinity });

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
      message: `"${'1'.repeat(40)}..." has more characters than maxTextLength, 128`,
    });
    expect(thrownBy(() => parser.parseBigInt('1e128'))).toMatchObject({
      message: '"1e128" is an integer of more digits than maxTextLength, 128',
    });
    expect(new NumberConstraintError('MAX_TEXT_LENGTH', '1').message).toBe(
      '"1" has more characters than maxTextLength',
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

  it('is counted in code points, a lone surrogate being one', () => {
    expect(isLongerThan('\u{1F600}'.repeat(128), 128)).toBe(false);
    expect(isLongerThan('\u{1F600}'.repeat(129), 128)).toBe(true);
    expect(isLongerThan(`${'\u{1F600}'.repeat(127)}11`, 128)).toBe(true);
    expect(isLongerThan(`1${'\uD83D'.repeat(127)}`, 128)).toBe(false);
    expect(isLongerThan(`1${'\uDE00'.repeat(128)}`, 128)).toBe(true);
    expect(isLongerThan('', 1)).toBe(false);
    expect(isLongerThan('1'.repeat(1000), Infinity)).toBe(false);
  });

  it('is scanned, whatever the limit', () => {
    const text = `${'1'.repeat(500)},`;
    for (const grammar of [JSON_NUMBER_GRAMMAR, numberGrammar({ maxTextLength: 1 })]) {
      expect(grammar.scan(text)).toBe(500);
      expect(grammar.tryScan(text)).toBe(500);
      expect(grammar.scanRefusal(text)).toBeUndefined();
      expect(grammar.scanRefusal(`-${' '.repeat(500)}`)).toEqual({ reason: 'CHARACTER', index: 1 });
    }
  });
});

describe('maxTextLength', () => {
  it('is stated as decided', () => {
    expect(JSON_NUMBER_GRAMMAR.options.maxTextLength).toBe(128);
    expect(ANY.options.maxTextLength).toBe(Infinity);
    expect(numberGrammar({ maxTextLength: undefined as unknown as number }).options).toStrictEqual(
      JSON_NUMBER_GRAMMAR.options,
    );
  });

  it('makes no grammar where it is no integer of 1 or more, nor Infinity', () => {
    for (const limit of [0, -0, -1, -Infinity, NaN, 1.5, 0.5, 128.0001]) {
      const error = thrownBy(() => numberGrammar({ maxTextLength: limit }));
      expect(error, String(limit)).toBeInstanceOf(RangeError);
      expect(error, String(limit)).not.toBeInstanceOf(NumberConstraintError);
    }
    for (const limit of ['128', 128n, null, true, {}]) {
      expect(() => numberGrammar({ maxTextLength: limit as unknown as number })).toThrow(TypeError);
    }
    expect(numberGrammar({ maxTextLength: 1 }).isValid('1')).toBe(true);
    expect(numberGrammar({ maxTextLength: Number.MAX_VALUE }).isValid('1')).toBe(true);
  });

  it('is the limit of a parser of the grammar, and no bound raises it', () => {
    const grammar = numberGrammar({ maxTextLength: 200 });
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
    const figures = rows.map((row) => Number(row[1]));
    expect(figures.length).toBeGreaterThan(0);
    for (const figure of figures) expect(figure).toBe(JSON_NUMBER_GRAMMAR.options.maxTextLength);
    const [limit = 0] = figures;
    expect(JSON_NUMBER_GRAMMAR.isValid('1'.repeat(limit))).toBe(true);
    expect(JSON_NUMBER_GRAMMAR.isValid('1'.repeat(limit + 1))).toBe(false);
    expect(readme).toContain(`1e${String(limit)}`);
  });
});
