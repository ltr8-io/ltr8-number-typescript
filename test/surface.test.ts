import { describe, expect, it } from 'vitest';
import * as library from '../src/index.js';

/**
 * What the library publishes, exactly: a name that is not listed here is no promise to a caller.
 */
describe('the surface of the library', () => {
  it('is the names listed here and no other', () => {
    expect(Object.keys(library).sort()).toEqual(
      [
        // The grammar.
        'JSON_NUMBER_GRAMMAR',
        'numberGrammar',
        // A format of each type, its standard format, and what its reads and writes refuse with.
        'integerFormat',
        'STANDARD_INTEGER_FORMAT',
        'INTEGER_READ_REFUSAL',
        'INTEGER_WRITE_REFUSAL',
        'decimalFormat',
        'STANDARD_DECIMAL_FORMAT',
        'DECIMAL_READ_REFUSAL',
        'DECIMAL_WRITE_REFUSAL',
        // An exact decimal written to places.
        'decimalWriter',
        'floatFormat',
        'STANDARD_FLOAT_FORMAT',
        'FLOAT_READ_REFUSAL',
        'FLOAT_WRITE_REFUSAL',
        'rationalFormat',
        'STANDARD_RATIONAL_FORMAT',
        'RATIONAL_READ_REFUSAL',
        'RATIONAL_WRITE_REFUSAL',
        'complexFormat',
        'STANDARD_COMPLEX_FORMAT',
        'COMPLEX_READ_REFUSAL',
        'COMPLEX_WRITE_REFUSAL',
        // Options that cannot hold together.
        'numberOptionViolations',
        // Why a text, or the value it writes, was refused.
        'NumberConstraintError',
        'NumberLimitError',
        'NumberSyntaxError',
        'NumberTextError',
        'isNumberParserError',
        // What a form's value is, and a number written back.
        'floatText',
        'numberFormToBigInt',
        'numberFormToDecimal',
        'numberFormToNumber',
        // The exact values the host has no type for.
        'compareDecimals',
        'decimalText',
        'compareRationals',
        'rational',
        'rationalFormToRational',
        'rationalText',
        'complexFormToComplex',
        // An exact value as another of the host's kinds of number.
        'bigintToSafeInteger',
        'decimalFromBigInt',
        'decimalFromNumber',
        'decimalToNumber',
      ].sort(),
    );
  });

  it('is, of a grammar, the entry points listed here and no other', () => {
    expect(Object.keys(library.JSON_NUMBER_GRAMMAR).sort()).toEqual(
      [
        'options',
        // A number in full: its form, or nothing, and whether.
        'parse',
        'tryParse',
        'isValid',
        // A number out of a larger text.
        'scan',
        'tryScan',
        // Whether a text is a hexadecimal float, and the two forms beside a number.
        'isHexFloat',
        'parseRational',
        'tryParseRational',
        'isRational',
        'parseComplex',
        'tryParseComplex',
        'isComplex',
      ].sort(),
    );
  });

  // Every format reads its value, its value or nothing, a string's range, and whether; and
  // writes its value, a string, and whether.
  const COMMON = [
    'options',
    'read',
    'tryRead',
    'readString',
    'tryReadString',
    'isValid',
    'write',
    'writeString',
    'isWritable',
    'isWritableString',
  ];

  it.each([
    [
      'an integer format',
      library.integerFormat(),
      [
        'readInt64',
        'tryReadInt64',
        'readUint64',
        'tryReadUint64',
        'readSafeInteger',
        'tryReadSafeInteger',
        'writeSafeInteger',
        'isWritableSafeInteger',
      ],
    ],
    ['a decimal format', library.decimalFormat(), []],
    [
      'a float format',
      library.floatFormat(),
      ['readHexFloat', 'tryReadHexFloat', 'isValidHexFloat'],
    ],
    [
      'a rational format',
      library.rationalFormat(),
      ['readValue', 'tryReadValue', 'writeParts', 'isWritableParts'],
    ],
    [
      'a complex format',
      library.complexFormat(),
      ['readValue', 'tryReadValue', 'writeParts', 'isWritableParts'],
    ],
  ] as const)('is, of %s, the entry points listed here and no other', (_, format, own) => {
    expect(Object.keys(format).sort()).toEqual([...COMMON, ...own].sort());
    expect(Object.isFrozen(format)).toBe(true);
  });

  it.each([
    [
      'INTEGER_READ_REFUSAL',
      library.INTEGER_READ_REFUSAL,
      ['syntax', 'length', 'size', 'bound', 'limit'],
    ],
    ['INTEGER_WRITE_REFUSAL', library.INTEGER_WRITE_REFUSAL, ['syntax', 'length', 'size', 'bound']],
    ['DECIMAL_READ_REFUSAL', library.DECIMAL_READ_REFUSAL, ['syntax', 'length', 'bound', 'limit']],
    [
      'DECIMAL_WRITE_REFUSAL',
      library.DECIMAL_WRITE_REFUSAL,
      ['syntax', 'length', 'bound', 'limit'],
    ],
    ['FLOAT_READ_REFUSAL', library.FLOAT_READ_REFUSAL, ['syntax', 'length', 'bound', 'constraint']],
    [
      'FLOAT_WRITE_REFUSAL',
      library.FLOAT_WRITE_REFUSAL,
      ['syntax', 'length', 'bound', 'constraint', 'unwritable'],
    ],
    ['RATIONAL_READ_REFUSAL', library.RATIONAL_READ_REFUSAL, ['syntax', 'length']],
    ['RATIONAL_WRITE_REFUSAL', library.RATIONAL_WRITE_REFUSAL, ['syntax', 'length']],
    ['COMPLEX_READ_REFUSAL', library.COMPLEX_READ_REFUSAL, ['syntax', 'length', 'limit']],
    ['COMPLEX_WRITE_REFUSAL', library.COMPLEX_WRITE_REFUSAL, ['syntax', 'length', 'limit']],
  ] as const)('is, of %s, the methods listed here and no other', (_, refusal, methods) => {
    expect(Object.keys(refusal).sort()).toEqual([...methods].sort());
    expect(Object.isFrozen(refusal)).toBe(true);
  });
});
