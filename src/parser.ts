import {
  constraintsOf,
  judge,
  judgeSpecial,
  numberOptionViolations,
  settledBounds,
  type Constraints,
  type NumberConstraintOptions,
} from './constraints.js';
import type { Decimal } from './decimal.js';
import {
  NumberConstraintError,
  NumberSyntaxError,
  type NumberConstraint,
  type NumberConstraintRefusal,
  type NumberRefusal,
  type NumberSyntaxReason,
  type NumberSyntaxRefusal,
} from './errors.js';
import { exactOf, writtenOf } from './exact.js';
import type { FloatForm, NumberForm } from './forms.js';
import { settingsOf, type NumberGrammar, type Settings } from './grammar.js';
import { brokenLength, limitOf, LONGEST } from './length.js';
import { decimalFromNumber } from './narrowing.js';
import { MATCH, number, numberForm, refusal } from './scanner.js';
import {
  floatDigits,
  MAX_DECIMAL_EXPONENT,
  MIN_DECIMAL_EXPONENT,
  numberFormToBigInt,
  numberFormToDecimal,
  numberFormToNumber,
  writtenForm,
} from './values.js';

/**
 * The options of a number parser:
 *
 * - `grammar`: the grammar whose `number` the parser reads, one `numberGrammar` made. Its
 *   lengths are the parser's too.
 * - `allowIntegralDecimals`: whether a read of an integer takes a decimal whose value is an
 *   integer, `1.0` or `1e3`, refusing `1.5` still. Off unless given as `true`, and then every
 *   decimal is refused as an integer, whatever its value.
 * - `min`, `exclusiveMin`, `max`, `exclusiveMax` and `multipleOf`: the values admitted, each an
 *   exact decimal ({@link NumberConstraintOptions}).
 */
export interface NumberParserOptions extends NumberConstraintOptions {
  readonly grammar: NumberGrammar;
  readonly allowIntegralDecimals?: boolean;
}

/**
 * Reads a `number` of its grammar straight to a value: a `number` that is an integer exactly, a
 * `bigint` of 64 bits, a `number` that is the nearest binary64, a `bigint` of any size, or a
 * {@link Decimal}. A radix prefix and separators read to the value they spell. Nothing is lost
 * silently: a read refuses what its target does not hold.
 *
 * | Read | Answers | Refuses |
 * |---|---|---|
 * | `parseSafeInteger` | the integer, a radix's included, as a `number` that is it exactly | `RANGE` outside -(2^53 - 1) to 2^53 - 1; `SPECIAL_VALUE`; `DECIMAL` for any decimal, or, with `allowIntegralDecimals`, one whose value is not an integer |
 * | `parseInt64` | the integer, a radix's included, as a `bigint` | `RANGE` outside -2^63 to 2^63 - 1; `SPECIAL_VALUE`; `DECIMAL` as `parseSafeInteger` |
 * | `parseNumber` | the binary64 nearest the value; a special value as what it says; `-0` and `-0.0` as `-0` | `RANGE` where the value rounds to an infinity |
 * | `parseBigInt` | the integer, a radix's included, exactly | `SPECIAL_VALUE`; `DECIMAL` as `parseSafeInteger`; the constraint `MAX_LENGTH` where a decimal is an integer of more digits than the limit |
 * | `parseDecimal` | the value exactly, with its digits as written (`1.50` is 150 and -2, `1e3` is 1 and 3); an integer, of any radix, with exponent 0 | `SPECIAL_VALUE`; `RANGE` where the exponent is outside -(2^31 - 1) to 2^31, a zero's included |
 *
 * Rounding to the nearest binary64 is accepted, to zero included: `1e-400` reads as `0` and
 * `-1e-400` as `-0`. With `allowIntegralDecimals`, `1.0`, `1e3` and `100e-2` read as integers;
 * the value is judged on its digits with the point moved by the exponent, so a zero with any
 * exponent is 0. A decimal's exponent is held to the scale every port of this library holds one
 * to, the count of its fraction digits less its exponent in 32 bits, so that the ports refuse
 * the same texts.
 *
 * **The length.** A text shorter than the grammar's `minLength`, or longer than its `maxLength`,
 * 128 unless the grammar was given another, is refused by every read for the constraint
 * `MIN_LENGTH` or `MAX_LENGTH`, judged in that order and before any character is read. The two are
 * of the text and not of the value, but that `parseBigInt` holds `maxLength` on the digits of an
 * integer it reads from a decimal too, those the exponent adds among them, before the integer is
 * made: by default `1e127` is read and `1e128` refused. It is judged after `DECIMAL` and before the
 * bounds, which raise no limit.
 *
 * **The constraints.** A value its target holds is then judged against the lower bound, `min` or
 * `exclusiveMin`, the upper, `max` or `exclusiveMax`, and then `multipleOf`, and is refused for
 * the first it breaks. Each judges the exact value the text writes, whatever the target, so the
 * five reads of one text agree on every verdict, and a value is a multiple where the division is
 * exact: `0.3` of `0.1`, `-7.5` of `2.5`. A `parseNumber` is so judged on its text and not on
 * the binary64 it answers: `0.1` is admitted under a `max` of 0.1 and is a multiple of 0.1,
 * though the binary64 nearest it is above 0.1 and no multiple of it, and `0.10000000000000001`,
 * which rounds to the same binary64, is refused. A value admitted under an exclusive bound may
 * so round onto it: `1e-400` under an `exclusiveMin` of 0 reads as `0`. `.nan` breaks every
 * bound, `.inf` every upper bound and `-.inf` every lower, and none is a multiple. A text the
 * read cannot take is refused for that first, with its reason: `1.5` read as an integer is
 * `DECIMAL` whatever the bounds.
 *
 * No read multiplies out an exponent that makes an integer longer than its limit, so
 * `1e100000000` costs what `1e1` does.
 *
 * Each `parse...` answers the value, or throws a {@link NumberSyntaxError} with the reason and
 * the index, a {@link NumberConstraintError} naming the option that refuses the value, and a
 * `TypeError` for an argument that is not a string. Each `tryParse...` answers the value or
 * `undefined`, and throws nothing: an argument that is not a string is refused as any other.
 *
 * Each `...Refusal` answers why and where its `parse...` would refuse the text, as data and
 * without an error made, or `undefined` where the `parse...` would answer a value: the reason
 * and the index of the {@link NumberSyntaxError}, whether the grammar refuses the text
 * (`CHARACTER`, `END`) or the target its value (`DECIMAL`, `SPECIAL_VALUE`, `RANGE`), or the
 * constraint of the {@link NumberConstraintError}, broken by the text's length or by the value.
 * `'reason' in refusal` tells the two apart.
 * It is named as its `parse...` is, less the `parse`: `int64Refusal` beside `parseInt64`. The
 * answer is frozen. It is the one read its `parse...` makes, so it costs what that costs, and
 * it throws a `TypeError` for an argument that is not a string.
 *
 * It is frozen, holds no state, and its reads may be called apart from it.
 */
export interface NumberParser {
  /**
   * The grammar read by, `allowIntegralDecimals` as decided, and each bound present only where
   * it was set, as a frozen copy; frozen.
   */
  readonly options: Readonly<NumberParserOptions & { readonly allowIntegralDecimals: boolean }>;

  /** The integer `text` names, as a `number` that is it exactly. */
  readonly parseSafeInteger: (text: string) => number;
  /** The integer `text` names, as a `number` that is it exactly, or `undefined`. */
  readonly tryParseSafeInteger: (text: string) => number | undefined;
  /**
   * Why and where {@link parseSafeInteger} would refuse `text`, or `undefined` where it would not.
   */
  readonly safeIntegerRefusal: (text: string) => NumberRefusal | undefined;

  /** The integer `text` names, of -2^63 to 2^63 - 1. */
  readonly parseInt64: (text: string) => bigint;
  /** The integer `text` names, of -2^63 to 2^63 - 1, or `undefined`. */
  readonly tryParseInt64: (text: string) => bigint | undefined;
  /** Why and where {@link parseInt64} would refuse `text`, or `undefined` where it would not. */
  readonly int64Refusal: (text: string) => NumberRefusal | undefined;

  /** The binary64 nearest the value `text` names. */
  readonly parseNumber: (text: string) => number;
  /** The binary64 nearest the value `text` names, or `undefined`. */
  readonly tryParseNumber: (text: string) => number | undefined;
  /** Why and where {@link parseNumber} would refuse `text`, or `undefined` where it would not. */
  readonly numberRefusal: (text: string) => NumberRefusal | undefined;

  /** The integer `text` names, exactly. */
  readonly parseBigInt: (text: string) => bigint;
  /** The integer `text` names, exactly, or `undefined`. */
  readonly tryParseBigInt: (text: string) => bigint | undefined;
  /** Why and where {@link parseBigInt} would refuse `text`, or `undefined` where it would not. */
  readonly bigIntRefusal: (text: string) => NumberRefusal | undefined;

  /** The decimal `text` names, exactly, with its digits as written. */
  readonly parseDecimal: (text: string) => Decimal;
  /** The decimal `text` names, exactly, with its digits as written, or `undefined`. */
  readonly tryParseDecimal: (text: string) => Decimal | undefined;
  /** Why and where {@link parseDecimal} would refuse `text`, or `undefined` where it would not. */
  readonly decimalRefusal: (text: string) => NumberRefusal | undefined;

  /**
   * The first option `value` breaks, or `undefined` where every one admits it: the question a
   * read asks of the value its text writes, asked of a value already held.
   *
   * A `bigint` and a decimal are judged as the numbers they are. A `number` is judged as the
   * value its bits hold exactly, which is not the decimal it was written as: `0.1` is above a
   * `max` of 0.1. `NaN` and the infinities are judged as `.nan` and `.inf` are.
   * The lengths are of a text and are never answered. No text reaches a value the host cannot
   * divide, but a `bigint` of the caller's own may: under a `multipleOf`, one of some 314,500
   * digits makes JavaScriptCore throw its own error.
   *
   * @throws TypeError if `value` is not a `number`, a `bigint` or a decimal
   */
  readonly violation: (value: number | bigint | Decimal) => NumberConstraint | undefined;
}

/**
 * A read's refusal, held as a value so that a `tryParse...` builds no error: the data a
 * `...Refusal` answers, and what the error of a `parse...` is made from.
 */
type Refused = NumberRefusal;

/** What a parser reads by. */
interface Reading {
  readonly settings: Settings;
  readonly integralDecimals: boolean;
  readonly constraints: Constraints | undefined;
}

function refuse(reason: NumberSyntaxReason, index: number): NumberSyntaxRefusal {
  return { reason, index };
}

function breaks(constraint: NumberConstraint): NumberConstraintRefusal {
  return { constraint };
}

/** No value a read answers has a `reason` or a `constraint`: a decimal is its two fields. */
function isRefused(read: unknown): read is Refused {
  return typeof read === 'object' && read !== null && ('reason' in read || 'constraint' in read);
}

const MIN_SAFE = BigInt(Number.MIN_SAFE_INTEGER);
const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);

const MIN_INT64 = -(2n ** 63n);
const MAX_INT64 = 2n ** 63n - 1n;

const RANGE: Refused = Object.freeze({ reason: 'RANGE', index: 0 });

/** The form of `text`, or its refusal for its length or by the grammar's `number`. */
function scanned(text: string, settings: Settings): NumberForm | Refused {
  const broken = brokenLength(text, settings);
  if (broken !== undefined) {
    return breaks(broken);
  }
  const index = refusal(number(text, 0, settings), text);
  if (index !== MATCH) {
    return refuse(index === text.length ? 'END' : 'CHARACTER', index);
  }
  return numberForm(text, settings);
}

/** The point of a decimal, or the `e` of its exponent where it has no point. */
function marker(text: string): number {
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    if (unit === 0x2e || unit === 0x65 || unit === 0x45) {
      return i;
    }
  }
  return text.length;
}

/**
 * The integer a decimal names, signed, or `DECIMAL` where its value has a fraction, or `LONG` where
 * it has more than `most` digits. It is judged on the digits with the point moved by the exponent,
 * before the exponent is multiplied out.
 */
function integral(form: FloatForm, most: number): bigint | 'DECIMAL' | 'LONG' {
  const { negative, digits, exponent } = writtenForm(form);
  if (exponent < 0n) {
    return 'DECIMAL';
  }
  if (BigInt(digits.length) + exponent > BigInt(most)) {
    return 'LONG';
  }
  // The digits of zero are none, which the host reads as 0.
  const magnitude = BigInt(digits) * 10n ** exponent;
  return negative ? -magnitude : magnitude;
}

/** An integer judged by the constraints: itself, or the one it breaks. */
function judged(value: bigint, by: Reading): bigint | Refused {
  if (by.constraints === undefined) {
    return value;
  }
  const broken = judge(by.constraints, writtenOf({ unscaled: value, exponent: 0n }));
  return broken === undefined ? value : breaks(broken);
}

/**
 * The integer `text` names, judged by no constraint on a value. A decimal that is an integer of
 * more than `most` digits is refused as `long` says.
 */
function integer(text: string, by: Reading, most: number, long: Refused): bigint | Refused {
  const form = scanned(text, by.settings);
  if (isRefused(form)) {
    return form;
  }
  switch (form.kind) {
    case 'SPECIAL_VALUE':
      return refuse('SPECIAL_VALUE', 0);
    case 'INTEGER':
    case 'BASED_INTEGER':
      return numberFormToBigInt(form);
    case 'FLOAT': {
      const read = by.integralDecimals ? integral(form, most) : 'DECIMAL';
      if (read === 'DECIMAL') {
        return refuse('DECIMAL', marker(text));
      }
      return read === 'LONG' ? long : read;
    }
  }
}

/** An integer of `least` to `greatest`, neither of more digits than {@link LONGEST}. */
function readBounded(text: string, by: Reading, least: bigint, greatest: bigint): bigint | Refused {
  const value = integer(text, by, LONGEST, RANGE);
  if (isRefused(value)) {
    return value;
  }
  return value < least || value > greatest ? RANGE : judged(value, by);
}

function readSafeInteger(text: string, by: Reading): number | Refused {
  const value = readBounded(text, by, MIN_SAFE, MAX_SAFE);
  return typeof value === 'bigint' ? Number(value) : value;
}

function readInt64(text: string, by: Reading): bigint | Refused {
  return readBounded(text, by, MIN_INT64, MAX_INT64);
}

function readBigInt(text: string, by: Reading): bigint | Refused {
  const value = integer(text, by, by.settings.maxLength, breaks('MAX_LENGTH'));
  return isRefused(value) ? value : judged(value, by);
}

function readNumber(text: string, by: Reading): number | Refused {
  const form = scanned(text, by.settings);
  if (isRefused(form)) {
    return form;
  }
  const value = numberFormToNumber(form);
  let broken: NumberConstraint | undefined;
  if (form.kind === 'SPECIAL_VALUE') {
    broken = judgeSpecial(by.constraints, value);
  } else {
    // An infinity is the answer only where the text says one.
    if (!Number.isFinite(value)) {
      return RANGE;
    }
    // The text's value is judged, never the binary64 it rounds to.
    broken = by.constraints === undefined ? undefined : judge(by.constraints, writtenForm(form));
  }
  return broken === undefined ? value : breaks(broken);
}

function readDecimal(text: string, by: Reading): Decimal | Refused {
  const form = scanned(text, by.settings);
  if (isRefused(form)) {
    return form;
  }
  if (form.kind === 'SPECIAL_VALUE') {
    return refuse('SPECIAL_VALUE', 0);
  }
  let value: Decimal;
  if (form.kind === 'FLOAT') {
    const { exponent } = floatDigits(form);
    if (exponent < MIN_DECIMAL_EXPONENT || exponent > MAX_DECIMAL_EXPONENT) {
      return RANGE;
    }
    value = numberFormToDecimal(form);
  } else {
    value = Object.freeze({ unscaled: numberFormToBigInt(form), exponent: 0 });
  }
  const broken =
    by.constraints === undefined ? undefined : judge(by.constraints, writtenOf(exactOf(value)));
  return broken === undefined ? value : breaks(broken);
}

/** The first constraint a value already held breaks. */
function violationOf(
  value: number | bigint | Decimal,
  constraints: Constraints | undefined,
): NumberConstraint | undefined {
  const given: unknown = value;
  if (typeof given === 'bigint') {
    return judge(constraints, writtenOf({ unscaled: given, exponent: 0n }));
  }
  if (typeof given === 'number') {
    return Number.isFinite(given)
      ? judge(constraints, writtenOf(exactOf(decimalFromNumber(given))))
      : judgeSpecial(constraints, given);
  }
  if (typeof given === 'object' && given !== null) {
    const { unscaled, exponent } = given as { unscaled?: unknown; exponent?: unknown };
    if (typeof unscaled === 'bigint' && typeof exponent === 'number') {
      if (!Number.isSafeInteger(exponent)) {
        throw new TypeError('the exponent of a decimal must be a safe integer');
      }
      return judge(constraints, writtenOf({ unscaled, exponent: BigInt(exponent) }));
    }
  }
  throw new TypeError('value must be a number, a bigint or a decimal');
}

/** The three entry points of one read. */
function entryPoints<T>(
  read: (text: string, by: Reading) => T | Refused,
  by: Reading,
): {
  readonly parse: (text: string) => T;
  readonly tryParse: (text: string) => T | undefined;
  readonly refusal: (text: string) => NumberRefusal | undefined;
} {
  return {
    parse: (text) => {
      if (typeof text !== 'string') {
        throw new TypeError('text must be a string');
      }
      const value = read(text, by);
      if (isRefused(value)) {
        throw 'constraint' in value
          ? new NumberConstraintError(
              value.constraint,
              text,
              limitOf(value.constraint, by.settings),
            )
          : new NumberSyntaxError(value.reason, value.index, text);
      }
      return value;
    },
    tryParse: (text) => {
      if (typeof text !== 'string') {
        return undefined;
      }
      const value = read(text, by);
      return isRefused(value) ? undefined : value;
    },
    refusal: (text) => {
      if (typeof text !== 'string') {
        throw new TypeError('text must be a string');
      }
      const value = read(text, by);
      return isRefused(value) ? Object.freeze(value) : undefined;
    },
  };
}

/**
 * Makes the parser of a grammar's `number`, with `allowIntegralDecimals` off and every bound
 * unset unless given. The options are copied: changing the object given, or a decimal in it,
 * changes no parser made from it.
 *
 * @throws RangeError if the bounds and `multipleOf` cannot hold together, in the words of the
 *   first of `numberOptionViolations`
 * @throws TypeError if `options` is not an object, if `grammar` is not a grammar `numberGrammar`
 *   made, if `allowIntegralDecimals` is given and is not a boolean, or if a bound is given and
 *   is not a decimal
 */
export function numberParser(options: NumberParserOptions): NumberParser {
  const given: unknown = options;
  if (typeof given !== 'object' || given === null) {
    throw new TypeError('options must be an object');
  }
  const settings = settingsOf(options.grammar);
  if (settings === undefined) {
    throw new TypeError('grammar must be a grammar that numberGrammar made');
  }
  const allow: unknown = options.allowIntegralDecimals;
  if (allow !== undefined && typeof allow !== 'boolean') {
    throw new TypeError('allowIntegralDecimals must be a boolean');
  }
  const bounds = settledBounds(options);
  const first = numberOptionViolations(bounds)[0];
  if (first !== undefined) {
    throw new RangeError(first.message);
  }
  const constraints = constraintsOf(bounds);
  const by: Reading = { settings, integralDecimals: allow === true, constraints };
  const safeIntegers = entryPoints(readSafeInteger, by);
  const int64s = entryPoints(readInt64, by);
  const numbers = entryPoints(readNumber, by);
  const bigints = entryPoints(readBigInt, by);
  const decimals = entryPoints(readDecimal, by);
  return Object.freeze({
    options: Object.freeze({
      grammar: options.grammar,
      allowIntegralDecimals: allow === true,
      ...bounds,
    }),
    parseSafeInteger: safeIntegers.parse,
    tryParseSafeInteger: safeIntegers.tryParse,
    safeIntegerRefusal: safeIntegers.refusal,
    parseInt64: int64s.parse,
    tryParseInt64: int64s.tryParse,
    int64Refusal: int64s.refusal,
    parseNumber: numbers.parse,
    tryParseNumber: numbers.tryParse,
    numberRefusal: numbers.refusal,
    parseBigInt: bigints.parse,
    tryParseBigInt: bigints.tryParse,
    bigIntRefusal: bigints.refusal,
    parseDecimal: decimals.parse,
    tryParseDecimal: decimals.tryParse,
    decimalRefusal: decimals.refusal,
    violation: (value: number | bigint | Decimal) => violationOf(value, constraints),
  });
}
