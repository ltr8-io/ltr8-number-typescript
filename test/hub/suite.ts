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
 *
 * How an adapter meets the round of 2026-12-28, two lines an item:
 *
 * 1. The listing states `writesValue`, and `readsText` where the format reads none. A value no
 *    write is asked of fails, unless `unwritten(c)` names the host's limit; it is then counted.
 * 2. A write's text is read back and compared with the value. Nothing in the adapter: a plant
 *    of a write whose text reads back to another value fails a case.
 * 3. What `more` returns is a case's difference. A check an adapter asks there, as datetime's
 *    count to a date-time, is proved by a plant in the port's own test.
 * 4. A library refusal holds no `cause`, and no own field but those `refusalFields` lists, each
 *    `figure` (a number, a bigint, a boolean), `name` (one of the README's names), `bound` or
 *    `words`. Its message, and each `words` field, holds no character of the text beyond
 *    printable ASCII and not the whole text of three code points or more, the latter not for a
 *    constraint, whose bound the library may write; and the message is the same when the text
 *    is changed past the index where the refusal does not look (the last ASCII letter or digit
 *    after it moved by one). The adapter gives `refusalFields`; the rest is the engine's.
 * 5. A difference is `{why, gives}`: `gives` is the case's lines as the reader finds them,
 *    sorted, or the port's answer (item 44), and any other answer fails. An abnormal end, or a
 *    throw that is no refusal of the library, is never a difference.
 * 6. Octets that are well-formed UTF-8 are a fault of the suite. Nothing in the adapter: such a
 *    case states its input.
 * 7. The README's tables of formats, reasons, options and constraints are held to the listing
 *    both ways; a name the README states in prose alone is placed by `untabled`.
 *    `optionsRefusal` is the class that refuses options, never `Error`; what is not asked is
 *    printed by the test "what the reader of X does not ask" ({@link adapterNotes}).
 * 8. `writeText.ranged` asks the write of a text of a range of a larger text, its index counted
 *    from that text's start; the ranged proof plants it reading from 0 and to the end.
 * 9. Each fault of a case, of a file, of a text and of the README has a test of its own in
 *    `suite.test.ts` and `engine.test.ts`. Nothing in the adapter.
 * 10. `recordedMember(object, name, ...args)` calls a member with its object as the receiver and
 *    notes `name` to the tally, for a member whose function bears another name; no export.
 * 11. An `also` object of no `writes` is asked no write and judges no value case, so no count is
 *    stated of it.
 * 12. `factoryExported: false` where the format objects are the adapter's own, made from the
 *    library's plain functions; the factory is then no export the reader asks.
 * 13. `rangedCase(c)` answers whether a range is asked of a case, as a README says; a range is
 *    asked of every case where it is unset.
 * 14. `takes: 'from'` or `'to'` on a ranged read of one end; the ranged proof plants that end
 *    alone, and the proofs' output names the end not planted.
 * 15. `aroundOctets` gives the octets about a range where they must be no UTF-8, so that a read
 *    that decodes all it is given fails; `around` is encoded where it is unset.
 * 16. `octetForms` lists the host's other forms of octets, each `{name, make}`, asked as UTF-8 is
 *    and tallied by its name: `read(a Buffer)`. The string forms are not asked again.
 * 17. Make each format, and judge options, through {@link recorded} with the package's own
 *    function; a format held by a name is held by identity to `exports.index` of that name.
 * 18. A caller refusal states `caller: 'read'` or `'write'`, as the reader's refusal it came
 *    through; a write refused through the read's, or the reverse, fails.
 * 19. The entry proof also plants a right verdict and a wrong value, per kind of read
 *    ({@link sameVerdictMember}). Nothing in the adapter.
 * 20. `heldLength(format)` reads the `max_length` a format holds, held to the README's default
 *    and ceiling; a data member of a format is read by it or is `unasked`.
 * 21. A caller refusal states `handed: {text, from, to, format}` where the library hands it them,
 *    and the engine compares each with what the read was given.
 * 22. A read or a write of a plain function names it in `exported`; it is counted as asked when a
 *    case asks the entry, and held to be `exports.index` of that name.
 * 23. The README's reasons, options and limits are read and are what a case is held to; the
 *    adapter's figures of a limit must be the README's bound, or none is accepted.
 * 24. A limit, and a length's constraint, fail a refusal of no bound. A value's constraint
 *    states no bound, and none is required of it.
 * 25. `pin` is the commit the counts are of; the fetch script writes `PIN` beside the checkout,
 *    and a checkout at another commit is a fault. The suite's line names the pin.
 * 26. `around.before` holds a character beyond U+FFFF, or the adapter is at fault; the ranged
 *    proof needs a difference from the read of a range of a string itself.
 * 27. `optionsRefusal` is the class; the proofs plant an `Error`, the other of `RangeError` and
 *    `TypeError`, and the library's own refusal, and each must fail.
 * 28. An `unasked` member may state `{why, format, entry}`, the entry that asks its question; that
 *    entry must be asked of every text case (a read) or value case (a write) of the format.
 *
 * How an adapter meets the round of 2026-12-29, item by item:
 *
 * 29. A refusal's prototypes short of the host's errors are read: each accessor, and each method
 *    of no argument, called with none, is held to `refusalFields` as an own field is. A method of
 *    arguments is not called, and is named in the notes. List each getter in `refusalFields`.
 * 30. A refusal's `stack` begins with its name and its message, and each line after it is a
 *    frame of the host's, which holds nothing of the text but in its place in the code. It is
 *    read for the first library refusal of each case alone, as writing it is dear.
 * 31. A throw that is no refusal of the library, by `refusal`, fails its case, listed or not. A
 *    difference states only refusals, values, writes and options refused.
 * 32. `refusalFields` takes `{record: {field: kind}}`, a frozen object of those fields alone, and
 *    `{names: [...]}`, one of the library's own fixed names the README does not list.
 * 33. `limitBounds` is given the case, fourth. Each figure it states of a bound of two ends must
 *    be one of the two, the adapter picking by the case.
 * 34. A `cause` that is a refusal of the library is held as the refusal is, in turn; any other
 *    fails.
 * 35. `readsText: false` admits a case of the empty text, which no read is asked: `more` judges
 *    it, and a format of no `more` is a fault. No refusal's field is planted in such a case.
 * 36. `optionsRefusal` may be unset where no format of the listing states an option.
 * 37. `optionsRefusedBy` names the export that refuses a case's options in place of the factory;
 *    the adapter's make calls it through {@link recorded}.
 * 38. `uncased: {format: {name: why}}` names a reason, constraint or limit the listing gives a
 *    format that no case of it states, which is otherwise a fault.
 * 39. A caller's refusal of a write of a text is handed the text and range the write was given,
 *    and of any write the format, each held as a read's is.
 * 40. A format made past the ceiling of `max_length` is refused as options.
 * 41. An `unasked` member's `{format}` is its own format; its `{entry}` may be a read, a write,
 *    either's check, or the write of a text.
 * 42. `standard.of` names the export a standard is made over, where the standard is the adapter's
 *    object and not that export; the export is held to be there, and the notes name it.
 * 43. `factoryExports` lists the exports a make calls in place of one factory, `factory` then a
 *    label; each is asked as a factory is, and a format made calling none of them fails.
 * 44. A difference's `gives` may be the port's answer, `{refused}`, `{accepted, written}` or a
 *    value's `{written}`: the case is judged again with it in its place, as a stated answer is.
 * 45. A spelling out of bounds is written by the format with each bound `written` breaks lifted:
 *    a `max_length` on the text, set or by its default, to the ceiling; any other the case sets
 *    left out. The write and its read back are asked; past the ceiling, where the README states
 *    no ceiling for the case's options, or where a bound of its default is no `max_length`, the
 *    refused write alone.
 * 46. A factory, or an export `factoryExports` lists, called through {@link recorded} outside the
 *    reader's own making of a format, as by `more`, is noted as any export is.
 * 47. A cause's `name` fields are held to the names of every format of the hub, as a cause may be
 *    another format's refusal; the refusal itself is held to its own format's.
 * 48. A write's refusal of a value is held as a read's is: its cause, its fields, its prototypes
 *    and its stack, and its message and each `words` field hold no string of the value of three
 *    code points or more, nor the text written where the case states it, whatever its kind, a
 *    constraint's included. No altered text is asked.
 * 49. A writer's reason whose README row begins `no case:` needs no `uncased` entry; the notes
 *    name it.
 * 50. `valueTexts` names the strings of a case's value that are text a caller gave, a key of it
 *    among them, which alone a write's refusal is held not to hold; each it names must be a
 *    string or a key of the value. The notes name each string it sets aside, sorted, with the
 *    cases that hold it: the first 40, and how many more.
 *
 * The README's tables of reasons are held per format only where each names its formats in an Of
 * column; the reasons tables of ltr8-datetime, ltr8-http, ltr8-internet, ltr8-bytes, ltr8-number
 * and ltr8-unicode-units have none today, and their reasons are held by name alone. Options are
 * held per format only where the table has an Of or a Formats column, which those of ltr8-http,
 * ltr8-number and ltr8-jsonpointer have not.
 *
 * What the reader does not hold of a refusal: the text in a stack's line that has the form of a
 * frame, `at read (/x/<text>.js:1:1)`, as a frame's place is no words of the library's; a method
 * of a refusal that takes arguments, which is not called and is named in the notes; and the stack
 * of any refusal but the first of each case, as writing a stack is dear. Nor does it hold a
 * message that writes a string of the value, or the text, where that string is the decimal text
 * of a figure the refusal carries as data, its `bound` or its `count`, or of the bound the
 * README's row states for its limit or its length: the message may write its bound. The string
 * must equal that text whole: `12` does not set aside `120345`. Nor does it hold a write's
 * refusal not to hold a key of the value, where the adapter states no `valueTexts` naming it.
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
  /** Whether a case may hold a `value` of the format, for its writes to write. */
  readonly writesValue: boolean;
  /** Whether a case may hold an `input` or `octets` of the format; `true` where unset. */
  readonly readsText?: boolean;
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
  /**
   * Which of the reader's own caller refusals made it, the read's or the write's; absent where the
   * library's made it.
   */
  readonly caller?: 'read' | 'write';
  /**
   * What the library handed the reader's caller refusal, where the adapter's refusal keeps it: the
   * text, the range and the format. The reader holds each one kept to the read that refused.
   */
  readonly handed?: {
    readonly text?: unknown;
    readonly from?: number;
    readonly to?: number;
    readonly format?: unknown;
  };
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
  /** Of a ranged read, the one end it takes, `from` or `to`; both where unset. */
  readonly takes?: 'from' | 'to';
  /**
   * Of a format the adapter makes of the package's plain functions, the export the read calls,
   * which is held to be the function called and counted as asked where a case asks the read.
   */
  readonly exported?: string;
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
  /** As {@link ReadEntry.exported}: the export the write calls, of a format of plain functions. */
  readonly exported?: string;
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
  /**
   * The name a difference states the format made of a case's options under: the package's export
   * that {@link make} calls through {@link recorded}, which the reader holds it to.
   */
  readonly factory: string;
  /**
   * Whether {@link factory} is an export of the package; `true` where unset. Where `false`, the
   * format is the adapter's own object of the package's plain functions, each entry naming the
   * export it calls (`exported`).
   */
  readonly factoryExported?: boolean;
  /**
   * The exports {@link make} calls through {@link recorded} in place of one factory, where
   * {@link factory} is a label of no export: each is asked as a factory is, and a format made with
   * none of them called is a fault.
   */
  readonly factoryExports?: readonly string[];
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
  readonly standard?: {
    readonly name: string;
    readonly format: object;
    /**
     * The export the format is made over, where it is the adapter's object and not the export
     * `name`: an `also` object over the package's standard format. `name` is then the name it is
     * asked under, and the export `of` is held to be there.
     */
    readonly of?: string;
  };
  /**
   * The class of the port's refusal of options, `RangeError` or `TypeError` or one of its own:
   * what making threw refuses the options where its prototype is this class's, so that a
   * subclass, such as a refusal of a text, does not.
   */
  readonly optionsRefusal?: abstract new (...args: never[]) => Error;
  /**
   * The export of the package, called through {@link recorded}, that refuses a case's options in
   * place of the factory, where it refuses them before the factory runs; the factory where unset.
   */
  readonly optionsRefusedBy?: string;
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
  /**
   * The write of a text, and its check; `ranged` where it takes a range `from`, `to` after the
   * text, which is then asked of a text among {@link around} as a read of a range is.
   */
  readonly writeText?: {
    readonly name: string;
    readonly check?: string;
    readonly ranged?: boolean;
    readonly exported?: string;
  };
  readonly judgement?: JudgementEntry;
  /**
   * The members of the format no question asks, each with why: words alone, or the entry of a
   * format that asks the same question instead, which the reader holds to be asked of every case
   * of that format it could be asked of, a read of each case of a text and a write of each value.
   */
  readonly unasked?: Readonly<
    Record<
      string,
      string | { readonly why: string; readonly format: string; readonly entry: string }
    >
  >;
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
   * Octets about a range of octets, in the place of {@link around}'s UTF-8, that are no
   * well-formed UTF-8, so that a check of UTF-8 planted to read from the start or to the end fails.
   */
  readonly aroundOctets?: { readonly before: Uint8Array; readonly after: Uint8Array };
  /** Of the cases, those a ranged read is asked of; every case where unset. */
  readonly rangedCase?: (c: HubCase) => boolean;
  /**
   * The host's other forms of octets, each made of a `Uint8Array` and asked of every read of
   * octets as `UTF-8` is, tallied by its name: `read(a Buffer)`.
   */
  readonly octetForms?: readonly {
    readonly name: string;
    readonly make: (octets: Uint8Array) => unknown;
  }[];
  /**
   * The `max_length` a format holds, read from it as the port states it, where the README gives
   * the format a default and a ceiling: the reader holds the standard format to the default and a
   * format made at the ceiling to the ceiling.
   */
  readonly heldLength?: (format: object) => number | bigint | undefined;
  /**
   * Why no write of the port is asked of a case's value, where none is: a host's type that holds
   * less than the value, named. A value no write is asked of fails its case where this gives none.
   */
  readonly unwritten?: (c: HubCase) => string | undefined;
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
   * The strings of the case's value that are text a caller gave, which a write's refusal must not
   * hold, a key of the value among them; unset, every string of the value and none of its keys.
   * A value holds fixed names beside them, such as a `kind`, which a refusal's own words may
   * hold. It can only narrow: a string it states that is no string or key of the value is a fault.
   */
  readonly valueTexts?: (c: HubCase) => readonly string[];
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
  /**
   * The figures a limit refusal of the port carries, by the format, the limit, whether the case's
   * text is negative, and the case, where the end of a bound of two is set by more than the sign,
   * as a decimal's exponent is.
   */
  readonly limitBounds?: (
    format: string,
    limit: string,
    negative: boolean,
    c: HubCase,
  ) => readonly (number | bigint)[];
  readonly exports: PackageExports;
  /** The names of the listing no table of the README states, and where it names them. */
  readonly untabled?: Untabled;
  /**
   * Of each format, by its name, the reasons, constraints and limits the listing gives it that no
   * case of the format states, each with why: a name no case states is otherwise a fault.
   */
  readonly uncased?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /**
   * The commit of the hub the adapter's figures are of, in full: the reader holds the checkout to
   * it, where the checkout states its commit in a file `PIN` at its root, as the fetch script
   * writes it.
   */
  readonly pin: string;
  /**
   * The properties a refusal of the library holds beside `message` and `stack`, each with what
   * it may hold (A refusal holds nothing of the input): its own, and each of its prototypes'
   * short of the host's errors, an accessor read and a method of no argument called with none
   * ({@link RefusalField}).
   */
  readonly refusalFields: Readonly<Record<string, RefusalField>>;
}

/**
 * What a field of a refusal may hold: `figure` a number, a bigint, a boolean or nothing; `name` a
 * name the README lists, a reason, a constraint, an option or a limit, or the error's class name;
 * `words` fixed words and figures, held as a message is; `bound` a value of the options, which
 * holds no string; `{names}` one of the fixed names of the library's own stated, which the README
 * does not list; or `{record}` a frozen object of no field but those stated, each held by its own
 * kind. A field may also hold nothing.
 */
export type RefusalField =
  | 'figure'
  | 'name'
  | 'words'
  | 'bound'
  | { readonly names: readonly string[] }
  | { readonly record: Readonly<Record<string, RefusalField>> };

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
 * The cases on which this library answers otherwise than the suite, by id, each with why, the
 * hub's issue that states the difference, and what the port answers: the differences the reader
 * finds, each line as it states it, and no other. Such a case must differ, and differ so. One
 * that comes to hold, or to differ otherwise, fails, so that the list never outlives its reason;
 * an end that is no refusal (a throw of another error, or the judge's) is never a difference.
 */
export type Differences = Readonly<Record<string, DifferenceFound>>;

/**
 * The port's answer of a case listed as a difference, in the case's own terms: `refused` alone, or
 * `accepted` with the `written` of it where the case states one, or `written` alone of a value.
 * The case is judged again with it in place of what the case states, as a stated answer is.
 */
export interface StatedAnswer {
  readonly accepted?: Json;
  readonly written?: string;
  readonly refused?: Refusal;
}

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
  /**
   * The row's `Bound` as figures, {@link boundOf}: its two ends, the same where it states one;
   * `undefined` where the cell is no figure this reader reads, which the line names.
   */
  readonly bound?: { readonly low: bigint; readonly high: bigint };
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
  /** The writer's reasons whose row begins `no case:`, each with why: no file can hold one. */
  readonly noCase?: ReadonlyMap<string, string>;
  readonly writerOptions: readonly OfRow[];
  readonly digitBounds: readonly DigitBound[];
  readonly exactBounds: readonly OfRow[];
  readonly unbroken: readonly OfRow[];
  readonly capabilities: ReadonlyMap<string, number>;
  /**
   * The names of each kind the README's tables state, outside the contract: of a column headed
   * `Format`, first in its table, `Reason` (but the writer's), `Option` or `Constraint`, each the
   * name leading an item of its cell. A kind is absent where no table states it.
   */
  readonly tabled: Readonly<Partial<Record<TabledKind, ReadonlySet<string>>>>;
  /**
   * Of each kind but the format, the rows that name their formats, in a column headed `Of`,
   * `Format`, `Formats` or `Reads`: each name with its formats, or `all` of `every format`; and
   * the names some table states with no column of formats, which no format's rows read whole.
   */
  readonly ofFormats: Readonly<
    Partial<
      Record<
        TabledKind,
        {
          readonly rows: readonly {
            readonly name: string;
            readonly formats: readonly string[] | 'all';
            /** Of a cell `all six`, the figure the cell states. */
            readonly all?: number;
          }[];
          readonly loose: ReadonlySet<string>;
        }
      >
    >
  >;
  /** Of each section outside the contract, by its heading, every name it gives in backquotes. */
  readonly named: ReadonlyMap<string, ReadonlySet<string>>;
  /**
   * The options a table states as of the text: each of a table under a heading of `a text` or
   * `the text`, as `The length of a text`, or whose `Admits` cell begins `a text of`; and those it
   * states as of the value, whose `Admits` cell begins `a value of`. An option stated both ways is
   * in neither.
   */
  readonly statedOn?: ReadonlyMap<string, 'text' | 'value'>;
}

/** A kind of name the README's tables state, which an adapter's listing is held to. */
export type TabledKind = 'format' | 'reason' | 'option' | 'constraint';

/** The header of a column of each kind of {@link Readme.tabled}. */
const TABLED_HEADERS: Readonly<Record<string, TabledKind>> = {
  Format: 'format',
  Reason: 'reason',
  Option: 'option',
  Constraint: 'constraint',
};

/** The line after the contract, which ends it. */
const COMMON_END = '<!-- common: end -->';

/** Number words a bound may be written in, as `nine digits`. */
const NUMBER_WORDS: readonly string[] = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
];

/**
 * One end of a bound as the README writes it: a figure, `2^N`, `2^N` less or more a figure, any
 * of them negative, or a number word; a word of its unit may follow, as `256 code points`.
 */
function boundEnd(text: string): bigint | undefined {
  const digits = '[0-9]+(?:,[0-9]{3})*';
  const m = new RegExp(
    `^(-?)(?:(${digits})|2\\^([0-9]+)(?: ([-+]) (${digits}))?|([a-z]+))(?: [a-z][a-z ]*)?$`,
    'u',
  ).exec(text.trim());
  if (m === null) return undefined;
  let n: bigint;
  if (m[2] !== undefined) n = BigInt(m[2].replace(/,/gu, ''));
  else if (m[3] !== undefined) {
    const by = BigInt((m[5] ?? '0').replace(/,/gu, ''));
    n = 2n ** BigInt(m[3]) + (m[4] === '-' ? -by : by);
  } else {
    const at = NUMBER_WORDS.indexOf(m[6] ?? '');
    if (at < 0) return undefined;
    n = BigInt(at);
  }
  return m[1] === '-' ? -n : n;
}

/** A limit's `Bound` cell read: one end, or `low to high`; `undefined` where it is neither. */
export function boundOf(cell: string): { readonly low: bigint; readonly high: bigint } | undefined {
  const parts = cell.split(' to ');
  if (parts.length > 2) return undefined;
  const ends = parts.map(boundEnd);
  const low = ends[0];
  const high = parts.length === 2 ? ends[1] : low;
  if (low === undefined || high === undefined) return undefined;
  return low <= high ? { low, high } : undefined;
}

/**
 * The README's lines outside the contract, by section: each heading with its lines, the lines
 * before the first heading under the heading ''.
 */
function sectionsOutside(lines: readonly string[]): readonly (readonly [string, string[]])[] {
  const out: [string, string[]][] = [['', []]];
  let within = false;
  for (const line of lines) {
    if (line === COMMON_BEGIN) within = true;
    if (within) {
      if (line === COMMON_END) within = false;
      continue;
    }
    if (line.startsWith('## ')) out.push([line.slice(3), []]);
    else out[out.length - 1]?.[1].push(line);
  }
  return out;
}

/** The tables of a section: each its header's cells and its rows' cells, but its rules. */
function tablesOf(section: readonly string[]): readonly { head: Cells; rows: Cells[] }[] {
  const out: { head: Cells; rows: Cells[] }[] = [];
  let at: { head: Cells; rows: Cells[] } | undefined;
  for (const line of section) {
    if (!line.startsWith('|')) {
      at = undefined;
      continue;
    }
    if (at === undefined) {
      at = { head: cellsOf(line), rows: [] };
      out.push(at);
    } else if (!/^[|: -]*$/u.test(line)) {
      at.rows.push(cellsOf(line));
    }
  }
  return out;
}

/** The headers of a column that names the formats of a row. */
const FORMAT_COLUMNS: readonly string[] = ['Of', 'Format', 'Formats', 'Reads'];

/** {@link Readme.tabled}, {@link Readme.ofFormats} and {@link Readme.named} of the README. */
function tabledOf(
  lines: readonly string[],
): Pick<Readme, 'tabled' | 'named' | 'ofFormats' | 'statedOn'> {
  const tabled: Partial<Record<TabledKind, Set<string>>> = {};
  const ofFormats: Partial<
    Record<
      TabledKind,
      {
        rows: { name: string; formats: readonly string[] | 'all'; all?: number }[];
        loose: Set<string>;
      }
    >
  > = {};
  const named = new Map<string, Set<string>>();
  const statedOn = new Map<string, 'text' | 'value' | 'both'>();
  const stateOn = (name: string, on: 'text' | 'value') => {
    const before = statedOn.get(name);
    statedOn.set(name, before === undefined || before === on ? on : 'both');
  };
  for (const [heading, section] of sectionsOutside(lines)) {
    // Names are read a line at a time, as a fence of code would pair its quotes wrongly.
    const names = section
      .filter((line) => !line.startsWith('```'))
      .flatMap((line) => namesIn(line));
    named.set(heading, new Set([...(named.get(heading) ?? []), ...names]));
    for (const table of tablesOf(section)) {
      const option = table.head.indexOf('Option');
      const admits = table.head.indexOf('Admits');
      if (option >= 0) {
        const ofText = /\bof (?:a|the) text$/u.test(heading);
        for (const row of table.rows) {
          const cell = admits < 0 ? '' : (row[admits] ?? '');
          const on =
            ofText || cell.startsWith('a text of')
              ? 'text'
              : cell.startsWith('a value of')
                ? 'value'
                : undefined;
          if (on !== undefined) for (const name of leadingNames(row[option])) stateOn(name, on);
        }
      }
      table.head.forEach((header, column) => {
        const kind = TABLED_HEADERS[header];
        if (kind === undefined) return;
        if (kind === 'format' && column !== 0) return;
        if (kind === 'reason' && heading === WRITER_REASONS_HEADING) return;
        const into = (tabled[kind] ??= new Set());
        for (const row of table.rows) for (const name of leadingNames(row[column])) into.add(name);
        if (kind === 'format') return;
        const of = table.head.findIndex((h, at) => at !== column && FORMAT_COLUMNS.includes(h));
        const held = (ofFormats[kind] ??= { rows: [], loose: new Set() });
        if (of < 0) {
          for (const row of table.rows)
            for (const name of leadingNames(row[column])) held.loose.add(name);
          return;
        }
        // A row whose cell of formats is empty goes on with the row before it.
        let last: { formats: readonly string[] | 'all'; all?: number } = { formats: [] };
        for (const row of table.rows) {
          const cell = row[of] ?? '';
          // `all six` states its figure, which is held to the formats the README tables.
          const all = /^all ([a-z]+)$/u.exec(cell);
          const figure = all === null ? -1 : NUMBER_WORDS.indexOf(all[1] ?? '');
          const read =
            cell === ''
              ? last
              : cell.startsWith('every format')
                ? { formats: 'all' as const }
                : figure >= 0
                  ? { formats: 'all' as const, all: figure }
                  : { formats: leadingNames(cell) };
          last = read;
          for (const name of leadingNames(row[column])) held.rows.push({ name, ...read });
        }
      });
    }
  }
  const stated = new Map<string, 'text' | 'value'>();
  for (const [name, on] of statedOn) if (on !== 'both') stated.set(name, on);
  return { tabled, named, ofFormats, statedOn: stated };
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
  const bounds = new Map<string, string>();
  const limits = ofTable(lines, LIMITS_HEADING, 'Refusal', faults, {
    none: NO_LIMIT,
    row: (cells, name, formats) => {
      const head = tablesOf(section).find((t) => t.head[0] === 'Refusal')?.head ?? [];
      const at = head.indexOf('Bound');
      if (at >= 0) bounds.set(`${name}\u0000${formats.join(',')}`, cells[at] ?? '');
    },
  }).map((row) => {
    const cell = bounds.get(`${row.name}\u0000${row.formats.join(',')}`);
    const bound = cell === undefined ? undefined : boundOf(cell);
    if (cell !== undefined && bound === undefined) {
      faults.push(
        `its limit ${row.name} has the bound ${cell}, which is no figure this reader reads`,
      );
    }
    return { refusal: row.name, reads: row.formats, ...(bound === undefined ? {} : { bound }) };
  });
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
  // A version read is of a text read, so this holds; it narrows the text's type.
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
  const noCase = new Map<string, string>();
  const writerReasons = ofTable(lines, WRITER_REASONS_HEADING, 'Reason', faults, {
    none: NO_WRITER_REASON,
    row: (cells, reason) => {
      const last = cells.length > 2 ? (cells[cells.length - 1] ?? '') : '';
      const why = last.startsWith(NO_CASE) && last.slice(NO_CASE.length).trim() !== '';
      if (why) noCase.set(reason, last.slice(NO_CASE.length).trim());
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
    ...tabledOf(lines),
    version,
    limits,
    lengthDefaults,
    writerReasons,
    noCase,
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
  untabled: Untabled = {},
): readonly Fault[] {
  const faults: string[] = [...tabledFaults(readme, formats, untabled)];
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
 * The names of each kind an adapter's listing gives that no table of the README states, each with
 * the heading of the section whose prose names it, keyed `kind name`: `option size`. The reader
 * holds each to be named in that section, and in no table of its kind.
 */
export type Untabled = Readonly<Record<string, string>>;

/**
 * The adapter's listing against the README's tables, both ways, of each kind a table states
 * ({@link Readme.tabled}): a name a table states that no format lists, and a name a format lists
 * that no table states and {@link Untabled} does not place. A constraint is stated where a table
 * states it as a constraint, an option or a limit.
 */
function tabledFaults(
  readme: Readme,
  formats: Readonly<Record<string, Format>>,
  untabled: Untabled,
): readonly string[] {
  const all = Object.values(formats);
  const listed: Record<TabledKind, ReadonlySet<string>> = {
    format: new Set(Object.keys(formats)),
    reason: new Set(all.flatMap((f) => Object.keys(f.reasons))),
    option: new Set(all.flatMap((f) => f.options)),
    constraint: new Set(all.flatMap((f) => f.constraints)),
  };
  const limits = new Set(readme.limits.map((limit) => limit.refusal));
  const faults: string[] = [];
  for (const kind of ['format', 'reason', 'option', 'constraint'] as const) {
    const tabled = readme.tabled[kind];
    if (tabled === undefined) continue;
    for (const name of [...tabled].sort()) {
      if (!listed[kind].has(name)) {
        faults.push(`its tables state the ${kind} ${name}, which the adapter's listing lacks`);
      }
    }
  }
  for (const kind of ['format', 'reason', 'option', 'constraint'] as const) {
    const tabled =
      kind === 'constraint'
        ? readme.tabled.constraint === undefined && readme.tabled.option === undefined
          ? undefined
          : new Set([
              ...(readme.tabled.constraint ?? []),
              ...(readme.tabled.option ?? []),
              ...limits,
            ])
        : readme.tabled[kind];
    if (tabled === undefined) continue;
    for (const name of [...listed[kind]].sort()) {
      if (tabled.has(name)) continue;
      const heading = untabled[`${kind} ${name}`];
      if (heading === undefined) {
        faults.push(`the adapter lists the ${kind} ${name}, which no table of the README states`);
      } else if (readme.named.get(heading)?.has(name) !== true) {
        faults.push(`the adapter places the ${kind} ${name} under ${heading}, which names it not`);
      }
    }
  }
  // Of each kind whose rows name their formats: each name a row gives a format is the format's,
  // and where every row of the kind names them, each name a format lists is given it by a row.
  for (const kind of ['reason', 'option', 'constraint'] as const) {
    const held = readme.ofFormats[kind];
    if (held === undefined) continue;
    const ofFormat = (f: Format): readonly string[] =>
      kind === 'reason' ? Object.keys(f.reasons) : kind === 'option' ? f.options : f.constraints;
    const given = new Map<string, Set<string>>();
    for (const row of held.rows) {
      const count = readme.tabled.format?.size ?? 0;
      if (row.all !== undefined && row.all !== count) {
        faults.push(
          `its row of ${row.name} gives it to all ${String(row.all)}, and it tables ${String(count)} formats`,
        );
      }
      for (const f of row.formats === 'all' ? Object.keys(formats) : row.formats) {
        const format = formats[f];
        if (format === undefined) continue;
        given.set(f, new Set([...(given.get(f) ?? []), row.name]));
        if (!ofFormat(format).includes(row.name)) {
          faults.push(`its tables give ${f} the ${kind} ${row.name}, which its listing lacks`);
        }
      }
    }
    // A constraint is named by its option, so its own column is held one way alone; and a name a
    // table states with no column of formats is of no format's rows alone.
    if (kind === 'constraint') continue;
    for (const [f, format] of Object.entries(formats).sort()) {
      for (const name of ofFormat(format)) {
        if (held.loose.has(name) || untabled[`${kind} ${name}`] !== undefined) continue;
        if (given.get(f)?.has(name) !== true) {
          faults.push(`the adapter lists the ${kind} ${name} of ${f}, which no row gives it`);
        }
      }
    }
  }
  for (const [key, heading] of Object.entries(untabled).sort()) {
    const [kind = '', name = ''] = key.split(' ');
    const ofKind = (listed as Record<string, ReadonlySet<string>>)[kind];
    if (ofKind?.has(name) !== true) {
      faults.push(`the adapter places ${key} under ${heading}, and its listing has no such name`);
    } else if ((readme.tabled as Record<string, ReadonlySet<string>>)[kind]?.has(name) === true) {
      faults.push(
        `the adapter places ${key} under ${heading}, and a table of the README states it`,
      );
    }
  }
  return faults;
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
    // Octets that are UTF-8 are a text, which the case states as its input.
    const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
    if ('value' in outcomeOf(() => decoder.decode(octets))) {
      return 'its octets are well-formed UTF-8, which a case states as its input';
    }
  }
  if (given[0] === 'value' && !format.writesValue) {
    return `holds a value, and ${formatName} writes no value`;
  }
  // A format that reads no text may state the empty text as a case's subject, read by nothing.
  if (
    (given[0] === 'input' || given[0] === 'octets') &&
    format.readsText === false &&
    !(given[0] === 'input' && input === '')
  ) {
    return `holds ${given[0]}, and ${formatName} reads no text`;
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
  /** A comparison the reader skips, so that the self-check it feeds is shown to fire. */
  readonly skip?: 'count' | 'write again';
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
  /** Set where the format judged is a further object of no writes, which asks no write. */
  readonly writeless?: boolean;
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
  const faults = readmeFaults(readme, formats, adapter.untabled);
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
  for (const _ of new TextDecoder('utf-8', { ignoreBOM: true }).decode(octets)) count++;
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

/**
 * What a port threw, as a difference states it: a refusal of the library's, by the adapter's
 * `refusal`, as refused, and any other throw as threw, which is never a difference.
 */
function thrownText(fa: FormatAdapter, thrown: unknown): string {
  const port = fa.refusal(thrown);
  return port === undefined
    ? `threw ${describeThrown(thrown)}`
    : `refused with ${portRefusalText(port)}`;
}

/**
 * What a factory threw: a refusal of the options, by the adapter's `optionsRefusal`, as refused,
 * and any other throw as threw, which is never a difference.
 */
function madeText(fa: FormatAdapter, thrown: unknown): string {
  return refusesOptions(fa, thrown)
    ? `refused the options: ${describeThrown(thrown)}`
    : `threw ${describeThrown(thrown)}`;
}

function outcomeText(outcome: Outcome<unknown>, fa?: FormatAdapter): string {
  if ('value' in outcome) return `answered ${answerText(outcome.value)}`;
  return fa === undefined
    ? `threw ${describeThrown(outcome.thrown)}`
    : thrownText(fa, outcome.thrown);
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
  const by =
    refusal.caller === undefined ? '' : `, by the reader's caller refusal of a ${refusal.caller}`;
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
  CALLS.called?.push(fn);
  if (noted(fn.name)) {
    noteAsked(fn.name);
    TALLY.recorded.add(fn.name);
  }
  return fn(...args);
}

/**
 * Calls `object`'s member `name` with `object` as its `this`, through {@link recorded}'s note of
 * `name`: a member of the package's that carries another function's `name`, as a grammar's
 * members carry their builders' names, is noted by the name it is called by. The name is a
 * member's, so it is noted to the tally alone, and the exports' check does not hold it.
 */
export function recordedMember(object: object, name: string, ...args: readonly unknown[]): unknown {
  const member: unknown = Reflect.get(object, name);
  if (typeof member !== 'function') throw new TypeError(`the object has no member ${name}`);
  CALLS.called?.push(member);
  if (noted(name)) {
    noteAsked(name);
  }
  return Reflect.apply(member, object, args) as unknown;
}

/**
 * The functions called through {@link recorded} while the reader watches, and the names it does
 * not note while it does: a factory, a judge of options and an export an entry calls, which the
 * reader notes itself.
 */
const CALLS: {
  called: unknown[] | undefined;
  silent: ReadonlySet<string>;
  factories: ReadonlySet<string>;
  making: number;
} = {
  called: undefined,
  silent: new Set(),
  factories: new Set(),
  making: 0,
};

/**
 * Whether {@link recorded} notes a call of `name`: not of an entry's export, which the reader
 * notes itself, nor of a factory while the reader makes a format, which is the case's own making.
 * A factory called elsewhere, as by the adapter's `more`, is noted as any export is.
 */
function noted(name: string): boolean {
  return NOTING.on && !CALLS.silent.has(name) && !(CALLS.making > 0 && CALLS.factories.has(name));
}

/** What the adapter's make of `fa` answers, its factory's calls through recorded not noted. */
function makeOf(fa: FormatAdapter, options: Options | undefined, caller: boolean): object {
  CALLS.making++;
  try {
    return fa.make(options, caller);
  } finally {
    CALLS.making--;
  }
}

/** What `work` answers, and whether it called any of `fns` through {@link recorded}. */
function callingAny<T>(
  fns: readonly unknown[],
  work: () => T,
): { readonly outcome: Outcome<T>; readonly called: boolean } {
  const before = CALLS.called;
  const now: unknown[] = [];
  CALLS.called = now;
  try {
    const outcome = outcomeOf(work);
    return { outcome, called: fns.some((fn) => fn !== undefined && now.includes(fn)) };
  } finally {
    before?.push(...now);
    CALLS.called = before;
  }
}

/** What `work` answers, and whether it called `fn` through {@link recorded}. */
function calling<T>(
  fn: unknown,
  work: () => T,
): { readonly outcome: Outcome<T>; readonly called: boolean } {
  const before = CALLS.called;
  const now: unknown[] = [];
  CALLS.called = now;
  try {
    const outcome = outcomeOf(work);
    return { outcome, called: fn !== undefined && now.includes(fn) };
  } finally {
    before?.push(...now);
    CALLS.called = before;
  }
}

/**
 * The names {@link recorded} does not note, since the reader notes them itself where it asks
 * them: each format's factory, its judge of options and the exports its entries call.
 */
/** The factories of the adapter's formats, and the exports listed in place of one. */
function factoryNames(adapter: Adapter): ReadonlySet<string> {
  const out = new Set<string>();
  for (const fa of Object.values(adapter.formats).flatMap((one) => [one, ...(one.also ?? [])])) {
    out.add(fa.factory);
    for (const name of fa.factoryExports ?? []) out.add(name);
  }
  return out;
}

function silentNames(adapter: Adapter): ReadonlySet<string> {
  const out = new Set<string>();
  for (const fa of Object.values(adapter.formats).flatMap((one) => [one, ...(one.also ?? [])])) {
    if (fa.violations !== undefined) out.add(fa.violations.name);
    for (const entry of [
      ...fa.reads,
      ...(fa.writes ?? []),
      ...(fa.writeText ? [fa.writeText] : []),
    ]) {
      if (entry.exported !== undefined) out.add(entry.exported);
    }
  }
  return out;
}

/** The export of the package by `name`, or `undefined`. */
function exported(hub: Hub, name: string): unknown {
  return Reflect.get(hub.adapter.exports.index, name);
}

/**
 * The format `fa` makes of `options`, held to be made by the package's factory: a format made
 * without a call of the factory through {@link recorded} is a fault of the adapter.
 */
function madeFormat(
  hub: Hub,
  fa: FormatAdapter,
  options: Options | undefined,
  caller: boolean,
  out: string[],
): Outcome<object> {
  const exports = fa.factoryExports;
  if (exports !== undefined) {
    const { outcome, called } = callingAny(
      exports.map((name) => exported(hub, name)),
      () => makeOf(fa, options, caller),
    );
    if (!called && 'value' in outcome) {
      out.push(
        `the adapter made a format of ${fa.factory} without calling ${exports.join(' or ')}`,
      );
    }
    return outcome;
  }
  if (fa.factoryExported === false) return outcomeOf(() => makeOf(fa, options, caller));
  const factory = exported(hub, fa.factory);
  const { outcome, called } = calling(factory, () => makeOf(fa, options, caller));
  // A format the package exports as an object, not a factory, is held to be that object.
  if (typeof factory !== 'function') {
    if ('value' in outcome && unplanted(outcome.value) !== factory) {
      out.push(`the adapter's format of ${fa.factory} is not the package's export of that name`);
    }
    return outcome;
  }
  if (!called) {
    out.push(`the adapter made a format of ${fa.factory} without calling it through recorded`);
  }
  return outcome;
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
  if (SKIPS.count) return false;
  TALLY.counts++;
  return actual !== expected;
}

/** The comparisons a {@link ReaderPlant}'s `skip` turns off, while a case is judged. */
const SKIPS = { count: false };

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
  /**
   * Whether the refusal must carry a bound: a limit's, and a length's (A limit; A length refusal
   * carries the count). A bound of the value is compared where the refusal carries one.
   */
  readonly boundRequired?: boolean;
}

/** What one write is asked to answer: a text, or a refusal. */
export type WriteExpected = { readonly text: string } | Expected;

/**
 * What a caller's refusal is handed: of a read, and of a write of a text, the text, the range as
 * given, and the format; of a write of a value, the format alone, its text being the port's own.
 */
interface Handed {
  readonly text?: unknown;
  readonly from?: number;
  readonly to?: number;
  readonly format?: unknown;
}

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

/** The forms of a case's text, as the tally names them: those {@link givens} gives. */
export function textForms(c: HubCase, fa: FormatAdapter): readonly string[] {
  return givens(c, fa).map((given) => given.kind);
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

/**
 * The forms each read of a case is given its text in, with the texts about a range: a string, and
 * a range of one; the UTF-8 octets, a view of them and a range of them; and each of the host's
 * other forms of octets the adapter names. A range is asked only of a case the adapter's
 * `rangedCase` admits, and the octets about a range are its `aroundOctets` where it gives them.
 */
function givens(c: HubCase, fa: FormatAdapter): readonly Given[] {
  const around = fa.around;
  const encoder = new TextEncoder();
  const before = fa.aroundOctets?.before ?? encoder.encode(around.before);
  const after = fa.aroundOctets?.after ?? encoder.encode(around.after);
  const ranged = fa.rangedCase?.(c) !== false;
  const among = (octets: Uint8Array) => Uint8Array.from([...before, ...octets, ...after]);
  const out: Given[] = [];
  const ofOctetsOf = (
    octets: Uint8Array,
    at: (offset: number) => (index: number) => number,
    asGiven: string,
  ) => {
    out.push({
      kind: c.input === undefined ? 'octets' : 'UTF-8',
      text: octets,
      index: at(0),
      asGiven,
    });
    out.push({
      kind: c.input === undefined ? 'a view of octets' : 'a view of UTF-8',
      text: among(octets).subarray(before.length, before.length + octets.length),
      index: at(0),
      asGiven,
    });
    if (ranged) {
      out.push({
        kind: c.input === undefined ? 'a range of octets' : 'a range of UTF-8',
        text: among(octets),
        from: before.length,
        to: before.length + octets.length,
        index: at(before.length),
        asGiven,
      });
    }
    for (const form of fa.octetForms ?? []) {
      out.push({ kind: form.name, text: form.make(octets) as Text, index: at(0), asGiven });
    }
  };
  const input = c.input;
  if (input !== undefined) {
    const ofString = (offset: number) => (at: number) =>
      codePointIndex(input, within(at, offset, input.length));
    if (fa.readsStrings !== false) {
      out.push({ kind: 'string', text: input, index: ofString(0), asGiven: input });
      if (ranged) {
        out.push({
          kind: 'a range of a string',
          text: `${around.before}${input}${around.after}`,
          from: around.before.length,
          to: around.before.length + input.length,
          index: ofString(around.before.length),
          asGiven: input,
        });
      }
    }
    // A lone surrogate has no UTF-8, so such a text is asked as a string alone.
    if (!hasLoneSurrogate(input) && fa.readsOctets !== false) {
      const octets = encoder.encode(input);
      ofOctetsOf(
        octets,
        (offset) => (at) => codePointOfOctet(input, within(at, offset, octets.length)),
        input,
      );
    }
  } else if (c.octets !== undefined) {
    // Octets that are no UTF-8: the index a case states counts them, as the port's does.
    const octets = c.octets;
    ofOctetsOf(
      octets,
      (offset) => (at) => within(at, offset, octets.length),
      String.fromCharCode(...octets),
    );
  }
  return out;
}

/**
 * The arguments of a read of `given`, and how far the text given is moved from `given`'s: a read
 * that takes only `from` is given the text to the range's end, and one that takes only `to` the
 * text from the range's start, whose indexes count from there.
 */
function readArgs(
  entry: ReadEntry,
  given: Given,
): { readonly args: readonly unknown[]; readonly shift: number } {
  const extra = entry.extra ?? [];
  if (given.from === undefined || given.to === undefined || entry.ranged === false) {
    return { args: [given.text, ...extra], shift: 0 };
  }
  const { from, to } = given;
  if (entry.takes === 'from') return { args: [given.text.slice(0, to), ...extra, from], shift: 0 };
  if (entry.takes === 'to') {
    return { args: [given.text.slice(from), ...extra, to - from], shift: from };
  }
  return { args: [given.text, ...extra, from, to], shift: 0 };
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

/**
 * The figures a limit refusal of `c` may carry: the README's bound of the limit, of the format,
 * its high end, or its low end where the case's text is negative. Where the adapter states
 * figures, each must be an end of the bound: of a bound of two ends either, since the case may
 * set its end otherwise than by the sign, and the adapter picks it by the case; of a bound of
 * one, that end. A figure off the ends holds none. A negative text of a bound that states one
 * end is held to the adapter's figures alone, which the README does not state.
 */
function limitFigures(hub: Hub, c: HubCase, limit: string): readonly (number | bigint)[] {
  const stated = hub.adapter.limitBounds?.(c.format, limit, negative(c), c) ?? [];
  const bound = hub.readme.limits.find(
    (row) => row.refusal === limit && row.reads.includes(c.format),
  )?.bound;
  if (bound === undefined) return stated;
  const below = negative(c);
  if (below && bound.low === bound.high) return stated;
  const end = below ? bound.low : bound.high;
  if (stated.length === 0) {
    const n = Number(end);
    return Number.isSafeInteger(n) ? [end, n] : [end];
  }
  const ends = bound.low === bound.high ? [end] : [bound.low, bound.high];
  return stated.every((one) => ends.includes(BigInt(one))) ? stated : [];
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
      ...(limit ? { bounds: limitFigures(hub, c, refused.reason), boundRequired: true } : {}),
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
    ...(limit
      ? { bounds: limitFigures(hub, c, name), boundRequired: true }
      : constraintBounds(hub, c, name)),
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
    ...(limit
      ? { bounds: limitFigures(hub, c, name), boundRequired: true }
      : constraintBounds(hub, c, name)),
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
): { readonly bounds?: readonly (number | bigint)[]; readonly boundRequired?: boolean } {
  if (LENGTH_CONSTRAINTS.includes(name)) {
    const bound = lengthBound(hub.readme, c.format, c.options, name);
    return bound === undefined ? {} : { bounds: [bound], boundRequired: true };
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
  caller: 'read' | 'write' | undefined,
  index?: (at: number) => number,
  handed?: Handed,
): string | undefined {
  const other = kindOrNameDiffers(port, expected);
  if (other !== undefined) return other;
  if (port.caller !== caller) {
    return caller === undefined
      ? "the reader's caller refusal, and not the library's"
      : port.caller === undefined
        ? "the library's refusal, and not the reader's caller refusal"
        : `the reader's caller refusal of a ${port.caller}, and not of a ${caller}`;
  }
  const given = port.handed;
  if (given !== undefined && handed !== undefined) {
    for (const key of ['text', 'from', 'to', 'format'] as const) {
      const want = key === 'format' ? unplanted(handed[key]) : handed[key];
      if (key in given && unplanted(given[key]) !== want) {
        return `the caller refusal was handed another ${key}, ${answerText(given[key])}`;
      }
    }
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
    } else if (SKIPS.count) {
      // A plant of the reader's own tests: the comparison is not made, nor counted.
    } else {
      TALLY.counts++;
      if (port.count === undefined || !breaks(rule.length, rule.breaks, port.count)) {
        return `the count ${String(port.count)}, which breaks no ${rule.length} of ${String(rule.breaks)}`;
      }
    }
  }
  const bound = port.bound;
  if (
    bound === undefined &&
    expected.boundRequired === true &&
    (expected.bounds?.length ?? 0) > 0
  ) {
    return `no bound, where the bound is ${String(expected.bounds?.[0])}`;
  }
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
  const made = madeFormat(hub, fa, options, false, out);
  if ('thrown' in made) {
    out.push(`${fa.factory} ${madeText(fa, made.thrown)}, and the case makes a format`);
    return asked;
  }
  asked.push({ name: fa.factory, format: made.value, caller: false });
  if (standard && options === undefined && fa.standard !== undefined) {
    asked.push({ name: fa.standard.name, format: fa.standard.format, caller: false });
  }
  if (fa.callerRefusals === false) {
    // The declaration is held to the adapter: a format of no caller's refusal is made of none.
    if ('value' in outcomeOf(() => makeOf(fa, options, true))) {
      out.push(
        `${fa.factory} is said to take no caller's refusal, and the adapter made a format of ` +
          "the reader's refusals",
      );
    }
    return asked;
  }
  const callerAsLibrary = hub.plant?.callerAsLibrary === true;
  const caller = madeFormat(hub, fa, options, !callerAsLibrary, out);
  const name = `${fa.factory} with the reader's refusals`;
  if ('thrown' in caller) {
    out.push(`${name} ${madeText(fa, caller.thrown)}`);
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
  const tallied = `${entry.name}(${given.kind})`;
  noteAsked(tallied);
  const { args, shift } = readArgs(entry, given);
  const index = (at: number) => given.index(at + shift);
  const outcome = callEntry(
    hub,
    asked.format,
    entry.name,
    args,
    entry.exported,
    name,
    out,
    tallied,
  );
  const whether = hub.formats[c.format]?.answersWhether === true;
  const refused = whether ? undefined : c.refused;
  const expected = refused === undefined ? undefined : readExpected(hub, c, refused);
  const valueOf = fa.valueFields ?? ((a: unknown) => a as Json);
  const answerOf = entry.answer ?? ((a: unknown) => valueOf(a));
  const accepted = (value: unknown): void => {
    if (c.accepted === undefined) return;
    const want =
      entry.expected === undefined ? c.accepted : entry.expected(c.accepted, given.asGiven);
    const got = outcomeOf(() => answerOf(value, index));
    if ('thrown' in got) {
      out.push(`${name} answered what is no answer of the case: ${describeThrown(got.thrown)}`);
      return;
    }
    const differs = jsonDiffers(got.value, want);
    if (differs !== undefined) out.push(`${name} read ${differs}`);
    if (entry.end !== undefined && given.to !== undefined) {
      const end = entry.end(value);
      if (end !== given.to - shift) {
        out.push(`${name} ended at ${String(end)}, expected ${String(given.to - shift)}`);
      }
    }
  };
  switch (entry.kind) {
    case 'raising':
      if (expected === undefined) {
        if ('thrown' in outcome) {
          out.push(`${name} ${thrownText(fa, outcome.thrown)}, expected accepted`);
        } else {
          accepted(outcome.value);
        }
      } else if ('value' in outcome) {
        out.push(`${name} accepted, expected ${expectedText(expected)}`);
      } else {
        // The library's refusal holds nothing of the text: asked again of the case's text altered
        // where the refusal does not look, of its first form and format alone.
        const first = given.kind === 'string' && asked.name === fa.factory && !asked.caller;
        const again =
          first && c.input !== undefined ? alteredText(c.input, refused?.index) : undefined;
        out.push(
          ...inputFaults(hub, fa, c, name, outcome.thrown, given.asGiven, () =>
            again === undefined
              ? undefined
              : unnoted(() =>
                  outcomeOf(() =>
                    callMember(asked.format, entry.name, [again, ...(entry.extra ?? [])]),
                  ),
                ),
          ),
        );
        refusedWith(
          fa,
          name,
          outcome.thrown,
          expected,
          asked.caller ? 'read' : undefined,
          index,
          out,
          {
            text: args[0],
            from: (given.from ?? 0) - shift,
            to: (given.to ?? given.text.length) - shift,
            format: asked.format,
          },
        );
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
        port === undefined ? 'no refusal' : refusalDiffers(port, expected, undefined, index);
      if (differs !== undefined) {
        out.push(
          `${name} answered ${answerText(answer)}: ${differs}, expected ${expectedText(expected)}`,
        );
      }
      return;
    }
  }
}

/**
 * `text` with one character changed where a refusal at `index` does not look: its last character,
 * past the index, an ASCII digit or letter, moved to the next of its kind. `undefined` where there
 * is none.
 */
export function alteredText(text: string, index: number | undefined): string | undefined {
  const points = Array.from(text);
  const last = points.length - 1;
  if (last < 0 || (index !== undefined && last <= index)) return undefined;
  const point = points[last] ?? '';
  const next = /[0-8a-yA-Y]/u.test(point)
    ? String.fromCharCode(point.charCodeAt(0) + 1)
    : point === '9'
      ? '0'
      : point === 'z'
        ? 'a'
        : point === 'Z'
          ? 'A'
          : undefined;
  return next === undefined ? undefined : [...points.slice(0, last), next].join('');
}

/**
 * What the library's refusal holds of the text it refused, each a fault (A refusal holds nothing
 * of the input): a cause that is no refusal of the library's, and what a cause that is one holds,
 * in turn; a property, its own or of a prototype short of the host's errors, an accessor read and
 * a method of no argument called, that the adapter's `refusalFields` does not list, or that holds
 * what its kind may not; a message, or a field of words, that holds a character of the text
 * outside printable ASCII, or the whole text of three code points or more, or that changes where
 * the text is changed and the refusal is not (`again` asks the read of the text altered,
 * {@link alteredText}); and of the first refusal of each case, and of its causes, a stack held as
 * the message is ({@link stackFaults}).
 */
function inputFaults(
  hub: Hub,
  fa: FormatAdapter,
  c: HubCase,
  name: string,
  thrown: unknown,
  text: string,
  again: () => Outcome<unknown> | undefined,
  stack?: boolean,
  causes: readonly unknown[] = [],
  wholes?: readonly { readonly text: string; readonly as: string }[],
): readonly string[] {
  const port = fa.refusal(thrown);
  if (typeof thrown !== 'object' || thrown === null || port === undefined) return [];
  if (port.caller !== undefined) return [];
  // The host writes a stack when it is first read, which is dear: it is read of the first
  // library refusal of each case alone, of whatever read or write, and of its causes.
  const held = stack ?? !STACKS.held;
  STACKS.held = true;
  const faults: string[] = [];
  const said = (what: string) => faults.push(`${name}'s refusal ${what}`);
  // A cause is admitted where it is a refusal of the library's own, which is held as this one
  // is, and its cause in turn; any other, as the host's, holds what the library was given.
  if ('cause' in thrown) {
    const cause: unknown = Reflect.get(thrown, 'cause');
    if (cause === thrown || causes.includes(cause) || fa.refusal(cause) === undefined) {
      said('holds a cause that is no refusal of the library');
    } else {
      // The cause of the refusal of the text altered is the one its message is held to.
      const causeAgain = (): Outcome<unknown> | undefined => {
        const asked = again();
        if (asked === undefined || !('thrown' in asked)) return undefined;
        const other: unknown = asked.thrown;
        return typeof other === 'object' && other !== null && 'cause' in other
          ? { thrown: Reflect.get(other, 'cause') }
          : undefined;
      };
      faults.push(
        ...inputFaults(
          hub,
          fa,
          c,
          `${name}'s cause`,
          cause,
          text,
          causeAgain,
          held,
          [...causes, thrown],
          wholes,
        ),
      );
    }
  }
  const fields = hub.adapter.refusalFields;
  // A refusal's names are its own format's; a cause may be another format's refusal, as a part
  // of the text is read by another format, so its names are those of every format of the hub.
  const of = causes.length === 0 ? [c.format] : Object.keys(hub.formats);
  const names = new Set(
    of.flatMap((one) => {
      const listed = hub.formats[one];
      return [
        ...Object.keys(listed?.reasons ?? {}),
        ...(listed?.constraints ?? []),
        ...(listed?.options ?? []),
        ...(listed?.writerReasons ?? []),
        ...limitNames(hub, one),
      ];
    }),
  );
  // What the case's options state, such as a bound, a refusal may hold, though the text holds it.
  const stated = jsonText(c.options ?? {});
  // The figures the refusal carries, and the README's bound of its limit or length: a message
  // writes its bound, which a string of the value or the text may be the same as.
  const figures = boundFigures(hub, c, port);
  const wordsFaults = (what: string, words: string, wholeHeld = true) => {
    for (const point of new Set(Array.from(text))) {
      const code = point.codePointAt(0) ?? 0;
      if ((code < 0x20 || code > 0x7e) && words.includes(point) && !stated.includes(point)) {
        said(`${what} holds a character of the text outside printable ASCII`);
        break;
      }
    }
    // A read's constraint states its bound as the library writes it, which may be the text: of
    // one, only a message that changes with the text is found. A write's refusal is asked of no
    // altered value, so a constraint's is held as any other's, a string that is its bound aside.
    // Of a read, the case's text; of a write of a value, each string of it and the text written.
    const texts =
      wholes ?? (c.input === undefined ? [] : [{ text: c.input, as: 'the whole text' }]);
    if ((port.kind === 'constraint' && wholes === undefined) || !wholeHeld) return;
    for (const whole of texts) {
      if (
        codePointLength(whole.text) >= 3 &&
        words.includes(whole.text) &&
        !stated.includes(whole.text) &&
        !figures.has(whole.text)
      ) {
        said(`${what} holds ${whole.as}`);
      }
    }
  };
  const message = thrown instanceof Error ? thrown.message : '';
  wordsFaults('message', message);
  const fieldFaults = (field: string, kind: RefusalField | undefined, held: unknown): void => {
    if (kind === undefined) {
      said(`holds the field ${field}, which the adapter lists for no refusal`);
    } else if (held === undefined) {
      return;
    } else if (kind === 'figure') {
      if (!['number', 'bigint', 'boolean'].includes(typeof held)) {
        said(`holds ${field} of ${typeof held}, which is no figure`);
      }
    } else if (kind === 'name') {
      const named =
        typeof held === 'string' &&
        (held === thrown.constructor.name ||
          [...names].some((one) => held === one || namesConstraint(held, one)));
      if (!named) said(`holds ${field}, which is no name the README lists`);
    } else if (kind === 'words') {
      if (typeof held === 'string') wordsFaults(field, held);
      else said(`holds ${field} of ${typeof held}, which is no words`);
    } else if (kind === 'bound') {
      if (holdsString(held)) said(`holds ${field}, a bound that holds a string`);
    } else if ('names' in kind) {
      if (typeof held !== 'string' || !kind.names.includes(held)) {
        said(`holds ${field}, which is none of the names the adapter states of it`);
      }
    } else if (typeof held !== 'object' || held === null || Array.isArray(held)) {
      said(`holds ${field} of ${typeof held}, which is no record`);
    } else {
      if (!Object.isFrozen(held)) said(`holds ${field}, a record that is not frozen`);
      for (const key of Reflect.ownKeys(held)) {
        const inner = `${field}.${String(key)}`;
        fieldFaults(inner, kind.record[String(key)], Reflect.get(held, key));
      }
    }
  };
  // Its own fields, then what each prototype short of the host's errors adds: a data field, an
  // accessor read, and a method of no argument called with none; a method of arguments is named
  // in the notes ({@link adapterNotes}).
  const seen = new Set<PropertyKey>(['stack', 'message', 'cause']);
  for (
    let at: object | null = thrown;
    at !== null && !HOST_ERRORS.has(at);
    at = Object.getPrototypeOf(at) as object | null
  ) {
    for (const key of Reflect.ownKeys(at)) {
      if (seen.has(key) || (at !== thrown && key === 'constructor')) continue;
      seen.add(key);
      const described = Object.getOwnPropertyDescriptor(at, key);
      if (described === undefined) continue;
      const field = String(key);
      const member: unknown = described.value;
      let held: unknown;
      if (described.get !== undefined || described.set !== undefined) {
        const read = outcomeOf((): unknown => Reflect.get(thrown, key));
        held = 'value' in read ? read.value : undefined;
      } else if (typeof member === 'function' && at !== thrown) {
        if (member.length > 0) {
          REFUSAL_METHODS.add(`${thrown.constructor.name}.${field}`);
          continue;
        }
        const called = outcomeOf(() => Reflect.apply(member, thrown, []) as unknown);
        held = 'value' in called ? called.value : undefined;
      } else {
        held = member;
      }
      fieldFaults(field, fields[field], held);
    }
  }
  if (held) stackFaults(thrown, message, text, wordsFaults, said);
  const asked = again();
  if (asked !== undefined && 'thrown' in asked) {
    const other = fa.refusal(asked.thrown);
    const same =
      other?.kind === port.kind &&
      other.name === port.name &&
      other.index === port.index &&
      other.count === port.count &&
      other.bound === port.bound;
    const otherMessage = asked.thrown instanceof Error ? asked.thrown.message : '';
    if (same && otherMessage !== message) {
      said('message changes with the text where the refusal does not');
    }
  }
  return faults;
}

/**
 * The decimal texts of the figures a refusal carries as data, its `bound` and its `count`, and of
 * the bound the README states for its limit, or for its length under the case's options.
 */
function boundFigures(hub: Hub, c: HubCase, port: PortRefusal): ReadonlySet<string> {
  const out = new Set<string>();
  for (const figure of [port.bound, port.count]) {
    if (typeof figure === 'number' || typeof figure === 'bigint') out.add(String(figure));
  }
  for (const limit of hub.readme.limits) {
    if (limit.bound === undefined) continue;
    if (limit.refusal !== port.name && !namesConstraint(port.name, limit.refusal)) continue;
    out.add(String(limit.bound.low));
    out.add(String(limit.bound.high));
  }
  for (const length of LENGTH_CONSTRAINTS) {
    if (port.name !== length && !namesConstraint(port.name, length)) continue;
    const bound = lengthBound(hub.readme, c.format, c.options, length);
    if (bound !== undefined) out.add(String(bound));
    const ceiling = lengthCeiling(hub.readme, c.format, c.options);
    if (length === 'max_length' && ceiling !== undefined) out.add(String(ceiling));
  }
  return out;
}

/** How many of the strings `valueTexts` sets aside the notes name, in their order. */
const VALUE_TEXTS_SHOWN = 40;

/** Each string a value holds, its keys among them, each once. */
function textsOf(value: Json): readonly string[] {
  const out = new Set<string>(stringsOf(value));
  const keys = (one: Json): void => {
    if (typeof one !== 'object') return;
    if (Array.isArray(one)) {
      for (const member of one as readonly Json[]) keys(member);
      return;
    }
    for (const [key, held] of Object.entries(one as Readonly<Record<string, Json>>)) {
      out.add(key);
      keys(held);
    }
  };
  keys(value);
  return [...out];
}

/** Each string a value holds: itself, or each of its members' and fields', keys aside. */
function stringsOf(value: Json): readonly string[] {
  if (typeof value === 'string') return [value];
  if (typeof value !== 'object') return [];
  return (Array.isArray(value) ? value : Object.values(value)).flatMap((one: Json) =>
    stringsOf(one),
  );
}

/** The prototypes of the host's errors, short of which a refusal's prototypes are read. */
const HOST_ERRORS: ReadonlySet<unknown> = new Set<unknown>([
  Object.prototype,
  Error.prototype,
  RangeError.prototype,
  TypeError.prototype,
  SyntaxError.prototype,
  EvalError.prototype,
  ReferenceError.prototype,
  URIError.prototype,
  AggregateError.prototype,
]);

/** Whether a refusal of the case judged has had its stack held, which is held of one a case. */
const STACKS = { held: false };

/** The methods of a refusal's class that take arguments, which the reader does not call. */
const REFUSAL_METHODS = new Set<string>();

/** The factories of formats a caller's refusal of which kept nothing the library handed it. */
const UNHANDED = new Set<string>();

/**
 * Of the refused texts of `cases`, how many the message check asks again of the text altered
 * ({@link alteredText}), and how many of those the altered text is accepted, so that the message
 * is compared with no other: the read of the format made with each case's options.
 */
function alteredAccepted(
  fa: FormatAdapter,
  cases: readonly HubCase[],
): { readonly asked: number; readonly accepted: number } {
  const read = fa.reads.find((entry) => entry.kind === 'raising');
  let asked = 0;
  let accepted = 0;
  if (read === undefined) return { asked, accepted };
  for (const c of cases) {
    if (c.input === undefined || c.refused === undefined || c.refused.options === true) continue;
    const again = alteredText(c.input, c.refused.index);
    if (again === undefined) continue;
    const answer = unnoted(() =>
      outcomeOf(() => {
        const made = makeOf(fa, c.options, false);
        return callMember(made, read.name, [again, ...(read.extra ?? [])]);
      }),
    );
    asked++;
    if ('value' in answer) accepted++;
  }
  return { asked, accepted };
}

/** A kind of a refusal's field, in words, for the notes. */
function kindText(kind: RefusalField): string {
  if (typeof kind === 'string') return `a ${kind}`;
  if ('names' in kind) return `one of its own names, ${kind.names.join(' or ')}`;
  const fields = Object.entries(kind.record).map(([field, of]) => `${field} (${kindText(of)})`);
  return `a frozen record of ${fields.join(', ')}`;
}

/**
 * A refusal's `stack` held as its message is: its first line is the error's name and its
 * message, as the host writes them, and every later line a frame of the host's, `at` and a place
 * in the code; a frame's place aside, it holds no character of the text outside printable ASCII,
 * nor the whole text where the text could be no name of the code.
 */
function stackFaults(
  thrown: object,
  message: string,
  text: string,
  words: (what: string, held: string, whole: boolean) => void,
  said: (what: string) => void,
): void {
  const read = outcomeOf(() => Reflect.get(thrown, 'stack') as unknown);
  if (!('value' in read) || read.value === undefined) return;
  const stack = read.value;
  if (typeof stack !== 'string') {
    said(`holds a stack of ${typeof stack}`);
    return;
  }
  const name = String(Reflect.get(thrown, 'name'));
  const head = message === '' ? name : `${name}: ${message}`;
  if (!stack.startsWith(head) || (stack.length > head.length && stack[head.length] !== '\n')) {
    said('stack does not begin with its name and its message');
    return;
  }
  const frames = stack.length > head.length ? stack.slice(head.length + 1).split('\n') : [];
  // A name of the code is letters, digits and `_$.<>[] `: a text of these alone may be one.
  const named = /^[\w$.<>[\] ]*$/u.test(text);
  for (const frame of frames) {
    if (!/^ {4}at \S/u.test(frame)) {
      said('stack holds a line that is no frame');
      return;
    }
    const code = frame.replace(/ \(.*\)$/u, '').replace(/ ?\S+:\d+:\d+$/u, '');
    words('stack', code, !named);
  }
}

/** Whether a value holds a string anywhere in it, a key of an object aside. */
function holdsString(value: unknown, seen = new Set<unknown>()): boolean {
  if (typeof value === 'string') return true;
  if (typeof value !== 'object' || value === null || seen.has(value)) return false;
  seen.add(value);
  return Reflect.ownKeys(value).some((key) => holdsString(Reflect.get(value, key), seen));
}

/** Holds what a read threw to the refusal expected. */
function refusedWith(
  fa: FormatAdapter,
  name: string,
  thrown: unknown,
  expected: Expected,
  caller: 'read' | 'write' | undefined,
  index: ((at: number) => number) | undefined,
  out: string[],
  handed?: Handed,
): void {
  const port = fa.refusal(thrown);
  if (port === undefined) {
    out.push(`${name} threw ${describeThrown(thrown)}, expected ${expectedText(expected)}`);
    return;
  }
  if (caller !== undefined && port.caller !== undefined && port.handed === undefined) {
    UNHANDED.add(fa.factory);
  }
  const differs = refusalDiffers(port, expected, caller, index, handed);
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
  c: HubCase,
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
        judgeWrite(hub, fa, c, entry, asked, name, fields, held, expected, verdictAlone, out);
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
  hub: Hub,
  fa: FormatAdapter,
  c: HubCase,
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
  const outcome = callEntry(
    hub,
    asked.format,
    entry.name,
    args,
    entry.exported,
    name,
    out,
    // The tally's name of the entry, as the name of the question holds it after the format's.
    name.slice(asked.name.length + 1),
  );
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
      const differs = refusalDiffers(
        port,
        expected,
        asked.caller ? 'write' : undefined,
        undefined,
        {
          format: asked.format,
        },
      );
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
    // The refusal of a write of a value holds nothing of what it was given, as a read's holds
    // nothing of its text: no string of the value, and not the text it would have written.
    // Of them, only the text a caller gave, where the adapter states it.
    const strings = stringsOf(fields);
    const given = fa.valueTexts?.(c);
    const own = textsOf(c.value ?? c.accepted ?? fields);
    for (const one of given ?? []) {
      if (!own.includes(one)) {
        out.push(
          `${name}: valueTexts states ${JSON.stringify(one)}, no string or key of the value`,
        );
      }
    }
    const texts =
      given === undefined ? strings : textsOf(fields).filter((one) => given.includes(one));
    const wholes = [
      ...texts.map((one) => ({ text: one, as: 'a string of the value' })),
      ...(c.written === undefined ? [] : [{ text: c.written, as: 'the text written' }]),
    ];
    out.push(
      ...inputFaults(
        hub,
        fa,
        c,
        name,
        outcome.thrown,
        wholes.map((one) => one.text).join(''),
        () => undefined,
        undefined,
        [],
        wholes,
      ),
    );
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
  for (const form of writeTextForms(fa, c, input)) {
    const index = (at: number) => codePointIndex(input, within(at, form.from, input.length));
    const tallied = (member: string) => (form.kind === '' ? member : `${member}(${form.kind})`);
    for (const each of asked) {
      if (hub.plant?.drop !== entry.name) {
        noteAsked(tallied(entry.name));
        const name = `${each.name}.${tallied(entry.name)}`;
        const outcome = callEntry(
          hub,
          each.format,
          entry.name,
          form.args,
          entry.exported,
          name,
          out,
          tallied(entry.name),
        );
        if (expected === undefined) {
          if (!('value' in outcome) || outcome.value !== input) {
            out.push(`${name} ${outcomeText(outcome, fa)}, expected the text as given`);
          }
        } else if ('value' in outcome) {
          out.push(
            `${name} wrote ${answerText(outcome.value)}, expected ${expectedText(expected)}`,
          );
        } else {
          out.push(...inputFaults(hub, fa, c, name, outcome.thrown, input, () => undefined));
          refusedWith(
            fa,
            name,
            outcome.thrown,
            expected,
            each.caller ? 'write' : undefined,
            index,
            out,
            // The write of a text hands its caller refusal the text it was given, and its range.
            {
              text: form.args[0],
              from: form.args.length > 1 ? (form.args[1] as number) : 0,
              to: form.args.length > 1 ? (form.args[2] as number) : input.length,
              format: each.format,
            },
          );
        }
      }
      const check = entry.check;
      if (check !== undefined && hub.plant?.drop !== check) {
        noteAsked(tallied(check));
        const answer = outcomeOf(() => callMember(each.format, check, form.args));
        const want = expected === undefined;
        if (!('value' in answer) || answer.value !== want) {
          out.push(
            `${each.name}.${tallied(check)} ${outcomeText(answer)}, expected ${String(want)}`,
          );
        }
      }
    }
  }
}

/**
 * The forms the write of a text is asked of an input in: the input, and where the write takes a
 * range and the case is one a range is asked of, the input among the texts about a range.
 */
function writeTextForms(
  fa: FormatAdapter,
  c: HubCase,
  input: string,
): readonly { readonly kind: string; readonly args: readonly unknown[]; readonly from: number }[] {
  const whole = { kind: '', args: [input], from: 0 };
  if (fa.writeText?.ranged !== true || fa.rangedCase?.(c) === false) return [whole];
  const { before, after } = fa.around;
  const text = `${before}${input}${after}`;
  return [
    whole,
    {
      kind: 'a range of a string',
      args: [text, before.length, before.length + input.length],
      from: before.length,
    },
  ];
}

/**
 * Calls a member of a format; of an entry that names the package's export it calls, through
 * {@link calling}, so that one whose member calls no such export is a fault of the adapter.
 */
function callEntry(
  hub: Hub,
  format: object,
  member: string,
  args: readonly unknown[],
  exported: string | undefined,
  name: string,
  out: string[],
  tallied: string,
): Outcome<unknown> {
  if (exported === undefined) return outcomeOf(() => callMember(format, member, args));
  const { outcome, called } = calling(Reflect.get(hub.adapter.exports.index, exported), () =>
    callMember(format, member, args),
  );
  // An export of the name the entry is tallied by is counted once, as the entry.
  if (!called) out.push(`${name} called no ${exported} of the package through recorded`);
  else if (exported !== tallied) noteAsked(exported);
  return outcome;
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
  /**
   * Every bound `written` breaks, `bound` first, each with whether the case sets it: the format
   * that writes `written` is made with each lifted.
   */
  readonly broken?: readonly { readonly bound: string; readonly set: boolean }[];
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
  const found: Spelling[] = [];
  for (const length of textLengths(format)) {
    const bound = lengthBound(hub.readme, c.format, c.options, length);
    if (bound !== undefined && breaks(length, bound, count)) {
      const ceiling =
        length === 'max_length' ? lengthCeiling(hub.readme, c.format, c.options) : undefined;
      found.push({
        bound: length,
        set: c.options?.[length] !== undefined,
        ...(ceiling !== undefined && count > ceiling ? { pastCeiling: true } : {}),
        expected: writeExpected(hub, c, { constraint: length }, { is: count }),
      });
    }
  }
  for (const row of hub.readme.digitBounds) {
    if (!row.formats.includes(c.format)) continue;
    const set = c.options?.[row.option];
    const figure = typeof set === 'number' ? set : fa.optionDefault?.(row.option);
    const run = fa.digitRun?.(row.option, written);
    if (figure !== undefined && run !== undefined && run > figure) {
      const limit = limitNames(hub, c.format).includes(row.reason);
      found.push({
        bound: row.option,
        set: set !== undefined,
        expected: { kind: limit ? 'limit' : 'syntax', name: row.reason, count: 'absent' },
      });
    }
  }
  for (const row of hub.readme.exactBounds) {
    if (!row.formats.includes(c.format) || c.options?.[row.name] === undefined) continue;
    const partner = partnerOf(hub.partners, c, row.name);
    found.push({
      bound: row.name,
      set: true,
      ...(partner === undefined
        ? {}
        : { expected: writeExpected(hub, c, { constraint: row.name }, 'free') }),
    });
  }
  const first = found[0];
  if (first === undefined) return undefined;
  return {
    ...first,
    ...(found.some((one) => one.pastCeiling === true) ? { pastCeiling: true } : {}),
    broken: found.map(({ bound, set }) => ({ bound, set })),
  };
}

/**
 * What an accepted text asks of the writes: the value read is written as the case writes it, by
 * every format of the case's options, and that text is read back to the value. In a spelling out
 * of bounds, each write is refused for the bound, and the formats of its options with each bound
 * `written` breaks lifted write `written`, which is read back.
 */
function judgeWritten(hub: Hub, fa: FormatAdapter, c: HubCase, out: string[]): void {
  if (hub.writeless === true) return;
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
    if (!writtenBySome(hub, fa, c, fields, held.value, out)) return;
    judgeWrites(
      hub,
      fa,
      c,
      askedFormats(hub, fa, c.options, out),
      fields,
      held.value,
      refusal,
      out,
    );
    return;
  }
  if (c.refused !== undefined || written === undefined || text === undefined) return;
  const made = outcomeOf(() => makeOf(fa, c.options, false));
  if ('thrown' in made) return;
  const read = readValue(fa, made.value, text);
  if ('thrown' in read) return;
  const held = read.value;
  const fields = valueFields(fa, held);
  const spelling = c.written === undefined ? undefined : spellingOutOfBounds(hub, c);
  if (!writtenBySome(hub, fa, c, fields, held, out)) return;
  const writers = askedFormats(hub, fa, c.options, out);
  if (spelling === undefined) {
    judgeWrites(hub, fa, c, writers, fields, held, { text: written }, out);
    readBack(hub, fa, c.options, written, fields, out);
    return;
  }
  judgeWrites(hub, fa, c, writers, fields, held, spelling.expected ?? { text: written }, out);
  if (spelling.pastCeiling === true) {
    // No format writes a text longer than the ceiling: the refused write is all there is to ask.
    if (hub.plant?.drop !== WRITTEN_PAST_CEILING) noteAsked(WRITTEN_PAST_CEILING);
    return;
  }
  const options = liftedOptions(hub, c, spelling);
  if (options === undefined) return;
  const others = askedFormats(hub, fa, options, out, false);
  judgeWrites(hub, fa, c, others, fields, held, { text: written }, out);
  readBack(hub, fa, options, written, fields, out);
}

/**
 * The options of the format that writes a spelling out of bounds, each bound `written` breaks
 * lifted: a `max_length` on the text, set or by its default, to the format's ceiling; any other
 * bound the case sets left out. `undefined` where the refused write is all there is to ask:
 * `written` is past the ceiling, the README states no ceiling for the case's options, or a bound
 * that holds by its default is no `max_length`, which no option lifts.
 */
export function liftedOptions(hub: Hub, c: HubCase, spelling: Spelling): Options | undefined {
  if (spelling.pastCeiling === true) return undefined;
  const broken = spelling.broken ?? [{ bound: spelling.bound, set: spelling.set }];
  if (broken.some((one) => !one.set && one.bound !== 'max_length')) return undefined;
  const less = without(
    c.options,
    broken.map((one) => one.bound),
  );
  if (!broken.some((one) => one.bound === 'max_length')) return less;
  const ceiling = lengthCeiling(hub.readme, c.format, c.options);
  return ceiling === undefined ? undefined : { ...less, max_length: ceiling };
}

/** The tally's name of a value no write of the port is asked of, and why. */
export function unwrittenNote(reason: string): string {
  return `held by no write: ${reason}`;
}

/**
 * Whether a write of the port is asked of the value: where none is, the case fails, but where the
 * adapter names the host's limit that keeps every write from it, which is noted to the tally and
 * counted on the suite's line. The judge decides this apart from the shape of the case, so that a
 * write lost to both is still found.
 */
function writtenBySome(
  hub: Hub,
  fa: FormatAdapter,
  c: HubCase,
  fields: Json,
  held: unknown,
  out: string[],
): boolean {
  if ((fa.writes ?? []).some((entry) => entry.args(fields, held) !== undefined)) return true;
  const reason = fa.unwritten?.(c);
  if (reason === undefined) {
    out.push(`no write of ${fa.factory} is asked of the value ${answerText(fields)}`);
  } else {
    noteAsked(unwrittenNote(reason));
  }
  return false;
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
  const made = outcomeOf(() => makeOf(fa, options, false));
  const back = 'value' in made ? readValue(fa, made.value, written) : made;
  const value = 'value' in back ? outcomeOf(() => valueFields(fa, back.value)) : back;
  if (!('value' in value)) {
    out.push(`the text written was read back: ${thrownText(fa, value.thrown)}`);
  } else if (jsonDiffers(value.value, fields) !== undefined) {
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
  const made = outcomeOf(() => makeOf(fa, options, false));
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
  if (hub.writeless === true || hub.plant?.skip === 'write again') return;
  if (!writtenBySome(hub, fa, c, fields, held, out)) {
    askedAgain();
    return;
  }
  const expected = writtenAgain(hub, fa, c, refused, fields, held);
  judgeWrites(hub, fa, c, askedFormats(hub, fa, c.options, out), fields, held, expected, out, true);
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
    makeOf(fa, fa.readAgain === undefined ? bare : fa.readAgain(bare), false),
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
  const made = outcomeOf(() => makeOf(fa, c.options, false));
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

/**
 * The judgement of options, which calls the package's own function of `violations.name` through
 * {@link recorded}: noted where it does, and a fault of the adapter where it does not.
 */
function judgedOptions(
  hub: Hub,
  violations: NonNullable<FormatAdapter['violations']>,
  options: Options | undefined,
  out: string[],
): Outcome<boolean> {
  const { outcome, called } = calling(exported(hub, violations.name), () =>
    violations.refuses(options),
  );
  if (called) noteAsked(violations.name);
  else out.push(`${violations.name} is not what the adapter's judgement of options called`);
  return outcome;
}

/** A case of options refused: each way of making a format of them refuses them. */
function judgeOptionsRefused(hub: Hub, fa: FormatAdapter, c: HubCase, out: string[]): void {
  const violations = fa.violations;
  const refuses = violations === undefined ? undefined : violationsAsked(violations, c.options);
  if (violations !== undefined && refuses !== undefined && hub.plant?.drop !== violations.name) {
    const judged = judgedOptions(hub, violations, c.options, out);
    if (!('value' in judged) || judged.value !== refuses) {
      out.push(
        refuses
          ? `${violations.name} ${outcomeText(judged)}, expected a refusal of the options`
          : `${violations.name} ${outcomeText(judged)}, and it judges none of the options given`,
      );
    }
  }
  if (fa.optionsRefusal === undefined) {
    out.push(`${fa.factory} states no optionsRefusal, and the case refuses its options`);
    return;
  }
  // The export that refuses the options, the factory or the one the adapter names in its place.
  const by = fa.optionsRefusedBy ?? fa.factory;
  if (hub.plant?.drop === by) return;
  for (const caller of fa.callerRefusals === false ? [false] : [false, true]) {
    // The export in place of the factory is noted by recorded, as the adapter calls it.
    if (fa.optionsRefusedBy === undefined) noteAsked(by);
    const made =
      fa.optionsRefusedBy === undefined
        ? madeFormat(hub, fa, c.options, caller, out)
        : refusedBy(hub, fa, fa.optionsRefusedBy, c.options, caller, out);
    if ('value' in made) {
      out.push(`${by} made a format, expected a refusal of the options`);
    } else if (!refusesOptions(fa, made.thrown)) {
      out.push(`${by} threw ${describeThrown(made.thrown)}, expected a refusal of them`);
    }
  }
}

/** What `fa` makes of `options`, held to call the package's `by` through {@link recorded}. */
function refusedBy(
  hub: Hub,
  fa: FormatAdapter,
  by: string,
  options: Options | undefined,
  caller: boolean,
  out: string[],
): Outcome<object> {
  const { outcome, called } = calling(exported(hub, by), () => makeOf(fa, options, caller));
  if (!called) out.push(`the adapter refused the options without calling ${by} through recorded`);
  return outcome;
}

/** Whether `thrown` is `fa`'s refusal of options: of its class, and of no subclass of it. */
export function refusesOptions(fa: FormatAdapter, thrown: unknown): boolean {
  return (
    fa.optionsRefusal !== undefined &&
    typeof thrown === 'object' &&
    thrown !== null &&
    Object.getPrototypeOf(thrown) === fa.optionsRefusal.prototype
  );
}

/** Every difference between the port and one case, of every question asked of it. */
function judgeOne(hub: Hub, c: HubCase): string[] {
  const fa = hub.adapter.formats[c.format];
  if (fa === undefined) return [`no format of the adapter is ${c.format}`];
  const out: string[] = [];
  // A case of octets the run judges is one the format must read: a port that reads none
  // declares it, and the case is skipped.
  if (c.octets !== undefined && fa.readsOctets === false) {
    out.push(`${fa.factory} reads no octets, and the case is of octets`);
  }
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
    if (!writtenBySome(hub, fa, c, fields, held.value, out)) return out;
    const writers = askedFormats(hub, fa, c.options, out);
    judgeWrites(hub, fa, c, writers, fields, held.value, expected, out);
    return out;
  }
  if (fa.readsStrings === false && c.input !== undefined && hasLoneSurrogate(c.input)) {
    out.push(`${fa.factory} reads octets alone, and the case's input holds a lone surrogate`);
  }
  const format = hub.formats[c.format];
  if (format !== undefined && textless(format, c)) {
    // The empty text of a format that reads none is read by nothing: the format is made of the
    // case's options, and what the case states is the adapter's `more` to judge.
    askedFormats(hub, fa, c.options, out);
    if (fa.more === undefined) {
      out.push(`${fa.factory} reads no text, and the adapter has no more to judge the case`);
    }
    out.push(...(fa.more?.(c) ?? []));
    return out;
  }
  const violations = fa.violations;
  if (violations !== undefined && hub.plant?.drop !== violations.name) {
    const judged = judgedOptions(hub, violations, c.options, out);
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
    const made = outcomeOf(() => makeOf(fa, c.options, false));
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
  return unnoted(() => {
    const shape = shapeOf(hub, c, fa);
    // An entry that names the export it calls asks that export wherever the entry is asked.
    const calls = new Map<string, string>();
    for (const entry of [
      ...fa.reads,
      ...(fa.writes ?? []),
      ...(fa.writeText ? [fa.writeText] : []),
    ]) {
      if (entry.exported !== undefined) calls.set(entry.name, entry.exported);
    }
    const exports = shape.flatMap((name) => {
      const called = calls.get(name.replace(/\(.*\)$/u, '').replace(/ again$/u, ''));
      return called === undefined ? [] : [called];
    });
    return [...shape, ...exports, ...(fa.moreRequired?.(c, again) ?? [])];
  });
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
    return [...(asked ? violations : []), fa.optionsRefusedBy ?? fa.factory];
  }
  const writes = (fields: Json): readonly string[] => {
    const held = outcomeOf(() => (fa.value === undefined ? fields : fa.value(fields)));
    if (!('value' in held)) return [];
    const named = writesOf(fa, fields, held.value);
    const reason = named.length === 0 ? fa.unwritten?.(c) : undefined;
    return reason === undefined ? named : [unwrittenNote(reason)];
  };
  if (c.value !== undefined) return writes(c.value);
  if (textless(format, c)) return [];
  const out = [...violations];
  for (const form of textForms(c, fa)) {
    for (const entry of fa.reads) {
      if (asksRead(entry, form)) out.push(`${entry.name}(${form})`);
    }
  }
  if (c.input !== undefined && fa.writeText !== undefined) {
    const check = fa.writeText.check;
    for (const form of writeTextForms(fa, c, c.input)) {
      const tallied = (member: string) => (form.kind === '' ? member : `${member}(${form.kind})`);
      out.push(tallied(fa.writeText.name), ...(check === undefined ? [] : [tallied(check)]));
    }
  }
  const judged = fa.judgement === undefined ? [] : [fa.judgement.name];
  const written = c.written ?? (format.writesByText === true ? c.input : undefined);
  if (c.refused === undefined) out.push(...judged);
  const writing = hub.writeless !== true;
  if (writing && c.refused === undefined && c.accepted !== undefined && written !== undefined) {
    const named = writes(
      fa.acceptedValue === undefined ? c.accepted : fa.acceptedValue(c.accepted),
    );
    out.push(...named);
    const spelling = c.written === undefined ? undefined : spellingOutOfBounds(hub, c);
    if (named.some((name) => name.startsWith(unwrittenNote('')))) {
      // A value no write is asked of is read back from nothing.
    } else if (spelling?.pastCeiling === true) out.push(WRITTEN_PAST_CEILING);
    else if (spelling === undefined || liftedOptions(hub, c, spelling) !== undefined) {
      out.push('read back');
    }
  }
  if (writing && format.writesByText === true && c.input !== undefined && c.refused !== undefined) {
    out.push(...writes(c.input));
  }
  if (c.refused !== undefined && onValue(format, c.refused)) out.push('read again');
  return out;
}

/** Whether `c` is a case of the empty text of a format that reads no text, which nothing reads. */
function textless(format: Format, c: HubCase): boolean {
  return format.readsText === false && c.input === '';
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
    // A further object of no writes judges no value, and asks no write of the value it reads.
    if (other.writes === undefined && c.value !== undefined) continue;
    const by = byFormat(hub, c.format, other);
    out.push(...judgeCaseBy(other.writes === undefined ? { ...by, writeless: true } : by, c));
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
  STACKS.held = false;
  CALLS.silent = silentNames(hub.adapter);
  CALLS.factories = factoryNames(hub.adapter);
  SKIPS.count = hub.plant?.skip === 'count';
  // An object of no writes judges no value, in the proofs as of a further object in the run.
  if (hub.writeless === true && c.value !== undefined) return [];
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
    counted.again === 0 &&
    hub.writeless !== true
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
  const writes = writesOf(fa, again.fields, again.held);
  const reason = writes.length === 0 && hub.writeless !== true ? fa.unwritten?.(c) : undefined;
  return [
    ...(fa.judgement === undefined ? [] : [fa.judgement.name]),
    ...writes.map((entry) => `${entry} again`),
    ...(reason === undefined ? [] : [unwrittenNote(reason)]),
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
  /** Of each format, the cases of a text and of a value judged, and those each entry asked. */
  readonly ofFormat: Map<string, FormatCases>;
}

/** Of one format, the cases of a text and of a value judged, and of each entry those it asked. */
export interface FormatCases {
  texts: number;
  values: number;
  readonly readTexts: Map<string, number>;
  readonly wroteValues: Map<string, number>;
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
    ofFormat: new Map(),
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
    // A throw that is no refusal of the library ends the case abnormally, as the judge's own does.
    const abnormal = !('value' in judged) || judged.value.some((line) => line.includes(' threw '));
    const found =
      'value' in judged
        ? judged.value
        : [`the judge ended abnormally: ${describeThrown(judged.thrown)}`];
    const ofFormat: FormatCases = run.ofFormat.get(c.format) ?? {
      texts: 0,
      values: 0,
      readTexts: new Map(),
      wroteValues: new Map(),
    };
    run.ofFormat.set(c.format, ofFormat);
    const text = c.input !== undefined || c.octets !== undefined;
    if (text) ofFormat.texts++;
    if (c.value !== undefined) ofFormat.values++;
    const entries = new Set<string>();
    for (const [entry, times] of tally().asked) {
      run.asked.set(entry, (run.asked.get(entry) ?? 0) + times);
      entries.add(entry.replace(/\(.*$/u, '').replace(/ again$/u, ''));
    }
    const into = text
      ? ofFormat.readTexts
      : c.value !== undefined
        ? ofFormat.wroteValues
        : undefined;
    for (const entry of entries) into?.set(entry, (into.get(entry) ?? 0) + 1);
    for (const name of recordedNames()) run.recorded.add(name);
    const listed = differences[c.id];
    if (listed !== undefined) {
      run.met.add(c.id);
      // A difference that states the port's answer has its case judged again with that answer.
      const gives = listed.gives;
      const restated = Array.isArray(gives)
        ? undefined
        : ((): readonly string[] => {
            const other = restatedCase(c, gives as StatedAnswer);
            return typeof other === 'string' ? [other] : judgeCase(hub, other);
          })();
      const fault = differenceFault(listed, found, abnormal, restated);
      if (fault === undefined) {
        run.differing++;
      } else {
        run.failed++;
        said.push(`${c.id}: ${fault}`);
      }
    } else if (found.length > 0) {
      run.failed++;
      said.push(`${c.id}: ${found.join('; ')}`);
    }
  }
  run.files++;
  return said;
}

/**
 * A difference: its reason, and what the port gives, either the lines its case is found to differ
 * in, or the port's answer as the case would state it ({@link StatedAnswer}).
 */
export interface DifferenceFound {
  readonly why: string;
  readonly gives: readonly string[] | StatedAnswer;
}

/** The case with the answer a difference states in place of its own, or why it is none. */
export function restatedCase(c: HubCase, answer: StatedAnswer): HubCase | string {
  const { accepted, written, refused } = answer;
  const one =
    refused !== undefined
      ? accepted === undefined && written === undefined
      : accepted !== undefined || (written !== undefined && c.value !== undefined);
  if (!one) return 'states no one answer of a case: refused alone, or accepted, or written';
  const { accepted: _a, written: _w, refused: _r, ...rest } = c;
  return {
    ...rest,
    ...(accepted === undefined ? {} : { accepted }),
    ...(written === undefined ? {} : { written }),
    ...(refused === undefined ? {} : { refused }),
  };
}

/**
 * What is wrong of a case listed as a difference, given what its judge found, or `undefined`: a
 * case that holds; one that differs otherwise than the difference states, line for line, or, of a
 * difference that states the port's answer, whose case `restated` with it differs; an end of the
 * judge or of the library that is no refusal; and a difference of no reason.
 */
export function differenceFault(
  listed: DifferenceFound,
  found: readonly string[],
  abnormal: boolean,
  restated?: readonly string[],
): string | undefined {
  if (listed.why.trim() === '') return 'is listed as a difference for no reason';
  if (found.length === 0) return `holds, and is listed as a difference: ${listed.why}`;
  if (abnormal) {
    const lines = found.join('; ');
    return `ends abnormally, or throws what is no refusal, which is never a difference: ${lines}`;
  }
  if (!Array.isArray(listed.gives)) {
    return restated === undefined || restated.length === 0
      ? undefined
      : `differs from the answer its difference states: ${restated.join('; ')}`;
  }
  const want = [...(listed.gives as readonly string[])].sort();
  const got = [...found].sort();
  if (want.length !== got.length || want.some((line, at) => line !== got[at])) {
    return `differs otherwise than its difference states: ${found.join('; ')}`;
  }
  return undefined;
}

/** The commit the checkout states, as the suite's line names it. */
function pinText(hub: Hub): string {
  const stated = checkoutPin(hub);
  if (stated !== undefined) return `at ${stated}`;
  return setting(REQUIRE) === undefined
    ? 'at no stated commit, pin not checked'
    : 'at no stated commit';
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
    `${hub.adapter.hub}'s suite at ${hub.directory}, ` +
    `${pinText(hub)}: ${String(run.files)} files, ` +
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
    ...adapterFaults(hub.adapter),
    ...statedOnFaults(hub),
    ...uncasedFaults(hub),
    ...unaskedEntryFaults(hub.adapter, run),
    ...pinFaults(hub),
  ];
}

/**
 * Each `unasked` member whose question another entry asks instead, where that entry is not asked
 * of every case of its format it could be: a read of each case of a text, a write of each value.
 */
export function unaskedEntryFaults(adapter: Adapter, run: Run): readonly string[] {
  const out: string[] = [];
  for (const [name, fa] of Object.entries(adapter.formats)) {
    for (const [member, why] of Object.entries(fa.unasked ?? {}).sort()) {
      if (typeof why === 'string') continue;
      const other = adapter.formats[why.format];
      const of = run.ofFormat.get(why.format);
      if (other === undefined) {
        out.push(`${name}'s ${member} is asked by ${why.entry} of ${why.format}, no format`);
        continue;
      }
      if (why.format !== name) {
        out.push(
          `${name}'s ${member} is asked by ${why.entry} of ${why.format}, another format's ` +
            "entry, which asks no question of this format's",
        );
        continue;
      }
      // A read, or a write of a text, or its check, is asked of a text; a write, or its check, of
      // a value.
      const text = other.writeText;
      const read =
        other.reads.some((e) => e.name === why.entry) ||
        (text !== undefined && (text.name === why.entry || text.check === why.entry));
      const wrote = (other.writes ?? []).some((e) => e.name === why.entry || e.check === why.entry);
      if (!read && !wrote) {
        out.push(`${name}'s ${member} is asked by ${why.entry}, no entry of ${why.format}`);
        continue;
      }
      const want = read ? (of?.texts ?? 0) : (of?.values ?? 0);
      const got = (read ? of?.readTexts : of?.wroteValues)?.get(why.entry) ?? 0;
      if (want === 0) {
        out.push(`${name}'s ${member} is asked by ${why.entry} of ${why.format}, of no case`);
      } else if (got < want) {
        out.push(
          `${name}'s ${member} is asked by ${why.entry} of ${why.format}, which is asked of ` +
            `${String(got)} of its ${String(want)} cases`,
        );
      }
    }
  }
  return out;
}

/** The commit the hub's checkout states, in `PIN` at its root, or `undefined`. */
export function checkoutPin(hub: Hub): string | undefined {
  const path = join(hub.directory, '..', '..', 'PIN');
  return existsSync(path) ? readFileSync(path, 'utf8').trim() : undefined;
}

/**
 * The checkout held to the adapter's pin: another commit is a fault, and a checkout that states
 * none is one where {@link REQUIRE} is set, as it is in CI.
 */
export function pinFaults(hub: Hub): readonly string[] {
  const stated = checkoutPin(hub);
  if (!/^[0-9a-f]{40}$/u.test(hub.adapter.pin)) {
    return [`the adapter's pin ${hub.adapter.pin} is no full commit`];
  }
  if (stated === undefined) {
    return setting(REQUIRE) === undefined
      ? []
      : [`the checkout states no commit, and ${REQUIRE} is set`];
  }
  return stated === hub.adapter.pin
    ? []
    : [`the checkout is at ${stated}, and the adapter's figures are of ${hub.adapter.pin}`];
}

/**
 * The adapter's faults of its own: a range's text before it with no character beyond U+FFFF, so
 * that a range counted in code points or in octets is read wrongly.
 */
export function adapterFaults(adapter: Adapter): readonly string[] {
  const out: string[] = [];
  // A library none of whose formats takes an option may state no refusal of options.
  const optioned = Object.values(adapter.formats).some((fa) => fa.listing.options.length > 0);
  for (const [name, main] of Object.entries(adapter.formats)) {
    for (const fa of [main, ...(main.also ?? [])]) {
      const of = fa === main ? name : `${name} (${fa.factory})`;
      if (!Array.from(fa.around.before).some((point) => (point.codePointAt(0) ?? 0) > 0xffff)) {
        out.push(`${of}'s around.before holds no character beyond U+FFFF`);
      }
      if (fa.optionsRefusal === undefined && optioned) {
        out.push(`${of} states no optionsRefusal, and the listing states options`);
      }
    }
  }
  return out;
}

/**
 * Each constraint of a format the listing places on the text, or on the value, where the README's
 * tables state it of the other ({@link Readme.statedOn}).
 */
export function statedOnFaults(hub: Hub): readonly string[] {
  const out: string[] = [];
  // The listing is the format's, whichever object of it asks.
  for (const name of Object.keys(hub.adapter.formats)) {
    const format = hub.formats[name];
    if (format === undefined) continue;
    for (const constraint of format.constraints) {
      const stated = hub.readme.statedOn?.get(constraint);
      const listed = onTextConstraint(format, constraint) ? 'text' : 'value';
      if (stated !== undefined && stated !== listed) {
        out.push(
          `${name}'s listing places ${constraint} on the ${listed}, which the README's tables ` +
            `state of the ${stated}`,
        );
      }
    }
  }
  return out;
}

/**
 * Each reason, constraint and limit the listing gives a format that no case of the format states,
 * read or write, unless the adapter's `uncased` names it with why; and each name `uncased` gives
 * that a case states, or that the listing does not give the format.
 */
export function uncasedFaults(hub: Hub): readonly string[] {
  const out: string[] = [];
  const all = hub.suite.files.flatMap((file) => file.cases);
  for (const name of Object.keys(hub.adapter.formats)) {
    const format = hub.formats[name];
    if (format === undefined) continue;
    const listed = new Set([
      ...Object.keys(format.reasons),
      ...format.constraints,
      ...format.writerReasons,
      ...limitNames(hub, name),
    ]);
    const stated = new Set(
      all
        .filter((c) => c.format === name)
        .flatMap((c) => [c.refused?.reason, c.refused?.constraint])
        .filter((one): one is string => one !== undefined),
    );
    const uncased = hub.adapter.uncased?.[name] ?? {};
    // A writer's reason whose row says `no case:` is one no file can hold: no case is owed.
    for (const one of [...listed].sort()) {
      if (!stated.has(one) && uncased[one] === undefined && hub.readme.noCase?.has(one) !== true) {
        out.push(`${name}'s listing gives ${one}, which no case of ${name} states`);
      }
    }
    for (const one of Object.keys(uncased).sort()) {
      if (stated.has(one)) out.push(`${name}'s uncased ${one} is stated by a case of ${name}`);
      else if (!listed.has(one)) out.push(`${name}'s uncased ${one} is not in its listing`);
    }
  }
  for (const name of Object.keys(hub.adapter.uncased ?? {})) {
    if (hub.adapter.formats[name] === undefined) out.push(`the uncased ${name} is no format`);
  }
  return out;
}

/** How a constraint is on the text, as the README's tables state it, for the notes. */
function statedText(hub: Hub, constraint: string): string {
  const stated = hub.readme.statedOn?.get(constraint);
  return stated === undefined
    ? `${constraint} (no table says)`
    : `${constraint} (of the ${stated}, by the README's tables)`;
}

/**
 * What the adapter does not ask, each a line, by format, for the proofs' output: each member
 * unasked and why, each export set aside, each format that takes no caller's refusal, reads no
 * strings or no octets, leaves some values unwritten, or has constraints on the text, of which no
 * value is read again; each read that takes one end; each name the README states in prose
 * alone; and each limit whose negative case is held to the adapter's figure alone.
 */
export function adapterNotes(hub: Hub): readonly string[] {
  const adapter = hub.adapter;
  const out: string[] = [];
  // A refused case of each format is judged, so that its refusals are seen: a method of theirs
  // that takes arguments, and a caller's refusal that keeps nothing the library handed it.
  REFUSAL_METHODS.clear();
  UNHANDED.clear();
  for (const format of Object.keys(adapter.formats)) {
    const c = callerProofCase(hub, adapter, format);
    if (c !== undefined) judgeCase(hub, c);
  }
  const all = hub.suite.files.flatMap((file) => file.cases);
  for (const [name, main] of Object.entries(adapter.formats)) {
    const texts = all.filter((c) => c.format === name && (c.input ?? c.octets) !== undefined);
    const octets = texts.some((c) => c.octets !== undefined);
    const altered = alteredAccepted(main, texts);
    if (altered.accepted > 0) {
      out.push(
        `${name}: of its ${String(altered.asked)} refusals asked again of the text altered, ` +
          `${String(altered.accepted)} are accepted so, and their messages are compared with none`,
      );
    }
    for (const fa of [main, ...(main.also ?? [])]) {
      const of = fa === main ? name : `${name} (${fa.factory})`;
      const format = hub.formats[name];
      if (
        format?.writesValue === true &&
        !all.some((c) => c.format === name && c.value !== undefined)
      ) {
        out.push(`${of}: states it writes values, and no case holds one`);
      }
      if (fa.optionsRefusal === undefined) out.push(`${of}: takes no options`);
      if (fa.standard?.of !== undefined) {
        out.push(
          `${of}: its standard, ${fa.standard.name}, is made over the export ${fa.standard.of}`,
        );
      }
      if (fa.valueTexts !== undefined) {
        // Each string set aside, by the cases that hold it, so that a wrong claim is seen.
        const valueTexts = fa.valueTexts;
        const aside = new Map<string, number>();
        for (const one of all) {
          if (one.format !== name || (one.value ?? one.accepted) === undefined) continue;
          const given = valueTexts(one);
          for (const text of textsOf(one.value ?? one.accepted ?? [])) {
            if (!given.includes(text)) aside.set(text, (aside.get(text) ?? 0) + 1);
          }
        }
        const named = [...aside.keys()].sort();
        const shown = named.slice(0, VALUE_TEXTS_SHOWN).map((text) => {
          const cases = aside.get(text) ?? 0;
          return `${JSON.stringify(text)} (${String(cases)} ${cases === 1 ? 'case' : 'cases'})`;
        });
        const rest = named.length - shown.length;
        out.push(
          `${of}: valueTexts sets aside ${String(named.length)} strings of its cases' values, ` +
            `keys among them, as no text a caller gave: ${shown.length === 0 ? 'none' : shown.join(', ')}` +
            (rest > 0
              ? `, and ${String(rest)} more, past the first ${String(VALUE_TEXTS_SHOWN)}`
              : ''),
        );
      }
      if (format?.readsText === false) {
        out.push(
          `${of}: reads no text; a case of the empty text is judged by the adapter's more alone, ` +
            "and no refusal's field is planted in it",
        );
      }
      const onValueOf = format?.constraints.some((one) => !onTextConstraint(format, one)) === true;
      if (fa.readAgain === undefined && onValueOf) {
        out.push(
          `${of}: reads again with the case's options and no figure of its own; a figure the ` +
            'README gives the read again is held to no adapter',
        );
      }
      if (UNHANDED.has(fa.factory)) {
        out.push(`${of}: a caller's refusal keeps nothing the library handed it, and none is held`);
      }
      const ranged = fa.reads.some((entry) => entry.ranged !== false);
      if (fa.rangedCase !== undefined && ranged) {
        const asked = texts.filter((c) => fa.rangedCase?.(c) === true).length;
        if (asked < texts.length) {
          out.push(
            `${of}: a range is asked of ${String(asked)} of its ${String(texts.length)} texts`,
          );
        }
      }
      if (octets && fa.readsOctets !== false) {
        if (fa.aroundOctets === undefined) {
          out.push(
            `${of}: the octets about a range are around's, as UTF-8, so a read that decodes all ` +
              'it is given is not found',
          );
        }
        if ((fa.octetForms ?? []).length === 0) {
          out.push(
            `${of}: octets are asked as a Uint8Array alone, and no other form of the host's`,
          );
        }
      }
      for (const [member, why] of Object.entries(fa.unasked ?? {}).sort()) {
        out.push(
          typeof why === 'string'
            ? `${of}: ${member} is unasked: ${why}`
            : `${of}: ${member} is unasked, asked by ${why.format}'s ${why.entry}: ${why.why}`,
        );
      }
      if (fa.callerRefusals === false) out.push(`${of}: takes no caller's refusal`);
      if (fa.readsStrings === false) out.push(`${of}: reads no strings`);
      if (fa.readsOctets === false) out.push(`${of}: reads no octets`);
      if (fa.unwritten !== undefined) out.push(`${of}: writes some values not, each counted`);
      const onText =
        format === undefined
          ? []
          : format.constraints.filter((one) => onTextConstraint(format, one));
      if (onText.length > 0) {
        out.push(
          `${of}: no value is read again for its constraints on the text, ` +
            onText.map((one) => statedText(hub, one)).join(', '),
        );
      }
      for (const entry of fa.reads.filter((e) => e.takes !== undefined && e.ranged !== false)) {
        const other = entry.takes === 'from' ? 'to' : 'from';
        out.push(
          `${of}: ${entry.name} takes ${String(entry.takes)} alone, and no ${other} is planted`,
        );
      }
    }
  }
  for (const [name, why] of Object.entries(adapter.exports.setAside).sort()) {
    out.push(`the export ${name} is set aside: ${why}`);
  }
  for (const [format, names] of Object.entries(adapter.uncased ?? {}).sort()) {
    for (const [one, why] of Object.entries(names).sort()) {
      out.push(`${format}: ${one} is stated by no case: ${why}`);
    }
  }
  for (const format of Object.keys(adapter.formats).sort()) {
    for (const one of [...(hub.formats[format]?.writerReasons ?? [])].sort()) {
      const why = hub.readme.noCase?.get(one);
      if (why !== undefined) {
        out.push(`${format}: ${one} is stated by no case, as the README's row says: ${why}`);
      }
    }
  }
  for (const [field, kind] of Object.entries(adapter.refusalFields).sort()) {
    if (typeof kind === 'string') continue;
    out.push(`the refusal's field ${field} holds ${kindText(kind)}`);
  }
  const refusing = all.filter((c) => c.refused !== undefined && c.refused.options !== true);
  out.push(
    `the stack is read for one refusal a case, of the ${String(refusing.length)} cases that refuse`,
  );
  for (const method of [...REFUSAL_METHODS].sort()) {
    out.push(`the refusal's method ${method} takes arguments, and is not called`);
  }
  for (const [key, heading] of Object.entries(adapter.untabled ?? {}).sort()) {
    out.push(`the ${key} is named in prose alone, under ${heading}`);
  }
  for (const limit of hub.readme.limits) {
    if (limit.bound !== undefined && limit.bound.low === limit.bound.high) {
      out.push(
        `the limit ${limit.refusal} of ${limit.reads.join(', ')} states one end, ` +
          `${String(limit.bound.high)}: a negative case of it is held to the adapter's figure`,
      );
    }
  }
  return out;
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
  const faults: string[] = [];
  const index = adapter.exports.index;
  for (const fa of Object.values(adapter.formats).flatMap((one) => [one, ...(one.also ?? [])])) {
    if (fa.factoryExported !== false && fa.factoryExports === undefined) asked.add(fa.factory);
    const of = fa.standard?.of;
    if (fa.standard !== undefined && of !== undefined) {
      asked.add(of);
      if (Reflect.get(index, of) === undefined) {
        faults.push(`${fa.standard.name} is made over ${of}, which is no export of the package`);
      }
    } else if (fa.standard !== undefined) {
      asked.add(fa.standard.name);
      if (Reflect.get(index, fa.standard.name) !== fa.standard.format) {
        faults.push(`${fa.standard.name} is not the package's export of that name`);
      }
    }
    for (const name of fa.factoryExports ?? []) asked.add(name);
    if (fa.violations !== undefined) asked.add(fa.violations.name);
    if (fa.optionsRefusedBy !== undefined) asked.add(fa.optionsRefusedBy);
    for (const entry of [
      ...fa.reads,
      ...(fa.writes ?? []),
      ...(fa.writeText ? [fa.writeText] : []),
    ]) {
      if (entry.exported !== undefined) asked.add(entry.exported);
    }
    if ((fa.optionsRefusal as unknown) === Error) {
      faults.push(`${fa.factory}'s refusal of options is Error, which any throw is`);
    }
  }
  const aside = adapter.exports.setAside;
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
      : { standard: { ...standard, format: wrap(standard.format, false) } }),
  };
  return { ...adapter, formats: { ...adapter.formats, [format]: planted } };
}

/** The objects a plant made, each with the format it was made of. */
const PLANTED = new WeakMap<object, unknown>();

/** The format a plant was made of, through every plant on it, or `value` itself. */
function unplanted(value: unknown): unknown {
  let at = value;
  while (typeof at === 'object' && at !== null && PLANTED.has(at)) at = PLANTED.get(at);
  return at;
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
  const frozen = Object.freeze(out);
  PLANTED.set(frozen, made);
  return frozen;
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
  counts?: (line: string) => boolean,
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
      if (differences.length > 0 && (counts === undefined || differences.some(counts))) {
        out.push({ id: c.id, differences });
      }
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
    [fa.factory, () => makeOf(fa, undefined, false)],
    ...(fa.callerRefusals === false
      ? []
      : [[`${fa.factory} with the reader's refusals`, () => makeOf(fa, undefined, true)] as const]),
    ...(fa.standard === undefined
      ? []
      : [[fa.standard.name, () => (fa.standard as { format: object }).format] as const]),
  ];
  const faults: string[] = [];
  for (const [name, make] of made) {
    const object = make();
    // A data member is asked where heldLength reads it, or is set aside as unasked.
    const read = new Set<string>();
    const watched = new Proxy(object, {
      get: (target, key, receiver) => {
        if (typeof key === 'string') read.add(key);
        return Reflect.get(target, key, receiver) as unknown;
      },
    });
    outcomeOf(() => fa.heldLength?.(watched));
    for (const m of dataMembers(object)) {
      if (!read.has(m) && fa.unasked?.[m] === undefined) {
        faults.push(`${name} has the data member ${m}, which is neither read nor unasked`);
      }
    }
    const members = functionMembers(object);
    for (const m of members.filter((one) => !asked.includes(one))) {
      faults.push(`${name} has the member ${m}, which no entry asks`);
    }
    const data = dataMembers(object);
    for (const m of asked.filter((one) => !members.includes(one) && !data.includes(one))) {
      faults.push(`${name} has no member ${m}, which an entry asks`);
    }
  }
  return faults;
}

/**
 * The function members of a format, by name, which the reflection test holds the entries to: its
 * own and those it inherits, short of `Object.prototype`'s.
 */
export function functionMembers(format: object): readonly string[] {
  return membersOf(format).filter((key) => typeof Reflect.get(format, key) === 'function');
}

/** The members of a format that are no function, its own and those it inherits. */
export function dataMembers(format: object): readonly string[] {
  return membersOf(format).filter((key) => typeof Reflect.get(format, key) !== 'function');
}

/** The string keys of an object and of its prototypes, short of `Object.prototype`'s. */
function membersOf(format: object): readonly string[] {
  const keys = new Set<string>();
  for (let at: object | null = format; at !== null && at !== Object.prototype;) {
    for (const key of Reflect.ownKeys(at)) {
      if (typeof key === 'string' && key !== 'constructor') keys.add(key);
    }
    at = Object.getPrototypeOf(at) as object | null;
  }
  return [...keys].sort();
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
  const verdicts = new Set([
    ...fa.reads.filter((entry) => entry.kind === 'whether').map((entry) => entry.name),
    ...[...(fa.writes ?? []), ...(fa.writeText === undefined ? [] : [fa.writeText])].flatMap(
      (entry) => (entry.check === undefined ? [] : [entry.check]),
    ),
  ]);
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
    const kinds = new Set<string>();
    const verdict = sameVerdictMember(kinds);
    const right = plantedAdapter(adapter, format, (made) => withMember(made, member, verdict));
    const answered = failingCases(hub, planted, format).length > 0;
    // A member that answers a boolean alone, a read whether or a write's check, has no wrong
    // answer of the right verdict to plant: its suite is not judged again for nothing.
    if (answered && verdicts.has(member)) continue;
    // The plant of the right verdict is run first, since what it answered says whether it
    // planted anything: a boolean answer is its verdict, and no wrong answer of it is planted.
    const seen = answered && failingCases(hub, right, format).length > 0;
    if (answered && (seen || !(kinds.has('value') || kinds.has('thrown')))) continue;
    if (answered) {
      unseen.push(`${member}, answering of the right verdict and wrongly`);
      continue;
    }
    unseen.push(
      answers.size === 1
        ? `${member}, which answers ${[...answers][0] ?? ''} of every case it is asked, so no ` +
            'stale answer of it differs'
        : member,
    );
  }
  return unseen;
}

/**
 * A planting of a member that answers each call with the verdict the call gives and what the
 * call before of that verdict gave: the value of the last call that answered one, or the refusal
 * of the last that refused. `kinds` gains each kind it answered so, where the answer differs
 * from the call's own: a boolean answer is none, and so is nothing, which a quiet read answers of
 * a text it refuses.
 */
export function sameVerdictMember(
  kinds: Set<string>,
): (original: (...args: unknown[]) => unknown) => (...args: unknown[]) => unknown {
  let value: { readonly v: unknown } | undefined;
  let thrown: { readonly t: unknown } | undefined;
  return (original) =>
    (...args) => {
      const now = outcomeOf(() => original(...args));
      if ('value' in now) {
        // A boolean is a verdict, and so is nothing, the answer of a quiet read that refuses.
        if (typeof now.value === 'boolean' || now.value === undefined) return now.value;
        const before = value;
        value = { v: now.value };
        if (before === undefined) return now.value;
        // Only an answer that differs from the call's own is a plant.
        if (describeAnswer(before.v) !== describeAnswer(now.value)) kinds.add('value');
        return before.v;
      }
      const before = thrown;
      thrown = { t: now.thrown };
      const told = (t: unknown) => `${describeThrown(t)} ${describeAnswer(t)}`;
      if (before !== undefined && told(before.t) !== told(now.thrown)) kinds.add('thrown');
      throw (before ?? { t: now.thrown }).t;
    };
}

/**
 * The plants of a format's refusal of options, of the first case of `format` whose options are
 * refused: the factory throwing an `Error`, the other of `RangeError` and `TypeError`, and the
 * library's own refusal of a text, each of which must fail the case. The plants unseen.
 */
export function optionsRefusalProof(hub: Hub, adapter: Adapter, format: string): readonly string[] {
  const fa = adapter.formats[format];
  if (fa === undefined) return [`${format} is of no format of the adapter`];
  const all = hub.suite.files.flatMap((file) => file.cases);
  const judged = (o: HubCase) =>
    o.format === format &&
    marksOf(hub, adapter, o).skipping.length === 0 &&
    adapter.differences?.[o.id] === undefined;
  const c = all.find((o) => judged(o) && o.refused?.options === true);
  if (c === undefined) return [];
  const base = judgeCase({ ...hub, adapter }, c);
  if (base.length > 0) return [`with nothing planted, ${c.id} fails: ${base.join('; ')}`];
  // The library's own refusal, of the first case of the format refused for its text.
  const own = all.find((o) => judged(o) && o.refused !== undefined && o.input !== undefined);
  const ownThrown =
    own === undefined
      ? undefined
      : (() => {
          const read = fa.reads.find((e) => e.kind === 'raising');
          if (read === undefined) return undefined;
          const made = outcomeOf(() => makeOf(fa, own.options, false));
          if (!('value' in made)) return undefined;
          const outcome = outcomeOf(() => callMember(made.value, read.name, [own.input]));
          return 'thrown' in outcome ? outcome.thrown : undefined;
        })();
  const other = (fa.optionsRefusal as unknown) === RangeError ? TypeError : RangeError;
  const plants: readonly (readonly [string, () => unknown])[] = [
    ['an Error', () => new Error('planted')],
    [other.name, () => new other('planted')],
    ...(ownThrown === undefined
      ? []
      : [["the library's refusal of a text", () => ownThrown] as const]),
  ];
  const unseen: string[] = [];
  for (const [what, thrown] of plants) {
    // The factory is still asked, so that the plant differs from the port by the class alone.
    const planted: FormatAdapter = {
      ...fa,
      make: (options, caller) => {
        outcomeOf(() => makeOf(fa, options, caller));
        throw thrown();
      },
    };
    const withPlant = { ...adapter, formats: { ...adapter.formats, [format]: planted } };
    if (judgeCase({ ...hub, adapter: withPlant }, c).length === 0)
      unseen.push(`${what}, of ${c.id}`);
  }
  return unseen;
}

/**
 * The README's default and ceiling of `max_length` of `format`, held to what its formats hold,
 * read through the adapter's `heldLength`: the standard format, or one of no option, the
 * default, and one made at the ceiling the ceiling; one made past the ceiling is refused as
 * options. A format with a row and no `heldLength` is a fault. A row that holds only `with`
 * options is not held.
 */
export function lengthFaults(hub: Hub, adapter: Adapter, format: string): readonly string[] {
  const fa = adapter.formats[format];
  const row = hub.readme.lengthDefaults.find(
    (r) => r.formats.includes(format) && r.with.length === 0,
  );
  if (fa === undefined || row === undefined) return [];
  const held = fa.heldLength;
  if (held === undefined) return [`${format} has a default of max_length, and no heldLength`];
  const out: string[] = [];
  const standard = fa.standard?.format ?? outcomeOf(() => makeOf(fa, undefined, false));
  const plain = 'value' in standard ? standard.value : standard;
  if (typeof plain === 'object' && plain !== null && !('thrown' in plain)) {
    const got = held(plain);
    if (got === undefined || Number(got) !== row.default) {
      out.push(
        `${format}'s standard format holds max_length ${String(got)}, not ${String(row.default)}`,
      );
    }
  }
  const atCeiling = outcomeOf(() => makeOf(fa, { max_length: row.ceiling }, false));
  if (!('value' in atCeiling)) {
    out.push(`${format} made at its ceiling threw ${describeThrown(atCeiling.thrown)}`);
  } else {
    const got = held(atCeiling.value);
    if (got === undefined || Number(got) !== row.ceiling) {
      out.push(
        `${format} made at its ceiling holds max_length ${String(got)}, not ${String(row.ceiling)}`,
      );
    }
  }
  const past = outcomeOf(() => makeOf(fa, { max_length: row.ceiling + 1 }, false));
  if ('value' in past) {
    out.push(`${format} made past its ceiling, at ${String(row.ceiling + 1)}, makes a format`);
  } else if (!refusesOptions(fa, past.thrown)) {
    out.push(
      `${format} made past its ceiling threw ${describeThrown(past.thrown)}, no refusal of options`,
    );
  }
  return out;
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
  // Each ranged member: a ranged read, after its text and its extra arguments, and a ranged
  // write of a text, after its text; and the ends each takes.
  const members: { name: string; at: number; takes?: 'from' | 'to'; hosts: readonly string[] }[] =
    fa.reads
      .filter((e) => e.ranged !== false)
      .map((e) => ({
        name: e.name,
        at: 1 + (e.extra?.length ?? 0),
        ...(e.takes === undefined ? {} : { takes: e.takes }),
        hosts: ['string', 'object'],
      }));
  if (fa.writeText?.ranged === true) {
    members.push({ name: fa.writeText.name, at: 1, hosts: ['string'] });
  }
  for (const member of members) {
    for (const [side, host] of RANGE_PLANTS) {
      if (!member.hosts.includes(host)) continue;
      if (host === 'object' && fa.readsOctets === false) continue;
      if (host === 'string' && fa.readsStrings === false) continue;
      // A read that takes one end is planted at that end alone: `from` moved to the text's
      // start, or `to` to its end.
      if (member.takes === 'from' && side === 'end') continue;
      if (member.takes === 'to' && side === 'start') continue;
      const at = member.at;
      const planted = plantedAdapter(adapter, format, (made) =>
        withMember(made, member.name, (original) => (...args) => {
          const text = args[0];
          if (args[at] === undefined || typeof text !== host) return original(...args);
          const moved = [...args];
          if (member.takes === 'to') moved[at] = (text as Text).length;
          else if (side === 'start') moved[at] = 0;
          else moved[at + 1] = (text as Text).length;
          return original(...moved);
        }),
      );
      // The case must fail by the read of a range of that host's form, not by another form.
      const ofRange =
        host === 'string'
          ? (line: string) => line.includes('(a range of a string)')
          : (line: string) => /\(a range of (octets|UTF-8)\)/u.test(line);
      if (failingCases(hub, planted, format, 1, undefined, ofRange).length === 0) {
        unseen.push(
          `${member.name} to its ${side}, of ${host === 'string' ? 'a string' : 'octets'}`,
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
  const listed = hub.formats[format];
  // A case of the empty text of a format that reads none is asked of `more` alone, which no
  // plant reaches.
  const judged = (o: HubCase): boolean =>
    o.format === format &&
    o.input !== undefined &&
    (listed === undefined || !textless(listed, o)) &&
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
  describe(`what the reader of ${adapter.hub} does not ask`, () => {
    it('is named, each on a line', () => {
      const notes = adapterNotes(opened);
      // Written to the process's output, which the test runner shows of a test that passes.
      process.stdout.write(
        `${adapter.hub}'s reader does not ask:\n${notes.map((n) => `  ${n}\n`).join('')}`,
      );
      expect(notes.every((n) => n.trim() !== '')).toBe(true);
    });
  });
  describe(`the reader of ${adapter.hub}, given a wrong answer of the library`, () => {
    for (const [format, main] of Object.entries(adapter.formats)) {
      // Each object of the format is proved alone, as an adapter of its own.
      for (const [at, fa] of [main, ...(main.also ?? [])].entries()) {
        const name = at === 0 ? format : `${format} (${fa.factory})`;
        const { also: _also, ...one } = fa;
        const alone = byFormat(opened, format, one);
        // A further object of no writes asks no write, as the run asks it.
        const hub = at > 0 && fa.writes === undefined ? { ...alone, writeless: true } : alone;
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

        it(`fails a case of ${name}'s options refused by a throw of another class`, () => {
          expect(optionsRefusalProof(hub, adapter, format)).toEqual([]);
        });

        it(`holds ${name}'s max_length to the README's default and ceiling`, () => {
          expect(lengthFaults(hub, adapter, format)).toEqual([]);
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
