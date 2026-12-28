import {
  complexFormat,
  type ComplexForm,
  complexFormToComplex,
  type ComplexReadRefusal,
  type ComplexWriteRefusal,
  type Decimal,
  decimalFormat,
  type DecimalReadRefusal,
  type DecimalRounding,
  decimalWriter,
  type DecimalWriteRefusal,
  floatFormat,
  type FloatReadRefusal,
  floatText,
  type FloatWidth,
  type FloatWriteRefusal,
  integerFormat,
  type IntegerReadRefusal,
  type IntegerSize,
  type IntegerWriteRefusal,
  JSON_NUMBER_GRAMMAR,
  NumberConstraintError,
  type NumberConstraintOptions,
  type NumberForm,
  numberFormToBigInt,
  numberFormToDecimal,
  numberGrammar,
  type NumberGrammarOptions,
  NumberLimitError,
  numberOptionViolations,
  type NumberSign,
  NumberSyntaxError,
  NumberTextError,
  type Rational,
  rationalFormat,
  type RationalForm,
  rationalFormToRational,
  type RationalReadRefusal,
  type RationalWriteRefusal,
  STANDARD_COMPLEX_FORMAT,
  STANDARD_DECIMAL_FORMAT,
  STANDARD_FLOAT_FORMAT,
  STANDARD_INTEGER_FORMAT,
  STANDARD_RATIONAL_FORMAT,
  type Complex,
} from '../../src/index.js';
import * as PACKAGE from '../../src/index.js';
import {
  type Adapter,
  type Counts,
  type Differences,
  type FormatAdapter,
  type HubCase,
  isFields,
  type Json,
  jsonDiffers,
  type Listing,
  type PackageExports,
  recorded,
  recordedMember,
  refusalFigures,
  type Options,
  outcomeOf,
  type PortRefusal,
  type ReadEntry,
  type RefusalKind,
  type StatedAnswer,
  type WriteEntry,
} from './suite.js';

/**
 * ltr8-number's adapter for the shared reader of `suite.ts`: what the hub's README lists of each
 * of its fourteen formats, how this port makes each from a case's options, with its own refusals
 * and with the reader's caller refusals, and what each read and write answers as a case states it.
 *
 * The suite's `number` and `scan` are the grammar's, which takes no caller's refusal. Its
 * `rational` and `complex` are each two objects of the port: the format of the type, whose reads
 * answer the value and whose writes write it, and beside it, in `also`, the grammar, whose reads
 * answer the form as written. `int64`, `uint64` and `integer` are reads of one integer format,
 * `binary64` and `hex-float` of one float format of a binary64, and `binary32` and `hex-float32` of
 * one of a binary32. `decimal-text` is the decimal writer, and `binary64-text` the package's
 * `floatText`, which no format holds.
 */

type Fields = Readonly<Record<string, Json>>;

// ── what a case may name ────────────────────────────────────────────────────────────────────

const SWITCHES = [
  'allow_plus_sign',
  'allow_leading_point',
  'allow_separators',
  'allow_radix_prefixes',
  'allow_special_values',
  'allow_leading_zeros',
  'refuse_exponent',
] as const;
const LENGTHS = ['min_length', 'max_length'] as const;
const DIGITS = ['max_integer_digits', 'max_decimal_integer_digits', 'max_fraction_digits'] as const;
const BOUNDS = ['min', 'exclusive_min', 'max', 'exclusive_max', 'multiple_of'] as const;
const GRAMMAR = [...SWITCHES, ...LENGTHS, ...DIGITS];

const SYNTAX = { CHARACTER: true, END: true, NAN: true, INFINITY: true };
const WHOLE = { ...SYNTAX, SPECIAL_VALUE: true };
const INTEGER = { ...WHOLE, DECIMAL: true };

function listing(
  more: Partial<Listing> & Pick<Listing, 'reasons' | 'writes' | 'writesValue'>,
): Listing {
  return { options: GRAMMAR, constraints: [...LENGTHS], ...more };
}

const FORM = listing({ reasons: SYNTAX, writes: false, writesValue: false });
const SCAN = listing({ reasons: SYNTAX, constraints: [], writes: false, writesValue: false });
const RATIONAL = listing({ reasons: WHOLE, writes: false, writesValue: true });
const COMPLEX = listing({ reasons: WHOLE, writes: true, writesValue: true });

function integers(reasons: Listing['reasons'], more: Partial<Listing> = {}): Listing {
  return listing({
    options: [...GRAMMAR, ...BOUNDS, 'size', 'allow_integral_decimals'],
    reasons,
    constraints: [...LENGTHS, ...BOUNDS, 'size'],
    writes: true,
    writesValue: true,
    ...more,
  });
}

function floats(reasons: Listing['reasons'], writes: boolean): Listing {
  return listing({
    options: [...GRAMMAR, ...BOUNDS, 'size', 'refuse_overflow'],
    reasons,
    constraints: [...LENGTHS, 'refuse_overflow', ...BOUNDS],
    // The step judges the text's exact value, and the overflow the text's rounding (Writing).
    textConstraints: ['refuse_overflow', 'multiple_of'],
    writes,
    // No case of a hexadecimal float holds a value: its reads alone are of the suite.
    writesValue: writes,
  });
}

const DECIMAL = listing({
  options: [...GRAMMAR, ...BOUNDS, 'size'],
  reasons: WHOLE,
  constraints: [...LENGTHS, 'exponent', ...BOUNDS],
  // "The exponent is a rule every read holds, and a case refused for it is not read again."
  textConstraints: ['exponent'],
  writes: true,
  writesValue: true,
});

const DECIMAL_TEXT: Listing = {
  options: ['max_fraction_digits', 'min_fraction_digits', 'rounding', 'max_integer_digits'],
  reasons: {},
  constraints: ['max_integer_digits'],
  writes: false,
  writesValue: true,
  readsText: false,
};

const BINARY64_TEXT: Listing = {
  options: [],
  reasons: {},
  constraints: [],
  writes: false,
  writesValue: true,
  readsText: false,
};

// ── a case's options as the library's ───────────────────────────────────────────────────────

function camel(option: string): string {
  return option.replace(/_([a-z])/gu, (_, letter: string) => letter.toUpperCase());
}

/** The grammar's options a case's options give, each passed on as the case gives it. */
function grammarOptions(options: Options = {}): NumberGrammarOptions {
  const out: Record<string, Json> = {};
  for (const option of GRAMMAR) {
    const held = options[option];
    if (held !== undefined) out[camel(option)] = held;
  }
  return out;
}

/** A bound as a case states one: a decimal string of RFC 8259's form, of any length. */
export function boundOf(text: string): Decimal {
  const [, sign = '', whole, fraction = '', exponent = '0'] =
    /^(-?)([0-9]+)(?:\.([0-9]+))?(?:[eE]([+-]?[0-9]+))?$/u.exec(text) ?? [];
  if (whole === undefined) throw new TypeError(`the bound ${text} is no number`);
  return {
    unscaled: BigInt(whole + fraction) * (sign === '-' ? -1n : 1n),
    exponent: Number(exponent) - fraction.length,
  };
}

function boundsOf(options: Options = {}): NumberConstraintOptions<Decimal> {
  const out: Record<string, Decimal> = {};
  for (const option of BOUNDS) {
    const held = options[option];
    if (held === undefined) continue;
    if (typeof held !== 'string') throw new TypeError(`the option ${option} is no string`);
    out[camel(option)] = boundOf(held);
  }
  return out;
}

function sizeOf(options: Options = {}): { size?: IntegerSize } {
  const held = options.size;
  if (held === undefined) return {};
  if (!isFields(held)) throw new TypeError('the option size is no object');
  return { size: { bits: held.bits as number, signed: held.signed as boolean } };
}

function flag(options: Options, option: string): Record<string, boolean> {
  const held = options[option];
  if (held === undefined) return {};
  if (typeof held !== 'boolean') throw new TypeError(`the option ${option} is no boolean`);
  return { [camel(option)]: held };
}

// ── the caller's refusals ───────────────────────────────────────────────────────────────────

/** A refusal the reader's caller refusals give, holding what the library handed them. */
export class CallerRefusal extends Error {
  /** Of a size, whether its bound is signed, as the library's refusal of a size keeps it. */
  declare readonly signed?: boolean;

  constructor(
    readonly refusal: PortRefusal,
    signed?: boolean,
  ) {
    super('the reader’s caller refusal');
    if (signed !== undefined) Object.defineProperty(this, 'signed', { value: signed });
  }
}

/** A caller refusal of a size, keeping whether the size's bound is signed. */
function sized(made: CallerRefusal, signed: boolean): CallerRefusal {
  return new CallerRefusal(made.refusal, signed);
}

/** What the library handed a caller refusal of a read: the text, the range and the format. */
interface Handed {
  readonly text: unknown;
  readonly from: number;
  readonly to: number;
  readonly format: unknown;
}

type Figures = { readonly [K in 'index' | 'count' | 'bound']?: PortRefusal[K] | undefined };

function refusal(
  kind: RefusalKind,
  name: string,
  more: Figures,
  side: Pick<PortRefusal, 'caller' | 'handed'>,
): CallerRefusal {
  const figures = Object.fromEntries(Object.entries(more).filter(([, v]) => v !== undefined));
  return new CallerRefusal({ kind, name, ...figures, ...side });
}

/** A refusal of the reader's caller refusal of a read, holding what the library handed it. */
function read(handed: Handed, kind: RefusalKind, name: string, more: Figures = {}): CallerRefusal {
  return refusal(kind, name, more, { caller: 'read', handed });
}

/**
 * A refusal of the reader's caller refusal of a write, holding the format the library handed it.
 * The text a write's refusal is handed is the text the write would write, which no case states.
 */
function write(
  format: unknown,
  kind: RefusalKind,
  name: string,
  more: Figures = {},
): CallerRefusal {
  return refusal(kind, name, more, { caller: 'write', handed: { format } });
}

const INTEGER_READ: IntegerReadRefusal = {
  syntax: (text, from, to, format, reason, index) =>
    read({ text, from, to, format }, 'syntax', reason, { index }),
  length: (text, from, to, format, constraint, count, bound) =>
    read({ text, from, to, format }, 'constraint', constraint, { count, bound }),
  size: (text, from, to, format, size) =>
    sized(
      read({ text, from, to, format }, 'constraint', 'SIZE', { bound: size.bits }),
      size.signed,
    ),
  bound: (text, from, to, format, constraint) =>
    read({ text, from, to, format }, 'constraint', constraint),
  limit: (text, from, to, format, limit, bound, index) =>
    read({ text, from, to, format }, 'limit', limit, { bound, index }),
};

const INTEGER_WRITE: IntegerWriteRefusal = {
  syntax: (_text, format, reason, index) => write(format, 'syntax', reason, { index }),
  length: (format, constraint, count, bound) =>
    write(format, 'constraint', constraint, { count, bound }),
  size: (_text, format, size) =>
    sized(write(format, 'constraint', 'SIZE', { bound: size.bits }), size.signed),
  bound: (_text, format, constraint) => write(format, 'constraint', constraint),
};

const DECIMAL_READ: DecimalReadRefusal = {
  syntax: (text, from, to, format, reason, index) =>
    read({ text, from, to, format }, 'syntax', reason, { index }),
  length: (text, from, to, format, constraint, count, bound) =>
    read({ text, from, to, format }, 'constraint', constraint, { count, bound }),
  bound: (text, from, to, format, constraint) =>
    read({ text, from, to, format }, 'constraint', constraint),
  limit: (text, from, to, format, limit, bound) =>
    read({ text, from, to, format }, 'limit', limit, { bound }),
};

const DECIMAL_WRITE: DecimalWriteRefusal = {
  syntax: (_text, format, reason, index) => write(format, 'syntax', reason, { index }),
  length: (format, constraint, count, bound) =>
    write(format, 'constraint', constraint, { count, bound }),
  bound: (_text, format, constraint) => write(format, 'constraint', constraint),
  limit: (_text, format, limit, bound) => write(format, 'limit', limit, { bound }),
};

const FLOAT_READ: FloatReadRefusal = {
  syntax: (text, from, to, format, reason, index) =>
    read({ text, from, to, format }, 'syntax', reason, { index }),
  length: (text, from, to, format, constraint, count, bound) =>
    read({ text, from, to, format }, 'constraint', constraint, { count, bound }),
  bound: (text, from, to, format, constraint) =>
    read({ text, from, to, format }, 'constraint', constraint),
  constraint: (text, from, to, format, constraint) =>
    read({ text, from, to, format }, 'constraint', constraint),
};

const FLOAT_WRITE: FloatWriteRefusal = {
  syntax: (_text, format, reason, index) => write(format, 'syntax', reason, { index }),
  length: (format, constraint, count, bound) =>
    write(format, 'constraint', constraint, { count, bound }),
  bound: (_text, format, constraint) => write(format, 'constraint', constraint),
  constraint: (_text, format, constraint) => write(format, 'constraint', constraint),
  unwritable: (format, reason) => write(format, 'unwritable', reason),
};

const RATIONAL_READ: RationalReadRefusal = {
  syntax: (text, from, to, format, reason, index) =>
    read({ text, from, to, format }, 'syntax', reason, { index }),
  length: (text, from, to, format, constraint, count, bound) =>
    read({ text, from, to, format }, 'constraint', constraint, { count, bound }),
};

const RATIONAL_WRITE: RationalWriteRefusal = {
  syntax: (_text, format, reason, index) => write(format, 'syntax', reason, { index }),
  length: (format, constraint, count, bound) =>
    write(format, 'constraint', constraint, { count, bound }),
};

const COMPLEX_READ: ComplexReadRefusal = {
  syntax: (text, from, to, format, reason, index) =>
    read({ text, from, to, format }, 'syntax', reason, { index }),
  length: (text, from, to, format, constraint, count, bound) =>
    read({ text, from, to, format }, 'constraint', constraint, { count, bound }),
  limit: (text, from, to, format, limit, bound) =>
    read({ text, from, to, format }, 'limit', limit, { bound }),
};

const COMPLEX_WRITE: ComplexWriteRefusal = {
  syntax: (_text, format, reason, index) => write(format, 'syntax', reason, { index }),
  length: (format, constraint, count, bound) =>
    write(format, 'constraint', constraint, { count, bound }),
  limit: (_text, format, limit, bound) => write(format, 'limit', limit, { bound }),
};

/**
 * The library's refusal or the reader's in what was thrown: a reason and its index, a limit and
 * its figure, a constraint and its count and figure, or a value no text spells. Every `index`,
 * `count` and `bound` the error holds is passed on, so that one where none is due fails.
 */
export function refusalOf(thrown: unknown): PortRefusal | undefined {
  if (thrown instanceof CallerRefusal) return thrown.refusal;
  // Each figure the error holds is passed on, whatever its kind (refusalFigures).
  const figures = refusalFigures(thrown);
  if (thrown instanceof NumberSyntaxError) {
    return { kind: 'syntax', name: thrown.reason, ...figures };
  }
  if (thrown instanceof NumberLimitError) {
    return { kind: 'limit', name: thrown.limit, ...figures };
  }
  if (thrown instanceof NumberConstraintError) {
    return { kind: 'constraint', name: thrown.constraint, ...figures };
  }
  if (thrown instanceof NumberTextError) {
    return { kind: 'unwritable', name: thrown.reason, ...figures };
  }
  return undefined;
}

// ── the package's helpers, each called through the recorder ─────────────────────────────────

/** The helpers the adapter calls through {@link recorded}, the package's own. */
export const HELPERS: Helpers = {
  numberFormToBigInt,
  numberFormToDecimal,
  rationalFormToRational,
  complexFormToComplex,
  numberGrammar,
};

/** The helpers of the package the adapter asks beside the formats, so that a test plants them. */
export interface Helpers {
  readonly numberFormToBigInt: typeof numberFormToBigInt;
  readonly numberFormToDecimal: typeof numberFormToDecimal;
  readonly rationalFormToRational: typeof rationalFormToRational;
  readonly complexFormToComplex: typeof complexFormToComplex;
  readonly numberGrammar: typeof numberGrammar;
}

// ── values as a case states them ────────────────────────────────────────────────────────────

function text(fields: Fields, name: string): string {
  const held = fields[name];
  if (typeof held !== 'string') throw new TypeError(`the field ${name} is no string`);
  return held;
}

function fieldsOf(value: Json): Fields {
  if (!isFields(value)) throw new TypeError('the value is no object of fields');
  return value;
}

/** A quantity as a case states one: a number within 2^53 - 1, a string past it. */
function quantity(value: bigint): Json {
  const magnitude = value < 0n ? -value : value;
  return magnitude <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(value) : String(value);
}

function decimalOf(fields: Fields): Decimal {
  return { unscaled: BigInt(text(fields, 'unscaled')), exponent: Number(text(fields, 'exponent')) };
}

function decimalFields(held: Decimal): Fields {
  return { exponent: String(held.exponent), unscaled: String(held.unscaled) };
}

function bits64(value: number): string {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value);
  return view.getBigUint64(0).toString(16).padStart(16, '0');
}

function float64(bits: string): number {
  const view = new DataView(new ArrayBuffer(8));
  view.setBigUint64(0, BigInt(`0x${bits}`));
  return view.getFloat64(0);
}

function bits32(value: number): string {
  const view = new DataView(new ArrayBuffer(4));
  view.setFloat32(0, value);
  return view.getUint32(0).toString(16).padStart(8, '0');
}

function float32(bits: string): number {
  const view = new DataView(new ArrayBuffer(4));
  view.setUint32(0, Number.parseInt(bits, 16));
  return view.getFloat32(0);
}

function bitsOf(value: Json): string {
  if (typeof value !== 'string') throw new TypeError('the value is no bits');
  return value;
}

/** A sign as a case states one: `+` or `-`, present exactly where written. */
function signText(sign: NumberSign | undefined): Fields {
  return sign === undefined ? {} : { sign: sign === 'PLUS' ? '+' : '-' };
}

function signOf(text: Json | undefined): { sign?: NumberSign } {
  return text === undefined ? {} : { sign: text === '+' ? 'PLUS' : 'MINUS' };
}

const RADIX = { HEX: 16, OCTAL: 8, BINARY: 2 } as const;
const RADIX_NAME = { 16: 'HEX', 8: 'OCTAL', 2: 'BINARY' } as const;

/** The integer of digits as written, separators apart, in a radix, signed. */
function integerOf(digits: string, radix: number, sign: NumberSign | undefined): bigint {
  const plain = digits.replace(/_/gu, '');
  const prefix = radix === 16 ? '0x' : radix === 8 ? '0o' : radix === 2 ? '0b' : '';
  const value = BigInt(`${prefix}${plain}`);
  return sign === 'MINUS' ? -value : value;
}

/**
 * A grammar's form as a case states it (Values): its components as written, and the integer of
 * an integer form and the exact value of a float form, by the README's words, worked out here.
 */
export function formFields(form: NumberForm): Json {
  switch (form.kind) {
    case 'INTEGER':
      return {
        digits: form.digits,
        kind: 'integer',
        ...signText(form.sign),
        value: String(integerOf(form.digits, 10, form.sign)),
      };
    case 'BASED_INTEGER':
      return {
        digits: form.digits,
        kind: 'based-integer',
        radix: RADIX[form.radix],
        ...signText(form.sign),
        value: String(integerOf(form.digits, RADIX[form.radix], form.sign)),
      };
    case 'FLOAT': {
      const integer = form.integerPart ?? '';
      const fraction = form.fractionDigits ?? '';
      const exponent = form.exponent;
      const power = exponent === undefined ? 0n : integerOf(exponent.digits, 10, exponent.sign);
      const unscaled = integerOf(`${integer}${fraction}`.replace(/_/gu, ''), 10, form.sign);
      return {
        ...(exponent === undefined ? {} : { exponent: exponent.digits }),
        ...(exponent?.sign === undefined
          ? {}
          : { exponent_sign: exponent.sign === 'PLUS' ? '+' : '-' }),
        ...(form.fractionDigits === undefined ? {} : { fraction: form.fractionDigits }),
        ...(form.integerPart === undefined ? {} : { integer: form.integerPart }),
        kind: 'float',
        scale: quantity(BigInt(fraction.replace(/_/gu, '').length) - power),
        ...signText(form.sign),
        unscaled: String(unscaled),
      };
    }
    case 'SPECIAL_VALUE':
      return {
        kind: 'special-value',
        ...signText(form.sign),
        special: form.special === 'NAN' ? 'nan' : 'infinity',
      };
  }
}

/** The port's form of a case's form, for the package's conversions of a form. */
export function formOf(accepted: Json): NumberForm {
  const fields = fieldsOf(accepted);
  const sign = signOf(fields.sign);
  switch (fields.kind) {
    case 'integer':
      return { kind: 'INTEGER', ...sign, digits: text(fields, 'digits') };
    case 'based-integer':
      return {
        kind: 'BASED_INTEGER',
        ...sign,
        radix: RADIX_NAME[fields.radix as 16 | 8 | 2],
        digits: text(fields, 'digits'),
      };
    case 'float':
      return {
        kind: 'FLOAT',
        ...sign,
        ...(fields.integer === undefined ? {} : { integerPart: text(fields, 'integer') }),
        ...(fields.fraction === undefined ? {} : { fractionDigits: text(fields, 'fraction') }),
        ...(fields.exponent === undefined
          ? {}
          : {
              exponent: {
                ...signOf(fields.exponent_sign),
                digits: text(fields, 'exponent'),
              },
            }),
      };
    default:
      return {
        kind: 'SPECIAL_VALUE',
        ...sign,
        special: fields.special === 'nan' ? 'NAN' : 'INFINITY',
      };
  }
}

function rationalFields(form: RationalForm): Json {
  return { denominator: form.denominator, numerator: form.numerator, ...signText(form.sign) };
}

function rationalFormOf(accepted: Json): RationalForm {
  const fields = fieldsOf(accepted);
  return {
    ...signOf(fields.sign),
    numerator: text(fields, 'numerator'),
    denominator: text(fields, 'denominator'),
  };
}

/** The terms a rational's form names, as a case's `value` states them. */
function termsOfForm(accepted: Json): Json {
  const form = rationalFormOf(accepted);
  return {
    denominator: String(integerOf(form.denominator, 10, undefined)),
    numerator: String(integerOf(form.numerator, 10, form.sign)),
  };
}

function termsFields(held: Rational): Json {
  return { denominator: String(held.denominator), numerator: String(held.numerator) };
}

function termsOf(value: Json): Rational {
  const fields = fieldsOf(value);
  return {
    numerator: BigInt(text(fields, 'numerator')),
    denominator: BigInt(text(fields, 'denominator')),
  };
}

function complexFields(form: ComplexForm): Json {
  const sign = (s: NumberSign | undefined) => (s === 'PLUS' ? '+' : '-');
  return {
    ...(form.imaginaryMagnitude === undefined ? {} : { imaginary: form.imaginaryMagnitude }),
    ...(form.imaginarySign === undefined ? {} : { imaginary_sign: sign(form.imaginarySign) }),
    ...(form.realMagnitude === undefined ? {} : { real: form.realMagnitude }),
    ...(form.realSign === undefined ? {} : { real_sign: sign(form.realSign) }),
  };
}

function complexFormOf(accepted: Json): ComplexForm {
  const fields = fieldsOf(accepted);
  const sign = (s: Json | undefined): NumberSign => (s === '+' ? 'PLUS' : 'MINUS');
  return {
    ...(fields.real_sign === undefined ? {} : { realSign: sign(fields.real_sign) }),
    ...(fields.real === undefined ? {} : { realMagnitude: text(fields, 'real') }),
    ...(fields.imaginary_sign === undefined ? {} : { imaginarySign: sign(fields.imaginary_sign) }),
    ...(fields.imaginary === undefined ? {} : { imaginaryMagnitude: text(fields, 'imaginary') }),
  };
}

/** The least and the greatest exponent of a decimal's leading digit, decimal128's. */
const ETINY = -6176;
const EMAX = 6144;

/**
 * The decimal a magnitude as written is, as `decimal` reads it (Values): its digits and its power
 * of ten as written, a zero keeping its places and no power above 0, clamped at 6,176 places; or
 * the limit `exponent`, of the end it is past, where its leading digit is past decimal128's.
 */
export function decimalOfText(
  magnitude: string,
  negative: boolean,
): Decimal | { readonly limit: bigint } {
  const [, whole = '', fraction = '', power = '0'] =
    /^([0-9_]*)(?:\.([0-9_]*))?(?:[eE]([+-]?[0-9_]+))?$/u.exec(magnitude) ?? [];
  const digits = `${whole}${fraction}`.replace(/_/gu, '');
  const unscaled = BigInt(digits === '' ? '0' : digits);
  const exponent = BigInt(power.replace(/_/gu, '')) - BigInt(fraction.replace(/_/gu, '').length);
  if (unscaled === 0n) {
    const places = exponent > 0n ? 0n : exponent < BigInt(ETINY) ? BigInt(ETINY) : exponent;
    return { unscaled: 0n, exponent: Number(places) };
  }
  const adjusted = BigInt(String(unscaled).length - 1) + exponent;
  if (adjusted < BigInt(ETINY)) return { limit: BigInt(ETINY) };
  if (adjusted > BigInt(EMAX)) return { limit: BigInt(EMAX) };
  return { unscaled: negative ? -unscaled : unscaled, exponent: Number(exponent) };
}

/** The complex number a complex's form names, as a case's `value` states it, or a limit. */
function complexOfForm(accepted: Json): { real: Decimal; imaginary: Decimal } | { limit: bigint } {
  const form = complexFormOf(accepted);
  const part = (magnitude: string | undefined, sign: NumberSign | undefined) =>
    magnitude === undefined
      ? { unscaled: 0n, exponent: 0 }
      : decimalOfText(magnitude, sign === 'MINUS');
  const real = part(form.realMagnitude, form.realSign);
  const imaginary = part(form.imaginaryMagnitude, form.imaginarySign);
  if ('limit' in real) return real;
  if ('limit' in imaginary) return imaginary;
  return { real, imaginary };
}

function complexValueFields(held: Complex): Json {
  return { imaginary: decimalFields(held.imaginary), real: decimalFields(held.real) };
}

function complexOf(value: Json): Complex {
  const fields = fieldsOf(value);
  return {
    real: decimalOf(fieldsOf(fields.real ?? '')),
    imaginary: decimalOf(fieldsOf(fields.imaginary ?? '')),
  };
}

/** A complex's form read as the value it names, held to the value a read of the format answers. */
function complexExpected(accepted: Json): Json {
  const value = complexOfForm(accepted);
  return 'limit' in value
    ? `the limit exponent, ${String(value.limit)}`
    : complexValueFields(value);
}

// ── the reads and writes ────────────────────────────────────────────────────────────────────

const same = (answer: unknown): Json => answer as Json;
const asGiven = (_accepted: Json, given: string): Json => given;

/** The raising, quiet and whether reads of one of the grammar's forms. */
function formReads(
  raising: string,
  quiet: string,
  whether: string,
  answer: (form: never) => Json,
): readonly ReadEntry[] {
  const of = (read: unknown) => answer(read as never);
  return [
    { name: raising, kind: 'raising', answer: of },
    { name: quiet, kind: 'quiet', answer: of },
    { name: whether, kind: 'whether' },
  ];
}

/** The reads of a format of a type: its value, as given, and whether. */
function typedReads(prefix = '', expected?: (accepted: Json) => Json): readonly ReadEntry[] {
  const read = prefix === '' ? 'read' : `read${prefix}`;
  const quiet = prefix === '' ? 'tryRead' : `tryRead${prefix}`;
  const valued = expected === undefined ? {} : { expected };
  return [
    { name: read, kind: 'raising', ...valued },
    { name: quiet, kind: 'quiet', ...valued },
  ];
}

const AS_GIVEN: readonly ReadEntry[] = [
  { name: 'readString', kind: 'raising', answer: same, expected: asGiven },
  { name: 'tryReadString', kind: 'quiet', answer: same, expected: asGiven },
];

const WRITE_TEXT = { name: 'writeString', check: 'isWritableString' } as const;

/** Characters about a text, none a number goes on with after a range's end: a range is read so. */
const AROUND = { before: '\u{1F600}-9.', after: '1e5' } as const;

/** A format's `max_length`, which it holds in its `options` as `maxLength`. */
function heldLength(format: object): number | undefined {
  const options: unknown = Reflect.get(format, 'options');
  const held: unknown =
    typeof options === 'object' && options !== null ? Reflect.get(options, 'maxLength') : undefined;
  return typeof held === 'number' ? held : undefined;
}

const GRAMMAR_MEMBERS = [
  'parse',
  'tryParse',
  'isValid',
  'scan',
  'tryScan',
  'isHexFloat',
  'parseRational',
  'tryParseRational',
  'isRational',
  'parseComplex',
  'tryParseComplex',
  'isComplex',
] as const;

/** The grammar's members a format of the grammar does not ask, each with where it is asked. */
function unaskedOfGrammar(asked: readonly string[]): Readonly<Record<string, string>> {
  const where: Readonly<Record<string, string>> = {
    parse: 'asked of number',
    tryParse: 'asked of number',
    isValid: 'asked of number',
    scan: 'asked of scan',
    tryScan: 'asked of scan',
    isHexFloat: "asked of hex-float and hex-float32, by their adapter's more",
    parseRational: 'asked of rational, beside its format',
    tryParseRational: 'asked of rational, beside its format',
    isRational: 'asked of rational, beside its format',
    parseComplex: 'asked of complex, beside its format',
    tryParseComplex: 'asked of complex, beside its format',
    isComplex: 'asked of complex, beside its format',
  };
  return Object.fromEntries(
    GRAMMAR_MEMBERS.filter((m) => !asked.includes(m)).map((m) => [m, where[m] ?? '']),
  );
}

/** A format of the grammar: the grammar made of a case's options, which takes no caller's refusal. */
function grammarFormat(reads: readonly ReadEntry[]): FormatAdapter {
  return {
    listing: FORM,
    factory: numberGrammar.name,
    make: (options, asCaller) => {
      if (asCaller) throw new TypeError('the grammar takes no caller’s refusal');
      return recorded(numberGrammar, grammarOptions(options));
    },
    callerRefusals: false,
    standard: { name: 'JSON_NUMBER_GRAMMAR', format: JSON_NUMBER_GRAMMAR },
    optionsRefusal: RangeError,
    reads,
    unasked: unaskedOfGrammar(reads.map((r) => r.name)),
    refusal: refusalOf,
    heldLength,
    around: AROUND,
    readsOctets: false,
  };
}

/** The form of a `number` read to the package's integer and decimal of it (The exact value of a form). */
function formValues(c: HubCase, helpers: Helpers): readonly string[] {
  const accepted = c.accepted;
  if (c.refused !== undefined || !isFields(accepted) || accepted.kind === 'special-value') {
    return [];
  }
  const form = formOf(accepted);
  if (accepted.kind !== 'float') {
    const value = outcomeOf(() => String(recorded(helpers.numberFormToBigInt, form as never)));
    const differs = 'value' in value ? jsonDiffers(value.value, accepted.value ?? '') : 'it threw';
    return differs === undefined ? [] : [`numberFormToBigInt is ${differs}`];
  }
  const unscaled = text(accepted, 'unscaled');
  const scale = accepted.scale;
  if (typeof scale !== 'number' && typeof scale !== 'string') return ['the form states no scale'];
  const want = decimalOfText(
    `${unscaled.replace('-', '')}e${String(-BigInt(scale))}`,
    unscaled.startsWith('-'),
  );
  const got = outcomeOf(() => recorded(helpers.numberFormToDecimal, form as never));
  return heldTo('numberFormToDecimal', got, want, decimalFields);
}

/** The conversion a form of `number` asks: of an integer form its integer, of a float its decimal. */
function formValuesRequired(c: HubCase): readonly string[] {
  const accepted = c.accepted;
  if (c.refused !== undefined || !isFields(accepted) || accepted.kind === 'special-value') {
    return [];
  }
  return accepted.kind === 'float' ? ['numberFormToDecimal'] : ['numberFormToBigInt'];
}

/** A conversion's outcome held to a value, or to the limit `exponent` of an end. */
function heldTo<V>(
  name: string,
  got: { readonly value: V } | { readonly thrown: unknown },
  want: V | { readonly limit: bigint },
  fields: (value: V) => Json,
): readonly string[] {
  if (typeof want === 'object' && want !== null && 'limit' in want) {
    const refusal = 'thrown' in got ? refusalOf(got.thrown) : undefined;
    return refusal?.kind === 'limit' && refusal.name === 'EXPONENT' && refusal.bound === want.limit
      ? []
      : [`${name} answered otherwise than the limit EXPONENT of ${String(want.limit)}`];
  }
  if ('thrown' in got) return [`${name} threw, expected ${JSON.stringify(fields(want))}`];
  const differs = jsonDiffers(fields(got.value), fields(want));
  return differs === undefined ? [] : [`${name} is ${differs}`];
}

const NUMBER = grammarFormat(formReads('parse', 'tryParse', 'isValid', formFields));

const SCAN_FORMAT: FormatAdapter = {
  ...grammarFormat([
    {
      name: 'scan',
      kind: 'raising',
      answer: (end, index) => ({ end: index(end as number) }),
    },
    {
      name: 'tryScan',
      kind: 'quiet',
      answer: (end, index) => ({ end: index(end as number) }),
    },
  ]),
  listing: SCAN,
};

const NUMBER_FORMAT: FormatAdapter = {
  ...NUMBER,
  more: (c) => formValues(c, HELPERS),
  moreRequired: formValuesRequired,
};

// ── the integers ────────────────────────────────────────────────────────────────────────────

function integerOptions(options: Options = {}) {
  return {
    ...grammarOptions(options),
    ...boundsOf(options),
    ...sizeOf(options),
    ...flag(options, 'allow_integral_decimals'),
  };
}

/** The options `numberOptionViolations` judges. */
const JUDGED: readonly string[] = [
  'min',
  'exclusive_min',
  'max',
  'exclusive_max',
  'multiple_of',
  'size',
];

/**
 * The package's judgement of options without making a format: the bounds and the size, and of a
 * float its width. The factory alone refuses the grammar's options.
 */
function violations(width?: FloatWidth): NonNullable<FormatAdapter['violations']> {
  return {
    name: numberOptionViolations.name,
    judges: JUDGED,
    refuses: (options) =>
      recorded(numberOptionViolations, {
        ...boundsOf(options),
        ...sizeOf(options),
        ...(width === undefined ? {} : { width }),
      }).length > 0,
  };
}

const INTEGER_WRITES: readonly WriteEntry[] = [
  { name: 'write', check: 'isWritable', args: (_fields, held) => [held] },
  {
    name: 'writeSafeInteger',
    check: 'isWritableSafeInteger',
    // A `number` holds a safe integer exactly, and no other.
    args: (_fields, held) => {
      const value = held as bigint;
      return value >= -BigInt(Number.MAX_SAFE_INTEGER) && value <= BigInt(Number.MAX_SAFE_INTEGER)
        ? [Number(value)]
        : undefined;
    },
  },
];

const SAFE = 'no format of the suite is a safe integer: test/kinds.test.ts holds it';

function integerFormatOf(
  reads: readonly ReadEntry[],
  listed: Listing,
  unasked: Readonly<Record<string, string>>,
  writeText: boolean,
): FormatAdapter {
  return {
    listing: listed,
    factory: integerFormat.name,
    make: (options, asCaller) =>
      recorded(integerFormat, {
        ...integerOptions(options),
        ...(asCaller ? { readRefusal: INTEGER_READ, writeRefusal: INTEGER_WRITE } : {}),
      }),
    standard: { name: 'STANDARD_INTEGER_FORMAT', format: STANDARD_INTEGER_FORMAT },
    optionsRefusal: RangeError,
    violations: violations(),
    reads,
    writes: INTEGER_WRITES,
    ...(writeText ? { writeText: WRITE_TEXT } : {}),
    unasked: { readSafeInteger: SAFE, tryReadSafeInteger: SAFE, ...unasked },
    digitRun,
    refusal: refusalOf,
    heldLength,
    value: (fields) => BigInt(fields as string),
    valueFields: (held) => String(held),
    around: AROUND,
    readsOctets: false,
  };
}

const OF_INTEGER = 'answers as `read` does, an integer of any size, and integer asks it';
const ONLY_INTEGER = {
  read: 'asked of integer',
  tryRead: 'asked of integer',
  isValid: OF_INTEGER,
  readString: OF_INTEGER,
  tryReadString: OF_INTEGER,
  writeString: OF_INTEGER,
  isWritableString: OF_INTEGER,
};

const INT64 = integerFormatOf(
  typedReads('Int64'),
  integers({ ...INTEGER, RANGE: true }),
  { ...ONLY_INTEGER, readUint64: 'asked of uint64', tryReadUint64: 'asked of uint64' },
  false,
);

const UINT64 = integerFormatOf(
  typedReads('Uint64'),
  integers({ ...INTEGER, RANGE: true }),
  { ...ONLY_INTEGER, readInt64: 'asked of int64', tryReadInt64: 'asked of int64' },
  false,
);

const INTEGER_FORMAT = integerFormatOf(
  [...typedReads(), { name: 'isValid', kind: 'whether' }, ...AS_GIVEN],
  integers(INTEGER, { twoUnitLengths: ['max_length'] }),
  {
    readInt64: 'asked of int64',
    tryReadInt64: 'asked of int64',
    readUint64: 'asked of uint64',
    tryReadUint64: 'asked of uint64',
  },
  true,
);

// ── the floats ──────────────────────────────────────────────────────────────────────────────

function floatOptions(options: Options = {}, width: FloatWidth) {
  return {
    ...grammarOptions(options),
    ...boundsOf(options),
    ...sizeOf(options),
    ...flag(options, 'refuse_overflow'),
    width,
  };
}

const HEX_READS: readonly ReadEntry[] = [
  { name: 'readHexFloat', kind: 'raising' },
  { name: 'tryReadHexFloat', kind: 'quiet' },
  { name: 'isValidHexFloat', kind: 'whether' },
];

const OF_DECIMAL_TEXT = 'of the text a `number`, and asked of binary64 and binary32';

/** The constraints a case refuses a hexadecimal float for whose text is one all the same. */
const OF_THE_FORM: readonly string[] = [
  'refuse_overflow',
  'min',
  'exclusive_min',
  'max',
  'exclusive_max',
  'multiple_of',
];

/**
 * The grammar's `isHexFloat`, "whether a text has the form, whatever its value", asked of every
 * case of a hexadecimal float with a text, whole and in a range: true where the case is accepted
 * or refused for a constraint of {@link OF_THE_FORM}, which judge the value or its rounding after
 * the form (A float, the order); false where it is refused for a reason, each the grammar's
 * (Refusals of the grammar, Typed reads), or for a length, which the grammar holds before the form.
 */
function hexFormMore(c: HubCase, helpers: Helpers): readonly string[] {
  const input = c.input;
  if (input === undefined) return [];
  const want = c.refused === undefined || OF_THE_FORM.includes(c.refused.constraint ?? '');
  const grammar = outcomeOf(() => recorded(helpers.numberGrammar, grammarOptions(c.options)));
  if ('thrown' in grammar) return ['numberGrammar threw, and the case makes a format'];
  const out: string[] = [];
  const asks: readonly [string, readonly unknown[]][] = [
    ['string', [input]],
    [
      'a range of a string',
      [
        `${AROUND.before}${input}${AROUND.after}`,
        AROUND.before.length,
        AROUND.before.length + input.length,
      ],
    ],
  ];
  for (const [form, args] of asks) {
    // The member is called by its name in the grammar, which is not its own: `isHexFloat` is
    // built as an `isValid`.
    const answer = outcomeOf(() => recordedMember(grammar.value, 'isHexFloat', ...args));
    if (!('value' in answer) || answer.value !== want) {
      out.push(`numberGrammar.isHexFloat(${form}) did not answer ${String(want)}`);
    }
  }
  return out;
}

function hexFormRequired(c: HubCase): readonly string[] {
  return c.input === undefined ? [] : ['numberGrammar', 'isHexFloat'];
}

function floatFormatOf(width: FloatWidth, hex: boolean): FormatAdapter {
  const bits = width === 'BINARY64' ? bits64 : bits32;
  const float = width === 'BINARY64' ? float64 : float32;
  const decimalReads: readonly ReadEntry[] = [
    ...typedReads(),
    { name: 'isValid', kind: 'whether' },
    ...AS_GIVEN,
  ];
  const unasked: Readonly<Record<string, string>> = hex
    ? {
        read: OF_DECIMAL_TEXT,
        tryRead: OF_DECIMAL_TEXT,
        isValid: OF_DECIMAL_TEXT,
        readString: OF_DECIMAL_TEXT,
        tryReadString: OF_DECIMAL_TEXT,
        writeString: OF_DECIMAL_TEXT,
        isWritableString: OF_DECIMAL_TEXT,
        isWritable:
          'no case of a hexadecimal float holds `written`, so its write is asked only of a value ' +
          'read again, which it refuses, and the check answers false on every case: binary64 ' +
          'and binary32 ask it of a value written',
      }
    : {
        readHexFloat: 'asked of hex-float and hex-float32',
        tryReadHexFloat: 'asked of hex-float and hex-float32',
        isValidHexFloat: 'asked of hex-float and hex-float32',
      };
  return {
    listing: floats(hex ? WHOLE : SYNTAX, !hex),
    factory: floatFormat.name,
    make: (options, asCaller) =>
      recorded(floatFormat, {
        ...floatOptions(options, width),
        ...(asCaller ? { readRefusal: FLOAT_READ, writeRefusal: FLOAT_WRITE } : {}),
      }),
    ...(width === 'BINARY64'
      ? { standard: { name: 'STANDARD_FLOAT_FORMAT', format: STANDARD_FLOAT_FORMAT } }
      : {}),
    optionsRefusal: RangeError,
    violations: violations(width),
    reads: hex ? HEX_READS : decimalReads,
    // No case of a hexadecimal float holds `written`: its write is asked of a value read again,
    // the format's one write of a value, which judges the text it writes as `read` would.
    writes: [{ name: 'write', check: 'isWritable', args: (_fields, held) => [held] }],
    ...(hex
      ? { more: (c: HubCase) => hexFormMore(c, HELPERS), moreRequired: hexFormRequired }
      : { writeText: WRITE_TEXT }),
    unasked,
    refusal: refusalOf,
    heldLength,
    value: (fields) => float(bitsOf(fields)),
    valueFields: (held) => bits(held as number),
    around: AROUND,
    readsOctets: false,
    digitRun: digitRun,
  };
}

/**
 * The run of digits `option` bounds in a text written, by the README's table of the bounds on
 * digits: the integer digits of a number with no point and no exponent, those of one with either,
 * and those after the point. A text no bound holds, a special value, has none.
 */
function digitRun(option: string, written: string): number | undefined {
  const match = /^-?([0-9]+)(?:\.([0-9]+))?(e[+-]?[0-9]+)?$/u.exec(written);
  if (match === null) return undefined;
  const [, whole = '', fraction, exponent] = match;
  const decimal = fraction !== undefined || exponent !== undefined;
  if (option === 'max_integer_digits') return whole.length;
  if (option === 'max_decimal_integer_digits') return decimal ? whole.length : undefined;
  if (option === 'max_fraction_digits') return fraction?.length ?? 0;
  return undefined;
}

// ── the decimal, the rational and the complex ───────────────────────────────────────────────

const DECIMAL_FORMAT: FormatAdapter = {
  listing: DECIMAL,
  factory: decimalFormat.name,
  make: (options = {}, asCaller) =>
    recorded(decimalFormat, {
      ...grammarOptions(options),
      ...boundsOf(options),
      ...sizeOf(options),
      ...(asCaller ? { readRefusal: DECIMAL_READ, writeRefusal: DECIMAL_WRITE } : {}),
    }),
  standard: { name: 'STANDARD_DECIMAL_FORMAT', format: STANDARD_DECIMAL_FORMAT },
  optionsRefusal: RangeError,
  violations: violations(),
  reads: [...typedReads(), { name: 'isValid', kind: 'whether' }, ...AS_GIVEN],
  writes: [{ name: 'write', check: 'isWritable', args: (_fields, held) => [held] }],
  writeText: WRITE_TEXT,
  refusal: refusalOf,
  heldLength,
  value: (fields) => decimalOf(fieldsOf(fields)),
  valueFields: (held) => decimalFields(held as Decimal),
  around: AROUND,
  readsOctets: false,
  digitRun,
};

/** The reads of a format of a type that reads to a caller's value too. */
function valuedReads(
  expected: (accepted: Json) => Json,
  valueFunction: (...parts: never[]) => Json,
): readonly ReadEntry[] {
  return [
    ...typedReads('', expected),
    { name: 'readValue', kind: 'raising', extra: [valueFunction], answer: same, expected },
    { name: 'tryReadValue', kind: 'quiet', extra: [valueFunction], answer: same, expected },
    { name: 'isValid', kind: 'whether' },
    ...AS_GIVEN,
  ];
}

function rationalMore(c: HubCase, helpers: Helpers): readonly string[] {
  if (c.refused !== undefined || c.accepted === undefined) return [];
  const got = outcomeOf(() =>
    recorded(helpers.rationalFormToRational, rationalFormOf(c.accepted ?? '')),
  );
  return heldTo('rationalFormToRational', got, termsOf(termsOfForm(c.accepted)), termsFields);
}

function acceptedOnly(name: string): (c: HubCase) => readonly string[] {
  return (c) => (c.refused === undefined && c.accepted !== undefined ? [name] : []);
}

const RATIONAL_GRAMMAR = grammarFormat(
  formReads('parseRational', 'tryParseRational', 'isRational', rationalFields),
);

const RATIONAL_FORMAT: FormatAdapter = {
  listing: RATIONAL,
  factory: rationalFormat.name,
  make: (options = {}, asCaller) =>
    recorded(rationalFormat, {
      ...grammarOptions(options),
      ...(asCaller ? { readRefusal: RATIONAL_READ, writeRefusal: RATIONAL_WRITE } : {}),
    }),
  standard: { name: 'STANDARD_RATIONAL_FORMAT', format: STANDARD_RATIONAL_FORMAT },
  optionsRefusal: RangeError,
  reads: valuedReads(termsOfForm, (numerator: bigint, denominator: bigint) => ({
    denominator: String(denominator),
    numerator: String(numerator),
  })),
  writes: [
    { name: 'write', check: 'isWritable', args: (_fields, held) => [held] },
    {
      name: 'writeParts',
      check: 'isWritableParts',
      args: (_fields, held) => [(held as Rational).numerator, (held as Rational).denominator],
    },
  ],
  writeText: WRITE_TEXT,
  refusal: refusalOf,
  heldLength,
  value: termsOf,
  valueFields: (held) => termsFields(held as Rational),
  acceptedValue: termsOfForm,
  around: AROUND,
  readsOctets: false,
  more: (c) => rationalMore(c, HELPERS),
  moreRequired: acceptedOnly('rationalFormToRational'),
  also: [{ ...RATIONAL_GRAMMAR, listing: RATIONAL }],
};

function complexMore(c: HubCase, helpers: Helpers): readonly string[] {
  if (c.refused !== undefined || c.accepted === undefined) return [];
  const got = outcomeOf(() =>
    recorded(helpers.complexFormToComplex, complexFormOf(c.accepted ?? '')),
  );
  return heldTo('complexFormToComplex', got, complexOfForm(c.accepted), complexValueFields);
}

const COMPLEX_GRAMMAR = grammarFormat(
  formReads('parseComplex', 'tryParseComplex', 'isComplex', complexFields),
);

const COMPLEX_FORMAT: FormatAdapter = {
  listing: COMPLEX,
  factory: complexFormat.name,
  make: (options = {}, asCaller) =>
    recorded(complexFormat, {
      ...grammarOptions(options),
      ...(asCaller ? { readRefusal: COMPLEX_READ, writeRefusal: COMPLEX_WRITE } : {}),
    }),
  standard: { name: 'STANDARD_COMPLEX_FORMAT', format: STANDARD_COMPLEX_FORMAT },
  optionsRefusal: RangeError,
  reads: valuedReads(complexExpected, (real: Decimal, imaginary: Decimal) =>
    complexValueFields({ real, imaginary }),
  ),
  writes: [
    { name: 'write', check: 'isWritable', args: (_fields, held) => [held] },
    {
      name: 'writeParts',
      check: 'isWritableParts',
      args: (_fields, held) => [(held as Complex).real, (held as Complex).imaginary],
    },
  ],
  writeText: WRITE_TEXT,
  refusal: refusalOf,
  heldLength,
  value: complexOf,
  valueFields: (held) => complexValueFields(held as Complex),
  acceptedValue: complexExpected,
  around: AROUND,
  readsOctets: false,
  digitRun,
  more: (c) => complexMore(c, HELPERS),
  moreRequired: acceptedOnly('complexFormToComplex'),
  also: [{ ...COMPLEX_GRAMMAR, listing: COMPLEX }],
};

// ── the two writers of no read ──────────────────────────────────────────────────────────────

const ROUNDING: Readonly<Record<string, DecimalRounding>> = {
  half_even: 'HALF_EVEN',
  half_away_from_zero: 'HALF_AWAY_FROM_ZERO',
};

function writerOptions(options: Options = {}) {
  const out: Record<string, unknown> = {};
  for (const [option, held] of Object.entries(options)) {
    out[camel(option)] = option === 'rounding' ? (ROUNDING[held as string] ?? held) : held;
  }
  return out;
}

const DECIMAL_TEXT_FORMAT: FormatAdapter = {
  listing: DECIMAL_TEXT,
  factory: decimalWriter.name,
  make: (options, asCaller) => {
    if (asCaller) throw new TypeError('the decimal writer takes no caller’s refusal');
    return recorded(decimalWriter, writerOptions(options));
  },
  callerRefusals: false,
  optionsRefusal: RangeError,
  reads: [],
  writes: [{ name: 'write', args: (_fields, held) => [held] }],
  // The README gives the decimal writer no max_length, and its write is held to its options.
  unasked: { options: 'the options the writer was made with, which every write is held to' },
  refusal: refusalOf,
  value: (fields) => decimalOf(fieldsOf(fields)),
  around: AROUND,
  readsOctets: false,
};

/**
 * `binary64-text`'s write is the package's `floatText`, which no format holds: the adapter asks it
 * through an object of its own, whose one member `write` calls it, which the reader holds it to.
 */
const BINARY64_TEXT_FORMAT: FormatAdapter = {
  listing: BINARY64_TEXT,
  factory: floatText.name,
  // The format is the adapter's own object, whose one member calls the package's floatText.
  factoryExported: false,
  make: (_options, asCaller) => {
    if (asCaller) throw new TypeError('floatText takes no caller’s refusal');
    return Object.freeze({ write: (value: number) => recorded(floatText, value) });
  },
  callerRefusals: false,
  optionsRefusal: RangeError,
  reads: [],
  writes: [{ name: 'write', args: (_fields, held) => [held], exported: floatText.name }],
  refusal: refusalOf,
  value: (fields) => float64(bitsOf(fields)),
  around: AROUND,
  readsOctets: false,
};

// ── the suite ───────────────────────────────────────────────────────────────────────────────

/** Whether two non-negative integers have a common factor above 1. */
function common(a: bigint, b: bigint): boolean {
  let x = a;
  let y = b;
  while (y !== 0n) [x, y] = [y, x % y];
  return x !== 1n;
}

/** What in a case marks each capability of the hub's own (The capabilities). */
export const OWN: Readonly<Record<string, (c: HubCase) => boolean>> = {
  allow_leading_zeros: (c) => c.options?.allow_leading_zeros !== undefined,
  refuse_exponent: (c) => c.options?.refuse_exponent !== undefined,
  digit_bounds: (c) =>
    c.format !== 'decimal-text' && DIGITS.some((option) => c.options?.[option] !== undefined),
  decimal_writer: (c) => c.format === 'decimal-text',
  exponent_past_int32: (c) =>
    c.format === 'decimal-text' && isFields(c.value) && c.value.exponent === '2147483648',
  size: (c) => c.options?.size !== undefined,
  uint64: (c) => c.format === 'uint64',
  special_values_switch: (c) =>
    ['rational', 'complex', 'hex-float', 'hex-float32'].includes(c.format) &&
    c.options?.allow_special_values !== undefined,
  rational_terms: (c) => {
    if (c.format !== 'rational' || !isFields(c.value)) return false;
    const { numerator, denominator } = termsOf(c.value);
    const top = numerator < 0n ? -numerator : numerator;
    return top === 0n ? denominator !== 1n : common(top, denominator);
  },
};

/** This port declares it lacks one capability of the suite, as the hub's differences state. */
export const DECLARED = { octets: 'every read takes a string, and none takes octets' } as const;

/**
 * The figure of each limit, as the README's list states it: of `exponent`, the end of decimal128's
 * exponents the case's text or value is past, which its exponent and not its sign decides; of
 * `RANGE`, the end of the integer's range of the text's sign.
 */
function limitBounds(
  format: string,
  limit: string,
  negative: boolean,
  c: HubCase,
): readonly bigint[] {
  if (limit === 'exponent' || limit === 'EXPONENT') {
    const end = exponentEnd(c);
    return end === undefined ? [] : [end];
  }
  if (format === 'int64') return negative ? [-(2n ** 63n)] : [2n ** 63n - 1n];
  if (format === 'uint64') return negative ? [0n] : [2n ** 64n - 1n];
  return [];
}

/** The end of decimal128's exponents a case's text or value is past, or none. */
function exponentEnd(c: HubCase): bigint | undefined {
  if (c.input !== undefined) {
    const magnitude = c.input.replace(/^[+-]/u, '');
    const read = decimalOfText(magnitude, c.input.startsWith('-'));
    return 'limit' in read ? read.limit : undefined;
  }
  if (isFields(c.value)) {
    const { unscaled, exponent } = decimalOf(c.value);
    const digits = String(unscaled < 0n ? -unscaled : unscaled).length;
    const adjusted = BigInt(digits - 1) + BigInt(exponent);
    if (adjusted > BigInt(EMAX)) return BigInt(EMAX);
    if (adjusted < BigInt(ETINY)) return BigInt(ETINY);
  }
  return undefined;
}

/**
 * The cases this port answers otherwise, by id: those of a binary32 that its double rounding
 * gives another answer, which the README's Allowed differences holds it to.
 */
export const BINARY32_TWICE =
  'The TypeScript port rounds a binary32 twice (docs/differences.md): "A port whose entry in ' +
  'docs/differences.md says it rounds a binary32 twice is held, on a binary32 or a hex-float32 ' +
  'case that accepts a text, to the binary32 nearest the binary64 nearest the text\'s exact value" ' +
  '(conformance/cases/README.md, Allowed differences)';

/**
 * The cases of `binary32` and `hex-float32` that accept a text whose binary32 rounded twice is not
 * the one stated, or that breaks a bound rounded twice, each with what the port answers, in the
 * case's terms: the binary32 it reads and the text it writes of it, or the constraint it refuses
 * the text for. `test/hub/twice.test.ts` holds each to what the README holds such a port to.
 */
export const TWICE_ANSWERS: Readonly<Record<string, StatedAnswer>> = {
  'at-a-bound.binary32.rounded.34': { refused: { constraint: 'max' } },
  'at-a-bound.binary32.rounded.42': { refused: { constraint: 'min' } },
  'at-a-bound.hex-float32.rounded.25': { refused: { constraint: 'max' } },
  'choice-binary32.all-on.12': { accepted: '7f800000', written: '.inf' },
  'choice-binary32.all-on.36': { accepted: '3f800000', written: '1' },
  'choice-binary32.all-on.39': { accepted: '3f800002', written: '1.0000002' },
  'choice-binary32.based.1': { accepted: '5d800000', written: '1152921500000000000' },
  'choice-binary32.based.10': { accepted: '6a000000', written: '3.8685626e+25' },
  'choice-binary32.based.12': { refused: { constraint: 'refuse_overflow' } },
  'choice-binary32.based.2': { accepted: 'dd800000', written: '-1152921500000000000' },
  'choice-binary32.based.5': { accepted: '6b800000', written: '3.0948501e+26' },
  'choice-binary32.strict.12': { refused: { constraint: 'refuse_overflow' } },
  'choice-binary32.strict.36': { accepted: '3f800000', written: '1' },
  'choice-binary32.strict.39': { accepted: '3f800002', written: '1.0000002' },
  'choice-hex-float32.all-on.4': { accepted: '3f800000' },
  'choice-hex-float32.strict.4': { accepted: '3f800000' },
  'choice-leading-zeros.length.both.95': { refused: { constraint: 'refuse_overflow' } },
  'choice-leading-zeros.length.zeros.95': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.at-greatest.3': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.at-greatest.4': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.read.10': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.read.3': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.read.4': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.read.5': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.read.6': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.read.9': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.refuse-false.1': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.refuse-false.2': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.refused.10': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.refused.3': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.refused.4': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.refused.5': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.refused.6': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.refused.9': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.special-read.10': { accepted: 'ff800000', written: '-.inf' },
  'choice-overflow.binary32.special-read.3': { accepted: '7f800000', written: '.inf' },
  'choice-overflow.binary32.special-read.4': { accepted: 'ff800000', written: '-.inf' },
  'choice-overflow.binary32.special-read.5': { accepted: '7f800000', written: '.inf' },
  'choice-overflow.binary32.special-read.6': { accepted: 'ff800000', written: '-.inf' },
  'choice-overflow.binary32.special-read.9': { accepted: '7f800000', written: '.inf' },
  'choice-overflow.binary32.special-refused.10': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.special-refused.3': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.special-refused.4': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.special-refused.5': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.special-refused.6': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.binary32.special-refused.9': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.hex-float32.at-greatest.3': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.hex-float32.at-greatest.4': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.hex-float32.read.3': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.hex-float32.read.4': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.hex-float32.refuse-false.1': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.hex-float32.refuse-false.2': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.hex-float32.refused.3': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.hex-float32.refused.4': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.hex-float32.special-read.3': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.hex-float32.special-read.4': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.hex-float32.special-refused.3': { refused: { constraint: 'refuse_overflow' } },
  'choice-overflow.hex-float32.special-refused.4': { refused: { constraint: 'refuse_overflow' } },
};

/** The ids of the cases this port rounds twice. */
export const ROUNDED_TWICE: readonly string[] = Object.keys(TWICE_ANSWERS);

export const DIFFERENCES: Differences = Object.fromEntries(
  ROUNDED_TWICE.map((id) => [id, { why: BINARY32_TWICE, gives: TWICE_ANSWERS[id] ?? {} }]),
);

/** The commit of the hub the figures of this adapter are of. */
export const PIN = 'b055eb92c2dc0bf86545f21d1f64c78b7e22251a';

/** The names of the listing the README states in prose alone, each with where. */
export const UNTABLED: Readonly<Record<string, string>> = {
  // The grammar's reasons beside CHARACTER, under Refusals of the grammar.
  'reason END': 'The formats',
  'reason INFINITY': 'The formats',
  'reason NAN': 'The formats',
  // The grammar's switches, and the options of a float and of an integer.
  'option allow_integral_decimals': 'The options',
  'option allow_leading_point': 'The options',
  'option allow_leading_zeros': 'The options',
  'option allow_plus_sign': 'The options',
  'option allow_radix_prefixes': 'The options',
  'option allow_separators': 'The options',
  'option allow_special_values': 'The options',
  'option refuse_exponent': 'The options',
  'option refuse_overflow': 'The options',
  'option size': 'The options',
  // Under The size of an integer.
  'constraint size': 'The options',
};

/** What the suite comes to at the pinned commit. It changes with the pin. */
export const COUNTS: Counts = {
  run: 29_852,
  skipped: { octets: 779 },
  asked: {
    complexFormToComplex: 492,
    complexFormat: 20,
    decimalFormat: 142,
    decimalWriter: 10,
    floatFormat: 1_026,
    floatText: 3,
    integerFormat: 344,
    'isComplex(a range of a string)': 2_021,
    'isComplex(string)': 2_021,
    isHexFloat: 5_136,
    'isRational(a range of a string)': 1_456,
    'isRational(string)': 1_456,
    'isValid(a range of a string)': 27_068,
    'isValid(string)': 27_068,
    'isValidHexFloat(a range of a string)': 5_360,
    'isValidHexFloat(string)': 5_360,
    isWritable: 8_272,
    'isWritable again': 2_422,
    isWritableParts: 1_172,
    isWritableSafeInteger: 2_146,
    'isWritableSafeInteger again': 794,
    isWritableString: 16_973,
    numberFormToBigInt: 1_068,
    numberFormToDecimal: 1_226,
    numberGrammar: 2_628,
    numberOptionViolations: 10_004,
    'parse(a range of a string)': 10_095,
    'parse(string)': 10_095,
    'parseComplex(a range of a string)': 2_021,
    'parseComplex(string)': 2_021,
    'parseRational(a range of a string)': 1_456,
    'parseRational(string)': 1_456,
    rationalFormToRational: 221,
    rationalFormat: 20,
    'read again': 1_370,
    'read again, nothing read': 159,
    'read back': 3_232,
    'read(a range of a string)': 16_973,
    'read(string)': 16_973,
    'readHexFloat(a range of a string)': 5_360,
    'readHexFloat(string)': 5_360,
    'readInt64(a range of a string)': 3_012,
    'readInt64(string)': 3_012,
    'readString(a range of a string)': 16_973,
    'readString(string)': 16_973,
    'readUint64(a range of a string)': 760,
    'readUint64(string)': 760,
    'readValue(a range of a string)': 6_478,
    'readValue(string)': 6_478,
    'scan(a range of a string)': 6_585,
    'scan(string)': 6_585,
    'tryParse(a range of a string)': 10_095,
    'tryParse(string)': 10_095,
    'tryParseComplex(a range of a string)': 2_021,
    'tryParseComplex(string)': 2_021,
    'tryParseRational(a range of a string)': 1_456,
    'tryParseRational(string)': 1_456,
    'tryRead(a range of a string)': 16_973,
    'tryRead(string)': 16_973,
    'tryReadHexFloat(a range of a string)': 5_360,
    'tryReadHexFloat(string)': 5_360,
    'tryReadInt64(a range of a string)': 3_012,
    'tryReadInt64(string)': 3_012,
    'tryReadString(a range of a string)': 16_973,
    'tryReadString(string)': 16_973,
    'tryReadUint64(a range of a string)': 760,
    'tryReadUint64(string)': 760,
    'tryReadValue(a range of a string)': 6_478,
    'tryReadValue(string)': 6_478,
    'tryScan(a range of a string)': 6_585,
    'tryScan(string)': 6_585,
    write: 9_149,
    'write again': 2_422,
    writeParts: 1_172,
    writeSafeInteger: 2_146,
    'writeSafeInteger again': 794,
    writeString: 16_973,
    'written past the ceiling': 4,
  },
};

export const FORMATS: Readonly<Record<string, FormatAdapter>> = formatsWith(HELPERS);

/** The formats, whose `more` asks `helpers`. */
function formatsWith(helpers: Helpers): Readonly<Record<string, FormatAdapter>> {
  const hexFloat = (width: FloatWidth): FormatAdapter => ({
    ...floatFormatOf(width, true),
    more: (c) => hexFormMore(c, helpers),
  });
  return {
    number: { ...NUMBER_FORMAT, more: (c) => formValues(c, helpers) },
    scan: SCAN_FORMAT,
    rational: { ...RATIONAL_FORMAT, more: (c) => rationalMore(c, helpers) },
    complex: { ...COMPLEX_FORMAT, more: (c) => complexMore(c, helpers) },
    'hex-float': hexFloat('BINARY64'),
    'hex-float32': hexFloat('BINARY32'),
    binary32: floatFormatOf('BINARY32', false),
    int64: INT64,
    uint64: UINT64,
    integer: INTEGER_FORMAT,
    binary64: floatFormatOf('BINARY64', false),
    decimal: DECIMAL_FORMAT,
    'binary64-text': BINARY64_TEXT_FORMAT,
    'decimal-text': DECIMAL_TEXT_FORMAT,
  };
}

const REFUSAL_CLASS = "a class of the library's refusals, which the adapter's refusal reads";
const LIBRARY_REFUSAL =
  "the library's own refusal, for which the reader puts its caller refusals in its place; " +
  'test/format.test.ts asks it';
const NARROWING =
  'a narrowing of a value read to another type, of which the case format states nothing; ' +
  'test/narrowing.test.ts asks it';

/** The package's exports the reader does not ask, each with why. */
export const EXPORTS: PackageExports = {
  index: PACKAGE,
  setAside: {
    ...Object.fromEntries(
      ['NumberConstraintError', 'NumberLimitError', 'NumberSyntaxError', 'NumberTextError'].map(
        (name) => [name, REFUSAL_CLASS],
      ),
    ),
    ...Object.fromEntries(
      ['INTEGER', 'FLOAT', 'DECIMAL', 'RATIONAL', 'COMPLEX'].flatMap((format) => [
        [`${format}_READ_REFUSAL`, LIBRARY_REFUSAL],
        [`${format}_WRITE_REFUSAL`, LIBRARY_REFUSAL],
      ]),
    ),
    bigintToSafeInteger: NARROWING,
    decimalFromBigInt: NARROWING,
    decimalFromNumber: NARROWING,
    decimalToNumber: NARROWING,
    numberFormToNumber:
      'the binary64 nearest a form of any kind, which no format of the suite reads to; ' +
      'test/values.test.ts asks it',
    compareDecimals:
      'an order of decimals, of which the case format states nothing; test/decimal.test.ts asks it',
    compareRationals:
      'an order of rationals, of which the case format states nothing; test/rational.test.ts ' +
      'asks it',
    decimalText:
      "a decimal's text for a message, which no case states; test/decimal.test.ts asks it",
    rationalText:
      "a rational's text for a message, which no case states; test/rational.test.ts asks it",
    rational:
      'the constructor of a rational, which the adapter makes a value of a case with; ' +
      'test/rational.test.ts asks it',
    isNumberParserError: "a guard of the library's refusals; test/kinds.test.ts asks it",
  },
};

/** The adapter of ltr8-number. */
export function numberAdapter(counts: Counts = COUNTS, helpers: Helpers = HELPERS): Adapter {
  return {
    hub: 'ltr8-number',
    formats: helpers === HELPERS ? FORMATS : formatsWith(helpers),
    declared: DECLARED,
    own: OWN,
    differences: DIFFERENCES,
    counts,
    limitBounds,
    exports: EXPORTS,
    untabled: UNTABLED,
    // The commit of the hub these figures are of, which scripts/fetch-references.sh fetches.
    pin: PIN,
    // A refusal's class name and the name of its reason, constraint or limit; its figures; and,
    // of a size, whether the bound is signed.
    refusalFields: {
      name: 'name',
      reason: 'name',
      constraint: 'name',
      limit: 'name',
      index: 'figure',
      count: 'figure',
      bound: 'bound',
      signed: 'figure',
    },
  };
}
