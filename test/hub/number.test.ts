import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  type ComplexForm,
  type Decimal,
  decimalFormat,
  floatFormat,
  floatText,
  integerFormat,
  isNumberParserError,
  JSON_NUMBER_GRAMMAR,
  NumberConstraintError,
  type NumberConstraintOptions,
  type NumberForm,
  type NumberGrammar,
  type NumberGrammarOptions,
  type NumberLimit,
  NumberLimitError,
  numberFormToBigInt,
  numberGrammar,
  numberOptionViolations,
  type NumberSign,
  NumberSyntaxError,
  type RationalForm,
  STANDARD_DECIMAL_FORMAT,
  STANDARD_FLOAT_FORMAT,
  STANDARD_INTEGER_FORMAT,
} from '../../src/index.js';
import { CHANGED } from './changed.js';
import {
  asksJudgement,
  type CaseRefusal,
  codePointIndex,
  type Counts,
  describeHubSuite,
  describeThrown,
  type Format,
  hubCases,
  type HubCase,
  type Json,
  jsonDiffers,
  judgeOptions,
  judgeRead,
  judgeWrite,
  type ListedLimit,
  outcomeOf,
  suiteLimits,
  type SyntaxRefusal,
  withoutConstraints,
} from './suite.js';

/**
 * ltr8-number's stated cases at the pin, written to version 2 of the case format, each asked of
 * every entry point of `src/` that answers its format: a grammar's three reads of each form and
 * its two scans; a format's two reads of each target, with the write of the value read beside them
 * where the case refuses it for a bound, and the grammar's `isHexFloat` beside those of a
 * hexadecimal float; the writer of a binary64; the factories of the formats and the judge of their
 * options; and what makes a grammar, for options that make none. A case with no options is asked
 * of the grammar of JSON and the standard format too, the reads the port has with no option given.
 *
 * The formats replaced the parser this reader was written for, and the hub has changed answers
 * since the pin. A case whose answer the hub has changed is listed in {@link CHANGED}, with the case
 * of the hub's `main` that states the answer now: each is held to fail here, so that the list names
 * every case the formats no longer answer as the pin states, and no other.
 */

const HUB = 'ltr8-number';

const SWITCHES = [
  'allow_plus_sign',
  'allow_leading_point',
  'allow_separators',
  'allow_radix_prefixes',
  'allow_special_values',
] as const;
const BOUNDS = ['min', 'exclusive_min', 'max', 'exclusive_max', 'multiple_of'] as const;
const SYNTAX = { CHARACTER: true, END: true };
const INTEGER = { ...SYNTAX, DECIMAL: true, SPECIAL_VALUE: true };
const RANGED = { ...INTEGER, RANGE: true };

const LENGTHS = ['min_length', 'max_length'] as const;

/**
 * The constraints of a format that no read of the port gives a value past: the rule the hub's
 * README lists for a decimal, which no option sets, and `refuse_overflow`, under which every read of
 * a float refuses a text it rounds to an infinity. The judgement of a value is not asked of a case
 * refused for one (Judging a case: "nor where no read of the port gives the value").
 */
const UNREAD: Readonly<Record<string, readonly string[]>> = {
  decimal: ['exponent'],
  binary64: ['refuse_overflow'],
  binary32: ['refuse_overflow'],
  'hex-float': ['refuse_overflow'],
  'hex-float32': ['refuse_overflow'],
};
const SCAN: Format = {
  options: [...SWITCHES, ...LENGTHS],
  reasons: SYNTAX,
  constraints: [],
  writes: false,
};
const FORM: Format = { ...SCAN, constraints: LENGTHS, textConstraints: LENGTHS };

function typed(
  option: string | undefined,
  reasons: Format['reasons'],
  limits: readonly string[] = [],
): Format {
  return {
    ...FORM,
    options: [...FORM.options, ...BOUNDS, ...(option === undefined ? [] : [option])],
    reasons,
    constraints: [...LENGTHS, ...limits, ...BOUNDS],
  };
}

/** A float of any text is the nearest, which an option may refuse. */
const FLOAT = typed('refuse_overflow', SYNTAX, ['refuse_overflow']);

const FORMATS: Readonly<Record<string, Format>> = {
  number: FORM,
  scan: SCAN,
  rational: FORM,
  complex: FORM,
  int64: typed('allow_integral_decimals', RANGED),
  // An integer of any size is one, and is held to the length alone.
  integer: typed('allow_integral_decimals', INTEGER),
  // A decimal's exponent is held to decimal128's, a rule of the format that no option sets.
  decimal: typed(undefined, { ...SYNTAX, SPECIAL_VALUE: true }, UNREAD.decimal),
  binary64: FLOAT,
  binary32: FLOAT,
  'hex-float': FLOAT,
  'hex-float32': FLOAT,
  'binary64-text': { options: [], reasons: {}, constraints: [], writes: false },
};

/**
 * Whether the hub's `docs/differences.md` lists this port as rounding a binary32 twice, which
 * its README's Allowed differences then holds it to on a `binary32` or a `hex-float32` case that
 * accepts a text.
 */
const ROUNDS_BINARY32_TWICE = ((): boolean => {
  const where = hubCases(HUB);
  if ('missing' in where) return false;
  const path = join(where.directory, '..', '..', 'docs', 'differences.md');
  return (
    existsSync(path) &&
    readFileSync(path, 'utf8').includes('**The TypeScript port rounds a binary32 twice.**')
  );
})();

/** Text before a scan's start, none of it a character a number continues with at its end. */
const BEFORE = 'x9.';

function on(c: HubCase, option: string): boolean {
  const value = c.options?.[option] ?? false;
  if (typeof value !== 'boolean') throw new TypeError(`the option ${option} is no boolean`);
  return value;
}

function grammarOptionsOf(c: HubCase): NumberGrammarOptions {
  const { min_length: minLength, max_length: maxLength } = c.options ?? {};
  return {
    allowPlusSign: on(c, 'allow_plus_sign'),
    allowLeadingPoint: on(c, 'allow_leading_point'),
    allowSeparators: on(c, 'allow_separators'),
    allowRadixPrefixes: on(c, 'allow_radix_prefixes'),
    allowSpecialValues: on(c, 'allow_special_values'),
    // What is no number is the grammar's to refuse, which fails the case.
    ...(minLength === undefined ? {} : { minLength: minLength as number }),
    ...(maxLength === undefined ? {} : { maxLength: maxLength as number }),
  };
}

function grammarOf(c: HubCase): NumberGrammar {
  return numberGrammar(grammarOptionsOf(c));
}

/** A bound as a case states one: a decimal string of RFC 8259's form, of any length. */
function boundOf(text: string): Decimal {
  const [, sign = '', whole, fraction = '', exponent = '0'] =
    /^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/u.exec(text) ?? [];
  if (whole === undefined) throw new TypeError(`the bound ${text} is no number`);
  return {
    unscaled: BigInt(whole + fraction) * (sign === '-' ? -1n : 1n),
    exponent: Number(exponent) - fraction.length,
  };
}

function boundsOf(c: HubCase): NumberConstraintOptions<Decimal> {
  const read = (option: string): Decimal | undefined => {
    const value = c.options?.[option];
    if (value === undefined) return undefined;
    if (typeof value !== 'string') throw new TypeError(`the option ${option} is no string`);
    return boundOf(value);
  };
  const min = read('min');
  const exclusiveMin = read('exclusive_min');
  const max = read('max');
  const exclusiveMax = read('exclusive_max');
  const multipleOf = read('multiple_of');
  return {
    ...(min === undefined ? {} : { min }),
    ...(exclusiveMin === undefined ? {} : { exclusiveMin }),
    ...(max === undefined ? {} : { max }),
    ...(exclusiveMax === undefined ? {} : { exclusiveMax }),
    ...(multipleOf === undefined ? {} : { multipleOf }),
  };
}

// ── what the library answers, as a case states it ───────────────────────────────────────────

function signText(sign: NumberSign): string {
  return sign === 'PLUS' ? '+' : '-';
}

/** A run of digits with its separators left out, and none where the form has no such run. */
function plain(run: string | undefined): string {
  return (run ?? '').replaceAll('_', '');
}

function formJson(form: NumberForm): Json {
  const sign = form.sign === undefined ? {} : { sign: signText(form.sign) };
  switch (form.kind) {
    case 'INTEGER':
      return {
        ...sign,
        kind: 'integer',
        digits: form.digits,
        value: numberFormToBigInt(form).toString(),
      };
    case 'BASED_INTEGER':
      return {
        ...sign,
        kind: 'based-integer',
        radix: form.radix === 'HEX' ? 16 : form.radix === 'OCTAL' ? 8 : 2,
        digits: form.digits,
        value: numberFormToBigInt(form).toString(),
      };
    case 'FLOAT': {
      // The form as written, whatever its exponent: the exact value it is read on to is held to a
      // count of digits, and no case states it.
      const fraction = plain(form.fractionDigits);
      const digits = BigInt(plain(form.integerPart) + fraction);
      const exponent = Number(plain(form.exponent?.digits));
      return {
        ...sign,
        kind: 'float',
        ...(form.integerPart === undefined ? {} : { integer: form.integerPart }),
        ...(form.fractionDigits === undefined ? {} : { fraction: form.fractionDigits }),
        ...(form.exponent === undefined ? {} : { exponent: form.exponent.digits }),
        ...(form.exponent?.sign === undefined
          ? {}
          : { exponent_sign: signText(form.exponent.sign) }),
        unscaled: (form.sign === 'MINUS' ? -digits : digits).toString(),
        scale: fraction.length - (form.exponent?.sign === 'MINUS' ? -exponent : exponent),
      };
    }
    case 'SPECIAL_VALUE':
      return {
        ...sign,
        kind: 'special-value',
        special: form.special === 'NAN' ? 'nan' : 'infinity',
      };
  }
}

function rationalJson(form: RationalForm): Json {
  return {
    ...(form.sign === undefined ? {} : { sign: signText(form.sign) }),
    numerator: form.numerator,
    denominator: form.denominator,
  };
}

function complexJson(form: ComplexForm): Json {
  return {
    ...(form.realSign === undefined ? {} : { real_sign: signText(form.realSign) }),
    ...(form.realMagnitude === undefined ? {} : { real: form.realMagnitude }),
    ...(form.imaginarySign === undefined ? {} : { imaginary_sign: signText(form.imaginarySign) }),
    ...(form.imaginaryMagnitude === undefined ? {} : { imaginary: form.imaginaryMagnitude }),
  };
}

/**
 * The bits a case states for `value`. A NaN is the one the hub states: a `number` that is NaN
 * has no bits a program can tell apart, and the encoding a buffer is given for one is the
 * host's to choose.
 */
function bitsOf(value: number): string {
  if (Number.isNaN(value)) {
    return '7ff8000000000000';
  }
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value);
  return view.getBigUint64(0).toString(16).padStart(16, '0');
}

function numberOfBits(bits: string): number {
  const view = new DataView(new ArrayBuffer(8));
  view.setBigUint64(0, BigInt(`0x${bits}`));
  return view.getFloat64(0);
}

function decimalJson(value: Decimal): Json {
  return { exponent: String(value.exponent), unscaled: value.unscaled.toString() };
}

/** The bits a case states for a binary32 held in `value`, NaN as the one the hub states. */
function bits32Of(value: number): string {
  if (Number.isNaN(value)) {
    return '7fc00000';
  }
  // Writing the bits rounds, so a value that is no binary32 is told as one before it is written.
  if (!Object.is(value, Math.fround(value))) {
    return `no binary32, ${String(value)}`;
  }
  const view = new DataView(new ArrayBuffer(4));
  view.setFloat32(0, value);
  return view.getUint32(0).toString(16).padStart(8, '0');
}

/**
 * A reason and an index of the library as a case states them, the index counted from `offset`.
 * An index outside the text is a fault and is thrown as one, never read as a refusal that names
 * none.
 */
function stated(
  text: string,
  offset: number,
  refusal: { readonly reason: string; readonly index: number },
): SyntaxRefusal {
  const index = refusal.index - offset;
  if (!Number.isInteger(index) || index < 0 || index > text.length) {
    throw new RangeError(
      `${refusal.reason} at ${String(refusal.index)} is outside the text "${text}"`,
    );
  }
  return { reason: refusal.reason, index: codePointIndex(text, index) };
}

// ── the limits ──────────────────────────────────────────────────────────────────────────────

/** Each refusal the hub's README lists as a limit, by the name this port's limit kind gives it. */
const PORT_LIMITS: Readonly<Record<string, NumberLimit>> = { exponent: 'EXPONENT', RANGE: 'RANGE' };

/** The README's list of limits, or none where the hub is not found. */
const LISTED = ((): readonly ListedLimit[] | { readonly fault: string } => {
  const where = hubCases(HUB);
  return 'missing' in where ? [] : suiteLimits(where.directory);
})();

/** The refusals the README lists as limits of `format`. */
function limitsOf(format: string): ReadonlySet<string> {
  if ('fault' in LISTED) return new Set();
  return new Set(LISTED.filter((row) => row.reads.includes(format)).map((row) => row.refusal));
}

const MIN_INT64 = -(2n ** 63n);
const MAX_INT64 = 2n ** 63n - 1n;

/** The least and the greatest integer a read holds. */
type Range = readonly [least: bigint, greatest: bigint];

/**
 * The bound a limit's refusal of `text` carries: the end of the read's range its sign is past, or
 * the end of decimal128's exponents. Within the longest text a grammar reads, a decimal is past the
 * least exponent only with a negative exponent written, and past the greatest only without one.
 */
function limitBound(limit: NumberLimit, text: string, range: Range): bigint {
  if (limit === 'RANGE') return text.startsWith('-') ? range[0] : range[1];
  return /[eE]-/u.test(text) ? -6176n : 6144n;
}

/** The bound a constraint's refusal carries under the case's options: a length's, or none. */
function constraintBound(c: HubCase, constraint: string): number | undefined {
  const option = (name: string): unknown => c.options?.[name];
  switch (constraint) {
    case 'MIN_LENGTH':
      return option('min_length') as number;
    case 'MAX_LENGTH':
      return (option('max_length') as number | undefined) ?? 128;
    default:
      return undefined;
  }
}

/** A refusal of the library, as the reader states one. */
type NumberRefusal =
  | { readonly reason: string; readonly index: number }
  | { readonly constraint: string; readonly bound?: number }
  | { readonly limit: NumberLimit; readonly bound: bigint; readonly index?: number };

/** A refusal of the library as data, from what was thrown, or `undefined` where it is none. */
function dataOf(thrown: unknown): NumberRefusal | undefined {
  if (thrown instanceof NumberSyntaxError) return { reason: thrown.reason, index: thrown.index };
  if (thrown instanceof NumberConstraintError) {
    return thrown.bound === undefined
      ? { constraint: thrown.constraint }
      : { constraint: thrown.constraint, bound: thrown.bound };
  }
  if (thrown instanceof NumberLimitError) {
    return thrown.index === undefined
      ? { limit: thrown.limit, bound: thrown.bound }
      : { limit: thrown.limit, bound: thrown.bound, index: thrown.index };
  }
  return undefined;
}

/**
 * How the library's refusals of `text`, read from `offset`, are stated as the case states one. The
 * README's list of limits says which refusal of the case's format is a limit: the library refuses
 * it with its limit kind, of the limit `PORT_LIMITS` names, with the bound of `range` or of
 * decimal128 and with the index the case states, and with no other kind. A constraint carries the
 * bound of a length it was held to and no other. Anything else is stated as a refusal no case
 * states, naming what is wrong, so that the case fails.
 */
function refusals(
  c: HubCase,
  text: string,
  offset = 0,
  range: Range = [MIN_INT64, MAX_INT64],
): {
  readonly syntax: (thrown: unknown) => SyntaxRefusal | undefined;
  readonly constraint: (thrown: unknown) => string | undefined;
  readonly refused: (answer: NumberRefusal) => CaseRefusal;
} {
  const listed = limitsOf(c.format);
  const reasons = (FORMATS[c.format] ?? FORM).reasons;
  const refused = (answer: NumberRefusal): CaseRefusal => {
    if ('reason' in answer) {
      return listed.has(answer.reason)
        ? { reason: `${answer.reason} as a syntax error, which is a limit`, index: undefined }
        : stated(text, offset, answer);
    }
    if ('constraint' in answer) {
      const name = answer.constraint.toLowerCase();
      if (listed.has(name)) return { constraint: `${name} as a constraint, which is a limit` };
      const bound = constraintBound(c, answer.constraint);
      return answer.bound === bound
        ? { constraint: name }
        : { constraint: `${name} with the bound ${String(answer.bound)}, not ${String(bound)}` };
    }
    const name = Object.keys(PORT_LIMITS).find(
      (listedName) => PORT_LIMITS[listedName] === answer.limit && listed.has(listedName),
    );
    if (name === undefined) {
      return { constraint: `the limit ${answer.limit}, which the README lists for no ${c.format}` };
    }
    const bound = limitBound(answer.limit, text, range);
    if (answer.bound !== bound) {
      return { constraint: `${name} with the bound ${String(answer.bound)}, not ${String(bound)}` };
    }
    if (name in reasons) {
      return answer.index === undefined
        ? { reason: name, index: undefined }
        : stated(text, offset, { reason: name, index: answer.index });
    }
    return 'index' in answer ? { constraint: `${name} with an index` } : { constraint: name };
  };
  const ofThrown = (thrown: unknown): CaseRefusal | undefined => {
    const data = dataOf(thrown);
    return data === undefined ? undefined : refused(data);
  };
  return {
    syntax: (thrown) => {
      const said = ofThrown(thrown);
      return said !== undefined && 'reason' in said ? said : undefined;
    },
    constraint: (thrown) => {
      const said = ofThrown(thrown);
      return said !== undefined && 'constraint' in said ? said.constraint : undefined;
    },
    refused,
  };
}

// ── the forms a grammar reads ───────────────────────────────────────────────────────────────

/** The three entry points of one read of a grammar. */
interface Reads<F> {
  readonly parse: (text: string) => F;
  readonly tryParse: (text: string) => F | undefined;
  readonly is: (text: string) => boolean;
}

/**
 * The three reads of one form, of the case's grammar and, with no option, of JSON's too. `name`
 * is the form's in the names of its entry points, `''` for `number`.
 */
function judgeForm<F>(
  c: HubCase,
  text: string,
  name: string,
  reads: (grammar: NumberGrammar) => Reads<F>,
  differs: (form: F, accepted: Json) => string | undefined,
): string[] {
  const grammars: [string, Reads<F>][] = [['grammar', reads(grammarOf(c))]];
  if (c.options === undefined) grammars.push(['JSON_NUMBER_GRAMMAR', reads(JSON_NUMBER_GRAMMAR)]);
  const each = <T>(entry: string, ask: (made: Reads<F>) => () => T): Record<string, () => T> =>
    Object.fromEntries(grammars.map(([of, made]) => [`${of}.${entry}`, ask(made)]));
  const said = refusals(c, text);
  return judgeRead<F, NumberRefusal>(c, {
    raising: each(`parse${name}`, (made) => () => made.parse(text)),
    optional: each(`tryParse${name}`, (made) => () => made.tryParse(text)),
    boolean: each(`is${name === '' ? 'Valid' : name}`, (made) => () => made.is(text)),
    syntax: said.syntax,
    constraint: said.constraint,
    differs,
  });
}

// ── a binary32's value, rounded by the reader ───────────────────────────────────────────────

/** The exact value of a text a case of a float accepts, or the special value it names. */
type ExactText =
  | { readonly special: 'nan' }
  | { readonly special: 'infinity'; readonly negative: boolean }
  | {
      readonly negative: boolean;
      /** The value is `mantissa` times `base` to the power `exponent`. */
      readonly mantissa: bigint;
      readonly base: 2n | 10n;
      readonly exponent: bigint;
    };

/** The exact value of a text the grammar reads as a `number` or a `hex-float`. */
function exactOfText(text: string): ExactText {
  let t = text.replaceAll('_', '');
  const negative = t.startsWith('-');
  if (negative || t.startsWith('+')) t = t.slice(1);
  if (t === '.nan') return { special: 'nan' };
  if (t === '.inf' || t === '.infinity') return { special: 'infinity', negative };
  const integer = (digits: string): bigint =>
    BigInt(digits.startsWith('+') ? digits.slice(1) : digits);
  if (t.startsWith('0x') && /[pP]/u.test(t)) {
    const [significand = '', exponent = '0'] = t.slice(2).split(/[pP]/u);
    const [whole = '', fraction = ''] = significand.split('.');
    return {
      negative,
      mantissa: BigInt(`0x${whole + fraction}`),
      base: 2n,
      exponent: integer(exponent) - 4n * BigInt(fraction.length),
    };
  }
  if (t.startsWith('0x') || t.startsWith('0o') || t.startsWith('0b')) {
    return { negative, mantissa: BigInt(t), base: 2n, exponent: 0n };
  }
  const [significand = '', exponent = '0'] = t.split(/[eE]/u);
  const [whole = '', fraction = ''] = significand.split('.');
  return {
    negative,
    mantissa: BigInt(whole + fraction === '' ? '0' : whole + fraction),
    base: 10n,
    exponent: integer(exponent) - BigInt(fraction.length),
  };
}

/** A binary format: its significand's bits, its smallest quantum, and its largest exponent. */
interface Binary {
  readonly precision: bigint;
  readonly minQuantum: bigint;
  readonly maxExponent: bigint;
}

const BINARY64: Binary = { precision: 53n, minQuantum: -1074n, maxExponent: 1023n };
const BINARY32: Binary = { precision: 24n, minQuantum: -149n, maxExponent: 127n };

/**
 * The value of `format` nearest the finite exact value of a text, rounded once, ties to even, as
 * the `number` that holds it: an infinity past the largest finite value and a zero at or below
 * half the smallest, each of the text's sign. This is the reader's own rounding, in integers.
 */
function nearest(value: Extract<ExactText, { readonly mantissa: bigint }>, format: Binary): number {
  const sign = value.negative ? -1 : 1;
  if (value.mantissa === 0n) return sign * 0;
  // Far past either end of both formats, no power as long as the exponent is made.
  const digits = BigInt(value.mantissa.toString(Number(value.base)).length);
  const lead = digits + value.exponent;
  const far = value.base === 10n ? 400n : 1200n;
  if (lead > far) return sign * Number.POSITIVE_INFINITY;
  if (lead < -far) return sign * 0;
  const power = value.base ** (value.exponent < 0n ? -value.exponent : value.exponent);
  const [numerator, denominator] =
    value.exponent < 0n ? [value.mantissa, power] : [value.mantissa * power, 1n];
  // 2^k <= numerator / denominator < 2^(k + 1)
  let k = BigInt(numerator.toString(2).length - denominator.toString(2).length);
  if (k >= 0n ? numerator < denominator << k : numerator << -k < denominator) k -= 1n;
  let quantum = k - (format.precision - 1n);
  if (quantum < format.minQuantum) quantum = format.minQuantum;
  const [a, b] =
    quantum >= 0n ? [numerator, denominator << quantum] : [numerator << -quantum, denominator];
  let count = a / b;
  const twice = 2n * (a - count * b);
  if (twice > b || (twice === b && (count & 1n) === 1n)) count += 1n;
  if (count === 1n << format.precision) {
    count >>= 1n;
    quantum += 1n;
  }
  if (quantum + format.precision - 1n > format.maxExponent) {
    return sign * Number.POSITIVE_INFINITY;
  }
  return sign * Number(count) * 2 ** Number(quantum);
}

/**
 * A case of a binary32 as the reader holds the port to it: the case's own, or, where the hub lists
 * this port as rounding twice, one that accepts the binary32 nearest the binary64 nearest the
 * text's exact value, or that refuses it for the constraint `refuse_overflow` where that is an
 * infinity and the case sets `refuse_overflow` or the read reads no infinity, as the hub's README
 * has it since the pin. The case's own is first held to the reader's rounding once, so that the
 * rounding twice is the reader's arithmetic, checked against the hub's, and not the port's.
 */
function binary32Case(c: HubCase, text: string): HubCase | { readonly fault: string } {
  const { accepted, ...rest } = c;
  if (accepted === undefined) return c;
  const exact = exactOfText(text);
  if ('special' in exact) return c;
  const once = bits32Of(nearest(exact, BINARY32));
  if (once !== accepted) {
    return {
      fault: `the reader rounds the text once to ${once}, and the case states ${JSON.stringify(accepted)}`,
    };
  }
  if (!ROUNDS_BINARY32_TWICE) return c;
  const twice = Math.fround(nearest(exact, BINARY64));
  // Where that is an infinity, a read that reads none, or a case that sets `refuse_overflow`,
  // refuses it, by the hub's README as it reads since the pin.
  const readsInfinity = c.format === 'binary32' && on(c, 'allow_special_values');
  return (on(c, 'refuse_overflow') || !readsInfinity) && !Number.isFinite(twice)
    ? { ...rest, refused: { constraint: 'refuse_overflow' } }
    : { ...rest, accepted: bits32Of(twice) };
}

/** A scan from the start of the text, and one from a place in a larger text. */
function judgeScan(c: HubCase, text: string): string[] {
  const grammar = grammarOf(c);
  // Every character before the end of a number is ASCII, so the end a case states in code
  // points is the same number in the units the library counts, and any other number differs.
  const differs = (end: number, accepted: Json): string | undefined =>
    jsonDiffers({ end }, accepted);
  const buffer = BEFORE + text;
  const from = BEFORE.length;
  return [
    ...judgeRead<number>(c, {
      raising: { 'grammar.scan': () => grammar.scan(text) },
      optional: { 'grammar.tryScan': () => grammar.tryScan(text) },
      syntax: refusals(c, text).syntax,
      differs,
    }),
    ...judgeRead<number>(c, {
      raising: { 'grammar.scan(text, from)': () => grammar.scan(buffer, from) - from },
      optional: {
        'grammar.tryScan(text, from)': () => {
          const end = grammar.tryScan(buffer, from);
          return end === undefined ? undefined : end - from;
        },
      },
      syntax: refusals(c, text, from).syntax,
      differs,
    }),
  ];
}

// ── the typed reads ─────────────────────────────────────────────────────────────────────────

/** The two entry points of one read of a format. */
interface TypedReads<V> {
  readonly parse: (text: string) => V;
  readonly tryParse: (text: string) => V | undefined;
}

function isOptionRefusal(thrown: unknown): boolean {
  return thrown instanceof RangeError && !isNumberParserError(thrown);
}

/** A case whose options make no grammar, which every read of a text is of. */
function judgeGrammarOptions(c: HubCase): string[] {
  return judgeOptions(c, { numberGrammar: () => grammarOf(c) }, isOptionRefusal);
}

/** The formats of a case, each made of its options: the one its format names, by its factory. */
interface Made {
  readonly name: string;
  readonly make: () => unknown;
  readonly width?: 'BINARY64' | 'BINARY32';
}

function madeOf(c: HubCase): Made {
  const bounds = boundsOf(c);
  const grammar = grammarOptionsOf(c);
  switch (c.format) {
    case 'int64':
    case 'integer':
      return {
        name: 'integerFormat',
        make: () =>
          integerFormat({
            ...grammar,
            allowIntegralDecimals: on(c, 'allow_integral_decimals'),
            ...bounds,
          }),
      };
    case 'decimal':
      return { name: 'decimalFormat', make: () => decimalFormat({ ...grammar, ...bounds }) };
    default: {
      const width = c.format === 'binary32' || c.format === 'hex-float32' ? 'BINARY32' : 'BINARY64';
      return {
        name: 'floatFormat',
        width,
        make: () =>
          floatFormat({ ...grammar, width, refuseOverflow: on(c, 'refuse_overflow'), ...bounds }),
      };
    }
  }
}

function judgeTyped(c: HubCase): string[] {
  const bounds = boundsOf(c);
  const made = outcomeOf(() => grammarOf(c));
  // Options a grammar refuses are judged before a format is asked for one.
  if ('thrown' in made) return judgeGrammarOptions(c);
  const grammar = made.value;
  const factory = madeOf(c);
  const judged = { ...bounds, ...(factory.width === undefined ? {} : { width: factory.width }) };

  if (c.refused?.options === true) {
    const out = judgeOptions(c, { [factory.name]: factory.make }, isOptionRefusal);
    if (numberOptionViolations(judged).length === 0) {
      out.push('numberOptionViolations found none, expected a refusal of the options');
    }
    return out;
  }

  const text = c.input;
  if (text === undefined) return ['the case holds no input, and a typed read reads a text'];
  const out: string[] = [];
  if (numberOptionViolations(judged).length > 0) {
    out.push('numberOptionViolations found one, and the case makes a format');
  }
  const format = factory.make();
  const standard =
    factory.name === 'integerFormat'
      ? STANDARD_INTEGER_FORMAT
      : factory.name === 'decimalFormat'
        ? STANDARD_DECIMAL_FORMAT
        : factory.width === 'BINARY64'
          ? STANDARD_FLOAT_FORMAT
          : floatFormat({ width: 'BINARY32' });
  const formats: [string, unknown][] = [[factory.name, format]];
  if (c.options === undefined) formats.push(['the standard format', standard]);
  /** One read of each format, by its name. */
  const read = <V>(
    target: string,
    reads: (made: never) => TypedReads<V>,
    differs: (value: V, accepted: Json) => string | undefined,
    held: HubCase = c,
  ): string[] => {
    const each = <T>(entry: string, ask: (made: TypedReads<V>) => T): Record<string, T> =>
      Object.fromEntries(
        formats.map(([of, made]) => [`${of}.${entry}`, ask(reads(made as never))]),
      );
    const said = refusals(c, text);
    return judgeRead<V>(held, {
      raising: each(`read${target}`, (made) => () => made.parse(text)),
      optional: each(`tryRead${target}`, (made) => () => made.tryParse(text)),
      syntax: said.syntax,
      constraint: said.constraint,
      differs,
    });
  };
  const integer = (value: bigint, accepted: Json): string | undefined =>
    jsonDiffers(value.toString(), accepted);
  const binary64 = (value: number, accepted: Json): string | undefined =>
    jsonDiffers(bitsOf(value), accepted);
  /** The read of a binary32, of a number or of a hexadecimal float. */
  const read32 = (target: string, reads: (made: never) => TypedReads<number>): string[] => {
    const held = binary32Case(c, text);
    return 'fault' in held
      ? [held.fault]
      : read(target, reads, (value, accepted) => jsonDiffers(bits32Of(value), accepted), held);
  };
  type I = ReturnType<typeof integerFormat>;
  type F = ReturnType<typeof floatFormat>;
  type D = ReturnType<typeof decimalFormat>;
  switch (c.format) {
    case 'int64':
      return [
        ...out,
        ...read('Int64', (p: I) => ({ parse: p.readInt64, tryParse: p.tryReadInt64 }), integer),
        ...judgeSafeInteger(c, format as I, text),
        ...judgeWritten(c, text),
      ];
    case 'integer':
      return [
        ...out,
        ...read('', (p: I) => ({ parse: p.read, tryParse: p.tryRead }), integer),
        ...judgeWritten(c, text),
      ];
    case 'binary64':
      return [
        ...out,
        ...read('', (p: F) => ({ parse: p.read, tryParse: p.tryRead }), binary64),
        ...judgeWritten(c, text),
      ];
    case 'binary32':
      return [
        ...out,
        ...read32('', (p: F) => ({ parse: p.read, tryParse: p.tryRead })),
        ...judgeWritten(c, text),
      ];
    case 'hex-float':
      return [
        ...out,
        ...read(
          'HexFloat',
          (p: F) => ({ parse: p.readHexFloat, tryParse: p.tryReadHexFloat }),
          binary64,
        ),
        ...judgeIsHexFloat(c, grammar, text),
      ];
    case 'hex-float32':
      return [
        ...out,
        ...read32('HexFloat', (p: F) => ({
          parse: p.readHexFloat,
          tryParse: p.tryReadHexFloat,
        })),
        ...judgeIsHexFloat(c, grammar, text),
      ];
    default:
      return [
        ...out,
        ...read(
          '',
          (p: D) => ({ parse: p.read, tryParse: p.tryRead }),
          (value, accepted) => jsonDiffers(decimalJson(value), accepted),
        ),
        ...judgeWritten(c, text),
      ];
  }
}

/** `isHexFloat` answers of the form alone: a text an overflow or a bound refuses has it. */
function judgeIsHexFloat(c: HubCase, grammar: NumberGrammar, text: string): string[] {
  const refused = c.refused;
  const unformed =
    refused !== undefined &&
    refused.constraint !== 'refuse_overflow' &&
    !BOUNDS.some((bound) => bound === refused.constraint);
  const is = outcomeOf(() => grammar.isHexFloat(text));
  if ('thrown' in is) return [`grammar.isHexFloat threw ${describeThrown(is.thrown)}`];
  return is.value === !unformed ? [] : [`grammar.isHexFloat answered ${String(is.value)}`];
}

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);

/**
 * `readSafeInteger`, which the hub has no format for, held to what an `int64` case says of it: a
 * text refused as an `int64` is refused the same way, an `int64` that is a safe integer is read as
 * that `number`, and one that is not is past the limit `RANGE` at 0, of -(2^53 - 1) to 2^53 - 1. A
 * text refused for its length is refused so here, and an `int64` that breaks another constraint is
 * refused for it, or as `RANGE` at 0, the case not stating which side of 2^53 its value is.
 */
function judgeSafeInteger(
  c: HubCase,
  format: ReturnType<typeof integerFormat>,
  text: string,
): string[] {
  const read = outcomeOf(() => format.readSafeInteger(text));
  const quiet = outcomeOf(() => format.tryReadSafeInteger(text));
  const out: string[] = [];
  const said = refusals(c, text, 0, [-MAX_SAFE, MAX_SAFE]);
  const range = (thrown: unknown): boolean => {
    const refusal = said.syntax(thrown);
    return refusal?.reason === 'RANGE' && refusal.index === 0;
  };
  let accepts = false;
  if (typeof c.accepted === 'string') {
    const value = BigInt(c.accepted);
    if (value >= -MAX_SAFE && value <= MAX_SAFE) {
      accepts = true;
      if (!('value' in read) || read.value !== Number(value)) {
        out.push(`format.readSafeInteger did not read ${c.accepted}`);
      }
    } else if (!('thrown' in read) || !range(read.thrown)) {
      out.push(`format.readSafeInteger did not refuse ${c.accepted} as RANGE at 0`);
    }
  } else if ('value' in read) {
    out.push(`format.readSafeInteger accepted ${String(read.value)}, and the int64 is refused`);
  } else if (c.refused?.constraint !== undefined) {
    const named = said.constraint(read.thrown) === c.refused.constraint;
    if (
      !named &&
      (LENGTHS.some((length) => length === c.refused?.constraint) || !range(read.thrown))
    ) {
      out.push(`format.readSafeInteger threw ${describeThrown(read.thrown)}`);
    }
  } else {
    const refusal = said.syntax(read.thrown);
    if (refusal?.reason !== c.refused?.reason || refusal?.index !== c.refused?.index) {
      out.push(`format.readSafeInteger threw ${describeThrown(read.thrown)}`);
    }
  }
  if ('thrown' in quiet) {
    out.push(`format.tryReadSafeInteger threw ${describeThrown(quiet.thrown)}`);
  } else if ((quiet.value !== undefined) !== accepts) {
    out.push(`format.tryReadSafeInteger answered ${String(quiet.value)}`);
  }
  return out;
}

/**
 * Where a case refuses a text for a bound or the step, the value read with no bound written by the
 * format of all the case's options, which in place of the parser's `violation` judges a value: the
 * write is refused for the same constraint. Of a float, the step judges the text written and not
 * the value, so a float refused for the step asks no write.
 */
function judgeWritten(c: HubCase, text: string): string[] {
  const format = FORMATS[c.format] ?? FORM;
  if (!asksJudgement(c, format)) return [];
  const expected = c.refused?.constraint;
  if (expected === undefined || UNREAD[c.format]?.includes(expected) === true) return [];
  const float = c.format === 'binary64' || c.format === 'binary32';
  if (float && expected === 'multiple_of') return [];
  const unbounded = madeOf(withoutConstraints(c, format)).make() as {
    readonly tryRead: (text: string) => unknown;
  };
  const value = unbounded.tryRead(text);
  if (value === undefined) return ['the text the case judges by its value reads to none'];
  const bounded = madeOf(c).make() as { readonly write: (value: never) => string };
  const written = outcomeOf(() => bounded.write(value as never));
  if ('value' in written) return [`the write of the value read wrote ${written.value}`];
  const named = refusals(c, text).constraint(written.thrown);
  return named === expected
    ? []
    : [`the write of the value read threw ${describeThrown(written.thrown)}, expected ${expected}`];
}

// ── the writer ──────────────────────────────────────────────────────────────────────────────

const EVERY_SWITCH = floatFormat({
  allowPlusSign: true,
  allowLeadingPoint: true,
  allowSeparators: true,
  allowRadixPrefixes: true,
  allowSpecialValues: true,
});

function judgeBinary64Text(c: HubCase): string[] {
  if (typeof c.value !== 'string')
    return ['the value of a binary64-text case is no string of bits'];
  const value = numberOfBits(c.value);
  const out = judgeWrite(c, () => floatText(value));
  const back = outcomeOf(() => EVERY_SWITCH.read(floatText(value)));
  if ('thrown' in back) {
    out.push(`the text written was read back as ${describeThrown(back.thrown)}`);
  } else if (bitsOf(back.value) !== c.value) {
    out.push(`the text written was read back as ${bitsOf(back.value)}`);
  }
  return out;
}

function judge(c: HubCase): string[] {
  if (c.format === 'binary64-text') return judgeBinary64Text(c);
  if (FORMATS[c.format]?.options.includes('min') === true) return judgeTyped(c);
  if (c.refused?.options === true) return judgeGrammarOptions(c);
  const text = c.input;
  if (text === undefined) return ['the case holds no input, and the format reads a text'];
  switch (c.format) {
    case 'number':
      return judgeForm(
        c,
        text,
        '',
        (g) => ({ parse: g.parse, tryParse: g.tryParse, is: g.isValid }),
        (form, accepted) => jsonDiffers(formJson(form), accepted),
      );
    case 'rational':
      return judgeForm(
        c,
        text,
        'Rational',
        (g) => ({
          parse: g.parseRational,
          tryParse: g.tryParseRational,
          is: g.isRational,
        }),
        (form, accepted) => jsonDiffers(rationalJson(form), accepted),
      );
    case 'complex':
      return judgeForm(
        c,
        text,
        'Complex',
        (g) => ({
          parse: g.parseComplex,
          tryParse: g.tryParseComplex,
          is: g.isComplex,
        }),
        (form, accepted) => jsonDiffers(complexJson(form), accepted),
      );
    case 'scan':
      return judgeScan(c, text);
    default:
      return [`no question of the library is the format ${c.format}`];
  }
}

/** What the suite comes to at the pinned commit. It changes with the pin. */
const COUNTS: Counts = { run: 7223, skipped: { octets: 779 } };

/** The capabilities this port lacks, as the hub's `docs/differences.md` lists them. */
const DECLARED = { octets: 'every read takes a string, and none takes octets' };

describeHubSuite(HUB, FORMATS, judge, COUNTS, CHANGED, DECLARED);

describe("the hub's README", () => {
  // Where the hub is not found, describeHubSuite skips its cases or fails, as the setting says.
  it.skipIf('missing' in hubCases(HUB))("lists as limits this port's limits, and no other", () => {
    if ('fault' in LISTED) throw new Error(`README.md ${LISTED.fault}`);
    expect(LISTED).toEqual([
      { refusal: 'exponent', reads: ['decimal'] },
      { refusal: 'RANGE', reads: ['int64'] },
    ]);
    expect(LISTED.map((row) => row.refusal).sort()).toEqual(Object.keys(PORT_LIMITS).sort());
    // Each is a reason or a constraint that a case of each format it reads may state.
    for (const { refusal, reads } of LISTED) {
      for (const format of reads) {
        const stated = FORMATS[format];
        expect(stated, format).toBeDefined();
        expect(
          refusal in (stated?.reasons ?? {}) || stated?.constraints.includes(refusal) === true,
          `${refusal} of ${format}`,
        ).toBe(true);
      }
    }
  });
});
