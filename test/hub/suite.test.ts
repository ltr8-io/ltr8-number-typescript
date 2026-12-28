import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import {
  readReadme,
  describeThrown,
  lengthCeiling,
  answerText,
  breaks,
  capabilitiesOf,
  capabilityFaults,
  codePointIndex,
  codePointOfOctet,
  countsFaults,
  fileText,
  type Format,
  formatsOf,
  type HubCase,
  type Json,
  lengthBound,
  limitsOf,
  namesConstraint,
  octetCodePoints,
  type Readme,
  readSuite,
  figure,
  leadingNames,
  namesIn,
  onValue,
  readmeOf,
  tableRows,
  unaskedFaults,
  unrequiredFaults,
  utf8Index,
  versionOf,
} from './suite.js';

/** The shared reader's functions of the contract, by cases of no library's. */

const FORMAT: Format = {
  options: ['max_length', 'min_length', 'max_items', 'strict'],
  reasons: { END: true, EMPTY: false, RANGE: true },
  constraints: ['max_length', 'min_length', 'max_items'],
  textConstraints: ['min_length'],
  twoUnitLengths: ['max_length'],
  writes: false,
  writesValue: true,
  writerReasons: ['YEAR', 'RANGE'],
  writerOptions: ['strict'],
};

const README: Readme = {
  version: 3,
  limits: [],
  lengthDefaults: [
    { formats: ['x'], with: [], default: 4, ceiling: 32 },
    { formats: ['y'], with: ['strict'], default: 8, ceiling: 64 },
  ],
  writerReasons: [],
  writerOptions: [],
  digitBounds: [],
  exactBounds: [],
  unbroken: [{ name: 'max_items', formats: ['x'] }],
  capabilities: new Map(),
  tabled: {},
  ofFormats: {},
  named: new Map(),
};

/** The directories written, each removed when the file's tests end. */
const DIRECTORIES: string[] = [];
afterAll(() => {
  for (const directory of DIRECTORIES) rmSync(directory, { recursive: true, force: true });
});

/** A directory holding `files`, each a name and its text. */
function directoryOf(files: Readonly<Record<string, string>>): string {
  const directory = mkdtempSync(join(tmpdir(), 'ltr8-suite-'));
  DIRECTORIES.push(directory);
  for (const [name, text] of Object.entries(files)) writeFileSync(join(directory, name), text);
  return directory;
}

/** The case as the reader reads it, or the fault it finds in it. */
function read(raw: Readonly<Record<string, Json>>, format: Format = FORMAT): HubCase | string {
  const directory = directoryOf({
    'f.json': fileText('f', 'It is a family.', [{ id: 'f.1', format: 'x', ...raw }]),
  });
  const file = readSuite(directory, { x: format }, README).files[0];
  return file?.cases[0] ?? file?.faults[0]?.fault.replace(/^f\.1: /u, '') ?? 'no case and no fault';
}

function refusalOf(raw: Readonly<Record<string, Json>>, format: Format = FORMAT): unknown {
  const c = read(raw, format);
  return typeof c === 'string' ? c : c.refused;
}

describe('the version of a suite', () => {
  it('is version 3, stated before the contract, and no other', () => {
    const line = 'The cases are written to version 3 of the case format.';
    expect(versionOf(`${line}\n`)).toBe(3);
    expect(versionOf(`<!-- common: begin -->\n${line}\n`)).toEqual({
      file: 'README.md',
      fault: 'states no version of the case format, and this reader reads version 3',
    });
    expect(versionOf(line.replace('3', '2'))).toEqual({
      file: 'README.md',
      fault: 'states version 2, and this reader reads version 3',
    });
    expect(versionOf(undefined)).toEqual({
      file: 'README.md',
      fault: 'there is none, and this reader reads version 3',
    });
  });
});

describe('a refusal of a case', () => {
  it('holds a count beside a constraint that bounds a length, and beside no other', () => {
    expect(refusalOf({ input: 'abcd', refused: { constraint: 'min_length', count: 4 } })).toEqual({
      constraint: 'min_length',
      count: 4,
    });
    expect(refusalOf({ input: 'abcd', refused: { constraint: 'min_length' } })).toBe(
      'its constraint min_length bounds a length, and the refusal holds no count',
    );
    expect(refusalOf({ input: 'a', refused: { constraint: 'max_items', count: 1 } })).toBe(
      'its refusal holds a count beside no constraint that bounds a length',
    );
    expect(refusalOf({ input: 'a', refused: { reason: 'END', index: 1, count: 1 } })).toBe(
      'its refusal holds a count beside no constraint that bounds a length',
    );
  });

  it('of a length that counts the value holds its count whatever the text', () => {
    // Here `max_length` counts the value, and its text of 2 is within the default of 4.
    const ofValue: Format = { ...FORMAT, twoUnitLengths: [], valueLengths: ['max_length'] };
    expect(
      refusalOf({ input: 'ab', refused: { constraint: 'max_length', count: 5 } }, ofValue),
    ).toEqual({ constraint: 'max_length', count: 5 });
    // Such a length is on the value, so its text is read again; one of the text is not.
    expect(onValue(ofValue, { constraint: 'max_length', count: 5 })).toBe(true);
    expect(onValue({ ...ofValue, valueLengths: [] }, { constraint: 'max_length', count: 5 })).toBe(
      false,
    );
  });

  it('of a length of two units holds a count exactly where the text breaks its bound', () => {
    // The default `max_length` is 4.
    expect(refusalOf({ input: 'abcde', refused: { constraint: 'max_length', count: 5 } })).toEqual({
      constraint: 'max_length',
      count: 5,
    });
    expect(refusalOf({ input: 'abc', refused: { constraint: 'max_length' } })).toEqual({
      constraint: 'max_length',
    });
    expect(refusalOf({ input: 'abc', refused: { constraint: 'max_length', count: 3 } })).toBe(
      'its max_length is of two units, its text within the bound, and it holds a count',
    );
    expect(refusalOf({ input: 'abcde', refused: { constraint: 'max_length' } })).toBe(
      'its constraint max_length bounds a length, and the refusal holds no count',
    );
    expect(
      refusalOf({
        options: { max_length: 8 },
        input: 'abcde',
        refused: { constraint: 'max_length' },
      }),
    ).toEqual({ constraint: 'max_length' });
    // Of octets, each maximal subpart of an ill-formed sequence counts one: `ed a0 80` is three.
    expect(refusalOf({ octets: 'eda080', refused: { constraint: 'max_length' } })).toEqual({
      constraint: 'max_length',
    });
    expect(refusalOf({ octets: 'eda080eda080', refused: { constraint: 'max_length' } })).toBe(
      'its constraint max_length bounds a length, and the refusal holds no count',
    );
    // A write's refusal for such a length always holds one.
    expect(refusalOf({ value: 'a', refused: { constraint: 'max_length' } })).toBe(
      'its constraint max_length bounds a length, and the refusal holds no count',
    );
  });

  it("of a value is a constraint, a read's reason or a writer's, with no index", () => {
    expect(refusalOf({ value: 'a', refused: { reason: 'YEAR' } })).toEqual({ reason: 'YEAR' });
    expect(refusalOf({ value: 'a', refused: { reason: 'END' } })).toEqual({ reason: 'END' });
    expect(refusalOf({ value: 'a', refused: { reason: 'END', index: 0 } })).toBe(
      'refuses a value at an index, and a value has no position',
    );
    expect(refusalOf({ input: 'a', refused: { reason: 'YEAR' } })).toBe(
      "its reason YEAR is a writer's alone, beside a text read",
    );
    expect(refusalOf({ value: 'a', refused: { constraint: 'max_items' } })).toBe(
      'holds a value refused for max_items, which the README says no write breaks',
    );
  });

  it('names a position exactly where its reason does, within its text', () => {
    expect(refusalOf({ input: '', refused: { reason: 'EMPTY' } })).toEqual({ reason: 'EMPTY' });
    expect(refusalOf({ input: '', refused: { reason: 'EMPTY', index: 0 } })).toBe(
      'its reason EMPTY names no position, and it states an index',
    );
    expect(refusalOf({ input: 'a', refused: { reason: 'END' } })).toBe(
      'its reason END names a position, and it states no index',
    );
    expect(refusalOf({ input: 'a\u{1F600}', refused: { reason: 'END', index: 2 } })).toEqual({
      reason: 'END',
      index: 2,
    });
    expect(refusalOf({ input: 'a\u{1F600}', refused: { reason: 'END', index: 3 } })).toBe(
      'its index 3 is past the end of its text, of length 2',
    );
    expect(refusalOf({ octets: 'ff', refused: { reason: 'END', index: 1 } })).toEqual({
      reason: 'END',
      index: 1,
    });
    expect(refusalOf({ octets: 'ff', refused: { reason: 'END', index: 2 } })).toBe(
      'its index 2 is past the end of its text, of length 1',
    );
  });
});

describe('a format answered by its text alone, or only whether', () => {
  it('holds no written and no value, and answers a boolean', () => {
    const byText: Format = { ...FORMAT, writesByText: true };
    expect(read({ input: 'a', accepted: 'a', written: 'a' }, byText)).toBe(
      'holds written, and x is written by its text alone',
    );
    expect(read({ value: 'a', written: 'a' }, byText)).toBe(
      'holds a value, and x is written by its text alone',
    );
    const whether: Format = { ...FORMAT, answersWhether: true };
    expect(read({ input: 'a', accepted: 'a' }, whether)).toBe(
      'its accepted is no boolean, and x answers only whether',
    );
    expect(read({ input: 'a', refused: { reason: 'END', index: 0 } }, whether)).toBe(
      'holds a text refused, and x answers only whether a text is of it',
    );
  });
});

describe('a file of a suite', () => {
  const lines = fileText('f', 'It is a family.', [
    { id: 'f.1', format: 'x', input: 'a', accepted: 'a' },
  ]);
  const faults = (text: string): readonly string[] =>
    readSuite(directoryOf({ 'f.json': text }), { x: FORMAT }, README).files[0]?.faults.map(
      (f) => f.fault,
    ) ?? [];

  it('is laid out as the contract fixes, and no other way', () => {
    expect(faults(lines)).toEqual([]);
    expect(faults(lines.replace('"input": "a"', '"input":  "a"'))[0]).toMatch(/^is not laid out/u);
    expect(
      faults(lines.replace('"format": "x", "input": "a"', '"input": "a", "format": "x"'))[0],
    ).toMatch(/^is not laid out/u);
    expect(faults(lines.replace('"a"}', '"\u00e9"}'))[0]).toEqual(
      expect.stringMatching(/^byte [0-9]+ is 0xc3, neither printable ASCII nor a line feed$/u),
    );
  });

  it('holds each id once in the whole suite, and of its own family', () => {
    const twice = fileText('f', 'It is a family.', [
      { id: 'f.1', format: 'x', input: 'a', accepted: 'a' },
      { id: 'f.1', format: 'x', input: 'b', accepted: 'b' },
      { id: 'g.1', format: 'x', input: 'c', accepted: 'c' },
    ]);
    expect(faults(twice)).toEqual([
      'f.1: the id is also in f.json',
      'g.1: its id "g.1" is not f.NAME',
    ]);
  });

  it('is a regular file, and a suite holds at least one with a case', () => {
    const directory = directoryOf({ 'f.json': lines });
    mkdirSync(join(directory, 'd.json'));
    symlinkSync(join(directory, 'f.json'), join(directory, 'l.json'));
    const suite = readSuite(directory, { x: FORMAT }, README);
    expect(suite.files.map((f) => f.name)).toEqual(['f.json']);
    expect(suite.faults.map((f) => f.fault)).toEqual([
      'is named as a file of the suite and is no regular file',
      'is named as a file of the suite and is no regular file',
    ]);
    expect(readSuite(directoryOf({}), { x: FORMAT }, README).faults[0]?.fault).toBe(
      'the suite holds no .json file',
    );
    const empty = directoryOf({ 'f.json': fileText('f', 'It is a family.', []) });
    expect(readSuite(empty, { x: FORMAT }, README).faults[0]?.fault).toBe(
      'no file of the suite holds a case',
    );
  });
});

describe('the README outside the contract', () => {
  const readme = [
    'The cases are written to version 3 of the case format.',
    '',
    "## The writer's reasons",
    '',
    '| Reason | Of | What is wrong |',
    '|---|---|---|',
    '| `YEAR` | `x`, `y` | a year past `9999` |',
    '',
    "## The writer's options",
    '',
    "No option of this library is a writer's.",
    '',
    '## The limits',
    '',
    'No refusal of this library is a limit.',
    '',
    '| `max_length` of | Default | Ceiling |',
    '|---|---:|---:|',
    '| `x` | 64 | 512 |',
    '| `y`, with `strict` | 1,024 | 8,192 |',
    '',
    '## The capabilities',
    '',
    '| Capability | Cases |',
    '|---|---:|',
    '| `write_reasons` | 1 |',
    '| `count` | 0 |',
    '',
  ].join('\n');
  const faultsOf = (text: string): readonly string[] => {
    const read = readmeOf(text, 3);
    return 'version' in read ? [] : read.map((f) => f.fault);
  };

  it("reads a figure as the hub's ltr8cases.py does, and nothing else as one", () => {
    expect(figure('64')).toBe(64);
    expect(figure('1,024')).toBe(1024);
    expect(figure('8 KiB')).toBe(8192);
    expect(figure('16 MiB')).toBe(16 * 1024 * 1024);
    for (const none of ['16 GiB', '16  MiB', '16 mib', '16MiB', '1,24', '1024,', ' 64', '-1', '']) {
      expect(figure(none), none).toBeUndefined();
    }
  });

  it('is its tables by their first header cell, each row its cells', () => {
    const section = ['| Other | Of |', '|---|---|', '| `A` | `x` |', '', 'Text.', ''];
    expect(tableRows(section, 'Reason')).toBeUndefined();
    expect(tableRows(['| Reason | Of |', '|:--|--:|', '| `A` | `x`, `y` |'], 'Reason')).toEqual([
      ['`A`', '`x`, `y`'],
    ]);
    expect(namesIn('`a` and `b`')).toEqual(['a', 'b']);
    expect(leadingNames('`x`, with `strict`, `y` (and `z`)')).toEqual(['x', 'y']);
  });

  it("holds each `max_length`'s default, with the options of its row, and its ceiling eight times", () => {
    const faults: string[] = [];
    expect(limitsOf(readme.split('\n'), faults)).toEqual({
      limits: [],
      lengthDefaults: [
        { formats: ['x'], with: [], default: 64, ceiling: 512 },
        { formats: ['y'], with: ['strict'], default: 1024, ceiling: 8192 },
      ],
    });
    expect(faults).toEqual([]);
    expect(faultsOf(readme)).toEqual([]);
    expect(faultsOf(readme.replace('8,192', '8,000'))).toEqual([
      'the ceiling of max_length of y is 8,000, not eight times its default 1,024',
    ]);
    expect(faultsOf(readme.replace('| `x` | 64 | 512 |', '| `x` | 16 MiB | 128 MiB |'))).toEqual(
      [],
    );
    expect(faultsOf(readme.replace('| `x` | 64 | 512 |', '| `x` | 8 KiB | 64 KiB |'))).toEqual([]);
    for (const wrong of ['16 GiB', '16  MiB', '16 mib']) {
      expect(
        faultsOf(readme.replace('| `x` | 64 | 512 |', `| \`x\` | ${wrong} | 128 MiB |`)),
      ).toEqual(['the row of the ceilings of max_length of x has no figures']);
    }
    expect(faultsOf(readme.replace('| `y`, with', '| `x`, with'))).toEqual([
      'its format x has two rows of the ceilings of max_length',
    ]);
  });

  it("refuses what the hub's checker refuses of its sections, and reads what it reads", () => {
    // A version stated twice, or with a leading zero, is none the checker reads.
    expect(
      versionOf(`${readme}\nThe cases are written to version 3 of the case format.\n`),
    ).toEqual({
      file: 'README.md',
      fault: 'states the version of the case format 2 times, and this reader reads version 3',
    });
    expect(versionOf(readme.replace('version 3', 'version 03'))).toEqual({
      file: 'README.md',
      fault: 'states no version of the case format, and this reader reads version 3',
    });
    expect(faultsOf(readme.replace(/\n/gu, '\r\n'))).toEqual([
      'holds a carriage return, where a line ends with a line feed alone',
    ]);
    // A row of two names, a row of no format, and a section that says none beside a table.
    expect(faultsOf(readme.replace('| `YEAR` |', '| `YEAR`, `DAY` |'))).toEqual([
      "a row of The writer's reasons, `YEAR`, `DAY`, names no one name or lacks a cell",
    ]);
    const noted = readmeOf(readme.replace('`x`, `y` |', '`x`, with a note of `z` |'), 3);
    expect('version' in noted ? noted.writerReasons : noted).toEqual([
      { name: 'YEAR', formats: ['x'] },
    ]);
    expect(faultsOf(readme.replace('| `YEAR` | `x`, `y` |', '| `YEAR` | x |'))).toEqual([
      "its YEAR under The writer's reasons is of no format",
    ]);
    expect(
      faultsOf(
        readme.replace(
          'No refusal of this library is a limit.',
          'No refusal of this library is a limit.\n\n| Refusal | Reads |\n|---|---|\n| `RANGE` | `x` |',
        ),
      ),
    ).toEqual(['its section The limits says none, and lists some']);
    // A limit's table is known by its first header cell alone.
    const listed = readme.replace(
      'No refusal of this library is a limit.',
      '| Refusal | Formats | What it holds | Bound |\n|---|---|---|---|\n| `RANGE` | `x` | a count | 9 |',
    );
    expect(faultsOf(listed)).toEqual([]);
    const lines = listed.split('\n');
    expect(limitsOf(lines, []).limits).toEqual([
      { refusal: 'RANGE', reads: ['x'], bound: { low: 9n, high: 9n } },
    ]);
    // The capabilities' names are any in backquotes.
    expect(
      faultsOf(readme.replace('| `count` | 0 |', '| `count` | 0 |\n| `epoch-seconds` | 2 |')),
    ).toEqual([]);
    const unbroken = (rows: string) =>
      `${readme}\n## The constraints no write breaks\n\n| Constraint | Of | Why |\n|---|---|---|\n${rows}\n`;
    expect(faultsOf(unbroken('| `max` | `x` | a value read is within it |'))).toEqual([]);
    expect(faultsOf(unbroken('| `max` | `x` |  |'))).toEqual([
      'its row of max under The constraints no write breaks says not why',
    ]);
    expect(faultsOf(unbroken('| `max` | `x`, `x` | why |\n| `max` | `y` | why |'))).toEqual([
      'its x is named twice in the row of max under The constraints no write breaks',
      'its max has two rows under The constraints no write breaks',
    ]);
    expect(
      faultsOf(`${unbroken('| `max` | `x` | why |')}\n## The constraints no write breaks\n`),
    ).toEqual(['its heading The constraints no write breaks is given 2 times']);
    expect(
      faultsOf(
        `${readme}\n## The constraints no write breaks\n\n| Constraint | Of | Why |\n|---|---|---|\n`,
      ),
    ).toEqual([
      'its section The constraints no write breaks has a table of no row, where none has no section',
    ]);
  });

  it('gives a length its default by the row whose options the case sets', () => {
    expect(lengthBound(README, 'x', undefined, 'max_length')).toBe(4);
    expect(lengthBound(README, 'y', undefined, 'max_length')).toBeUndefined();
    expect(lengthBound(README, 'y', { strict: true }, 'max_length')).toBe(8);
    expect(lengthBound(README, 'y', { strict: false }, 'max_length')).toBeUndefined();
    expect(lengthBound(README, 'x', { max_length: 2 }, 'max_length')).toBe(2);
    expect(lengthBound(README, 'x', undefined, 'min_length')).toBeUndefined();
    expect(breaks('min_length', 2, 1)).toBe(true);
    expect(breaks('max_length', 2, 2)).toBe(false);
    expect(breaks('length', 2, 3)).toBe(true);
    expect(breaks('length', 2, 1)).toBe(true);
    expect(breaks('length', 2, 2)).toBe(false);
  });

  it("gives each format the writer's reasons and options its rows name", () => {
    const formats = formatsOf(
      { x: FORMAT },
      { ...README, writerReasons: [{ name: 'YEAR', formats: ['x'] }], writerOptions: [] },
    );
    expect(formats.x?.writerReasons).toEqual(['YEAR']);
    expect(formats.x?.writerOptions).toEqual([]);
  });
});

describe('the capabilities a case marks', () => {
  const marks = (raw: Readonly<Record<string, Json>>) => {
    const c = read(raw);
    return typeof c === 'string' ? [c] : capabilitiesOf(c, FORMAT, { own: (o) => o.id === 'f.1' });
  };

  it("are a writer's reason of a value alone, and not a read's", () => {
    expect(marks({ value: 'a', refused: { reason: 'YEAR' } })).toEqual([
      'YEAR',
      'write_reasons',
      'own',
    ]);
    expect(marks({ value: 'a', refused: { reason: 'END' } })).toEqual(['write_reasons', 'own']);
    expect(marks({ input: 'a', refused: { reason: 'RANGE', index: 0 } })).toEqual(['own']);
  });

  it("are write_options of a value holding an option no writer's, octets and lone surrogates", () => {
    expect(marks({ options: { strict: true }, value: 'a', written: 'a' })).toEqual(['own']);
    expect(marks({ options: { max_items: 1 }, value: 'a', written: 'a' })).toEqual([
      'write_options',
      'own',
    ]);
    expect(marks({ octets: 'ff', refused: { reason: 'END', index: 0 } })).toEqual([
      'octets',
      'own',
    ]);
    expect(marks({ input: [0xd800], refused: { reason: 'END', index: 0 } })).toEqual([
      'lone_surrogates',
      'own',
    ]);
    expect(marks({ input: 'abcde', refused: { constraint: 'max_length', count: 5 } })).toEqual([
      'count',
      'own',
    ]);
    // A read's refusal for a length of two units that holds no count marks nothing.
    expect(marks({ input: 'abc', refused: { constraint: 'max_length' } })).toEqual(['own']);
  });

  it("are the README's table of them, both ways", () => {
    const listed = new Map([
      ['count', 2],
      ['write_reasons', 0],
    ]);
    expect(capabilityFaults(listed, new Map([['count', 2]]))).toEqual([]);
    expect(capabilityFaults(listed, new Map([['count', 1]]))).toEqual([
      {
        file: 'README.md',
        fault: 'its capabilities say count marks 2 cases, and the reader marks 1',
      },
    ]);
    expect(capabilityFaults(listed, new Map([['octets', 1]]))).toContainEqual({
      file: 'README.md',
      fault: 'its capabilities have no row of octets, and the reader marks 1',
    });
  });
});

describe('the figures of a run', () => {
  const counts = { run: 2, skipped: { octets: 1 }, asked: { read: 3 } };
  it('are no fault where each is the one stated', () => {
    expect(
      countsFaults(counts, { run: 2, skipped: { octets: 1 }, asked: new Map([['read', 3]]) }),
    ).toEqual([]);
  });
  it('fault a case more run, a skip more, and an entry point asked more or not stated', () => {
    expect(
      countsFaults(counts, {
        run: 3,
        skipped: { octets: 2 },
        asked: new Map([
          ['read', 4],
          ['write', 1],
        ]),
      }),
    ).toEqual([
      '3 cases run, where the adapter states 2',
      'octets took 2 cases, where the adapter states 1',
      'read asked 4 times, where the adapter states 3',
      'write asked 1 times, where the adapter states 0',
    ]);
  });
});

describe('an index and a length', () => {
  it('count code points, and octets of UTF-8, exactly', () => {
    const text = 'a\u{1F600}b';
    expect(codePointIndex(text, 3)).toBe(2);
    expect(() => codePointIndex(text, 2)).toThrow(RangeError);
    expect(() => codePointIndex(text, 5)).toThrow(RangeError);
    expect(() => codePointIndex(text, -1)).toThrow(RangeError);
    expect(utf8Index(text, 2)).toBe(5);
    expect(codePointOfOctet(text, 5)).toBe(2);
    expect(() => codePointOfOctet(text, 3)).toThrow(RangeError);
    expect(octetCodePoints(new Uint8Array([0xe2, 0x82]))).toBe(1);
    expect(octetCodePoints(new Uint8Array([0xed, 0xa0, 0x80]))).toBe(3);
  });
  it('and a constraint, are named in the port casing', () => {
    expect(namesConstraint('ALLOW_IDN', 'allow_idn')).toBe(true);
    expect(namesConstraint('allowIdn', 'allow_idn')).toBe(true);
    expect(namesConstraint('Allow_Idn', 'allow_idn')).toBe(false);
  });
  it('are stated, with a bigint, as its digits and n', () => {
    expect(answerText({ bound: 2n ** 64n })).toBe('{"bound":"18446744073709551616n"}');
    expect(answerText(undefined)).toBe('undefined');
  });
});

describe('the tally of a case', () => {
  it('faults an entry point the shape asks and the judge did not, and one it asked and the shape does not', () => {
    const asked = new Map([
      ['read', 1],
      ['write', 2],
      ['read again, nothing read', 1],
    ]);
    expect(unaskedFaults(['read', 'isValid'], asked)).toEqual([
      'fault of the judge: it asked no isValid',
    ]);
    expect(unrequiredFaults(['read', 'isValid'], asked)).toEqual([
      "fault of the judge: it asked write, which the case's shape does not ask",
    ]);
  });
});

describe('each fault of a case, a file and a text, by a case or file of its own', () => {
  const textless: Format = { ...FORMAT, readsText: false };
  const cases: readonly (readonly [Readonly<Record<string, Json>>, string, Format | undefined])[] =
    [
      [
        { input: 'a', accepted: 'a', more: 1 },
        'holds the key more, which the contract does not name',
        undefined,
      ],
      [{ format: 7, input: 'a', accepted: 'a' }, 'its format is not a string', undefined],
      [{ options: 'x', input: 'a', accepted: 'a' }, 'its options are not an object', undefined],
      [
        { options: { strict: [0xd800, 0xdc00] }, input: 'a', accepted: 'a' },
        'its options hold a text that',
        undefined,
      ],
      [
        { input: 'a', octets: 'ff', accepted: 'a' },
        'holds input and octets, and at most one',
        undefined,
      ],
      [{ octets: 'FF', accepted: 'a' }, 'its octets are not lower-case base16', undefined],
      [
        { octets: '61', accepted: 'a' },
        'its octets are well-formed UTF-8, which a case states',
        undefined,
      ],
      [{ input: 'a', accepted: 'a' }, 'holds input, and x reads no text', textless],
      [
        { input: 'a', accepted: 'a', written: [0x61] },
        'its written is an array of code points',
        undefined,
      ],
      [{ value: { a: [0xd800, 0xdc00] }, written: 'a' }, 'its value holds a text that', undefined],
      [
        { input: 'a', accepted: { a: [0xd800, 0xdc00] } },
        'its accepted holds a text that',
        undefined,
      ],
      [{ input: 'a' }, 'holds a text, and not exactly one of refused and accepted', undefined],
      [
        { input: 'a', refused: { options: true } },
        'holds a text, and its refusal is of the options',
        undefined,
      ],
      [{ value: 'a' }, 'holds a value, and not exactly one of refused and written', undefined],
      [
        { value: 'a', refused: { options: true } },
        'holds a value, and its refusal is of the options',
        undefined,
      ],
      [
        { accepted: 'a' },
        'holds no text and no value, and is not refused for its options',
        undefined,
      ],
      [
        { format: 'nope', input: 'a', accepted: 'a' },
        'its format nope is not one the README lists',
        undefined,
      ],
      [
        { options: { nope: 1 }, input: 'a', accepted: 'a' },
        'its option nope is not one the README lists for x',
        undefined,
      ],
      [
        { input: '\ud800', accepted: 'a' },
        'its input is a string holding a lone surrogate',
        undefined,
      ],
      [
        { input: '\udc00', accepted: 'a' },
        'its input is a string holding a lone surrogate',
        undefined,
      ],
      [
        { input: 7, accepted: 'a' },
        'its input is neither a string nor an array of code points',
        undefined,
      ],
      [
        { input: [0x110000], accepted: 'a' },
        'its input is an array holding what is no code point',
        undefined,
      ],
      [
        { input: [0xd800, 0xdc00], accepted: 'a' },
        'its input is an array holding a high surrogate directly followed by a low one',
        undefined,
      ],
    ];
  it.each(cases)('%j: %s', (raw, fault, format) => {
    const read = (() => {
      // Written as JSON of no layout, so that a key the contract does not name is kept.
      const one = JSON.stringify({ id: 'f.1', format: 'x', ...raw });
      const directory = directoryOf({
        'f.json': `{"family": "f", "about": "It is a family.", "cases": [\n${one}\n]}\n`,
      });
      const file = readSuite(directory, { x: format ?? FORMAT }, README).files[0];
      return file?.faults.map((f) => f.fault.replace(/^f\.1: /u, '')).join('\n') ?? '';
    })();
    expect(read).toContain(fault);
  });

  const files: readonly (readonly [string, string])[] = [
    ['{"family": "f", "about": "A.", "cases": [', 'is not JSON'],
    ['[]\n', 'is not one JSON object'],
    ['{"family": "f", "about": "A.", "cases": [7]}\n', 'case 0: is not an object'],
    ['{"family": "f", "about": "A.", "cases": [null]}\n', 'holds null at'],
    ['{"family": "f", "cases": [], "about": "A."}\n', 'not family, about, cases'],
    ['{"family": "g", "about": "A.", "cases": []}\n', 'its family is "g", not its name'],
    ['{"family": "f", "about": "A", "cases": []}\n', 'its about is not a string ending in "."'],
    ['{"family": "f", "about": "A.", "cases": {}}\n', 'its cases are not an array'],
    [
      '{"family": "f", "about": "A.", "cases": [\n{"id": "f.1", "format": "x", "input": "a", "accepted": "a"},\n{"id": "f.1", "format": "x", "input": "b", "accepted": "b"}\n]}\n',
      'f.1: the id is also in f.json',
    ],
    ['{"family": "f",  "about": "A.", "cases": []}\n', 'is not laid out as the contract fixes'],
  ];
  it.each(files)('%j: %s', (text, fault) => {
    const read =
      readSuite(directoryOf({ 'f.json': text }), { x: FORMAT }, README).files[0]?.faults.map(
        (f) => f.fault,
      ) ?? [];
    expect(read.join('\n')).toContain(fault);
  });

  it('names where a file departs from the layout, keeps a value of no text, and counts a mark', () => {
    // The first character that differs is the second space; each side is shown about it.
    const text = '{"family": "f",  "about": "A.", "cases": []}\n';
    const laid = '{"family": "f", "about": "A.", "cases": [\n]}\n';
    expect(
      readSuite(directoryOf({ 'f.json': text }), { x: FORMAT }, README).files[0]?.faults.map(
        (f) => f.fault,
      ),
    ).toEqual([
      `is not laid out as the contract fixes: line 1 holds ${JSON.stringify(text)} where the ` +
        `layout writes ${JSON.stringify(laid)}`,
    ]);
    const c = read({ input: 'a', accepted: ['a', 'b'] });
    expect(typeof c === 'string' ? c : c.accepted).toEqual(['a', 'b']);
    expect(describeThrown('x')).toBe('a thrown string: x');
    expect(octetCodePoints(Uint8Array.of(0xef, 0xbb, 0xbf, 0x31))).toBe(2);
    expect(lengthCeiling(README, 'z', undefined)).toBeUndefined();
  });

  it('faults a README that is not there', () => {
    expect(readReadme(directoryOf({}))).toEqual([
      { file: 'README.md', fault: 'there is none, and this reader reads version 3' },
    ]);
  });
});
