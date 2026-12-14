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
  readSuite,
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
