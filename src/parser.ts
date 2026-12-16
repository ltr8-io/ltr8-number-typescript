import {
  constraintsOf,
  judge,
  judgeBinary,
  judgeSpecial,
  numberOptionViolations,
  settledBounds,
  type Constraints,
  type NumberConstraintOptions,
} from './constraints.js';
import type { Decimal } from './decimal.js';
import {
  refusalError,
  type NumberConstraint,
  type NumberConstraintRefusal,
  type NumberLimit,
  type NumberLimitRefusal,
  type NumberRefusal,
  type NumberSyntaxReason,
  type NumberSyntaxRefusal,
} from './errors.js';
import { exactOf, writtenOf } from './exact.js';
import type { FloatForm, NumberForm } from './forms.js';
import { settingsOf, type NumberGrammar, type Rule, type Settings } from './grammar.js';
import { brokenLength, LONGEST } from './length.js';
import { decimalFromNumber } from './narrowing.js';
import { hexFloat, MATCH, number, numberForm, refusal } from './scanner.js';
import {
  binaryToNumber,
  decimalWithin,
  hexFloatValue,
  numberFormToBigInt,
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
 * - `refuseOverflow`: whether the four reads of a float, `parseNumber`, `parseBinary32`,
 *   `parseHexFloat` and `parseHexFloat32`, refuse a finite number that rounds to an infinity. Off
 *   unless given as `true`, and then each answers the infinity. It changes no other read.
 * - `min`, `exclusiveMin`, `max`, `exclusiveMax` and `multipleOf`: the values admitted, each an
 *   exact decimal ({@link NumberConstraintOptions}).
 */
export interface NumberParserOptions extends NumberConstraintOptions {
  readonly grammar: NumberGrammar;
  readonly allowIntegralDecimals?: boolean;
  readonly refuseOverflow?: boolean;
}

/**
 * Reads a `number` of its grammar straight to a value: a `number` that is an integer exactly, a
 * `bigint` of 64 bits, a `number` that is the nearest binary64 or binary32, a `bigint` of any size,
 * or a {@link Decimal}. A radix prefix and separators read to the value they spell. Two reads more
 * take the grammar's `hex-float`, which is no `number`, to the nearest binary64 or binary32. Only
 * the four reads of a float round, and every other refuses what its target does not hold.
 *
 * | Read | Answers | Refuses |
 * |---|---|---|
 * | `parseSafeInteger` | the integer, a radix's included, as a `number` that is it exactly | the limit `RANGE` outside -(2^53 - 1) to 2^53 - 1; `SPECIAL_VALUE`; `DECIMAL` for any decimal, or, with `allowIntegralDecimals`, one whose value is not an integer |
 * | `parseInt64` | the integer, a radix's included, as a `bigint` | the limit `RANGE` outside -2^63 to 2^63 - 1; `SPECIAL_VALUE`; `DECIMAL` as `parseSafeInteger` |
 * | `parseNumber` | the binary64 nearest the value, which may be an infinity or a zero; a special value as what it says; `-0` and `-0.0` as `-0` | the constraint `REFUSE_OVERFLOW`, with `refuseOverflow`, where a finite value rounds to an infinity |
 * | `parseBinary32` | the same of the binary32, as the `number` that holds it exactly | `REFUSE_OVERFLOW` as `parseNumber` |
 * | `parseHexFloat` | the binary64 nearest the value of a hexadecimal float, which may be an infinity or a zero; `-0x0p0` as `-0` | `REFUSE_OVERFLOW` as `parseNumber`; a text that is a `number` and no hexadecimal float, for its form |
 * | `parseHexFloat32` | the same of the binary32, as the `number` that holds it exactly | as `parseHexFloat` |
 * | `parseBigInt` | the integer, a radix's included, exactly | `SPECIAL_VALUE`; `DECIMAL` as `parseSafeInteger`; the constraint `MAX_LENGTH` where a decimal is an integer of more digits than `maxLength` |
 * | `parseDecimal` | the value exactly, with its digits as written (`1.50` is 150 and -2, `1e3` is 1 and 3); an integer, of any radix, with exponent 0, and a zero with none above 0 and none below -6,176 | `SPECIAL_VALUE`; the limit `EXPONENT` where the decimal's leading digit is outside decimal128's exponents |
 *
 * **A float** is the nearest, ties to the even one. Past the greatest that is an infinity: `1e999`
 * reads as `Infinity` and `1e40`, as a binary32, the same. With `refuseOverflow` each is refused
 * for the constraint `REFUSE_OVERFLOW` instead. Below the least it is a zero, which nothing refuses: `1e-400` reads as `0` and
 * `-1e-400` as `-0`. A special value is no overflow, and reads as what it says with the option or
 * without. No `number` is a hexadecimal float, under any switch, so `parseNumber` and
 * `parseBinary32` refuse `0x1p0`.
 *
 * A binary32 is rounded twice, to the nearest binary64 and that to the nearest binary32 by
 * `Math.fround`, the host's one conversion to it. A text just beside the point halfway between two
 * binary32 values can so round to the other of the two from the one nearest its exact value:
 * `0x1.000001000000001p0` reads as 1, where the binary32 nearest it is 1 + 2^-23. At the greatest
 * binary32 the other is an infinity, so a text just below 2^128 - 2^103, the point where an
 * overflow begins, reads as `Infinity`, or with `refuseOverflow` is `REFUSE_OVERFLOW`:
 * `340282356779733661637539395458142568447` is one.
 *
 * With `allowIntegralDecimals`, `1.0`, `1e3` and `100e-2` read as integers; the value is judged on
 * its digits with the point moved by the exponent, so a zero with any exponent is 0.
 *
 * **The length.** A text shorter than the grammar's `minLength`, or longer than its `maxLength`,
 * 128 unless the grammar was given another, is refused by every read for the constraint
 * `MIN_LENGTH` or `MAX_LENGTH`, judged in that order and before any character is read. The two are
 * of the text and not of the value, but that `parseBigInt` holds `maxLength` on the digits of an
 * integer written with an exponent too, as many as it has when written out, before the value is
 * made: by default `1e127` is read and `1e128` refused. It is judged after `DECIMAL` and before the
 * bounds. Its refusal's `bound` is the `maxLength` it was held to, whichever it counted.
 *
 * **A decimal's exponent.** `parseDecimal` holds the power of ten of a value's leading digit to IEEE
 * 754 decimal128's instead, subnormals included: from -6,176 to 6,144, so `1e6144`, `1e-6176` and
 * `9.99e6144` are read, and `1e6145`, `10e6144` and `1e-6177` refused for the limit `EXPONENT`.
 * A zero is read whatever its exponent, its places after the point clamped at 6,176: `0e-9999` is 0
 * and -6,176. A literal's length and a value's size are two bounds: a decimal holds `1e1024` as 1
 * and 1,024, cheaply, where an integer is written out whole. It is a limit of the library, which
 * no option moves, refused as a `NumberLimitError` whose `bound` is the end the value is past,
 * -6176n or 6144n, with no index. It is judged from the digits and the exponent before the value is
 * made: after the length, the form and `SPECIAL_VALUE`, and before the bounds.
 *
 * **An integer's range** is a limit too: a value past what `parseInt64` or `parseSafeInteger`
 * holds is refused as a `NumberLimitError` of `RANGE`, whose `bound` is the end it is past, by its
 * sign, `-(2n ** 63n)` or `2n ** 63n - 1n` of an int64, and whose `index` is 0.
 *
 * **The constraints.** A value its target holds, or rounds to, is then judged against the lower
 * bound, `min` or `exclusiveMin`, the upper, `max` or `exclusiveMax`, and then `multipleOf`, and is
 * refused for the first it breaks. Each judges the exact value the text writes, whatever the
 * target, so the reads of one text agree on every verdict, and a value is a multiple where the
 * division is exact: `0.3` of `0.1`, `-7.5` of `2.5`. A read of a float is so judged on its text
 * and not on the float it answers: `0.1` is admitted under a `max` of 0.1 and is a multiple of 0.1,
 * though the binary64 nearest it is above 0.1 and no multiple of it, and `0.10000000000000001`,
 * which rounds to the same binary64, is refused. A value admitted under an exclusive bound may so
 * round onto it: `1e-400` under an `exclusiveMin` of 0 reads as `0`. And a `max` at or past where
 * an overflow begins admits an infinity: the point halfway from the greatest float to the next
 * power of two, and for a binary32, rounded twice, up to 2^74 below it. `1e350` under a `max` of
 * 1e400 reads as `Infinity`, so such a bound does not take the place of `refuseOverflow`. `.nan`
 * breaks every bound, `.inf` every upper bound and `-.inf` every lower, and none is a multiple. A
 * text the read cannot take is refused for that first: `1.5` read as an integer is `DECIMAL`
 * whatever the bounds, and `1e999` read with `refuseOverflow` is `REFUSE_OVERFLOW`.
 *
 * No read multiplies out an exponent that makes a value longer than its bound, so `1e100000000`
 * costs what `1e1` does. Nor does one of a hexadecimal float, `0x1p100000000`, whose size is enough
 * for a bound to judge it by.
 *
 * Each `parse...` answers the value, or throws a {@link NumberSyntaxError} with the reason and
 * the index, a {@link NumberConstraintError} naming the option that refuses the text or its value,
 * with the `bound` of one on a length, a {@link NumberLimitError} naming the limit the value is
 * past, with its `bound` and its `index`, and a `TypeError` for an argument that is not a string.
 * `isNumberParserError` answers whether an error is one of the three. Each `tryParse...` answers
 * the value or `undefined`, and throws nothing: an argument that is not a string is refused as any
 * other.
 *
 * Each `...Refusal` answers why and where its `parse...` would refuse the text, as data and
 * without an error made, or `undefined` where the `parse...` would answer a value: the reason
 * and the index of the {@link NumberSyntaxError}, whether the grammar refuses the text
 * (`CHARACTER`, `END`) or the target its value (`DECIMAL`, `SPECIAL_VALUE`); the constraint of
 * the {@link NumberConstraintError}, broken by the text's length or by the value, with its
 * `bound`; or the limit of the {@link NumberLimitError}, with its `bound` and its `index`.
 * `'reason' in refusal`, `'constraint' in refusal` and `'limit' in refusal` tell them apart.
 * It is named as its `parse...` is, less the `parse`: `int64Refusal` beside `parseInt64`. The
 * answer is frozen. It is the one read its `parse...` makes, so it costs what that costs, and
 * it throws a `TypeError` for an argument that is not a string.
 *
 * It is frozen, holds no state, and its reads may be called apart from it.
 */
export interface NumberParser {
  /**
   * The grammar read by, `allowIntegralDecimals` and `refuseOverflow` as decided, and each bound
   * present only where it was set, as a frozen copy; frozen.
   */
  readonly options: Readonly<
    NumberParserOptions & {
      readonly allowIntegralDecimals: boolean;
      readonly refuseOverflow: boolean;
    }
  >;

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

  /** The binary32 nearest the value `text` names, as the `number` that holds it exactly. */
  readonly parseBinary32: (text: string) => number;
  /** The binary32 nearest the value `text` names, or `undefined`. */
  readonly tryParseBinary32: (text: string) => number | undefined;
  /** Why and where {@link parseBinary32} would refuse `text`, or `undefined` where it would not. */
  readonly binary32Refusal: (text: string) => NumberRefusal | undefined;

  /** The binary64 nearest the value of the hexadecimal float `text` is. */
  readonly parseHexFloat: (text: string) => number;
  /** The binary64 nearest the value of the hexadecimal float `text` is, or `undefined`. */
  readonly tryParseHexFloat: (text: string) => number | undefined;
  /** Why and where {@link parseHexFloat} would refuse `text`, or `undefined` where it would not. */
  readonly hexFloatRefusal: (text: string) => NumberRefusal | undefined;

  /**
   * The binary32 nearest the value of the hexadecimal float `text` is, as the `number` that holds
   * it exactly.
   */
  readonly parseHexFloat32: (text: string) => number;
  /** The binary32 nearest the value of the hexadecimal float `text` is, or `undefined`. */
  readonly tryParseHexFloat32: (text: string) => number | undefined;
  /**
   * Why and where {@link parseHexFloat32} would refuse `text`, or `undefined` where it would not.
   */
  readonly hexFloat32Refusal: (text: string) => NumberRefusal | undefined;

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
   * The lengths are of a text and are never answered, and nor is `REFUSE_OVERFLOW`, which is of a
   * text's rounding. No text reaches a value the host cannot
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
  readonly refuseOverflow: boolean;
  readonly constraints: Constraints | undefined;
}

function refuse(reason: NumberSyntaxReason, index: number): NumberSyntaxRefusal {
  return { reason, index };
}

function breaks(constraint: NumberConstraint): NumberConstraintRefusal {
  return { constraint };
}

/** The refusal of a value past `limit` at `bound`, at `index` where the limit names a place. */
function exceeds(limit: NumberLimit, bound: bigint, index?: number): NumberLimitRefusal {
  return index === undefined ? { limit, bound } : { limit, bound, index };
}

/** No value a read answers has a `reason`, a `constraint` or a `limit`: a decimal is its two fields. */
function isRefused(read: unknown): read is Refused {
  return (
    typeof read === 'object' &&
    read !== null &&
    ('reason' in read || 'constraint' in read || 'limit' in read)
  );
}

const MIN_SAFE = BigInt(Number.MIN_SAFE_INTEGER);
const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);

const MIN_INT64 = -(2n ** 63n);
const MAX_INT64 = 2n ** 63n - 1n;

/** The refusal of `text` for its length or by `rule`, or `undefined` where it is of the form. */
function unread(rule: Rule, text: string, settings: Settings): Refused | undefined {
  const broken = brokenLength(text, settings);
  if (broken !== undefined) {
    return broken;
  }
  const index = refusal(rule(text, 0, settings), text);
  return index === MATCH ? undefined : refuse(index === text.length ? 'END' : 'CHARACTER', index);
}

/** The form of `text`, or its refusal for its length or by the grammar's `number`. */
function scanned(text: string, settings: Settings): NumberForm | Refused {
  return unread(number, text, settings) ?? numberForm(text, settings);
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
 * more than `most` digits is refused as `long` says of its sign.
 */
function integer(
  text: string,
  by: Reading,
  most: number,
  long: (negative: boolean) => Refused,
): bigint | Refused {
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
      return read === 'LONG' ? long(form.sign === 'MINUS') : read;
    }
  }
}

/**
 * An integer of `least` to `greatest`, neither of more digits than {@link LONGEST}, or `RANGE` at
 * the end it is past.
 */
function readBounded(text: string, by: Reading, least: bigint, greatest: bigint): bigint | Refused {
  const value = integer(text, by, LONGEST, (negative) =>
    exceeds('RANGE', negative ? least : greatest, 0),
  );
  if (isRefused(value)) {
    return value;
  }
  if (value < least) {
    return exceeds('RANGE', least, 0);
  }
  return value > greatest ? exceeds('RANGE', greatest, 0) : judged(value, by);
}

function readSafeInteger(text: string, by: Reading): number | Refused {
  const value = readBounded(text, by, MIN_SAFE, MAX_SAFE);
  return typeof value === 'bigint' ? Number(value) : value;
}

function readInt64(text: string, by: Reading): bigint | Refused {
  return readBounded(text, by, MIN_INT64, MAX_INT64);
}

function readBigInt(text: string, by: Reading): bigint | Refused {
  const value = integer(text, by, by.settings.maxLength, () => ({
    constraint: 'MAX_LENGTH',
    bound: by.settings.maxLength,
  }));
  return isRefused(value) ? value : judged(value, by);
}

/** Whether a float of a finite text is an overflow the parser refuses. */
function overflows(value: number, by: Reading): boolean {
  return by.refuseOverflow && !Number.isFinite(value);
}

/** A `number` as the binary64 nearest it, or as what `narrow` makes of that. */
function readFloat(
  text: string,
  by: Reading,
  narrow?: (value: number) => number,
): number | Refused {
  const form = scanned(text, by.settings);
  if (isRefused(form)) {
    return form;
  }
  const nearest = numberFormToNumber(form);
  const value = narrow === undefined ? nearest : narrow(nearest);
  let broken: NumberConstraint | undefined;
  if (form.kind === 'SPECIAL_VALUE') {
    broken = judgeSpecial(by.constraints, value);
  } else {
    if (overflows(value, by)) {
      return breaks('REFUSE_OVERFLOW');
    }
    // The text's value is judged, never the float it rounds to.
    broken = by.constraints === undefined ? undefined : judge(by.constraints, writtenForm(form));
  }
  return broken === undefined ? value : breaks(broken);
}

/** A `hex-float` as the binary64 nearest it, or as what `narrow` makes of that. */
function readHexadecimal(
  text: string,
  by: Reading,
  narrow?: (value: number) => number,
): number | Refused {
  const refused = unread(hexFloat, text, by.settings);
  if (refused !== undefined) {
    return refused;
  }
  const exact = hexFloatValue(text);
  const nearest = binaryToNumber(exact);
  const value = narrow === undefined ? nearest : narrow(nearest);
  if (overflows(value, by)) {
    return breaks('REFUSE_OVERFLOW');
  }
  const broken = judgeBinary(by.constraints, exact);
  return broken === undefined ? value : breaks(broken);
}

function readNumber(text: string, by: Reading): number | Refused {
  return readFloat(text, by);
}

// The binary32 is of the binary64, `Math.fround` being ECMAScript's one conversion to it.
function readBinary32(text: string, by: Reading): number | Refused {
  return readFloat(text, by, Math.fround);
}

function readHexFloat(text: string, by: Reading): number | Refused {
  return readHexadecimal(text, by);
}

function readHexFloat32(text: string, by: Reading): number | Refused {
  return readHexadecimal(text, by, Math.fround);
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
    const read = decimalWithin(form);
    if (typeof read === 'bigint') {
      return exceeds('EXPONENT', read);
    }
    value = read;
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
        throw refusalError(value, text);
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

/** An option that is on or off, off where it is not given. */
function switched(option: string, value: unknown): boolean {
  if (value !== undefined && typeof value !== 'boolean') {
    throw new TypeError(`${option} must be a boolean`);
  }
  return value === true;
}

/**
 * Makes the parser of a grammar's `number` and `hex-float`, with `allowIntegralDecimals` and
 * `refuseOverflow` off and every bound unset unless given. The options are copied: changing the
 * object given, or a decimal in it, changes no parser made from it.
 *
 * @throws RangeError if the bounds and `multipleOf` cannot hold together, in the words of the
 *   first of `numberOptionViolations`
 * @throws TypeError if `options` is not an object, if `grammar` is not a grammar `numberGrammar`
 *   made, if `allowIntegralDecimals` or `refuseOverflow` is given and is not a boolean, or if a
 *   bound is given and is not a decimal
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
  const integralDecimals = switched('allowIntegralDecimals', options.allowIntegralDecimals);
  const refuseOverflow = switched('refuseOverflow', options.refuseOverflow);
  const bounds = settledBounds(options);
  const first = numberOptionViolations(bounds)[0];
  if (first !== undefined) {
    throw new RangeError(first.message);
  }
  const constraints = constraintsOf(bounds);
  const by: Reading = { settings, integralDecimals, refuseOverflow, constraints };
  const safeIntegers = entryPoints(readSafeInteger, by);
  const int64s = entryPoints(readInt64, by);
  const numbers = entryPoints(readNumber, by);
  const binary32s = entryPoints(readBinary32, by);
  const hexFloats = entryPoints(readHexFloat, by);
  const hexFloat32s = entryPoints(readHexFloat32, by);
  const bigints = entryPoints(readBigInt, by);
  const decimals = entryPoints(readDecimal, by);
  return Object.freeze({
    options: Object.freeze({
      grammar: options.grammar,
      allowIntegralDecimals: integralDecimals,
      refuseOverflow,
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
    parseBinary32: binary32s.parse,
    tryParseBinary32: binary32s.tryParse,
    binary32Refusal: binary32s.refusal,
    parseHexFloat: hexFloats.parse,
    tryParseHexFloat: hexFloats.tryParse,
    hexFloatRefusal: hexFloats.refusal,
    parseHexFloat32: hexFloat32s.parse,
    tryParseHexFloat32: hexFloat32s.tryParse,
    hexFloat32Refusal: hexFloat32s.refusal,
    parseBigInt: bigints.parse,
    tryParseBigInt: bigints.tryParse,
    bigIntRefusal: bigints.refusal,
    parseDecimal: decimals.parse,
    tryParseDecimal: decimals.tryParse,
    decimalRefusal: decimals.refusal,
    violation: (value: number | bigint | Decimal) => violationOf(value, constraints),
  });
}
