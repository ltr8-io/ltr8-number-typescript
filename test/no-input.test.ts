import { describe, expect, it } from 'vitest';
import {
  complexFormToComplex,
  JSON_NUMBER_GRAMMAR,
  numberFormToDecimal,
  numberGrammar,
  NumberConstraintError,
  NumberLimitError,
  NumberSyntaxError,
  type Decimal,
} from '../src/index.js';
import { type Refused as Answer, readsOf, refusalOf } from './support.js';
import { ALL_ON, fuzz, seeded } from './grammars.js';

/**
 * A refusal holds nothing of the input: no character of the text, no quotation, no value it
 * writes, no field made of it and no cause. What it says is its reason and its index, the option
 * that refused it and the bound of one on a length, or the limit it is past and that limit's
 * bound, and a caller that would show the text has it.
 */

/** Letters and digits that no word of a message holds, three of them in a row. */
const LETTERS = 'Zq7Wv3KxPm9';
/** Digits, which a `number` is made of, that no index or bound a message states holds. */
const DIGITS = '94673502';
/** Hexadecimal digits, which a hexadecimal float is made of. */
const HEX = '7Fe3Bd9cA4';

/** Every piece of three characters of each secret, which no message or field may hold. */
const PIECES = [LETTERS, DIGITS, HEX].flatMap((secret) =>
  Array.from({ length: secret.length - 2 }, (_, i) => secret.slice(i, i + 3)),
);

/** The decimal `unscaled` times ten to the `exponent`. */
const d = (unscaled: bigint, exponent = 0): Decimal => ({ unscaled, exponent });

const PARSER = readsOf(ALL_ON);
const FINITE = readsOf(ALL_ON, { refuseOverflow: true });
const INTEGRAL = readsOf(JSON_NUMBER_GRAMMAR, { allowIntegralDecimals: true });
const SHORTEST = readsOf(numberGrammar({ minLength: 20 }));
const SECRET_VALUE = d(BigInt(DIGITS));

function thrown(read: () => unknown): Error {
  try {
    read();
  } catch (caught) {
    if (caught instanceof Error) return caught;
  }
  throw new Error('nothing thrown');
}

/** Each string an error says: its message, each own field's value and those of its causes. */
function saidBy(error: Error): string[] {
  const said = [error.message, ...Object.values(error).map(String)];
  if ('cause' in error) {
    said.push(String(error.cause));
    if (error.cause instanceof Error) said.push(...saidBy(error.cause));
  }
  return said;
}

function holdsNoPiece(said: readonly string[]): void {
  for (const text of said) {
    for (const piece of PIECES) expect(text).not.toContain(piece);
  }
}

/** A refusal: the call that throws it, the call that answers it as data, and what it is. */
type Refused = readonly [
  name: string,
  parse: () => unknown,
  refusal: () => Answer | undefined,
  expected: Answer,
];

const SYNTAX: readonly Refused[] = [
  [
    'a grammar, CHARACTER',
    () => JSON_NUMBER_GRAMMAR.parse(`${DIGITS}${LETTERS}`),
    () => refusalOf(JSON_NUMBER_GRAMMAR.parse, `${DIGITS}${LETTERS}`),
    { reason: 'CHARACTER', index: DIGITS.length },
  ],
  [
    'a grammar, END',
    () => ALL_ON.parse(`${DIGITS}.${DIGITS}e+`),
    () => refusalOf(ALL_ON.parse, `${DIGITS}.${DIGITS}e+`),
    { reason: 'END', index: 2 * DIGITS.length + 3 },
  ],
  [
    'a scan from a place in a larger text',
    () => ALL_ON.scan(`${LETTERS}${DIGITS}.${LETTERS}`, LETTERS.length),
    () => refusalOf(ALL_ON.scan, `${LETTERS}${DIGITS}.${LETTERS}`, LETTERS.length),
    { reason: 'CHARACTER', index: LETTERS.length + DIGITS.length + 1 },
  ],
  [
    'a rational',
    () => ALL_ON.parseRational(`${DIGITS}/${LETTERS}`),
    () => refusalOf(ALL_ON.parseRational, `${DIGITS}/${LETTERS}`),
    { reason: 'CHARACTER', index: DIGITS.length + 1 },
  ],
  [
    'a complex number',
    () => ALL_ON.parseComplex(`${DIGITS}+${LETTERS}`),
    () => refusalOf(ALL_ON.parseComplex, `${DIGITS}+${LETTERS}`),
    { reason: 'CHARACTER', index: DIGITS.length + 1 },
  ],
  [
    'a safe integer, CHARACTER',
    () => PARSER.parseSafeInteger(`${DIGITS}${LETTERS}`),
    () => refusalOf(PARSER.parseSafeInteger, `${DIGITS}${LETTERS}`),
    { reason: 'CHARACTER', index: DIGITS.length },
  ],
  [
    'a safe integer, DECIMAL',
    () => PARSER.parseSafeInteger(`${DIGITS}.${DIGITS}`),
    () => refusalOf(PARSER.parseSafeInteger, `${DIGITS}.${DIGITS}`),
    { reason: 'DECIMAL', index: DIGITS.length },
  ],
  [
    'an int64, SPECIAL_VALUE',
    () => PARSER.parseInt64('-.inf'),
    () => refusalOf(PARSER.parseInt64, '-.inf'),
    { reason: 'SPECIAL_VALUE', index: 0 },
  ],
  [
    'a number, END',
    () => PARSER.parseNumber(`${DIGITS}e`),
    () => refusalOf(PARSER.parseNumber, `${DIGITS}e`),
    { reason: 'END', index: DIGITS.length + 1 },
  ],
  [
    'a hexadecimal float, CHARACTER',
    () => PARSER.parseHexFloat(`0x${HEX}${LETTERS}`),
    () => refusalOf(PARSER.parseHexFloat, `0x${HEX}${LETTERS}`),
    { reason: 'CHARACTER', index: HEX.length + 2 },
  ],
  [
    'a hexadecimal float, END',
    () => PARSER.parseHexFloat(`0x${HEX}.${HEX}p`),
    () => refusalOf(PARSER.parseHexFloat, `0x${HEX}.${HEX}p`),
    { reason: 'END', index: 2 * HEX.length + 4 },
  ],
  [
    'a bigint, DECIMAL',
    () => PARSER.parseBigInt(`${DIGITS}.${DIGITS}`),
    () => refusalOf(PARSER.parseBigInt, `${DIGITS}.${DIGITS}`),
    { reason: 'DECIMAL', index: DIGITS.length },
  ],
  [
    'a bigint of an integral decimal, DECIMAL',
    () => INTEGRAL.parseBigInt(`${DIGITS}.${DIGITS}`),
    () => refusalOf(INTEGRAL.parseBigInt, `${DIGITS}.${DIGITS}`),
    { reason: 'DECIMAL', index: DIGITS.length },
  ],
  [
    'a decimal, CHARACTER',
    () => PARSER.parseDecimal(`${DIGITS}.${LETTERS}`),
    () => refusalOf(PARSER.parseDecimal, `${DIGITS}.${LETTERS}`),
    { reason: 'CHARACTER', index: DIGITS.length + 1 },
  ],
];

const CONSTRAINT: readonly Refused[] = [
  [
    'a grammar, MIN_LENGTH',
    () => numberGrammar({ minLength: 20 }).parse(DIGITS),
    () => refusalOf(numberGrammar({ minLength: 20 }).parse, DIGITS),
    { constraint: 'MIN_LENGTH', bound: 20, count: DIGITS.length },
  ],
  [
    'a grammar, MAX_LENGTH',
    () => JSON_NUMBER_GRAMMAR.parse(`${DIGITS.repeat(20)}${LETTERS}`),
    () => refusalOf(JSON_NUMBER_GRAMMAR.parse, `${DIGITS.repeat(20)}${LETTERS}`),
    { constraint: 'MAX_LENGTH', bound: 128, count: 171 },
  ],
  [
    'a rational, MAX_LENGTH',
    () => JSON_NUMBER_GRAMMAR.parseRational(`${DIGITS.repeat(20)}/${LETTERS}`),
    () => refusalOf(JSON_NUMBER_GRAMMAR.parseRational, `${DIGITS.repeat(20)}/${LETTERS}`),
    { constraint: 'MAX_LENGTH', bound: 128, count: 172 },
  ],
  [
    'a complex number, MAX_LENGTH',
    () => JSON_NUMBER_GRAMMAR.parseComplex(`${DIGITS.repeat(20)}i`),
    () => refusalOf(JSON_NUMBER_GRAMMAR.parseComplex, `${DIGITS.repeat(20)}i`),
    { constraint: 'MAX_LENGTH', bound: 128, count: 161 },
  ],
  [
    'a format, MIN_LENGTH',
    () => SHORTEST.parseInt64(DIGITS),
    () => refusalOf(SHORTEST.parseInt64, DIGITS),
    { constraint: 'MIN_LENGTH', bound: 20, count: DIGITS.length },
  ],
  [
    'a format, MAX_LENGTH of the text',
    () => PARSER.parseNumber(`${DIGITS.repeat(200)}${LETTERS}`),
    () => refusalOf(PARSER.parseNumber, `${DIGITS.repeat(200)}${LETTERS}`),
    { constraint: 'MAX_LENGTH', bound: 1024, count: 1611 },
  ],
  [
    'a bigint of an integral decimal, MAX_LENGTH of its digits',
    () => INTEGRAL.parseBigInt(`${DIGITS}e200`),
    () => refusalOf(INTEGRAL.parseBigInt, `${DIGITS}e200`),
    { constraint: 'MAX_LENGTH', bound: 128 },
  ],
  [
    'a number, REFUSE_OVERFLOW',
    () => FINITE.parseNumber(`${DIGITS}e999`),
    () => refusalOf(FINITE.parseNumber, `${DIGITS}e999`),
    { constraint: 'REFUSE_OVERFLOW' },
  ],
  [
    'a binary32, REFUSE_OVERFLOW',
    () => FINITE.parseBinary32(`${DIGITS}e99`),
    () => refusalOf(FINITE.parseBinary32, `${DIGITS}e99`),
    { constraint: 'REFUSE_OVERFLOW' },
  ],
  [
    'a hexadecimal binary32, REFUSE_OVERFLOW',
    () => FINITE.parseHexFloat32(`0x${HEX}p999`),
    () => refusalOf(FINITE.parseHexFloat32, `0x${HEX}p999`),
    { constraint: 'REFUSE_OVERFLOW' },
  ],
  [
    'a decimal, MIN',
    () => readsOf(ALL_ON, { min: d(1n, 9) }).parseDecimal(DIGITS),
    () => refusalOf(readsOf(ALL_ON, { min: d(1n, 9) }).parseDecimal, DIGITS),
    { constraint: 'MIN' },
  ],
  [
    'a number, EXCLUSIVE_MIN',
    () => readsOf(ALL_ON, { exclusiveMin: SECRET_VALUE }).parseNumber(DIGITS),
    () => refusalOf(readsOf(ALL_ON, { exclusiveMin: SECRET_VALUE }).parseNumber, DIGITS),
    { constraint: 'EXCLUSIVE_MIN' },
  ],
  [
    'a bigint, MAX',
    () => readsOf(ALL_ON, { max: d(1n) }).parseBigInt(DIGITS),
    () => refusalOf(readsOf(ALL_ON, { max: d(1n) }).parseBigInt, DIGITS),
    { constraint: 'MAX' },
  ],
  [
    'a safe integer, EXCLUSIVE_MAX',
    () => readsOf(ALL_ON, { exclusiveMax: SECRET_VALUE }).parseSafeInteger(DIGITS),
    () => refusalOf(readsOf(ALL_ON, { exclusiveMax: SECRET_VALUE }).parseSafeInteger, DIGITS),
    { constraint: 'EXCLUSIVE_MAX' },
  ],
  [
    'an int64, MULTIPLE_OF',
    () => readsOf(ALL_ON, { multipleOf: d(1n, 3) }).parseInt64(DIGITS),
    () => refusalOf(readsOf(ALL_ON, { multipleOf: d(1n, 3) }).parseInt64, DIGITS),
    { constraint: 'MULTIPLE_OF' },
  ],
  [
    'a binary32, MULTIPLE_OF',
    () => readsOf(ALL_ON, { multipleOf: d(1n, 3) }).parseBinary32(DIGITS),
    () => refusalOf(readsOf(ALL_ON, { multipleOf: d(1n, 3) }).parseBinary32, DIGITS),
    { constraint: 'MULTIPLE_OF' },
  ],
  [
    'a hexadecimal float, MAX',
    () => readsOf(ALL_ON, { max: d(1n) }).parseHexFloat(`0x${HEX}p0`),
    () => refusalOf(readsOf(ALL_ON, { max: d(1n) }).parseHexFloat, `0x${HEX}p0`),
    { constraint: 'MAX' },
  ],
  [
    'a hexadecimal binary32, MIN',
    () => readsOf(ALL_ON, { min: d(0n) }).parseHexFloat32(`-0x${HEX}p0`),
    () => refusalOf(readsOf(ALL_ON, { min: d(0n) }).parseHexFloat32, `-0x${HEX}p0`),
    { constraint: 'MIN' },
  ],
];

const LIMIT: readonly Refused[] = [
  [
    'a safe integer, RANGE',
    () => PARSER.parseSafeInteger(DIGITS.repeat(3)),
    () => refusalOf(PARSER.parseSafeInteger, DIGITS.repeat(3)),
    { limit: 'RANGE', bound: 2n ** 53n - 1n, index: 0 },
  ],
  [
    'an int64, RANGE',
    () => PARSER.parseInt64(`-${DIGITS.repeat(3)}`),
    () => refusalOf(PARSER.parseInt64, `-${DIGITS.repeat(3)}`),
    { limit: 'RANGE', bound: -(2n ** 63n), index: 0 },
  ],
  [
    'a decimal, EXPONENT',
    () => PARSER.parseDecimal(`${DIGITS}e-${DIGITS}`),
    () => refusalOf(PARSER.parseDecimal, `${DIGITS}e-${DIGITS}`),
    { limit: 'EXPONENT', bound: -6176n },
  ],
];

describe('a refusal of a text', () => {
  it.each(SYNTAX)('of %s says its reason and index, and nothing of the text', (...refused) => {
    const [, parse, refusal, expected] = refused;
    const error = thrown(parse);
    expect(error).toBeInstanceOf(NumberSyntaxError);
    expect(error).toMatchObject(expected);
    expect(Object.keys(error).sort()).toEqual(['index', 'name', 'reason']);
    expect('cause' in error).toBe(false);
    holdsNoPiece(saidBy(error));
    const data = refusal();
    expect(data).toStrictEqual(expected);
    expect(Object.keys(data ?? {}).sort()).toEqual(['index', 'reason']);
    holdsNoPiece(Object.values(data ?? {}).map(String));
  });

  it.each(CONSTRAINT)('of %s names the option, and nothing of the text', (...refused) => {
    const [, parse, refusal, expected] = refused;
    const error = thrown(parse);
    expect(error).toBeInstanceOf(NumberConstraintError);
    expect(error).toMatchObject(expected);
    expect(Object.keys(error).sort()).toEqual(['name', ...Object.keys(expected)].sort());
    expect('cause' in error).toBe(false);
    holdsNoPiece(saidBy(error));
    const data = refusal();
    expect(data).toStrictEqual(expected);
    holdsNoPiece(Object.values(data ?? {}).map(String));
  });

  it.each(LIMIT)('of %s names the limit and its bound, and nothing of the text', (...refused) => {
    const [, parse, refusal, expected] = refused;
    const error = thrown(parse);
    expect(error).toBeInstanceOf(NumberLimitError);
    expect(error).toMatchObject(expected);
    expect(Object.keys(error).sort()).toEqual(['name', ...Object.keys(expected)].sort());
    expect('cause' in error).toBe(false);
    holdsNoPiece(saidBy(error));
    const data = refusal();
    expect(data).toStrictEqual(expected);
    holdsNoPiece(Object.values(data ?? {}).map(String));
  });

  it('is said in the words of the refusal alone, whatever the text', () => {
    const random = seeded(17);
    const reads = [
      ALL_ON.parse,
      ALL_ON.parseRational,
      ALL_ON.parseComplex,
      JSON_NUMBER_GRAMMAR.parse,
      PARSER.parseSafeInteger,
      PARSER.parseHexFloat,
      FINITE.parseBinary32,
      INTEGRAL.parseBigInt,
      PARSER.parseDecimal,
    ];
    let refused = 0;
    for (let n = 0; n < 3000; n++) {
      const text = fuzz(random) + String.fromCharCode(Math.floor(random() * 0x10000));
      for (const read of reads) {
        let error: unknown;
        try {
          read(text);
        } catch (caught) {
          error = caught;
        }
        if (error instanceof NumberSyntaxError) {
          refused++;
          expect(error.message).toBe(new NumberSyntaxError(error.reason, error.index).message);
        } else if (error instanceof NumberConstraintError) {
          refused++;
          expect(['MAX_LENGTH', 'REFUSE_OVERFLOW']).toContain(error.constraint);
          expect(error.message).toBe(
            new NumberConstraintError(error.constraint, error.bound, error.count).message,
          );
        } else if (error instanceof NumberLimitError) {
          refused++;
          expect(error.message).toBe(
            new NumberLimitError(error.limit, error.bound, error.index).message,
          );
        } else {
          expect(error).toBeUndefined();
        }
      }
    }
    expect(refused).toBeGreaterThan(10_000);
  });
});

describe('an error of a value that cannot be written out', () => {
  const calls: readonly (readonly [string, () => unknown])[] = [
    [
      'numberFormToDecimal',
      () =>
        numberFormToDecimal({ kind: 'FLOAT', integerPart: DIGITS, exponent: { digits: DIGITS } }),
    ],
    [
      'complexFormToComplex',
      () => complexFormToComplex(ALL_ON.parseComplex(`${DIGITS}e${DIGITS}i`)),
    ],
    [
      'complexFormToComplex of a magnitude that is none',
      () => complexFormToComplex({ realMagnitude: `${DIGITS}${LETTERS}`, imaginaryMagnitude: '1' }),
    ],
  ];

  it.each(calls)('of %s holds nothing of the form', (_name, call) => {
    const error = thrown(call);
    expect(error).toBeInstanceOf(RangeError);
    expect('cause' in error).toBe(false);
    holdsNoPiece(saidBy(error));
  });
});
