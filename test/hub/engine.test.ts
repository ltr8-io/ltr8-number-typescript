import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  type Adapter,
  type Counts,
  describeHubSuite,
  baselineFaults,
  callerProofCase,
  describeReaderProofs,
  endFaults,
  entryPointProof,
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
  constructor(
    readonly refused: Refused,
    readonly caller = false,
  ) {
    super(`refused for ${refused.name}`);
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
  if (maxLength < 1 || maxLength > 64 || minLength < 0 || minLength > maxLength) {
    throw new ToyOptionsError('the lengths admit no text');
  }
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

/** The options' faults, without making a format. */
function tenthsOptionViolations(options: TenthsOptions): readonly string[] {
  try {
    tenthsFormat(options);
    return [];
  } catch (thrown) {
    return thrown instanceof ToyOptionsError ? [thrown.message] : [];
  }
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
  return thrown instanceof ToyError ? { ...thrown.refused, caller: thrown.caller } : undefined;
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
  make: (options, caller) => tenthsFormat(tenthsOptions(options, caller)),
  standard: { name: 'TENTHS', format: tenthsFormat() },
  refusesOptions: (thrown) => thrown instanceof ToyOptionsError,
  violations: {
    name: tenthsOptionViolations.name,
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
  value: (fields) => ({ n: n(fields), tenths: n(fields) * 10 }),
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

A read again of \`tenths\` sets \`max_length\` to 64.

## The capabilities

| Capability | Cases |
|---|---:|
| \`octets\` | 2 |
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
  isWritable: 58,
  'isWritable again': 13,
  isWritableParts: 44,
  'isWritableParts again': 13,
  isWritableString: 56,
  judge: 14,
  'read again': 6,
  'read back': 10,
  'read(UTF-8)': 56,
  'read(a range of UTF-8)': 56,
  'read(a range of a string)': 70,
  'read(a range of octets)': 6,
  'read(a view of UTF-8)': 56,
  'read(a view of octets)': 6,
  'read(octets)': 6,
  'read(string)': 70,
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
  tenthsFormat: 4,
  tenthsOptionViolations: 27,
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
  write: 58,
  'write again': 13,
  writeParts: 44,
  'writeParts again': 13,
  writeString: 56,
  tryWrite: 44,
  'tryWrite again': 13,
  whyNotWritten: 44,
  'whyNotWritten again': 13,
};

const COUNTS: Counts = { run: 43, skipped: {}, asked: ASKED };

const ADAPTER: Adapter = {
  hub: 'ltr8-toy',
  formats: { tenths: TENTHS, tag: TAG, word: WORD },
  own: { tagged: (c: HubCase) => c.format === 'tag' },
  counts: COUNTS,
  limitBounds: (_format, limit) => (limit === 'RANGE' ? [LIMIT] : []),
};

describeHubSuite(ADAPTER);
describeHubSuite({ ...ADAPTER, counts: { ...COUNTS, run: COUNTS.run + 1 } }, true);
describeReaderProofs(ADAPTER);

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
    for (const name of names) {
      const planted: Hub = { ...HUB, plant: { drop: name } };
      const faulted = ALL.some((c) =>
        judgeCase(planted, c).some((d) => d.startsWith('fault of the judge: it asked no')),
      );
      if (!faulted) unseen.push(name);
    }
    expect(unseen).toEqual([]);
  });

  it('are a run whose figures are not the ones stated', () => {
    const run = newRun();
    for (const file of HUB.suite.files) judgeFile(HUB, file, judgedCases(HUB, file, run), run);
    expect(endFaults(HUB, run)).toEqual([]);
    const wrong: Hub = { ...HUB, adapter: { ...ADAPTER, counts: { ...COUNTS, asked: {} } } };
    expect(endFaults(wrong, run).length).toBeGreaterThan(0);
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
    ]);
    expect(defaults(README.replace(row, '| `tenths`, `tag` | 8 KiB | 64 KiB |'))).toEqual([
      { formats: ['tenths', 'tag'], with: [], default: 8192, ceiling: 65536 },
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
      `ltr8-toy's suite at ${CASES}: 4 files, 36 cases run, 36 passed, 0 failed, 0 listed as ` +
        'differences, 7 skipped (tagged 7), 0 faults, declaring of an answer count, taking no ' +
        "caller's refusal word",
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
