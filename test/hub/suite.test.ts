import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import {
  asksJudgement,
  fileText,
  type Format,
  type HubCase,
  type Json,
  judgeOptions,
  judgeRead,
  readSuite,
  suiteLimits,
  withoutConstraints,
} from './suite.js';

/** What the reader makes of a constraint on the text, in a suite of no library's. */

const FORMAT: Format = {
  options: ['max_length', 'max_items', 'strict'],
  reasons: { END: true },
  constraints: ['max_length', 'max_items'],
  textConstraints: ['max_length'],
  writes: false,
};

const directories: string[] = [];

afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true });
});

/** The case as the reader reads it, or the fault it finds in it. */
function read(raw: Readonly<Record<string, Json>>): HubCase | string {
  const directory = mkdtempSync(join(tmpdir(), 'ltr8-suite-'));
  directories.push(directory);
  writeFileSync(
    join(directory, 'README.md'),
    'The cases are written to version 2 of the case format.\n',
  );
  const whole = { id: 'f.1', format: 'x', ...raw };
  writeFileSync(join(directory, 'f.json'), fileText('f', 'It is a family.', [whole]));
  const file = readSuite(directory, { x: FORMAT }).files[0];
  return file?.cases[0] ?? file?.faults[0]?.fault ?? 'no case and no fault';
}

/** The case, which the reader finds no fault in. */
function caseOf(raw: Readonly<Record<string, Json>>): HubCase {
  const c = read(raw);
  if (typeof c === 'string') throw new Error(c);
  return c;
}

describe('the judgement of a value by the options', () => {
  it('is asked of a value read, and not of a text refused', () => {
    const asks = (answer: Readonly<Record<string, Json>>): boolean =>
      asksJudgement(caseOf({ options: { max_items: 1 }, input: 'a', ...answer }), FORMAT);
    expect(asks({ accepted: 'a' })).toBe(true);
    expect(asks({ refused: { constraint: 'max_items' } })).toBe(true);
    expect(asks({ refused: { constraint: 'max_length' } })).toBe(false);
    expect(asks({ refused: { reason: 'END', index: 1 } })).toBe(false);
    expect(asksJudgement(caseOf({ value: 'a', written: 'a' }), FORMAT)).toBe(false);
  });

  it('is of what is read with no constraint on a value, one on the text staying', () => {
    const options = { max_items: 1, max_length: 3, strict: true };
    const refused = { constraint: 'max_items' };
    expect(withoutConstraints(caseOf({ options, input: 'ab', refused }), FORMAT).options).toEqual({
      max_length: 3,
      strict: true,
    });
    const format: Format = { ...FORMAT, textConstraints: [] };
    expect(withoutConstraints(caseOf({ options, input: 'ab', refused }), format).options).toEqual({
      strict: true,
    });
    expect(withoutConstraints(caseOf({ input: 'ab', refused }), FORMAT).options).toEqual({});
  });
});

describe('options that are refused', () => {
  it('are so by what makes something of them, with its own refusal', () => {
    const c = caseOf({ options: { max_length: 0 }, refused: { options: true } });
    const isRefusal = (thrown: unknown): boolean => thrown instanceof RangeError;
    const refuses = (): never => {
      throw new RangeError('of 1 or more');
    };
    const breaks = (): never => {
      throw new TypeError('is no function');
    };
    expect(judgeOptions(c, { refuses }, isRefusal)).toEqual([]);
    const reads = caseOf({ input: 'a', accepted: 'a' });
    expect(judgeOptions(reads, { refuses }, isRefusal)).toEqual([
      'the case does not refuse the options',
    ]);
    expect(judgeOptions(c, { refuses, makes: () => 1, breaks }, isRefusal)).toEqual([
      'makes made one, expected a refusal of the options',
      'breaks threw TypeError: is no function, expected a refusal of the options',
    ]);
  });
});

describe('the list of limits', () => {
  /** What the reader makes of a README whose section of limits is `section`. */
  function listed(section: string): ReturnType<typeof suiteLimits> {
    const directory = mkdtempSync(join(tmpdir(), 'ltr8-suite-'));
    directories.push(directory);
    writeFileSync(
      join(directory, 'README.md'),
      `# Cases\n\n${section}\n## The version\n\n<!-- common: begin -->\n## A limit\n\n` +
        '| Refusal | Reads | What it holds | Bound |\n|---|---|---|---|\n| `X` | `y` | z | 1 |\n',
    );
    return suiteLimits(directory);
  }

  const CEILINGS =
    '| `max_length` of | Default | Ceiling |\n|---|---:|---:|\n| `a`, `b` | 128 | 1,024 |\n';

  it('is each row of the table of limits, and none of the ceilings or the contract', () => {
    expect(
      listed(
        '## The limits\n\nA limit.\n\n| Refusal | Reads | What it holds | Bound |\n' +
          '|---|---|---|---|\n| `exponent` | `decimal` | an exponent | -6,176 to 6,144 |\n' +
          '| `RANGE` | `int64`, `integer` | an int64 | 2^63 - 1 |\n\n' +
          CEILINGS,
      ),
    ).toEqual([
      { refusal: 'exponent', reads: ['decimal'] },
      { refusal: 'RANGE', reads: ['int64', 'integer'] },
    ]);
  });

  it('is empty where the README says the library has none', () => {
    expect(
      listed(`## The limits\n\nA limit.\n\nNo refusal of this library is a limit.\n\n${CEILINGS}`),
    ).toEqual([]);
  });

  it('is a fault of the suite where the README lists none and does not say so', () => {
    expect(listed(`## The limits\n\nA limit.\n\n${CEILINGS}`)).toEqual({
      file: 'README.md',
      fault: 'lists no limit and does not say: No refusal of this library is a limit.',
    });
    expect(listed('## Other\n')).toEqual({
      file: 'README.md',
      fault: 'has no section The limits',
    });
  });

  it('is a fault of the suite where its table has no row', () => {
    const header = '| Refusal | Reads | What it holds | Bound |\n|---|---|---|---|\n';
    for (const after of ['', '\nA limit.\n']) {
      expect(listed(`## The limits\n\nA limit.\n\n${header}${after}\n${CEILINGS}`)).toEqual({
        file: 'README.md',
        fault: 'has a table of limits with no row',
      });
    }
  });

  it('is a fault of the suite where the README lists limits and says it has none', () => {
    expect(
      listed(
        '## The limits\n\nNo refusal of this library is a limit.\n\n' +
          '| Refusal | Reads | What it holds | Bound |\n|---|---|---|---|\n' +
          '| `RANGE` | `int64` | an int64 | 2^63 - 1 |\n',
      ),
    ).toEqual({
      file: 'README.md',
      fault: 'lists limits and says: No refusal of this library is a limit.',
    });
  });
});

describe('a difference in an answer', () => {
  it('states a bigint the answer holds, which JSON cannot', () => {
    const big = { limit: 'RANGE', bound: 2n ** 64n };
    const question = {
      raising: {},
      syntax: () => undefined,
      differs: () => undefined,
      refusal: { refusal: () => Object.freeze(big) },
      refused: () => undefined,
    };
    expect(judgeRead(caseOf({ input: 'a', accepted: 'a' }), question)).toEqual([
      'refusal answered {"limit":"RANGE","bound":"18446744073709551616n"}, ' +
        'expected nothing of a text accepted',
    ]);
    const refused = caseOf({ input: 'a', refused: { reason: 'END', index: 0 } });
    expect(judgeRead(refused, question)).toEqual([
      'refusal answered {"limit":"RANGE","bound":"18446744073709551616n"}, expected END at 0',
    ]);
  });
});
