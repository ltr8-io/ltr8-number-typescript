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
  limitOf,
  readSuite,
  withoutConstraints,
} from './suite.js';

/** What the reader makes of a limit that has a default, in a suite of no library's. */

const FORMAT: Format = {
  options: ['max_length', 'max_items', 'strict'],
  limits: ['max_length'],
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

describe('a limit that has a default', () => {
  it('is an integer, unlimited, or left to the default', () => {
    const limit = (options: Readonly<Record<string, Json>>): number | undefined =>
      limitOf(caseOf({ options, input: 'a', accepted: 'a' }), 'max_length');
    expect(limit({ max_length: 5 })).toBe(5);
    expect(limit({ max_length: 'unlimited' })).toBe(Infinity);
    expect(limit({ strict: true })).toBeUndefined();
  });

  it('is a fault of the suite where it is anything else', () => {
    for (const max_length of ['none', true, ['unlimited']] as const) {
      expect(read({ options: { max_length }, input: 'a', accepted: 'a' })).toBe(
        'f.1: its option max_length is neither an integer nor "unlimited"',
      );
    }
  });

  it('is alone in being unlimited', () => {
    for (const option of ['max_items', 'strict']) {
      expect(read({ options: { [option]: 'unlimited' }, input: 'a', accepted: 'a' })).toBe(
        `f.1: its option ${option} is "unlimited", and it is no limit that has a default`,
      );
    }
  });

  it('is asked for by the name of an option that limits a length', () => {
    const c = caseOf({ options: { strict: true, max_items: 2 }, input: 'a', accepted: 'a' });
    expect(limitOf(c, 'max_items')).toBe(2);
    expect(() => limitOf(c, 'strict')).toThrow(TypeError);
  });

  it('refuses the options where it is below 1, and is a fault where the case does not', () => {
    for (const max_length of [0, -1]) {
      const options = { max_length };
      expect(caseOf({ options, refused: { options: true } }).refused).toEqual({ options: true });
      expect(read({ options, input: 'a', accepted: 'a' })).toContain('does not refuse the options');
      expect(read({ options, input: 'a', refused: { constraint: 'max_length' } })).toContain(
        'does not refuse the options',
      );
    }
    // A limit that has no default may be 0.
    expect(caseOf({ options: { max_items: 0 }, input: '', accepted: '' }).options).toEqual({
      max_items: 0,
    });
  });
});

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

  it('is of what is read with no constraint set, a default lifted among them', () => {
    const options = { max_items: 1, max_length: 3, strict: true };
    const refused = { constraint: 'max_items' };
    expect(withoutConstraints(caseOf({ options, input: 'ab', refused }), FORMAT).options).toEqual({
      strict: true,
      max_length: 'unlimited',
    });
    expect(withoutConstraints(caseOf({ input: 'ab', refused }), FORMAT).options).toEqual({
      max_length: 'unlimited',
    });
  });
});

describe('a limit that refuses no text of its format', () => {
  it('is left as it is where the constraints are taken away', () => {
    const format: Format = { ...FORMAT, constraints: ['max_items'], textConstraints: [] };
    const options = { max_length: 3, max_items: 1 };
    const given = caseOf({ options, input: 'a', accepted: 'a' });
    expect(withoutConstraints(given, format).options).toEqual({ max_length: 3 });
    const none = caseOf({ input: 'a', accepted: 'a' });
    expect(withoutConstraints(none, format).options).toEqual({});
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
