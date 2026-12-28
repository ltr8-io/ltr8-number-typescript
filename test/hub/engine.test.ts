import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  type Adapter,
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
  refusalFieldsProof,
  type PortRefusal,
  type RefusalKind,
  reportLine,
  requiredOf,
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

/** The made-up library's refusal. */
class ToyError extends Error {
  readonly index?: number;
  readonly count?: number;
  readonly bound?: number;
  constructor(
    readonly refused: Refused,
    readonly caller = false,
  ) {
    super(`refused for ${refused.name}`);
    if (refused.index !== undefined) this.index = refused.index;
    if (refused.count !== undefined) this.count = refused.count;
    if (refused.bound !== undefined) this.bound = refused.bound;
  }
}

/** The options of the library's formats that make none. */
class ToyOptionsError extends RangeError {}

/** Where a refusal of the library is made: its own, or a caller's. */
type Refuse = (refused: Refused) => Error;
const LIBRARY: Refuse = (refused) => new ToyError(refused);
const CALLER: Refuse = (refused) => new ToyError(refused, true);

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
    writeString: (text: string) => {
      const scanned = scan(text, 0, text.length);
      if ('kind' in scanned) throw write(scanned);
      return text;
    },
    isWritableString: (text: string) => valid(text),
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
function tagFormat(options: { minLength?: number; maxLength?: number; refuse?: Refuse } = {}) {
  const maxLength = options.maxLength ?? 8;
  const minLength = options.minLength ?? 0;
  const refuse = options.refuse ?? LIBRARY;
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
    read,
    isValid: (text: string, from = 0, to = text.length) => scan(text, from, to) === undefined,
    write: (tag: string) => read(tag),
    isWritable: (tag: string) => scan(tag, 0, tag.length) === undefined,
  });
}

/** The grammar of a tag, beside its format: its functions, which take no caller's refusal. */
function tagGrammar(options: { minLength?: number; maxLength?: number } = {}) {
  const format = tagFormat(options);
  return Object.freeze({
    parseTag: (text: string, from?: number, to?: number) => format.read(text, from, to),
    isTag: (text: string, from?: number, to?: number) => format.isValid(text, from, to),
  });
}

/**
 * The format `wide`: digits, each `k` after them three zeros more, whose value is its digits. Its
 * `max_length` counts the text read; a write judges the text it writes, its length first.
 */
function wideFormat(options: { maxLength?: number; max?: bigint; refuse?: Refuse } = {}) {
  const maxLength = options.maxLength ?? 8;
  const refuse = options.refuse ?? LIBRARY;
  const judge = (digits: string): Refused | undefined => {
    const length = Array.from(digits).length;
    if (length > maxLength) {
      return { kind: 'constraint', name: 'MAX_LENGTH', count: length, bound: maxLength };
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
      throw refuse({ kind: 'syntax', name: 'DIGIT', index: from + index });
    }
    const digits = `${match[1] ?? ''}${'000'.repeat((match[2] ?? '').length)}`;
    if (options.max !== undefined && BigInt(digits) > options.max) {
      throw refuse({ kind: 'constraint', name: 'MAX' });
    }
    return Object.freeze({ digits });
  };
  const write = (held: { readonly digits: string }): string => {
    const refused = judge(held.digits);
    if (refused !== undefined) throw refuse(refused);
    return held.digits;
  };
  return Object.freeze({ read, write });
}

/** The format `flag`: `on` or `off`, whose every value is writable. */
const FLAG_FORMAT = Object.freeze({
  read: (text: string | Uint8Array, from = 0, to = text.length) => {
    const part =
      typeof text === 'string'
        ? text.slice(from, to)
        : new TextDecoder().decode(text.subarray(from, to));
    if (part !== 'on' && part !== 'off') throw new ToyError({ kind: 'syntax', name: 'WORD' });
    return part === 'on';
  },
  write: (held: boolean) => (held ? 'on' : 'off'),
  isWritable: (_held: boolean) => true,
});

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
  return { kind, name, ...refusalFigures(thrown), caller: thrown.caller };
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
    ...(caller ? { readRefusal: CALLER, writeRefusal: CALLER } : {}),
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
  },
  factory: tenthsFormat.name,
  make: (options, caller) =>
    tenthsFormat({ ...recorded(tenthsProfile), ...tenthsOptions(options, caller) }),
  standard: { name: 'TENTHS', format: tenthsFormat() },
  refusesOptions: (thrown) => thrown instanceof ToyOptionsError,
  violations: {
    name: tenthsOptionViolations.name,
    judges: ['max_length', 'min_length'],
    refuses: (options) => tenthsOptionViolations(tenthsOptions(options)).length > 0,
  },
  reads: [
    { name: 'read', kind: 'raising' },
    { name: 'tryRead', kind: 'quiet' },
    { name: 'isValid', kind: 'whether' },
    {
      name: 'why',
      kind: 'refusal',
      refusal: (answer) => ({ ...(answer as Refused), caller: false }),
    },
    {
      name: 'readAt',
      kind: 'raising',
      answer: (answer) => ({ n: (answer as { value: Tenths }).value.n }),
      end: (answer) => (answer as { end: number }).end,
    },
    { name: 'readWhole', kind: 'raising', ranged: false },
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
      refusal: (answer) => ({ ...(answer as Refused), caller: false }),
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
  writeText: { name: 'writeString', check: 'isWritableString' },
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
    writesByText: true,
  },
  factory: tagFormat.name,
  make: (options = {}, caller) =>
    tagFormat({
      ...(typeof options.min_length === 'number' ? { minLength: options.min_length } : {}),
      ...(typeof options.max_length === 'number' ? { maxLength: options.max_length } : {}),
      ...(caller ? { refuse: CALLER } : {}),
    }),
  refusesOptions: () => false,
  readsOctets: false,
  reads: [
    { name: 'read', kind: 'raising' },
    { name: 'isValid', kind: 'whether' },
  ],
  writes: [{ name: 'write', check: 'isWritable', args: (fields) => [fields] }],
  refusal: refusalOf,
  around: { before: 'x', after: 'y' },
  also: [
    {
      listing: {
        options: ['min_length', 'max_length'],
        reasons: { LETTER: true, EMPTY: false },
        constraints: ['min_length', 'max_length'],
        textConstraints: ['min_length', 'max_length'],
        writes: false,
        writesByText: true,
      },
      factory: tagGrammar.name,
      callerRefusals: false,
      make: (options = {}, caller) => {
        if (caller) throw new TypeError('the grammar takes no caller refusal');
        return tagGrammar({
          ...(typeof options.min_length === 'number' ? { minLength: options.min_length } : {}),
          ...(typeof options.max_length === 'number' ? { maxLength: options.max_length } : {}),
        });
      },
      refusesOptions: () => false,
      readsOctets: false,
      reads: [
        { name: 'parseTag', kind: 'raising' },
        { name: 'isTag', kind: 'whether' },
      ],
      refusal: refusalOf,
      around: { before: 'x', after: 'y' },
    },
  ],
};

const WORD: FormatAdapter = {
  listing: {
    options: [],
    reasons: {},
    constraints: [],
    writes: false,
    answersWhether: true,
  },
  factory: 'WORD_FORMAT',
  callerRefusals: false,
  make: (_options, caller) => {
    if (caller) throw new TypeError('WORD_FORMAT takes no caller refusal');
    return WORD_FORMAT;
  },
  refusesOptions: () => false,
  reads: [{ name: 'isValid', kind: 'whether' }],
  refusal: refusalOf,
  around: { before: 'y', after: 's' },
};

const WIDE: FormatAdapter = {
  listing: {
    options: ['max_length', 'max'],
    reasons: { DIGIT: true, EMPTY: false },
    constraints: ['max_length', 'max'],
    textConstraints: ['max_length'],
    writes: true,
  },
  factory: wideFormat.name,
  make: (options = {}, caller) =>
    wideFormat({
      ...(typeof options.max_length === 'number' ? { maxLength: options.max_length } : {}),
      ...(typeof options.max === 'number' ? { max: BigInt(options.max) } : {}),
      ...(caller ? { refuse: CALLER } : {}),
    }),
  refusesOptions: () => false,
  reads: [{ name: 'read', kind: 'raising' }],
  writes: [{ name: 'write', args: (_fields, held) => [held] }],
  refusal: refusalOf,
  around: { before: '7', after: 'x' },
};

const FLAG: FormatAdapter = {
  listing: { options: [], reasons: { WORD: false }, constraints: [], writes: true },
  factory: 'FLAG_FORMAT',
  callerRefusals: false,
  make: (_options, caller) => {
    if (caller) throw new TypeError('FLAG_FORMAT takes no caller refusal');
    return FLAG_FORMAT;
  },
  refusesOptions: () => false,
  reads: [{ name: 'read', kind: 'raising' }],
  writes: [{ name: 'write', check: 'isWritable', args: (_fields, held) => [held] }],
  refusal: refusalOf,
  around: { before: 'x', after: 'y' },
};

const SIZE: FormatAdapter = {
  listing: { options: [], reasons: {}, constraints: [], writes: false },
  factory: 'SIZE_FORMAT',
  callerRefusals: false,
  make: (_options, caller) => {
    if (caller) throw new TypeError('SIZE_FORMAT takes no caller refusal');
    return SIZE_FORMAT;
  },
  refusesOptions: () => false,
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
| \`max_digits\` | \`tenths\` | \`DIGIT\` |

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
  // written between them, and not set: the refused write alone.
  { input: '9999999k', accepted: { digits: '9999999000' }, written: '9999999000' },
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

/** A directory of a hub's cases: `readme` and `families`, each a file of the suite. */
function hubOf(
  readme: string = README,
  families: Readonly<Record<string, readonly Json[]>> = FAMILIES,
): string {
  const root = mkdtempSync(join(tmpdir(), 'ltr8-toy-'));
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
  'read(UTF-8)': 77,
  'read(a range of UTF-8)': 77,
  'read(a range of a string)': 89,
  'read(a range of octets)': 7,
  'read(a view of UTF-8)': 77,
  'read(a view of octets)': 7,
  'read(octets)': 7,
  'read(string)': 89,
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
  write: 70,
  'write again': 17,
  writeParts: 44,
  'writeParts again': 13,
  writeString: 56,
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

const COUNTS: Counts = { run: 58, skipped: {}, asked: ASKED };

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
  FLAG_FORMAT,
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
      ToyOptionsError: 'the class of options refused, which refusesOptions reads',
    },
  },
  formats: { tenths: TENTHS, tag: TAG, word: WORD, wide: WIDE, flag: FLAG, size: SIZE },
  own: { tagged: (c: HubCase) => c.format === 'tag' },
  counts: COUNTS,
  limitBounds: (_format, limit) => (limit === 'RANGE' ? [LIMIT] : []),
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
    const listing: Adapter = { ...DECLARING, differences: { [first?.id ?? '']: 'the first' } };
    expect(callerProofCase(opened(listing), listing, 'tenths')?.id).toBe(chosen?.id);
  });

  it('judge no case listed as a difference', () => {
    const octets = ALL.filter((c) => c.format === 'tenths' && c.octets !== undefined);
    const listing: Adapter = {
      ...DECLARING,
      declared: {},
      differences: Object.fromEntries(octets.map((c) => [c.id, 'reads a string alone'])),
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

function byId(id: string): HubCase {
  const c = ALL.find((o) => o.id === id);
  if (c === undefined) throw new Error(`no case ${id}`);
  return c;
}

/** The differences the reader finds in `id` where `member` of `format` answers as `planted`. */
function plantedIn(
  id: string,
  member: string,
  planted: (
    original: (...args: unknown[]) => unknown,
    caller: boolean,
  ) => (...args: unknown[]) => unknown,
): readonly string[] {
  const c = byId(id);
  const adapter = plantedAdapter(ADAPTER, c.format, (made, caller) =>
    withMember(made, member, (original) => planted(original, caller)),
  );
  return judgeCase({ ...HUB, adapter }, c);
}

/** A member that refuses as `refused` says where the original does, or throws it always. */
function throwing(refused: Refused, always = false) {
  return (original: (...args: unknown[]) => unknown, caller: boolean) =>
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
    });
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
          throw new ToyError(refused, true);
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
              tenthsFormat({ maxLength: 8, minLength: 0, ...tenthsOptions(options, caller) }),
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
        caller: thrown.caller,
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
        formats: { ...ADAPTER.formats, tenths: { ...TENTHS, refusesOptions: () => false } },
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
    const listed: Adapter = { ...ADAPTER, differences: { 'tenths-reads.1': 'the issue' } };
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
    const again = newRun();
    const otherFile = other.suite.files.find((f) => f.name === file.name) ?? file;
    judgeFile(other, otherFile, judgedCases(other, otherFile, again), again);
    expect(again.differing).toBe(1);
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
        new Set(['tenthsOf', 'tenthsProfile']),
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
          '| `max_digits` | `tenths` | `DIGIT` |',
          '| `max_digits` | `tenths` | `DIG` |',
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
        '| `max_digits` | `tenths` | `DIGIT` |',
        '| `max_digits` | `tag` | `LETTER` |',
        'its bound of a run of digits max_digits is no option of tag',
      ],
      [
        '| `max_digits` | `tenths` | `DIGIT` |',
        '| `max_digits` | `tenths` | `NOPE` |',
        'its reason of a run of digits NOPE is no reason of tenths',
      ],
      [
        '| `max_digits` | `tenths` | `DIGIT` |',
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
    expect(faultsOf(`${README}\n## The reasons\n\nOne.\n\n## The reasons\n\nTwo.\n`)).toEqual([
      'its heading The reasons is given 2 times',
    ]);
    expect(faultsOf(`${README}\n## The reasons\n\nOne.\n`)).toEqual([]);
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
      `ltr8-toy's suite at ${CASES}: 7 files, 51 cases run, 51 passed, 0 failed, 0 listed as ` +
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
