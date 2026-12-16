import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  type ComplexForm,
  type Decimal,
  floatText,
  JSON_NUMBER_GRAMMAR,
  NumberConstraintError,
  type NumberConstraintOptions,
  type NumberForm,
  type NumberGrammar,
  numberFormToBigInt,
  numberGrammar,
  numberOptionViolations,
  type NumberParser,
  numberParser,
  type NumberRefusal,
  type NumberSign,
  NumberSyntaxError,
  type NumberSyntaxRefusal,
  type RationalForm,
} from '../../src/index.js';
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
  outcomeOf,
  type SyntaxRefusal,
  withoutConstraints,
} from './suite.js';

/**
 * ltr8-number's stated cases, each asked of every entry point of `src/` that answers its
 * format: a grammar's three reads of each form and its two scans; a parser's two reads of each
 * target with `violation` beside them, and the grammar's `isHexFloat` beside those of a hexadecimal
 * float; the refusal answered as data beside each raising read; the writer of a binary64; the two
 * judges of a parser's options; and what makes a grammar, for options that make none. A case with no
 * options is
 * asked of the grammar of JSON and a parser of it too, the reads the port has with no option given.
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
 * The rules the hub's README lists for a format: constraints its parser holds every value to, which
 * no option sets. Every read of the format holds one, so no read gives a value that breaks it, and
 * the judgement of a value is not asked of a case refused for one.
 */
const RULES: Readonly<Record<string, readonly string[]>> = { decimal: ['exponent'] };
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
const FLOAT = typed('refuse_overflow', { ...SYNTAX, RANGE: true });

const FORMATS: Readonly<Record<string, Format>> = {
  number: FORM,
  scan: SCAN,
  rational: FORM,
  complex: FORM,
  int64: typed('allow_integral_decimals', RANGED),
  // An integer of any size is one, and is held to the length alone.
  integer: typed('allow_integral_decimals', INTEGER),
  // A decimal's exponent is held to decimal128's, a rule of the format that no option sets.
  decimal: typed(undefined, { ...SYNTAX, SPECIAL_VALUE: true }, RULES.decimal),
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

function grammarOf(c: HubCase): NumberGrammar {
  const { min_length: minLength, max_length: maxLength } = c.options ?? {};
  return numberGrammar({
    allowPlusSign: on(c, 'allow_plus_sign'),
    allowLeadingPoint: on(c, 'allow_leading_point'),
    allowSeparators: on(c, 'allow_separators'),
    allowRadixPrefixes: on(c, 'allow_radix_prefixes'),
    allowSpecialValues: on(c, 'allow_special_values'),
    // What is no number is the grammar's to refuse, which fails the case.
    ...(minLength === undefined ? {} : { minLength: minLength as number }),
    ...(maxLength === undefined ? {} : { maxLength: maxLength as number }),
  });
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

function boundsOf(c: HubCase): NumberConstraintOptions {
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
    imaginary: form.imaginaryMagnitude,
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
function stated(text: string, offset: number, refusal: NumberSyntaxRefusal): SyntaxRefusal {
  const index = refusal.index - offset;
  if (!Number.isInteger(index) || index < 0 || index > text.length) {
    throw new RangeError(
      `${refusal.reason} at ${String(refusal.index)} is outside the text "${text}"`,
    );
  }
  return { reason: refusal.reason, index: codePointIndex(text, index) };
}

/** The library's syntax refusal in what was thrown, its index counted from `offset`. */
function syntaxOf(text: string, offset = 0): (thrown: unknown) => SyntaxRefusal | undefined {
  return (thrown) =>
    thrown instanceof NumberSyntaxError ? stated(text, offset, thrown) : undefined;
}

function constraintOf(thrown: unknown): string | undefined {
  return thrown instanceof NumberConstraintError ? thrown.constraint.toLowerCase() : undefined;
}

/** A refusal the library answered as data, its index counted from `offset`. */
function refusedOf(text: string, offset = 0): (answer: NumberRefusal) => CaseRefusal {
  return (answer) =>
    'constraint' in answer
      ? { constraint: answer.constraint.toLowerCase() }
      : stated(text, offset, answer);
}

// ── the forms a grammar reads ───────────────────────────────────────────────────────────────

/** The four entry points of one read of a grammar. */
interface Reads<F> {
  readonly parse: (text: string) => F;
  readonly tryParse: (text: string) => F | undefined;
  readonly is: (text: string) => boolean;
  readonly refusal: (text: string) => NumberRefusal | undefined;
}

/**
 * The three reads of one form and its refusal as data, of the case's grammar and, with no
 * option, of JSON's too. `name` is the form's in the names of its entry points, `''` for
 * `number`.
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
  const refusal =
    name === '' ? 'refusal' : `${name.charAt(0).toLowerCase()}${name.slice(1)}Refusal`;
  const each = <T>(entry: string, ask: (made: Reads<F>) => () => T): Record<string, () => T> =>
    Object.fromEntries(grammars.map(([of, made]) => [`${of}.${entry}`, ask(made)]));
  return judgeRead<F, NumberRefusal>(c, {
    raising: each(`parse${name}`, (made) => () => made.parse(text)),
    optional: each(`tryParse${name}`, (made) => () => made.tryParse(text)),
    boolean: each(`is${name === '' ? 'Valid' : name}`, (made) => () => made.is(text)),
    syntax: syntaxOf(text),
    constraint: constraintOf,
    differs,
    refusal: each(refusal, (made) => () => made.refusal(text)),
    refused: refusedOf(text),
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
 * text's exact value, or that refuses it as `RANGE` at 0 where that is an infinity and the case sets
 * `refuse_overflow`. The case's own is first held to the reader's rounding once, so that the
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
  return on(c, 'refuse_overflow') && !Number.isFinite(twice)
    ? { ...rest, refused: { reason: 'RANGE', index: 0 } }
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
    ...judgeRead<number, NumberSyntaxRefusal>(c, {
      raising: { 'grammar.scan': () => grammar.scan(text) },
      optional: { 'grammar.tryScan': () => grammar.tryScan(text) },
      syntax: syntaxOf(text),
      differs,
      refusal: { 'grammar.scanRefusal': () => grammar.scanRefusal(text) },
      refused: refusedOf(text),
    }),
    ...judgeRead<number, NumberSyntaxRefusal>(c, {
      raising: { 'grammar.scan(text, from)': () => grammar.scan(buffer, from) - from },
      optional: {
        'grammar.tryScan(text, from)': () => {
          const end = grammar.tryScan(buffer, from);
          return end === undefined ? undefined : end - from;
        },
      },
      syntax: syntaxOf(text, from),
      differs,
      refusal: { 'grammar.scanRefusal(text, from)': () => grammar.scanRefusal(buffer, from) },
      refused: refusedOf(text, from),
    }),
  ];
}

// ── the typed reads ─────────────────────────────────────────────────────────────────────────

/** The three entry points of one read of a parser. */
interface TypedReads<V> {
  readonly parse: (text: string) => V;
  readonly tryParse: (text: string) => V | undefined;
  readonly refusal: (text: string) => NumberRefusal | undefined;
}

function isOptionRefusal(thrown: unknown): boolean {
  return thrown instanceof RangeError && !(thrown instanceof NumberConstraintError);
}

/** A case whose options make no grammar, which every read of a text is of. */
function judgeGrammarOptions(c: HubCase): string[] {
  return judgeOptions(c, { numberGrammar: () => grammarOf(c) }, isOptionRefusal);
}

function judgeTyped(c: HubCase): string[] {
  const bounds = boundsOf(c);
  const made = outcomeOf(() => grammarOf(c));
  // Options a grammar refuses are judged before a parser is asked for one.
  if ('thrown' in made) return judgeGrammarOptions(c);
  const grammar = made.value;
  const options = {
    grammar,
    allowIntegralDecimals: on(c, 'allow_integral_decimals'),
    refuseOverflow: on(c, 'refuse_overflow'),
    ...bounds,
  };

  if (c.refused?.options === true) {
    const out = judgeOptions(c, { numberParser: () => numberParser(options) }, isOptionRefusal);
    if (numberOptionViolations(bounds).length === 0) {
      out.push('numberOptionViolations found none, expected a refusal of the options');
    }
    return out;
  }

  const text = c.input;
  if (text === undefined) return ['the case holds no input, and a typed read reads a text'];
  const out: string[] = [];
  if (numberOptionViolations(bounds).length > 0) {
    out.push('numberOptionViolations found one, and the case builds a parser');
  }
  const parser = numberParser(options);
  const parsers: [string, NumberParser][] = [['parser', parser]];
  if (c.options === undefined) {
    parsers.push(['the parser of JSON', numberParser({ grammar: JSON_NUMBER_GRAMMAR })]);
  }
  /** One read of each parser, by the name of its `parse...` less the `parse`. */
  const read = <V>(
    target: string,
    reads: (made: NumberParser) => TypedReads<V>,
    differs: (value: V, accepted: Json) => string | undefined,
    held: HubCase = c,
  ): string[] => {
    const each = <T>(entry: string, ask: (made: TypedReads<V>) => T): Record<string, T> =>
      Object.fromEntries(parsers.map(([of, made]) => [`${of}.${entry}`, ask(reads(made))]));
    return judgeRead<V, NumberRefusal>(held, {
      raising: each(`parse${target}`, (made) => () => made.parse(text)),
      optional: each(`tryParse${target}`, (made) => () => made.tryParse(text)),
      syntax: syntaxOf(text),
      constraint: constraintOf,
      refusal: each(
        `${target.charAt(0).toLowerCase()}${target.slice(1)}Refusal`,
        (made) => () => made.refusal(text),
      ),
      refused: refusedOf(text),
      differs,
    });
  };
  const integer = (value: bigint, accepted: Json): string | undefined =>
    jsonDiffers(value.toString(), accepted);
  const binary64 = (value: number, accepted: Json): string | undefined =>
    jsonDiffers(bitsOf(value), accepted);
  /** The read of a binary32, of a number or of a hexadecimal float. */
  const read32 = (target: string, reads: (made: NumberParser) => TypedReads<number>): string[] => {
    const held = binary32Case(c, text);
    return 'fault' in held
      ? [held.fault]
      : read(target, reads, (value, accepted) => jsonDiffers(bits32Of(value), accepted), held);
  };
  switch (c.format) {
    case 'int64':
      return [
        ...out,
        ...read(
          'Int64',
          (p) => ({ parse: p.parseInt64, tryParse: p.tryParseInt64, refusal: p.int64Refusal }),
          integer,
        ),
        ...judgeSafeInteger(c, parser, text),
        ...judgeViolation(c, parser, text),
      ];
    case 'integer':
      return [
        ...out,
        ...read(
          'BigInt',
          (p) => ({ parse: p.parseBigInt, tryParse: p.tryParseBigInt, refusal: p.bigIntRefusal }),
          integer,
        ),
        ...judgeViolation(c, parser, text),
      ];
    case 'binary64':
      return [
        ...out,
        ...read(
          'Number',
          (p) => ({ parse: p.parseNumber, tryParse: p.tryParseNumber, refusal: p.numberRefusal }),
          binary64,
        ),
        ...judgeViolation(c, parser, text),
      ];
    case 'binary32':
      return [
        ...out,
        ...read32('Binary32', (p) => ({
          parse: p.parseBinary32,
          tryParse: p.tryParseBinary32,
          refusal: p.binary32Refusal,
        })),
        ...judgeViolation(c, parser, text),
      ];
    case 'hex-float':
      return [
        ...out,
        ...read(
          'HexFloat',
          (p) => ({
            parse: p.parseHexFloat,
            tryParse: p.tryParseHexFloat,
            refusal: p.hexFloatRefusal,
          }),
          binary64,
        ),
        ...judgeIsHexFloat(c, grammar, text),
        ...judgeViolation(c, parser, text),
      ];
    case 'hex-float32':
      return [
        ...out,
        ...read32('HexFloat32', (p) => ({
          parse: p.parseHexFloat32,
          tryParse: p.tryParseHexFloat32,
          refusal: p.hexFloat32Refusal,
        })),
        ...judgeIsHexFloat(c, grammar, text),
        ...judgeViolation(c, parser, text),
      ];
    default:
      return [
        ...out,
        ...read(
          'Decimal',
          (p) => ({
            parse: p.parseDecimal,
            tryParse: p.tryParseDecimal,
            refusal: p.decimalRefusal,
          }),
          (value, accepted) => jsonDiffers(decimalJson(value), accepted),
        ),
        ...judgeViolation(c, parser, text),
      ];
  }
}

/** `isHexFloat` answers of the form alone: a text a value's range or a bound refuses has it. */
function judgeIsHexFloat(c: HubCase, grammar: NumberGrammar, text: string): string[] {
  const refused = c.refused;
  const unformed =
    refused !== undefined &&
    refused.reason !== 'RANGE' &&
    !BOUNDS.some((bound) => bound === refused.constraint);
  const is = outcomeOf(() => grammar.isHexFloat(text));
  if ('thrown' in is) return [`grammar.isHexFloat threw ${describeThrown(is.thrown)}`];
  return is.value === !unformed ? [] : [`grammar.isHexFloat answered ${String(is.value)}`];
}

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);

/**
 * `parseSafeInteger`, which the hub has no format for, held to what a `long` case says of it: a
 * text refused as a `long` is refused the same way, a `long` that is a safe integer is read as
 * that `number`, and one that is not is `RANGE` at 0. A text refused for its length is refused so
 * here, and a `long` that breaks another constraint is
 * refused for it, or as `RANGE` at 0, the case not stating which side of 2^53 its value is.
 * `safeIntegerRefusal` is held to the same, and to answering what `parseSafeInteger` threw.
 */
function judgeSafeInteger(c: HubCase, parser: NumberParser, text: string): string[] {
  const read = outcomeOf(() => parser.parseSafeInteger(text));
  const quiet = outcomeOf(() => parser.tryParseSafeInteger(text));
  const out: string[] = [];
  const range = (thrown: unknown): boolean => {
    const refusal = syntaxOf(text)(thrown);
    return refusal?.reason === 'RANGE' && refusal.index === 0;
  };
  let accepts = false;
  if (typeof c.accepted === 'string') {
    const value = BigInt(c.accepted);
    if (value >= -MAX_SAFE && value <= MAX_SAFE) {
      accepts = true;
      if (!('value' in read) || read.value !== Number(value)) {
        out.push(`parser.parseSafeInteger did not read ${c.accepted}`);
      }
    } else if (!('thrown' in read) || !range(read.thrown)) {
      out.push(`parser.parseSafeInteger did not refuse ${c.accepted} as RANGE at 0`);
    }
  } else if ('value' in read) {
    out.push(`parser.parseSafeInteger accepted ${String(read.value)}, and the long is refused`);
  } else if (c.refused?.constraint !== undefined) {
    const named = constraintOf(read.thrown) === c.refused.constraint;
    if (
      !named &&
      (LENGTHS.some((length) => length === c.refused?.constraint) || !range(read.thrown))
    ) {
      out.push(`parser.parseSafeInteger threw ${describeThrown(read.thrown)}`);
    }
  } else {
    const refusal = syntaxOf(text)(read.thrown);
    if (refusal?.reason !== c.refused?.reason || refusal?.index !== c.refused?.index) {
      out.push(`parser.parseSafeInteger threw ${describeThrown(read.thrown)}`);
    }
  }
  if ('thrown' in quiet) {
    out.push(`parser.tryParseSafeInteger threw ${describeThrown(quiet.thrown)}`);
  } else if ((quiet.value !== undefined) !== accepts) {
    out.push(`parser.tryParseSafeInteger answered ${String(quiet.value)}`);
  }
  const answer = outcomeOf(() => parser.safeIntegerRefusal(text));
  if ('thrown' in answer) {
    out.push(`parser.safeIntegerRefusal threw ${describeThrown(answer.thrown)}`);
    return out;
  }
  const answered = answer.value === undefined ? undefined : refusedOf(text)(answer.value);
  const told = answer.value === undefined ? 'nothing' : JSON.stringify(answer.value);
  if (answer.value !== undefined && !Object.isFrozen(answer.value)) {
    out.push('parser.safeIntegerRefusal answered data that is not frozen');
  }
  if (accepts) {
    if (answered !== undefined) {
      out.push(`parser.safeIntegerRefusal answered ${told} of a safe integer`);
    }
  } else if (answered === undefined) {
    out.push('parser.safeIntegerRefusal answered nothing of a text refused');
  } else if ('constraint' in answered) {
    if (answered.constraint !== c.refused?.constraint) {
      out.push(`parser.safeIntegerRefusal answered ${told}`);
    }
  } else if (
    typeof c.accepted === 'string' || c.refused?.constraint !== undefined
      ? answered.reason !== 'RANGE' || answered.index !== 0
      : answered.reason !== c.refused?.reason || answered.index !== c.refused.index
  ) {
    out.push(`parser.safeIntegerRefusal answered ${told}`);
  }
  // What is answered as data is what the raising read threw, whichever of the two a case admits.
  const thrown =
    'thrown' in read
      ? (syntaxOf(text)(read.thrown) ?? { constraint: constraintOf(read.thrown) })
      : undefined;
  if (JSON.stringify(answered) !== JSON.stringify(thrown)) {
    out.push(`parser.safeIntegerRefusal answered ${told}, and parseSafeInteger did otherwise`);
  }
  return out;
}

/**
 * The power of two or of ten that stands for every further one, either side of zero: no bound and no
 * step a parser takes tells two such values apart, and a decimal's exponent is a safe integer.
 */
const FAR = 40_000;

function near(exponent: number): number {
  return Math.min(Math.max(exponent, -FAR), FAR);
}

/**
 * The exact value `form` writes, as near as {@link FAR} has it: a `bigint` for an integer, a decimal
 * for a float, and the binary64 a special value is.
 */
function exactOfForm(form: NumberForm): bigint | Decimal | number {
  switch (form.kind) {
    case 'INTEGER':
    case 'BASED_INTEGER':
      return numberFormToBigInt(form);
    case 'SPECIAL_VALUE':
      return form.special === 'NAN'
        ? Number.NaN
        : form.sign === 'MINUS'
          ? Number.NEGATIVE_INFINITY
          : Number.POSITIVE_INFINITY;
    case 'FLOAT': {
      const plain = (digits: string | undefined): string => (digits ?? '').replaceAll('_', '');
      const fraction = plain(form.fractionDigits);
      const magnitude = BigInt(plain(form.integerPart) + fraction);
      const exponent =
        (form.exponent === undefined
          ? 0
          : Number(plain(form.exponent.digits)) * (form.exponent.sign === 'MINUS' ? -1 : 1)) -
        fraction.length;
      return { unscaled: form.sign === 'MINUS' ? -magnitude : magnitude, exponent: near(exponent) };
    }
  }
}

/** The exact value of a hexadecimal float, as a decimal, as near as {@link FAR} has it. */
function exactOfHexFloat(text: string): Decimal | undefined {
  const exact = exactOfText(text);
  if ('special' in exact || exact.base !== 2n) return undefined;
  const power = near(Number(exact.exponent));
  const magnitude =
    power < 0 ? exact.mantissa * 5n ** BigInt(-power) : exact.mantissa << BigInt(power);
  return { unscaled: exact.negative ? -magnitude : magnitude, exponent: Math.min(power, 0) };
}

/**
 * `parser.violation`, asked of the value the case's read answers under no bound: none for a
 * text the case accepts, and the case's constraint for one it refuses for a constraint. That
 * value is read by a parser of the same switches, lengths, `allowIntegralDecimals` and
 * `refuseOverflow`, which say how a text is read and name no constraint on the value, with no
 * bound.
 *
 * A float of a finite text is rounded from it, and the hub's README has every bound judge the
 * exact value ("not the value read"), so the exact value is asked in its place.
 */
function judgeViolation(c: HubCase, parser: NumberParser, text: string): string[] {
  const format = FORMATS[c.format] ?? FORM;
  if (!asksJudgement(c, format)) return [];
  const expected = c.refused?.constraint;
  if (expected !== undefined && RULES[c.format]?.includes(expected) === true) return [];
  const unbounded = numberParser({
    grammar: grammarOf(withoutConstraints(c, format)),
    allowIntegralDecimals: parser.options.allowIntegralDecimals,
    refuseOverflow: parser.options.refuseOverflow,
  });
  const hexadecimal = c.format === 'hex-float' || c.format === 'hex-float32';
  const form = unbounded.options.grammar.tryParse(text);
  if (form === undefined && !hexadecimal) {
    return ['the text the case judges by its value is no number'];
  }
  const judged = hexadecimal
    ? exactOfHexFloat(text)
    : c.format === 'int64'
      ? unbounded.tryParseInt64(text)
      : c.format === 'integer'
        ? unbounded.tryParseBigInt(text)
        : c.format === 'decimal'
          ? unbounded.tryParseDecimal(text)
          : form && exactOfForm(form);
  if (judged === undefined) return ['the text the case judges by its value reads to none'];
  const broken = outcomeOf(() => parser.violation(judged));
  if ('thrown' in broken) return [`parser.violation threw ${describeThrown(broken.thrown)}`];
  return broken.value?.toLowerCase() === expected
    ? []
    : [`parser.violation answered ${String(broken.value)}, expected ${String(expected)}`];
}

// ── the writer ──────────────────────────────────────────────────────────────────────────────

const EVERY_SWITCH = numberParser({
  grammar: numberGrammar({
    allowPlusSign: true,
    allowLeadingPoint: true,
    allowSeparators: true,
    allowRadixPrefixes: true,
    allowSpecialValues: true,
  }),
});

function judgeBinary64Text(c: HubCase): string[] {
  if (typeof c.value !== 'string')
    return ['the value of a binary64-text case is no string of bits'];
  const value = numberOfBits(c.value);
  const out = judgeWrite(c, () => floatText(value));
  const back = outcomeOf(() => EVERY_SWITCH.parseNumber(floatText(value)));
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
        (g) => ({ parse: g.parse, tryParse: g.tryParse, is: g.isValid, refusal: g.refusal }),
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
          refusal: g.rationalRefusal,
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
          refusal: g.complexRefusal,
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

describeHubSuite(HUB, FORMATS, judge, COUNTS, {}, DECLARED);
