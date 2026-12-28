import {
  decimalFormat,
  floatFormat,
  integerFormat,
  numberGrammar,
  NumberConstraintError,
  NumberLimitError,
  NumberSyntaxError,
  type Decimal,
  type NumberConstraint,
  type NumberGrammar,
  type NumberGrammarOptions,
  type NumberLimit,
  type NumberSyntaxReason,
} from '../src/index.js';

/**
 * What the tests are written with, of the formats: the refusal of a read as data, as 1.0's
 * `refusal(text)` answered it, and the reads of each type gathered under one object, so that a test
 * of 1.0's parser asks the format that replaced each of its reads.
 */

/** A refusal as data, as an error of the library states it. */
export type Refused =
  | { readonly reason: NumberSyntaxReason; readonly index: number }
  | {
      readonly constraint: NumberConstraint;
      readonly bound?: number;
      readonly count?: number;
      readonly signed?: boolean;
    }
  | { readonly limit: NumberLimit; readonly bound: bigint; readonly index?: number };

/**
 * The refusal `read` throws for the range of `given`, as data, or `undefined` where it reads it;
 * or that a write throws for the value `given`. Anything else it throws is thrown again.
 */
export function refusalOf<A>(
  read: (given: A, from?: number, to?: number) => unknown,
  given: A,
  from?: number,
  to?: number,
): Refused | undefined {
  try {
    read(given, from, to);
    return undefined;
  } catch (error) {
    if (error instanceof NumberSyntaxError) {
      return { reason: error.reason, index: error.index };
    }
    if (error instanceof NumberConstraintError) {
      return {
        constraint: error.constraint,
        ...(error.bound === undefined ? {} : { bound: error.bound }),
        ...(error.count === undefined ? {} : { count: error.count }),
        ...(error.signed === undefined ? {} : { signed: error.signed }),
      };
    }
    if (error instanceof NumberLimitError) {
      return {
        limit: error.limit,
        bound: error.bound,
        ...(error.index === undefined ? {} : { index: error.index }),
      };
    }
    throw error;
  }
}

/** The options 1.0's parser took beside its grammar, which the formats take among their own. */
export interface ReadOptions {
  readonly allowIntegralDecimals?: boolean;
  readonly refuseOverflow?: boolean;
  readonly min?: Decimal;
  readonly exclusiveMin?: Decimal;
  readonly max?: Decimal;
  readonly exclusiveMax?: Decimal;
  readonly multipleOf?: Decimal;
}

/** Each read of a type, by the name of 1.0's parser that the format's read replaced. */
export interface Reads {
  /** The grammar of the options, and the options 1.0's parser took beside it, as given. */
  readonly options: {
    readonly grammar: NumberGrammar;
    readonly allowIntegralDecimals: boolean;
    readonly refuseOverflow: boolean;
  };
  readonly parseSafeInteger: (text: string, from?: number, to?: number) => number;
  readonly tryParseSafeInteger: (text: string, from?: number, to?: number) => number | undefined;
  readonly parseInt64: (text: string, from?: number, to?: number) => bigint;
  readonly tryParseInt64: (text: string, from?: number, to?: number) => bigint | undefined;
  readonly parseBigInt: (text: string, from?: number, to?: number) => bigint;
  readonly tryParseBigInt: (text: string, from?: number, to?: number) => bigint | undefined;
  readonly parseDecimal: (text: string, from?: number, to?: number) => Decimal;
  readonly tryParseDecimal: (text: string, from?: number, to?: number) => Decimal | undefined;
  readonly parseNumber: (text: string, from?: number, to?: number) => number;
  readonly tryParseNumber: (text: string, from?: number, to?: number) => number | undefined;
  readonly parseBinary32: (text: string, from?: number, to?: number) => number;
  readonly tryParseBinary32: (text: string, from?: number, to?: number) => number | undefined;
  readonly parseHexFloat: (text: string, from?: number, to?: number) => number;
  readonly tryParseHexFloat: (text: string, from?: number, to?: number) => number | undefined;
  readonly parseHexFloat32: (text: string, from?: number, to?: number) => number;
  readonly tryParseHexFloat32: (text: string, from?: number, to?: number) => number | undefined;
  /**
   * In place of 1.0's `violation`: what the write of `value` is refused for, by the format of its
   * type, an integer format of a `bigint`, a decimal format of a decimal and a float format of a
   * `number`: the constraint, the limit or the reason; or `undefined` where it is written.
   */
  readonly violation: (
    value: bigint | number | Decimal,
  ) => NumberConstraint | NumberLimit | NumberSyntaxReason | undefined;
}

/** A read made on its first call, so that a format its options cannot make throws only there. */
function lazy<A extends unknown[], R>(make: () => (...args: A) => R): (...args: A) => R {
  let read: ((...args: A) => R) | undefined;
  return (...args) => {
    read ??= make();
    return read(...args);
  };
}

/**
 * The reads of each type under a grammar's options and 1.0's parser options: an integer format, a
 * decimal format and a float format of each width, each made of them all where it is first asked.
 * A bound the float formats cannot hold, `1e400`, so throws where a float is read and not before.
 */
export function readsOf(
  grammar: NumberGrammar | NumberGrammarOptions,
  options: ReadOptions = {},
): Reads {
  const switches: NumberGrammarOptions = 'parse' in grammar ? grammar.options : grammar;
  const { allowIntegralDecimals, refuseOverflow, ...bounds } = options;
  const once = <F>(make: () => F): (() => F) => {
    let made: F | undefined;
    return () => (made ??= make());
  };
  const integers = once(() =>
    integerFormat({
      ...switches,
      ...bounds,
      ...(allowIntegralDecimals === undefined ? {} : { allowIntegralDecimals }),
    }),
  );
  const decimals = once(() => decimalFormat({ ...switches, ...bounds }));
  const overflow = refuseOverflow === undefined ? {} : { refuseOverflow };
  const doubles = once(() => floatFormat({ ...switches, ...bounds, ...overflow }));
  const singles = once(() =>
    floatFormat({ ...switches, ...bounds, ...overflow, width: 'BINARY32' }),
  );
  return {
    options: {
      grammar: 'parse' in grammar ? grammar : numberGrammar(grammar),
      allowIntegralDecimals: allowIntegralDecimals === true,
      refuseOverflow: refuseOverflow === true,
    },
    parseSafeInteger: lazy(() => integers().readSafeInteger),
    tryParseSafeInteger: lazy(() => integers().tryReadSafeInteger),
    parseInt64: lazy(() => integers().readInt64),
    tryParseInt64: lazy(() => integers().tryReadInt64),
    parseBigInt: lazy(() => integers().read),
    tryParseBigInt: lazy(() => integers().tryRead),
    parseDecimal: lazy(() => decimals().read),
    tryParseDecimal: lazy(() => decimals().tryRead),
    parseNumber: lazy(() => doubles().read),
    tryParseNumber: lazy(() => doubles().tryRead),
    parseBinary32: lazy(() => singles().read),
    tryParseBinary32: lazy(() => singles().tryRead),
    parseHexFloat: lazy(() => doubles().readHexFloat),
    tryParseHexFloat: lazy(() => doubles().tryReadHexFloat),
    parseHexFloat32: lazy(() => singles().readHexFloat),
    tryParseHexFloat32: lazy(() => singles().tryReadHexFloat),
    violation: (value) => {
      try {
        if (typeof value === 'bigint') {
          integers().write(value);
        } else if (typeof value === 'number') {
          doubles().write(value);
        } else {
          decimals().write(value);
        }
        return undefined;
      } catch (error) {
        if (error instanceof NumberConstraintError) {
          return error.constraint;
        }
        if (error instanceof NumberLimitError) {
          return error.limit;
        }
        if (error instanceof NumberSyntaxError) {
          return error.reason;
        }
        throw error;
      }
    },
  };
}
