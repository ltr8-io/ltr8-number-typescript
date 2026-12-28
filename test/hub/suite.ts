/**
 * The reader of a hub's stated cases, version 3 of the case format, for a TypeScript port.
 *
 * The contract is the section each hub's `conformance/cases/README.md` holds between its `common`
 * markers. This file is that section and nothing of any one library: it finds a hub, reads its
 * README and every file of its suite, holds each file and each case to the contract (a breach is
 * a fault of the suite, never a failed case), and judges each well-formed case through the entry
 * points an adapter names. A port copies this file, and `suite.test.ts` and `engine.test.ts`
 * beside it, unchanged, and writes one adapter of its own; its test calls
 * {@link describeHubSuite} and {@link describeReaderProofs} with it.
 *
 * What the adapter gives ({@link Adapter}), and nothing else of the library reaches this file:
 *
 * - `hub`: the hub's name, `ltr8-datetime`, by which the hub is found ({@link hubCases}).
 * - `formats`: each format by the name the hub's README gives it, a {@link FormatAdapter}: what
 *   the README lists of it (its options, reasons, constraints, which constraints are on the text
 *   and which lengths are of two units, whether an accepted read holds `written`); how the port
 *   makes its format from a case's options, with the library's refusals or with the reader's own
 *   caller refusals, or whether it takes no caller's refusal; its standard format; its reads,
 *   writes and checks, each by the name of the member the reader calls, with how it refuses, by
 *   throwing, by answering nothing or by answering why, and how its answer is held to a case; the
 *   library's refusal in what a read or a write threw, as a {@link PortRefusal}; how the port's
 *   value is made from a case's `value`, and the value read as a case states one; the texts about
 *   a range, and whether its reads take octets; and, where the README says so, the options of a
 *   read again, the run of digits a text holds and the default of the option that bounds it.
 * - `declared`: the capabilities the port lacks, as the hub's `docs/differences.md` states them.
 * - `own`: what in a case marks each capability of the hub's own.
 * - `differences`: the cases the port answers otherwise, each with the hub's issue.
 * - `counts`: what the suite comes to at the pin: the cases run, those each declaration skips,
 *   and how many times each entry point is asked over the suite.
 * - `limitBounds`: the figure a limit refusal of the port carries for each limit, as the README's
 *   list of limits states it in words.
 * - `exports`: the package's index, and the names of it the reader does not ask, set aside each
 *   with its reason. Every other export is asked: a format's factory, its standard format, its
 *   judge of options, or a function of the package that the adapter calls through
 *   {@link recorded}, as its helpers that make or compare a case's value and its conversions do.
 *
 * An adapter maps a refusal's `index` and `count` from the thrown error wherever the property is
 * present, for a constraint as for syntax ({@link refusalFigures}), so that the reader judges the
 * library's refusal and not what the adapter passed on of it. The port's test states the
 * capabilities it declares, and {@link describeReaderProofs} holds `declared` to that list whole.
 *
 * Everything else the README states, the reader reads from it: the version, the limits, the
 * defaults and ceilings of `max_length`, the writer's reasons and options, the bounds of a run of
 * digits and of a text's exact value, the constraints no write breaks and the capabilities. A
 * README of another version, or one whose sections do not hold the adapter's formats, is refused
 * inside {@link openHub}, which every test of a suite goes through.
 *
 * The name the reader records for each question is the name of the member it calls, read from
 * the format by that name ({@link callMember}), or the own `name` of the function of the package
 * an adapter calls ({@link recorded}); no other name can be noted. A JavaScript string holds a
 * lone surrogate, so a text written as an array of code points is read to the string of those
 * code points and asked.
 */

import { existsSync, lstatSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

/** Set in the environment, a hub that cannot be found fails where it would be skipped. */
export const REQUIRE = 'LTR8_REQUIRE_HUB_VECTORS';

/** The versions of the case format this reader reads. */
export const VERSIONS: readonly number[] = [3];

/**
 * The capabilities of an answer: a port that declares one is held to less of a refused write's
 * answer, or of a length's, and skips no case for it.
 */
export const ANSWERS: readonly string[] = ['write_reasons', 'count'];

/** The constraints that bound a length, beside which alone a refusal holds `count`. */
export const LENGTH_CONSTRAINTS: readonly string[] = ['min_length', 'max_length', 'length'];

/** The line of a hub's README that states the version its cases are written to. */
const VERSION_LINE = /^The cases are written to version ([1-9][0-9]*) of the case format\.$/u;
const COMMON_BEGIN = '<!-- common: begin -->';

/** A JSON value of a case: `null` appears nowhere in a suite. */
export type Json = string | number | boolean | readonly Json[] | { readonly [key: string]: Json };

/** A case's options, or any the reader makes of them. */
export type Options = Readonly<Record<string, Json>>;

/** A text a read is given: a string, or octets. */
export type Text = string | Uint8Array;

/**
 * What a hub's README lists for one format, which a case naming anything else breaches, as the
 * adapter gives it ({@link FormatAdapter.listing}).
 */
export interface Listing {
  /** The options a case of the format may set. */
  readonly options: readonly string[];
  /**
   * The reasons a refusal of the format's text may state, each with whether it names a
   * position: `true` where a case states `index`, `false` where it states none.
   */
  readonly reasons: Readonly<Record<string, boolean>>;
  /** The constraints a refusal may name: options, and rules no option sets. */
  readonly constraints: readonly string[];
  /**
   * Those of {@link constraints} that are on the text, which is refused for one whether or not it
   * is of the format. No value is read again for one.
   */
  readonly textConstraints?: readonly string[];
  /**
   * The lengths of two units: each counts the text in one read and the value written out in
   * another (Indexes and lengths).
   */
  readonly twoUnitLengths?: readonly string[];
  /**
   * The lengths this README says count the value alone. Every other length of the format counts
   * the text, as `ltr8cases.py`'s `text_lengths` holds.
   */
  readonly valueLengths?: readonly string[];
  /** Whether an accepted case holds the text written for the value read. */
  readonly writes: boolean;
  /**
   * Whether the format's value holds its text as given, so that no case holds `written` or
   * `value`, and the write of the value read is asked as the write of that text (A write of a
   * text).
   */
  readonly writesByText?: boolean;
  /**
   * Whether the format answers only whether a text is of it: its `accepted` is `true` or
   * `false`, and its `refused` is only ever the options.
   */
  readonly answersWhether?: boolean;
}

/** A format as the reader holds a case to it: its listing, and what the README's tables add. */
export interface Format extends Listing {
  /** The rows of `## The writer's reasons` that name the format. */
  readonly writerReasons: readonly string[];
  /** The rows of `## The writer's options` that name the format. */
  readonly writerOptions: readonly string[];
}

/**
 * A refusal: exactly one of a reason, with an index or none, a constraint, and the options; and,
 * beside a constraint that bounds a length and beside no other, `count`, the count the bound was
 * held to.
 */
export interface Refusal {
  readonly reason?: string;
  readonly index?: number;
  readonly constraint?: string;
  readonly count?: number;
  readonly options?: true;
}

/**
 * A case, every key as the contract reads it. `input` and `written` are the text, a lone
 * surrogate included; `octets` the octets; `value`, `accepted` and each option the JSON as read,
 * every text in them written as an array of code points read to its string.
 */
export interface HubCase {
  readonly id: string;
  readonly format: string;
  readonly options?: Options;
  readonly input?: string;
  readonly octets?: Uint8Array;
  readonly value?: Json;
  readonly refused?: Refusal;
  readonly accepted?: Json;
  readonly written?: string;
}

// ── the adapter ─────────────────────────────────────────────────────────────────────────────

/**
 * The kinds of a refusal of the port (The kind of a write's refusal): its syntax refusal of a
 * reason, its limit refusal, its constraint refusal, and its refusal for a value it cannot write.
 */
export type RefusalKind = 'syntax' | 'limit' | 'constraint' | 'unwritable';

/** The library's refusal, or a caller's, as the adapter reads it from what was thrown. */
export interface PortRefusal {
  readonly kind: RefusalKind;
  /** The reason; the constraint or the limit as the port names it, in its own casing. */
  readonly name: string;
  /** The index, in the port's units of what it was given, or absent where it names none. */
  readonly index?: number;
  /** A length's count, absent where the port's refusal carries the absent figure. */
  readonly count?: number;
  /** The figure the length or the limit was held to, where the refusal carries one. */
  readonly bound?: number | bigint;
  /** Whether the reader's own caller refusal made it, and not the library's. */
  readonly caller: boolean;
}

/** One read of a format, by the name of the member the reader calls. */
export interface ReadEntry {
  /** The member of the format called, and the name the reader records. */
  readonly name: string;
  /**
   * `raising` refuses by throwing, `quiet` answers `undefined`, `whether` answers a boolean, and
   * `refusal` answers why and where as data, or `undefined` of a text accepted.
   */
  readonly kind: 'raising' | 'quiet' | 'whether' | 'refusal';
  /** Arguments given between the text and the range: a value function. */
  readonly extra?: readonly unknown[];
  /** Whether the read takes a range `from`, `to` after the text and {@link extra}. */
  readonly ranged?: boolean;
  /**
   * The read's answer as a case states it; the value read as a case's value by default. An answer
   * that holds an index into what the read was given maps it by `index`, the mapping a refusal's
   * index takes, which counts from the case's text's start and throws for an index at no place.
   */
  readonly answer?: (answer: unknown, index: (at: number) => number) => Json;
  /** What a case's `accepted` asks of {@link answer}, of the text read; `accepted` by default. */
  readonly expected?: (accepted: Json, text: string) => Json;
  /** Of a `refusal` read, the refusal its answer states. */
  readonly refusal?: (answer: object) => PortRefusal | undefined;
  /** Of a read that answers where it ended, that end, an index into what it was given. */
  readonly end?: (answer: unknown) => number;
}

/** Where a write into a sink, or into octets, writes. */
export type Place =
  { readonly sink: unknown } | { readonly destination: Uint8Array; readonly offset: number };

/** One write of a format, and its check, by the names of the members the reader calls. */
export interface WriteEntry {
  readonly name: string;
  /** The member that answers whether {@link name} would write, where the format has one. */
  readonly check?: string;
  /**
   * What the write answers: the text (`text`, the default), nothing, appending to a sink the
   * reader gives (`sink`), or the end of what it wrote into octets the reader gives (`octets`).
   */
  readonly into?: 'text' | 'sink' | 'octets';
  /**
   * The arguments of the write of a value, `fields` as a case states one and `held` the port's,
   * with the place it writes into; `undefined` where the write's host type cannot hold the value
   * exactly, which is then no question of this write (A host type that holds less than the value).
   */
  readonly args: (fields: Json, held: unknown, place?: Place) => readonly unknown[] | undefined;
  /** The arguments of the check; those of the write, with no place, by default. */
  readonly checkArgs?: (fields: Json, held: unknown) => readonly unknown[] | undefined;
  /**
   * How a write of its text refuses: `raising` by throwing, the default; `quiet` by answering
   * `undefined`, held to the verdict alone; `refusal` by answering why as data, or `undefined`
   * where it writes, held to the kind and the name of {@link refusal}'s answer.
   */
  readonly kind?: 'raising' | 'quiet' | 'refusal';
  /** Of a `refusal` write, the refusal its answer states. */
  readonly refusal?: (answer: object) => PortRefusal | undefined;
}

/** A sink a write appends to: made holding a text, and read back. */
export interface SinkAdapter {
  readonly make: (prefix: string) => unknown;
  readonly text: (sink: unknown) => string;
}

/** The judgement of a value by the options, by the name of the member the reader calls. */
export interface JudgementEntry {
  readonly name: string;
  readonly args: (held: unknown) => readonly unknown[];
  /** The constraint the answer names, as the port names it, or `undefined` where none. */
  readonly broken: (answer: unknown) => string | undefined;
}

/** What one format of a library gives the reader. */
export interface FormatAdapter {
  readonly listing: Listing;
  /** The name a difference states the format made of a case's options under. */
  readonly factory: string;
  /**
   * The port's format of `options`, a case's or none, with the library's refusals, or with the
   * reader's caller refusals where `caller` is set, whose errors {@link refusal} reads with
   * `caller` set. Throws where the options make no format.
   */
  readonly make: (options: Options | undefined, caller: boolean) => object;
  /**
   * Whether the format takes a caller's refusal, so that the reader asks a format of its own
   * refusals beside the library's; `true` where unset. Where `false`, {@link make} throws where
   * `caller` is set, and one that makes a format then is a fault of the adapter.
   */
  readonly callerRefusals?: boolean;
  /**
   * Further objects of the port that answer the same format, such as a grammar's functions
   * beside a format's: each is judged, tallied and proved on every case of the format as an
   * adapter of its own, with its own caller refusals, members and value, and the case passes
   * where each passes. The reader asks a case through every one of them the port has.
   */
  readonly also?: readonly FormatAdapter[];
  /**
   * The format of no option the library holds, asked beside the one made where a case sets none.
   */
  readonly standard?: { readonly name: string; readonly format: object };
  /** Whether what making threw is the port's refusal of the options. */
  readonly refusesOptions: (thrown: unknown) => boolean;
  /**
   * The judgement of options without making a format: whether they make none. It is the
   * package's own, with no rule of the adapter's added; {@link violationsAsked} says of which
   * cases it is asked.
   */
  readonly violations?: {
    readonly name: string;
    /** The options it judges, where the factory alone judges the others; all where unset. */
    readonly judges?: readonly string[];
    readonly refuses: (options: Options | undefined) => boolean;
  };
  readonly reads: readonly ReadEntry[];
  readonly writes?: readonly WriteEntry[];
  /** The write of a text, and its check. */
  readonly writeText?: { readonly name: string; readonly check?: string };
  readonly judgement?: JudgementEntry;
  /** The members of the format no question asks, each with why. */
  readonly unasked?: Readonly<Record<string, string>>;
  /** The library's refusal, or the reader's caller refusal, in what was thrown. */
  readonly refusal: (thrown: unknown) => PortRefusal | undefined;
  /** The port's value of a case's `value`, which may be one no read gives. */
  readonly value?: (fields: Json) => unknown;
  /** The read whose answer is the value written; the first raising read by default. */
  readonly valueRead?: string;
  /** The value a read answered, as a case's `value` states one. */
  readonly valueFields?: (held: unknown) => Json;
  /** A case's `accepted` as its `value` would state it; the same by default. */
  readonly acceptedValue?: (accepted: Json) => Json;
  /** The options of a read again, once each that names a constraint on the value is left out. */
  readonly readAgain?: (options: Options) => Options;
  /** Characters about a text, such as would continue a form, that a range is read from among. */
  readonly around: { readonly before: string; readonly after: string };
  /**
   * Whether the format's reads take octets, as a port may not: where they do not, an input is
   * asked as a string alone, and the port declares `octets` for the cases that hold octets. They
   * take them by default.
   */
  readonly readsOctets?: boolean;
  /**
   * Whether its reads take a string; `true` where unset. A format that reads octets alone is
   * asked of an `input` as its UTF-8 octets alone, and no input of it may hold a lone surrogate.
   */
  readonly readsStrings?: boolean;
  readonly sink?: SinkAdapter;
  /** The length of the run of digits that `option` bounds in `text`, where the format has one. */
  readonly digitRun?: (option: string, text: string) => number | undefined;
  /**
   * The figure an option holds where a case does not set it, as the README states it, for an
   * option that bounds a run of digits or the value: the bound a refusal for it then carries.
   */
  readonly optionDefault?: (option: string) => number | undefined;
  /** What else a case asks of the library beside its format, each difference a string. */
  readonly more?: (c: HubCase) => readonly string[];
  /**
   * The functions of the package the adapter calls through {@link recorded} for a case, by their
   * names, of every case's shape, one refused for its options among them: those {@link more}
   * asks, those its helpers that make or compare a value ask, and those making the format asks.
   * `again` is the value a text refused for a constraint on the value was read again to, as a
   * case states one, where there is one.
   */
  readonly moreRequired?: (c: HubCase, again?: Json) => readonly string[];
}

/** A library as the reader asks it: see this file's header. */
export interface Adapter {
  readonly hub: string;
  readonly formats: Readonly<Record<string, FormatAdapter>>;
  readonly declared?: Declarations;
  readonly own?: OwnCapabilities;
  readonly differences?: Differences;
  readonly counts: Counts;
  readonly limitBounds?: (
    format: string,
    limit: string,
    negative: boolean,
  ) => readonly (number | bigint)[];
  readonly exports: PackageExports;
}

/** The package's index, and what of it the reader sets aside, by name, each with its reason. */
export interface PackageExports {
  readonly index: object;
  readonly setAside: Readonly<Record<string, string>>;
}

/**
 * A capability of a hub's own, as its README states it: what in a case's content marks it.
 */
export type OwnCapabilities = Readonly<Record<string, (c: HubCase) => boolean>>;

/**
 * The capabilities a port declares it lacks, each with why. A reader skips exactly the cases
 * they mark, and one that marks no case of the suite fails it.
 */
export type Declarations = Readonly<Record<string, string>>;

/**
 * The cases on which this library answers otherwise than the suite, by id, each with why: the
 * hub's issue that states the difference. Such a case must differ. One that comes to hold fails,
 * so that the list never outlives its reason.
 */
export type Differences = Readonly<Record<string, string>>;

/**
 * What a suite comes to at the commit pinned: the cases judged, those that each capability the
 * port declares it lacks takes from them, by its name, and how many times over the suite the
 * reader asked each entry point, as {@link noteAsked} names it.
 */
export interface Counts {
  readonly run: number;
  readonly skipped: Readonly<Record<string, number>>;
  readonly asked: Readonly<Record<string, number>>;
}

// ── finding a hub ───────────────────────────────────────────────────────────────────────────

const REPOSITORY_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

function setting(name: string): string | undefined {
  const value = process.env[name];
  return value === undefined || value === '' ? undefined : value;
}

/**
 * The hub's `conformance/cases/`, or where it was looked for and not found. `hub` is the hub's
 * name, `ltr8-bytes`. It is looked for where `LTR8_HUB_<NAME>` names the hub's checkout, else in
 * the directory `LTR8_HUBS` names, else in this repository's `.references/hubs/`, which
 * `scripts/fetch-references.sh` fills at a pinned commit, else beside this repository.
 */
export function hubCases(
  hub: string,
): { readonly directory: string } | { readonly missing: string } {
  const name = hub.replace(/^ltr8-/u, '');
  const variable = `LTR8_HUB_${name.toUpperCase().replace(/-/gu, '_')}`;
  const named = setting(variable);
  const parent = setting('LTR8_HUBS');
  const candidates =
    named !== undefined
      ? [named]
      : parent !== undefined
        ? [join(parent, hub)]
        : [join(REPOSITORY_ROOT, '.references', 'hubs', hub), join(REPOSITORY_ROOT, '..', hub)];
  for (const candidate of candidates) {
    const directory = join(candidate, 'conformance', 'cases');
    if (existsSync(directory) && statSync(directory).isDirectory()) {
      return { directory };
    }
  }
  const looked = candidates.map((c) => join(c, 'conformance', 'cases')).join(' or ');
  return {
    missing:
      `${hub}'s suite is not at ${looked}: run scripts/fetch-references.sh, or set ${variable} ` +
      "to the hub's checkout, or LTR8_HUBS to the directory holding the hubs",
  };
}

// ── the README ──────────────────────────────────────────────────────────────────────────────

/** A fault of the suite: a breach of the contract, in a file, the README or the directory. */
export interface Fault {
  readonly file: string;
  readonly fault: string;
}

/** A refusal the hub's README lists as a limit, and the formats whose refusal it is a limit of. */
export interface ListedLimit {
  /** The reason or the constraint, as a case states it. */
  readonly refusal: string;
  readonly reads: readonly string[];
}

/**
 * A row of the README's table of each `max_length`'s default and ceiling: its formats, and the
 * options a case sets for the row to be its own.
 */
export interface LengthDefault {
  readonly formats: readonly string[];
  readonly with: readonly string[];
  readonly default: number;
  readonly ceiling: number;
}

/** A row of `## The bounds of a run of digits`. */
export interface DigitBound {
  readonly option: string;
  readonly formats: readonly string[];
  readonly reason: string;
}

/** A row of a table of options or constraints and the formats each is of. */
export interface OfRow {
  readonly name: string;
  readonly formats: readonly string[];
}

/** What the README states outside the contract that a reader reads. */
export interface Readme {
  readonly version: number;
  readonly limits: readonly ListedLimit[];
  readonly lengthDefaults: readonly LengthDefault[];
  readonly writerReasons: readonly OfRow[];
  readonly writerOptions: readonly OfRow[];
  readonly digitBounds: readonly DigitBound[];
  readonly exactBounds: readonly OfRow[];
  readonly unbroken: readonly OfRow[];
  readonly capabilities: ReadonlyMap<string, number>;
}

const NO_LIMIT = 'No refusal of this library is a limit.';
const NO_WRITER_REASON = "No format of this library has a writer's reason.";
const NO_WRITER_OPTION = "No option of this library is a writer's.";
const NO_CASE = 'no case:';
export const LIMITS_HEADING = 'The limits';
export const WRITER_REASONS_HEADING = "The writer's reasons";
export const WRITER_OPTIONS_HEADING = "The writer's options";
export const DIGIT_BOUNDS_HEADING = 'The bounds of a run of digits';
export const EXACT_BOUNDS_HEADING = "The bounds of a text's exact value";
export const UNBROKEN_HEADING = 'The constraints no write breaks';
export const CAPABILITIES_HEADING = 'The capabilities';

/**
 * The README's reading is the hub's `conformance/tools/ltr8cases.py`'s, function by function, so
 * that a README its checker passes is one this reader reads, and one it refuses is refused here:
 * `figure`, `section_of`, `single_section`, `table_rows`, `names_in`, `leading_names`,
 * `once_each`, `length_defaults`, `length_bound` and the checks of each section.
 */

/** `ltr8cases.py`'s `FIGURE`: `N` or `N,NNN`, with an optional ` KiB` or ` MiB`, and no other. */
const FIGURE = /^([0-9]+(?:,[0-9]{3})*)(?: ([KM]iB))?$/u;

/**
 * A figure as the README writes it, as `ltr8cases.py`'s `figure` reads it: `N` or `N,NNN`, with an
 * optional ` KiB` (1,024) or ` MiB` (1,048,576), in octets; `undefined` where it is none, or where
 * it is past 2^53 - 1, which this host holds no integer of exactly.
 */
export function figure(cell: string): number | undefined {
  const m = FIGURE.exec(cell);
  if (m === null) return undefined;
  const unit = m[2] === 'KiB' ? 1024 : m[2] === 'MiB' ? 1024 * 1024 : 1;
  const n = Number((m[1] ?? '').replace(/,/gu, '')) * unit;
  return Number.isSafeInteger(n) ? n : undefined;
}

/**
 * The version of the case format the README text states its cases are written to, or the fault
 * that refuses the suite: not one line stating a version before the contract, or a version this
 * reader does not read. `undefined` text is a README that is not there.
 */
export function versionOf(text: string | undefined): number | Fault {
  const reads = `this reader reads version ${VERSIONS.join(', ')}`;
  if (text === undefined) return { file: 'README.md', fault: `there is none, and ${reads}` };
  const lines = linesOf(text);
  const begin = lines.indexOf(COMMON_BEGIN);
  const stated = (begin < 0 ? lines : lines.slice(0, begin)).flatMap((line) => {
    const m = VERSION_LINE.exec(line);
    return m === null ? [] : [Number(m[1])];
  });
  if (stated.length === 0) {
    return { file: 'README.md', fault: `states no version of the case format, and ${reads}` };
  }
  if (stated.length > 1) {
    return {
      file: 'README.md',
      fault: `states the version of the case format ${String(stated.length)} times, and ${reads}`,
    };
  }
  const version = stated[0] ?? 0;
  return VERSIONS.includes(version)
    ? version
    : { file: 'README.md', fault: `states version ${String(version)}, and ${reads}` };
}

/** The README of `directory`'s text, or `undefined` where it has none. */
function readmeText(directory: string): string | undefined {
  const path = join(directory, 'README.md');
  return existsSync(path) ? readFileSync(path, 'utf8') : undefined;
}

/** The README's lines, each ended by a line feed, as `ltr8cases.py` splits them. */
function linesOf(text: string): readonly string[] {
  return text.replace(/\r\n/gu, '\n').split('\n');
}

/**
 * `section_of`: the lines of the section under the line `## heading`, the first such, to the next
 * line that begins `## ` or the contract's first marker; `undefined` where there is none.
 */
function sectionOf(lines: readonly string[], heading: string): readonly string[] | undefined {
  const start = lines.indexOf(`## ${heading}`);
  if (start < 0) return undefined;
  const after = lines.slice(start + 1);
  const end = after.findIndex((line) => line.startsWith('## ') || line === COMMON_BEGIN);
  return end < 0 ? after : after.slice(0, end);
}

/**
 * Each heading of a section given more than once, in the contract or outside it: a section's
 * second copy is what the contract does not describe, which a reader fails on, so the reader is
 * stricter here than the shared `ltr8cases.py`, which holds some sections alone to once.
 */
function headingsOnce(lines: readonly string[], faults: string[]): void {
  const seen = new Map<string, number>();
  for (const line of lines) {
    if (line.startsWith('## ')) seen.set(line.slice(3), (seen.get(line.slice(3)) ?? 0) + 1);
  }
  for (const [heading, times] of seen) {
    if (times > 1) faults.push(`its heading ${heading} is given ${String(times)} times`);
  }
}

/** A table's row, its cells as `ltr8cases.py`'s `table_rows` gives them, each trimmed. */
export type Cells = readonly string[];

/** The cells of a line of a table: the line trimmed, its pipes at either end taken away, split. */
function cellsOf(line: string): Cells {
  return line
    .trim()
    .replace(/^\|+/u, '')
    .replace(/\|+$/u, '')
    .split('|')
    .map((cell) => cell.trim());
}

/**
 * `table_rows`: the rows of the table in `section` whose first header cell is `header`, but its
 * rules; `undefined` where there is no such table.
 */
export function tableRows(
  section: readonly string[],
  header: string,
): readonly Cells[] | undefined {
  let rows: Cells[] | undefined;
  for (const line of section) {
    if (!line.startsWith('|')) {
      if (rows !== undefined) break;
      continue;
    }
    const cells = cellsOf(line);
    if (rows === undefined) {
      if (cells[0] === header) rows = [];
    } else if (!/^[|: -]*$/u.test(line)) {
      rows.push(cells);
    }
  }
  return rows;
}

/** `names_in`: each name a cell holds in backquotes. */
export function namesIn(cell: string | undefined): readonly string[] {
  return [...(cell ?? '').matchAll(/`([^`]+)`/gu)].map((m) => m[1] ?? '');
}

/**
 * `leading_names`: the name in backquotes that leads each `, `-separated item of a cell; what
 * follows it, as `with` and an option, or a note, is no name of a format.
 */
export function leadingNames(cell: string | undefined): readonly string[] {
  return (cell ?? '').split(', ').flatMap((item) => {
    const m = /^`([^`]+)`/u.exec(item);
    return m === null ? [] : [m[1] ?? ''];
  });
}

/** `once_each`: a row's name given twice under `heading`, and a format twice in one row. */
function onceEach(
  heading: string,
  name: string,
  formats: readonly string[],
  seen: Set<string>,
  faults: string[],
): void {
  if (seen.has(name)) faults.push(`its ${name} has two rows under ${heading}`);
  seen.add(name);
  const twice = [...new Set(formats.filter((f, at) => formats.indexOf(f) !== at))].sort();
  for (const f of twice)
    faults.push(`its ${f} is named twice in the row of ${name} under ${heading}`);
}

/**
 * The rows of a table of names and the formats of each, under `heading`, whose first header cell
 * is `header`: each row's first cell one name, its second the formats, as `ltr8cases.py` reads
 * the writer's reasons, the writer's options, the limits, the bounds of a run of digits and of a
 * text's exact value, and the constraints no write breaks. A row of no one name, or of no format,
 * is a fault, and so is a section that says `none` and holds a table, or that does neither.
 */
function ofTable(
  lines: readonly string[],
  heading: string,
  header: string,
  faults: string[],
  how: {
    readonly none?: string;
    readonly optional?: boolean;
    readonly noEmpty?: boolean;
    /** Whether each name is given once in the table, as `once_each` holds it. */
    readonly single?: boolean;
    readonly cells?: number;
    readonly row?: (cells: Cells, name: string, formats: readonly string[]) => void;
  },
): readonly OfRow[] {
  // `single_section` of the Python: a heading given twice is faulted of every section, by
  // headingsOnce, so each section is read as `section_of` reads it.
  const section = sectionOf(lines, heading);
  if (section === undefined) {
    if (how.optional !== true) faults.push(`has no section ${heading}`);
    return [];
  }
  const rows = tableRows(section, header);
  const none = how.none;
  if (none !== undefined && section.includes(none)) {
    if (rows !== undefined) faults.push(`its section ${heading} says none, and lists some`);
    return [];
  }
  if (rows === undefined) {
    faults.push(`its section ${heading} has no table of ${header}`);
    return [];
  }
  if (how.noEmpty === true && rows.length === 0) {
    faults.push(`its section ${heading} has a table of no row, where none has no section`);
  }
  const out: OfRow[] = [];
  const seen = new Set<string>();
  for (const cells of rows) {
    const names = namesIn(cells[0]);
    if (cells.length < (how.cells ?? 2) || names.length !== 1) {
      faults.push(`a row of ${heading}, ${cells[0] ?? ''}, names no one name or lacks a cell`);
      continue;
    }
    const name = names[0] ?? '';
    const formats = leadingNames(cells[1]);
    if (how.single === true) onceEach(heading, name, formats, seen, faults);
    if (formats.length === 0) faults.push(`its ${name} under ${heading} is of no format`);
    how.row?.(cells, name, formats);
    out.push({ name, formats });
  }
  return out;
}

/**
 * `length_defaults` and `check_ceilings`: the table of `` `max_length` of ``, `Default` and
 * `Ceiling` under `## The limits`, a row for each format, which may go on with `, with` and
 * options: its default is then a case's only where the case sets each of them. A row of no format
 * or of three cells, a figure that is none, a format given two rows, and a ceiling not eight times
 * its default, are faults.
 */
function lengthDefaultsOf(section: readonly string[], faults: string[]): readonly LengthDefault[] {
  const out: LengthDefault[] = [];
  const listed = new Set<string>();
  for (const cells of tableRows(section, '`max_length` of') ?? []) {
    const formats = leadingNames(cells[0]);
    if (cells.length !== 3 || formats.length === 0) {
      faults.push(
        `a row of the ceilings of max_length, ${cells[0] ?? ''}, names no format or figure`,
      );
      continue;
    }
    const standing = figure(cells[1] ?? '');
    const ceiling = figure(cells[2] ?? '');
    if (standing === undefined || ceiling === undefined) {
      faults.push(`the row of the ceilings of max_length of ${formats.join(', ')} has no figures`);
      continue;
    }
    for (const f of formats) {
      if (listed.has(f)) faults.push(`its format ${f} has two rows of the ceilings of max_length`);
      listed.add(f);
    }
    if (ceiling !== 8 * standing) {
      faults.push(
        `the ceiling of max_length of ${formats.join(', ')} is ${cells[2] ?? ''}, not eight ` +
          `times its default ${cells[1] ?? ''}`,
      );
    }
    const withs = (cells[0] ?? '')
      .split(', ')
      .filter((item) => item.startsWith('with '))
      .flatMap((item) => namesIn(item));
    out.push({ formats, with: withs, default: standing, ceiling });
  }
  return out;
}

/**
 * The limits the README lists under `## The limits`: a row of the table headed `Refusal` for each,
 * or none where the section says so; and the second table, of each `max_length`'s default and
 * ceiling. Each fault is pushed to `faults`.
 */
export function limitsOf(
  lines: readonly string[],
  faults: string[],
): { readonly limits: readonly ListedLimit[]; readonly lengthDefaults: readonly LengthDefault[] } {
  const section = sectionOf(lines, LIMITS_HEADING);
  if (section === undefined) {
    faults.push(`has no section ${LIMITS_HEADING}`);
    return { limits: [], lengthDefaults: [] };
  }
  const limits = ofTable(lines, LIMITS_HEADING, 'Refusal', faults, { none: NO_LIMIT }).map(
    (row) => ({ refusal: row.name, reads: row.formats }),
  );
  return { limits, lengthDefaults: lengthDefaultsOf(section, faults) };
}

/**
 * The README of `directory`, read: its version first, and no other section where that is not one
 * this reader reads; then each section outside the contract a reader reads, as `ltr8cases.py`
 * reads it. Each fault found is the suite's.
 */
export function readReadme(directory: string): Readme | readonly Fault[] {
  const text = readmeText(directory);
  const version = versionOf(text);
  if (typeof version !== 'number') return [version];
  if (text === undefined) return [{ file: 'README.md', fault: 'there is none' }];
  return readmeOf(text, version);
}

/** The README's text read, of the version `version`, or its faults. */
export function readmeOf(text: string, version: number): Readme | readonly Fault[] {
  const faults: string[] = [];
  if (text.includes('\r')) {
    faults.push('holds a carriage return, where a line ends with a line feed alone');
  }
  const lines = linesOf(text);
  headingsOnce(lines, faults);
  const { limits, lengthDefaults } = limitsOf(lines, faults);
  const digitBounds: DigitBound[] = [];
  ofTable(lines, DIGIT_BOUNDS_HEADING, 'Option', faults, {
    optional: true,
    cells: 3,
    row: (cells, option, formats) => {
      const reasons = namesIn(cells[2]);
      if (reasons.length === 1) {
        digitBounds.push({ option, formats, reason: reasons[0] ?? '' });
      } else {
        faults.push(`its bound of a run of digits ${option} names no one reason`);
      }
    },
  });
  const writerReasons = ofTable(lines, WRITER_REASONS_HEADING, 'Reason', faults, {
    none: NO_WRITER_REASON,
    row: (cells, reason) => {
      const last = cells.length > 2 ? (cells[cells.length - 1] ?? '') : '';
      const why = last.startsWith(NO_CASE) && last.slice(NO_CASE.length).trim() !== '';
      if (last.startsWith(NO_CASE) && !why) {
        faults.push(`the row of the writer's reason ${reason} says no case, not why`);
      } else if (last.startsWith('no case') && !why) {
        faults.push(`the row of the writer's reason ${reason} does not begin ${NO_CASE}`);
      }
    },
  });
  const writerOptions = ofTable(lines, WRITER_OPTIONS_HEADING, 'Option', faults, {
    none: NO_WRITER_OPTION,
  });
  const exactBounds = ofTable(lines, EXACT_BOUNDS_HEADING, 'Option', faults, {
    optional: true,
    single: true,
    noEmpty: true,
  });
  const unbroken = ofTable(lines, UNBROKEN_HEADING, 'Constraint', faults, {
    optional: true,
    single: true,
    noEmpty: true,
    cells: 3,
    row: (cells, constraint) => {
      if ((cells[cells.length - 1] ?? '') === '') {
        faults.push(`its row of ${constraint} under ${UNBROKEN_HEADING} says not why`);
      }
    },
  });
  // `check_capabilities`: each row of the section, a name in backquotes and its count.
  const capabilities = new Map<string, number>();
  let within = false;
  for (const line of lines) {
    if (line.startsWith('## ')) within = line === `## ${CAPABILITIES_HEADING}`;
    const row = within ? /^\| `([^`]+)` \| ([0-9,]+) \|/u.exec(line) : null;
    if (row !== null) capabilities.set(row[1] ?? '', Number((row[2] ?? '').replace(/,/gu, '')));
  }
  for (const answer of ANSWERS) {
    if (!capabilities.has(answer)) faults.push(`its capabilities have no row of ${answer}`);
  }
  const readme: Readme = {
    version,
    limits,
    lengthDefaults,
    writerReasons,
    writerOptions,
    digitBounds,
    exactBounds,
    unbroken,
    capabilities,
  };
  return faults.length > 0 ? faults.map((fault) => ({ file: 'README.md', fault })) : readme;
}

/** The formats as the reader holds cases to them: each listing with the README's tables. */
export function formatsOf(
  listings: Readonly<Record<string, Listing>>,
  readme: Readme,
): Readonly<Record<string, Format>> {
  const of = (rows: readonly OfRow[], format: string) =>
    rows.filter((row) => row.formats.includes(format)).map((row) => row.name);
  return Object.fromEntries(
    Object.entries(listings).map(([name, listing]) => [
      name,
      {
        ...listing,
        writerReasons: of(readme.writerReasons, name),
        writerOptions: of(readme.writerOptions, name),
      },
    ]),
  );
}

/**
 * Where the README's tables and the formats part: a table that names a format the library has
 * not, a writer's option, a bound of a run of digits or of an exact value that is no option of its
 * format, a reason of a run of digits that is no reason of its format, a constraint no write
 * breaks that is no constraint of its format, a limit that is neither a reason nor a constraint of
 * a format it reads or is a writer's reason alone, and a format with a `max_length` that has no
 * row of a default.
 */
export function readmeFaults(
  readme: Readme,
  formats: Readonly<Record<string, Format>>,
): readonly Fault[] {
  const faults: string[] = [];
  const known = (format: string, table: string): Format | undefined => {
    const found = formats[format];
    if (found === undefined) faults.push(`its table ${table} names the format ${format}`);
    return found;
  };
  const options = (rows: readonly OfRow[], heading: string, what: string) => {
    for (const row of rows) {
      for (const f of row.formats) {
        const format = known(f, heading);
        if (format !== undefined && !format.options.includes(row.name)) {
          faults.push(`its ${what} ${row.name} is no option of ${f}`);
        }
      }
    }
  };
  for (const row of readme.writerReasons) {
    for (const f of row.formats) known(f, WRITER_REASONS_HEADING);
  }
  options(readme.writerOptions, WRITER_OPTIONS_HEADING, "writer's option");
  options(readme.exactBounds, EXACT_BOUNDS_HEADING, "bound of a text's exact value");
  for (const row of readme.digitBounds) {
    for (const f of row.formats) {
      const format = known(f, DIGIT_BOUNDS_HEADING);
      if (format === undefined) continue;
      if (!format.options.includes(row.option)) {
        faults.push(`its bound of a run of digits ${row.option} is no option of ${f}`);
      }
      if (format.reasons[row.reason] === undefined) {
        faults.push(`its reason of a run of digits ${row.reason} is no reason of ${f}`);
      }
    }
  }
  for (const row of readme.unbroken) {
    for (const f of row.formats) {
      const format = known(f, UNBROKEN_HEADING);
      if (format !== undefined && !format.constraints.includes(row.name)) {
        faults.push(`its constraint no write breaks ${row.name} is no constraint of ${f}`);
      } else if (format !== undefined && !format.writes && format.writesByText !== true) {
        faults.push(`its format ${f} writes no value, so no row of ${UNBROKEN_HEADING}`);
      }
    }
  }
  for (const limit of readme.limits) {
    for (const f of limit.reads) {
      const format = known(f, LIMITS_HEADING);
      if (format === undefined) continue;
      const isReason = format.reasons[limit.refusal] !== undefined;
      if (!isReason && !format.constraints.includes(limit.refusal)) {
        faults.push(`its limit ${limit.refusal} is neither a reason nor a constraint of ${f}`);
      }
      if (!isReason && format.writerReasons.includes(limit.refusal)) {
        faults.push(`its limit ${limit.refusal} is a writer's reason of ${f} alone`);
      }
    }
  }
  for (const row of readme.lengthDefaults) {
    for (const f of row.formats) {
      const format = known(f, LIMITS_HEADING);
      if (format !== undefined && !format.constraints.includes('max_length')) {
        faults.push(`its format ${f} has no max_length constraint, and a row of its ceiling`);
      }
    }
  }
  for (const [name, format] of Object.entries(formats)) {
    const listed = readme.lengthDefaults.some((row) => row.formats.includes(name));
    if (format.constraints.includes('max_length') && !listed) {
      faults.push(`its ceilings of max_length have no row of ${name}`);
    }
  }
  return faults.map((fault) => ({ file: 'README.md', fault }));
}

/**
 * `length_bound`: the figure `length` holds a text of `format` to under `options`: the option as
 * set, or the README's default of `max_length`, of the format's one row, where the case sets each
 * option the row names after `with`, and none of them `false`. `undefined` where it holds none.
 */
export function lengthBound(
  readme: Readme,
  format: string,
  options: Options | undefined,
  length: string,
): number | undefined {
  if (options !== undefined && length in options) {
    const set = options[length];
    return typeof set === 'number' && Number.isInteger(set) ? set : undefined;
  }
  if (length !== 'max_length') return undefined;
  // `length_bound`: the format's one row, where the case sets each option it names, not `false`.
  const row = readme.lengthDefaults.find((r) => r.formats.includes(format));
  if (row === undefined) return undefined;
  const sets = (o: string) => options?.[o] !== undefined && options[o] !== false;
  return row.with.every(sets) ? row.default : undefined;
}

/**
 * The ceiling of `max_length` of `format` under `options`, by the format's one row of the README,
 * where the case sets each option the row names; or none. A format made to spell a text, with no
 * constraint of the case's, holds `max_length` at it, and not at its default.
 */
export function lengthCeiling(
  readme: Readme,
  format: string,
  options: Options | undefined,
): number | undefined {
  const row = readme.lengthDefaults.find((r) => r.formats.includes(format));
  if (row === undefined) return undefined;
  const sets = (o: string) => options?.[o] !== undefined && options[o] !== false;
  return row.with.every(sets) ? row.ceiling : undefined;
}

/** `options` with `max_length` at the format's ceiling, where it has one and holds the length. */
function atCeiling(hub: Hub, c: HubCase, options: Options): Options {
  const format = hub.formats[c.format];
  const ceiling = lengthCeiling(hub.readme, c.format, options);
  return ceiling === undefined || format?.constraints.includes('max_length') !== true
    ? options
    : { ...options, max_length: ceiling };
}

/** Whether a count breaks `length`'s bound. */
export function breaks(length: string, bound: number, count: number): boolean {
  if (length === 'min_length') return count < bound;
  if (length === 'max_length') return count > bound;
  return count !== bound;
}

// ── reading a suite ─────────────────────────────────────────────────────────────────────────

/** A case that failed: its id, and each thing that differed. */
export interface Failure {
  readonly id: string;
  readonly differences: readonly string[];
}

/** One file of a suite: its well-formed cases, and its faults. */
export interface SuiteFile {
  readonly name: string;
  readonly cases: readonly HubCase[];
  readonly faults: readonly Fault[];
}

/** A suite as read: its files, and the faults of the directory. */
export interface Suite {
  readonly directory: string;
  readonly files: readonly SuiteFile[];
  readonly faults: readonly Fault[];
}

const CASE_KEYS = [
  'id',
  'format',
  'options',
  'input',
  'octets',
  'value',
  'refused',
  'accepted',
  'written',
] as const;
const REFUSAL_KEYS = ['reason', 'index', 'constraint', 'count', 'options'] as const;
const NAME = /^[a-z0-9-]+(\.[a-z0-9-]+)*$/u;
const OCTETS = /^([0-9a-f]{2})*$/u;

/**
 * Reads every file of the suite in `directory`, holding each to the contract. `formats` is what
 * the hub's README lists, by format, and `readme` what else it states.
 */
export function readSuite(
  directory: string,
  formats: Readonly<Record<string, Format>>,
  readme: Readme,
): Suite {
  const faults: Fault[] = [];
  const files: SuiteFile[] = [];
  const ids = new Map<string, string>();
  const names = readdirSync(directory)
    .filter((name) => name.endsWith('.json'))
    .sort();
  if (names.length === 0) {
    faults.push({ file: directory, fault: 'the suite holds no .json file' });
  }
  for (const name of names) {
    const path = join(directory, name);
    if (!lstatSync(path).isFile()) {
      faults.push({ file: name, fault: 'is named as a file of the suite and is no regular file' });
      continue;
    }
    files.push(readFile(name, readFileSync(path), formats, readme, ids));
  }
  if (names.length > 0 && files.every((file) => file.cases.length === 0)) {
    faults.push({ file: directory, fault: 'no file of the suite holds a case' });
  }
  return { directory, files, faults };
}

function readFile(
  name: string,
  bytes: Uint8Array,
  formats: Readonly<Record<string, Format>>,
  readme: Readme,
  ids: Map<string, string>,
): SuiteFile {
  const faults: Fault[] = [];
  const fault = (text: string): void => {
    faults.push({ file: name, fault: text });
  };
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i] ?? 0;
    if (byte !== 0x0a && (byte < 0x20 || byte > 0x7e)) {
      fault(`byte ${String(i)} is 0x${byte.toString(16)}, neither printable ASCII nor a line feed`);
      return { name, cases: [], faults };
    }
  }
  const text = new TextDecoder('utf-8').decode(bytes);
  let root: unknown;
  try {
    root = JSON.parse(text);
  } catch (e) {
    fault(`is not JSON: ${e instanceof Error ? e.message : String(e)}`);
    return { name, cases: [], faults };
  }
  if (!isObject(root)) {
    fault('is not one JSON object');
    return { name, cases: [], faults };
  }
  const nullAt = findNull(root, '');
  if (nullAt !== undefined) {
    fault(`holds null at ${nullAt}`);
    return { name, cases: [], faults };
  }
  const family = name.slice(0, -'.json'.length);
  const keys = Object.keys(root);
  if (keys.join(',') !== 'family,about,cases') {
    fault(`its keys are ${keys.join(', ')}, not family, about, cases`);
    return { name, cases: [], faults };
  }
  if (root.family !== family) {
    fault(`its family is ${JSON.stringify(root.family)}, not its name`);
  }
  const about = root.about;
  if (typeof about !== 'string' || !about.endsWith('.')) {
    fault('its about is not a string ending in "."');
  }
  const listed = root.cases;
  if (!Array.isArray(listed)) {
    fault('its cases are not an array');
    return { name, cases: [], faults };
  }
  const cases: HubCase[] = [];
  listed.forEach((raw: unknown, at) => {
    const read = readCase(raw, family, formats, readme);
    if (typeof read === 'string') {
      const id = isObject(raw) && typeof raw.id === 'string' ? raw.id : `case ${String(at)}`;
      fault(`${id}: ${read}`);
      return;
    }
    const before = ids.get(read.id);
    if (before !== undefined) {
      fault(`${read.id}: the id is also in ${before}`);
      return;
    }
    ids.set(read.id, name);
    cases.push(read);
  });
  // The layout is fixed, so a file written back from what was read is the file: keys out of
  // order, a key held twice, a space out of place and an escape of another spelling each differ.
  if (faults.length === 0 && typeof about === 'string') {
    const written = fileText(family, about, listed as readonly Json[]);
    if (written !== text) {
      fault(`is not laid out as the contract fixes: ${firstDifference(text, written)}`);
    }
  }
  return { name, cases, faults };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Whether a JSON value is an object of fields. */
export function isFields(value: Json | undefined): value is Readonly<Record<string, Json>> {
  return typeof value === 'object' && !Array.isArray(value);
}

function findNull(value: unknown, at: string): string | undefined {
  if (value === null) {
    return at === '' ? 'the root' : at;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const found = findNull(value[i], `${at}[${String(i)}]`);
      if (found !== undefined) return found;
    }
  } else if (isObject(value)) {
    for (const [key, member] of Object.entries(value)) {
      const found = findNull(member, `${at}.${key}`);
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

/** The case, or what breaches the contract in it. */
function readCase(
  raw: unknown,
  family: string,
  formats: Readonly<Record<string, Format>>,
  readme: Readme,
): HubCase | string {
  if (!isObject(raw)) return 'is not an object';
  const keys = Object.keys(raw);
  const unknown = keys.filter((key) => !(CASE_KEYS as readonly string[]).includes(key));
  if (unknown.length > 0)
    return `holds the key ${unknown.join(', ')}, which the contract does not name`;
  const bad = badNumber(raw);
  if (bad !== undefined) return bad;

  const id = raw.id;
  if (
    typeof id !== 'string' ||
    !id.startsWith(`${family}.`) ||
    !NAME.test(id.slice(family.length + 1))
  ) {
    return `its id ${JSON.stringify(id)} is not ${family}.NAME`;
  }
  const formatName = raw.format;
  if (typeof formatName !== 'string') return 'its format is not a string';
  const format = formats[formatName];
  if (format === undefined) return `its format ${formatName} is not one the README lists`;

  let options: Options | undefined;
  if ('options' in raw) {
    if (!isObject(raw.options)) return 'its options are not an object';
    const read = textsIn(raw.options as Json);
    if (read instanceof TextFault) return `its options hold a text that ${read.fault}`;
    options = read as Record<string, Json>;
    for (const option of Object.keys(options)) {
      if (!format.options.includes(option)) {
        return `its option ${option} is not one the README lists for ${formatName}`;
      }
    }
  }

  const given = (['input', 'octets', 'value'] as const).filter((key) => key in raw);
  if (given.length > 1) return `holds ${given.join(' and ')}, and at most one is allowed`;
  let input: string | undefined;
  let octets: Uint8Array | undefined;
  if ('input' in raw) {
    const text = textValue(raw.input);
    if (typeof text !== 'string') return `its input ${text.fault}`;
    input = text;
  }
  if ('octets' in raw) {
    const digits = raw.octets;
    if (typeof digits !== 'string' || !OCTETS.test(digits))
      return 'its octets are not lower-case base16';
    octets = octetsOf(digits);
  }
  let written: string | undefined;
  if ('written' in raw) {
    const text = textValue(raw.written);
    if (typeof text !== 'string') return `its written ${text.fault}`;
    written = text;
  }
  let value: Json | undefined;
  if ('value' in raw) {
    const read = textsIn(raw.value as Json);
    if (read instanceof TextFault) return `its value holds a text that ${read.fault}`;
    value = read;
  }
  let accepted: Json | undefined;
  if ('accepted' in raw) {
    const read = textsIn(raw.accepted as Json);
    if (read instanceof TextFault) return `its accepted holds a text that ${read.fault}`;
    accepted = read;
  }

  let refused: Refusal | undefined;
  if ('refused' in raw) {
    const textCount =
      input !== undefined
        ? codePointLength(input)
        : octets === undefined
          ? undefined
          : octetCodePoints(octets);
    const read = readRefusal(raw.refused, format, formatName, given[0], {
      readme,
      options,
      textCount,
    });
    if (typeof read === 'string') return read;
    refused = read;
  }
  const answers = (['refused', 'accepted', 'written'] as const).filter((key) => key in raw);
  if (format.writesByText === true && (value !== undefined || written !== undefined)) {
    const holds = value === undefined ? 'written' : 'a value';
    return `holds ${holds}, and ${formatName} is written by its text alone`;
  }
  switch (given[0]) {
    case 'input':
    case 'octets': {
      if ('refused' in raw ? answers.length !== 1 : !('accepted' in raw)) {
        return 'holds a text, and not exactly one of refused and accepted';
      }
      if ('accepted' in raw && 'written' in raw !== format.writes) {
        return format.writes
          ? `is accepted with no written, and ${formatName} writes`
          : `holds written, and ${formatName}'s reads hold none`;
      }
      if (refused?.options === true) return 'holds a text, and its refusal is of the options';
      // An index counts the code points of the text, or its octets, and its end is its length.
      if (refused?.index !== undefined) {
        const end = input === undefined ? (octets?.length ?? 0) : codePointLength(input);
        if (refused.index > end) {
          return `its index ${String(refused.index)} is past the end of its text, of length ${String(end)}`;
        }
      }
      if (format.answersWhether === true) {
        if (refused !== undefined) {
          return `holds a text refused, and ${formatName} answers only whether a text is of it`;
        }
        if (typeof accepted !== 'boolean') {
          return `its accepted is no boolean, and ${formatName} answers only whether`;
        }
      }
      break;
    }
    case 'value': {
      if (answers.length !== 1 || 'accepted' in raw) {
        return 'holds a value, and not exactly one of refused and written';
      }
      if (refused?.options === true) return 'holds a value, and its refusal is of the options';
      const constraint = refused?.constraint;
      if (
        constraint !== undefined &&
        readme.unbroken.some((row) => row.name === constraint && row.formats.includes(formatName))
      ) {
        return `holds a value refused for ${constraint}, which the README says no write breaks`;
      }
      break;
    }
    case undefined:
      if (refused?.options !== true || answers.length !== 1 || options === undefined) {
        return 'holds no text and no value, and is not refused for its options';
      }
      break;
  }
  return {
    id,
    format: formatName,
    ...(options === undefined ? {} : { options }),
    ...(input === undefined ? {} : { input }),
    ...(octets === undefined ? {} : { octets }),
    ...(value === undefined ? {} : { value }),
    ...(refused === undefined ? {} : { refused }),
    ...(accepted === undefined ? {} : { accepted }),
    ...(written === undefined ? {} : { written }),
  };
}

/** What a refusal's count is judged by: the README, the case's options and its text's length. */
interface CountContext {
  readonly readme: Readme;
  readonly options: Options | undefined;
  /** The code points of the text read, or `undefined` of a value. */
  readonly textCount: number | undefined;
}

function readRefusal(
  raw: unknown,
  format: Format,
  formatName: string,
  given: 'input' | 'octets' | 'value' | undefined,
  context: CountContext,
): Refusal | string {
  if (!isObject(raw)) return 'its refused is not an object';
  const keys = Object.keys(raw);
  const unknown = keys.filter((key) => !(REFUSAL_KEYS as readonly string[]).includes(key));
  if (unknown.length > 0) return `its refusal holds the key ${unknown.join(', ')}`;
  const kinds = (['reason', 'constraint', 'options'] as const).filter((key) => key in raw);
  if (kinds.length !== 1)
    return 'its refusal holds not exactly one of reason, constraint and options';
  if ('index' in raw && kinds[0] !== 'reason') return 'its refusal holds an index and no reason';
  const bounding =
    typeof raw.constraint === 'string' && LENGTH_CONSTRAINTS.includes(raw.constraint);
  if ('count' in raw && !bounding) {
    return 'its refusal holds a count beside no constraint that bounds a length';
  }
  const kind = kinds[0];
  if (kind === 'reason') {
    const reason = raw.reason;
    if (typeof reason !== 'string') return 'its reason is not a string';
    const index = raw.index;
    if (index !== undefined && (typeof index !== 'number' || index < 0)) {
      return 'its index is not an integer of zero or more';
    }
    const writers = format.writerReasons;
    if (given === 'value') {
      if (format.reasons[reason] === undefined && !writers.includes(reason)) {
        return `its reason ${reason} is not one the README lists for ${formatName}`;
      }
      if (index !== undefined) return 'refuses a value at an index, and a value has no position';
      return { reason };
    }
    const positioned = format.reasons[reason];
    if (positioned === undefined) {
      return writers.includes(reason)
        ? `its reason ${reason} is a writer's alone, beside a text read`
        : `its reason ${reason} is not one the README lists for ${formatName}`;
    }
    if (positioned !== (index !== undefined)) {
      return positioned
        ? `its reason ${reason} names a position, and it states no index`
        : `its reason ${reason} names no position, and it states an index`;
    }
    return index === undefined ? { reason } : { reason, index };
  }
  if (kind === 'constraint') {
    const constraint = raw.constraint;
    if (typeof constraint !== 'string') return 'its constraint is not a string';
    if (!format.constraints.includes(constraint)) {
      return `its constraint ${constraint} is not one the README lists for ${formatName}`;
    }
    if (!bounding) return { constraint };
    const count = raw.count;
    if (count !== undefined && (typeof count !== 'number' || count < 0)) {
      return 'its count is not an integer of zero or more';
    }
    // A read's refusal for a length of two units holds a count exactly where its text breaks the
    // bound; a write's always holds one, and so does every other refusal for a length.
    const twoUnits = format.twoUnitLengths?.includes(constraint) === true && given !== 'value';
    const bound = lengthBound(context.readme, formatName, context.options, constraint);
    const within =
      twoUnits &&
      bound !== undefined &&
      context.textCount !== undefined &&
      !breaks(constraint, bound, context.textCount);
    if (within) {
      return count === undefined
        ? { constraint }
        : `its ${constraint} is of two units, its text within the bound, and it holds a count`;
    }
    if (count === undefined) {
      return `its constraint ${constraint} bounds a length, and the refusal holds no count`;
    }
    return { constraint, count };
  }
  return raw.options === true ? { options: true } : 'its refusal of the options is not true';
}

/** A number that is no integer of magnitude at most 2^53 - 1, anywhere in the case. */
function badNumber(value: unknown): string | undefined {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value)
      ? undefined
      : `holds the number ${String(value)}, no integer to 2^53 - 1`;
  }
  if (Array.isArray(value)) {
    for (const member of value) {
      const bad = badNumber(member);
      if (bad !== undefined) return bad;
    }
  } else if (isObject(value)) {
    for (const member of Object.values(value)) {
      const bad = badNumber(member);
      if (bad !== undefined) return bad;
    }
  }
  return undefined;
}

function isHigh(unit: number): boolean {
  return unit >= 0xd800 && unit <= 0xdbff;
}

function isLow(unit: number): boolean {
  return unit >= 0xdc00 && unit <= 0xdfff;
}

/** Whether the string holds a surrogate that is no half of a pair. */
export function hasLoneSurrogate(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    if (isHigh(unit)) {
      if (i + 1 < text.length && isLow(text.charCodeAt(i + 1))) {
        i++;
        continue;
      }
      return true;
    }
    if (isLow(unit)) return true;
  }
  return false;
}

function holdsLoneSurrogate(value: Json): boolean {
  if (typeof value === 'string') return hasLoneSurrogate(value);
  if (Array.isArray(value)) return (value as readonly Json[]).some(holdsLoneSurrogate);
  if (typeof value === 'object') return Object.values(value).some(holdsLoneSurrogate);
  return false;
}

/** What breaches the contract in a text within a case. */
class TextFault {
  constructor(readonly fault: string) {}
}

/**
 * Every text within a value, an accepted value or the options read to its string: a JSON string
 * holding no lone surrogate, or an array of integers one of which is a surrogate, which no shape
 * a hub gives a value holds but as a text. Answers the fault of the first text that is neither.
 */
function textsIn(value: Json): Json | TextFault {
  if (typeof value === 'string') {
    return hasLoneSurrogate(value) ? new TextFault('is a string holding a lone surrogate') : value;
  }
  if (Array.isArray(value)) {
    const members = value as readonly Json[];
    if (
      members.some((m) => typeof m === 'number' && m >= 0xd800 && m <= 0xdfff) &&
      members.every((m) => typeof m === 'number')
    ) {
      const text = textValue(members);
      return typeof text === 'string' ? text : new TextFault(text.fault);
    }
    const out: Json[] = [];
    for (const member of members) {
      const read = textsIn(member);
      if (read instanceof TextFault) return read;
      out.push(read);
    }
    return out;
  }
  if (typeof value === 'object') {
    const out: Record<string, Json> = {};
    for (const [key, member] of Object.entries(value)) {
      const read = textsIn(member);
      if (read instanceof TextFault) return read;
      out[key] = read;
    }
    return out;
  }
  return value;
}

/** A text value as a string: a JSON string, or the array of code points of a lone surrogate's. */
function textValue(raw: unknown): string | { readonly fault: string } {
  if (typeof raw === 'string') {
    return hasLoneSurrogate(raw) ? { fault: 'is a string holding a lone surrogate' } : raw;
  }
  if (!Array.isArray(raw)) return { fault: 'is neither a string nor an array of code points' };
  let text = '';
  let lone = false;
  for (let i = 0; i < raw.length; i++) {
    const point: unknown = raw[i];
    if (typeof point !== 'number' || !Number.isInteger(point) || point < 0 || point > 0x10ffff) {
      return { fault: 'is an array holding what is no code point' };
    }
    if (isHigh(point) && isLow(typeof raw[i + 1] === 'number' ? (raw[i + 1] as number) : 0)) {
      return { fault: 'is an array holding a high surrogate directly followed by a low one' };
    }
    lone ||= point >= 0xd800 && point <= 0xdfff;
    text += String.fromCodePoint(point);
  }
  return lone ? text : { fault: 'is an array of code points holding no lone surrogate' };
}

// ── the layout of a file ────────────────────────────────────────────────────────────────────

/** A file of a suite as the contract lays it out, which is how a file is written. */
export function fileText(family: string, about: string, cases: readonly Json[]): string {
  const lines = cases.map((c) => jsonText(c, CASE_KEYS));
  const head = `{"family": ${stringText(family)}, "about": ${stringText(about)}, "cases": [`;
  return `${head}\n${lines.join(',\n')}${lines.length > 0 ? '\n' : ''}]}\n`;
}

/** The value as the layout writes it: `order` the keys of this object, every other's ascending. */
export function jsonText(value: Json, order?: readonly string[]): string {
  if (typeof value === 'string') return stringText(value);
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    return `[${(value as readonly Json[]).map((member) => jsonText(member)).join(', ')}]`;
  }
  const object = value as Readonly<Record<string, Json>>;
  const keys =
    order !== undefined
      ? order.filter((name) => name in object)
      : Object.keys(object).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${keys
    .map((name) => {
      const member = object[name] ?? '';
      const inner = order === CASE_KEYS && name === 'refused' ? REFUSAL_KEYS : undefined;
      return `${stringText(name)}: ${jsonText(member, inner)}`;
    })
    .join(', ')}}`;
}

function stringText(text: string): string {
  let out = '"';
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    switch (unit) {
      case 0x22:
        out += '\\"';
        break;
      case 0x5c:
        out += '\\\\';
        break;
      case 0x08:
        out += '\\b';
        break;
      case 0x0c:
        out += '\\f';
        break;
      case 0x0a:
        out += '\\n';
        break;
      case 0x0d:
        out += '\\r';
        break;
      case 0x09:
        out += '\\t';
        break;
      default:
        out +=
          unit < 0x20 || unit > 0x7e
            ? `\\u${unit.toString(16).padStart(4, '0')}`
            : String.fromCharCode(unit);
    }
  }
  return `${out}"`;
}

function firstDifference(actual: string, expected: string): string {
  let at = 0;
  while (at < actual.length && at < expected.length && actual[at] === expected[at]) at++;
  const line = actual.slice(0, at).split('\n').length;
  const show = (text: string): string => JSON.stringify(text.slice(Math.max(0, at - 20), at + 30));
  return `line ${String(line)} holds ${show(actual)} where the layout writes ${show(expected)}`;
}

// ── capabilities ────────────────────────────────────────────────────────────────────────────

/** What a case asks that a port may be unable to be asked, the first of the contract's two. */
export const OCTETS_CAPABILITY = 'octets';
/** A text that is no sequence of Unicode scalar values. */
export const LONE_SURROGATES_CAPABILITY = 'lone_surrogates';
/** A `value` holding an option that is no writer's option of its format. */
export const WRITE_OPTIONS_CAPABILITY = 'write_options';
/** A `value` refused: a capability of an answer. */
export const WRITE_REASONS_CAPABILITY = 'write_reasons';
/** A refusal holding `count`: a capability of an answer. */
export const COUNT_CAPABILITY = 'count';

/**
 * The capabilities a case of `format` marks by its content: `octets` where it holds octets,
 * `lone_surrogates` where any text of it holds a lone surrogate, a writer's reason, named as the
 * reason is, where it is a value refused for that reason, `write_options` where it is a value
 * holding an option that is no writer's option, `write_reasons` where it is a value refused,
 * `count` where its refusal holds a count, and each of the hub's own that `own` says it marks.
 */
export function capabilitiesOf(
  c: HubCase,
  format: Format,
  own: OwnCapabilities = {},
): readonly string[] {
  const marks: string[] = [];
  if (c.octets !== undefined) marks.push(OCTETS_CAPABILITY);
  if (
    [c.input, c.written, c.value, c.accepted, c.options].some(
      (member) => member !== undefined && holdsLoneSurrogate(member),
    )
  ) {
    marks.push(LONE_SURROGATES_CAPABILITY);
  }
  // Only a writer's reason marks a capability: a value refused for a reason of a read alone marks
  // none.
  const reason = c.refused?.reason;
  if (c.value !== undefined && reason !== undefined && format.writerReasons.includes(reason)) {
    marks.push(reason);
  }
  if (
    c.value !== undefined &&
    Object.keys(c.options ?? {}).some((option) => !format.writerOptions.includes(option))
  ) {
    marks.push(WRITE_OPTIONS_CAPABILITY);
  }
  if (c.value !== undefined && c.refused !== undefined) marks.push(WRITE_REASONS_CAPABILITY);
  if (c.refused?.count !== undefined) marks.push(COUNT_CAPABILITY);
  for (const [capability, marked] of Object.entries(own)) {
    if (marked(c)) marks.push(capability);
  }
  return marks;
}

/**
 * Where the README's table under `## The capabilities` and the cases this reader marks part: each
 * row's capability and the number of cases it marks, against the marks counted, both ways. A
 * difference is the suite's or the reader's, and fails the reader either way.
 */
export function capabilityFaults(
  listed: ReadonlyMap<string, number>,
  marked: ReadonlyMap<string, number>,
): readonly Fault[] {
  const faults: Fault[] = [];
  for (const name of [...new Set([...listed.keys(), ...marked.keys()])].sort()) {
    const stated = listed.get(name);
    const counted = marked.get(name) ?? 0;
    // A capability of an answer has its row, of 0 where no case marks it; any other row is of a
    // capability a case marks, as `ltr8cases.py`'s check_capabilities holds.
    if (stated !== undefined && counted === 0 && !ANSWERS.includes(name)) {
      faults.push({
        file: 'README.md',
        fault: `its capabilities have a row of ${name}, which no case marks`,
      });
    } else if (stated === undefined ? counted !== 0 : stated !== counted) {
      const says =
        stated === undefined
          ? `have no row of ${name}`
          : `say ${name} marks ${String(stated)} cases`;
      faults.push({
        file: 'README.md',
        fault: `its capabilities ${says}, and the reader marks ${String(counted)}`,
      });
    }
  }
  return faults;
}

// ── opening a hub ───────────────────────────────────────────────────────────────────────────

/** The cases refused for one constraint alone, by their format, options and text. */
export type Partners = ReadonlyMap<string, readonly HubCase[]>;

/** What the reader plants in itself, for its own tests. */
export interface ReaderPlant {
  /** An entry point, by its name, that the reader does not ask. */
  readonly drop?: string;
  /** The format of the reader's caller refusals made with the library's refusals instead. */
  readonly callerAsLibrary?: boolean;
  /** The proofs given the cases a declaration marks, and those listed as differences. */
  readonly unskipped?: boolean;
}

/** A hub opened: its adapter, its README, its formats, its suite and the partners in it. */
export interface Hub {
  readonly adapter: Adapter;
  readonly directory: string;
  readonly readme: Readme;
  readonly formats: Readonly<Record<string, Format>>;
  readonly suite: Suite;
  readonly partners: Partners;
  readonly plant?: ReaderPlant;
}

/** The key a case is found by as a partner: its format, its options and its text. */
function partnerKey(format: string, options: Options | undefined, text: string): string {
  return `${format}\u0000${jsonText(options ?? {})}\u0000${jsonText(text)}`;
}

/** Each case of `suite` with an input refused for a constraint alone, by format, options, text. */
export function partnersOf(suite: Suite): Partners {
  const out = new Map<string, HubCase[]>();
  for (const file of suite.files) {
    for (const c of file.cases) {
      const refused = c.refused;
      if (c.input === undefined || refused?.constraint === undefined) continue;
      if (Object.keys(refused).length !== 1) continue;
      const key = partnerKey(c.format, c.options, c.input);
      out.set(key, [...(out.get(key) ?? []), c]);
    }
  }
  return out;
}

/**
 * The case that partners `c`, an accepted case that sets `bound`, a bound of a text's exact
 * value: one of the same format and options whose `input` is `c`'s `written`, refused for that
 * bound alone, and not `c` itself.
 */
export function partnerOf(partners: Partners, c: HubCase, bound: string): HubCase | undefined {
  if (c.written === undefined) return undefined;
  return partners
    .get(partnerKey(c.format, c.options, c.written))
    ?.find((other) => other.id !== c.id && other.refused?.constraint === bound);
}

/**
 * The hub in `directory`, opened for `adapter`: its README read and held to the adapter's
 * formats, and every file of its suite read. Every test of a suite opens it here, so a README of a
 * version this reader does not read, or whose sections do not hold, fails each.
 */
export function openHub(
  adapter: Adapter,
  directory: string,
  plant?: ReaderPlant,
): Hub | { readonly faults: readonly Fault[] } {
  const readme = readReadme(directory);
  if (!('version' in readme)) return { faults: readme };
  const listings = Object.fromEntries(
    Object.entries(adapter.formats).map(([name, format]) => [name, format.listing]),
  );
  const formats = formatsOf(listings, readme);
  const faults = readmeFaults(readme, formats);
  if (faults.length > 0) return { faults };
  const suite = readSuite(directory, formats, readme);
  return {
    adapter,
    directory,
    readme,
    formats,
    suite,
    partners: partnersOf(suite),
    ...(plant === undefined ? {} : { plant }),
  };
}

// ── what a judge is written with ────────────────────────────────────────────────────────────

/** The octets a string of base16 digits names. */
export function octetsOf(digits: string): Uint8Array {
  const out = new Uint8Array(digits.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(digits.slice(2 * i, 2 * i + 2), 16);
  }
  return out;
}

/** Octets as the suite writes them: lower-case base16, the empty string for none. */
export function base16(octets: Uint8Array): string {
  let out = '';
  for (const octet of octets) out += octet.toString(16).padStart(2, '0');
  return out;
}

/**
 * `index`, an index into the UTF-16 units of `text`, as the code-point index a case states.
 *
 * @throws RangeError if `index` is outside the text, or stands inside a surrogate pair, which no
 *   index of a case does. A library that states "no position" as `-1` fails its case here, where
 *   an answer of `undefined` would pass for a refusal that names no index.
 */
export function codePointIndex(text: string, index: number): number {
  if (!Number.isInteger(index) || index < 0 || index > text.length) {
    throw new RangeError(
      `the index ${String(index)} is outside a text of ${String(text.length)} units`,
    );
  }
  if (
    index > 0 &&
    index < text.length &&
    isHigh(text.charCodeAt(index - 1)) &&
    isLow(text.charCodeAt(index))
  ) {
    throw new RangeError(`the index ${String(index)} stands inside a surrogate pair`);
  }
  let count = 0;
  for (let i = 0; i < index; i++) {
    if (isHigh(text.charCodeAt(i)) && i + 1 < text.length && isLow(text.charCodeAt(i + 1))) i++;
    count++;
  }
  return count;
}

/** The number of code points of `text`, a lone surrogate counting as one. */
export function codePointLength(text: string): number {
  return codePointIndex(text, text.length);
}

/**
 * The code points of octets' UTF-8: each well-formed character one, and each maximal subpart of an
 * ill-formed sequence one, the U+FFFD a decoder puts in its place (Unicode section 3.9).
 */
export function octetCodePoints(octets: Uint8Array): number {
  let count = 0;
  for (const _ of new TextDecoder('utf-8').decode(octets)) count++;
  return count;
}

/** `index`, a code-point index into `text`, as the index into its UTF-8 octets. */
export function utf8Index(text: string, index: number): number {
  let octets = 0;
  let count = 0;
  for (let i = 0; i < text.length && count < index; i++, count++) {
    const point = text.codePointAt(i) ?? 0;
    if (point > 0xffff) i++;
    octets += point < 0x80 ? 1 : point < 0x800 ? 2 : point < 0x10000 ? 3 : 4;
  }
  return octets;
}

/**
 * `index`, an index into the UTF-8 octets of `text`, as the code-point index a case states.
 *
 * @throws RangeError if it is outside the octets or inside a character
 */
export function codePointOfOctet(text: string, index: number): number {
  let at = 0;
  let octets = 0;
  for (const character of text) {
    if (octets >= index) break;
    const point = character.codePointAt(0) ?? 0;
    octets += point < 0x80 ? 1 : point < 0x800 ? 2 : point < 0x10000 ? 3 : 4;
    at++;
  }
  if (octets !== index) {
    throw new RangeError(`the index ${String(index)} is at no character of the text`);
  }
  return at;
}

/** What was thrown, for a difference: its class, and its message. */
export function describeThrown(thrown: unknown): string {
  if (thrown instanceof Error) return `${thrown.constructor.name}: ${thrown.message}`;
  return `a thrown ${typeof thrown}: ${String(thrown)}`;
}

/** What a function did: the value it answered, or what it threw. */
export type Outcome<V> = { readonly value: V } | { readonly thrown: unknown };

export function outcomeOf<V>(run: () => V): Outcome<V> {
  try {
    return { value: run() };
  } catch (thrown) {
    return { thrown };
  }
}

function outcomeText(outcome: Outcome<unknown>): string {
  return 'value' in outcome
    ? `answered ${answerText(outcome.value)}`
    : `threw ${describeThrown(outcome.thrown)}`;
}

/**
 * A library's answer as a difference states it: its JSON, a `bigint` in it written as its digits
 * and `n`, as a string, since JSON has no form of one and `JSON.stringify` throws on it.
 */
export function answerText(answer: unknown): string {
  if (answer === undefined) return 'undefined';
  return JSON.stringify(answer, (_key, each: unknown) =>
    typeof each === 'bigint' ? `${each.toString()}n` : each,
  );
}

/** What differs between two JSON values, compared member by member, or `undefined`. */
export function jsonDiffers(actual: Json, expected: Json): string | undefined {
  return jsonText(actual) === jsonText(expected)
    ? undefined
    : `${jsonText(actual)}, expected ${jsonText(expected)}`;
}

/**
 * Whether `named`, a constraint as the library names it, is `stated`, the case's name of an
 * option or rule, in the library's own casing: `allow_idn` is `ALLOW_IDN` or `allowIdn`.
 */
export function namesConstraint(named: string, stated: string): boolean {
  const camel = stated.replace(/_([a-z0-9])/gu, (_, letter: string) => letter.toUpperCase());
  return named === stated.toUpperCase() || named === camel;
}

/** A refusal of the port, as a difference states it. */
export function portRefusalText(refusal: PortRefusal): string {
  const index = refusal.index === undefined ? '' : ` at ${String(refusal.index)}`;
  const count = refusal.count === undefined ? '' : ` of the count ${String(refusal.count)}`;
  const bound = refusal.bound === undefined ? '' : ` and the bound ${String(refusal.bound)}`;
  const by = refusal.caller ? ", by the reader's caller refusal" : '';
  return `${refusal.kind} ${refusal.name}${index}${count}${bound}${by}`;
}

/**
 * Calls `name`, a member of `format`, with `args`, the format as its `this`: the name the reader
 * records for a question is the name it calls by. A member that is no function throws.
 */
export function callMember(format: object, name: string, args: readonly unknown[]): unknown {
  const member: unknown = Reflect.get(format, name);
  if (typeof member !== 'function') {
    throw new TypeError(`the format has no member ${name} to call`);
  }
  return Reflect.apply(member, format, args) as unknown;
}

/** A fault of the library that a {@link walk} found. */
export class WalkFault extends Error {}

/**
 * The parts `next` answers from `from` to `to`, each its start and end: a loop that advances by
 * an answer of the library, and ends whatever it answers. `next` is given where the last part
 * ended and answers the next part, or `undefined` where there is none. A part that starts before
 * the last end, ends not past its start, or ends past `to` is the library's fault, thrown as a
 * {@link WalkFault}; and since each part ends past the last, the loop asks at most one part for
 * each unit of the range.
 */
export function walk(
  from: number,
  to: number,
  next: (at: number) => { readonly start: number; readonly end: number } | undefined,
): readonly { readonly start: number; readonly end: number }[] {
  const parts: { start: number; end: number }[] = [];
  let at = from;
  while (at < to) {
    const part = next(at);
    if (part === undefined) break;
    const { start, end } = part;
    if (!Number.isInteger(start) || start < at) {
      throw new WalkFault(`a part starts at ${String(start)}, before the last end ${String(at)}`);
    }
    if (!Number.isInteger(end) || end <= start) {
      throw new WalkFault(`a part ends at ${String(end)}, not past its start ${String(start)}`);
    }
    if (end > to) {
      throw new WalkFault(`a part ends at ${String(end)}, past the range's end ${String(to)}`);
    }
    parts.push({ start, end });
    at = end;
  }
  return parts;
}

// ── the tally ───────────────────────────────────────────────────────────────────────────────

/**
 * The comparisons of a case's `count` made since {@link beginTally}, the writes asked again of a
 * value read from a text refused for a constraint on the value, and each entry point the reader
 * asked of the library, by the name {@link noteAsked} was told.
 */
/** A tally, as {@link TALLY} holds one. */
interface Tally {
  counts: number;
  again: number;
  asked: Map<string, number>;
  recorded: Set<string>;
  readAgain: { readonly fields: Json; readonly held: unknown } | undefined;
}

const TALLY: Tally = {
  counts: 0,
  again: 0,
  asked: new Map(),
  recorded: new Set(),
  readAgain: undefined,
};

/** Begins a case's tally. */
export function beginTally(): void {
  TALLY.counts = 0;
  TALLY.again = 0;
  TALLY.asked = new Map();
  TALLY.recorded = new Set();
  TALLY.readAgain = undefined;
}

/**
 * The tally since {@link beginTally}, with the value a text refused for a constraint on the value
 * was read again to, where one was.
 */
export function tally(): {
  readonly counts: number;
  readonly again: number;
  readonly asked: ReadonlyMap<string, number>;
  readonly readAgain: { readonly fields: Json; readonly held: unknown } | undefined;
} {
  return {
    counts: TALLY.counts,
    again: TALLY.again,
    asked: new Map(TALLY.asked),
    readAgain: TALLY.readAgain,
  };
}

/** The tally's note of a read again that read nothing. */
const NOTHING_READ_AGAIN = 'read again, nothing read';

/** Tells the tally that a write was asked again, or that no read gave the value to ask it of. */
export function askedAgain(): void {
  TALLY.again++;
}

/**
 * Tells the tally that the reader asked `entry` of the library: an entry point by its name, and
 * the form of the text it was given, `read(a range of UTF-8)`, but not the format it was asked
 * of, so that each format a case is asked of counts once more.
 */
function noteAsked(entry: string): void {
  TALLY.asked.set(entry, (TALLY.asked.get(entry) ?? 0) + 1);
}

/** Whether {@link recorded} notes its calls: not while the reader works out a case's shape. */
const NOTING = { on: true };

function copyTally(): Tally {
  return { ...TALLY, asked: new Map(TALLY.asked), recorded: new Set(TALLY.recorded) };
}

function addTally(into: Tally, from: Tally): void {
  into.counts += from.counts;
  into.again += from.again;
  for (const [entry, times] of from.asked)
    into.asked.set(entry, (into.asked.get(entry) ?? 0) + times);
  for (const name of from.recorded) into.recorded.add(name);
  into.readAgain ??= from.readAgain;
}

function restoreTally(from: Tally): void {
  Object.assign(TALLY, from);
}

/** The package's functions the adapter called through {@link recorded}, since the tally began. */
export function recordedNames(): ReadonlySet<string> {
  return TALLY.recorded;
}

/**
 * Calls `fn`, a function of the package, with `args`, and notes its own `name` to the tally: the
 * one way an adapter tells the reader it asked the library something beside a format's members.
 * The name is the function's, so the call and its record cannot part. A function of no name is
 * not recorded, and throws.
 */
export function recorded<A extends readonly unknown[], R>(fn: (...args: A) => R, ...args: A): R {
  if (fn.name === '') throw new TypeError('a function of no name is called through recorded');
  if (NOTING.on) {
    noteAsked(fn.name);
    TALLY.recorded.add(fn.name);
  }
  return fn(...args);
}

/**
 * The figures of a refusal the library threw, each where the error holds it as a property: its
 * index and its count, a whole number, and its bound, a number or a bigint. An adapter spreads
 * these into the {@link PortRefusal} it makes, for every kind of refusal.
 */
export function refusalFigures(thrown: unknown): {
  readonly index?: number;
  readonly count?: number;
  readonly bound?: number | bigint;
} {
  if (typeof thrown !== 'object' || thrown === null) return {};
  const index: unknown = Reflect.get(thrown, 'index');
  const count: unknown = Reflect.get(thrown, 'count');
  const bound: unknown = Reflect.get(thrown, 'bound');
  return {
    ...(typeof index === 'number' ? { index } : {}),
    ...(typeof count === 'number' ? { count } : {}),
    ...(typeof bound === 'number' || typeof bound === 'bigint' ? { bound } : {}),
  };
}

/** Whether a port's count is other than a case's, the comparison counted. */
export function countDiffers(expected: number, actual: number | undefined): boolean {
  TALLY.counts++;
  return actual !== expected;
}

/**
 * The judge's faults of a case of which it asked none of an entry point of `required`, what the
 * case's shape asks of every port.
 */
export function unaskedFaults(
  required: readonly string[],
  asked: ReadonlyMap<string, number>,
): string[] {
  return required
    .filter((entry) => !asked.has(entry))
    .map((entry) => `fault of the judge: it asked no ${entry}`);
}

/**
 * The judge's faults of a case of which it asked an entry point that `required` does not hold, so
 * that what the shape of a case asks is stated whole. A read again that read nothing is a note of
 * the tally, and no entry point.
 */
export function unrequiredFaults(
  required: readonly string[],
  asked: ReadonlyMap<string, number>,
): string[] {
  const held = new Set([...required, NOTHING_READ_AGAIN]);
  return [...asked.keys()]
    .filter((entry) => !held.has(entry))
    .map((entry) => `fault of the judge: it asked ${entry}, which the case's shape does not ask`);
}

// ── judging a case ──────────────────────────────────────────────────────────────────────────

/** What a refusal's count must be. */
export type CountRule =
  | { readonly is: number }
  | { readonly breaks: number; readonly length: string }
  | 'absent'
  | 'free';

/** The refusal the contract asks of a read or a write. */
export interface Expected {
  readonly kind: RefusalKind;
  /** The reason or the constraint as a case names it. */
  readonly name: string;
  /** A read's index, as a case states it: a number, `null` for none, `undefined` uncompared. */
  readonly index?: number | null;
  readonly count: CountRule;
  /** The figures the port's bound may be, where it carries one. */
  readonly bounds?: readonly (number | bigint)[];
}

/** What one write is asked to answer: a text, or a refusal. */
export type WriteExpected = { readonly text: string } | Expected;

/** One format the reader asks, and the name a difference states it under. */
interface Asked {
  readonly name: string;
  readonly format: object;
  readonly caller: boolean;
}

/** One form a text is given to a read in. */
interface Given {
  readonly kind: string;
  readonly text: Text;
  readonly from?: number;
  readonly to?: number;
  /** The port's index into what it was given, as the case states it; throws for one at no place. */
  readonly index: (at: number) => number;
  /** The text as given, as a read of its text answers it. */
  readonly asGiven: string;
}

/** The forms of a case's text, as the tally names them. */
export function textForms(c: HubCase, readsOctets = true, readsStrings = true): readonly string[] {
  if (c.input !== undefined) {
    const string = readsStrings ? ['string', 'a range of a string'] : [];
    return hasLoneSurrogate(c.input) || !readsOctets
      ? string
      : [...string, 'UTF-8', 'a view of UTF-8', 'a range of UTF-8'];
  }
  return c.octets === undefined ? [] : ['octets', 'a view of octets', 'a range of octets'];
}

/** An index the port states, within what it read or at its end, less the range's start. */
function within(index: number, from: number, length: number): number {
  if (!Number.isInteger(index) || index < from || index > from + length) {
    throw new RangeError(
      `the port's index ${String(index)} is outside ${String(from)} to ${String(from + length)}`,
    );
  }
  return index - from;
}

/** The forms each read of a case is given its text in, with the texts about a range. */
function givens(c: HubCase, fa: FormatAdapter): readonly Given[] {
  const around = fa.around;
  const encoder = new TextEncoder();
  const before = encoder.encode(around.before);
  const after = encoder.encode(around.after);
  const among = (octets: Uint8Array) => Uint8Array.from([...before, ...octets, ...after]);
  const out: Given[] = [];
  const input = c.input;
  if (input !== undefined) {
    const ofString = (offset: number) => (at: number) =>
      codePointIndex(input, within(at, offset, input.length));
    const strings: Given[] = [
      { kind: 'string', text: input, index: ofString(0), asGiven: input },
      {
        kind: 'a range of a string',
        text: `${around.before}${input}${around.after}`,
        from: around.before.length,
        to: around.before.length + input.length,
        index: ofString(around.before.length),
        asGiven: input,
      },
    ];
    if (fa.readsStrings !== false) out.push(...strings);
    // A lone surrogate has no UTF-8, so such a text is asked as a string alone.
    if (!hasLoneSurrogate(input) && fa.readsOctets !== false) {
      const octets = encoder.encode(input);
      const ofOctets = (offset: number) => (at: number) =>
        codePointOfOctet(input, within(at, offset, octets.length));
      out.push(
        { kind: 'UTF-8', text: octets, index: ofOctets(0), asGiven: input },
        {
          kind: 'a view of UTF-8',
          text: among(octets).subarray(before.length, before.length + octets.length),
          index: ofOctets(0),
          asGiven: input,
        },
        {
          kind: 'a range of UTF-8',
          text: among(octets),
          from: before.length,
          to: before.length + octets.length,
          index: ofOctets(before.length),
          asGiven: input,
        },
      );
    }
  } else if (c.octets !== undefined) {
    // Octets that are no UTF-8: the index a case states counts them, as the port's does.
    const octets = c.octets;
    const asGiven = String.fromCharCode(...octets);
    const ofOctets = (offset: number) => (at: number) => within(at, offset, octets.length);
    out.push(
      { kind: 'octets', text: octets, index: ofOctets(0), asGiven },
      {
        kind: 'a view of octets',
        text: among(octets).subarray(before.length, before.length + octets.length),
        index: ofOctets(0),
        asGiven,
      },
      {
        kind: 'a range of octets',
        text: among(octets),
        from: before.length,
        to: before.length + octets.length,
        index: ofOctets(before.length),
        asGiven,
      },
    );
  }
  return out;
}

/** The arguments of a read of `given`. */
function readArgs(entry: ReadEntry, given: Given): readonly unknown[] {
  const range = given.from === undefined ? [] : [given.from, given.to];
  return [given.text, ...(entry.extra ?? []), ...(entry.ranged === false ? [] : range)];
}

/** Whether a read is asked of `form`: a read of no range is asked of a whole text alone. */
function asksRead(entry: ReadEntry, form: string): boolean {
  return entry.ranged !== false || !form.includes('range');
}

/** The reasons and constraints the README lists as limits of `format`. */
function limitNames(hub: Hub, format: string): readonly string[] {
  return hub.readme.limits.filter((l) => l.reads.includes(format)).map((l) => l.refusal);
}

/** Whether the text a case reads begins with `-`. */
function negative(c: HubCase): boolean {
  return c.input === undefined ? c.octets?.[0] === 0x2d : c.input.startsWith('-');
}

/**
 * `text_lengths`: the lengths of a format that count the text, its constraints of a length that
 * do not count the value alone; a length of two units is one.
 */
function textLengths(format: Format): readonly string[] {
  return LENGTH_CONSTRAINTS.filter(
    (length) =>
      format.constraints.includes(length) && format.valueLengths?.includes(length) !== true,
  );
}

/** Whether a constraint is on the text: one the listing says so of, or a length that counts it. */
function onTextConstraint(format: Format, constraint: string): boolean {
  return (
    format.textConstraints?.includes(constraint) === true ||
    textLengths(format).includes(constraint)
  );
}

/**
 * Whether the constraint a text read is refused for is on the value, so that the text is read
 * again: a constraint not on the text, or a length of two units the case states no count of,
 * which the value written out broke.
 */
export function onValue(format: Format, refused: Refusal): boolean {
  const constraint = refused.constraint;
  if (constraint === undefined) return false;
  if (format.twoUnitLengths?.includes(constraint) === true) return refused.count === undefined;
  return !onTextConstraint(format, constraint);
}

function limitFigures(hub: Hub, c: HubCase, limit: string): readonly (number | bigint)[] {
  return hub.adapter.limitBounds?.(c.format, limit, negative(c)) ?? [];
}

/**
 * The refusal the contract asks of a read of `c`: its reason, with the syntax refusal or the
 * limit refusal where the README lists it, at its index or at none; or its constraint, with the
 * constraint refusal or the limit refusal, its count or none, and a length's bound or a limit's
 * figures.
 */
export function readExpected(hub: Hub, c: HubCase, refused: Refusal): Expected {
  const limits = limitNames(hub, c.format);
  if (refused.reason !== undefined) {
    const limit = limits.includes(refused.reason);
    return {
      kind: limit ? 'limit' : 'syntax',
      name: refused.reason,
      index: refused.index ?? null,
      count: 'absent',
      ...(limit ? { bounds: limitFigures(hub, c, refused.reason) } : {}),
    };
  }
  const name = refused.constraint ?? '';
  const limit = limits.includes(name);
  const declaredCount = hub.adapter.declared?.[COUNT_CAPABILITY] !== undefined;
  return {
    kind: limit ? 'limit' : 'constraint',
    name,
    // A constraint names no index, and a limit's constraint is stated as any other (A limit).
    index: null,
    count: declaredCount ? 'free' : countRule(refused),
    ...(limit ? { bounds: limitFigures(hub, c, name) } : constraintBounds(hub, c, name)),
  };
}

/**
 * The refusal the contract asks of a write that `refused` states (The kind of a write's refusal):
 * a writer's reason with the refusal for a value the form cannot write; a reason the README lists
 * as a limit with the limit refusal; any other reason with the syntax refusal; a constraint with
 * the constraint refusal, or the limit refusal where it is a limit, and `count` its count. No
 * index is compared.
 */
export function writeExpected(hub: Hub, c: HubCase, refused: Refusal, count: CountRule): Expected {
  const format = hub.formats[c.format];
  const limits = limitNames(hub, c.format);
  if (refused.reason !== undefined) {
    const kind: RefusalKind =
      format?.writerReasons.includes(refused.reason) === true
        ? 'unwritable'
        : limits.includes(refused.reason)
          ? 'limit'
          : 'syntax';
    return { kind, name: refused.reason, count: 'absent' };
  }
  const name = refused.constraint ?? '';
  const limit = limits.includes(name);
  return {
    kind: limit ? 'limit' : 'constraint',
    name,
    count: hub.adapter.declared?.[COUNT_CAPABILITY] !== undefined ? 'free' : count,
    ...(limit ? { bounds: limitFigures(hub, c, name) } : constraintBounds(hub, c, name)),
  };
}

/**
 * The figures a refusal for `name`, a constraint on the value, carries as its bound: the option as
 * the case sets it, where it is a number, or the figure it holds by default; none where it is
 * neither, which no figure is compared of.
 */
function valueBounds(hub: Hub, c: HubCase, name: string): readonly (number | bigint)[] | undefined {
  const set = c.options?.[name];
  const figure =
    typeof set === 'number'
      ? set
      : set === undefined
        ? hub.adapter.formats[c.format]?.optionDefault?.(name)
        : undefined;
  return figure === undefined ? undefined : [figure, BigInt(figure)];
}

/** The figures a refusal for a constraint carries as its bound: of a length, or of the value. */
function constraintBounds(
  hub: Hub,
  c: HubCase,
  name: string,
): { readonly bounds?: readonly (number | bigint)[] } {
  if (LENGTH_CONSTRAINTS.includes(name)) {
    const bound = lengthBound(hub.readme, c.format, c.options, name);
    return bound === undefined ? {} : { bounds: [bound] };
  }
  const figures = valueBounds(hub, c, name);
  return figures === undefined ? {} : { bounds: figures };
}

/** The count rule of a refusal a case states: its count, or none. */
function countRule(refused: Refusal): CountRule {
  return refused.count === undefined ? 'absent' : { is: refused.count };
}

/** Whether a port's refusal is of another kind or name than the one expected, or `undefined`. */
function kindOrNameDiffers(port: PortRefusal, expected: Expected): string | undefined {
  const asConstraint = port.kind === 'constraint' || expected.name !== expected.name.toUpperCase();
  const named = asConstraint
    ? namesConstraint(port.name, expected.name)
    : port.name === expected.name;
  return port.kind !== expected.kind || !named ? 'another kind or name' : undefined;
}

/**
 * What differs between the port's refusal and the one the contract asks, or `undefined`: its
 * kind, its name, whether the reader's caller refusal or the library's made it, its index, its
 * count, and its bound where it carries one. `index` maps the port's index to the case's.
 */
export function refusalDiffers(
  port: PortRefusal,
  expected: Expected,
  caller: boolean,
  index?: (at: number) => number,
): string | undefined {
  const other = kindOrNameDiffers(port, expected);
  if (other !== undefined) return other;
  if (port.caller !== caller) {
    return caller
      ? "the library's refusal, and not the reader's caller refusal"
      : "the reader's caller refusal, and not the library's";
  }
  if (expected.index === null && port.index !== undefined) {
    return 'an index, where the refusal names no position';
  }
  if (typeof expected.index === 'number') {
    const stated = port.index;
    if (stated === undefined) return 'no index';
    const at = outcomeOf(() => (index === undefined ? stated : index(stated)));
    if ('thrown' in at) return `an index at no place: ${describeThrown(at.thrown)}`;
    if (at.value !== expected.index) return `the index ${String(at.value)}`;
  }
  const rule = expected.count;
  if (rule === 'absent') {
    if (port.count !== undefined) return 'a count, where the refusal holds none';
  } else if (rule !== 'free') {
    if ('is' in rule) {
      if (countDiffers(rule.is, port.count)) return `the count ${String(port.count)}`;
    } else {
      TALLY.counts++;
      if (port.count === undefined || !breaks(rule.length, rule.breaks, port.count)) {
        return `the count ${String(port.count)}, which breaks no ${rule.length} of ${String(rule.breaks)}`;
      }
    }
  }
  const bound = port.bound;
  if (bound !== undefined && expected.bounds !== undefined && !expected.bounds.includes(bound)) {
    return `the bound ${String(bound)}`;
  }
  return undefined;
}

/** What a write is asked to answer, as a difference states it. */
function expectedText(expected: WriteExpected): string {
  if ('text' in expected) return JSON.stringify(expected.text);
  const rule = expected.count;
  const count =
    rule === 'absent' || rule === 'free'
      ? ''
      : 'is' in rule
        ? ` of the count ${String(rule.is)}`
        : ` of a count that breaks ${rule.length} ${String(rule.breaks)}`;
  const at =
    expected.index === undefined
      ? ''
      : expected.index === null
        ? ' at no index'
        : ` at ${String(expected.index)}`;
  return `${expected.kind} ${expected.name}${at}${count}`;
}

/**
 * The formats a case's question is asked of: the one its options make, the standard where it
 * sets none and `standard` allows, and the one made with the reader's caller refusals.
 */
function askedFormats(
  hub: Hub,
  fa: FormatAdapter,
  options: Options | undefined,
  out: string[],
  standard = true,
): readonly Asked[] {
  const asked: Asked[] = [];
  const made = outcomeOf(() => fa.make(options, false));
  if ('thrown' in made) {
    out.push(`${fa.factory} threw ${describeThrown(made.thrown)}, and the case makes a format`);
    return asked;
  }
  asked.push({ name: fa.factory, format: made.value, caller: false });
  if (standard && options === undefined && fa.standard !== undefined) {
    asked.push({ name: fa.standard.name, format: fa.standard.format, caller: false });
  }
  if (fa.callerRefusals === false) {
    // The declaration is held to the adapter: a format of no caller's refusal is made of none.
    if ('value' in outcomeOf(() => fa.make(options, true))) {
      out.push(
        `${fa.factory} is said to take no caller's refusal, and the adapter made a format of ` +
          "the reader's refusals",
      );
    }
    return asked;
  }
  const callerAsLibrary = hub.plant?.callerAsLibrary === true;
  const caller = outcomeOf(() => fa.make(options, !callerAsLibrary));
  const name = `${fa.factory} with the reader's refusals`;
  if ('thrown' in caller) {
    out.push(`${name} threw ${describeThrown(caller.thrown)}`);
  } else {
    asked.push({ name, format: caller.value, caller: true });
  }
  return asked;
}

/** Holds one read of one form, by one format, to the case. */
function judgeRead(
  hub: Hub,
  fa: FormatAdapter,
  c: HubCase,
  entry: ReadEntry,
  given: Given,
  asked: Asked,
  out: string[],
): void {
  if (hub.plant?.drop === entry.name) return;
  const name = `${asked.name}.${entry.name}(${given.kind})`;
  noteAsked(`${entry.name}(${given.kind})`);
  const outcome = outcomeOf(() => callMember(asked.format, entry.name, readArgs(entry, given)));
  const whether = hub.formats[c.format]?.answersWhether === true;
  const refused = whether ? undefined : c.refused;
  const expected = refused === undefined ? undefined : readExpected(hub, c, refused);
  const valueOf = fa.valueFields ?? ((a: unknown) => a as Json);
  const answerOf = entry.answer ?? ((a: unknown) => valueOf(a));
  const accepted = (value: unknown): void => {
    if (c.accepted === undefined) return;
    const want =
      entry.expected === undefined ? c.accepted : entry.expected(c.accepted, given.asGiven);
    const got = outcomeOf(() => answerOf(value, given.index));
    if ('thrown' in got) {
      out.push(`${name} answered what is no answer of the case: ${describeThrown(got.thrown)}`);
      return;
    }
    const differs = jsonDiffers(got.value, want);
    if (differs !== undefined) out.push(`${name} read ${differs}`);
    if (entry.end !== undefined && given.to !== undefined) {
      const end = entry.end(value);
      if (end !== given.to) {
        out.push(`${name} ended at ${String(end)}, expected ${String(given.to)}`);
      }
    }
  };
  switch (entry.kind) {
    case 'raising':
      if (expected === undefined) {
        if ('thrown' in outcome) {
          out.push(`${name} threw ${describeThrown(outcome.thrown)}, expected accepted`);
        } else {
          accepted(outcome.value);
        }
      } else if ('value' in outcome) {
        out.push(`${name} accepted, expected ${expectedText(expected)}`);
      } else {
        refusedWith(fa, name, outcome.thrown, expected, asked.caller, given.index, out);
      }
      return;
    case 'quiet':
      if ('thrown' in outcome) {
        out.push(`${name} threw ${describeThrown(outcome.thrown)}, and it raises nothing`);
      } else if (expected !== undefined) {
        if (outcome.value !== undefined) {
          out.push(`${name} accepted, expected ${expectedText(expected)}`);
        }
      } else if (outcome.value === undefined) {
        out.push(`${name} refused, expected accepted`);
      } else {
        accepted(outcome.value);
      }
      return;
    case 'whether': {
      const want = whether ? c.accepted === true : expected === undefined;
      if ('thrown' in outcome) {
        out.push(`${name} threw ${describeThrown(outcome.thrown)}, and it raises nothing`);
      } else if (outcome.value !== want) {
        out.push(`${name} answered ${answerText(outcome.value)}, expected ${String(want)}`);
      }
      return;
    }
    case 'refusal': {
      if ('thrown' in outcome) {
        out.push(`${name} threw ${describeThrown(outcome.thrown)}, and it raises nothing`);
        return;
      }
      const answer = outcome.value;
      if (expected === undefined) {
        if (answer !== undefined) {
          out.push(`${name} answered ${answerText(answer)} of a text accepted`);
        }
        return;
      }
      if (typeof answer !== 'object' || answer === null) {
        out.push(`${name} answered ${answerText(answer)}, expected ${expectedText(expected)}`);
        return;
      }
      if (!Object.isFrozen(answer)) out.push(`${name} answered data that is not frozen`);
      const port = entry.refusal?.(answer);
      const differs =
        port === undefined ? 'no refusal' : refusalDiffers(port, expected, false, given.index);
      if (differs !== undefined) {
        out.push(
          `${name} answered ${answerText(answer)}: ${differs}, expected ${expectedText(expected)}`,
        );
      }
      return;
    }
  }
}

/** Holds what a read threw to the refusal expected. */
function refusedWith(
  fa: FormatAdapter,
  name: string,
  thrown: unknown,
  expected: Expected,
  caller: boolean,
  index: ((at: number) => number) | undefined,
  out: string[],
): void {
  const port = fa.refusal(thrown);
  if (port === undefined) {
    out.push(`${name} threw ${describeThrown(thrown)}, expected ${expectedText(expected)}`);
    return;
  }
  const differs = refusalDiffers(port, expected, caller, index);
  if (differs !== undefined) {
    out.push(
      `${name} refused with ${portRefusalText(port)}: ${differs}, expected ${expectedText(expected)}`,
    );
  }
}

/** What a sink holds before a write, which a write keeps. */
export const SINK_PREFIX = 'kept:';
/** What every octet of a destination holds before a write, and keeps where it is not written. */
export const OCTET_FILL = 0xa5;
/** Where in its destination a write into octets is asked to begin. */
export const OCTET_OFFSET = 3;

/**
 * The writes of one value, `fields` as a case states it and `held` the port's, by every format of
 * `writers`, and their checks, each held to `expected`; `again` names them as a write asked again.
 */
function judgeWrites(
  hub: Hub,
  fa: FormatAdapter,
  writers: readonly Asked[],
  fields: Json,
  held: unknown,
  expected: WriteExpected,
  out: string[],
  again = false,
): void {
  const verdictAlone = hub.adapter.declared?.[WRITE_REASONS_CAPABILITY] !== undefined;
  const suffix = again ? ' again' : '';
  const asking = (fa.writes ?? []).filter((entry) => entry.args(fields, held) !== undefined);
  if (
    'kind' in expected &&
    expected.kind === 'unwritable' &&
    asking.length > 0 &&
    asking.every((entry) => entry.kind === 'quiet')
  ) {
    out.push(
      `the adapter's writes of ${fa.factory} are all quiet, so none gives the writer's reason ` +
        expected.name,
    );
  }
  for (const asked of writers) {
    for (const entry of fa.writes ?? []) {
      if (entry.args(fields, held) === undefined) continue;
      if (hub.plant?.drop !== entry.name) {
        noteAsked(`${entry.name}${suffix}`);
        if (again) askedAgain();
        const name = `${asked.name}.${entry.name}${suffix}`;
        judgeWrite(fa, entry, asked, name, fields, held, expected, verdictAlone, out);
      }
      const check = entry.check;
      if (check !== undefined && hub.plant?.drop !== check) {
        noteAsked(`${check}${suffix}`);
        const args =
          entry.checkArgs === undefined ? entry.args(fields, held) : entry.checkArgs(fields, held);
        const answer = outcomeOf(() => callMember(asked.format, check, args ?? []));
        const want = 'text' in expected;
        if (!('value' in answer) || answer.value !== want) {
          const name = `${asked.name}.${check}${suffix}`;
          out.push(`${name} ${outcomeText(answer)}, expected ${String(want)}`);
        }
      }
    }
  }
}

/** Holds a write that refuses by its answer, `quiet` or `refusal`, to what it is asked. */
function judgeAnswered(
  entry: WriteEntry,
  kind: 'quiet' | 'refusal',
  name: string,
  outcome: Outcome<unknown>,
  expected: WriteExpected,
  verdictAlone: boolean,
  out: string[],
): void {
  if ('thrown' in outcome) {
    out.push(`${name} threw ${describeThrown(outcome.thrown)}, and it raises nothing`);
    return;
  }
  const answer = outcome.value;
  if (kind === 'quiet') {
    if ('text' in expected) {
      if (answer !== expected.text) {
        const said = answer === undefined ? 'refused' : `wrote ${answerText(answer)}`;
        out.push(`${name} ${said}, expected ${JSON.stringify(expected.text)}`);
      }
    } else if (answer !== undefined) {
      out.push(`${name} wrote ${answerText(answer)}, expected ${expectedText(expected)}`);
    }
    return;
  }
  if ('text' in expected) {
    if (answer !== undefined) out.push(`${name} answered ${answerText(answer)}, and it writes`);
    return;
  }
  if (typeof answer !== 'object' || answer === null) {
    out.push(`${name} answered ${answerText(answer)}, expected ${expectedText(expected)}`);
    return;
  }
  if (!Object.isFrozen(answer)) out.push(`${name} answered data that is not frozen`);
  if (verdictAlone) return;
  const port = entry.refusal?.(answer);
  const differs = port === undefined ? 'no refusal' : kindOrNameDiffers(port, expected);
  if (differs !== undefined) {
    out.push(
      `${name} answered ${answerText(answer)}: ${differs}, expected ${expectedText(expected)}`,
    );
  }
}

/** Holds one write to what it is asked to answer, its sink or its octets among it. */
function judgeWrite(
  fa: FormatAdapter,
  entry: WriteEntry,
  asked: Asked,
  name: string,
  fields: Json,
  held: unknown,
  expected: WriteExpected,
  verdictAlone: boolean,
  out: string[],
): void {
  const into = entry.into ?? 'text';
  const want = 'text' in expected ? expected.text : undefined;
  const sink = into === 'sink' ? fa.sink : undefined;
  if (into === 'sink' && sink === undefined) {
    out.push(`${name} writes into a sink, and the adapter makes none`);
    return;
  }
  const kept = sink?.make(SINK_PREFIX);
  let destination: Uint8Array | undefined;
  if (into === 'octets') {
    const room = want === undefined ? 4096 : new TextEncoder().encode(want).length;
    destination = new Uint8Array(OCTET_OFFSET + room + OCTET_OFFSET).fill(OCTET_FILL);
  }
  const place: Place | undefined =
    into === 'sink'
      ? { sink: kept }
      : destination === undefined
        ? undefined
        : { destination, offset: OCTET_OFFSET };
  const args = entry.args(fields, held, place) ?? [];
  const outcome = outcomeOf(() => callMember(asked.format, entry.name, args));
  const left = sink === undefined ? undefined : sink.text(kept);
  const kind = entry.kind ?? 'raising';
  if (kind !== 'raising') {
    judgeAnswered(entry, kind, name, outcome, expected, verdictAlone, out);
    return;
  }
  if ('thrown' in outcome) {
    const port = fa.refusal(outcome.thrown);
    if (port === undefined) {
      out.push(
        `${name} threw ${describeThrown(outcome.thrown)}, expected ${expectedText(expected)}`,
      );
      return;
    }
    if ('text' in expected) {
      out.push(`${name} refused with ${portRefusalText(port)}, expected ${expectedText(expected)}`);
    } else if (!verdictAlone) {
      const differs = refusalDiffers(port, expected, asked.caller);
      if (differs !== undefined) {
        const refused = portRefusalText(port);
        out.push(`${name} refused with ${refused}: ${differs}, expected ${expectedText(expected)}`);
      }
    }
    // A refused write writes nothing.
    if (sink !== undefined && left !== SINK_PREFIX) {
      out.push(`${name} refused and left ${JSON.stringify(left)} in a sink that held "kept:"`);
    }
    if (destination?.some((octet) => octet !== OCTET_FILL) === true) {
      out.push(`${name} refused and changed the octets of its destination`);
    }
    return;
  }
  if (want === undefined) {
    out.push(`${name} ${outcomeText(outcome)}, expected ${expectedText(expected)}`);
    return;
  }
  if (into === 'text') {
    if (outcome.value !== want) {
      out.push(`${name} wrote ${answerText(outcome.value)}, expected ${JSON.stringify(want)}`);
    }
    return;
  }
  if (sink !== undefined) {
    if (left !== `${SINK_PREFIX}${want}`) {
      const wanted = JSON.stringify(`${SINK_PREFIX}${want}`);
      out.push(`${name} left ${JSON.stringify(left)} in its sink, expected ${wanted}`);
    }
    return;
  }
  const octets = new TextEncoder().encode(want);
  const end = OCTET_OFFSET + octets.length;
  if (outcome.value !== end) {
    out.push(`${name} answered the end ${answerText(outcome.value)}, expected ${String(end)}`);
  }
  const all = destination ?? new Uint8Array(0);
  const wrote = all.subarray(OCTET_OFFSET, end);
  if (base16(wrote) !== base16(octets)) {
    out.push(`${name} wrote the octets ${base16(wrote)}, expected ${base16(octets)}`);
  }
  const about = [...all.subarray(0, OCTET_OFFSET), ...all.subarray(end)];
  if (about.some((octet) => octet !== OCTET_FILL)) {
    out.push(`${name} changed octets outside what it wrote`);
  }
}

/** The write of a text, by each format asked, held to the case's read. */
function judgeWriteText(
  hub: Hub,
  fa: FormatAdapter,
  c: HubCase,
  asked: readonly Asked[],
  out: string[],
): void {
  const input = c.input;
  const entry = fa.writeText;
  if (input === undefined || entry === undefined) return;
  const expected = c.refused === undefined ? undefined : readExpected(hub, c, c.refused);
  const index = (at: number) => codePointIndex(input, within(at, 0, input.length));
  for (const each of asked) {
    if (hub.plant?.drop !== entry.name) {
      noteAsked(entry.name);
      const name = `${each.name}.${entry.name}`;
      const outcome: Outcome<unknown> = outcomeOf((): unknown =>
        callMember(each.format, entry.name, [input]),
      );
      if (expected === undefined) {
        if (!('value' in outcome) || outcome.value !== input) {
          out.push(`${name} ${outcomeText(outcome)}, expected the text as given`);
        }
      } else if ('value' in outcome) {
        out.push(`${name} wrote ${answerText(outcome.value)}, expected ${expectedText(expected)}`);
      } else {
        refusedWith(fa, name, outcome.thrown, expected, each.caller, index, out);
      }
    }
    const check = entry.check;
    if (check !== undefined && hub.plant?.drop !== check) {
      noteAsked(check);
      const answer = outcomeOf(() => callMember(each.format, check, [input]));
      const want = expected === undefined;
      if (!('value' in answer) || answer.value !== want) {
        out.push(`${each.name}.${check} ${outcomeText(answer)}, expected ${String(want)}`);
      }
    }
  }
}

/** The value `fa`'s value read gives of `text` by `format`, or what the read threw. */
function readValue(fa: FormatAdapter, format: object, text: Text): Outcome<unknown> {
  const entry =
    fa.reads.find((e) => e.name === fa.valueRead) ?? fa.reads.find((e) => e.kind === 'raising');
  if (entry === undefined) return { thrown: new TypeError('the adapter names no raising read') };
  return outcomeOf(() => callMember(format, entry.name, [text, ...(entry.extra ?? [])]));
}

/** The value read, as a case's `value` states one. */
function valueFields(fa: FormatAdapter, held: unknown): Json {
  return fa.valueFields === undefined ? (held as Json) : fa.valueFields(held);
}

/** The options but `left`. */
function without(options: Options | undefined, left: readonly string[]): Options {
  return Object.fromEntries(Object.entries(options ?? {}).filter(([o]) => !left.includes(o)));
}

/** A spelling out of bounds, and what it asks of the write of the value read. */
export interface Spelling {
  /** The bound `written` breaks, as the case names it. */
  readonly bound: string;
  /** Whether the case sets it, so that the format of its options but that one writes `written`. */
  readonly set: boolean;
  /**
   * Whether `written` is longer than the ceiling of `max_length`, so that no format writes it:
   * the refused write is asked alone, with its count, and no text is read back.
   */
  readonly pastCeiling?: boolean;
  /** The refusal of the write under the case's options, or none where it writes `written`. */
  readonly expected?: Expected;
}

/**
 * A spelling out of bounds of an accepted case's `written`: the bound it breaks, set or by
 * default, and the refusal the write of the value read is asked to give; a length first, then a
 * run of digits, then a text's exact value, which the case sets and whose partner, where the suite
 * holds one, asks the refusal. `undefined` where it is none.
 */
export function spellingOutOfBounds(hub: Hub, c: HubCase): Spelling | undefined {
  const written = c.written;
  const format = hub.formats[c.format];
  const fa = hub.adapter.formats[c.format];
  if (written === undefined || format === undefined || fa === undefined) return undefined;
  const count = codePointLength(written);
  for (const length of textLengths(format)) {
    const bound = lengthBound(hub.readme, c.format, c.options, length);
    if (bound !== undefined && breaks(length, bound, count)) {
      const ceiling =
        length === 'max_length' ? lengthCeiling(hub.readme, c.format, c.options) : undefined;
      return {
        bound: length,
        set: c.options?.[length] !== undefined,
        ...(ceiling !== undefined && count > ceiling ? { pastCeiling: true } : {}),
        expected: writeExpected(hub, c, { constraint: length }, { is: count }),
      };
    }
  }
  for (const row of hub.readme.digitBounds) {
    if (!row.formats.includes(c.format)) continue;
    const set = c.options?.[row.option];
    const figure = typeof set === 'number' ? set : fa.optionDefault?.(row.option);
    const run = fa.digitRun?.(row.option, written);
    if (figure !== undefined && run !== undefined && run > figure) {
      const limit = limitNames(hub, c.format).includes(row.reason);
      return {
        bound: row.option,
        set: set !== undefined,
        expected: { kind: limit ? 'limit' : 'syntax', name: row.reason, count: 'absent' },
      };
    }
  }
  for (const row of hub.readme.exactBounds) {
    if (!row.formats.includes(c.format) || c.options?.[row.name] === undefined) continue;
    const partner = partnerOf(hub.partners, c, row.name);
    return {
      bound: row.name,
      set: true,
      ...(partner === undefined
        ? {}
        : { expected: writeExpected(hub, c, { constraint: row.name }, 'free') }),
    };
  }
  return undefined;
}

/**
 * What an accepted text asks of the writes: the value read is written as the case writes it, by
 * every format of the case's options, and that text is read back to the value. In a spelling out
 * of bounds, each write is refused for the bound, and where the case sets it, the formats of its
 * options but that one write `written`.
 */
function judgeWritten(hub: Hub, fa: FormatAdapter, c: HubCase, out: string[]): void {
  const format = hub.formats[c.format];
  const written = c.written ?? (format?.writesByText === true ? c.input : undefined);
  const text = c.input ?? c.octets;
  if (format?.writesByText === true && c.input !== undefined && c.refused !== undefined) {
    // The value of such a format is its text, so a write of it refuses as the read of it does,
    // and no index is compared.
    const { index: _index, ...refusal } = readExpected(hub, c, c.refused);
    const fields: Json = c.input;
    const held = outcomeOf(() => (fa.value === undefined ? fields : fa.value(fields)));
    if (!('value' in held)) return;
    judgeWrites(hub, fa, askedFormats(hub, fa, c.options, out), fields, held.value, refusal, out);
    return;
  }
  if (c.refused !== undefined || written === undefined || text === undefined) return;
  const made = outcomeOf(() => fa.make(c.options, false));
  if ('thrown' in made) return;
  const read = readValue(fa, made.value, text);
  if ('thrown' in read) return;
  const held = read.value;
  const fields = valueFields(fa, held);
  const spelling = c.written === undefined ? undefined : spellingOutOfBounds(hub, c);
  const writers = askedFormats(hub, fa, c.options, out);
  if (spelling === undefined) {
    judgeWrites(hub, fa, writers, fields, held, { text: written }, out);
    readBack(hub, fa, c.options, written, fields, out);
    return;
  }
  judgeWrites(hub, fa, writers, fields, held, spelling.expected ?? { text: written }, out);
  if (spelling.pastCeiling === true) {
    // No format writes a text longer than the ceiling: the refused write is all there is to ask.
    if (hub.plant?.drop !== WRITTEN_PAST_CEILING) noteAsked(WRITTEN_PAST_CEILING);
    return;
  }
  if (!spelling.set) return;
  // The formats of the case's options but the bound, with `max_length` at its ceiling where the
  // bound is that length: its default is itself a bound.
  const less = without(c.options, [spelling.bound]);
  const options = spelling.bound === 'max_length' ? atCeiling(hub, c, less) : less;
  const others = askedFormats(hub, fa, options, out, false);
  judgeWrites(hub, fa, others, fields, held, { text: written }, out);
  readBack(hub, fa, options, written, fields, out);
}

/** The name a case is tallied by whose `written` is longer than any text the format writes. */
export const WRITTEN_PAST_CEILING = 'written past the ceiling';

/** The text written, read back by the format that wrote it, as the value it was written from. */
function readBack(
  hub: Hub,
  fa: FormatAdapter,
  options: Options | undefined,
  written: string,
  fields: Json,
  out: string[],
): void {
  if (hub.plant?.drop === 'read back') return;
  noteAsked('read back');
  const made = outcomeOf(() => fa.make(options, false));
  const back = 'value' in made ? readValue(fa, made.value, written) : made;
  const value = 'value' in back ? outcomeOf(() => valueFields(fa, back.value)) : back;
  if (!('value' in value) || jsonDiffers(value.value, fields) !== undefined) {
    out.push(`the text written was read back: ${outcomeText(value)}`);
  }
}

/**
 * A text refused for a constraint on the value: it is read again with the case's options but those
 * that name a constraint on the value, and that value is judged by all the options and written by
 * every format of all of them, each refused for the case's constraint, or for a length the case
 * sets that the text the write would write breaks, whose count is not compared.
 */
function judgeConstraint(hub: Hub, fa: FormatAdapter, c: HubCase, out: string[]): void {
  const format = hub.formats[c.format];
  const refused = c.refused;
  const text = c.input ?? c.octets;
  if (format === undefined || refused === undefined || text === undefined) return;
  if (!onValue(format, refused)) return;
  const constraint = refused.constraint ?? '';
  const onText = (option: string) =>
    onTextConstraint(format, option) &&
    !(format.twoUnitLengths?.includes(option) === true && option === constraint);
  const left = format.constraints.filter((option) => !onText(option));
  const again = without(c.options, left);
  const options = fa.readAgain === undefined ? again : fa.readAgain(again);
  if (hub.plant?.drop === 'read again') return;
  noteAsked('read again');
  const made = outcomeOf(() => fa.make(options, false));
  const read = 'value' in made ? readValue(fa, made.value, text) : made;
  if (!('value' in read)) {
    noteAsked(NOTHING_READ_AGAIN);
    askedAgain();
    return;
  }
  const held = read.value;
  const fields = valueFields(fa, held);
  TALLY.readAgain = { fields, held };
  judgeJudgement(hub, fa, c, held, constraint, out);
  const expected = writtenAgain(hub, fa, c, refused, fields, held);
  judgeWrites(hub, fa, askedFormats(hub, fa, c.options, out), fields, held, expected, out, true);
}

/**
 * The refusal of a value read again, written under all a case's options: for a length the case
 * sets that the text the write would write breaks, with no count compared; else for the case's
 * constraint, with its count, or of a length of two units, a count that breaks its bound.
 */
function writtenAgain(
  hub: Hub,
  fa: FormatAdapter,
  c: HubCase,
  refused: Refusal,
  fields: Json,
  held: unknown,
): Expected {
  const format = hub.formats[c.format];
  const constraint = refused.constraint ?? '';
  // The text the write would write, by a format of the case's options but its constraints, with
  // `max_length` at its ceiling: its default is itself a bound.
  const bare = atCeiling(hub, c, without(c.options, format?.constraints ?? []));
  const plain = outcomeOf(() =>
    fa.make(fa.readAgain === undefined ? bare : fa.readAgain(bare), false),
  );
  const entry = (fa.writes ?? []).find(
    (w) => (w.into ?? 'text') === 'text' && w.args(fields, held) !== undefined,
  );
  const spelt =
    'value' in plain && entry !== undefined
      ? outcomeOf(() => callMember(plain.value, entry.name, entry.args(fields, held) ?? []))
      : undefined;
  const count =
    spelt !== undefined && 'value' in spelt && typeof spelt.value === 'string'
      ? codePointLength(spelt.value)
      : undefined;
  // Refused for its length at the ceiling, the text is longer than any the format writes: the
  // refusal due is `max_length`, with the count the case states where it states one, and else its
  // bound alone. The library's own count is not taken for the count expected.
  const past = spelt !== undefined && 'thrown' in spelt ? fa.refusal(spelt.thrown) : undefined;
  if (past?.kind === 'constraint' && namesConstraint(past.name, 'max_length')) {
    const stated = refused.constraint === 'max_length' ? refused.count : undefined;
    return writeExpected(
      hub,
      c,
      { constraint: 'max_length' },
      stated === undefined ? 'free' : { is: stated },
    );
  }
  const broken =
    count === undefined || format === undefined
      ? undefined
      : textLengths(format).find((length) => {
          const set = c.options?.[length];
          return typeof set === 'number' && breaks(length, set, count);
        });
  if (broken !== undefined && broken !== constraint) {
    return writeExpected(hub, c, { constraint: broken }, 'free');
  }
  if (format?.twoUnitLengths?.includes(constraint) === true) {
    const bound = lengthBound(hub.readme, c.format, c.options, constraint) ?? 0;
    return writeExpected(hub, c, refused, { breaks: bound, length: constraint });
  }
  if (broken !== undefined) return writeExpected(hub, c, { constraint: broken }, 'free');
  return writeExpected(hub, c, refused, countRule(refused));
}

/** The judgement of the value by the case's options names `constraint`, or none. */
function judgeJudgement(
  hub: Hub,
  fa: FormatAdapter,
  c: HubCase,
  held: unknown,
  constraint: string | undefined,
  out: string[],
): void {
  const entry = fa.judgement;
  if (entry === undefined || hub.plant?.drop === entry.name) return;
  noteAsked(entry.name);
  const made = outcomeOf(() => fa.make(c.options, false));
  if ('thrown' in made) return;
  const answer = outcomeOf(() =>
    entry.broken(callMember(made.value, entry.name, entry.args(held))),
  );
  const named = 'value' in answer ? answer.value : undefined;
  const fine =
    constraint === undefined
      ? 'value' in answer && named === undefined
      : named !== undefined && namesConstraint(named, constraint);
  if (!fine) {
    out.push(
      `${fa.factory}.${entry.name} ${outcomeText(answer)}, expected ${constraint ?? 'none'}`,
    );
  }
}

/**
 * Whether the judgement of options is asked of a case of refused options, and what it is to
 * answer there. Where it judges every option the case gives, it refuses them. Where it judges
 * none of them, the options it judges are at their defaults, so it refuses nothing: an adapter
 * that adds a rule of its own to the package's judgement is found there. Where it judges some of
 * them and not others, it is not asked, since the case does not say which option is refused.
 */
function violationsAsked(
  violations: NonNullable<FormatAdapter['violations']>,
  options: Options | undefined,
): boolean | undefined {
  const judges = violations.judges;
  if (judges === undefined) return true;
  const given = Object.keys(options ?? {});
  if (given.every((name) => judges.includes(name))) return true;
  if (given.every((name) => !judges.includes(name))) return false;
  return undefined;
}

/** A case of options refused: each way of making a format of them refuses them. */
function judgeOptionsRefused(hub: Hub, fa: FormatAdapter, c: HubCase, out: string[]): void {
  const violations = fa.violations;
  const refuses = violations === undefined ? undefined : violationsAsked(violations, c.options);
  if (violations !== undefined && refuses !== undefined && hub.plant?.drop !== violations.name) {
    noteAsked(violations.name);
    const judged = outcomeOf(() => violations.refuses(c.options));
    if (!('value' in judged) || judged.value !== refuses) {
      out.push(
        refuses
          ? `${violations.name} ${outcomeText(judged)}, expected a refusal of the options`
          : `${violations.name} ${outcomeText(judged)}, and it judges none of the options given`,
      );
    }
  }
  if (hub.plant?.drop === fa.factory) return;
  for (const caller of fa.callerRefusals === false ? [false] : [false, true]) {
    noteAsked(fa.factory);
    const made = outcomeOf(() => fa.make(c.options, caller));
    if ('value' in made) {
      out.push(`${fa.factory} made a format, expected a refusal of the options`);
    } else if (!fa.refusesOptions(made.thrown)) {
      out.push(`${fa.factory} threw ${describeThrown(made.thrown)}, expected a refusal of them`);
    }
  }
}

/** Every difference between the port and one case, of every question asked of it. */
function judgeOne(hub: Hub, c: HubCase): string[] {
  const fa = hub.adapter.formats[c.format];
  if (fa === undefined) return [`no format of the adapter is ${c.format}`];
  const out: string[] = [];
  if (c.refused?.options === true) {
    judgeOptionsRefused(hub, fa, c, out);
    return out;
  }
  if (c.value !== undefined) {
    const fields = c.value;
    const held = outcomeOf(() => (fa.value === undefined ? fields : fa.value(fields)));
    if ('thrown' in held) {
      return [`the port's value of ${answerText(fields)} threw ${describeThrown(held.thrown)}`];
    }
    const expected: WriteExpected =
      c.refused === undefined
        ? { text: c.written ?? '' }
        : writeExpected(hub, c, c.refused, countRule(c.refused));
    const writers = askedFormats(hub, fa, c.options, out);
    judgeWrites(hub, fa, writers, fields, held.value, expected, out);
    return out;
  }
  if (fa.readsStrings === false && c.input !== undefined && hasLoneSurrogate(c.input)) {
    out.push(`${fa.factory} reads octets alone, and the case's input holds a lone surrogate`);
  }
  const violations = fa.violations;
  if (violations !== undefined && hub.plant?.drop !== violations.name) {
    noteAsked(violations.name);
    const judged = outcomeOf(() => violations.refuses(c.options));
    if (!('value' in judged) || judged.value) {
      out.push(`${violations.name} ${outcomeText(judged)}, and the case makes a format`);
    }
  }
  const asked = askedFormats(hub, fa, c.options, out);
  for (const given of givens(c, fa)) {
    for (const each of asked) {
      for (const entry of fa.reads) {
        if (asksRead(entry, given.kind)) judgeRead(hub, fa, c, entry, given, each, out);
      }
    }
  }
  judgeWriteText(hub, fa, c, asked, out);
  const text = c.input ?? c.octets;
  if (c.refused === undefined && fa.judgement !== undefined && text !== undefined) {
    const made = outcomeOf(() => fa.make(c.options, false));
    const read = 'value' in made ? readValue(fa, made.value, text) : made;
    if ('value' in read) judgeJudgement(hub, fa, c, read.value, undefined, out);
  }
  judgeWritten(hub, fa, c, out);
  judgeConstraint(hub, fa, c, out);
  out.push(...(fa.more?.(c) ?? []));
  return out;
}

/**
 * What the shape of a case asks of the reader, each entry point as the tally names it, stated
 * from the case and the adapter's entries alone, not from what the judge does: every read of every
 * form of its text, the write of a text of an input, the writes of the value read where it states
 * `written`, of each host type that holds it, and its read back, the judgement of a value, and the
 * read again of a text refused for a constraint on the value; a value's writes, of each host type
 * that holds it; and of options refused, their judgement and the factory.
 */
export function requiredOf(hub: Hub, c: HubCase, again?: Json): readonly string[] {
  const fa = hub.adapter.formats[c.format];
  if (fa === undefined || hub.formats[c.format] === undefined) return [];
  return unnoted(() => [...shapeOf(hub, c, fa), ...(fa.moreRequired?.(c, again) ?? [])]);
}

/**
 * What `work` answers, with nothing the adapter's helpers ask through {@link recorded} noted:
 * what they ask while the reader works out a case's shape is no question of the case.
 */
function unnoted<T>(work: () => T): T {
  const noted = NOTING.on;
  NOTING.on = false;
  try {
    return work();
  } finally {
    NOTING.on = noted;
  }
}

/** The entry points the shape of `c` asks, beside {@link FormatAdapter.moreRequired}. */
function shapeOf(hub: Hub, c: HubCase, fa: FormatAdapter): readonly string[] {
  const format = hub.formats[c.format];
  if (format === undefined) return [];
  const violations = fa.violations === undefined ? [] : [fa.violations.name];
  if (c.refused?.options === true) {
    const asked =
      fa.violations !== undefined && violationsAsked(fa.violations, c.options) !== undefined;
    return [...(asked ? violations : []), fa.factory];
  }
  const writes = (fields: Json): readonly string[] => {
    const held = outcomeOf(() => (fa.value === undefined ? fields : fa.value(fields)));
    return 'value' in held ? writesOf(fa, fields, held.value) : [];
  };
  if (c.value !== undefined) return writes(c.value);
  const out = [...violations];
  for (const form of textForms(c, fa.readsOctets, fa.readsStrings)) {
    for (const entry of fa.reads) {
      if (asksRead(entry, form)) out.push(`${entry.name}(${form})`);
    }
  }
  if (c.input !== undefined && fa.writeText !== undefined) {
    const check = fa.writeText.check;
    out.push(fa.writeText.name, ...(check === undefined ? [] : [check]));
  }
  const judged = fa.judgement === undefined ? [] : [fa.judgement.name];
  const written = c.written ?? (format.writesByText === true ? c.input : undefined);
  if (c.refused === undefined) out.push(...judged);
  if (c.refused === undefined && c.accepted !== undefined && written !== undefined) {
    out.push(...writes(fa.acceptedValue === undefined ? c.accepted : fa.acceptedValue(c.accepted)));
    const spelling = c.written === undefined ? undefined : spellingOutOfBounds(hub, c);
    if (spelling?.pastCeiling === true) out.push(WRITTEN_PAST_CEILING);
    else if (spelling === undefined || spelling.set) out.push('read back');
  }
  if (format.writesByText === true && c.input !== undefined && c.refused !== undefined) {
    out.push(...writes(c.input));
  }
  if (c.refused !== undefined && onValue(format, c.refused)) out.push('read again');
  return out;
}

/** The writes of a value, and their checks, of each host type that holds it, by their names. */
function writesOf(fa: FormatAdapter, fields: Json, held: unknown): readonly string[] {
  return (fa.writes ?? [])
    .filter((entry) => entry.args(fields, held) !== undefined)
    .flatMap((entry) => [entry.name, ...(entry.check === undefined ? [] : [entry.check])]);
}

/**
 * One case judged, with the judge's own faults added: a refusal that states a count whose count no
 * entry point compared, a text refused for a constraint on the value of which nothing was written
 * again, nor found unread again, and an entry point the case's shape asks that was never asked.
 */
export function judgeCase(hub: Hub, c: HubCase): string[] {
  const fa = hub.adapter.formats[c.format];
  const out = judgeCaseBy(hub, c);
  const also = fa?.also ?? [];
  if (also.length === 0) return out;
  // Each further object of the format is judged on the case as an adapter of its own, and the
  // case passes where each passes; the tally is of all of them.
  const counted = copyTally();
  for (const other of also) {
    out.push(...judgeCaseBy(byFormat(hub, c.format, other), c));
    addTally(counted, copyTally());
  }
  restoreTally(counted);
  return out;
}

/** The hub with `fa` in the place of the adapter of `format`. */
function byFormat(hub: Hub, format: string, fa: FormatAdapter): Hub {
  return { ...hub, adapter: { ...hub.adapter, formats: { ...hub.adapter.formats, [format]: fa } } };
}

/** One case judged by the one object of its format the adapter names, with the judge's faults. */
function judgeCaseBy(hub: Hub, c: HubCase): string[] {
  beginTally();
  const out = [...judgeOne(hub, c)];
  const counted = tally();
  const declaredCount = hub.adapter.declared?.[COUNT_CAPABILITY] !== undefined;
  if (c.refused?.count !== undefined && !declaredCount && counted.counts === 0) {
    out.push('fault of the judge: it compared no count');
  }
  const format = hub.formats[c.format];
  const refused = c.refused;
  if (
    c.value === undefined &&
    refused !== undefined &&
    format !== undefined &&
    onValue(format, refused) &&
    counted.again === 0
  ) {
    const constraint = refused.constraint ?? '';
    out.push(`fault of the judge: it wrote nothing again of a text refused for ${constraint}`);
  }
  const required = [
    ...requiredOf(hub, c, counted.readAgain?.fields),
    ...unnoted(() => requiredAgain(hub, c, counted.readAgain)),
  ];
  out.push(...unaskedFaults(required, counted.asked));
  out.push(...unrequiredFaults(required, counted.asked));
  return out;
}

/**
 * What a value read again asks, where a text refused for a constraint on the value read again to
 * one: its judgement, and each of its writes again, of each host type that holds it.
 */
function requiredAgain(
  hub: Hub,
  c: HubCase,
  again: { readonly fields: Json; readonly held: unknown } | undefined,
): readonly string[] {
  const fa = hub.adapter.formats[c.format];
  if (again === undefined || fa === undefined) return [];
  return [
    ...(fa.judgement === undefined ? [] : [fa.judgement.name]),
    ...writesOf(fa, again.fields, again.held).map((entry) => `${entry} again`),
  ];
}

// ── a run of a suite ────────────────────────────────────────────────────────────────────────

/** What a run of the suite came to, as {@link Counts} states it. */
export interface Found {
  readonly run: number;
  readonly skipped: Readonly<Record<string, number>>;
  readonly asked: ReadonlyMap<string, number>;
}

/**
 * Each way a run of the suite, `found`, differs from `counts`, what the adapter states it comes to
 * at the pin: the cases run, the cases each capability declared took, and the times each entry
 * point was asked, one that was asked and is not stated included.
 */
export function countsFaults(counts: Counts, found: Found): string[] {
  const out: string[] = [];
  if (found.run !== counts.run) {
    out.push(`${String(found.run)} cases run, where the adapter states ${String(counts.run)}`);
  }
  const names = (of: Readonly<Record<string, number>>, more: Iterable<string>) =>
    [...new Set([...Object.keys(of), ...more])].sort();
  for (const name of names(counts.skipped, Object.keys(found.skipped))) {
    const stated = counts.skipped[name] ?? 0;
    const times = found.skipped[name] ?? 0;
    if (times !== stated) {
      out.push(`${name} took ${String(times)} cases, where the adapter states ${String(stated)}`);
    }
  }
  for (const name of names(counts.asked, found.asked.keys())) {
    const stated = counts.asked[name] ?? 0;
    const times = found.asked.get(name) ?? 0;
    if (times !== stated) {
      out.push(`${name} asked ${String(times)} times, where the adapter states ${String(stated)}`);
    }
  }
  return out;
}

/** The running state of a suite's tests, which the last of them reports and holds. */
export interface Run {
  files: number;
  run: number;
  failed: number;
  differing: number;
  readonly met: Set<string>;
  readonly skipped: Map<string, number>;
  readonly marked: Map<string, number>;
  readonly asked: Map<string, number>;
  readonly recorded: Set<string>;
}

/** A run of no case yet. */
export function newRun(): Run {
  return {
    files: 0,
    run: 0,
    failed: 0,
    differing: 0,
    met: new Set(),
    skipped: new Map(),
    marked: new Map(),
    asked: new Map(),
    recorded: new Set(),
  };
}

/**
 * The cases of `file` that are judged, each case's capabilities counted into `run`, those a
 * declaration marks taken out and counted by the declaration. A capability of an answer takes no
 * case out ({@link ANSWERS}).
 */
export function judgedCases(hub: Hub, file: SuiteFile, run: Run): readonly HubCase[] {
  return file.cases.filter((c) => {
    const { all, skipping } = marksOf(hub, hub.adapter, c);
    for (const mark of all) run.marked.set(mark, (run.marked.get(mark) ?? 0) + 1);
    for (const mark of skipping) run.skipped.set(mark, (run.skipped.get(mark) ?? 0) + 1);
    return skipping.length === 0;
  });
}

/**
 * The capabilities a case marks, and of them those its skip is for: each that `adapter` declares
 * the port lacks, and that is not of an answer. The run and the proofs skip by this one function.
 */
export function marksOf(
  hub: Hub,
  adapter: Adapter,
  c: HubCase,
): { readonly all: readonly string[]; readonly skipping: readonly string[] } {
  const declared = adapter.declared ?? {};
  const format = hub.formats[c.format];
  const all = format === undefined ? [] : capabilitiesOf(c, format, adapter.own);
  return { all, skipping: all.filter((mark) => mark in declared && !ANSWERS.includes(mark)) };
}

/**
 * Judges `cases`, those of one file judged, into `run`: what each failed case differed in, a
 * case listed as a difference that holds, and the file's faults, each a line. Whatever the judge
 * throws fails the case it judged.
 */
export function judgeFile(
  hub: Hub,
  file: SuiteFile,
  cases: readonly HubCase[],
  run: Run,
): string[] {
  const differences = hub.adapter.differences ?? {};
  const said = file.faults.map((f) => `fault of the suite: ${f.fault}`);
  for (const c of cases) {
    run.run++;
    const judged = outcomeOf(() => judgeCase(hub, c));
    const found =
      'value' in judged
        ? judged.value
        : [`the judge ended abnormally: ${describeThrown(judged.thrown)}`];
    for (const [entry, times] of tally().asked) {
      run.asked.set(entry, (run.asked.get(entry) ?? 0) + times);
    }
    for (const name of recordedNames()) run.recorded.add(name);
    if (c.id in differences) {
      run.met.add(c.id);
      if (found.length === 0) {
        said.push(`${c.id}: holds, and is listed as a difference: ${differences[c.id] ?? ''}`);
      } else {
        run.differing++;
      }
    } else if (found.length > 0) {
      run.failed++;
      said.push(`${c.id}: ${found.join('; ')}`);
    }
  }
  run.files++;
  return said;
}

/** The suite's line: what a reader reports of a run, each skip named and counted. */
export function reportLine(hub: Hub, run: Run, faults: number): string {
  const declared = Object.keys(hub.adapter.declared ?? {});
  const lacked = declared.filter((capability) => !ANSWERS.includes(capability));
  const answers = declared.filter((capability) => ANSWERS.includes(capability));
  const skipped = [...run.skipped.values()].reduce((sum, n) => sum + n, 0);
  const uncalled = Object.entries(hub.adapter.formats)
    .flatMap(([name, fa]) => [
      ...(fa.callerRefusals === false ? [name] : []),
      ...(fa.also ?? [])
        .filter((other) => other.callerRefusals === false)
        .map((other) => `${name} (${other.factory})`),
    ])
    .sort();
  const skips =
    lacked.length === 0
      ? 'no capability declared'
      : lacked.map((c) => `${c} ${String(run.skipped.get(c) ?? 0)}`).join(', ');
  return (
    `${hub.adapter.hub}'s suite at ${hub.directory}: ${String(run.files)} files, ` +
    `${String(run.run)} cases run, ${String(run.run - run.failed - run.differing)} passed, ` +
    `${String(run.failed)} failed, ${String(run.differing)} listed as differences, ` +
    `${String(skipped)} skipped (${skips}), ${String(faults)} faults` +
    (answers.length === 0 ? '' : `, declaring of an answer ${answers.join(', ')}`) +
    (uncalled.length === 0 ? '' : `, taking no caller's refusal ${uncalled.join(', ')}`)
  );
}

/**
 * Every fault of the run's end, each a line: of the suite, of the README's capabilities against
 * the marks counted, of a file left unjudged, of the totals against the adapter's figures, of a
 * difference that names no case, and of a declaration that marks none.
 */
export function endFaults(hub: Hub, run: Run): string[] {
  const declared = Object.keys(hub.adapter.declared ?? {});
  const faults = [
    ...hub.suite.faults,
    ...hub.suite.files.flatMap((file) => file.faults),
    ...capabilityFaults(hub.readme.capabilities, run.marked),
  ];
  const files = hub.suite.files.length;
  return [
    ...faults.map((f) => `fault of the suite: ${f.file}: ${f.fault}`),
    ...(run.files === files ? [] : [`${String(run.files)} files judged of ${String(files)}`]),
    ...countsFaults(hub.adapter.counts, {
      run: run.run,
      skipped: Object.fromEntries(run.skipped),
      asked: run.asked,
    }),
    ...Object.keys(hub.adapter.differences ?? {})
      .filter((id) => !run.met.has(id))
      .map((id) => `the difference ${id} names no case of the suite`),
    ...declared
      .filter((capability) => !ANSWERS.includes(capability) && !run.skipped.has(capability))
      .map((capability) => `the declared ${capability} marks no case of the suite`),
    ...exportFaults(hub.adapter, run.recorded),
  ];
}

/**
 * The package's exports held to the reader both ways: each is asked, as a format's factory, its
 * standard format or its judge of options, or through {@link recorded} in the run, or is set
 * aside with a reason; and no name set aside is asked, or is no export, and no name asked is no
 * export.
 */
export function exportFaults(adapter: Adapter, called: ReadonlySet<string>): readonly string[] {
  const exported = new Set(Object.keys(adapter.exports.index));
  const asked = new Set(called);
  for (const fa of Object.values(adapter.formats).flatMap((one) => [one, ...(one.also ?? [])])) {
    asked.add(fa.factory);
    if (fa.standard !== undefined) asked.add(fa.standard.name);
    if (fa.violations !== undefined) asked.add(fa.violations.name);
  }
  const aside = adapter.exports.setAside;
  const faults: string[] = [];
  for (const name of [...exported].sort()) {
    if (!asked.has(name) && !(name in aside)) {
      faults.push(`the package's export ${name} is neither asked nor set aside`);
    }
  }
  for (const [name, reason] of Object.entries(aside).sort()) {
    if (asked.has(name)) faults.push(`${name} is set aside, and the reader asks it`);
    if (!exported.has(name)) faults.push(`${name} is set aside, and is no export of the package`);
    if (reason.trim() === '') faults.push(`${name} is set aside for no reason`);
  }
  for (const name of [...asked].sort()) {
    if (!exported.has(name))
      faults.push(`the reader asks ${name}, which is no export of the package`);
  }
  return faults;
}

/**
 * The tests of a hub's suite: one for each file, every case of it judged, and a last one of the
 * totals, which are the adapter's `counts`, so that a case lost on its way to the judge fails.
 * Where the hub is not found the tests are skipped, saying where it was looked for, or fail where
 * {@link REQUIRE} is set. With `totalsFail`, the last test is one that must fail: the reader's own
 * test of a run whose figures are wrong.
 */
export function describeHubSuite(adapter: Adapter, totalsFail = false): void {
  const where = hubCases(adapter.hub);
  if ('missing' in where) {
    if (setting(REQUIRE) !== undefined) {
      describe(`${adapter.hub}'s stated cases`, () => {
        it('are found', () => {
          throw new Error(`${where.missing}, which ${REQUIRE} requires`);
        });
      });
    } else {
      describe.skip(`${adapter.hub}'s stated cases: ${where.missing}`, () => {
        it('are skipped', () => undefined);
      });
    }
    return;
  }
  const title = `${adapter.hub}'s stated cases${totalsFail ? ', held to wrong figures' : ''}`;
  describe(title, () => {
    const opened = openHub(adapter, where.directory);
    if ('faults' in opened) {
      it('have a README this reader reads', () => {
        expect(opened.faults.map((f) => `${f.file}: ${f.fault}`)).toEqual([]);
      });
      return;
    }
    const hub = opened;
    const run = newRun();
    for (const file of hub.suite.files) {
      const cases = judgedCases(hub, file, run);
      it(`${file.name}: ${String(cases.length)} cases`, () => {
        expect(judgeFile(hub, file, cases, run).join('\n')).toBe('');
      });
    }
    const last = totalsFail ? it.fails : it;
    last('hold no fault of the suite, and come to the figures stated', () => {
      const faults = endFaults(hub, run);
      const line = reportLine(hub, run, faults.length);
      // Written to the process's output, which the test runner shows of a test that passes.
      if (!totalsFail) process.stdout.write(`${line}\n`);
      expect(faults, line).toEqual([]);
    });
  });
}

// ── plants, for the reader's own tests ──────────────────────────────────────────────────────

/**
 * The adapter with `format`'s formats, each made and the standard, passed through `wrap`: a test
 * plants a wrong answer of the library there, and the reader is shown to fail it.
 */
export function plantedAdapter(
  adapter: Adapter,
  format: string,
  wrap: (made: object, caller: boolean) => object,
): Adapter {
  const fa = adapter.formats[format];
  if (fa === undefined) throw new Error(`the adapter has no format ${format}`);
  const standard = fa.standard;
  const planted: FormatAdapter = {
    ...fa,
    make: (options, caller) => wrap(fa.make(options, caller), caller),
    ...(standard === undefined
      ? {}
      : { standard: { name: standard.name, format: wrap(standard.format, false) } }),
  };
  return { ...adapter, formats: { ...adapter.formats, [format]: planted } };
}

/** `made` with its member `name` replaced by `planted`, given the member it replaces. */
export function withMember(
  made: object,
  name: string,
  planted: (original: (...args: unknown[]) => unknown) => (...args: unknown[]) => unknown,
): object {
  const original: unknown = Reflect.get(made, name);
  if (typeof original !== 'function') return made;
  const call = (...args: unknown[]): unknown => Reflect.apply(original, made, args) as unknown;
  const out: Record<string, unknown> = {};
  for (const key of Reflect.ownKeys(made)) {
    if (typeof key === 'string') out[key] = Reflect.get(made, key);
  }
  out[name] = planted(call);
  return Object.freeze(out);
}

/**
 * A planting of a member that answers each call with what the call before it answered, or threw,
 * of whichever format made it: a wrong answer of whatever kind the member gives, once the call
 * before was of another text or value. Each planting holds its own last call.
 */
export function staleMember(): (
  original: (...args: unknown[]) => unknown,
) => (...args: unknown[]) => unknown {
  let last: Outcome<unknown> | undefined;
  return (original) =>
    (...args) => {
      const now = outcomeOf(() => original(...args));
      const answer = last ?? now;
      last = now;
      if ('thrown' in answer) throw answer.thrown;
      return answer.value;
    };
}

/**
 * The first cases of `format`, at most `enough`, that the hub's judge fails where `adapter`
 * answers, each with what differed, of those `only` admits. A case the run skips, for a
 * capability declared, and a case listed as a difference are no evidence of a plant, and are not
 * judged.
 */
export function failingCases(
  hub: Hub,
  adapter: Adapter,
  format: string,
  enough = 1,
  only?: (c: HubCase) => boolean,
): readonly Failure[] {
  const planted: Hub = { ...hub, adapter };
  const out: Failure[] = [];
  for (const file of hub.suite.files) {
    for (const c of file.cases) {
      if (c.format !== format || (only !== undefined && !only(c))) continue;
      if (hub.plant?.unskipped !== true) {
        if (marksOf(hub, adapter, c).skipping.length > 0) continue;
        if (adapter.differences?.[c.id] !== undefined) continue;
      }
      const judged = outcomeOf(() => judgeCase(planted, c));
      const differences = 'value' in judged ? judged.value : [describeThrown(judged.thrown)];
      if (differences.length > 0) out.push({ id: c.id, differences });
      if (out.length >= enough) return out;
    }
  }
  return out;
}

/**
 * The members of each object `fa` makes, of the library's refusals, of the reader's where it
 * takes them, and its standard one, held both ways to the entries the reader asks: a member
 * no entry asks, and an entry of no member, each a line.
 */
export function memberFaults(fa: FormatAdapter): readonly string[] {
  const asked = entryNames(fa);
  const made: (readonly [string, () => object])[] = [
    [fa.factory, () => fa.make(undefined, false)],
    ...(fa.callerRefusals === false
      ? []
      : [[`${fa.factory} with the reader's refusals`, () => fa.make(undefined, true)] as const]),
    ...(fa.standard === undefined
      ? []
      : [[fa.standard.name, () => (fa.standard as { format: object }).format] as const]),
  ];
  const faults: string[] = [];
  for (const [name, make] of made) {
    const members = functionMembers(make());
    for (const m of members.filter((one) => !asked.includes(one))) {
      faults.push(`${name} has the member ${m}, which no entry asks`);
    }
    for (const m of asked.filter((one) => !members.includes(one))) {
      faults.push(`${name} has no member ${m}, which an entry asks`);
    }
  }
  return faults;
}

/** The function members of a format, by name, which the reflection test holds the entries to. */
export function functionMembers(format: object): readonly string[] {
  return Reflect.ownKeys(format)
    .filter((key): key is string => typeof key === 'string')
    .filter((key) => typeof Reflect.get(format, key) === 'function')
    .sort();
}

/** The names of the members a format's entries ask, the unasked included. */
export function entryNames(fa: FormatAdapter): readonly string[] {
  const text = fa.writeText;
  const names = [
    ...fa.reads.map((e) => e.name),
    ...(fa.writes ?? []).flatMap((e) => [e.name, ...(e.check === undefined ? [] : [e.check])]),
    ...(text === undefined ? [] : [text.name, ...(text.check === undefined ? [] : [text.check])]),
    ...(fa.judgement === undefined ? [] : [fa.judgement.name]),
    ...Object.keys(fa.unasked ?? {}),
  ];
  return [...new Set(names)].sort();
}

/**
 * The four plants of a ranged read: from the larger text's start, or to its end, of each host
 * type.
 */
const RANGE_PLANTS = [
  ['start', 'string'],
  ['end', 'string'],
  ['start', 'object'],
  ['end', 'object'],
] as const;

/**
 * The reader's own tests over a hub's suite, through `adapter`: the entries are each format's
 * public surface both ways, by reflection; each entry point answering wrongly alone fails a case;
 * each ranged read planted reading from the larger text's start, and to its end, fails a case, of
 * a string and of octets; and the format of the reader's caller refusals, made with the library's
 * refusals instead, fails a case.
 */
/**
 * What a proof by plants holds first: that with nothing planted no case of `format` it judges
 * fails, since a proof that a plant fails a case passes of itself where one fails already. The
 * ids of the cases failed, as one line, or none.
 */
export function baselineFaults(hub: Hub, adapter: Adapter, format: string): readonly string[] {
  const failing = failingCases(hub, adapter, format, Number.POSITIVE_INFINITY);
  if (failing.length === 0) return [];
  const ids = failing.map((f) => f.id);
  return [`with nothing planted, ${format} fails ${String(ids.length)} cases: ${ids.join(', ')}`];
}

/** The entry points of `format` whose wrong answer fails no case, after the baseline holds. */
export function entryPointProof(hub: Hub, adapter: Adapter, format: string): readonly string[] {
  const baseline = baselineFaults(hub, adapter, format);
  if (baseline.length > 0) return baseline;
  const fa = adapter.formats[format];
  if (fa === undefined) return [`${format} is of no format of the adapter`];
  const unseen: string[] = [];
  for (const member of entryNames(fa).filter((m) => fa.unasked?.[m] === undefined)) {
    // An answer that is a boolean is planted negated, since the one before it may be the same;
    // any other answer is planted stale, and one the same of every call is named as such.
    const answers = new Set<string>();
    const stale = staleMember();
    const plant =
      (original: (...args: unknown[]) => unknown) =>
      (...args: unknown[]): unknown => {
        const now = outcomeOf(() => original(...args));
        if ('value' in now) {
          answers.add(describeAnswer(now.value));
          if (typeof now.value === 'boolean') return !now.value;
        }
        return stale(original)(...args);
      };
    const planted = plantedAdapter(adapter, format, (made) => withMember(made, member, plant));
    if (failingCases(hub, planted, format).length > 0) continue;
    unseen.push(
      answers.size === 1
        ? `${member}, which answers ${[...answers][0] ?? ''} of every case it is asked, so no ` +
            'stale answer of it differs'
        : member,
    );
  }
  return unseen;
}

/** An answer as the proofs name it: its JSON, or its kind where it has none. */
function describeAnswer(answer: unknown): string {
  const text = outcomeOf(() =>
    JSON.stringify(answer, (_k, v: unknown) => (typeof v === 'bigint' ? `${String(v)}n` : v)),
  );
  return 'value' in text && typeof text.value === 'string' ? text.value : typeof answer;
}

/**
 * The ranged reads of `format` that fail no case where they read from the text's start or to its
 * end, after the baseline holds.
 */
export function rangedReadProof(hub: Hub, adapter: Adapter, format: string): readonly string[] {
  const baseline = baselineFaults(hub, adapter, format);
  if (baseline.length > 0) return baseline;
  const fa = adapter.formats[format];
  if (fa === undefined) return [`${format} is of no format of the adapter`];
  const unseen: string[] = [];
  for (const entry of fa.reads.filter((e) => e.ranged !== false)) {
    const at = 1 + (entry.extra?.length ?? 0);
    for (const [side, host] of RANGE_PLANTS) {
      if (host === 'object' && fa.readsOctets === false) continue;
      if (host === 'string' && fa.readsStrings === false) continue;
      const planted = plantedAdapter(adapter, format, (made) =>
        withMember(made, entry.name, (original) => (...args) => {
          const text = args[0];
          if (args[at] === undefined || typeof text !== host) return original(...args);
          const moved = [...args];
          if (side === 'start') moved[at] = 0;
          else moved[at + 1] = (text as Text).length;
          return original(...moved);
        }),
      );
      if (failingCases(hub, planted, format).length === 0) {
        unseen.push(
          `${entry.name} to its ${side}, of ${host === 'string' ? 'a string' : 'octets'}`,
        );
      }
    }
  }
  return unseen;
}

/**
 * The case the proof of the reader's caller refusal plants under: the first of `format` refused
 * for a reason of a text, of those the run judges and that are listed as no difference.
 */
export function callerProofCase(hub: Hub, adapter: Adapter, format: string): HubCase | undefined {
  return hub.suite.files
    .flatMap((file) => file.cases)
    .find(
      (o) =>
        o.format === format &&
        o.refused?.reason !== undefined &&
        o.input !== undefined &&
        marksOf(hub, adapter, o).skipping.length === 0 &&
        adapter.differences?.[o.id] === undefined,
    );
}

/**
 * The plants of a refusal's fields the library may hold that a case states none of: a count on a
 * syntax refusal, and an index on a constraint refusal, each set on the error every raising read
 * of `format` throws. An adapter that passes on neither field from the error lets the plant pass,
 * and is found. The plants unseen, after the baseline of each case holds, or none.
 */
export function refusalFieldsProof(hub: Hub, adapter: Adapter, format: string): readonly string[] {
  const fa = adapter.formats[format];
  if (fa === undefined) return [`${format} is of no format of the adapter`];
  const limits = limitNames(hub, format);
  const judged = (o: HubCase): boolean =>
    o.format === format &&
    o.input !== undefined &&
    marksOf(hub, adapter, o).skipping.length === 0 &&
    adapter.differences?.[o.id] === undefined;
  const all = hub.suite.files.flatMap((file) => file.cases);
  const plants: readonly (readonly [string, HubCase | undefined, string, number])[] = [
    [
      'a count on a syntax refusal',
      all.find(
        (o) => judged(o) && o.refused?.reason !== undefined && !limits.includes(o.refused.reason),
      ),
      'count',
      7,
    ],
    [
      'an index on a constraint refusal',
      all.find(
        (o) =>
          judged(o) &&
          o.refused?.constraint !== undefined &&
          !limits.includes(o.refused.constraint),
      ),
      'index',
      0,
    ],
  ];
  const unseen: string[] = [];
  const planted = { ...hub, adapter };
  for (const [what, c, field, figure] of plants) {
    if (c === undefined) continue;
    const baseline = judgeCase(planted, c);
    if (baseline.length > 0) {
      unseen.push(`with nothing planted, ${c.id} fails: ${baseline.join('; ')}`);
      continue;
    }
    const raising = fa.reads.filter((entry) => entry.kind === 'raising').map((e) => e.name);
    const withField = plantedAdapter(adapter, format, (made) =>
      raising.reduce(
        (held, name) =>
          withMember(held, name, (original) => (...args) => {
            const outcome = outcomeOf(() => original(...args));
            if ('value' in outcome) return outcome.value;
            const thrown = outcome.thrown;
            throw typeof thrown === 'object' && thrown !== null
              ? Object.create(thrown, { [field]: { value: figure, enumerable: true } })
              : thrown;
          }),
        made,
      ),
    );
    if (judgeCase({ ...hub, adapter: withField }, c).length === 0)
      unseen.push(`${what}, of ${c.id}`);
  }
  return unseen;
}

/**
 * The proofs of the reader over the hub's suite, by plants in the library's answers, and the
 * capabilities the adapter declares held whole to `declared`, the list the port's test states.
 */
export function describeReaderProofs(adapter: Adapter, declared: readonly string[]): void {
  describe(`the capabilities ${adapter.hub}'s adapter declares`, () => {
    it('are exactly those the port states', () => {
      expect(Object.keys(adapter.declared ?? {}).sort()).toEqual([...declared].sort());
    });
  });
  const where = hubCases(adapter.hub);
  if ('missing' in where) return;
  const opened = openHub(adapter, where.directory);
  if ('faults' in opened) return;
  describe(`the reader of ${adapter.hub}, given a wrong answer of the library`, () => {
    for (const [format, main] of Object.entries(adapter.formats)) {
      // Each object of the format is proved alone, as an adapter of its own.
      for (const [at, fa] of [main, ...(main.also ?? [])].entries()) {
        const name = at === 0 ? format : `${format} (${fa.factory})`;
        const { also: _also, ...one } = fa;
        const hub = byFormat(opened, format, one);
        const adapter = hub.adapter;
        it(`asks each member of ${name}'s formats, and no member they lack`, () => {
          expect(memberFaults(fa)).toEqual([]);
        });

        it(`fails a case of ${name} where any one entry point answers wrongly`, () => {
          expect(entryPointProof(hub, adapter, format)).toEqual([]);
        });

        it(`fails a case of ${name} where a ranged read reads from its text's start or to its end`, () => {
          expect(rangedReadProof(hub, adapter, format)).toEqual([]);
        });

        it(`fails a case of ${name} whose refusal holds a field the case states none of`, () => {
          expect(refusalFieldsProof(hub, adapter, format)).toEqual([]);
        });

        // A format whose cases refuse no text takes no caller refusal the suite can prove.
        const refused = callerProofCase(hub, adapter, format);
        if (fa.callerRefusals === false) {
          it.skip(`fails a case of ${name} where the reader's caller refusal is not the one that refuses: ${name} takes no caller's refusal`, () =>
            undefined);
        } else if (refused !== undefined) {
          it(`fails a case of ${name} where the reader's caller refusal is not the one that refuses`, () => {
            const planted: Hub = { ...hub, plant: { callerAsLibrary: true } };
            expect(judgeCase(hub, refused)).toEqual([]);
            expect(judgeCase(planted, refused)).not.toEqual([]);
          });
        } else {
          it.skip(`fails a case of ${name} where the reader's caller refusal is not the one that refuses: no case of ${name} refuses a text`, () =>
            undefined);
        }
      }
    }
  });
}
