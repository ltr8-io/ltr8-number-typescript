import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, describe, expect, it, vi } from 'vitest';

import {
  alteredText,
  adapterFaults,
  adapterNotes,
  boundOf,
  checkoutPin,
  lengthFaults,
  optionsRefusalProof,
  pinFaults,
  recordedMember,
  sameVerdictMember,
  unaskedEntryFaults,
  differenceFault,
  type Run,
  type Adapter,
  type DifferenceFound,
  restatedCase,
  breaks,
  lengthBound,
  readmeFaults,
  type Counts,
  recorded,
  refusalFigures,
  describeHubSuite,
  baselineFaults,
  failingCases,
  callerProofCase,
  describeReaderProofs,
  endFaults,
  entryPointProof,
  exportFaults,
  memberFaults,
  fileText,
  type FormatAdapter,
  type Hub,
  type HubCase,
  isFields,
  type Json,
  judgeCase,
  judgedCases,
  judgeFile,
  newRun,
  openHub,
  type Options,
  partnerOf,
  partnersOf,
  plantedAdapter,
  rangedReadProof,
  readExpected,
  REQUIRE,
  refusalFieldsProof,
  statedOnFaults,
  uncasedFaults,
  type PortRefusal,
  type RefusalKind,
  reportLine,
  requiredOf,
  liftedOptions,
  spellingOutOfBounds,
  walk,
  WalkFault,
  withMember,
} from './suite.js';

/**
 * The shared reader's own tests, by a suite and a library of no hub's: three small formats made
 * up here, `tenths`, `tag` and `word`, that between them reach every part of the contract a
 * reader holds, those no hub's suite reaches today among them: a length of two units, a sink and a
 * destination of octets, a bound of a text's exact value and its partner, a refusal answered as
 * data, a read that answers its end, the judgement of a value, a format written by its text alone
 * and one that answers only whether. Each comparison the reader makes is shown failing a planted
 * wrong answer of the library. Like `suite.ts`, this file holds nothing of any one library, and a
 * port copies it unchanged.
 */

// ── a library of no hub's ───────────────────────────────────────────────────────────────────

/** A refusal of the made-up library, or of a caller's, as data. */
interface Refused {
  readonly kind: RefusalKind;
  readonly name: string;
  readonly index?: number;
  readonly count?: number;
  readonly bound?: number;
}

/** What each refusal refuses for, kept off the refusal's own fields. */
const REFUSED = new WeakMap<object, Refused>();

/**
 * The made-up library's refusal, or a caller's of a read or a write: its own fields its figures
 * alone, as a refusal holds nothing of the input.
 */
class ToyError extends Error {
  readonly index?: number;
  readonly count?: number;
  readonly bound?: number;
  readonly caller?: 'read' | 'write';
  constructor(refused: Refused, caller?: 'read' | 'write') {
    super(`refused for ${refused.name}`);
    REFUSED.set(this, Object.freeze({ ...refused }));
    if (caller !== undefined) this.caller = caller;
    if (refused.index !== undefined) this.index = refused.index;
    if (refused.count !== undefined) this.count = refused.count;
    if (refused.bound !== undefined) this.bound = refused.bound;
  }

  /** What it refuses for, of it or of the error it was made over. */
  get refused(): Refused {
    return refusedOf(this);
  }
}

/** What `error` refuses for, or the error it was made over, through its prototypes. */
function refusedOf(error: object): Refused {
  for (
    let at: object | null = error;
    at !== null;
    at = Object.getPrototypeOf(at) as object | null
  ) {
    const refused = REFUSED.get(at);
    if (refused !== undefined) return refused;
  }
  throw new TypeError('no refusal');
}

/** The options of the library's formats that make none. */
class ToyOptionsError extends RangeError {}

/** Where a refusal of the library is made: its own, or a caller's. */
type Refuse = (refused: Refused) => Error;
const LIBRARY: Refuse = (refused) => new ToyError(refused);
const CALLER: Refuse = (refused) => new ToyError(refused, 'read');
const CALLER_WRITE: Refuse = (refused) => new ToyError(refused, 'write');

const LIMIT = 2_147_483_647;

/** The options of a count of tenths, as the library takes them. */
interface TenthsOptions {
  readonly maxLength?: number;
  readonly minLength?: number;
  readonly max?: number;
  readonly stepTenths?: number;
  readonly maxDigits?: number;
  readonly readRefusal?: Refuse;
  readonly writeRefusal?: Refuse;
}

/** The code points of a range of a string, or of octets decoded. */
function codePoints(text: string | Uint8Array, from: number, to: number): number {
  const part =
    typeof text === 'string'
      ? text.slice(from, to)
      : new TextDecoder('utf-8').decode(text.subarray(from, to));
  let count = 0;
  for (const _ of part) count++;
  return count;
}

/** A count of tenths read: its whole units, rounded down, and the exact tenths of its text. */
interface Tenths {
  readonly n: number;
  readonly tenths: number;
}

/** The character at `at`, as its code unit or octet. */
function unit(text: string | Uint8Array, at: number): number {
  return typeof text === 'string' ? text.charCodeAt(at) : (text[at] ?? 0);
}

function isDigit(code: number): boolean {
  return code >= 0x30 && code <= 0x39;
}

/**
 * The format `tenths`: digits, a `.` and one digit, and a `k` for a thousand. Its value is the
 * count of whole units, rounded down, and its text written is that count's digits. Its
 * `max_length` is of two units: the text read, and the count written out.
 */
function tenthsFormat(options: TenthsOptions = {}) {
  const maxLength = options.maxLength ?? 8;
  const minLength = options.minLength ?? 0;
  const [fault] = tenthsOptionViolations(options);
  if (fault !== undefined) throw new ToyOptionsError(fault);
  if (options.stepTenths !== undefined && options.stepTenths <= 0) {
    throw new ToyOptionsError('the step is not positive');
  }
  const read = options.readRefusal ?? LIBRARY;
  const write = options.writeRefusal ?? LIBRARY;
  const scan = (text: string | Uint8Array, from: number, to: number): Refused | Tenths => {
    const length = codePoints(text, from, to);
    if (length > maxLength) {
      return { kind: 'constraint', name: 'MAX_LENGTH', count: length, bound: maxLength };
    }
    if (length < minLength) {
      return { kind: 'constraint', name: 'MIN_LENGTH', count: length, bound: minLength };
    }
    if (from === to) return { kind: 'syntax', name: 'EMPTY' };
    let at = from;
    let whole = 0;
    while (at < to && isDigit(unit(text, at))) {
      if (options.maxDigits !== undefined && at - from >= options.maxDigits) {
        return { kind: 'syntax', name: 'DIGIT', index: at };
      }
      whole = whole * 10 + unit(text, at) - 0x30;
      at++;
    }
    if (at === from) return { kind: 'syntax', name: 'DIGIT', index: at };
    let tenths = whole * 10;
    if (at < to && unit(text, at) === 0x2e) {
      at++;
      if (at >= to || !isDigit(unit(text, at))) return { kind: 'syntax', name: 'DIGIT', index: at };
      tenths += unit(text, at) - 0x30;
      at++;
    }
    if (at < to && unit(text, at) === 0x6b) {
      tenths *= 1000;
      at++;
    }
    if (at < to) return { kind: 'syntax', name: 'TRAILING', index: at };
    const n = Math.floor(tenths / 10);
    if (n > LIMIT) return { kind: 'limit', name: 'RANGE', index: from, bound: LIMIT };
    return judgeTenths(n, tenths) ?? { n, tenths };
  };
  const judgeTenths = (n: number, tenths: number): Refused | undefined => {
    if (String(n).length > maxLength) {
      return { kind: 'constraint', name: 'MAX_LENGTH', bound: maxLength };
    }
    if (options.max !== undefined && n > options.max) {
      return { kind: 'constraint', name: 'MAX', bound: options.max };
    }
    if (options.stepTenths !== undefined && tenths % options.stepTenths !== 0) {
      return { kind: 'constraint', name: 'STEP_TENTHS', bound: options.stepTenths };
    }
    return undefined;
  };
  const spell = (n: number): Refused | string => {
    if (n < 0) return { kind: 'unwritable', name: 'NEGATIVE' };
    const text = String(n);
    if (text.length > maxLength) {
      return { kind: 'constraint', name: 'MAX_LENGTH', count: text.length, bound: maxLength };
    }
    if (text.length < minLength) {
      return { kind: 'constraint', name: 'MIN_LENGTH', count: text.length, bound: minLength };
    }
    if (options.maxDigits !== undefined && text.length > options.maxDigits) {
      return { kind: 'syntax', name: 'DIGIT', index: options.maxDigits };
    }
    if (n > LIMIT) return { kind: 'limit', name: 'RANGE', index: 0, bound: LIMIT };
    return judgeTenths(n, n * 10) ?? text;
  };
  const range = (text: string | Uint8Array, from?: number, to?: number): [number, number] => [
    from ?? 0,
    to ?? text.length,
  ];
  const value = (text: string | Uint8Array, from?: number, to?: number): Tenths => {
    const scanned = scan(text, ...range(text, from, to));
    if ('kind' in scanned) throw read(scanned);
    return Object.freeze({ ...scanned });
  };
  const valid = (text: string | Uint8Array, from?: number, to?: number): boolean =>
    !('kind' in scan(text, ...range(text, from, to)));
  const written = (held: { readonly n: number }): string => {
    const spelt = spell(held.n);
    if (typeof spelt !== 'string') throw write(spelt);
    return spelt;
  };
  return Object.freeze({
    maxLength,
    read: value,
    tryRead: (text: string | Uint8Array, from?: number, to?: number) =>
      valid(text, from, to) ? value(text, from, to) : undefined,
    isValid: valid,
    why: (text: string | Uint8Array, from?: number, to?: number) => {
      const scanned = scan(text, ...range(text, from, to));
      return 'kind' in scanned ? Object.freeze({ ...scanned }) : undefined;
    },
    readAt: (text: string | Uint8Array, from: number, to: number) => ({
      value: value(text, from, to),
      end: to,
    }),
    readWhole: (text: string | Uint8Array) => value(text),
    scan: (text: string | Uint8Array, from?: number, to?: number) => {
      value(text, from, to);
      return Object.freeze({ end: to ?? text.length });
    },
    judge: (held: Tenths) => judgeTenths(held.n, held.tenths)?.name,
    write: written,
    isWritable: (held: { readonly n: number }) => typeof spell(held.n) === 'string',
    writeParts: (n: number) => written({ n }),
    isWritableParts: (n: number) => typeof spell(n) === 'string',
    tryWrite: (held: { readonly n: number }) => {
      const spelt = spell(held.n);
      return typeof spelt === 'string' ? spelt : undefined;
    },
    whyNotWritten: (held: { readonly n: number }) => {
      const spelt = spell(held.n);
      return typeof spelt === 'string' ? undefined : Object.freeze({ ...spelt });
    },
    appendTo: (sink: { text: string }, held: { readonly n: number }) => {
      sink.text += written(held);
    },
    encodeInto: (held: { readonly n: number }, destination: Uint8Array, offset: number) => {
      const octets = new TextEncoder().encode(written(held));
      destination.set(octets, offset);
      return offset + octets.length;
    },
    // A text written as it is given, of a range of a larger text; an index counts from its start.
    writeString: (text: string, from = 0, to = text.length) => {
      const scanned = scan(text, from, to);
      if ('kind' in scanned) throw write(scanned);
      return text.slice(from, to);
    },
    isWritableString: (text: string, from?: number, to?: number) => valid(text, from, to),
    // Reads that take one end of a range: the text to its end from `from`, or from its start to
    // `to`.
    readFrom: (text: string | Uint8Array, from: number) => value(text, from),
    readTo: (text: string | Uint8Array, to: number) => value(text, 0, to),
  });
}

/** The library's value of a count. */
function tenthsOf(n: number): Tenths {
  return Object.freeze({ n, tenths: n * 10 });
}

/** The library's profile of a format: its lengths where the caller sets none. */
function tenthsProfile(): TenthsOptions {
  return { maxLength: 8, minLength: 0 };
}

/** The faults of the options' lengths, without making a format. The step is the factory's alone. */
function tenthsOptionViolations(options: TenthsOptions): readonly string[] {
  const maxLength = options.maxLength ?? 8;
  const minLength = options.minLength ?? 0;
  return maxLength < 1 || maxLength > 64 || minLength < 0 || minLength > maxLength
    ? ['the lengths admit no text']
    : [];
}

/** The format `tag`: lower-case letters, whose value is its text. */
function tagFormat(
  options: { minLength?: number; maxLength?: number; refuse?: Refuse; writeRefuse?: Refuse } = {},
) {
  const maxLength = options.maxLength ?? 8;
  if (maxLength > 64) throw new ToyOptionsError('max_length is past its ceiling');
  const minLength = options.minLength ?? 0;
  const refuse = options.refuse ?? LIBRARY;
  const writeRefuse = options.writeRefuse ?? LIBRARY;
  const scan = (text: string, from: number, to: number): Refused | undefined => {
    const length = codePoints(text, from, to);
    if (length > maxLength) {
      return { kind: 'constraint', name: 'MAX_LENGTH', count: length, bound: maxLength };
    }
    if (length < minLength) {
      return { kind: 'constraint', name: 'MIN_LENGTH', count: length, bound: minLength };
    }
    if (from === to) return { kind: 'syntax', name: 'EMPTY' };
    for (let at = from; at < to; at++) {
      const code = text.charCodeAt(at);
      if (code < 0x61 || code > 0x7a) return { kind: 'syntax', name: 'LETTER', index: at };
    }
    return undefined;
  };
  const read = (text: string, from = 0, to = text.length): string => {
    const refused = scan(text, from, to);
    if (refused !== undefined) throw refuse(refused);
    return text.slice(from, to);
  };
  return Object.freeze({
    maxLength,
    read,
    isValid: (text: string, from = 0, to = text.length) => scan(text, from, to) === undefined,
    write: (tag: string) => {
      const refused = scan(tag, 0, tag.length);
      if (refused !== undefined) throw writeRefuse(refused);
      return tag;
    },
    isWritable: (tag: string) => scan(tag, 0, tag.length) === undefined,
  });
}

/** The grammar of a tag, beside its format: its functions, which take no caller's refusal. */
function tagGrammar(options: { minLength?: number; maxLength?: number } = {}) {
  const format = tagFormat(options);
  const maxLength = format.maxLength;
  return Object.freeze({
    maxLength,
    parseTag: (text: string, from?: number, to?: number) => format.read(text, from, to),
    isTag: (text: string, from?: number, to?: number) => format.isValid(text, from, to),
  });
}

/**
 * The format `wide`: digits, each `k` after them three zeros more, whose value is its digits. Its
 * `max_length` counts the text read; a write judges the text it writes, its length first.
 */
function wideFormat(
  options: {
    maxLength?: number;
    maxDigits?: number;
    max?: bigint;
    refuse?: Refuse;
    writeRefuse?: Refuse;
  } = {},
) {
  const maxLength = options.maxLength ?? 8;
  if (maxLength > 64) throw new ToyOptionsError('max_length is past its ceiling');
  const refuse = options.refuse ?? LIBRARY;
  const writeRefuse = options.writeRefuse ?? LIBRARY;
  const judge = (digits: string): Refused | undefined => {
    const length = Array.from(digits).length;
    if (length > maxLength) {
      return { kind: 'constraint', name: 'MAX_LENGTH', count: length, bound: maxLength };
    }
    if (options.maxDigits !== undefined && digits.length > options.maxDigits) {
      return { kind: 'syntax', name: 'DIGIT', index: options.maxDigits };
    }
    if (options.max !== undefined && BigInt(digits) > options.max) {
      return { kind: 'constraint', name: 'MAX' };
    }
    return undefined;
  };
  const read = (text: string | Uint8Array, from = 0, to = text.length) => {
    const part =
      typeof text === 'string'
        ? text.slice(from, to)
        : new TextDecoder().decode(text.subarray(from, to));
    const length = Array.from(part).length;
    if (length > maxLength) {
      throw refuse({ kind: 'constraint', name: 'MAX_LENGTH', count: length, bound: maxLength });
    }
    const match = /^([0-9]+)(k*)$/u.exec(part);
    if (part === '') throw refuse({ kind: 'syntax', name: 'EMPTY' });
    if (match === null) {
      const at = Array.from(part).findIndex(
        (ch, i) => !/[0-9]/u.test(ch) && (ch !== 'k' || i === 0),
      );
      const units = Array.from(part).slice(0, at).join('');
      const index =
        typeof text === 'string' ? units.length : new TextEncoder().encode(units).length;
      const refused = refuse({ kind: 'syntax', name: 'DIGIT', index: from + index });
      // A letter is read as a tag would read it: the library's refusal holds the tag's as its
      // cause, of a reason of another format.
      const letter = /[a-z]/u.test(Array.from(part)[at] ?? '');
      if (refuse === LIBRARY && letter) {
        Object.defineProperty(refused, 'cause', {
          value: new ToyError({ kind: 'syntax', name: 'LETTER', index: from + index }),
        });
      }
      throw refused;
    }
    const run = (match[1] ?? '').length;
    if (options.maxDigits !== undefined && run > options.maxDigits) {
      throw refuse({ kind: 'syntax', name: 'DIGIT', index: from + options.maxDigits });
    }
    const digits = `${match[1] ?? ''}${'000'.repeat((match[2] ?? '').length)}`;
    if (options.max !== undefined && BigInt(digits) > options.max) {
      throw refuse({ kind: 'constraint', name: 'MAX' });
    }
    return Object.freeze({ digits });
  };
  const write = (held: { readonly digits: string }): string => {
    const refused = judge(held.digits);
    if (refused !== undefined) throw writeRefuse(refused);
    return held.digits;
  };
  return Object.freeze({ maxLength, read, write });
}

/**
 * The format `flag`, `on` or `off`, whose every value is writable: plain functions of the
 * library's, of no format object, as a library of plain functions has them.
 */
function parseFlag(text: string | Uint8Array, from = 0, to = text.length): boolean {
  const part =
    typeof text === 'string'
      ? text.slice(from, to)
      : new TextDecoder().decode(text.subarray(from, to));
  if (part !== 'on' && part !== 'off') throw new ToyError({ kind: 'syntax', name: 'WORD' });
  return part === 'on';
}

function writeFlag(held: boolean): string {
  return held ? 'on' : 'off';
}

function isFlagWritable(_held: boolean): boolean {
  return true;
}

/** The adapter's own format of the flag's plain functions, each called through `recorded`. */
function flagFormat() {
  return Object.freeze({
    read: (text: string | Uint8Array, from?: number, to?: number) =>
      recorded(parseFlag, text, from, to),
    // A member of the name of the export it calls, so the entry is tallied by the export's name.
    writeFlag: (held: boolean) => recorded(writeFlag, held),
    isWritable: (held: boolean) => recorded(isFlagWritable, held),
  });
}

/** The format `size`: how many octets there are, of octets alone. */
const SIZE_FORMAT = Object.freeze({
  read: (octets: Uint8Array, from = 0, to = octets.length) => {
    if (typeof octets === 'string') throw new TypeError('octets alone are read');
    return to - from;
  },
});

/** The format `word`, which answers whether a text is `yes` or `no`. */
const WORD_FORMAT = Object.freeze({
  isValid: (text: string | Uint8Array, from = 0, to = text.length) => {
    const part =
      typeof text === 'string'
        ? text.slice(from, to)
        : new TextDecoder().decode(text.subarray(from, to));
    return part === 'yes' || part === 'no';
  },
});

// ── the adapter of that library ─────────────────────────────────────────────────────────────

function refusalOf(thrown: unknown): PortRefusal | undefined {
  if (!(thrown instanceof ToyError)) return undefined;
  const { kind, name } = thrown.refused;
  return {
    kind,
    name,
    ...refusalFigures(thrown),
    ...(thrown.caller === undefined ? {} : { caller: thrown.caller }),
  };
}

function number(options: Options, name: string): number | undefined {
  const held = options[name];
  return typeof held === 'number' ? held : undefined;
}

function tenthsOptions(options: Options = {}, caller = false): TenthsOptions {
  const out: Record<string, unknown> = {
    maxLength: number(options, 'max_length'),
    minLength: number(options, 'min_length'),
    max: number(options, 'max'),
    stepTenths: number(options, 'step_tenths'),
    maxDigits: number(options, 'max_digits'),
    ...(caller ? { readRefusal: CALLER, writeRefusal: CALLER_WRITE } : {}),
  };
  return Object.fromEntries(Object.entries(out).filter(([, held]) => held !== undefined));
}

function n(fields: Json): number {
  const held = isFields(fields) ? fields.n : undefined;
  if (typeof held !== 'number') throw new TypeError('the value holds no n');
  return held;
}

const TENTHS: FormatAdapter = {
  listing: {
    options: ['max_length', 'min_length', 'max', 'step_tenths', 'max_digits'],
    reasons: { DIGIT: true, TRAILING: true, EMPTY: false, RANGE: true },
    constraints: ['max_length', 'min_length', 'max', 'step_tenths'],
    textConstraints: ['min_length'],
    twoUnitLengths: ['max_length'],
    writes: true,
    writesValue: true,
  },
  factory: tenthsFormat.name,
  make: (options, caller) =>
    recorded(tenthsFormat, { ...recorded(tenthsProfile), ...tenthsOptions(options, caller) }),
  standard: { name: 'TENTHS', format: tenthsFormat() },
  optionsRefusal: ToyOptionsError,
  violations: {
    name: tenthsOptionViolations.name,
    judges: ['max_length', 'min_length'],
    refuses: (options) => recorded(tenthsOptionViolations, tenthsOptions(options)).length > 0,
  },
  reads: [
    { name: 'read', kind: 'raising' },
    { name: 'tryRead', kind: 'quiet' },
    { name: 'isValid', kind: 'whether' },
    {
      name: 'why',
      kind: 'refusal',
      refusal: (answer) => ({ ...(answer as Refused) }),
    },
    {
      name: 'readAt',
      kind: 'raising',
      answer: (answer) => ({ n: (answer as { value: Tenths }).value.n }),
      end: (answer) => (answer as { end: number }).end,
    },
    { name: 'readWhole', kind: 'raising', ranged: false },
    { name: 'readFrom', kind: 'raising', takes: 'from' },
    { name: 'readTo', kind: 'raising', takes: 'to' },
    // A scan answers where it ended, an index into what it was given, as a case's end.
    {
      name: 'scan',
      kind: 'raising',
      answer: (answer, index) => ({ end: index((answer as { end: number }).end) }),
      expected: (_accepted, text) => ({ end: Array.from(text).length }),
    },
  ],
  writes: [
    { name: 'write', check: 'isWritable', args: (_fields, held) => [held] },
    { name: 'writeParts', check: 'isWritableParts', args: (fields) => [n(fields)] },
    { name: 'tryWrite', kind: 'quiet', args: (_fields, held) => [held] },
    {
      name: 'whyNotWritten',
      kind: 'refusal',
      args: (_fields, held) => [held],
      refusal: (answer) => ({ ...(answer as Refused) }),
    },
    {
      name: 'appendTo',
      into: 'sink',
      args: (_fields, held, place) => [
        place !== undefined && 'sink' in place ? place.sink : undefined,
        held,
      ],
    },
    {
      name: 'encodeInto',
      into: 'octets',
      args: (_fields, held, place) =>
        place !== undefined && 'destination' in place
          ? [held, place.destination, place.offset]
          : [held, new Uint8Array(64), 0],
    },
  ],
  writeText: { name: 'writeString', check: 'isWritableString', ranged: true },
  judgement: {
    name: 'judge',
    args: (held) => [held],
    broken: (answer) => answer as string | undefined,
  },
  refusal: refusalOf,
  value: (fields) => recorded(tenthsOf, n(fields)),
  // Making the format asks the profile, of every case; the value is the library's of a value.
  moreRequired: (c) => [tenthsProfile.name, ...(c.value === undefined ? [] : [tenthsOf.name])],
  valueFields: (held) => ({ n: (held as Tenths).n }),
  readAgain: (options) => ({ max_length: 64, ...options }),
  around: { before: '1\u{1F600}1', after: '0' },
  heldLength: (format) => Reflect.get(format, 'maxLength') as number | undefined,
  sink: {
    make: (prefix) => ({ text: prefix }),
    text: (sink) => (sink as { text: string }).text,
  },
  digitRun: (option, text) => (option === 'max_digits' ? text.length : undefined),
};

const TAG: FormatAdapter = {
  listing: {
    options: ['min_length', 'max_length'],
    reasons: { LETTER: true, EMPTY: false },
    constraints: ['min_length', 'max_length'],
    textConstraints: ['min_length', 'max_length'],
    writes: false,
    writesValue: false,
    writesByText: true,
  },
  factory: tagFormat.name,
  make: (options = {}, caller) =>
    recorded(tagFormat, {
      ...(typeof options.min_length === 'number' ? { minLength: options.min_length } : {}),
      ...(typeof options.max_length === 'number' ? { maxLength: options.max_length } : {}),
      ...(caller ? { refuse: CALLER, writeRefuse: CALLER_WRITE } : {}),
    }),
  optionsRefusal: ToyOptionsError,
  readsOctets: false,
  reads: [
    { name: 'read', kind: 'raising' },
    { name: 'isValid', kind: 'whether' },
  ],
  writes: [{ name: 'write', check: 'isWritable', args: (fields) => [fields] }],
  refusal: refusalOf,
  around: { before: '\u{1F600}x', after: 'y' },
  heldLength: (format) => Reflect.get(format, 'maxLength') as number | undefined,
  also: [
    {
      listing: {
        options: ['min_length', 'max_length'],
        reasons: { LETTER: true, EMPTY: false },
        constraints: ['min_length', 'max_length'],
        textConstraints: ['min_length', 'max_length'],
        writes: false,
        writesValue: false,
        writesByText: true,
      },
      factory: tagGrammar.name,
      callerRefusals: false,
      make: (options = {}, caller) => {
        if (caller) throw new TypeError('the grammar takes no caller refusal');
        return recorded(tagGrammar, {
          ...(typeof options.min_length === 'number' ? { minLength: options.min_length } : {}),
          ...(typeof options.max_length === 'number' ? { maxLength: options.max_length } : {}),
        });
      },
      optionsRefusal: ToyOptionsError,
      readsOctets: false,
      reads: [
        { name: 'parseTag', kind: 'raising' },
        { name: 'isTag', kind: 'whether' },
      ],
      refusal: refusalOf,
      around: { before: '\u{1F600}x', after: 'y' },
      heldLength: (format) => Reflect.get(format, 'maxLength') as number | undefined,
    },
  ],
};

const WORD: FormatAdapter = {
  listing: {
    options: [],
    reasons: {},
    constraints: [],
    writes: false,
    writesValue: false,
    answersWhether: true,
  },
  factory: 'WORD_FORMAT',
  callerRefusals: false,
  make: (_options, caller) => {
    if (caller) throw new TypeError('WORD_FORMAT takes no caller refusal');
    return WORD_FORMAT;
  },
  optionsRefusal: ToyOptionsError,
  reads: [{ name: 'isValid', kind: 'whether' }],
  refusal: refusalOf,
  around: { before: '\u{1F600}y', after: 's' },
};

const WIDE: FormatAdapter = {
  listing: {
    options: ['max_length', 'max', 'max_digits'],
    reasons: { DIGIT: true, EMPTY: false },
    constraints: ['max_length', 'max'],
    textConstraints: ['max_length'],
    writes: true,
    writesValue: true,
  },
  factory: wideFormat.name,
  make: (options = {}, caller) =>
    recorded(wideFormat, {
      ...(typeof options.max_length === 'number' ? { maxLength: options.max_length } : {}),
      ...(typeof options.max === 'number' ? { max: BigInt(options.max) } : {}),
      ...(typeof options.max_digits === 'number' ? { maxDigits: options.max_digits } : {}),
      ...(caller ? { refuse: CALLER, writeRefuse: CALLER_WRITE } : {}),
    }),
  optionsRefusal: ToyOptionsError,
  // The run of digits a text writes, before its `k`s; a value's text has none.
  digitRun: (option, text) =>
    option === 'max_digits' ? (/^[0-9]*/u.exec(text)?.[0] ?? '').length : undefined,
  reads: [{ name: 'read', kind: 'raising' }],
  writes: [{ name: 'write', args: (_fields, held) => [held] }],
  refusal: refusalOf,
  around: { before: '\u{1F600}7', after: 'x' },
  // Octets about a range that are no UTF-8, so a read that decodes all it is given fails.
  aroundOctets: { before: Uint8Array.of(0xff, 0x37), after: Uint8Array.of(0xc3) },
  // The host's other form of octets, asked beside the array and its view.
  octetForms: [{ name: 'a Buffer', make: (octets) => Buffer.from(octets) }],
  heldLength: (format) => Reflect.get(format, 'maxLength') as number | undefined,
};

const FLAG: FormatAdapter = {
  listing: {
    options: [],
    reasons: { WORD: false },
    constraints: [],
    writes: true,
    writesValue: true,
  },
  factory: 'flagFormat',
  factoryExported: false,
  callerRefusals: false,
  make: (_options, caller) => {
    if (caller) throw new TypeError('flagFormat takes no caller refusal');
    return flagFormat();
  },
  optionsRefusal: ToyOptionsError,
  reads: [{ name: 'read', kind: 'raising', exported: 'parseFlag' }],
  writes: [
    {
      name: 'writeFlag',
      check: 'isWritable',
      args: (_fields, held) => [held],
      exported: 'writeFlag',
    },
  ],
  // The check of a write calls the library's own check, through `recorded`.
  moreRequired: (c) => (c.refused === undefined ? [isFlagWritable.name] : []),
  refusal: refusalOf,
  around: { before: '\u{1F600}x', after: 'y' },
};

const SIZE: FormatAdapter = {
  listing: { options: [], reasons: {}, constraints: [], writes: false, writesValue: false },
  factory: 'SIZE_FORMAT',
  callerRefusals: false,
  make: (_options, caller) => {
    if (caller) throw new TypeError('SIZE_FORMAT takes no caller refusal');
    return SIZE_FORMAT;
  },
  optionsRefusal: ToyOptionsError,
  readsStrings: false,
  reads: [{ name: 'read', kind: 'raising' }],
  refusal: refusalOf,
  around: { before: '\u{1F600}', after: 'y' },
};

// ── a hub of no library's ───────────────────────────────────────────────────────────────────

const README = `# A suite of no library

The cases are written to version 3 of the case format.

<!-- common: begin -->
The contract is the hub's own, and is not copied here.
<!-- common: end -->

## The writer's reasons

| Reason | Of | What is wrong |
|---|---|---|
| \`NEGATIVE\` | \`tenths\` | a count below zero, which the form cannot write |

## The writer's options

No option of this library is a writer's.

## The bounds of a run of digits

| Option | Of | Reason |
|---|---|---|
| \`max_digits\` | \`tenths\`, \`wide\` | \`DIGIT\` |

## The bounds of a text's exact value

| Option | Of |
|---|---|
| \`step_tenths\` | \`tenths\` |

## The constraints no write breaks

| Constraint | Of | Why |
|---|---|---|
| \`min_length\` | \`tag\` | a tag is written by its text alone, and no case holds its value |

## The limits

| Refusal | Reads | What it holds | Bound |
|---|---|---|---|
| \`RANGE\` | \`tenths\` | a count in a signed 32-bit integer | 2^31 - 1 |

| \`max_length\` of | Default | Ceiling |
|---|---:|---:|
| \`tenths\`, \`tag\` | 8 | 64 |
| \`wide\` | 8 | 64 |

A read again of \`tenths\` sets \`max_length\` to 64.

## The capabilities

| Capability | Cases |
|---|---:|
| \`octets\` | 3 |
| \`lone_surrogates\` | 1 |
| \`NEGATIVE\` | 1 |
| \`write_options\` | 4 |
| \`write_reasons\` | 6 |
| \`count\` | 4 |
| \`tagged\` | 7 |

## The formats

| Format | Reads |
|---|---|
| \`tenths\` | a count of tenths |
| \`tag\` | a tag of letters |
| \`word\` | a word, \`yes\` or \`no\` |
| \`wide\` | a count of characters of any width |
| \`flag\` | a flag, written alone |
| \`size\` | a size, of no text |

## The reasons

| Reason | Of | What is wrong |
|---|---|---|
| \`DIGIT\` | \`tenths\`, \`wide\` | no digit where one belongs |
| \`TRAILING\` | \`tenths\` | a character after the count |
| \`EMPTY\` | \`tenths\`, \`tag\`, \`wide\` | no character |
| \`RANGE\` | \`tenths\` | a count past a signed 32-bit integer |
| \`LETTER\` | \`tag\` | a character that is no letter |
| \`WORD\` | \`flag\` | a text that is no flag |

## The options

| Option | Of | Admits |
|---|---|---|
| \`max_length\`, \`min_length\` | \`tenths\`, \`tag\` | a text of that length |
| \`max_length\` | \`wide\` | a text of that length |
| \`max\` | \`tenths\`, \`wide\` | a count at most this |
| \`step_tenths\` | \`tenths\` | a count a multiple of this many tenths |
| \`max_digits\` | \`tenths\`, \`wide\` | a count of at most this many digits |
`;

type Raw = Readonly<Record<string, Json>>;

const TENTHS_READS: readonly Raw[] = [
  { input: '7', accepted: { n: 7 }, written: '7' },
  { input: '7.5', accepted: { n: 7 }, written: '7' },
  { input: '5k', accepted: { n: 5000 }, written: '5000' },
  { input: '', refused: { reason: 'EMPTY' } },
  { input: 'x', refused: { reason: 'DIGIT', index: 0 } },
  { input: '7.', refused: { reason: 'DIGIT', index: 2 } },
  { input: '7a', refused: { reason: 'TRAILING', index: 1 } },
  { input: '7.5\u{1F600}', refused: { reason: 'TRAILING', index: 3 } },
  { input: '123456789', refused: { constraint: 'max_length', count: 9 } },
  { input: '5k', options: { max_length: 3 }, refused: { constraint: 'max_length' } },
  { input: '999999k', refused: { constraint: 'max_length' } },
  { input: '1.0', options: { min_length: 3 }, accepted: { n: 1 }, written: '1' },
  { input: '5k', options: { max_digits: 2 }, accepted: { n: 5000 }, written: '5000' },
  { input: '123', options: { max_digits: 2 }, refused: { reason: 'DIGIT', index: 2 } },
  { input: '9', options: { max: 5 }, refused: { constraint: 'max' } },
  { input: '09', options: { max: 5, min_length: 2 }, refused: { constraint: 'max' } },
  { input: '7.5', options: { step_tenths: 25 }, accepted: { n: 7 }, written: '7' },
  { input: '7', options: { step_tenths: 25 }, refused: { constraint: 'step_tenths' } },
  { input: '5', options: { step_tenths: 25 }, accepted: { n: 5 }, written: '5' },
  { input: '7', options: { step_tenths: 30 }, refused: { constraint: 'step_tenths' } },
  { input: '3000000000', options: { max_length: 16 }, refused: { reason: 'RANGE', index: 0 } },
  { input: '3000000000', options: { max_length: 16 }, refused: { reason: 'RANGE', index: 0 } },
  {
    input: '123456789',
    options: { max_length: 16 },
    accepted: { n: 123456789 },
    written: '123456789',
  },
  { octets: '37ff', refused: { reason: 'TRAILING', index: 1 } },
  { octets: 'ff', refused: { reason: 'DIGIT', index: 0 } },
  { options: { max_length: 0 }, refused: { options: true } },
  { options: { min_length: 9 }, refused: { options: true } },
  // refused by the factory alone, of an option the judgement of options does not judge.
  { options: { step_tenths: 0 }, refused: { options: true } },
];

const TENTHS_WRITES: readonly Raw[] = [
  { value: { n: 42 }, written: '42' },
  { value: { n: -1 }, refused: { reason: 'NEGATIVE' } },
  { value: { n: 123456789 }, refused: { constraint: 'max_length', count: 9 } },
  { options: { max: 5 }, value: { n: 9 }, refused: { constraint: 'max' } },
  { options: { max_length: 16 }, value: { n: 3000000000 }, refused: { reason: 'RANGE' } },
  { options: { max_digits: 2 }, value: { n: 123 }, refused: { reason: 'DIGIT' } },
  { options: { step_tenths: 25 }, value: { n: 7 }, refused: { constraint: 'step_tenths' } },
];

const TAGS: readonly Raw[] = [
  { input: 'abc', accepted: 'abc' },
  { input: 'xyz', accepted: 'xyz' },
  { input: 'aB', refused: { reason: 'LETTER', index: 1 } },
  { input: '', refused: { reason: 'EMPTY' } },
  { input: 'abcdefghi', refused: { constraint: 'max_length', count: 9 } },
  { input: 'a', options: { min_length: 2 }, refused: { constraint: 'min_length', count: 1 } },
  { input: [97, 0xd800], refused: { reason: 'LETTER', index: 1 } },
];

const DIGITS_66 = `1${'0'.repeat(66)}`;
const K_22 = `1${'k'.repeat(22)}`;
const WIDES: readonly Raw[] = [
  { input: '12', accepted: { digits: '12' }, written: '12' },
  // written between the default and the ceiling, and set: the formats but the bound write it.
  {
    input: '9999999k',
    options: { max_length: 9 },
    accepted: { digits: '9999999000' },
    written: '9999999000',
  },
  // written between them, and not set: the format at the ceiling writes it, as the default is
  // itself a bound.
  { input: '9999999k', accepted: { digits: '9999999000' }, written: '9999999000' },
  // written past two bounds the case sets: the format with both lifted writes it.
  {
    input: '99k',
    options: { max_length: 4, max_digits: 3 },
    accepted: { digits: '99000' },
    written: '99000',
  },
  // refused by a constraint, and written again longer than the default: the bare format at the
  // ceiling writes it, so the refusal due is the case's.
  { input: '9999999k', options: { max_length: 16, max: 5 }, refused: { constraint: 'max' } },
  // written past the ceiling: the refused write alone, and no text read back.
  { input: K_22, options: { max_length: 30 }, accepted: { digits: DIGITS_66 }, written: DIGITS_66 },
  // read again to a value written past the ceiling: refused for max_length, its count free.
  { input: K_22, options: { max_length: 30, max: 5 }, refused: { constraint: 'max' } },
  { input: '1x', refused: { reason: 'DIGIT', index: 1 } },
  { input: '', refused: { reason: 'EMPTY' } },
];

const FLAGS: readonly Raw[] = [
  { input: 'on', accepted: true, written: 'on' },
  { input: 'off', accepted: false, written: 'off' },
  { input: 'no', refused: { reason: 'WORD' } },
];

const SIZES: readonly Raw[] = [
  { input: 'a\u{1F600}', accepted: 5 },
  { octets: 'ff00', accepted: 2 },
  { input: 'abc', accepted: 3 },
];

const WORDS: readonly Raw[] = [
  { input: 'yes', accepted: true },
  { input: 'maybe', accepted: false },
];

/** The cases of a family, each given its id and format, in the order the contract lays out. */
function family(name: string, format: string, cases: readonly Raw[]): readonly Json[] {
  return cases.map((c, at) => ({ id: `${name}.${String(at + 1)}`, format, ...c }));
}

const FAMILIES: Readonly<Record<string, readonly Json[]>> = {
  'tenths-reads': family('tenths-reads', 'tenths', TENTHS_READS),
  'tenths-writes': family('tenths-writes', 'tenths', TENTHS_WRITES),
  tags: family('tags', 'tag', TAGS),
  words: family('words', 'word', WORDS),
  wides: family('wides', 'wide', WIDES),
  flags: family('flags', 'flag', FLAGS),
  sizes: family('sizes', 'size', SIZES),
};

/** The commit the toy hub's checkout states, as a fetch script writes it. */
const TOY_PIN = '0123456789abcdef0123456789abcdef01234567';

/** The toy hubs written, each removed when the file's tests end. */
const ROOTS: string[] = [];
afterAll(() => {
  for (const root of ROOTS) rmSync(root, { recursive: true, force: true });
});

/**
 * A directory of a hub's cases: `readme` and `families`, each a file of the suite, and the commit
 * its checkout states.
 */
function hubOf(
  readme: string = README,
  families: Readonly<Record<string, readonly Json[]>> = FAMILIES,
): string {
  const root = mkdtempSync(join(tmpdir(), 'ltr8-toy-'));
  ROOTS.push(root);
  writeFileSync(join(root, 'PIN'), `${TOY_PIN}\n`);
  const directory = join(root, 'conformance', 'cases');
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, 'README.md'), readme);
  for (const [name, cases] of Object.entries(families)) {
    writeFileSync(join(directory, `${name}.json`), fileText(name, `The cases of ${name}.`, cases));
  }
  return root;
}

const ROOT = hubOf();
const CASES = join(ROOT, 'conformance', 'cases');
process.env.LTR8_HUB_TOY = ROOT;

/** How many times the reader asks each entry point of this suite. */
const ASKED: Readonly<Record<string, number>> = {
  tenthsOf: 7,
  tenthsProfile: 156,
  appendTo: 44,
  'appendTo again': 13,
  encodeInto: 44,
  'encodeInto again': 13,
  'isValid(UTF-8)': 58,
  'isValid(a range of UTF-8)': 58,
  'isValid(a range of a string)': 72,
  'isValid(a range of octets)': 6,
  'isValid(a view of UTF-8)': 58,
  'isValid(a view of octets)': 6,
  'isValid(octets)': 6,
  'isValid(string)': 72,
  isWritable: 60,
  'isWritable again': 13,
  isWritableParts: 44,
  'isWritableParts again': 13,
  isWritableString: 56,
  judge: 14,
  'read again': 8,
  'read back': 16,
  'read(UTF-8)': 79,
  'read(a range of UTF-8)': 79,
  'read(a range of a string)': 91,
  'read(a range of octets)': 7,
  'read(a view of UTF-8)': 79,
  'read(a view of octets)': 7,
  'read(octets)': 7,
  'read(string)': 91,
  'readAt(UTF-8)': 56,
  'readAt(a range of UTF-8)': 56,
  'readAt(a range of a string)': 56,
  'readAt(a range of octets)': 6,
  'readAt(a view of UTF-8)': 56,
  'readAt(a view of octets)': 6,
  'readAt(octets)': 6,
  'readAt(string)': 56,
  'readWhole(UTF-8)': 56,
  'readWhole(a view of UTF-8)': 56,
  'readWhole(a view of octets)': 6,
  'readWhole(octets)': 6,
  'readWhole(string)': 56,
  tenthsFormat: 6,
  tenthsOptionViolations: 28,
  'tryRead(UTF-8)': 56,
  'tryRead(a range of UTF-8)': 56,
  'tryRead(a range of a string)': 56,
  'tryRead(a range of octets)': 6,
  'tryRead(a view of UTF-8)': 56,
  'tryRead(a view of octets)': 6,
  'tryRead(octets)': 6,
  'tryRead(string)': 56,
  'why(UTF-8)': 56,
  'why(a range of UTF-8)': 56,
  'why(a range of a string)': 56,
  'why(a range of octets)': 6,
  'why(a view of UTF-8)': 56,
  'why(a view of octets)': 6,
  'why(octets)': 6,
  'why(string)': 56,
  write: 74,
  'write again': 17,
  writeParts: 44,
  'writeParts again': 13,
  writeString: 56,
  parseFlag: 15,
  writeFlag: 2,
  isFlagWritable: 2,
  'isWritableString(a range of a string)': 56,
  'read(a Buffer)': 18,
  'readFrom(UTF-8)': 56,
  'readFrom(a range of UTF-8)': 56,
  'readFrom(a range of a string)': 56,
  'readFrom(a range of octets)': 6,
  'readFrom(a view of UTF-8)': 56,
  'readFrom(a view of octets)': 6,
  'readFrom(octets)': 6,
  'readFrom(string)': 56,
  'readTo(UTF-8)': 56,
  'readTo(a range of UTF-8)': 56,
  'readTo(a range of a string)': 56,
  'readTo(a range of octets)': 6,
  'readTo(a view of UTF-8)': 56,
  'readTo(a view of octets)': 6,
  'readTo(octets)': 6,
  'readTo(string)': 56,
  'writeString(a range of a string)': 56,
  tryWrite: 44,
  'tryWrite again': 13,
  whyNotWritten: 44,
  'whyNotWritten again': 13,
  'isTag(a range of a string)': 7,
  'isTag(string)': 7,
  'parseTag(a range of a string)': 7,
  'parseTag(string)': 7,
  'scan(UTF-8)': 56,
  'scan(a range of UTF-8)': 56,
  'scan(a range of a string)': 56,
  'scan(a range of octets)': 6,
  'scan(a view of UTF-8)': 56,
  'scan(a view of octets)': 6,
  'scan(octets)': 6,
  'scan(string)': 56,
  'written past the ceiling': 1,
};

const COUNTS: Counts = { run: 59, skipped: {}, asked: ASKED };

/** The made-up library's package: what an index of its would export. */
const PACKAGE = {
  tenthsFormat,
  TENTHS: TENTHS.standard?.format,
  tenthsOptionViolations,
  tenthsOf,
  tenthsProfile,
  tagFormat,
  tagGrammar,
  WORD_FORMAT,
  wideFormat,
  parseFlag,
  writeFlag,
  isFlagWritable,
  SIZE_FORMAT,
  ToyError,
  ToyOptionsError,
};

const ADAPTER: Adapter = {
  hub: 'ltr8-toy',
  exports: {
    index: PACKAGE,
    setAside: {
      ToyError: "the class of the library's refusals, which the adapter's refusal reads",
      ToyOptionsError: 'the class of options refused, which optionsRefusal names',
    },
  },
  formats: { tenths: TENTHS, tag: TAG, word: WORD, wide: WIDE, flag: FLAG, size: SIZE },
  own: { tagged: (c: HubCase) => c.format === 'tag' },
  counts: COUNTS,
  limitBounds: (_format, limit) => (limit === 'RANGE' ? [LIMIT] : []),
  pin: TOY_PIN,
  // The toy's suite refuses no text for these, which a port's own tests would hold.
  uncased: {
    tenths: { min_length: 'no case of tenths is shorter than its least length' },
    wide: { max_length: 'no case of wide is longer than its greatest length' },
  },
  refusalFields: {
    index: 'figure',
    count: 'figure',
    bound: 'figure',
    caller: 'name',
    // The getter of what it refuses for, read through the prototype.
    refused: {
      record: {
        kind: { names: ['syntax', 'constraint', 'limit', 'unwritable'] },
        name: 'name',
        index: 'figure',
        count: 'figure',
        bound: 'figure',
      },
    },
  },
};

describeHubSuite(ADAPTER);
describeHubSuite({ ...ADAPTER, counts: { ...COUNTS, run: COUNTS.run + 1 } }, true);
describeReaderProofs(ADAPTER, []);

// ── a port that declares it reads no octets ─────────────────────────────────────────────────

/** The toy's `tenths`, whose reads take a string alone, as a port that declares `octets` does. */
const STRINGS_ALONE: FormatAdapter = {
  ...TENTHS,
  readsOctets: false,
  make: (options, caller) =>
    TENTHS.reads.reduce(
      (made, entry) =>
        withMember(made, entry.name, (original) => (...args) => {
          if (typeof args[0] !== 'string') throw new TypeError('text must be a string');
          return original(...args);
        }),
      TENTHS.make(options, caller),
    ),
};
const DECLARING: Adapter = {
  ...ADAPTER,
  formats: { ...ADAPTER.formats, tenths: STRINGS_ALONE },
  declared: { octets: 'reads a string alone' },
};

describeReaderProofs(DECLARING, ['octets']);

describe('the proofs by plants, of a port that declares a capability', () => {
  const hub = (): Hub => opened(DECLARING);

  it('judge none of the cases the declaration marks, and hold with nothing planted', () => {
    expect(ALL.filter((c) => c.format === 'tenths' && c.octets !== undefined)).not.toEqual([]);
    expect(baselineFaults(hub(), DECLARING, 'tenths')).toEqual([]);
    expect(entryPointProof(hub(), DECLARING, 'tenths')).toEqual([]);
    expect(rangedReadProof(hub(), DECLARING, 'tenths')).toEqual([]);
  });

  it('fail an adapter whose texts about a range are empty, so no read reads a range', () => {
    const empty: Adapter = {
      ...DECLARING,
      formats: {
        ...DECLARING.formats,
        tenths: { ...STRINGS_ALONE, around: { before: '', after: '' } },
      },
    };
    expect(rangedReadProof(opened(empty), empty, 'tenths')).toContain(
      'read to its start, of a string',
    );
  });

  it('fail an adapter of an entry point no case asks, whose wrong answer is then unseen', () => {
    const unasked: Adapter = {
      ...DECLARING,
      formats: {
        ...DECLARING.formats,
        tenths: {
          ...STRINGS_ALONE,
          writes: (STRINGS_ALONE.writes ?? []).map((w) =>
            w.name === 'tryWrite' ? { ...w, args: () => undefined } : w,
          ),
        },
      },
    };
    expect(entryPointProof(opened(unasked), unasked, 'tenths')).toEqual(['tryWrite']);
  });

  it("plant the reader's caller refusal under a case the run judges", () => {
    const first = callerProofCase(opened(), ADAPTER, 'tenths');
    expect(first).toBeDefined();
    const marking: Adapter = {
      ...DECLARING,
      own: { ...ADAPTER.own, first: (c: HubCase) => c.id === first?.id },
      declared: { first: 'the first case refused' },
    };
    const chosen = callerProofCase(opened(marking), marking, 'tenths');
    expect(chosen).toBeDefined();
    expect(chosen?.id).not.toBe(first?.id);
    const listing: Adapter = {
      ...DECLARING,
      differences: { [first?.id ?? '']: { why: 'the first', gives: [] } },
    };
    expect(callerProofCase(opened(listing), listing, 'tenths')?.id).toBe(chosen?.id);
  });

  it('judge no case listed as a difference', () => {
    const octets = ALL.filter((c) => c.format === 'tenths' && c.octets !== undefined);
    const listing: Adapter = {
      ...DECLARING,
      declared: {},
      differences: Object.fromEntries(
        octets.map((c) => [c.id, { why: 'reads a string alone', gives: [] }]),
      ),
    };
    expect(baselineFaults(opened(listing), listing, 'tenths')).toEqual([]);
    expect(rangedReadProof(opened(listing), listing, 'tenths')).toEqual([]);
    const planted: Hub = { ...opened(listing), plant: { unskipped: true } };
    expect(baselineFaults(planted, listing, 'tenths')).toHaveLength(1);
  });

  it('fail where the engine judges the cases the declaration marks', () => {
    const planted: Hub = { ...hub(), plant: { unskipped: true } };
    const baseline = baselineFaults(planted, DECLARING, 'tenths');
    expect(baseline).toHaveLength(1);
    expect(baseline[0]).toMatch(/^with nothing planted, tenths fails 2 cases: /u);
    expect(entryPointProof(planted, DECLARING, 'tenths')).toEqual(baseline);
    expect(rangedReadProof(planted, DECLARING, 'tenths')).toEqual(baseline);
  });
});

// ── the reader, given wrong answers of that library ─────────────────────────────────────────

function opened(adapter: Adapter = ADAPTER, directory: string = CASES): Hub {
  const hub = openHub(adapter, directory);
  if ('faults' in hub) throw new Error(hub.faults.map((f) => f.fault).join('; '));
  return hub;
}

const HUB = opened();
const ALL = HUB.suite.files.flatMap((file) => file.cases);

function byId(id: string, hub?: Hub): HubCase {
  const all = hub === undefined ? ALL : hub.suite.files.flatMap((file) => file.cases);
  const c = all.find((o) => o.id === id);
  if (c === undefined) throw new Error(`no case ${id}`);
  return c;
}

/** The differences the reader finds in `id` where `member` of `format` answers as `planted`. */
function plantedIn(
  id: string,
  member: string,
  planted: (
    original: (...args: unknown[]) => unknown,
    caller: 'read' | 'write' | undefined,
  ) => (...args: unknown[]) => unknown,
): readonly string[] {
  const c = byId(id);
  // A caller's refusal of the member is of a read or of a write, as the member is.
  const side = ADAPTER.formats[c.format]?.reads.some((e) => e.name === member) ? 'read' : 'write';
  const adapter = plantedAdapter(ADAPTER, c.format, (made, caller) =>
    withMember(made, member, (original) => planted(original, caller ? side : undefined)),
  );
  return judgeCase({ ...HUB, adapter }, c);
}

/** A member that refuses as `refused` says where the original does, or throws it always. */
function throwing(refused: Refused, always = false) {
  return (original: (...args: unknown[]) => unknown, caller: 'read' | 'write' | undefined) =>
    (...args: unknown[]) => {
      if (always) throw new ToyError(refused, caller);
      const outcome = (() => {
        try {
          return { value: original(...args) };
        } catch (thrown) {
          return { thrown };
        }
      })();
      if ('thrown' in outcome) throw new ToyError(refused, caller);
      return outcome.value;
    };
}

function answering(answer: (original: unknown) => unknown) {
  return (original: (...args: unknown[]) => unknown) =>
    (...args: unknown[]) =>
      answer(original(...args));
}

describe('the reader of a made-up library', () => {
  it('passes every case of its suite, judged as the library answers', () => {
    for (const c of ALL) expect(judgeCase(HUB, c), c.id).toEqual([]);
  });

  it('fails a planted verdict, reason, index and constraint of a read', () => {
    expect(
      plantedIn(
        'tenths-reads.1',
        'read',
        throwing({ kind: 'syntax', name: 'DIGIT', index: 0 }, true),
      ),
    ).not.toEqual([]);
    expect(
      plantedIn('tenths-reads.7', 'read', throwing({ kind: 'syntax', name: 'DIGIT', index: 1 })),
    ).not.toEqual([]);
    expect(
      plantedIn('tenths-reads.7', 'read', throwing({ kind: 'syntax', name: 'TRAILING', index: 2 })),
    ).not.toEqual([]);
    expect(
      plantedIn('tenths-reads.15', 'read', throwing({ kind: 'constraint', name: 'MIN_LENGTH' })),
    ).not.toEqual([]);
    expect(
      plantedIn(
        'tenths-reads.7',
        'isValid',
        answering(() => true),
      ),
    ).not.toEqual([]);
    expect(
      plantedIn(
        'tenths-reads.1',
        'tryRead',
        answering(() => undefined),
      ),
    ).not.toEqual([]);
  });

  it('fails a planted kind of a refusal, a read refused as syntax for a limit', () => {
    const planted = throwing({ kind: 'syntax', name: 'RANGE', index: 0 });
    expect(plantedIn('tenths-reads.21', 'read', planted)).not.toEqual([]);
    expect(plantedIn('tenths-writes.5', 'write', planted)).not.toEqual([]);
    const unwritable = throwing({ kind: 'syntax', name: 'NEGATIVE' });
    expect(plantedIn('tenths-writes.2', 'write', unwritable)).not.toEqual([]);
  });

  it('fails a planted count and a planted bound, of a length, a limit and a value', () => {
    const count = throwing({ kind: 'constraint', name: 'MAX_LENGTH', count: 10, bound: 8 });
    expect(plantedIn('tenths-reads.9', 'read', count)).not.toEqual([]);
    expect(plantedIn('tenths-writes.3', 'write', count)).not.toEqual([]);
    const bound = throwing({ kind: 'constraint', name: 'MAX_LENGTH', count: 9, bound: 7 });
    expect(plantedIn('tenths-reads.9', 'read', bound)).not.toEqual([]);
    const limit = throwing({ kind: 'limit', name: 'RANGE', index: 0, bound: LIMIT - 1 });
    expect(plantedIn('tenths-reads.21', 'read', limit)).not.toEqual([]);
    const value = throwing({ kind: 'constraint', name: 'MAX', bound: 6 });
    expect(plantedIn('tenths-reads.15', 'read', value)).not.toEqual([]);
    // A length of two units the text is within carries no count, and one that does fails.
    const counted = throwing({ kind: 'constraint', name: 'MAX_LENGTH', count: 2, bound: 3 });
    expect(plantedIn('tenths-reads.10', 'read', counted)).not.toEqual([]);
  });

  it('fails a planted value read, text written and check of a write', () => {
    expect(
      plantedIn(
        'tenths-reads.1',
        'read',
        answering(() => ({ n: 8 })),
      ),
    ).not.toEqual([]);
    expect(
      plantedIn(
        'tenths-reads.1',
        'write',
        answering((text) => `${String(text)}x`),
      ),
    ).not.toEqual([]);
    expect(
      plantedIn(
        'tenths-writes.1',
        'writeParts',
        answering(() => '43'),
      ),
    ).not.toEqual([]);
    expect(
      plantedIn(
        'tenths-writes.1',
        'isWritable',
        answering(() => false),
      ),
    ).not.toEqual([]);
    expect(
      plantedIn(
        'tenths-writes.2',
        'isWritableParts',
        answering(() => true),
      ),
    ).not.toEqual([]);
    expect(
      plantedIn(
        'tenths-reads.1',
        'writeString',
        answering(() => '8'),
      ),
    ).not.toEqual([]);
  });

  it('fails a refused write that appends to its sink, and one that clears it first', () => {
    const appends =
      (original: (...args: unknown[]) => unknown) =>
      (...args: unknown[]) => {
        const [sink] = args as [{ text: string }];
        sink.text += '9';
        return original(...args);
      };
    expect(plantedIn('tenths-writes.2', 'appendTo', appends)).not.toEqual([]);
    const clears =
      (original: (...args: unknown[]) => unknown) =>
      (...args: unknown[]) => {
        const [sink] = args as [{ text: string }];
        sink.text = '';
        return original(...args);
      };
    expect(plantedIn('tenths-writes.1', 'appendTo', clears)).not.toEqual([]);
  });

  it('fails the end of a write into octets planted wrong, and octets written outside it', () => {
    expect(
      plantedIn(
        'tenths-writes.1',
        'encodeInto',
        answering((end) => Number(end) + 1),
      ),
    ).not.toEqual([]);
    const spills =
      (original: (...args: unknown[]) => unknown) =>
      (...args: unknown[]) => {
        const [, destination] = args as [unknown, Uint8Array];
        destination[0] = 0;
        return original(...args);
      };
    expect(plantedIn('tenths-writes.1', 'encodeInto', spills)).not.toEqual([]);
    expect(plantedIn('tenths-writes.2', 'encodeInto', spills)).not.toEqual([]);
  });

  it('fails a refusal answered as data that is wrong, or not frozen', () => {
    expect(
      plantedIn(
        'tenths-reads.7',
        'why',
        answering((r) => Object.freeze({ ...(r as object), index: 2 })),
      ),
    ).not.toEqual([]);
    expect(
      plantedIn(
        'tenths-reads.7',
        'why',
        answering((r) => ({ ...(r as object) })),
      ),
    ).not.toEqual([]);
    expect(
      plantedIn(
        'tenths-reads.1',
        'why',
        answering(() => Object.freeze({ kind: 'syntax', name: 'DIGIT', index: 0 })),
      ),
    ).not.toEqual([]);
  });

  it('fails a read whose end is planted wrong, and the judgement of a value', () => {
    expect(
      plantedIn(
        'tenths-reads.1',
        'readAt',
        answering((a) => ({ ...(a as object), end: 0 })),
      ),
    ).not.toEqual([]);
    expect(
      plantedIn(
        'tenths-reads.1',
        'judge',
        answering(() => 'MAX'),
      ),
    ).not.toEqual([]);
    expect(
      plantedIn(
        'tenths-reads.15',
        'judge',
        answering(() => undefined),
      ),
    ).not.toEqual([]);
  });

  it('fails a write again of a value read again, under a length of two units', () => {
    // The value of `5k` under a max_length of 3, read again, is written `5000`: 4 breaks 3.
    const short = throwing({ kind: 'constraint', name: 'MAX_LENGTH', count: 3, bound: 3 });
    expect(plantedIn('tenths-reads.10', 'write', short)).not.toEqual([]);
    expect(plantedIn('tenths-reads.10', 'write', () => () => '5000')).not.toEqual([]);
    // Under a max of 5, a length the case sets that the text written breaks is the refusal.
    expect(
      plantedIn('tenths-reads.16', 'write', throwing({ kind: 'constraint', name: 'MAX' }, true)),
    ).not.toEqual([]);
  });

  it('takes a run of digits out of bounds by its default, and as a limit where the README says', () => {
    const c = ALL.find((o) => o.input === '5k' && o.options === undefined);
    expect(c).toBeDefined();
    if (c === undefined) return;
    expect(spellingOutOfBounds(HUB, c)).toBeUndefined();
    const defaulted: Hub = {
      ...HUB,
      adapter: {
        ...ADAPTER,
        formats: {
          ...ADAPTER.formats,
          tenths: { ...TENTHS, optionDefault: (o) => (o === 'max_digits' ? 3 : undefined) },
        },
      },
    };
    expect(spellingOutOfBounds(defaulted, c)).toEqual({
      bound: 'max_digits',
      set: false,
      expected: { kind: 'syntax', name: 'DIGIT', count: 'absent' },
      broken: [{ bound: 'max_digits', set: false }],
    });
    // A run of digits bounded by its default is lifted by no option: the refused write alone.
    const defaultedSpelling = spellingOutOfBounds(defaulted, c);
    expect(
      defaultedSpelling === undefined ? 'none' : liftedOptions(defaulted, c, defaultedSpelling),
    ).toBeUndefined();
    expect(requiredOf(defaulted, c)).not.toContain('read back');
    const limited: Hub = {
      ...defaulted,
      readme: {
        ...HUB.readme,
        limits: [...HUB.readme.limits, { refusal: 'DIGIT', reads: ['tenths'] }],
      },
    };
    expect(spellingOutOfBounds(limited, c)?.expected).toEqual({
      kind: 'limit',
      name: 'DIGIT',
      count: 'absent',
    });
  });

  it('fails a quiet write that writes where the case refuses, and a refusal write of another reason', () => {
    const negative = ALL.find((o) => o.value !== undefined && o.refused?.reason === 'NEGATIVE');
    expect(negative).toBeDefined();
    if (negative === undefined) return;
    expect(judgeCase(HUB, negative)).toEqual([]);
    expect(
      plantedIn(
        negative.id,
        'tryWrite',
        answering(() => '5'),
      ),
    ).not.toEqual([]);
    expect(
      plantedIn(
        negative.id,
        'whyNotWritten',
        answering(() => Object.freeze({ kind: 'unwritable', name: 'OTHER' })),
      ),
    ).not.toEqual([]);
    const written = ALL.find((o) => o.format === 'tenths' && o.value !== undefined && o.written);
    expect(written).toBeDefined();
    if (written === undefined) return;
    expect(
      plantedIn(
        written.id,
        'tryWrite',
        answering(() => '999'),
      ),
    ).not.toEqual([]);
    expect(
      plantedIn(
        written.id,
        'whyNotWritten',
        answering(() => Object.freeze({ kind: 'unwritable', name: 'NEGATIVE' })),
      ),
    ).not.toEqual([]);
    // Where every write of a format is quiet, none can give the writer's reason.
    const quiet: Hub = {
      ...HUB,
      adapter: {
        ...ADAPTER,
        formats: {
          ...ADAPTER.formats,
          tenths: { ...TENTHS, writes: (TENTHS.writes ?? []).filter((w) => w.kind === 'quiet') },
        },
      },
    };
    expect(judgeCase(quiet, negative)).toContain(
      "the adapter's writes of tenthsFormat are all quiet, so none gives the writer's reason NEGATIVE",
    );
  });

  it("faults a format said to take no caller's refusal that the adapter makes one of", () => {
    const c = ALL.find((o) => o.format === 'tenths' && o.accepted !== undefined);
    expect(c).toBeDefined();
    if (c === undefined) return;
    const declared: Hub = {
      ...HUB,
      adapter: {
        ...ADAPTER,
        formats: { ...ADAPTER.formats, tenths: { ...TENTHS, callerRefusals: false } },
      },
    };
    expect(judgeCase(declared, c)).toContain(
      "tenthsFormat is said to take no caller's refusal, and the adapter made a format of the " +
        "reader's refusals",
    );
    // Such a format is made once of options refused, and never of the reader's refusals.
    const none: Hub = {
      ...HUB,
      adapter: {
        ...ADAPTER,
        formats: {
          ...ADAPTER.formats,
          tenths: {
            ...TENTHS,
            callerRefusals: false,
            make: (options, caller) => {
              if (caller) throw new TypeError('no caller refusal');
              return TENTHS.make(options, false);
            },
          },
        },
      },
    };
    const refused = ALL.find((o) => o.format === 'tenths' && o.refused?.options === true);
    expect(refused).toBeDefined();
    if (refused !== undefined) expect(judgeCase(none, refused)).toEqual([]);
    expect(judgeCase(none, c)).toEqual([]);
  });

  it("fails a refusal of the library's format that is the reader's caller refusal", () => {
    const c = ALL.find((o) => o.format === 'tenths' && o.refused?.constraint === 'max');
    expect(c).toBeDefined();
    if (c === undefined) return;
    const refused: Refused = { kind: 'constraint', name: 'MAX' };
    const asCaller =
      (original: (...args: unknown[]) => unknown) =>
      (...args: unknown[]) => {
        try {
          return original(...args);
        } catch {
          throw new ToyError(refused, 'read');
        }
      };
    expect(judgeCase(HUB, c)).toEqual([]);
    expect(plantedIn(c.id, 'read', asCaller)).not.toEqual([]);
  });

  it('fails a spelling out of bounds written, of a length, a run of digits and an exact value', () => {
    const writes = () => (sink: unknown) => {
      (sink as { text: string }).text += '7';
    };
    for (const id of ['tenths-reads.12', 'tenths-reads.13', 'tenths-reads.17']) {
      const refusing = plantedIn(
        id,
        'isWritable',
        answering(() => true),
      );
      expect(refusing, id).not.toEqual([]);
    }
    expect(
      plantedIn(
        'tenths-reads.12',
        'writeParts',
        throwing({ kind: 'constraint', name: 'MIN_LENGTH', count: 2, bound: 3 }),
      ),
    ).not.toEqual([]);
    expect(
      plantedIn(
        'tenths-reads.13',
        'writeParts',
        throwing({ kind: 'constraint', name: 'MAX_DIGITS' }),
      ),
    ).not.toEqual([]);
    expect(plantedIn('tenths-reads.17', 'appendTo', writes)).not.toEqual([]);
  });

  it('fails a write of a format written by its text alone, and one that answers whether', () => {
    expect(
      plantedIn(
        'tags.1',
        'write',
        answering(() => 'abd'),
      ),
    ).not.toEqual([]);
    expect(
      plantedIn(
        'words.1',
        'isValid',
        answering(() => false),
      ),
    ).not.toEqual([]);
    expect(
      plantedIn(
        'words.2',
        'isValid',
        answering(() => true),
      ),
    ).not.toEqual([]);
  });

  it('fails options planted to make a format, and to make none', () => {
    const c = byId('tenths-reads.26');
    const makes: Adapter = {
      ...ADAPTER,
      formats: { ...ADAPTER.formats, tenths: { ...TENTHS, make: () => tenthsFormat() } },
    };
    expect(judgeCase({ ...HUB, adapter: makes }, c)).not.toEqual([]);
    const refuses: Adapter = {
      ...ADAPTER,
      formats: {
        ...ADAPTER.formats,
        tenths: {
          ...TENTHS,
          make: () => {
            throw new ToyOptionsError('planted');
          },
        },
      },
    };
    expect(judgeCase({ ...HUB, adapter: refuses }, byId('tenths-reads.1'))).not.toEqual([]);
  });
});

describe("the reader's own faults", () => {
  it('fault each entry point the shape of a case asks that the reader drops', () => {
    const unseen: string[] = [];
    const names = new Set(
      ALL.flatMap((c) => requiredOf(HUB, c)).map((n) => n.replace(/\(.*\)$/u, '')),
    );
    names.add('read back');
    // The functions the adapter calls through `recorded` are no entry point the reader drops.
    names.delete(tenthsProfile.name);
    names.delete(tenthsOf.name);
    names.delete(isFlagWritable.name);
    // The exports an entry calls are asked with the entry, and dropped with it.
    names.delete(parseFlag.name);
    names.delete(writeFlag.name);
    for (const name of names) {
      const planted: Hub = { ...HUB, plant: { drop: name } };
      const faulted = ALL.some((c) =>
        judgeCase(planted, c).some((d) => d.startsWith('fault of the judge: it asked no')),
      );
      if (!faulted) unseen.push(name);
    }
    expect(unseen).toEqual([]);
  });

  it('fault a function of the package the adapter no longer calls through the recorder', () => {
    const respelt: Hub = {
      ...HUB,
      adapter: {
        ...ADAPTER,
        formats: {
          ...ADAPTER.formats,
          tenths: {
            ...TENTHS,
            value: (fields) => Object.freeze({ n: n(fields), tenths: n(fields) * 10 }),
            make: (options, caller) =>
              recorded(tenthsFormat, {
                maxLength: 8,
                minLength: 0,
                ...tenthsOptions(options, caller),
              }),
          },
        },
      },
    };
    const kinds = {
      text: ALL.find((c) => c.format === 'tenths' && c.input !== undefined),
      value: ALL.find((c) => c.format === 'tenths' && c.value !== undefined),
      options: ALL.find((c) => c.format === 'tenths' && c.refused?.options === true),
    };
    for (const [kind, c] of Object.entries(kinds)) {
      expect(c, kind).toBeDefined();
      if (c === undefined) continue;
      expect(judgeCase(HUB, c), kind).toEqual([]);
      expect(judgeCase(respelt, c).join('\n'), kind).toContain('tenthsProfile');
    }
    const value = kinds.value;
    if (value !== undefined) expect(judgeCase(respelt, value).join('\n')).toContain('tenthsOf');
    // A name the adapter does not state of a case's shape is faulted where it is asked.
    const unstated: Hub = {
      ...HUB,
      adapter: {
        ...ADAPTER,
        formats: { ...ADAPTER.formats, tenths: { ...TENTHS, moreRequired: () => [] } },
      },
    };
    for (const [kind, c] of Object.entries(kinds)) {
      if (c === undefined) continue;
      expect(judgeCase(unstated, c), kind).toContain(
        "fault of the judge: it asked tenthsProfile, which the case's shape does not ask",
      );
    }
  });

  it('are a run whose figures are not the ones stated', () => {
    const run = newRun();
    for (const file of HUB.suite.files) judgeFile(HUB, file, judgedCases(HUB, file, run), run);
    expect(endFaults(HUB, run)).toEqual([]);
    const wrong: Hub = { ...HUB, adapter: { ...ADAPTER, counts: { ...COUNTS, asked: {} } } };
    expect(endFaults(wrong, run).length).toBeGreaterThan(0);
  });
});

/** A planting that rethrows the library's refusal with `change` made to it. */
function changing(change: (refused: Refused) => Refused) {
  return (original: (...args: unknown[]) => unknown) =>
    (...args: unknown[]) => {
      try {
        return original(...args);
      } catch (thrown) {
        if (!(thrown instanceof ToyError)) throw thrown;
        throw new ToyError(change(thrown.refused), thrown.caller);
      }
    };
}

describe('the comparisons of a refusal, each proved by a plant of its own', () => {
  it('fails an index moved by one, onto a character, in every form of the text', () => {
    // '7a' is refused at 1; 2 is the text's end, and in a range the start of the text after.
    const moved = changing((r) => ({ ...r, index: (r.index ?? 0) + 1 }));
    const found = plantedIn('tenths-reads.7', 'read', moved);
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((d) => /: the index \d+, expected/u.test(d))).toBe(true);
  });

  it('fails a syntax refusal of no index, where the case states one', () => {
    const none = changing(({ index: _index, ...r }) => r);
    const found = plantedIn('tenths-reads.7', 'read', none);
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((d) => d.includes(': no index, expected'))).toBe(true);
  });

  it('fails an index on a refusal that states none: a reason of no position, a constraint', () => {
    const at = changing((r) => ({ ...r, index: 0 }));
    for (const id of ['tenths-reads.4', 'tenths-reads.9', 'tenths-reads.18']) {
      const found = plantedIn(id, 'read', at);
      expect(found.length, id).toBeGreaterThan(0);
      expect(
        found.every((d) => d.includes('an index, where the refusal names no position')),
        id,
      ).toBe(true);
    }
  });

  it('fails a limit refused at another index, or at none, where the case states one', () => {
    const moved = changing((r) => ({ ...r, index: 1 }));
    expect(plantedIn('tenths-reads.21', 'read', moved).join('\n')).toContain(': the index 1');
    const none = changing(({ index: _index, ...r }) => r);
    expect(plantedIn('tenths-reads.21', 'read', none).join('\n')).toContain(': no index');
  });

  it("compares no index of a write's refusal, as the contract asks", () => {
    const at = changing((r) => ({ ...r, index: 0 }));
    expect(plantedIn('tenths-writes.3', 'write', at)).toEqual([]);
  });

  it('fails a refusal write whose answer is not frozen', () => {
    const unfrozen = answering((answer) =>
      answer === undefined ? undefined : { ...(answer as Refused) },
    );
    expect(plantedIn('tenths-writes.2', 'whyNotWritten', unfrozen)).toContain(
      'tenthsFormat.whyNotWritten answered data that is not frozen',
    );
  });

  it('fails an adapter that passes on no index and no count of the error', () => {
    const fieldless = (thrown: unknown): PortRefusal | undefined => {
      if (!(thrown instanceof ToyError)) return undefined;
      // The fields it passes on are those its kind is thought to hold: an index of syntax, and a
      // count and a bound of a constraint.
      const { kind, name, index, count, bound } = thrown.refused;
      return {
        kind,
        name,
        ...(kind !== 'constraint' && index !== undefined ? { index } : {}),
        ...(kind !== 'syntax' && count !== undefined ? { count } : {}),
        ...(bound === undefined ? {} : { bound }),
        ...(thrown.caller === undefined ? {} : { caller: thrown.caller }),
      };
    };
    const blind: Adapter = {
      ...ADAPTER,
      formats: { ...ADAPTER.formats, tenths: { ...TENTHS, refusal: fieldless } },
    };
    expect(refusalFieldsProof(opened(), ADAPTER, 'tenths')).toEqual([]);
    expect(refusalFieldsProof(opened(blind), blind, 'tenths')).toEqual([
      'a count on a syntax refusal, of tenths-reads.4',
      'an index on a constraint refusal, of tenths-reads.9',
    ]);
  });
});

describe("the package's exports, held to the reader both ways", () => {
  const run = newRun();
  for (const file of HUB.suite.files) judgeFile(HUB, file, judgedCases(HUB, file, run), run);

  it('are each asked or set aside', () => {
    expect(exportFaults(ADAPTER, run.recorded)).toEqual([]);
  });

  it('fail an export neither asked nor set aside, and a name set aside that is asked or no export', () => {
    const more: Adapter = {
      ...ADAPTER,
      exports: { ...ADAPTER.exports, index: { ...PACKAGE, tenthsPlanted: () => 0 } },
    };
    expect(exportFaults(more, run.recorded)).toEqual([
      "the package's export tenthsPlanted is neither asked nor set aside",
    ]);
    const aside: Adapter = {
      ...ADAPTER,
      exports: {
        ...ADAPTER.exports,
        setAside: { ...ADAPTER.exports.setAside, tenthsOf: 'a value', gone: 'no more' },
      },
    };
    expect(exportFaults(aside, run.recorded)).toEqual([
      'gone is set aside, and is no export of the package',
      'tenthsOf is set aside, and the reader asks it',
    ]);
    const { tenthsOf: _tenthsOf, ...less } = PACKAGE;
    const lacking: Adapter = { ...ADAPTER, exports: { ...ADAPTER.exports, index: less } };
    expect(exportFaults(lacking, run.recorded)).toEqual([
      'the reader asks tenthsOf, which is no export of the package',
    ]);
  });
});

describe('a format answered by two objects of the port', () => {
  const grammar = TAG.also?.[0];
  it('fails a case where either object alone answers wrongly', () => {
    expect(grammar).toBeDefined();
    if (grammar === undefined) return;
    const c = byId('tags.1');
    expect(judgeCase(HUB, c)).toEqual([]);
    expect(
      plantedIn(
        'tags.1',
        'read',
        answering(() => 'abd'),
      ),
    ).not.toEqual([]);
    const wrong: Hub = {
      ...HUB,
      adapter: {
        ...ADAPTER,
        formats: {
          ...ADAPTER.formats,
          tag: {
            ...TAG,
            also: [
              {
                ...grammar,
                make: (options, caller) =>
                  withMember(
                    grammar.make(options, caller),
                    'parseTag',
                    answering(() => 'abd'),
                  ),
              },
            ],
          },
        },
      },
    };
    expect(judgeCase(wrong, c)).toContain('tagGrammar.parseTag(string) read "abd", expected "abc"');
  });

  it("holds each object's members to its entries", () => {
    if (grammar === undefined) return;
    expect(memberFaults(grammar)).toEqual([]);
    const lacking = { ...grammar, reads: grammar.reads.filter((e) => e.name !== 'isTag') };
    expect(memberFaults(lacking)).toEqual(['tagGrammar has the member isTag, which no entry asks']);
  });
});

describe('a read whose answer is an index into what it was given', () => {
  it("fails an end not moved by a range's start, and an end inside a character", () => {
    const c = byId('tenths-reads.1');
    expect(judgeCase(HUB, c)).toEqual([]);
    const unmoved =
      (original: (...args: unknown[]) => unknown) =>
      (...args: unknown[]) => {
        original(...args);
        const from = typeof args[1] === 'number' ? args[1] : 0;
        const to = typeof args[2] === 'number' ? args[2] : (args[0] as string).length;
        return Object.freeze({ end: to - from });
      };
    expect(plantedIn(c.id, 'scan', unmoved).join('\n')).toContain(
      'tenthsFormat.scan(a range of a string) answered what is no answer of the case',
    );
    const inside =
      (original: (...args: unknown[]) => unknown) =>
      (...args: unknown[]) => {
        original(...args);
        const from = typeof args[1] === 'number' ? args[1] : 0;
        return Object.freeze({ end: from + 2 });
      };
    expect(plantedIn(c.id, 'scan', inside).join('\n')).toContain(
      'answered what is no answer of the case',
    );
  });
});

/** A planting that throws `thrown` in the place of the member's answer. */
function raising(thrown: unknown) {
  return () => () => {
    throw thrown;
  };
}

describe('each answer of each kind of entry point, held to the case', () => {
  const accepted = 'tenths-reads.1';
  const refused = 'tenths-reads.7';
  const odd = new TypeError('no refusal of the library');
  const has = (found: readonly string[], text: string) => found.some((d) => d.includes(text));

  it('of a raising read: a throw where accepted, an answer where refused, an error of no refusal', () => {
    expect(has(plantedIn(accepted, 'read', raising(odd)), 'threw TypeError')).toBe(true);
    expect(has(plantedIn(accepted, 'read', raising(odd)), 'expected accepted')).toBe(true);
    const answered = plantedIn(refused, 'read', () => () => ({ n: 7 }));
    expect(answered.length).toBeGreaterThan(0);
    expect(answered.filter((d) => !d.endsWith('accepted, expected syntax TRAILING at 1'))).toEqual(
      [],
    );
    expect(has(plantedIn(refused, 'read', raising(odd)), 'threw TypeError')).toBe(true);
  });

  it('of a quiet read: a throw, an answer where refused, nothing where accepted', () => {
    expect(has(plantedIn(accepted, 'tryRead', raising(odd)), 'and it raises nothing')).toBe(true);
    expect(
      has(
        plantedIn(
          refused,
          'tryRead',
          answering(() => ({ n: 7 })),
        ),
        'accepted, expected',
      ),
    ).toBe(true);
    expect(
      has(
        plantedIn(
          accepted,
          'tryRead',
          answering(() => undefined),
        ),
        'refused, expected accepted',
      ),
    ).toBe(true);
  });

  it('of a whether read and a refusal read: a throw, and an answer that is no refusal', () => {
    expect(has(plantedIn(accepted, 'isValid', raising(odd)), 'and it raises nothing')).toBe(true);
    expect(has(plantedIn(refused, 'why', raising(odd)), 'and it raises nothing')).toBe(true);
    expect(
      has(
        plantedIn(
          refused,
          'why',
          answering(() => 'TRAILING'),
        ),
        'answered "TRAILING", expected',
      ),
    ).toBe(true);
  });

  it('of a write that refuses by its answer: a throw, and an answer that is no refusal', () => {
    const negative = 'tenths-writes.2';
    expect(has(plantedIn(negative, 'whyNotWritten', raising(odd)), 'and it raises nothing')).toBe(
      true,
    );
    expect(
      has(
        plantedIn(
          negative,
          'whyNotWritten',
          answering(() => 'NEGATIVE'),
        ),
        'answered "NEGATIVE", expected',
      ),
    ).toBe(true);
    // A port that declares write_reasons is held to the verdict alone.
    const other = answering(() => Object.freeze({ kind: 'unwritable', name: 'OTHER' }));
    const c = byId(negative);
    const alone: Hub = {
      ...HUB,
      adapter: {
        ...plantedAdapter(ADAPTER, 'tenths', (made) => withMember(made, 'whyNotWritten', other)),
        declared: { write_reasons: 'the verdict alone' },
      },
    };
    expect(judgeCase(alone, c).filter((d) => d.includes('whyNotWritten'))).toEqual([]);
  });

  it('of a raising write: an error of no refusal, a refusal where written, a text where refused', () => {
    expect(has(plantedIn('tenths-writes.1', 'write', raising(odd)), 'threw TypeError')).toBe(true);
    expect(
      has(
        plantedIn(
          'tenths-writes.1',
          'write',
          throwing({ kind: 'unwritable', name: 'NEGATIVE' }, true),
        ),
        'refused with',
      ),
    ).toBe(true);
    expect(
      has(
        plantedIn('tenths-writes.2', 'write', () => () => '1'),
        'expected',
      ),
    ).toBe(true);
  });

  it('of a write into octets: octets other than the text, and a sink the adapter makes none of', () => {
    const shifted =
      (original: (...args: unknown[]) => unknown) =>
      (...args: unknown[]) => {
        const end = original(...args) as number;
        const destination = args[1] as Uint8Array;
        destination[(args[2] as number) + 0] = 0x39;
        return end;
      };
    expect(has(plantedIn('tenths-writes.1', 'encodeInto', shifted), 'encodeInto')).toBe(true);
    const { sink: _sink, ...sinkless } = TENTHS;
    const none: Hub = {
      ...HUB,
      adapter: { ...ADAPTER, formats: { ...ADAPTER.formats, tenths: sinkless } },
    };
    expect(judgeCase(none, byId('tenths-writes.1'))).toContain(
      'tenthsFormat.appendTo writes into a sink, and the adapter makes none',
    );
  });

  it('of the write of a text: one that writes where the text is refused', () => {
    expect(
      has(
        plantedIn(refused, 'writeString', () => (t: unknown) => t),
        'writeString',
      ),
    ).toBe(true);
  });

  it('of the options: a judge that admits refused options, a format made of them, another error', () => {
    const c = ALL.find((o) => o.format === 'tenths' && o.refused?.options === true);
    expect(c).toBeDefined();
    if (c === undefined) return;
    const admitting: Hub = {
      ...HUB,
      adapter: {
        ...ADAPTER,
        formats: {
          ...ADAPTER.formats,
          tenths: {
            ...TENTHS,
            violations: { name: tenthsOptionViolations.name, refuses: () => false },
          },
        },
      },
    };
    expect(judgeCase(admitting, c).join('\n')).toContain('tenthsOptionViolations');
    const making: Hub = {
      ...HUB,
      adapter: {
        ...ADAPTER,
        formats: { ...ADAPTER.formats, tenths: { ...TENTHS, make: () => tenthsFormat() } },
      },
    };
    expect(judgeCase(making, c).join('\n')).toContain('made a format');
    const otherError: Hub = {
      ...HUB,
      adapter: {
        ...ADAPTER,
        formats: { ...ADAPTER.formats, tenths: { ...TENTHS, optionsRefusal: TypeError } },
      },
    };
    expect(judgeCase(otherError, c).join('\n')).toContain('threw');
    // A judge of options that refuses a case's options where the case makes a format.
    const refusing: Hub = {
      ...HUB,
      adapter: {
        ...ADAPTER,
        formats: {
          ...ADAPTER.formats,
          tenths: {
            ...TENTHS,
            violations: { name: tenthsOptionViolations.name, refuses: () => true },
          },
        },
      },
    };
    expect(judgeCase(refusing, byId(accepted))).toContain(
      'tenthsOptionViolations answered true, and the case makes a format',
    );
  });

  it('of making a format and a value: a factory that throws, a value that throws', () => {
    const throwingMake: Hub = {
      ...HUB,
      adapter: {
        ...ADAPTER,
        formats: {
          ...ADAPTER.formats,
          tenths: {
            ...TENTHS,
            make: (options, caller) => {
              if (caller) throw odd;
              return TENTHS.make(options, caller);
            },
          },
        },
      },
    };
    expect(judgeCase(throwingMake, byId(accepted)).join('\n')).toContain(
      "tenthsFormat with the reader's refusals threw TypeError",
    );
    const noFormat: Hub = {
      ...HUB,
      adapter: {
        ...ADAPTER,
        formats: {
          ...ADAPTER.formats,
          tenths: {
            ...TENTHS,
            make: () => {
              throw odd;
            },
          },
        },
      },
    };
    expect(judgeCase(noFormat, byId(accepted))).toContain(
      'tenthsFormat threw TypeError: no refusal of the library, and the case makes a format',
    );
    const noValue: Hub = {
      ...HUB,
      adapter: {
        ...ADAPTER,
        formats: {
          ...ADAPTER.formats,
          tenths: {
            ...TENTHS,
            value: () => {
              throw odd;
            },
          },
        },
      },
    };
    expect(judgeCase(noValue, byId('tenths-writes.1')).join('\n')).toContain("the port's value of");
  });

  it('of an index the port states outside the text', () => {
    const outside = changing((r) => ({ ...r, index: 99 }));
    expect(has(plantedIn(refused, 'read', outside), 'an index at no place')).toBe(true);
  });

  it('of a constant answer, which a stale plant is the library itself of', () => {
    const constant: Adapter = {
      ...ADAPTER,
      formats: {
        ...ADAPTER.formats,
        size: {
          ...SIZE,
          make: (options, caller) => withMember(SIZE.make(options, caller), 'read', () => () => 1),
          reads: [{ name: 'read', kind: 'raising', expected: () => 1 }],
        },
      },
    };
    expect(entryPointProof(opened(constant), constant, 'size')).toEqual([
      'read, which answers 1 of every case it is asked, so no stale answer of it differs',
    ]);
    // A check true of every case is planted negated, and fails each case that asks it.
    expect(entryPointProof(opened(), ADAPTER, 'flag')).toEqual([]);
  });
});

describe("a case's refusal, held to the contract's layout", () => {
  const layout = (refused: Json, more: Readonly<Record<string, Json>> = { input: '7a' }) => {
    const raw: Json = { id: 'bad.1', format: 'tenths', ...more, refused };
    const root = hubOf(README, { ...FAMILIES, bad: [] });
    const directory = join(root, 'conformance', 'cases');
    // Written as JSON of its own, since the layout's writer keeps only the keys it knows.
    writeFileSync(
      join(directory, 'bad.json'),
      `{"family": "bad", "about": "The cases of bad.", "cases": [\n${JSON.stringify(raw)}\n]}\n`,
    );
    const file = opened(ADAPTER, directory).suite.files.find((f) => f.name === 'bad.json');
    return (file?.faults ?? []).map((f) => f.fault).join('\n');
  };
  it('refuses each refusal the contract does not lay out', () => {
    const cases: readonly (readonly [Json, string, Readonly<Record<string, Json>>?])[] = [
      ['TRAILING', 'its refused is not an object'],
      [{ reason: 'TRAILING', index: 1, why: 'x' }, 'its refusal holds the key why'],
      [{ reason: 'TRAILING', constraint: 'max', index: 1 }, 'its refusal holds not exactly one of'],
      [{ constraint: 'max', index: 1 }, 'its refusal holds an index and no reason'],
      [{ constraint: 'max', count: 1 }, 'its refusal holds a count beside no constraint'],
      [{ reason: 7, index: 1 }, 'its reason is not a string'],
      [{ reason: 'TRAILING', index: -1 }, 'its index is not an integer of zero or more'],
      [{ reason: 'NOPE', index: 1 }, 'its reason NOPE is not one the README lists for tenths'],
      [{ reason: 'NEGATIVE', index: 0 }, 'refuses a value at an index', { value: { n: -1 } }],
      [
        { reason: 'NOPE' },
        'its reason NOPE is not one the README lists for tenths',
        { value: { n: 1 } },
      ],
      [{ constraint: 7 }, 'its constraint is not a string'],
      [{ constraint: 'nope' }, 'its constraint nope is not one the README lists for tenths'],
      [{ constraint: 'max_length', count: -1 }, 'its count is not an integer of zero or more'],
      [{ constraint: 'max_length', count: 'nine' }, 'its count is not an integer of zero or more'],
    ];
    for (const [refused, fault, more] of cases) {
      expect(layout(refused, more), JSON.stringify(refused)).toContain(fault);
    }
  });
});

describe('a judgement of options that judges some of them, and the factory the others', () => {
  const step = ALL.find((c) => c.options?.step_tenths === 0 && c.refused?.options === true);
  const lengths = ALL.find((c) => c.options?.max_length === 0 && c.refused?.options === true);
  const judging = (violations: NonNullable<FormatAdapter['violations']>): Hub => ({
    ...HUB,
    adapter: {
      ...ADAPTER,
      formats: { ...ADAPTER.formats, tenths: { ...TENTHS, violations } },
    },
  });
  const base = TENTHS.violations;
  it('is asked where it judges each option given, and where it judges none', () => {
    expect(step).toBeDefined();
    expect(lengths).toBeDefined();
    if (step === undefined || lengths === undefined || base === undefined) return;
    expect(judgeCase(HUB, step)).toEqual([]);
    expect(judgeCase(HUB, lengths)).toEqual([]);
    expect(requiredOf(HUB, step)).toContain(tenthsOptionViolations.name);
    // A plant: a judgement that refuses nothing of a case it judges.
    expect(judgeCase(judging({ ...base, refuses: () => false }), lengths)).toContain(
      'tenthsOptionViolations answered false, expected a refusal of the options',
    );
    // A plant: the judgement asked to refuse a case of an option it does not judge.
    const { judges: _judges, ...everything } = base;
    expect(judgeCase(judging(everything), step)).toContain(
      'tenthsOptionViolations answered false, expected a refusal of the options',
    );
    // A plant: an adapter that adds a rule of its own to the package's judgement.
    const added = {
      ...base,
      refuses: (options: Options | undefined) =>
        base.refuses(options) ||
        (typeof options?.step_tenths === 'number' && options.step_tenths <= 0),
    };
    expect(judgeCase(judging(added), step)).toContain(
      'tenthsOptionViolations answered true, and it judges none of the options given',
    );
  });
  it('is not asked where it judges some of the options given and not others', () => {
    if (base === undefined) return;
    const both: HubCase = {
      id: 'both.1',
      format: 'tenths',
      options: { max_length: 0, step_tenths: 0 },
      refused: { options: true },
    };
    expect(judgeCase(judging({ ...base, refuses: () => false }), both)).toEqual([]);
    expect(requiredOf(HUB, both)).not.toContain(tenthsOptionViolations.name);
  });
});

describe('a case of a format that reads octets alone', () => {
  it('holds no lone surrogate in its input', () => {
    const lone: HubCase = { id: 'sizes.lone', format: 'size', input: '\ud800', accepted: 1 };
    expect(judgeCase(HUB, lone)).toContain(
      "SIZE_FORMAT reads octets alone, and the case's input holds a lone surrogate",
    );
  });
});

describe('a ranged read whose cases give a range at the start of the text', () => {
  it('names the plant of the start, which no case can find', () => {
    const atStart: Adapter = {
      ...ADAPTER,
      formats: { ...ADAPTER.formats, tenths: { ...TENTHS, around: { before: '', after: 'x' } } },
    };
    const named = rangedReadProof(opened(atStart), atStart, 'tenths');
    expect(named.length).toBeGreaterThan(0);
    expect(named.filter((plant) => !plant.includes(' to its start, of '))).toEqual([]);
  });
});

describe('a case failing and not listed', () => {
  it('is counted as failed, and said with its differences', () => {
    const wrong = plantedAdapter(ADAPTER, 'tenths', (made) =>
      withMember(made, 'read', () => () => ({ n: 8 })),
    );
    const hub = opened(wrong);
    const file = hub.suite.files.find((f) => f.cases.some((c) => c.id === 'tenths-reads.1'));
    if (file === undefined) throw new Error('no file of tenths-reads.1');
    const run = newRun();
    const said = judgeFile(hub, file, judgedCases(hub, file, run), run);
    expect(said.some((line) => line.startsWith('tenths-reads.1: '))).toBe(true);
    expect(run.failed).toBeGreaterThan(0);
  });
});

describe('a case listed as a difference', () => {
  it('fails the run where it holds, and is counted where it differs', () => {
    const listed: Adapter = {
      ...ADAPTER,
      differences: { 'tenths-reads.1': { why: 'the issue', gives: [] } },
    };
    const hub = opened(listed);
    const file = hub.suite.files.find((f) => f.cases.some((c) => c.id === 'tenths-reads.1'));
    expect(file).toBeDefined();
    if (file === undefined) return;
    const run = newRun();
    expect(judgeFile(hub, file, judgedCases(hub, file, run), run)).toContain(
      'tenths-reads.1: holds, and is listed as a difference: the issue',
    );
    const differing: Adapter = {
      ...plantedAdapter(listed, 'tenths', (made) =>
        withMember(
          made,
          'read',
          answering(() => ({ n: 8 })),
        ),
      ),
    };
    const other = opened(differing);
    const otherFile = other.suite.files.find((f) => f.name === file.name) ?? file;
    const c = otherFile.cases.find((one) => one.id === 'tenths-reads.1');
    expect(c).toBeDefined();
    if (c === undefined) return;
    // The difference states its answer: the lines the reader finds, each as it states them.
    const gives = judgeCase(other, c);
    expect(gives.length).toBeGreaterThan(0);
    const stating = (said: readonly string[]): Run => {
      const adapter = {
        ...differing,
        differences: { 'tenths-reads.1': { why: 'the issue', gives: said } },
      };
      const hub = opened(adapter);
      const run = newRun();
      const one = hub.suite.files.find((f) => f.name === file.name) ?? file;
      judgeFile(hub, one, judgedCases(hub, one, run), run);
      return run;
    };
    // The plant fails the file's other cases too, which are no difference.
    const stated = stating(gives);
    expect(stated.differing).toBe(1);
    // A difference of another answer, or of a line more or less, fails the case.
    for (const other of [
      [],
      [...gives, 'another line'],
      gives.map((line, at) => (at === 0 ? `${line}.` : line)),
    ]) {
      const run = stating(other);
      expect([run.differing, run.failed]).toEqual([0, stated.failed + 1]);
    }
  });

  it('is never an abnormal end, and states why', () => {
    const listed = { why: 'the issue', gives: ['a line'] };
    expect(differenceFault(listed, ['a line'], false)).toBeUndefined();
    expect(differenceFault(listed, ['a line'], true)).toContain('never a difference');
    expect(differenceFault({ why: ' ', gives: ['a line'] }, ['a line'], false)).toContain(
      'for no reason',
    );
    expect(differenceFault(listed, [], false)).toContain('holds');
  });
});

describe('the proofs, of a format the adapter has not and a baseline that fails', () => {
  it('say so, and judge no more of the cases than asked', () => {
    expect(entryPointProof(opened(), ADAPTER, 'none')).toEqual([
      'none is of no format of the adapter',
    ]);
    expect(rangedReadProof(opened(), ADAPTER, 'none')).toEqual([
      'none is of no format of the adapter',
    ]);
    expect(refusalFieldsProof(opened(), ADAPTER, 'none')).toEqual([
      'none is of no format of the adapter',
    ]);
    const wrong = plantedAdapter(ADAPTER, 'tenths', (made) =>
      withMember(
        made,
        'read',
        answering(() => ({ n: 8 })),
      ),
    );
    const odd = plantedAdapter(ADAPTER, 'tenths', (made) =>
      withMember(made, 'read', raising(new TypeError('no refusal'))),
    );
    expect(refusalFieldsProof(opened(odd), odd, 'tenths')[0]).toMatch(/^with nothing planted, /u);
    expect(failingCases(opened(), wrong, 'tenths').length).toBe(1);
    expect(failingCases(opened(), wrong, 'tenths', 3).length).toBe(3);
    expect(failingCases(opened(), wrong, 'tag', 3)).toEqual([]);
    expect(
      exportFaults(
        {
          ...ADAPTER,
          exports: { ...ADAPTER.exports, setAside: { ...ADAPTER.exports.setAside, ToyError: ' ' } },
        },
        new Set(['tenthsOf', 'tenthsProfile', 'isFlagWritable']),
      ),
    ).toEqual(['ToyError is set aside for no reason']);
  });
});

describe('a loop that advances by answers of the library', () => {
  const parts = [
    { start: 0, end: 2 },
    { start: 2, end: 5 },
  ];
  it('ends with the parts the library answers', () => {
    expect(walk(0, 5, (at) => parts.find((p) => p.start === at))).toEqual(parts);
  });
  it('ends, as a fault of the library, on a start before the last end', () => {
    expect(() => walk(0, 5, (at) => ({ start: at - 1, end: at + 1 }))).toThrow(WalkFault);
  });
  it('ends, as a fault of the library, on an end not past its start', () => {
    expect(() => walk(0, 5, (at) => ({ start: at, end: at }))).toThrow(WalkFault);
  });
  it('ends, as a fault of the library, on an end past the range', () => {
    expect(() => walk(0, 5, (at) => ({ start: at, end: 6 }))).toThrow(WalkFault);
  });
});

describe("the partner of a bound of a text's exact value", () => {
  const partners = partnersOf(HUB.suite);
  it('is the case of the same format and options refused for that bound', () => {
    expect(partnerOf(partners, byId('tenths-reads.17'), 'step_tenths')?.id).toBe('tenths-reads.18');
  });
  it('is none of a case whose written is its input, nor of other options', () => {
    expect(partnerOf(partners, byId('tenths-reads.19'), 'step_tenths')).toBeUndefined();
    const c = byId('tenths-reads.17');
    expect(
      partnerOf(partners, { ...c, options: { step_tenths: 25, max: 100 } }, 'step_tenths'),
    ).toBeUndefined();
  });
  it('is never the case itself, nor a case of another format', () => {
    const c: HubCase = {
      id: 'x.1',
      format: 'tenths',
      options: { step_tenths: 25 },
      input: '7',
      written: '7',
    };
    const itself = new Map([
      [
        `tenths\u0000{"step_tenths": 25}\u0000"7"`,
        [{ ...c, refused: { constraint: 'step_tenths' } }],
      ],
    ]);
    expect(partnerOf(itself, c, 'step_tenths')).toBeUndefined();
    expect(
      partnerOf(partners, { ...byId('tenths-reads.17'), format: 'tag' }, 'step_tenths'),
    ).toBeUndefined();
  });
});

describe("a hub's README, read inside the entry point every test opens a hub by", () => {
  const faultsOf = (readme: string, families?: Readonly<Record<string, readonly Json[]>>) => {
    const hub = openHub(ADAPTER, join(hubOf(readme, families), 'conformance', 'cases'));
    return 'faults' in hub ? hub.faults.map((f) => f.fault) : [];
  };
  it('refuses a README of version 2, and one that states none, naming the versions read', () => {
    expect(faultsOf(README.replace('version 3', 'version 2'))).toEqual([
      'states version 2, and this reader reads version 3',
    ]);
    expect(faultsOf(README.replace(/^The cases are written.*$/mu, ''))).toEqual([
      'states no version of the case format, and this reader reads version 3',
    ]);
  });
  it("refuses a section missing, a ceiling not eight times its default, and a table's stray name", () => {
    expect(faultsOf(README.replace("## The writer's options", '## Other'))).toContain(
      "has no section The writer's options",
    );
    expect(faultsOf(README.replace('| 8 | 64 |', '| 8 | 60 |')).join()).toContain('eight times');
    expect(
      faultsOf(README.replace('| `step_tenths` | `tenths` |', '| `step` | `tenths` |')),
    ).toContain("its bound of a text's exact value step is no option of tenths");
    expect(
      faultsOf(
        README.replace(
          '| `max_digits` | `tenths`, `wide` | `DIGIT` |',
          '| `max_digits` | `tenths`, `wide` | `DIG` |',
        ),
      ),
    ).toContain('its reason of a run of digits DIG is no reason of tenths');
    expect(faultsOf(README.replace('| `count` | 4 |', ''))).toContain(
      'its capabilities have no row of count',
    );
  });
  it('refuses each row of a table that names what no format of the adapter has', () => {
    const cases: readonly (readonly [string, string, string])[] = [
      [
        '| `NEGATIVE` | `tenths` |',
        '| `NEGATIVE` | `nope` |',
        "its table The writer's reasons names the format nope",
      ],
      [
        "No option of this library is a writer's.",
        '| Option | Of |\n|---|---|\n| `zz` | `tenths` |',
        "its writer's option zz is no option of tenths",
      ],
      [
        '| `max_digits` | `tenths`, `wide` | `DIGIT` |',
        '| `max_digits` | `tag` | `LETTER` |',
        'its bound of a run of digits max_digits is no option of tag',
      ],
      [
        '| `max_digits` | `tenths`, `wide` | `DIGIT` |',
        '| `max_digits` | `tenths`, `wide` | `NOPE` |',
        'its reason of a run of digits NOPE is no reason of tenths',
      ],
      [
        '| `max_digits` | `tenths`, `wide` | `DIGIT` |',
        '| `max_digits` | `nope` | `DIGIT` |',
        'its table The bounds of a run of digits names the format nope',
      ],
      [
        '| `RANGE` | `tenths` |',
        '| `RANGE` | `nope` |',
        'its table The limits names the format nope',
      ],
      [
        '| `step_tenths` | `tenths` |',
        '| `step_tenths` | `tag` |',
        "its bound of a text's exact value step_tenths is no option of tag",
      ],
      [
        '| `min_length` | `tag` |',
        '| `min_length` | `word` |',
        'its constraint no write breaks min_length is no constraint of word',
      ],
      [
        '| `RANGE` | `tenths` |',
        '| `max` | `tag` |',
        'its limit max is neither a reason nor a constraint of tag',
      ],
      [
        '| `RANGE` | `tenths` |',
        '| `NEGATIVE` | `tenths` |',
        "its limit NEGATIVE is a writer's reason of tenths alone",
      ],
      [
        '| `wide` | 8 | 64 |',
        '| `wide` | 8 | 64 |\n| `word` | 8 | 64 |',
        'its format word has no max_length constraint, and a row of its ceiling',
      ],
      [
        '| `wide` | 8 | 64 |',
        '| `wide` | 8 |',
        'a row of the ceilings of max_length, `wide`, names no format or figure',
      ],
      ['## The limits', '## Others', 'has no section The limits'],
      [
        '| Option | Of | Reason |',
        '| Choice | Of | Reason |',
        'its section The bounds of a run of digits has no table of Option',
      ],
      [
        '| a count below zero, which the form cannot write |',
        '| no case: |',
        "the row of the writer's reason NEGATIVE says no case, not why",
      ],
      [
        '| a count below zero, which the form cannot write |',
        '| no case, since none |',
        "the row of the writer's reason NEGATIVE does not begin no case:",
      ],
    ];
    for (const [from, to, fault] of cases) {
      expect(README.includes(from), from).toBe(true);
      expect(faultsOf(README.replace(from, to)).join('\n'), fault).toContain(fault);
    }
    // A format that writes no value has no row of the constraints no write breaks.
    const hub = opened();
    const tag = hub.formats.tag;
    if (tag === undefined) return;
    const quiet = { ...hub.formats, tag: { ...tag, writesByText: false } };
    expect(readmeFaults(hub.readme, quiet).map((f) => f.fault)).toContain(
      'its format tag writes no value, so no row of The constraints no write breaks',
    );
  });

  it('holds a length to the row of its format, and a minimum broken below it', () => {
    expect(lengthBound(opened().readme, 'size', undefined, 'max_length')).toBeUndefined();
    expect(lengthBound(opened().readme, 'wide', undefined, 'max_length')).toBe(8);
    expect(breaks('min_length', 3, 2)).toBe(true);
    expect(breaks('min_length', 3, 3)).toBe(false);
    expect(breaks('min_length', 3, 4)).toBe(false);
    expect(breaks('max_length', 3, 3)).toBe(false);
    expect(refusalFigures('a text')).toEqual({});
  });

  it('refuses a heading given twice, of a section it reads or of one it does not', () => {
    const other = '\n## The capabilities\n\n| Capability | Cases |\n|---|---:|\n| `octets` | 9 |\n';
    expect(faultsOf(README + other)).toEqual(['its heading The capabilities is given 2 times']);
    expect(faultsOf(`${README}\n## The notes\n\nOne.\n\n## The notes\n\nTwo.\n`)).toEqual([
      'its heading The notes is given 2 times',
    ]);
    expect(faultsOf(`${README}\n## The notes\n\nOne.\n`)).toEqual([]);
  });

  it('reads a figure with a unit as the hub reads it, and refuses one it refuses', () => {
    const row = '| `tenths`, `tag` | 8 | 64 |';
    const defaults = (readme: string) => {
      const hub = openHub(ADAPTER, join(hubOf(readme), 'conformance', 'cases'));
      return 'faults' in hub ? hub.faults.map((f) => f.fault) : hub.readme.lengthDefaults;
    };
    expect(defaults(README.replace(row, '| `tenths`, `tag` | 16 MiB | 128 MiB |'))).toEqual([
      {
        formats: ['tenths', 'tag'],
        with: [],
        default: 16 * 1024 * 1024,
        ceiling: 128 * 1024 * 1024,
      },
      { formats: ['wide'], with: [], default: 8, ceiling: 64 },
    ]);
    expect(defaults(README.replace(row, '| `tenths`, `tag` | 8 KiB | 64 KiB |'))).toEqual([
      { formats: ['tenths', 'tag'], with: [], default: 8192, ceiling: 65536 },
      { formats: ['wide'], with: [], default: 8, ceiling: 64 },
    ]);
    for (const wrong of ['16 GiB', '16  MiB', '16 mib']) {
      expect(defaults(README.replace(row, `| \`tenths\`, \`tag\` | ${wrong} | 128 MiB |`))).toEqual(
        ['the row of the ceilings of max_length of tenths, tag has no figures'],
      );
    }
  });

  it('reads a format whose one row of ceilings goes on with options, and faults one of no row', () => {
    const row = '| `tenths`, `tag` | 8 | 64 |';
    const hub = openHub(
      ADAPTER,
      join(
        hubOf(README.replace(row, '| `tenths` | 8 | 64 |\n| `tag`, with `strict` | 8 | 64 |')),
        'conformance',
        'cases',
      ),
    );
    expect('faults' in hub ? hub.faults : hub.readme.lengthDefaults).toEqual([
      { formats: ['tenths'], with: [], default: 8, ceiling: 64 },
      { formats: ['tag'], with: ['strict'], default: 8, ceiling: 64 },
      { formats: ['wide'], with: [], default: 8, ceiling: 64 },
    ]);
    expect(faultsOf(README.replace(row, '| `tenths` | 8 | 64 |'))).toEqual([
      'its ceilings of max_length have no row of tag',
    ]);
  });

  it('faults a value refused for a constraint no write breaks', () => {
    const readme = README.replace('| `min_length` | `tag` |', '| `max` | `tenths` |');
    const hub = openHub(ADAPTER, join(hubOf(readme), 'conformance', 'cases'));
    const faults =
      'faults' in hub ? [] : hub.suite.files.flatMap((f) => f.faults.map((x) => x.fault));
    expect(faults).toEqual([
      'tenths-writes.4: holds a value refused for max, which the README says no write breaks',
    ]);
  });
});

describe("the suite's line", () => {
  it('names each skip by the capability declared, and counts it', () => {
    const declared: Hub = {
      ...HUB,
      adapter: { ...ADAPTER, declared: { tagged: 'no tag', count: 'none' } },
    };
    const run = newRun();
    for (const file of HUB.suite.files)
      judgeFile(declared, file, judgedCases(declared, file, run), run);
    expect(reportLine(declared, run, 0)).toBe(
      `ltr8-toy's suite at ${CASES}, at ${TOY_PIN}: 7 files, 52 cases run, 52 passed, 0 failed, 0 listed as ` +
        'differences, 7 skipped (tagged 7), 0 faults, declaring of an answer count, taking no ' +
        "caller's refusal flag, size, tag (tagGrammar), word",
    );
  });
  it('faults a row of the capabilities that no case marks, a capability or a reason', () => {
    const endOf = (readme: string): readonly string[] => {
      const hub = opened(ADAPTER, join(hubOf(readme), 'conformance', 'cases'));
      const run = newRun();
      for (const file of hub.suite.files) judgeFile(hub, file, judgedCases(hub, file, run), run);
      return endFaults(hub, run);
    };
    const row = '| `tagged` | 7 |';
    expect(endOf(README)).toEqual([]);
    expect(endOf(README.replace(row, `${row}\n| \`planted\` | 0 |`))).toContain(
      'fault of the suite: README.md: its capabilities have a row of planted, which no case marks',
    );
    expect(endOf(README.replace(row, `${row}\n| \`DIGIT\` | 0 |`))).toContain(
      'fault of the suite: README.md: its capabilities have a row of DIGIT, which no case marks',
    );
    // A capability of an answer has its row of 0 where no case marks it.
    expect(endOf(README.replace('| `count` | 4 |', '| `count` | 0 |'))).toContain(
      'fault of the suite: README.md: its capabilities say count marks 0 cases, and the reader marks 4',
    );
  });

  it('faults a declaration that marks no case', () => {
    const declared: Hub = { ...HUB, adapter: { ...ADAPTER, declared: { octets_none: 'none' } } };
    const run = newRun();
    for (const file of HUB.suite.files)
      judgeFile(declared, file, judgedCases(declared, file, run), run);
    expect(endFaults(declared, run)).toContain(
      'the declared octets_none marks no case of the suite',
    );
  });
});

// ── the round of 2026-12-28: each comparison shown by a plant ───────────────────────────────

/** The faults of the toy suite's file `bad`, holding `raw` alone. */
function caseFaults(raw: Readonly<Record<string, Json>>): string {
  const root = hubOf(README, { ...FAMILIES, bad: [{ id: 'bad.1', ...raw }] });
  const file = opened(ADAPTER, join(root, 'conformance', 'cases')).suite.files.find(
    (f) => f.name === 'bad.json',
  );
  return (file?.faults ?? []).map((f) => f.fault).join('\n');
}

/** The toy's hub with `tenths` replaced by `format`. */
function withTenths(format: Partial<FormatAdapter>, hub: Hub = HUB): Hub {
  const adapter = { ...ADAPTER, formats: { ...ADAPTER.formats, tenths: { ...TENTHS, ...format } } };
  return { ...hub, adapter };
}

/** A member whose refusal is the one its original throws, with `more` own fields set. */
function refusingWith(more: (args: readonly unknown[], thrown: ToyError) => object) {
  return (original: (...args: unknown[]) => unknown) =>
    (...args: unknown[]) => {
      try {
        return original(...args);
      } catch (thrown) {
        if (!(thrown instanceof ToyError)) throw thrown;
        const planted = new ToyError(thrown.refused, thrown.caller);
        throw Object.assign(planted, more(args, thrown));
      }
    };
}

describe('a value no write is asked of', () => {
  it('fails its case, unless the adapter names the host limit that holds it, which is noted', () => {
    const writes = (TENTHS.writes ?? []).map((entry) => ({ ...entry, args: () => undefined }));
    // The value is still made, by the adapter's own function, and no format is asked of it.
    const moreRequired = () => [tenthsOf.name];
    const c = byId('tenths-writes.1');
    expect(judgeCase(withTenths({ writes, moreRequired }), c).join('\n')).toContain(
      'no write of tenthsFormat is asked of the value',
    );
    const held = withTenths({
      writes,
      moreRequired,
      unwritten: () => 'the host holds no count of tenths',
    });
    expect(judgeCase(held, c)).toEqual([]);
  });
});

describe("a case's text and value, held to its format", () => {
  it('faults octets that are UTF-8, a value of a format that writes none, and a format of no text', () => {
    expect(caseFaults({ format: 'size', octets: '616263', accepted: 3 })).toContain(
      'its octets are well-formed UTF-8',
    );
    expect(caseFaults({ format: 'tag', value: 'abc', written: 'abc' })).toContain(
      'holds a value, and tag writes no value',
    );
  });
});

describe('a refusal of the library, which holds nothing of the input', () => {
  it('fails a cause, a field the adapter lists not, and a figure that is none', () => {
    const cause = plantedIn(
      'tenths-reads.7',
      'read',
      refusingWith(() => ({ cause: 'x' })),
    );
    expect(cause.join('\n')).toContain('holds a cause');
    const text = plantedIn(
      'tenths-reads.7',
      'read',
      refusingWith((args) => ({ text: args[0] })),
    );
    expect(text.join('\n')).toContain(
      'holds the field text, which the adapter lists for no refusal',
    );
    const bound = plantedIn(
      'tenths-reads.7',
      'read',
      refusingWith(() => ({ bound: 'x' })),
    );
    expect(bound.join('\n')).toContain('holds bound of string, which is no figure');
  });

  it('fails a message of a character of the text beyond ASCII, of the whole text, or that the text moves', () => {
    const message = (words: (text: string) => string) =>
      refusingWith((args) => ({ message: words(typeof args[0] === 'string' ? args[0] : '') }));
    expect(
      plantedIn(
        'tenths-reads.8',
        'read',
        message((text) => `refused ${text.slice(-2)}`),
      ).join('\n'),
    ).toContain('holds a character of the text outside printable ASCII');
    expect(
      plantedIn(
        'tenths-reads.14',
        'read',
        message((text) => `refused ${text}`),
      ).join('\n'),
    ).toContain('holds the whole text');
    expect(
      plantedIn(
        'tenths-reads.21',
        'read',
        message((text) => `refused near ${text.slice(-1)}`),
      ).join('\n'),
    ).toContain('changes with the text where the refusal does not');
    // A message of fixed words passes.
    expect(
      plantedIn(
        'tenths-reads.21',
        'read',
        message(() => 'refused'),
      ),
    ).toEqual([]);
  });
});

describe("a refusal's bound and what a caller's refusal was handed", () => {
  it('fails a limit refusal of no bound, and a write refused by a read refusal of the caller', () => {
    expect(
      plantedIn(
        'tenths-reads.21',
        'read',
        throwing({ kind: 'limit', name: 'RANGE', index: 0 }),
      ).join('\n'),
    ).toContain('no bound');
    const asRead =
      (original: (...args: unknown[]) => unknown, caller: 'read' | 'write' | undefined) =>
      (...args: unknown[]) => {
        try {
          return original(...args);
        } catch (thrown) {
          if (!(thrown instanceof ToyError) || caller === undefined) throw thrown;
          throw new ToyError(thrown.refused, 'read');
        }
      };
    expect(plantedIn('tenths-writes.2', 'write', asRead).join('\n')).toContain(
      "the reader's caller refusal of a read, and not of a write",
    );
  });

  it('fails a caller refusal handed another range', () => {
    const refusal = (thrown: unknown): PortRefusal | undefined => {
      const port = TENTHS.refusal(thrown);
      return port?.caller === undefined ? port : { ...port, handed: { from: 99 } };
    };
    expect(judgeCase(withTenths({ refusal }), byId('tenths-reads.7')).join('\n')).toContain(
      'the caller refusal was handed another from',
    );
  });
});

describe('the package asked through recorded', () => {
  it("fails a format made, or options judged, without the package's function", () => {
    const make: FormatAdapter['make'] = (options, caller) =>
      tenthsFormat({ ...tenthsProfile(), ...tenthsOptions(options, caller) });
    expect(judgeCase(withTenths({ make }), byId('tenths-reads.1')).join('\n')).toContain(
      'without calling it through recorded',
    );
    const violations = {
      name: tenthsOptionViolations.name,
      refuses: (options: Options | undefined) =>
        tenthsOptionViolations(tenthsOptions(options)).length > 0,
    };
    expect(judgeCase(withTenths({ violations }), byId('tenths-reads.10')).join('\n')).toContain(
      "is not what the adapter's judgement of options called",
    );
    const standard = { name: 'TENTHS', format: tenthsFormat() };
    const adapter = withTenths({ standard }).adapter;
    expect(exportFaults(adapter, new Set())).toContain(
      "TENTHS is not the package's export of that name",
    );
  });

  it('fails an entry that names an export its member does not call, and calls a member as itself', () => {
    const reads = TENTHS.reads.map((e) => (e.name === 'read' ? { ...e, exported: 'tenthsOf' } : e));
    expect(judgeCase(withTenths({ reads }), byId('tenths-reads.1')).join('\n')).toContain(
      'called no tenthsOf of the package through recorded',
    );
    const object = {
      n: 2,
      add(this: { n: number }, more: number) {
        return this.n + more;
      },
    };
    expect(recordedMember(object, 'add', 3)).toBe(5);
  });
});

describe("the proofs of the round's plants", () => {
  it('fail a member answering of the right verdict and wrongly', () => {
    const kinds = new Set<string>();
    const planted = plantedAdapter(ADAPTER, 'tenths', (made) =>
      withMember(made, 'read', sameVerdictMember(kinds)),
    );
    expect(failingCases(HUB, planted, 'tenths').length).toBe(1);
    expect(kinds.has('value')).toBe(true);
  });

  it('fail a refusal of options of another class, and hold the length a format holds', () => {
    expect(optionsRefusalProof(HUB, ADAPTER, 'tenths')).toEqual([]);
    const loose = withTenths({ optionsRefusal: RangeError });
    expect(optionsRefusalProof(loose, loose.adapter, 'tenths')).not.toEqual([]);
    expect(
      exportFaults(withTenths({ optionsRefusal: Error }).adapter, new Set()).join('\n'),
    ).toContain('which any throw is');
    expect(lengthFaults(HUB, ADAPTER, 'tenths')).toEqual([]);
    const wrong = withTenths({ heldLength: () => 7 });
    expect(lengthFaults(wrong, wrong.adapter, 'tenths')).not.toEqual([]);
    const { heldLength: _held, ...none } = TENTHS;
    expect(memberFaults(none)).toContain(
      'tenthsFormat has the data member maxLength, which is neither read nor unasked',
    );
  });

  it('fail a range of no character beyond U+FFFF before it, and an unasked member asked of too few', () => {
    expect(adapterFaults(withTenths({ around: { before: 'x', after: 'y' } }).adapter)).toContain(
      "tenths's around.before holds no character beyond U+FFFF",
    );
    const unasked = { isValid: { why: 'asked as read', format: 'tenths', entry: 'read' } };
    const adapter = withTenths({ unasked }).adapter;
    const run = newRun();
    run.ofFormat.set('tenths', {
      texts: 3,
      values: 0,
      readTexts: new Map([['read', 2]]),
      wroteValues: new Map(),
    });
    expect(unaskedEntryFaults(adapter, run)).toEqual([
      "tenths's isValid is asked by read of tenths, which is asked of 2 of its 3 cases",
    ]);
    run.ofFormat.set('tenths', {
      texts: 3,
      values: 0,
      readTexts: new Map([['read', 3]]),
      wroteValues: new Map(),
    });
    expect(unaskedEntryFaults(adapter, run)).toEqual([]);
  });

  it('fail what `more` finds, and the self-checks fire where a comparison is skipped', () => {
    expect(judgeCase(withTenths({ more: () => ['planted'] }), byId('tenths-reads.1'))).toContain(
      'planted',
    );
    const counted = judgeCase({ ...HUB, plant: { skip: 'count' } }, byId('tenths-reads.9'));
    expect(counted).toContain('fault of the judge: it compared no count');
    const unwritten = judgeCase(
      { ...HUB, plant: { skip: 'write again' } },
      byId('tenths-reads.16'),
    );
    expect(unwritten).toContain(
      'fault of the judge: it wrote nothing again of a text refused for max',
    );
  });

  it('fail a value read back wrongly', () => {
    const back = plantedIn(
      'tenths-reads.2',
      'read',
      (original) =>
        (...args) =>
          args[0] === '7' ? Object.freeze({ n: 9, tenths: 90 }) : original(...args),
    );
    expect(back).not.toEqual([]);
  });
});

describe('the README of the hub, and the commit of its checkout', () => {
  const faultsOf = (readme: string) => {
    const hub = openHub(ADAPTER, join(hubOf(readme), 'conformance', 'cases'));
    return 'faults' in hub ? hub.faults.map((f) => f.fault) : [];
  };

  it('fails a row of the reasons or the options removed, and a name the adapter lacks', () => {
    expect(faultsOf(README)).toEqual([]);
    const reason = README.replace(/^\| `LETTER` \|.*\n/mu, '');
    expect(faultsOf(reason)).toContain(
      'the adapter lists the reason LETTER, which no table of the README states',
    );
    const option = README.replace(/^\| `max` \| `tenths`, `wide` \|.*\n/mu, '');
    expect(faultsOf(option).join('\n')).toContain('max of tenths, which no row gives it');
    const more = README.replace('| `WORD` | `flag` |', '| `WORD` | `flag`, `tag` |');
    expect(faultsOf(more)).toContain(
      'its tables give tag the reason WORD, which its listing lacks',
    );
    expect(
      faultsOf(README.replace('| `size` | a size', '| `sizes` | a size')).join('\n'),
    ).toContain('its tables state the format sizes');
    // A cell of all the formats states its figure, held to the formats tabled.
    const all = README.replace('| `max` | `tenths`, `wide` |', '| `max` | all five |');
    expect(faultsOf(all)).toContain('its row of max gives it to all 5, and it tables 6 formats');
    // A name a table states with no column of formats is held to no format's rows.
    const loose = `${option}\n## The notes\n\n| Option | Admits |\n|---|---|\n| \`max\` | a count |\n`;
    expect(faultsOf(loose)).toEqual([]);
  });

  it("holds a limit's bound to the README, and reads each form of one", () => {
    const moved = hubOf(README.replace('| 2^31 - 1 |', '| 2^31 |'));
    const hub = opened(ADAPTER, join(moved, 'conformance', 'cases'));
    expect(judgeCase(hub, byId('tenths-reads.21')).join('\n')).toContain('the bound 2147483647');
    expect(faultsOf(README.replace('| 2^31 - 1 |', '| many |'))).toContain(
      'its limit RANGE has the bound many, which is no figure this reader reads',
    );
    expect(boundOf('-6,176 to 6,144')).toEqual({ low: -6176n, high: 6144n });
    expect(boundOf('nine digits')).toEqual({ low: 9n, high: 9n });
    expect(boundOf('-2^63 to 2^63 - 1')).toEqual({ low: -(2n ** 63n), high: 2n ** 63n - 1n });
    expect(boundOf('256 code points')).toEqual({ low: 256n, high: 256n });
  });

  it('places a name stated in prose alone, and holds the checkout to the pin', () => {
    const prose = README.replace(/^\| `max` \| `tenths`, `wide` \|.*\n/mu, '').replace(
      '## The options\n',
      '## The options\n\nA count may be bounded by `max`.\n',
    );
    const placed = {
      ...ADAPTER,
      untabled: { 'option max': 'The options', 'constraint max': 'The options' },
    };
    const hub = openHub(placed, join(hubOf(prose), 'conformance', 'cases'));
    expect('faults' in hub ? hub.faults.map((f) => f.fault) : []).toEqual([]);
    const wrong = {
      ...ADAPTER,
      untabled: { 'option max': 'The capabilities', 'constraint max': 'The options' },
    };
    const other = openHub(wrong, join(hubOf(prose), 'conformance', 'cases'));
    expect('faults' in other ? other.faults.map((f) => f.fault).join('\n') : '').toContain(
      'which names it not',
    );
    expect(checkoutPin(HUB)).toBe(TOY_PIN);
    expect(pinFaults(HUB)).toEqual([]);
    expect(pinFaults({ ...HUB, adapter: { ...ADAPTER, pin: 'f'.repeat(40) } })).toEqual([
      `the checkout is at ${TOY_PIN}, and the adapter's figures are of ${'f'.repeat(40)}`,
    ]);
    expect(adapterNotes(HUB).join('\n')).toContain('the export ToyError is set aside');
  });
});

describe('the forms of a text a port asks for', () => {
  const wideHub = (format: Partial<FormatAdapter>): Hub => ({
    ...HUB,
    adapter: { ...ADAPTER, formats: { ...ADAPTER.formats, wide: { ...WIDE, ...format } } },
  });
  const wides = () => ALL.filter((c) => c.format === 'wide');
  const failed = (hub: Hub) => wides().filter((c) => judgeCase(hub, c).length > 0).length;
  const decodingAll = plantedAdapter(ADAPTER, 'wide', (made) =>
    withMember(made, 'read', (original) => (...args) => {
      const text = args[0];
      if (text instanceof Uint8Array) new TextDecoder('utf-8', { fatal: true }).decode(text);
      return original(...args);
    }),
  );

  it('asks a range of the octets about it the adapter gives, and of no case it admits not', () => {
    const planted = { ...HUB, adapter: decodingAll };
    expect(failed(planted)).toBeGreaterThan(0);
    // Each side is the adapter's: a read that decodes the octets before the range, or after it.
    const side = (of: (text: Uint8Array, from: number, to: number) => Uint8Array) =>
      plantedAdapter(ADAPTER, 'wide', (made) =>
        withMember(made, 'read', (original) => (...args) => {
          const [text, from, to] = args;
          if (text instanceof Uint8Array && typeof from === 'number' && typeof to === 'number') {
            new TextDecoder('utf-8', { fatal: true }).decode(of(text, from, to));
          }
          return original(...args);
        }),
      );
    expect(failed({ ...HUB, adapter: side((t, from) => t.subarray(0, from)) })).toBeGreaterThan(0);
    expect(failed({ ...HUB, adapter: side((t, _from, to) => t.subarray(to)) })).toBeGreaterThan(0);
    const { aroundOctets: _octets, ...plain } = WIDE;
    const unplanted = plantedAdapter(
      { ...ADAPTER, formats: { ...ADAPTER.formats, wide: plain } },
      'wide',
      (made) =>
        withMember(made, 'read', (original) => (...args) => {
          const text = args[0];
          if (text instanceof Uint8Array) new TextDecoder('utf-8', { fatal: true }).decode(text);
          return original(...args);
        }),
    );
    expect(failed({ ...HUB, adapter: unplanted })).toBe(0);
    const none = wideHub({ rangedCase: () => false });
    expect(rangedReadProof(none, none.adapter, 'wide')).toEqual([
      'read to its start, of a string',
      'read to its end, of a string',
      'read to its start, of octets',
      'read to its end, of octets',
    ]);
    expect(rangedReadProof(HUB, ADAPTER, 'wide')).toEqual([]);
  });

  it("asks each of the host's other forms of octets, by its name", () => {
    const planted = plantedAdapter(ADAPTER, 'wide', (made) =>
      withMember(made, 'read', (original) => (...args) => {
        if (Buffer.isBuffer(args[0])) throw new TypeError('no Buffer');
        return original(...args);
      }),
    );
    const lines = wides().flatMap((c) => judgeCase({ ...HUB, adapter: planted }, c));
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((line) => line.includes('(a Buffer)'))).toBe(true);
  });

  it('plants a read that takes one end at that end alone, and a ranged write of a text', () => {
    expect(rangedReadProof(HUB, ADAPTER, 'tenths')).toEqual([]);
    const notes = adapterNotes(HUB);
    expect(notes).toContain('tenths: readFrom takes from alone, and no to is planted');
    expect(notes).toContain('tenths: readTo takes to alone, and no from is planted');
    const fromStart = plantedIn(
      'tenths-reads.7',
      'writeString',
      (original) =>
        (...args) =>
          original(args[0], 0, args[2]),
    );
    expect(fromStart.join('\n')).toContain('writeString(a range of a string)');
    const toEnd = plantedIn(
      'tenths-reads.1',
      'writeString',
      (original) =>
        (...args) =>
          original(args[0], args[1]),
    );
    expect(toEnd.join('\n')).toContain('writeString(a range of a string)');
  });

  it("holds a factory to the package's exports, unless the format is the adapter's own", () => {
    const own = withTenths({ factory: 'ownTenths' }).adapter;
    expect(exportFaults(own, new Set())).toContain(
      'the reader asks ownTenths, which is no export of the package',
    );
    const unexported = withTenths({ factory: 'ownTenths', factoryExported: false }).adapter;
    expect(exportFaults(unexported, new Set()).join('\n')).not.toContain('ownTenths');
  });
});

describe('the faults of a README row and of a member, each by a plant of its own', () => {
  it('fault a bound of a run of digits of two reasons, and an entry of no member', () => {
    const hub = openHub(
      ADAPTER,
      join(
        hubOf(
          README.replace(
            '| `max_digits` | `tenths`, `wide` | `DIGIT` |',
            '| `max_digits` | `tenths`, `wide` | `DIGIT`, `EMPTY` |',
          ),
        ),
        'conformance',
        'cases',
      ),
    );
    expect('faults' in hub ? hub.faults.map((f) => f.fault) : []).toContain(
      'its bound of a run of digits max_digits names no one reason',
    );
    const reads = [...TENTHS.reads, { name: 'nothing', kind: 'raising' as const }];
    expect(memberFaults({ ...TENTHS, reads })).toContain(
      'tenthsFormat has no member nothing, which an entry asks',
    );
  });
});

describe('the round mutants, each turned into a test', () => {
  /** The toy's hub with the format `name` changed by `format`. */
  const withFormat = (name: string, format: Partial<FormatAdapter>): Hub => {
    const base = ADAPTER.formats[name];
    if (base === undefined) throw new Error(`no format ${name}`);
    return {
      ...HUB,
      adapter: { ...ADAPTER, formats: { ...ADAPTER.formats, [name]: { ...base, ...format } } },
    };
  };

  it("reads a limit's bound of each form, and no other", () => {
    expect(boundOf('1.5')).toBeUndefined();
    expect(boundOf('many')).toBeUndefined();
    expect(boundOf('1 to 2 to 3')).toBeUndefined();
    expect(boundOf('1 to x.5')).toBeUndefined();
    expect(boundOf('9 to 1')).toBeUndefined();
    expect(boundOf('2^8 - 1')).toEqual({ low: 255n, high: 255n });
    expect(boundOf('2^63 - 2')).toEqual({ low: 2n ** 63n - 2n, high: 2n ** 63n - 2n });
    expect(boundOf('-2^31 to 2^31 + 1,000')).toEqual({
      low: -(2n ** 31n),
      high: 2n ** 31n + 1000n,
    });
    expect(boundOf('2^8 - x')).toBeUndefined();
  });

  it('faults a name placed that the listing lacks, and one a table states', () => {
    const faults = (untabled: Readonly<Record<string, string>>) => {
      const hub = openHub({ ...ADAPTER, untabled }, CASES);
      return 'faults' in hub ? hub.faults.map((f) => f.fault) : [];
    };
    expect(faults({ 'option nope': 'The options' })).toContain(
      'the adapter places option nope under The options, and its listing has no such name',
    );
    expect(faults({ 'option max': 'The options' })).toContain(
      'the adapter places option max under The options, and a table of the README states it',
    );
  });

  it("notes a member called by its name, and a format's export held by identity", () => {
    const grammar = tagGrammar();
    const more = () => {
      recordedMember(grammar, 'isTag', 'abc');
      return [];
    };
    const c = byId('tags.1');
    expect(judgeCase(withFormat('tag', { more }), c)).toContain(
      "fault of the judge: it asked isTag, which the case's shape does not ask",
    );
    expect(judgeCase(withFormat('tag', { more, moreRequired: () => ['isTag'] }), c)).toEqual([]);
    const copied = withFormat('size', { make: () => ({ ...SIZE_FORMAT }) });
    expect(judgeCase(copied, byId('sizes.1'))).toContain(
      "the adapter's format of SIZE_FORMAT is not the package's export of that name",
    );
  });

  it('holds what the write of a text refuses with, and a case of octets of a format of none', () => {
    const leaking = plantedIn('tenths-reads.8', 'writeString', (original) => (...args) => {
      try {
        return original(...args);
      } catch (thrown) {
        if (thrown instanceof ToyError) thrown.message = `refused ${String(args[0])}`;
        throw thrown;
      }
    });
    expect(
      leaking.some(
        (line) => line.includes('writeString') && line.includes('outside printable ASCII'),
      ),
    ).toBe(true);
    const stringsAlone = withTenths({ readsOctets: false });
    expect(judgeCase(stringsAlone, byId('tenths-reads.24'))).toContain(
      'tenthsFormat reads no octets, and the case is of octets',
    );
  });

  it('faults each unasked member whose entry is of no format, no entry, or no case', () => {
    const run = newRun();
    const with_ = (why: { why: string; format: string; entry: string }) =>
      unaskedEntryFaults(
        {
          ...ADAPTER,
          formats: { ...ADAPTER.formats, tenths: { ...TENTHS, unasked: { isValid: why } } },
        },
        run,
      );
    expect(with_({ why: 'a', format: 'nope', entry: 'read' })).toEqual([
      "tenths's isValid is asked by read of nope, no format",
    ]);
    expect(with_({ why: 'a', format: 'tenths', entry: 'nope' })).toEqual([
      "tenths's isValid is asked by nope, no entry of tenths",
    ]);
    expect(with_({ why: 'a', format: 'tenths', entry: 'read' })).toEqual([
      "tenths's isValid is asked by read of tenths, of no case",
    ]);
  });

  it('names what the reader does not ask, line by line', () => {
    expect(adapterNotes(HUB)).toEqual([
      'tenths: of its 9 refusals asked again of the text altered, 2 are accepted so, and their messages are compared with none',
      "tenths: a caller's refusal keeps nothing the library handed it, and none is held",
      "tenths: the octets about a range are around's, as UTF-8, so a read that decodes all it is given is not found",
      "tenths: octets are asked as a Uint8Array alone, and no other form of the host's",
      "tenths: no value is read again for its constraints on the text, max_length (of the text, by the README's tables), min_length (of the text, by the README's tables)",
      'tenths: readFrom takes from alone, and no to is planted',
      'tenths: readTo takes to alone, and no from is planted',
      "tag: a caller's refusal keeps nothing the library handed it, and none is held",
      'tag: reads no octets',
      "tag: no value is read again for its constraints on the text, min_length (of the text, by the README's tables), max_length (of the text, by the README's tables)",
      "tag (tagGrammar): takes no caller's refusal",
      'tag (tagGrammar): reads no octets',
      "tag (tagGrammar): no value is read again for its constraints on the text, min_length (of the text, by the README's tables), max_length (of the text, by the README's tables)",
      "word: takes no caller's refusal",
      'wide: states it writes values, and no case holds one',
      "wide: reads again with the case's options and no figure of its own; a figure the README gives the read again is held to no adapter",
      "wide: a caller's refusal keeps nothing the library handed it, and none is held",
      "wide: no value is read again for its constraints on the text, max_length (of the text, by the README's tables)",
      'flag: states it writes values, and no case holds one',
      "flag: takes no caller's refusal",
      "size: the octets about a range are around's, as UTF-8, so a read that decodes all it is given is not found",
      "size: octets are asked as a Uint8Array alone, and no other form of the host's",
      "size: takes no caller's refusal",
      'size: reads no strings',
      "the export ToyError is set aside: the class of the library's refusals, which the adapter's refusal reads",
      'the export ToyOptionsError is set aside: the class of options refused, which optionsRefusal names',
      'tenths: min_length is stated by no case: no case of tenths is shorter than its least length',
      'wide: max_length is stated by no case: no case of wide is longer than its greatest length',
      "the refusal's field refused holds a frozen record of kind (one of its own names, syntax or constraint or limit or unwritable), name (a name), index (a figure), count (a figure), bound (a figure)",
      'the stack is read for one refusal a case, of the 33 cases that refuse',
      "the limit RANGE of tenths states one end, 2147483647: a negative case of it is held to the adapter's figure",
    ]);
    const more = withTenths({
      unasked: { isValid: 'a reason', why: { why: 'the same', format: 'tenths', entry: 'read' } },
      unwritten: () => undefined,
    });
    const notes = adapterNotes({
      ...more,
      adapter: { ...more.adapter, untabled: { 'option max': 'The options' } },
    });
    expect(notes).toEqual(
      expect.arrayContaining([
        'tenths: isValid is unasked: a reason',
        "tenths: why is unasked, asked by tenths's read: the same",
        'tenths: writes some values not, each counted',
        'the option max is named in prose alone, under The options',
      ]),
    );
  });

  it('fails a read of the right verdict and a wrong value that no comparison sees', () => {
    const reads = TENTHS.reads.map((e) =>
      e.name === 'tryRead' ? { ...e, answer: () => ({ n: 0 }), expected: () => ({ n: 0 }) } : e,
    );
    const blind = withTenths({ reads });
    expect(entryPointProof(blind, blind.adapter, 'tenths')).toContain(
      'tryRead, answering of the right verdict and wrongly',
    );
  });

  it("fails a refusal of options that is the library's refusal of a text", () => {
    const make: FormatAdapter['make'] = (options, caller) => {
      try {
        return TENTHS.make(options, caller);
      } catch (thrown) {
        if (thrown instanceof ToyOptionsError)
          throw new ToyError({ kind: 'syntax', name: 'EMPTY' });
        throw thrown;
      }
    };
    const loose = withTenths({ make, optionsRefusal: ToyError });
    const c = ALL.find((o) => o.format === 'tenths' && o.refused?.options === true);
    expect(optionsRefusalProof(loose, loose.adapter, 'tenths')).toEqual([
      `the library's refusal of a text, of ${c?.id ?? ''}`,
    ]);
  });

  it('names each length a format holds wrongly, and a format that cannot be made at the ceiling', () => {
    const wrong = withTenths({ heldLength: () => 7 });
    expect(lengthFaults(wrong, wrong.adapter, 'tenths')).toEqual([
      "tenths's standard format holds max_length 7, not 8",
      'tenths made at its ceiling holds max_length 7, not 64',
    ]);
    const make: FormatAdapter['make'] = (options, caller) => {
      if (options?.max_length === 64) throw new RangeError('no ceiling');
      return TENTHS.make(options, caller);
    };
    const low = withTenths({ make });
    expect(lengthFaults(low, low.adapter, 'tenths')).toEqual([
      'tenths made at its ceiling threw RangeError: no ceiling',
    ]);
  });
});

describe("the survivors of the round's mutants, each made a test", () => {
  it('holds a write again not asked of a value no write is asked of, and a format made for options refused', () => {
    const writes = (TENTHS.writes ?? []).map((entry) => ({ ...entry, args: () => undefined }));
    const held = withTenths({
      writes,
      moreRequired: () => [tenthsProfile.name],
      unwritten: () => 'the host holds no count of tenths',
    });
    expect(judgeCase(held, byId('tenths-reads.16'))).toEqual([]);
    const c = ALL.find((o) => o.format === 'tenths' && o.refused?.options === true);
    if (c === undefined) throw new Error('no case of options refused');
    const lax = withTenths({ make: (_options, caller) => TENTHS.make(undefined, caller) });
    expect(judgeCase(lax, c)).toContain(
      'tenthsFormat made a format, expected a refusal of the options',
    );
  });

  it("proves a refusal of options of a format of no raising read, and holds a bound's figures", () => {
    const quiet = withTenths({ reads: TENTHS.reads.filter((e) => e.kind !== 'raising') });
    expect(optionsRefusalProof(quiet, quiet.adapter, 'tenths')).toEqual([]);
    const bounded = {
      ...ADAPTER,
      refusalFields: { ...ADAPTER.refusalFields, bound: 'bound' as const },
    };
    const planted = plantedAdapter(bounded, 'tenths', (made) =>
      withMember(
        made,
        'read',
        refusingWith(() => ({ bound: { at: 'a' } })),
      ),
    );
    expect(judgeCase({ ...HUB, adapter: planted }, byId('tenths-reads.7')).join('\n')).toContain(
      'holds bound, a bound that holds a string',
    );
    // A bound of figures, nested and held twice, holds no string.
    const shared = { low: 1, high: 2n };
    const figures = plantedAdapter(bounded, 'tenths', (made) =>
      withMember(
        made,
        'read',
        refusingWith(() => ({ bound: { at: 5, ends: [shared, shared], flag: true } })),
      ),
    );
    expect(
      judgeCase({ ...HUB, adapter: figures }, byId('tenths-reads.7')).join('\n'),
    ).not.toContain('a bound that holds a string');
  });

  it('alters the last letter or digit after the index, and no text it cannot', () => {
    expect(alteredText('', undefined)).toBeUndefined();
    expect(alteredText('ab', 1)).toBeUndefined();
    expect(alteredText('ab', 0)).toBe('ac');
    expect(alteredText('a9', 0)).toBe('a0');
    expect(alteredText('a.', 0)).toBeUndefined();
  });
});

// ── the round of 2026-12-29 ────────────────────────────────────────────────────────────────

/** A member whose library refusal is `make` of the one its original throws and of the text. */
function refusingAs(make: (thrown: ToyError, text: string) => Error) {
  return (original: (...args: unknown[]) => unknown) =>
    (...args: unknown[]) => {
      try {
        return original(...args);
      } catch (thrown) {
        if (!(thrown instanceof ToyError) || thrown.caller !== undefined) throw thrown;
        const given = args[0];
        const text =
          typeof given === 'string' ? given : new TextDecoder().decode(given as Uint8Array);
        throw make(thrown, text);
      }
    };
}

/** The differences of `id` where tenths' read refuses as `make`, the adapter's fields `more`. */
function leaking(
  id: string,
  make: (thrown: ToyError, text: string) => Error,
  more: Adapter['refusalFields'] = {},
): string {
  const adapter = plantedAdapter(
    { ...ADAPTER, refusalFields: { ...ADAPTER.refusalFields, ...more } },
    'tenths',
    (made) => withMember(made, 'read', refusingAs(make)),
  );
  return judgeCase({ ...HUB, adapter }, byId(id)).join('\n');
}

/** The refusal `thrown` with a prototype of `members` over its own. */
function overPrototype(thrown: ToyError, members: PropertyDescriptorMap): ToyError {
  const proto = Object.create(Object.getPrototypeOf(thrown) as object, members) as object;
  return Object.setPrototypeOf(thrown, proto) as ToyError;
}

/** A refusal that keeps the text in a private field, behind a getter. */
class KeepingError extends ToyError {
  readonly #text: string;
  constructor(thrown: ToyError, text: string) {
    super(thrown.refused);
    this.#text = text;
  }

  get text(): string {
    return this.#text;
  }
}

/** A refusal that has a method of an argument, which the reader does not call. */
class QuotingError extends ToyError {
  quote(text: string): string {
    return `"${text}"`;
  }
}

/** The stack of `thrown` set to `stack`. */
function withStack(thrown: ToyError, stack: string): ToyError {
  Object.defineProperty(thrown, 'stack', { value: stack, configurable: true, writable: true });
  return thrown;
}

describe("a refusal's prototypes and stack, which hold nothing of the input", () => {
  it('fails an accessor or a method of no argument of a prototype the adapter lists not', () => {
    const getter = (t: string) => ({ text: { get: () => t } });
    expect(leaking('tenths-reads.7', (e, t) => overPrototype(e, getter(t)))).toContain(
      'holds the field text, which the adapter lists for no refusal',
    );
    expect(
      leaking('tenths-reads.7', (e, t) => overPrototype(e, { input: { value: () => t } })),
    ).toContain('holds the field input, which the adapter lists for no refusal');
    expect(leaking('tenths-reads.7', (e, t) => new KeepingError(e, t))).toContain(
      'holds the field text, which the adapter lists for no refusal',
    );
  });

  it('holds what an accessor or a method answers by the kind the adapter lists', () => {
    const getter = (t: string) => ({ text: { get: () => `at ${t}` } });
    expect(
      leaking('tenths-reads.8', (e, t) => overPrototype(e, getter(t)), { text: 'words' }),
    ).toContain('text holds the whole text');
    expect(
      leaking('tenths-reads.8', (e, t) => overPrototype(e, { input: { value: () => t } }), {
        input: 'figure',
      }),
    ).toContain('holds input of string, which is no figure');
    // Of fixed words, both pass.
    expect(
      leaking('tenths-reads.8', (e) => overPrototype(e, { text: { get: () => 'fixed' } }), {
        text: 'words',
      }),
    ).toBe('');
  });

  it('calls no method of an argument, and names it in the notes', () => {
    expect(leaking('tenths-reads.7', (e) => new QuotingError(e.refused))).toBe('');
    const adapter = plantedAdapter(ADAPTER, 'tenths', (made) =>
      withMember(
        made,
        'read',
        refusingAs((e) => new QuotingError(e.refused)),
      ),
    );
    expect(adapterNotes({ ...HUB, adapter })).toContain(
      "the refusal's method QuotingError.quote takes arguments, and is not called",
    );
    expect(adapterNotes(HUB).join('\n')).not.toContain('takes arguments');
  });

  it('fails a stack that is not the name and the message, then frames that hold nothing', () => {
    expect(leaking('tenths-reads.8', (e, t) => withStack(e, t))).toContain(
      'stack does not begin with its name and its message',
    );
    const head = (e: ToyError) => `${e.name}: ${e.message}`;
    expect(leaking('tenths-reads.8', (e, t) => withStack(e, `${head(e)}\n${t}`))).toContain(
      'stack holds a line that is no frame',
    );
    const framed = leaking('tenths-reads.8', (e, t) =>
      withStack(e, `${head(e)}\n    at x${t} (file:///x.js:1:2)`),
    );
    expect(framed).toContain('stack holds a character of the text outside printable ASCII');
    expect(framed).toContain('stack holds the whole text');
    // A frame's place holds what the checkout's path holds, and is not judged.
    expect(
      leaking('tenths-reads.8', (e, t) =>
        withStack(e, `${head(e)}\n    at read (file:///${t}:1:2)`),
      ),
    ).toBe('');
    // The text of names alone may be a name of the code, and its whole is not judged in a frame.
    expect(
      leaking('tenths-reads.14', (e, t) => withStack(e, `${head(e)}\n    at x.${t} (x.js:1:2)`)),
    ).toBe('');
    expect(leaking('tenths-reads.14', (e, t) => withStack(e, `${head(e)}\n${t}`))).toContain(
      'stack holds a line that is no frame',
    );
    expect(leaking('tenths-reads.8', (e) => withStack(e, head(e)))).toBe('');
    expect(leaking('tenths-reads.8', (e) => withStack(e, 7 as unknown as string))).toContain(
      'holds a stack of number',
    );
  });
});

describe("a refusal's field of a name and of words", () => {
  it('fails a name the README lists not, and words that hold the text', () => {
    expect(
      leaking('tenths-reads.14', (e, t) => Object.assign(e, { named: t }), { named: 'name' }),
    ).toContain('holds named, which is no name the README lists');
    expect(
      leaking('tenths-reads.14', (e) => Object.assign(e, { named: 'TRAILING' }), { named: 'name' }),
    ).toBe('');
    expect(
      leaking('tenths-reads.14', (e, t) => Object.assign(e, { note: `at ${t}` }), {
        note: 'words',
      }),
    ).toContain('note holds the whole text');
    expect(
      leaking('tenths-reads.8', (e, t) => Object.assign(e, { note: `at ${t.slice(-2)}` }), {
        note: 'words',
      }),
    ).toContain('note holds a character of the text outside printable ASCII');
    expect(
      leaking('tenths-reads.14', (e) => Object.assign(e, { note: 7 }), { note: 'words' }),
    ).toContain('holds note of number, which is no words');
  });
});

describe("a refusal's field of a record, and of the library's own names", () => {
  const violation = {
    violation: {
      record: { rule: { names: ['RULE_1', 'RULE_2'] }, index: 'figure', message: 'words' },
    },
  } as const;
  const holding = (id: string, held: (text: string) => unknown) =>
    leaking(id, (e, t) => Object.assign(e, { violation: held(t) }), violation);

  it('passes a frozen record of the fields stated, each held by its kind', () => {
    expect(
      holding('tenths-reads.14', () => Object.freeze({ rule: 'RULE_2', index: 2, message: 'no' })),
    ).toBe('');
    expect(holding('tenths-reads.14', () => undefined)).toBe('');
  });

  it('fails a record not frozen, a field beyond those stated, and a field off its kind', () => {
    expect(holding('tenths-reads.14', () => ({ rule: 'RULE_1' }))).toContain(
      'holds violation, a record that is not frozen',
    );
    expect(holding('tenths-reads.14', (t) => Object.freeze({ rule: 'RULE_1', text: t }))).toContain(
      'holds the field violation.text, which the adapter lists for no refusal',
    );
    expect(holding('tenths-reads.14', (t) => Object.freeze({ rule: t }))).toContain(
      'holds violation.rule, which is none of the names the adapter states of it',
    );
    expect(holding('tenths-reads.14', (t) => Object.freeze({ message: `at ${t}` }))).toContain(
      'violation.message holds the whole text',
    );
    expect(holding('tenths-reads.14', (t) => t)).toContain(
      'holds violation of string, which is no record',
    );
    expect(holding('tenths-reads.14', () => [1])).toContain(
      'holds violation of object, which is no record',
    );
  });

  it('names each in the notes', () => {
    const notes = adapterNotes({
      ...HUB,
      adapter: { ...ADAPTER, refusalFields: { ...ADAPTER.refusalFields, ...violation } },
    });
    expect(notes).toContain(
      "the refusal's field violation holds a frozen record of rule (one of its own names, " +
        'RULE_1 or RULE_2), index (a figure), message (a words)',
    );
  });
});

describe("a refusal's cause of another format", () => {
  it("is held to the names of every format, and the refusal to its own format's", () => {
    // wides.8 is refused for DIGIT at the letter, its cause tag's LETTER.
    const c = byId('wides.8');
    expect(c.input).toBe('1x');
    const read = (WIDE.make(undefined, false) as { read: (t: string) => unknown }).read;
    let thrown: unknown;
    try {
      read('1x');
    } catch (error) {
      thrown = error;
    }
    expect((thrown as Error).cause).toBeInstanceOf(ToyError);
    expect(judgeCase(HUB, c)).toEqual([]);
    const reasoned = (name: string) => (e: ToyError) =>
      Object.assign(e, { cause: new ToyError({ kind: 'syntax', name, index: 0 }) });
    // A cause of no format's reason.
    expect(leaking('tenths-reads.14', reasoned('NOPE'))).toContain(
      "tenthsFormat.read(string)'s cause's refusal holds refused.name, which is no name the README lists",
    );
    expect(leaking('tenths-reads.14', reasoned('LETTER'))).toBe('');
    // The refusal itself, of another format's reason.
    expect(
      leaking('tenths-reads.14', (e) => new ToyError({ ...e.refused, name: 'LETTER' })),
    ).toContain(
      "tenthsFormat.read(string)'s refusal holds refused.name, which is no name the README lists",
    );
  });
});

describe("a refusal's cause", () => {
  it("is admitted where it is the library's refusal, held as the refusal is, and in turn", () => {
    expect(
      leaking('tenths-reads.14', (e) => Object.assign(e, { cause: new Error('the host') })),
    ).toContain('holds a cause that is no refusal of the library');
    expect(leaking('tenths-reads.14', (e) => Object.assign(e, { cause: 'x' }))).toContain(
      'holds a cause that is no refusal of the library',
    );
    expect(leaking('tenths-reads.14', (e) => Object.assign(e, { cause: e }))).toContain(
      'holds a cause that is no refusal of the library',
    );
    const inner = (e: ToyError) => new ToyError(e.refused);
    expect(leaking('tenths-reads.14', (e) => Object.assign(e, { cause: inner(e) }))).toBe('');
    const leaky = (e: ToyError, t: string) =>
      Object.assign(new ToyError(e.refused), { message: `refused ${t}` });
    expect(
      leaking('tenths-reads.14', (e, t) => Object.assign(e, { cause: leaky(e, t) })),
    ).toContain("tenthsFormat.read(string)'s cause's refusal message holds the whole text");
    const chained = leaking('tenths-reads.14', (e, t) =>
      Object.assign(e, { cause: Object.assign(inner(e), { cause: leaky(e, t) }) }),
    );
    expect(chained).toContain(
      "tenthsFormat.read(string)'s cause's cause's refusal message holds the whole text",
    );
    // The cause's message is held to the cause of the refusal of the text altered.
    expect(
      leaking('tenths-reads.21', (e, t) =>
        Object.assign(e, {
          cause: Object.assign(inner(e), { message: `refused near ${t.slice(-1)}` }),
        }),
      ),
    ).toContain("cause's refusal message changes with the text where the refusal does not");
  });
});

describe('a library throw that is no refusal, listed as a difference', () => {
  it('fails, whatever the difference states, and a refusal of options listed differs', () => {
    const boom = plantedAdapter(ADAPTER, 'tenths', (made) =>
      withMember(made, 'read', () => () => {
        throw new Error('boom');
      }),
    );
    const differing = (planted: Adapter, id: string) => {
      const gives = judgeCase(opened(planted), byId(id));
      expect(gives.length).toBeGreaterThan(0);
      const hub = opened({ ...planted, differences: { [id]: { why: 'the issue', gives } } });
      const file = hub.suite.files.find((f) => f.cases.some((c) => c.id === id));
      if (file === undefined) throw new Error(`no file of ${id}`);
      const run = newRun();
      const said = judgeFile(hub, file, judgedCases(hub, file, run), run);
      return { said: said.filter((line) => line.startsWith(`${id}: `)), run };
    };
    const thrown = differing(boom, 'tenths-reads.1');
    expect(thrown.said.join('\n')).toContain(
      'ends abnormally, or throws what is no refusal, which is never a difference',
    );
    expect(thrown.run.differing).toBe(0);
    // A library refusal of another reason is an answer a case states, and may be listed.
    const other = plantedAdapter(ADAPTER, 'tenths', (made) =>
      withMember(made, 'read', () => () => {
        throw new ToyError({ kind: 'syntax', name: 'DIGIT', index: 0 });
      }),
    );
    expect(differing(other, 'tenths-reads.1').run.differing).toBe(1);
    // So is a refusal of options of a case that makes a format.
    const refusing: Adapter = {
      ...ADAPTER,
      formats: {
        ...ADAPTER.formats,
        tenths: {
          ...TENTHS,
          make: (options, caller) => {
            if (options?.max_length === undefined) throw new ToyOptionsError('planted');
            return TENTHS.make(options, caller);
          },
        },
      },
    };
    const options = differing(refusing, 'tenths-reads.1');
    expect(judgeCase(opened(refusing), byId('tenths-reads.1')).join('\n')).toContain(
      'tenthsFormat refused the options: ToyOptionsError: planted, and the case makes a format',
    );
    expect(options.run.differing).toBe(1);
  });
});

describe('the checks of round 2 that no plant held', () => {
  it('fails a text written that reads back refused', () => {
    // `7.5` is written `7`, which the read back alone reads.
    const c = byId('tenths-reads.2');
    const said = plantedIn('tenths-reads.2', 'read', (original) => (...args: unknown[]) => {
      if (args[0] === c.written) throw new ToyError({ kind: 'syntax', name: 'DIGIT', index: 0 });
      return original(...args);
    });
    expect(said.join('\n')).toContain('the text written was read back: refused with');
  });

  it("finds the ranged write of a text that the ranged proof's plant does not move", () => {
    // About no text, a range is the whole: no plant of a range differs, and each is named.
    const bare = withTenths({ around: { before: '', after: '' } });
    expect(rangedReadProof(bare, bare.adapter, 'tenths')).toContain(
      'writeString to its start, of a string',
    );
  });

  it("finds an options refusal whose class is Error, which the proof's plant of Error is", () => {
    const loose = withTenths({
      optionsRefusal: Error,
      make: (options, caller) => {
        try {
          return TENTHS.make(options, caller);
        } catch (thrown) {
          if (thrown instanceof ToyOptionsError) throw new Error('refused', { cause: thrown });
          throw thrown;
        }
      },
    });
    expect(optionsRefusalProof(loose, loose.adapter, 'tenths')).toEqual([
      'an Error, of tenths-reads.26',
    ]);
  });
});

describe("a limit's end, of a bound of two ends", () => {
  const twoEnds = README.replace('| 2^31 - 1 |', '| -2^31 to 2^31 - 1 |');
  it("is the sign's where the adapter states none, and either end the adapter states", () => {
    const root = hubOf(twoEnds);
    const seen: HubCase[] = [];
    const at = (figures: readonly (number | bigint)[]) => {
      const adapter: Adapter = {
        ...ADAPTER,
        limitBounds: (_format, _limit, _negative, c) => {
          seen.push(c);
          return figures;
        },
      };
      const hub = opened(adapter, join(root, 'conformance', 'cases'));
      const c = byId('tenths-reads.21');
      return c.refused === undefined ? undefined : readExpected(hub, c, c.refused);
    };
    expect(at([])).toMatchObject({ bounds: [2n ** 31n - 1n, LIMIT] });
    expect(seen.at(-1)?.id).toBe('tenths-reads.21');
    expect(at([-(2n ** 31n)])).toMatchObject({ bounds: [-(2n ** 31n)] });
    expect(at([LIMIT])).toMatchObject({ bounds: [LIMIT] });
    expect(at([LIMIT - 1])).toMatchObject({ bounds: [] });
    // Of a bound of one end, the figure must be that end.
    const one = opened({ ...ADAPTER, limitBounds: () => [-(2n ** 31n)] });
    const c = byId('tenths-reads.21');
    if (c.refused !== undefined)
      expect(readExpected(one, c, c.refused)).toMatchObject({ bounds: [] });
  });
});

describe('an object of the format that writes nothing, in the proofs', () => {
  it('judges no value case, as the run does', () => {
    const { writes: _writes, writeText: _text, ...none } = TENTHS;
    const hub = { ...withTenths({}), writeless: true };
    const alone = {
      ...hub,
      adapter: { ...hub.adapter, formats: { ...hub.adapter.formats, tenths: none } },
    };
    expect(judgeCase(alone, byId('tenths-writes.1'))).toEqual([]);
  });
});

describe('an export of the name of the write that calls it', () => {
  it('is tallied once, and is no fault', () => {
    const judged = (fa: FormatAdapter) => {
      const hub = opened({ ...ADAPTER, formats: { ...ADAPTER.formats, flag: fa } });
      const file = hub.suite.files.find((f) => f.name === 'flags.json');
      if (file === undefined) throw new Error('no file flags.json');
      const run = newRun();
      const said = judgeFile(hub, file, judgedCases(hub, file, run), run);
      return { said, asked: run.asked };
    };
    // The toy's flag writes by `writeFlag`, its export's own name; this one by `write`.
    const renamed: FormatAdapter = {
      ...FLAG,
      make: (options, caller) => ({
        ...FLAG.make(options, caller),
        write: (held: boolean) => recorded(writeFlag, held),
      }),
      writes: (FLAG.writes ?? []).map((entry) => ({ ...entry, name: 'write' })),
    };
    const own = judged(FLAG);
    const other = judged(renamed);
    expect([own.said, other.said]).toEqual([[], []]);
    expect(other.asked.get('write')).toBeGreaterThan(0);
    expect(own.asked.get('writeFlag')).toBe(other.asked.get('write'));
    expect(other.asked.get('writeFlag')).toBe(other.asked.get('write'));
  });
});

describe("the README's tables, of a constraint on the text or on the value", () => {
  it('fault a listing that places a constraint on the other', () => {
    expect(statedOnFaults(HUB)).toEqual([]);
    const placed = withTenths({
      listing: { ...TENTHS.listing, valueLengths: ['max_length'] },
    });
    expect(statedOnFaults(opened(placed.adapter))).toEqual([
      "tenths's listing places max_length on the value, which the README's tables state of the text",
    ]);
  });
});

describe('the round of 2026-12-29, the nits', () => {
  it('fails a format made past its ceiling that makes a format, or refuses it otherwise', () => {
    const lax = withTenths({
      make: (options, caller) =>
        TENTHS.make(options?.max_length === 65 ? { ...options, max_length: 64 } : options, caller),
    });
    expect(lengthFaults(lax, lax.adapter, 'tenths')).toEqual([
      'tenths made past its ceiling, at 65, makes a format',
    ]);
    const odd = withTenths({
      make: (options, caller) => {
        if (options?.max_length === 65) throw new TypeError('odd');
        return TENTHS.make(options, caller);
      },
    });
    expect(lengthFaults(odd, odd.adapter, 'tenths')).toEqual([
      'tenths made past its ceiling threw TypeError: odd, no refusal of options',
    ]);
  });

  it("faults an unasked member asked by another format's entry", () => {
    const run = newRun();
    expect(
      unaskedEntryFaults(
        {
          ...ADAPTER,
          formats: {
            ...ADAPTER.formats,
            tenths: { ...TENTHS, unasked: { isValid: { why: 'a', format: 'tag', entry: 'read' } } },
          },
        },
        run,
      ),
    ).toEqual([
      "tenths's isValid is asked by read of tag, another format's entry, which asks no question of this format's",
    ]);
  });

  it('notes a range asked of some texts alone, and a read again of no figure', () => {
    const some = withTenths({ rangedCase: (c) => c.id.endsWith('.1') });
    const texts = ALL.filter((c) => c.format === 'tenths' && (c.input ?? c.octets) !== undefined);
    expect(adapterNotes(some)).toContain(
      `tenths: a range is asked of 1 of its ${String(texts.length)} texts`,
    );
    const { readAgain: _again, ...none } = TENTHS;
    const unset = {
      ...HUB,
      adapter: { ...ADAPTER, formats: { ...ADAPTER.formats, tenths: none } },
    };
    expect(adapterNotes(unset)).toContain(
      "tenths: reads again with the case's options and no figure of its own; a figure the README gives the read again is held to no adapter",
    );
  });

  it('notes the refusals whose text altered is accepted', () => {
    // A read that accepts every text no case states, as the text altered is.
    const stated = new Set(ALL.flatMap((c) => (c.input === undefined ? [] : [c.input])));
    const lax = withTenths({
      make: (options, caller) =>
        withMember(
          TENTHS.make(options, caller),
          'read',
          (original) =>
            (...args) =>
              typeof args[0] === 'string' && !stated.has(args[0]) ? { n: 1 } : original(...args),
        ),
    });
    const accepted = (hub: Hub) =>
      Number(
        /tenths: of its \d+ refusals asked again of the text altered, (\d+) are accepted so/u.exec(
          adapterNotes(hub).join('\n'),
        )?.[1] ?? 0,
      );
    expect(accepted(HUB)).toBe(2);
    expect(accepted(lax)).toBe(9);
  });
});

describe("a refusal's fields planted, of a format that reads no text", () => {
  it('plants none in a case of the empty text, which no read is asked', () => {
    const blank = { id: 'blanks.1', format: 'flag', input: '', refused: { reason: 'WORD' } };
    const adapter: Adapter = {
      ...ADAPTER,
      formats: {
        ...ADAPTER.formats,
        flag: {
          ...FLAG,
          listing: { ...FLAG.listing, readsText: false },
          more: () => [],
          moreRequired: () => [],
        },
      },
    };
    const root = hubOf(README, { ...FAMILIES, flags: [], blanks: [blank] });
    const hub = openHub(adapter, join(root, 'conformance', 'cases'));
    if ('faults' in hub) throw new Error(hub.faults.map((f) => f.fault).join('; '));
    expect(refusalFieldsProof(hub, adapter, 'flag')).toEqual([]);
  });
});

describe('a format that reads no text, of a case of the empty text', () => {
  const blank = { id: 'blanks.1', format: 'flag', input: '', accepted: true, written: 'on' };
  const textless = (more: Partial<FormatAdapter>) => {
    const root = hubOf(README, { ...FAMILIES, blanks: [blank] });
    const adapter = {
      ...ADAPTER,
      formats: {
        ...ADAPTER.formats,
        flag: { ...FLAG, listing: { ...FLAG.listing, readsText: false }, ...more },
      },
    };
    const hub = openHub(adapter, join(root, 'conformance', 'cases'));
    if ('faults' in hub) throw new Error(hub.faults.map((f) => f.fault).join('; '));
    const c = hub.suite.files.flatMap((file) => file.cases).find((one) => one.id === 'blanks.1');
    if (c === undefined) throw new Error('no case blanks.1');
    return { hub, c };
  };

  it('admits it, asks no read of it, and leaves it to the adapter to judge', () => {
    const throwing = (made: object) =>
      withMember(made, 'read', () => () => {
        throw new Error('read');
      });
    const { hub, c } = textless({
      make: (options, caller) => throwing(FLAG.make(options, caller)),
      more: () => [],
      moreRequired: () => [],
    });
    expect(judgeCase(hub, c)).toEqual([]);
    // A text of a format that reads none is still a fault of the suite.
    const flags = hub.suite.files.find((f) => f.name === 'flags.json');
    expect((flags?.faults ?? []).map((f) => f.fault).join('\n')).toContain(
      'holds input, and flag reads no text',
    );
    const judged = textless({
      more: (one) => (one.accepted === true ? ['the name differs'] : []),
      moreRequired: () => [],
    });
    expect(judgeCase(judged.hub, judged.c)).toEqual(['the name differs']);
    const none = textless({ moreRequired: () => [] });
    expect(judgeCase(none.hub, none.c)).toContain(
      'flagFormat reads no text, and the adapter has no more to judge the case',
    );
    expect(adapterNotes(none.hub)).toContain(
      "flag: reads no text; a case of the empty text is judged by the adapter's more alone, " +
        "and no refusal's field is planted in it",
    );
  });
});

describe('a library that takes no options', () => {
  it('may state no optionsRefusal, where no format states an option', () => {
    const { optionsRefusal: _refusal, ...bare } = TENTHS;
    const hub = withTenths({});
    const unset = {
      ...hub,
      adapter: { ...hub.adapter, formats: { ...hub.adapter.formats, tenths: bare } },
    };
    expect(adapterFaults(unset.adapter)).toContain(
      'tenths states no optionsRefusal, and the listing states options',
    );
    expect(judgeCase(unset, byId('tenths-reads.26'))).toContain(
      'tenthsFormat states no optionsRefusal, and the case refuses its options',
    );
    expect(adapterNotes(unset)).toContain('tenths: takes no options');
    const { optionsRefusal: _size, ...sizeless } = SIZE;
    expect(adapterFaults({ ...ADAPTER, formats: { size: sizeless } }).join('\n')).not.toContain(
      'optionsRefusal',
    );
  });
});

describe('options refused by an export in place of the factory', () => {
  it('asks that export, held to be called through recorded', () => {
    const c = byId('tenths-reads.26');
    const by = withTenths({ optionsRefusedBy: 'tenthsProfile' });
    expect(judgeCase(by, c)).toEqual([]);
    expect(optionsRefusalProof(by, by.adapter, 'tenths')).toEqual([]);
    expect(judgeCase(by, byId('tenths-reads.1'))).toEqual([]);
    const other = withTenths({ optionsRefusedBy: 'tenthsOf' });
    expect(judgeCase(other, c)).toContain(
      'the adapter refused the options without calling tenthsOf through recorded',
    );
  });
});

describe('a name the listing gives a format, which no case of it states', () => {
  it('is a fault, unless uncased names it with why, which is held both ways', () => {
    expect(uncasedFaults(HUB)).toEqual([]);
    const without = { ...HUB, adapter: { ...ADAPTER, uncased: {} } };
    expect(uncasedFaults(without)).toEqual([
      "tenths's listing gives min_length, which no case of tenths states",
      "wide's listing gives max_length, which no case of wide states",
    ]);
    const wrong = {
      ...HUB,
      adapter: {
        ...ADAPTER,
        uncased: {
          ...ADAPTER.uncased,
          tag: { LETTER: 'a', NOPE: 'b' },
          none: { X: 'c' },
        },
      },
    };
    expect(uncasedFaults(wrong)).toEqual([
      "tag's uncased LETTER is stated by a case of tag",
      "tag's uncased NOPE is not in its listing",
      'the uncased none is no format',
    ]);
  });
});

describe("what a write's caller refusal was handed", () => {
  const handing = (handed: NonNullable<PortRefusal['handed']>) => (thrown: unknown) => {
    const port = TENTHS.refusal(thrown);
    return port?.caller === 'write' ? { ...port, handed } : port;
  };

  it('holds the format of a write of a value, and the text of a write of a text', () => {
    expect(
      judgeCase(withTenths({ refusal: handing({ format: {} }) }), byId('tenths-writes.2')).join(
        '\n',
      ),
    ).toContain('the caller refusal was handed another format');
    expect(
      judgeCase(withTenths({ refusal: handing({ text: 'other' }) }), byId('tenths-reads.7')).join(
        '\n',
      ),
    ).toContain('the caller refusal was handed another text');
    expect(
      judgeCase(withTenths({ refusal: handing({ from: 99 }) }), byId('tenths-reads.7')).join('\n'),
    ).toContain('the caller refusal was handed another from');
  });
});

describe('a standard made over an export, and a factory of two exports', () => {
  it('holds the export a standard is made over, and names it', () => {
    const over = { ...PACKAGE.TENTHS };
    const standard = { name: 'TENTHS (a view)', format: over, of: 'TENTHS' };
    const hub = withTenths({ standard });
    expect(judgeCase(hub, byId('tenths-reads.1'))).toEqual([]);
    expect(exportFaults(hub.adapter, new Set()).join('\n')).not.toContain('TENTHS');
    expect(adapterNotes(hub)).toContain(
      'tenths: its standard, TENTHS (a view), is made over the export TENTHS',
    );
    const none = withTenths({ standard: { ...standard, of: 'NOPE' } });
    expect(exportFaults(none.adapter, new Set())).toContain(
      'TENTHS (a view) is made over NOPE, which is no export of the package',
    );
  });

  it('holds a format made through one of the exports a factory names', () => {
    const two = withTenths({
      factory: 'the tenths',
      // Two exports, of which making a format calls one.
      factoryExports: [tenthsFormat.name, tagFormat.name],
    });
    expect(judgeCase(two, byId('tenths-reads.1'))).toEqual([]);
    expect(judgeCase(two, byId('tenths-reads.26'))).toEqual([]);
    expect(exportFaults(two.adapter, new Set()).join('\n')).not.toContain('the tenths');
    const none = withTenths({
      factory: 'the tenths',
      factoryExports: [tenthsFormat.name],
      make: () => tenthsFormat(),
    });
    expect(judgeCase(none, byId('tenths-reads.1'))).toContain(
      'the adapter made a format of the tenths without calling tenthsFormat',
    );
  });
});

describe('an unasked member asked by a check or a write of a text', () => {
  it('resolves the entry', () => {
    const run = newRun();
    for (const file of HUB.suite.files) judgeFile(HUB, file, judgedCases(HUB, file, run), run);
    for (const entry of ['isWritable', 'writeString', 'isWritableString']) {
      const faults = unaskedEntryFaults(
        {
          ...ADAPTER,
          formats: {
            ...ADAPTER.formats,
            tenths: { ...TENTHS, unasked: { other: { why: 'a', format: 'tenths', entry } } },
          },
        },
        run,
      );
      expect(faults.join('\n')).not.toContain('no entry of tenths');
    }
  });
});

describe("a difference that states the port's answer", () => {
  it('judges the case again with that answer, as a stated answer is', () => {
    // A port whose every format bounds its run of digits to one: `123456789` is refused at 1.
    const capped: Adapter = {
      ...ADAPTER,
      formats: {
        ...ADAPTER.formats,
        tenths: {
          ...TENTHS,
          make: (options, caller) => TENTHS.make({ ...options, max_digits: 1 }, caller),
        },
      },
    };
    const id = 'tenths-reads.23';
    const running = (gives: DifferenceFound['gives'], planted: Adapter = capped) => {
      const hub = opened({ ...planted, differences: { [id]: { why: 'the issue', gives } } });
      const file = hub.suite.files.find((f) => f.cases.some((c) => c.id === id));
      if (file === undefined) throw new Error(`no file of ${id}`);
      const run = newRun();
      const said = judgeFile(hub, file, judgedCases(hub, file, run), run);
      return { said: said.filter((l) => l.startsWith(`${id}: `)).join('\n'), run };
    };
    const held = running({ refused: { reason: 'DIGIT', index: 1 } });
    expect([held.said, held.run.differing]).toEqual(['', 1]);
    // Another answer than the port's fails, as a case of it would.
    const other = running({ refused: { reason: 'DIGIT', index: 2 } });
    expect(other.said).toContain('differs from the answer its difference states');
    expect(other.run.differing).toBe(0);
    expect(running({ accepted: { n: 1 }, written: '1' }).said).toContain(
      'differs from the answer its difference states',
    );
    expect(running({ accepted: { n: 1 }, refused: { reason: 'DIGIT', index: 1 } }).said).toContain(
      'states no one answer of a case',
    );
    expect(running({ refused: { reason: 'DIGIT', index: 1 } }, ADAPTER).said).toContain(
      'holds, and is listed as a difference',
    );
    // A value's write alone may be stated of a case of a value, and of no other.
    expect(restatedCase(byId(id), { written: '7' })).toBe(
      'states no one answer of a case: refused alone, or accepted, or written',
    );
    expect(restatedCase(byId('tenths-writes.1'), { written: '7' })).toMatchObject({
      written: '7',
      value: { n: 42 },
    });
  });
});

describe('the round of 2026-12-29, what its mutants found', () => {
  it("reads a cause's stack, and a refusal's stack once a case", () => {
    const inner = (e: ToyError) => new ToyError(e.refused);
    const framed = (e: ToyError) => {
      const cause = inner(e);
      return Object.assign(cause, { stack: `${cause.name}: ${cause.message}\nno frame` });
    };
    expect(leaking('tenths-reads.14', (e) => Object.assign(e, { cause: framed(e) }))).toContain(
      "tenthsFormat.read(string)'s cause's refusal stack holds a line that is no frame",
    );
    let reads = 0;
    const counted = (e: ToyError) => {
      const stack = e.stack;
      return Object.defineProperty(e, 'stack', {
        get: () => {
          reads++;
          return stack;
        },
      });
    };
    expect(leaking('tenths-reads.14', counted)).toBe('');
    expect(reads).toBe(1);
  });

  it('compares no message where the text altered is refused at another index', () => {
    // The refusal of the text altered points elsewhere, and its message with it.
    const moving = (e: ToyError, t: string) => {
      const index = e.refused.index ?? 0;
      const at = t.includes('3000000000') ? index : index + 1;
      return Object.assign(new ToyError({ ...e.refused, index: at }), {
        message: `refused at ${String(at)}`,
      });
    };
    expect(leaking('tenths-reads.21', moving)).toBe('');
  });

  it('tallies no read of the text altered', () => {
    // A read that calls a function of the package through recorded, which a read of the text
    // altered would note.
    function readHelper(): void {
      // Nothing: it is noted.
    }
    const adapter = plantedAdapter(ADAPTER, 'tenths', (made) =>
      withMember(made, 'read', (original) => (...args: unknown[]) => {
        recorded(readHelper);
        return original(...args);
      }),
    );
    const hub = { ...HUB, adapter };
    const counts = (id: string) => {
      const file = hub.suite.files.find((f) => f.cases.some((c) => c.id === id));
      if (file === undefined) throw new Error(`no file of ${id}`);
      const one = { ...file, cases: file.cases.filter((c) => c.id === id) };
      const run = newRun();
      judgeFile(hub, one, judgedCases(hub, one, run), run);
      const reads = [...run.asked]
        .filter(([name]) => name.startsWith('read('))
        .reduce((sum, [, n]) => sum + n, 0);
      return [reads, run.asked.get('readHelper')];
    };
    // tenths-reads.21 is refused and asked again of its text altered; tenths-reads.5 is refused
    // at its last character, which leaves nothing to alter.
    expect(counts('tenths-reads.21')).toEqual([10, 10]);
    expect(counts('tenths-reads.5')).toEqual([15, 15]);
  });

  it('names the export optionsRefusedBy names, and not the factory', () => {
    const lax = withTenths({
      optionsRefusedBy: 'tenthsProfile',
      make: () => tenthsFormat({ ...recorded(tenthsProfile) }),
    });
    expect(judgeCase(lax, byId('tenths-reads.26'))).toContain(
      'tenthsProfile made a format, expected a refusal of the options',
    );
  });

  it("holds the text and the range a write of a text hands its caller's refusal", () => {
    const given = new WeakMap<object, readonly unknown[]>();
    const planted = plantedAdapter(ADAPTER, 'tenths', (made) =>
      withMember(made, 'writeString', (original) => (...args: unknown[]) => {
        try {
          return original(...args);
        } catch (thrown) {
          if (typeof thrown === 'object' && thrown !== null) given.set(thrown, args);
          throw thrown;
        }
      }),
    );
    const handing = (shift: number) => (thrown: unknown) => {
      const port = TENTHS.refusal(thrown);
      const args = typeof thrown === 'object' && thrown !== null ? given.get(thrown) : undefined;
      if (port?.caller !== 'write' || args === undefined) return port;
      const text = String(args[0]);
      const from = args.length > 1 ? Number(args[1]) : 0;
      const to = args.length > 1 ? Number(args[2]) : text.length;
      return { ...port, handed: { text, from: from + shift, to } };
    };
    const judged = (shift: number) => {
      const fa = planted.formats.tenths;
      if (fa === undefined) throw new Error('no tenths');
      const adapter = {
        ...planted,
        formats: { ...planted.formats, tenths: { ...fa, refusal: handing(shift) } },
      };
      return judgeCase({ ...HUB, adapter }, byId('tenths-reads.7')).join('\n');
    };
    expect(judged(0)).not.toContain('handed another');
    expect(judged(1)).toContain('the caller refusal was handed another from');
  });

  it('says a pin is not checked where none is stated and none is required', () => {
    const root = hubOf();
    rmSync(join(root, 'PIN'));
    const hub = opened(ADAPTER, join(root, 'conformance', 'cases'));
    try {
      // An empty setting is an unset one.
      vi.stubEnv(REQUIRE, '');
      expect(reportLine(hub, newRun(), 0)).toContain('at no stated commit, pin not checked');
      vi.stubEnv(REQUIRE, '1');
      expect(reportLine(hub, newRun(), 0)).toContain('at no stated commit: ');
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('states a constraint of the text by a heading of the text', () => {
    const rows =
      '| `max_length`, `min_length` | `tenths`, `tag` | a text of that length |\n' +
      '| `max_length` | `wide` | a text of that length |\n';
    if (!README.includes(rows)) throw new Error('the README has no rows of a length');
    const moved =
      README.replace(rows, '') +
      '\n## The bounds of a text\n\n| Option | Of | Admits |\n|---|---|---|\n' +
      rows.replaceAll('a text of that length', 'that length');
    const placed = withTenths({ listing: { ...TENTHS.listing, valueLengths: ['max_length'] } });
    const hub = opened(placed.adapter, join(hubOf(moved), 'conformance', 'cases'));
    expect(statedOnFaults(hub)).toEqual([
      "tenths's listing places max_length on the value, which the README's tables state of the text",
    ]);
  });
});

describe('a spelling out of bounds, written by the format with each bound it breaks lifted', () => {
  /** The wide format, whose write made with `max_length` at 64 answers as `planted` does. */
  const atCeilingWrite = (planted: (held: { readonly digits: string }) => string) =>
    plantedAdapter(ADAPTER, 'wide', (made) =>
      Reflect.get(made, 'maxLength') === 64
        ? withMember(
            made,
            'write',
            (original) => (held: unknown) =>
              planted(held as { readonly digits: string }) || original(held),
          )
        : made,
    );
  const wrong = atCeilingWrite((held) => (held.digits.endsWith('000') ? `${held.digits}0` : ''));

  it('asks the write at the ceiling where max_length holds by its default', () => {
    const c = byId('wides.3');
    expect(c.options).toBeUndefined();
    expect(requiredOf(HUB, c)).toContain('read back');
    expect(judgeCase({ ...HUB, adapter: wrong }, c).join('\n')).toContain('wrote "99999990000"');
  });

  it('lifts every bound written breaks', () => {
    const c = byId('wides.4');
    expect(spellingOutOfBounds(HUB, c)?.broken).toEqual([
      { bound: 'max_length', set: true },
      { bound: 'max_digits', set: true },
    ]);
    expect(liftedOptions(HUB, c, spellingOutOfBounds(HUB, c) ?? { bound: '', set: false })).toEqual(
      { max_length: 64 },
    );
    expect(judgeCase({ ...HUB, adapter: wrong }, c).join('\n')).toContain('wrote "990000"');
  });

  it('lifts no bound of a text written past the ceiling', () => {
    const c = byId('wides.6');
    const spelling = spellingOutOfBounds(HUB, c);
    expect(spelling?.pastCeiling).toBe(true);
    expect(spelling === undefined ? 'none' : liftedOptions(HUB, c, spelling)).toBeUndefined();
  });

  it('asks the refused write alone where the README states no ceiling for the options', () => {
    const readme = README.replace('| `wide` | 8 | 64 |', '| `wide`, with `max` | 8 | 64 |');
    const hub = opened(ADAPTER, join(hubOf(readme), 'conformance', 'cases'));
    // wides.2 sets max_length, and not max: its bound is known, and no ceiling is stated.
    const c = byId('wides.2');
    expect(judgeCase({ ...HUB, adapter: wrong }, c).join('\n')).toContain('wrote "99999990000"');
    const spelling = spellingOutOfBounds(hub, c);
    expect(spelling?.bound).toBe('max_length');
    expect(spelling === undefined ? 'none' : liftedOptions(hub, c, spelling)).toBeUndefined();
    expect(requiredOf(hub, c)).not.toContain('read back');
    expect(judgeCase({ ...hub, adapter: wrong }, c)).toEqual([]);
  });
});

describe("a factory called outside the making of the case's format", () => {
  it('is noted as any export is, so that moreRequired may require it', () => {
    const required = (c: HubCase) => [tenthsFormat.name, ...(TENTHS.moreRequired?.(c) ?? [])];
    const calls = withTenths({
      more: () => {
        recorded(tenthsFormat);
        return [];
      },
      moreRequired: required,
    });
    expect(judgeCase(calls, byId('tenths-reads.1'))).toEqual([]);
    // The making of the case's format alone notes no factory.
    const none = withTenths({ moreRequired: required });
    expect(judgeCase(none, byId('tenths-reads.1')).join('\n')).toContain(
      'it asked no tenthsFormat',
    );
    // A factory of those listed in place of one is noted the same.
    const listed = withTenths({
      factory: 'the tenths',
      factoryExports: [tenthsFormat.name, tagFormat.name],
      more: () => {
        recorded(tagFormat);
        return [];
      },
      moreRequired: (c) => [tagFormat.name, ...(TENTHS.moreRequired?.(c) ?? [])],
    });
    expect(judgeCase(listed, byId('tenths-reads.1'))).toEqual([]);
  });
});

describe("a write's refusal of a value", () => {
  /** The adapter, `format`'s writes that refuse rethrowing their refusal as `change` makes it. */
  const rewriting = (
    format: string,
    members: readonly string[],
    change: (thrown: ToyError, args: readonly unknown[]) => Error,
  ) =>
    plantedAdapter(ADAPTER, format, (made) =>
      members.reduce<object>(
        (each, member) =>
          withMember(each, member, (original) => (...args: unknown[]) => {
            try {
              return original(...args);
            } catch (thrown) {
              if (thrown instanceof ToyError && thrown.caller === undefined) {
                throw change(thrown, args);
              }
              throw thrown;
            }
          }),
        made,
      ),
    );
  const TENTHS_WRITES_OF = ['write', 'writeParts', 'appendTo', 'encodeInto'];
  const judged = (adapter: Adapter, id: string, hub: Hub = HUB) =>
    judgeCase({ ...hub, adapter }, byId(id, hub)).join('\n');

  it('holds no field the adapter does not list', () => {
    const field = rewriting('tenths', TENTHS_WRITES_OF, (e, args) =>
      Object.defineProperty(e, 'value', { value: JSON.stringify(args[0]), enumerable: true }),
    );
    expect(judged(field, 'tenths-writes.2')).toContain(
      "tenthsFormat.write's refusal holds the field value, which the adapter lists for no refusal",
    );
  });

  it("holds no cause of the host's", () => {
    const caused = rewriting('tenths', TENTHS_WRITES_OF, (e) =>
      Object.defineProperty(e, 'cause', { value: new Error('x') }),
    );
    expect(judged(caused, 'tenths-writes.2')).toContain(
      "tenthsFormat.write's refusal holds a cause that is no refusal of the library",
    );
  });

  it('has its stack read where it is the first refusal of its case', () => {
    const stacked = rewriting('tenths', TENTHS_WRITES_OF, (e) =>
      Object.defineProperty(e, 'stack', { value: `${e.name}: ${e.message}\nno frame` }),
    );
    expect(judged(stacked, 'tenths-writes.2')).toContain(
      "tenthsFormat.write's refusal stack holds a line that is no frame",
    );
  });

  it('holds in its message no text it would have written', () => {
    // tenths-reads.13 reads 5k under max_digits 2: its write of 5000 is refused for DIGIT.
    const c = byId('tenths-reads.13');
    expect([c.input, c.written]).toEqual(['5k', '5000']);
    const told = rewriting('tenths', TENTHS_WRITES_OF, (e, args) =>
      Object.assign(e, { message: `cannot write ${String((args[0] as { n: number }).n)}` }),
    );
    expect(judged(told, 'tenths-reads.13')).toContain(
      "tenthsFormat.write's refusal message holds the text written",
    );
  });

  it('holds in its message no string of the value', () => {
    // A tag is written by its text: abC is refused for LETTER, by the read and by the write.
    const families = {
      ...FAMILIES,
      tags: family('tags', 'tag', [
        ...TAGS,
        { input: 'abC', refused: { reason: 'LETTER', index: 2 } },
      ]),
    };
    const hub = opened(ADAPTER, join(hubOf(README, families), 'conformance', 'cases'));
    const id = `tags.${String(TAGS.length + 1)}`;
    expect(judgeCase(hub, byId(id, hub))).toEqual([]);
    const told = rewriting('tag', ['write'], (e, args) =>
      Object.assign(e, { message: `cannot write ${String(args[0])}` }),
    );
    expect(judged(told, id, hub)).toContain(
      "tagFormat.write's refusal message holds a string of the value",
    );
  });
});

describe("a writer's reason whose row says no case", () => {
  it('needs no uncased entry, and is named in the notes', () => {
    const row = '| `NEGATIVE` | `tenths` | a count below zero, which the form cannot write |';
    if (!README.includes(row)) throw new Error('the README has no row of NEGATIVE');
    const withRow = (cell: string) => {
      const readme = README.replace(row, `${row}\n| \`HUGE\` | \`tenths\` | ${cell} |`);
      return openHub(ADAPTER, join(hubOf(readme), 'conformance', 'cases'));
    };
    const exempt = withRow('no case: no file of the suite can hold a count so large');
    if ('faults' in exempt) throw new Error(exempt.faults.map((f) => f.fault).join('; '));
    expect(uncasedFaults(exempt)).toEqual([]);
    expect(adapterNotes(exempt)).toContain(
      "tenths: HUGE is stated by no case, as the README's row says: no file of the suite can hold a count so large",
    );
    const owed = withRow('a count too large to write');
    if ('faults' in owed) throw new Error(owed.faults.map((f) => f.fault).join('; '));
    expect(uncasedFaults(owed)).toContain(
      "tenths's listing gives HUGE, which no case of tenths states",
    );
  });
});

describe("a message that writes its limit's bound, which a string of the value is", () => {
  it('is no fault, and another string of the value still is', () => {
    // A limit of wide's of 999 digits' worth, read here alone: a value of three digits or more
    // is refused for it, and the message writes the bound or the value.
    const row = '| `RANGE` | `tenths` | a count in a signed 32-bit integer | 2^31 - 1 |';
    if (!README.includes(row)) throw new Error('the README has no row of RANGE');
    const readme = README.replace(
      row,
      `${row}\n| \`WIDTH\` | \`wide\` | a width at most this | 999 |`,
    ).replace(
      '| `EMPTY` | `tenths`, `tag`, `wide` | no character |',
      '| `EMPTY` | `tenths`, `tag`, `wide` | no character |\n| `WIDTH` | `wide` | a width past its bound |',
    );
    const families = {
      ...FAMILIES,
      wides: family('wides', 'wide', [
        ...WIDES,
        { value: { digits: '999' }, refused: { reason: 'WIDTH' } },
        { value: { digits: '12345' }, refused: { reason: 'WIDTH' } },
        { value: { digits: '99900' }, refused: { reason: 'WIDTH' } },
      ]),
    };
    const telling = (message: (digits: string) => string): Adapter => {
      const planted = plantedAdapter(ADAPTER, 'wide', (made, caller) =>
        withMember(made, 'write', (original) => (held: unknown) => {
          const digits = (held as { digits: string }).digits;
          if (digits.length < 3) return original(held);
          const refused = { kind: 'limit', name: 'WIDTH', bound: 999 } as const;
          throw Object.assign(new ToyError(refused, caller ? 'write' : undefined), {
            message: message(digits),
          });
        }),
      );
      const wide = planted.formats.wide;
      if (wide === undefined) throw new Error('no wide');
      return {
        ...planted,
        formats: {
          ...planted.formats,
          wide: {
            ...wide,
            listing: { ...wide.listing, reasons: { ...wide.listing.reasons, WIDTH: false } },
          },
        },
      };
    };
    const judged = (adapter: Adapter, at: number) => {
      const hub = openHub(adapter, join(hubOf(readme, families), 'conformance', 'cases'));
      if ('faults' in hub) throw new Error(hub.faults.map((f) => f.fault).join('; '));
      return judgeCase(hub, byId(`wides.${String(WIDES.length + at)}`, hub)).join('\n');
    };
    // The value 999 is the bound, which the message writes: no fault.
    expect(
      judged(
        telling(() => 'past the greatest width, 999'),
        1,
      ),
    ).toBe('');
    // The same message of the value 12345 holds a string of the value.
    const told = telling((d) => `cannot write ${d}, past 999`);
    const fault = "wideFormat.write's refusal message holds a string of the value";
    expect(judged(told, 2)).toContain(fault);
    // 99900 holds the bound 999, and is not it: it is no figure of the refusal's.
    expect(judged(told, 3)).toContain(fault);
  });
});

describe("a write's refusal of a value under a constraint", () => {
  /** wide, its write's library refusals rethrown as `change` makes them. */
  const changed = (change: (thrown: ToyError, digits: string) => ToyError): Adapter => ({
    ...plantedAdapter(ADAPTER, 'wide', (made) =>
      withMember(made, 'write', (original) => (held: unknown) => {
        try {
          return original(held);
        } catch (thrown) {
          if (thrown instanceof ToyError && thrown.caller === undefined) {
            throw change(thrown, (held as { digits: string }).digits);
          }
          throw thrown;
        }
      }),
    ),
    refusalFields: { ...ADAPTER.refusalFields, detail: 'words' },
  });
  // wides.3 writes 9999999000 past the default max_length: the write is refused for it.
  const judged = (adapter: Adapter) => judgeCase({ ...HUB, adapter }, byId('wides.3')).join('\n');

  it('holds no string of the value in its message, nor in a words field', () => {
    expect(judged(changed((e) => e))).toBe('');
    expect(
      judged(changed((e, digits) => Object.assign(e, { message: `cannot write ${digits}` }))),
    ).toContain("wideFormat.write's refusal message holds a string of the value");
    expect(judged(changed((e, digits) => Object.assign(e, { detail: digits })))).toContain(
      "wideFormat.write's refusal detail holds a string of the value",
    );
    // A frame-shaped line of the stack is a stated limit, and holds.
    const framed = changed((e, digits) =>
      Object.defineProperty(e, 'stack', {
        value: `${e.name}: ${e.message}\n    at write (/x/${digits}.js:1:1)`,
      }),
    );
    expect(judged(framed)).toBe('');
  });

  it("sets aside only a string that is the refusal's figure whole", () => {
    // The count 10 and the bound 8 are carried as data: 10 alone would be set aside, and the
    // value's digits, which hold 10 nowhere whole, are not.
    const told = changed((e, digits) =>
      Object.assign(e, { message: `${digits} is 10 long, past 8` }),
    );
    expect(judged(told)).toContain(
      "wideFormat.write's refusal message holds a string of the value",
    );
  });

  it("holds a read's words field to the whole text where the refusal is no constraint", () => {
    const words = leaking('tenths-reads.14', (e, t) => Object.assign(e, { detail: `at ${t}` }), {
      detail: 'words',
    });
    expect(words).toContain("tenthsFormat.read(string)'s refusal detail holds the whole text");
  });
});

describe("each figure a refusal's message may write, which a string of the value is", () => {
  // A test hub: wide has the limits WIDTH, of 100 to 999, and OTHER, of 777, and its max_length
  // a default of 100 and a ceiling of 800, so that each figure is of three digits.
  const limits = '| `RANGE` | `tenths` | a count in a signed 32-bit integer | 2^31 - 1 |';
  const reasons = '| `EMPTY` | `tenths`, `tag`, `wide` | no character |';
  const lengths = '| `wide` | 8 | 64 |';
  for (const row of [limits, reasons, lengths]) {
    if (!README.includes(row)) throw new Error(`the README has no row ${row}`);
  }
  const readme = README.replace(
    limits,
    `${limits}\n| \`WIDTH\` | \`wide\` | a width in this range | 100 to 999 |` +
      `\n| \`OTHER\` | \`wide\` | another width | 777 |`,
  )
    .replace(
      reasons,
      `${reasons}\n| \`WIDTH\` | \`wide\` | a width out of its range |` +
        `\n| \`OTHER\` | \`wide\` | another width |`,
    )
    .replace(lengths, '| `wide` | 100 | 800 |');
  const WIDTH = { reason: 'WIDTH' } as const;
  const LENGTH = { constraint: 'max_length', count: 3 } as const;
  const CASES: readonly { digits: string; kind?: string; refused: Raw['refused'] }[] = [
    { digits: '4242', refused: { constraint: 'max_length', count: 4242 } },
    { digits: '5151', refused: WIDTH },
    { digits: '100', refused: WIDTH },
    { digits: '999', refused: WIDTH },
    { digits: '777', refused: WIDTH },
    { digits: '800', refused: LENGTH },
    { digits: '100', refused: LENGTH },
    { digits: DIGITS_66, refused: WIDTH },
    { digits: '4321', kind: 'name', refused: WIDTH },
  ];
  const families = {
    ...FAMILIES,
    wides: family('wides', 'wide', [
      ...WIDES,
      ...CASES.map(({ digits, kind, refused }) => ({
        value: kind === undefined ? { digits } : { kind, digits },
        refused,
      })),
    ]),
  };
  interface Thrown {
    readonly refused: Refused;
    readonly count?: number;
    readonly bound?: number | bigint;
    readonly message: string;
    readonly cause?: Thrown;
  }
  const made = (thrown: Thrown, caller: boolean): ToyError => {
    const out = new ToyError(thrown.refused, caller ? 'write' : undefined);
    for (const figure of ['count', 'bound'] as const) {
      const held = thrown[figure];
      if (held !== undefined) Object.defineProperty(out, figure, { value: held, enumerable: true });
    }
    if (thrown.cause !== undefined) {
      Object.defineProperty(out, 'cause', { value: made(thrown.cause, false) });
    }
    return Object.assign(out, { message: thrown.message });
  };
  /** The faults of the case `at` of CASES, its write of its value throwing `thrown`. */
  const opened = (at: number, thrown: Thrown, more: Partial<FormatAdapter> = {}): Hub => {
    const planted = plantedAdapter(ADAPTER, 'wide', (format, caller) =>
      withMember(format, 'write', (original) => (held: unknown) => {
        if ((held as { digits: string }).digits !== CASES[at - 1]?.digits) return original(held);
        throw made(thrown, caller);
      }),
    );
    const wide = planted.formats.wide;
    if (wide === undefined) throw new Error('no wide');
    const reasonsOf = { ...wide.listing.reasons, WIDTH: false, OTHER: false };
    const adapter: Adapter = {
      ...planted,
      formats: {
        ...planted.formats,
        wide: { ...wide, listing: { ...wide.listing, reasons: reasonsOf }, ...more },
      },
    };
    const hub = openHub(adapter, join(hubOf(readme, families), 'conformance', 'cases'));
    if ('faults' in hub) throw new Error(hub.faults.map((f) => f.fault).join('; '));
    return hub;
  };
  /** The faults of the case `at` of CASES, its write of its value throwing `thrown`. */
  const judged = (at: number, thrown: Thrown, more: Partial<FormatAdapter> = {}): string => {
    const hub = opened(at, thrown, more);
    return judgeCase(hub, byId(`wides.${String(WIDES.length + at)}`, hub)).join('\n');
  };
  const limit = (bound?: number | bigint) => ({
    refused: { kind: 'limit', name: 'WIDTH' } as const,
    ...(bound === undefined ? {} : { bound }),
  });
  const length = (count: number) => ({
    refused: { kind: 'constraint', name: 'MAX_LENGTH' } as const,
    count,
    bound: 100,
  });
  const fault = (what = 'message') =>
    `wideFormat.write's refusal ${what} holds a string of the value`;

  it('sets aside its count', () => {
    expect(judged(1, { ...length(4242), message: 'a length of 4242, past 100' })).toBe('');
  });

  it('sets aside its bound', () => {
    expect(judged(2, { ...limit(5151), message: 'past 5151' })).toBe('');
  });

  it("sets aside each end of the README's bound of its limit, and not another limit's", () => {
    const message = 'out of 100 to 999, which is not 777';
    expect(judged(3, { ...limit(), message })).toBe('');
    expect(judged(4, { ...limit(), message })).toBe('');
    expect(judged(5, { ...limit(), message })).toContain(fault());
  });

  it("sets aside the README's ceiling of its length", () => {
    const message = 'longer than 100, which may be raised to 800';
    expect(judged(6, { ...length(3), message })).toBe('');
  });

  it("sets aside the README's bound of its length, which a cause carries not", () => {
    // The cause carries no figure: only the README's default of 100 sets the value aside.
    const cause = {
      refused: { kind: 'constraint', name: 'MAX_LENGTH' },
      message: 'past 100',
    } as const;
    expect(judged(7, { ...length(3), message: 'too long', cause })).toBe('');
    // The same cause, of a reason and no length, holds the value.
    const digit = { ...cause, refused: { kind: 'syntax', name: 'DIGIT' } } as const;
    expect(judged(7, { ...length(3), message: 'too long', cause: digit })).toContain(
      "wideFormat.write's cause's refusal message holds a string of the value",
    );
  });

  it("holds only the text a caller gave of a value, where the adapter's valueTexts states it", () => {
    // wides.9's value is {kind: 'name', digits: '4321'}: its kind is a fixed name, which the
    // refusal's own words hold.
    const digits = {
      valueTexts: (c: HubCase) => {
        const held = (c.value ?? c.accepted) as { digits?: string } | undefined;
        return held?.digits === undefined ? [] : [held.digits];
      },
    };
    const named = { ...limit(), message: 'the host name is too wide' };
    expect(judged(9, named, digits)).toBe('');
    expect(judged(9, named)).toContain(fault());
    // The text a caller gave is held either way.
    const told = { ...limit(), message: 'the host name 4321 is too wide' };
    expect(judged(9, told, digits)).toContain(fault());
    expect(judged(9, told)).toContain(fault());
    // A key of the value it names is held, and a text that is no string or key of it is a fault.
    const keyed = { ...limit(), message: 'its kind is too wide' };
    expect(judged(9, keyed, digits)).toBe('');
    // Unset, no key of the value is held, as the header states.
    expect(judged(9, keyed)).toBe('');
    const kind = judged(9, keyed, { valueTexts: () => ['kind'] });
    expect(kind).toContain(fault());
    expect(kind).not.toContain('valueTexts states');
    expect(judged(9, named, { valueTexts: () => ['nope'] })).toContain(
      'wideFormat.write: valueTexts states "nope", no string or key of the value',
    );
    // The notes name each string set aside, with the cases that hold it: the key digits of the
    // five values wide reads and the nine it writes, and the key kind of wides.9 and its name.
    const asideOf = (more: Partial<FormatAdapter>) =>
      adapterNotes(opened(9, named, more)).filter((n) => n.includes('valueTexts'));
    const head = 'wide: valueTexts sets aside';
    const tail = "strings of its cases' values, keys among them, as no text a caller gave:";
    expect(asideOf(digits)).toEqual([
      `${head} 3 ${tail} "digits" (14 cases), "kind" (1 case), "name" (1 case)`,
    ]);
    // A claim that no string is a caller's shows every string of the value.
    expect(asideOf({ valueTexts: () => [] })).toEqual([
      `${head} 14 ${tail} "100" (2 cases), "${DIGITS_66}" (2 cases), "12" (1 case), ` +
        '"4242" (1 case), "4321" (1 case), "5151" (1 case), "777" (1 case), "800" (1 case), ' +
        '"99000" (1 case), "999" (1 case), "9999999000" (2 cases), "digits" (14 cases), ' +
        '"kind" (1 case), "name" (1 case)',
    ]);
  });

  it('names the first 40 strings valueTexts sets aside, and how many more', () => {
    const many = Array.from({ length: 45 }, (_, k) => String(1000 + k));
    const root = hubOf(README, {
      ...FAMILIES,
      many: family(
        'many',
        'wide',
        many.map((digits) => ({ value: { digits }, written: digits })),
      ),
    });
    const adapter: Adapter = {
      ...ADAPTER,
      formats: { ...ADAPTER.formats, wide: { ...WIDE, valueTexts: () => [] } },
    };
    const hub = openHub(adapter, join(root, 'conformance', 'cases'));
    if ('faults' in hub) throw new Error(hub.faults.map((f) => f.fault).join('; '));
    const note = adapterNotes(hub).find((n) => n.includes('valueTexts')) ?? '';
    // Wide's own values hold four strings and the key digits; the 45 add one each.
    expect(note).toContain("wide: valueTexts sets aside 50 strings of its cases' values");
    expect(note).toContain('"1000" (1 case), ');
    expect(note).not.toContain('"digits"');
    expect(note.endsWith(', and 10 more, past the first 40')).toBe(true);
    expect(note.match(/\(\d+ cases?\)/gu)?.length).toBe(40);
  });

  it('sets aside a figure held past what a number holds exactly, as its decimal text', () => {
    expect(judged(8, { ...limit(BigInt(DIGITS_66)), message: `past ${DIGITS_66}` })).toBe('');
  });
});

describe("a read's refusal under a constraint, whose message is the same for every text", () => {
  it('may hold the text, as it does not change with it', () => {
    // wides.5 reads 9999999k and is refused for max; its message here holds the text whole.
    const fixed = plantedAdapter(ADAPTER, 'wide', (made) =>
      withMember(made, 'read', (original) => (...args: unknown[]) => {
        try {
          return original(...args);
        } catch (thrown) {
          if (thrown instanceof ToyError && thrown.refused.kind === 'constraint') {
            throw Object.assign(thrown, { message: 'nothing past 5, as in 9999999k' });
          }
          throw thrown;
        }
      }),
    );
    expect(judgeCase({ ...HUB, adapter: fixed }, byId('wides.5')).join('\n')).toBe('');
  });
});
