import { describe, expect, it } from 'vitest';
import {
  complexFormToComplex,
  JSON_NUMBER_GRAMMAR,
  numberFormToDecimal,
  numberGrammar,
  numberParser,
  NumberConstraintError,
  NumberLimitError,
  NumberSyntaxError,
  type Decimal,
  type NumberRefusal,
} from '../src/index.js';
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

const PARSER = numberParser({ grammar: ALL_ON });
const FINITE = numberParser({ grammar: ALL_ON, refuseOverflow: true });
const INTEGRAL = numberParser({ grammar: JSON_NUMBER_GRAMMAR, allowIntegralDecimals: true });
const SHORTEST = numberParser({ grammar: numberGrammar({ minLength: 20 }) });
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
  refusal: () => NumberRefusal | undefined,
  expected: NumberRefusal,
];

const SYNTAX: readonly Refused[] = [
  [
    'a grammar, CHARACTER',
    () => JSON_NUMBER_GRAMMAR.parse(`${DIGITS}${LETTERS}`),
    () => JSON_NUMBER_GRAMMAR.refusal(`${DIGITS}${LETTERS}`),
    { reason: 'CHARACTER', index: DIGITS.length },
  ],
  [
    'a grammar, END',
    () => ALL_ON.parse(`${DIGITS}.${DIGITS}e+`),
    () => ALL_ON.refusal(`${DIGITS}.${DIGITS}e+`),
    { reason: 'END', index: 2 * DIGITS.length + 3 },
  ],
  [
    'a scan from a place in a larger text',
    () => ALL_ON.scan(`${LETTERS}${DIGITS}.${LETTERS}`, LETTERS.length),
    () => ALL_ON.scanRefusal(`${LETTERS}${DIGITS}.${LETTERS}`, LETTERS.length),
    { reason: 'CHARACTER', index: LETTERS.length + DIGITS.length + 1 },
  ],
  [
    'a rational',
    () => ALL_ON.parseRational(`${DIGITS}/${LETTERS}`),
    () => ALL_ON.rationalRefusal(`${DIGITS}/${LETTERS}`),
    { reason: 'CHARACTER', index: DIGITS.length + 1 },
  ],
  [
    'a complex number',
    () => ALL_ON.parseComplex(`${DIGITS}+${LETTERS}`),
    () => ALL_ON.complexRefusal(`${DIGITS}+${LETTERS}`),
    { reason: 'CHARACTER', index: DIGITS.length + 1 },
  ],
  [
    'a safe integer, CHARACTER',
    () => PARSER.parseSafeInteger(`${DIGITS}${LETTERS}`),
    () => PARSER.safeIntegerRefusal(`${DIGITS}${LETTERS}`),
    { reason: 'CHARACTER', index: DIGITS.length },
  ],
  [
    'a safe integer, DECIMAL',
    () => PARSER.parseSafeInteger(`${DIGITS}.${DIGITS}`),
    () => PARSER.safeIntegerRefusal(`${DIGITS}.${DIGITS}`),
    { reason: 'DECIMAL', index: DIGITS.length },
  ],
  [
    'an int64, SPECIAL_VALUE',
    () => PARSER.parseInt64('-.inf'),
    () => PARSER.int64Refusal('-.inf'),
    { reason: 'SPECIAL_VALUE', index: 0 },
  ],
  [
    'a number, END',
    () => PARSER.parseNumber(`${DIGITS}e`),
    () => PARSER.numberRefusal(`${DIGITS}e`),
    { reason: 'END', index: DIGITS.length + 1 },
  ],
  [
    'a hexadecimal float, CHARACTER',
    () => PARSER.parseHexFloat(`0x${HEX}${LETTERS}`),
    () => PARSER.hexFloatRefusal(`0x${HEX}${LETTERS}`),
    { reason: 'CHARACTER', index: HEX.length + 2 },
  ],
  [
    'a hexadecimal float, END',
    () => PARSER.parseHexFloat(`0x${HEX}.${HEX}p`),
    () => PARSER.hexFloatRefusal(`0x${HEX}.${HEX}p`),
    { reason: 'END', index: 2 * HEX.length + 4 },
  ],
  [
    'a bigint, DECIMAL',
    () => PARSER.parseBigInt(`${DIGITS}.${DIGITS}`),
    () => PARSER.bigIntRefusal(`${DIGITS}.${DIGITS}`),
    { reason: 'DECIMAL', index: DIGITS.length },
  ],
  [
    'a bigint of an integral decimal, DECIMAL',
    () => INTEGRAL.parseBigInt(`${DIGITS}.${DIGITS}`),
    () => INTEGRAL.bigIntRefusal(`${DIGITS}.${DIGITS}`),
    { reason: 'DECIMAL', index: DIGITS.length },
  ],
  [
    'a decimal, CHARACTER',
    () => PARSER.parseDecimal(`${DIGITS}.${LETTERS}`),
    () => PARSER.decimalRefusal(`${DIGITS}.${LETTERS}`),
    { reason: 'CHARACTER', index: DIGITS.length + 1 },
  ],
];

const CONSTRAINT: readonly Refused[] = [
  [
    'a grammar, MIN_LENGTH',
    () => numberGrammar({ minLength: 20 }).parse(DIGITS),
    () => numberGrammar({ minLength: 20 }).refusal(DIGITS),
    { constraint: 'MIN_LENGTH', bound: 20 },
  ],
  [
    'a grammar, MAX_LENGTH',
    () => JSON_NUMBER_GRAMMAR.parse(`${DIGITS.repeat(20)}${LETTERS}`),
    () => JSON_NUMBER_GRAMMAR.refusal(`${DIGITS.repeat(20)}${LETTERS}`),
    { constraint: 'MAX_LENGTH', bound: 128 },
  ],
  [
    'a rational, MAX_LENGTH',
    () => JSON_NUMBER_GRAMMAR.parseRational(`${DIGITS.repeat(20)}/${LETTERS}`),
    () => JSON_NUMBER_GRAMMAR.rationalRefusal(`${DIGITS.repeat(20)}/${LETTERS}`),
    { constraint: 'MAX_LENGTH', bound: 128 },
  ],
  [
    'a complex number, MAX_LENGTH',
    () => JSON_NUMBER_GRAMMAR.parseComplex(`${DIGITS.repeat(20)}i`),
    () => JSON_NUMBER_GRAMMAR.complexRefusal(`${DIGITS.repeat(20)}i`),
    { constraint: 'MAX_LENGTH', bound: 128 },
  ],
  [
    'a parser, MIN_LENGTH',
    () => SHORTEST.parseInt64(DIGITS),
    () => SHORTEST.int64Refusal(DIGITS),
    { constraint: 'MIN_LENGTH', bound: 20 },
  ],
  [
    'a parser, MAX_LENGTH of the text',
    () => PARSER.parseNumber(`${DIGITS.repeat(200)}${LETTERS}`),
    () => PARSER.numberRefusal(`${DIGITS.repeat(200)}${LETTERS}`),
    { constraint: 'MAX_LENGTH', bound: 1024 },
  ],
  [
    'a bigint of an integral decimal, MAX_LENGTH of its digits',
    () => INTEGRAL.parseBigInt(`${DIGITS}e200`),
    () => INTEGRAL.bigIntRefusal(`${DIGITS}e200`),
    { constraint: 'MAX_LENGTH', bound: 128 },
  ],
  [
    'a number, REFUSE_OVERFLOW',
    () => FINITE.parseNumber(`${DIGITS}e999`),
    () => FINITE.numberRefusal(`${DIGITS}e999`),
    { constraint: 'REFUSE_OVERFLOW' },
  ],
  [
    'a binary32, REFUSE_OVERFLOW',
    () => FINITE.parseBinary32(`${DIGITS}e99`),
    () => FINITE.binary32Refusal(`${DIGITS}e99`),
    { constraint: 'REFUSE_OVERFLOW' },
  ],
  [
    'a hexadecimal binary32, REFUSE_OVERFLOW',
    () => FINITE.parseHexFloat32(`0x${HEX}p999`),
    () => FINITE.hexFloat32Refusal(`0x${HEX}p999`),
    { constraint: 'REFUSE_OVERFLOW' },
  ],
  [
    'a decimal, MIN',
    () => numberParser({ grammar: ALL_ON, min: d(1n, 9) }).parseDecimal(DIGITS),
    () => numberParser({ grammar: ALL_ON, min: d(1n, 9) }).decimalRefusal(DIGITS),
    { constraint: 'MIN' },
  ],
  [
    'a number, EXCLUSIVE_MIN',
    () => numberParser({ grammar: ALL_ON, exclusiveMin: SECRET_VALUE }).parseNumber(DIGITS),
    () => numberParser({ grammar: ALL_ON, exclusiveMin: SECRET_VALUE }).numberRefusal(DIGITS),
    { constraint: 'EXCLUSIVE_MIN' },
  ],
  [
    'a bigint, MAX',
    () => numberParser({ grammar: ALL_ON, max: d(1n) }).parseBigInt(DIGITS),
    () => numberParser({ grammar: ALL_ON, max: d(1n) }).bigIntRefusal(DIGITS),
    { constraint: 'MAX' },
  ],
  [
    'a safe integer, EXCLUSIVE_MAX',
    () => numberParser({ grammar: ALL_ON, exclusiveMax: SECRET_VALUE }).parseSafeInteger(DIGITS),
    () => numberParser({ grammar: ALL_ON, exclusiveMax: SECRET_VALUE }).safeIntegerRefusal(DIGITS),
    { constraint: 'EXCLUSIVE_MAX' },
  ],
  [
    'an int64, MULTIPLE_OF',
    () => numberParser({ grammar: ALL_ON, multipleOf: d(1n, 3) }).parseInt64(DIGITS),
    () => numberParser({ grammar: ALL_ON, multipleOf: d(1n, 3) }).int64Refusal(DIGITS),
    { constraint: 'MULTIPLE_OF' },
  ],
  [
    'a binary32, MULTIPLE_OF',
    () => numberParser({ grammar: ALL_ON, multipleOf: d(1n, 3) }).parseBinary32(DIGITS),
    () => numberParser({ grammar: ALL_ON, multipleOf: d(1n, 3) }).binary32Refusal(DIGITS),
    { constraint: 'MULTIPLE_OF' },
  ],
  [
    'a hexadecimal float, MAX',
    () => numberParser({ grammar: ALL_ON, max: d(1n) }).parseHexFloat(`0x${HEX}p0`),
    () => numberParser({ grammar: ALL_ON, max: d(1n) }).hexFloatRefusal(`0x${HEX}p0`),
    { constraint: 'MAX' },
  ],
  [
    'a hexadecimal binary32, MIN',
    () => numberParser({ grammar: ALL_ON, min: d(0n) }).parseHexFloat32(`-0x${HEX}p0`),
    () => numberParser({ grammar: ALL_ON, min: d(0n) }).hexFloat32Refusal(`-0x${HEX}p0`),
    { constraint: 'MIN' },
  ],
];

const LIMIT: readonly Refused[] = [
  [
    'a safe integer, RANGE',
    () => PARSER.parseSafeInteger(DIGITS.repeat(3)),
    () => PARSER.safeIntegerRefusal(DIGITS.repeat(3)),
    { limit: 'RANGE', bound: 2n ** 53n - 1n, index: 0 },
  ],
  [
    'an int64, RANGE',
    () => PARSER.parseInt64(`-${DIGITS.repeat(3)}`),
    () => PARSER.int64Refusal(`-${DIGITS.repeat(3)}`),
    { limit: 'RANGE', bound: -(2n ** 63n), index: 0 },
  ],
  [
    'a decimal, EXPONENT',
    () => PARSER.parseDecimal(`${DIGITS}e-${DIGITS}`),
    () => PARSER.decimalRefusal(`${DIGITS}e-${DIGITS}`),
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
    const constraints = new Set([
      new NumberConstraintError('MAX_LENGTH', 128).message,
      new NumberConstraintError('MAX_LENGTH', 128, 'DIGITS').message,
      new NumberConstraintError('MAX_LENGTH', 1024).message,
      new NumberConstraintError('MAX_LENGTH', 1024, 'DIGITS').message,
      new NumberConstraintError('REFUSE_OVERFLOW').message,
    ]);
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
          expect(constraints).toContain(error.message);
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
