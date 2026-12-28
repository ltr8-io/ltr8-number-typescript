import { describe, expect, it } from 'vitest';

import * as library from '../../src/index.js';
import {
  NumberConstraintError,
  NumberLimitError,
  NumberSyntaxError,
  type NumberLimit,
} from '../../src/index.js';
import {
  CallerRefusal,
  COUNTS,
  DECLARED,
  FORMATS,
  formOf,
  HELPERS,
  type Helpers,
  numberAdapter,
  recorded,
} from './number.js';
import {
  beginTally,
  describeHubSuite,
  describeReaderProofs,
  entryNames,
  type Hub,
  hubCases,
  type HubCase,
  judgeCase,
  openHub,
  plantedAdapter,
  tally,
  withMember,
} from './suite.js';

/**
 * ltr8-number's stated cases, judged by the shared reader through this port's adapter; the
 * reader's proofs over them; and the answers of this library planted wrong, each failing a case.
 */

describeHubSuite(numberAdapter());
describeHubSuite(numberAdapter({ ...COUNTS, run: COUNTS.run - 1 }), true);
describeReaderProofs(numberAdapter());

const SUITE = hubCases('ltr8-number');
const OPENED = 'directory' in SUITE ? openHub(numberAdapter(), SUITE.directory) : undefined;
const HUB: Hub | undefined = OPENED === undefined || 'faults' in OPENED ? undefined : OPENED;
const ALL: readonly HubCase[] = HUB?.suite.files.flatMap((file) => file.cases) ?? [];

/** The first case of the suite that `fits`, which the reader passes as the library answers. */
function first(fits: (c: HubCase) => boolean): HubCase {
  const found = ALL.find(fits);
  if (found === undefined || HUB === undefined) throw new Error('the suite holds no such case');
  expect(judgeCase(HUB, found), found.id).toEqual([]);
  return found;
}

type Member = (...args: unknown[]) => unknown;

/** What the reader finds in `c` where `member` of its formats answers as `planted`. */
function planted(
  c: HubCase,
  member: string,
  plant: (original: Member, caller: boolean) => Member,
): readonly string[] {
  if (HUB === undefined) return [];
  const adapter = plantedAdapter(HUB.adapter, c.format, (made, caller) =>
    withMember(made, member, (original) => plant(original, caller)),
  );
  return judgeCase({ ...HUB, adapter }, c);
}

/**
 * What the reader finds in `c` where the adapter's helpers are `helpers`, each through the
 * recorder under the name of the one it stands for, so that the tally finds what it requires and
 * only the answer is wrong.
 */
function withHelpers(c: HubCase, helpers: Partial<Helpers>): readonly string[] {
  if (HUB === undefined) return [];
  const named = Object.fromEntries(
    Object.entries(helpers).map(([name, helper]) => {
      const fn = helper as (...args: unknown[]) => unknown;
      return [
        name,
        recorded(
          Object.defineProperty((...args: unknown[]) => fn(...args), 'name', { value: name }),
        ),
      ];
    }),
  );
  return judgeCase({ ...HUB, adapter: numberAdapter(COUNTS, { ...HELPERS, ...named }) }, c);
}

/**
 * A member of a format with the library's refusals that throws `thrown` of what the library threw
 * where it refuses, and answers as it does elsewhere; of a format with the reader's, the library's
 * own.
 */
function refusing(
  thrown: (error: { readonly index?: number }) => unknown,
): (original: Member, caller?: boolean) => Member {
  return (original, caller = false) =>
    (...args) => {
      if (caller) return original(...args);
      try {
        return original(...args);
      } catch (error) {
        throw thrown(error as { readonly index?: number });
      }
    };
}

/** Whether every unit of `text` is ASCII, so that an index in UTF-16 units is one in code points. */
const ascii = (text: string | undefined) => text !== undefined && /^[\x20-\x7e]*$/u.test(text);
const accepted = (c: HubCase) => c.input !== undefined && c.refused === undefined;
const ofLength = (c: HubCase) =>
  c.input !== undefined && c.refused?.constraint === 'max_length' && c.refused.count !== undefined;

describe.skipIf(HUB === undefined)('the reader of ltr8-number, given a wrong answer', () => {
  it('fails a read refused for another reason, at another index, or of another kind', () => {
    const c = first(
      (o) =>
        o.format === 'number' &&
        o.refused?.reason === 'CHARACTER' &&
        (o.refused.index ?? 0) > 0 &&
        ascii(o.input),
    );
    const at = (e: { readonly index?: number }) => e.index ?? 0;
    expect(
      planted(
        c,
        'parse',
        refusing((e) => new NumberSyntaxError('CHARACTER', at(e))),
      ),
    ).toEqual([]);
    expect(
      planted(
        c,
        'parse',
        refusing((e) => new NumberSyntaxError('END', at(e))),
      ),
    ).not.toEqual([]);
    // A moved index, on a text of ASCII alone, where a unit and a code point are one.
    expect(
      planted(
        c,
        'parse',
        refusing((e) => new NumberSyntaxError('CHARACTER', at(e) + 1)),
      ),
    ).not.toEqual([]);
    expect(
      planted(
        c,
        'parse',
        refusing((e) => new NumberSyntaxError('CHARACTER', at(e) - 1)),
      ),
    ).not.toEqual([]);
    // A syntax refusal with no index, where the case states one.
    expect(
      planted(
        c,
        'parse',
        refusing(() => new NumberSyntaxError('CHARACTER', undefined as unknown as number)),
      ),
    ).not.toEqual([]);
    expect(
      planted(
        c,
        'parse',
        refusing(() => new NumberConstraintError('MAX_LENGTH', 128, 129)),
      ),
    ).not.toEqual([]);
    const limit = first((o) => o.format === 'int64' && o.refused?.reason === 'RANGE');
    expect(
      planted(
        limit,
        'readInt64',
        refusing((e) => new NumberSyntaxError('RANGE' as never, e.index ?? 0)),
      ),
    ).not.toEqual([]);
  });

  it('fails a limit of another bound, or with no index where the case states one', () => {
    const c = first((o) => o.format === 'int64' && o.refused?.reason === 'RANGE');
    expect(c.refused?.index).toBeDefined();
    const negative = c.input?.startsWith('-') === true;
    const bound = negative ? -(2n ** 63n) : 2n ** 63n - 1n;
    const limit = (b: bigint) => (e: { readonly index?: number }) =>
      new NumberLimitError('RANGE', b, e.index);
    expect(planted(c, 'readInt64', refusing(limit(bound)))).toEqual([]);
    expect(planted(c, 'readInt64', refusing(limit(bound + 1n)))).not.toEqual([]);
    expect(
      planted(
        c,
        'readInt64',
        refusing(() => new NumberLimitError('RANGE', bound)),
      ),
    ).not.toEqual([]);
    const exponent = first(
      (o) =>
        o.format === 'decimal' && o.input !== undefined && o.refused?.constraint === 'exponent',
    );
    expect(
      planted(
        exponent,
        'read',
        refusing(() => new NumberLimitError('EXPONENT', 6145n)),
      ),
    ).not.toEqual([]);
  });

  it('fails a length of another count or bound, a constraint with an index, a caller refusal', () => {
    const c = first((o) => o.format === 'number' && ofLength(o));
    const count = c.refused?.count ?? 0;
    const set = c.options?.max_length;
    const bound = typeof set === 'number' ? set : 128;
    const error = (b: number, n: number) => () => new NumberConstraintError('MAX_LENGTH', b, n);
    expect(planted(c, 'parse', refusing(error(bound, count)))).toEqual([]);
    expect(planted(c, 'parse', refusing(error(bound, count + 1)))).not.toEqual([]);
    expect(planted(c, 'parse', refusing(error(bound + 1, count)))).not.toEqual([]);
    expect(
      planted(
        c,
        'parse',
        refusing(() => new NumberConstraintError('MAX_LENGTH', bound)),
      ),
    ).not.toEqual([]);
    const value = first(
      (o) =>
        o.format === 'integer' &&
        o.value !== undefined &&
        o.refused?.constraint === 'max_length' &&
        o.refused.count !== undefined,
    );
    const handed = (original: Member, caller: boolean): Member =>
      caller
        ? refusing(
            () =>
              new CallerRefusal({
                kind: 'constraint',
                name: 'MAX_LENGTH',
                count: (value.refused?.count ?? 0) + 1,
                caller: true,
              }),
          )(original)
        : original;
    expect(planted(value, 'write', handed)).not.toEqual([]);
  });

  // The shared engine at the commit copied holds no constraint to no index; the batch named to
  // come does, and this turns to `it` then. Until then it is held to fail.
  it.fails('fails a constraint with an index, where a constraint names no place', () => {
    const c = first((o) => o.format === 'number' && ofLength(o));
    const count = c.refused?.count ?? 0;
    const set = c.options?.max_length;
    const bound = typeof set === 'number' ? set : 128;
    const indexed = () =>
      Object.assign(new NumberConstraintError('MAX_LENGTH', bound, count), { index: 0 });
    expect(planted(c, 'parse', refusing(indexed))).not.toEqual([]);
  });

  it('fails a value read, a text written and a check, each of one entry point alone', () => {
    const integer = first((o) => o.format === 'integer' && accepted(o) && o.written !== undefined);
    expect(planted(integer, 'read', () => () => 7n)).not.toEqual([]);
    expect(planted(integer, 'tryRead', () => () => undefined)).not.toEqual([]);
    expect(planted(integer, 'isValid', () => () => false)).not.toEqual([]);
    expect(planted(integer, 'readString', () => () => '7')).not.toEqual([]);
    expect(planted(integer, 'write', () => () => '7')).not.toEqual([]);
    expect(planted(integer, 'isWritable', () => () => false)).not.toEqual([]);
    expect(planted(integer, 'writeString', () => (text) => `${String(text)}0`)).not.toEqual([]);
    const rational = first((o) => o.format === 'rational' && accepted(o));
    expect(planted(rational, 'readValue', () => () => library.rational(7n, 1n))).not.toEqual([]);
    const parts = first(
      (o) => o.format === 'rational' && o.value !== undefined && o.written !== undefined,
    );
    expect(planted(parts, 'writeParts', () => () => '7')).not.toEqual([]);
    const float = first((o) => o.format === 'binary64' && accepted(o) && o.written !== undefined);
    expect(planted(float, 'read', () => () => 7.5)).not.toEqual([]);
    expect(planted(float, 'write', () => () => '7.5')).not.toEqual([]);
    const scan = first((o) => o.format === 'scan' && accepted(o));
    expect(
      planted(
        scan,
        'scan',
        (original) =>
          (...args) =>
            (original(...args) as number) + 1,
      ),
    ).not.toEqual([]);
    const text = first((o) => o.format === 'decimal-text' && o.written !== undefined);
    expect(planted(text, 'write', () => () => '7')).not.toEqual([]);
    const special = first((o) => o.format === 'binary64-text');
    expect(planted(special, 'floatText', () => () => '7.0')).not.toEqual([]);
  });

  it("fails a helper's wrong answer, of each helper the adapter asks", () => {
    const integer = first(
      (o) => o.format === 'number' && accepted(o) && JSON.stringify(o.accepted).includes('integer'),
    );
    expect(withHelpers(integer, {})).toEqual([]);
    expect(
      withHelpers(integer, { numberFormToBigInt: (form) => library.numberFormToBigInt(form) + 1n }),
    ).not.toEqual([]);
    const float = first(
      (o) => o.format === 'number' && accepted(o) && JSON.stringify(o.accepted).includes('"float"'),
    );
    expect(
      withHelpers(float, {
        numberFormToDecimal: (form) => {
          const held = library.numberFormToDecimal(form);
          return { ...held, unscaled: held.unscaled + 1n };
        },
      }),
    ).not.toEqual([]);
    const rational = first((o) => o.format === 'rational' && accepted(o));
    expect(
      withHelpers(rational, {
        rationalFormToRational: () => library.rational(7n, 1n),
      }),
    ).not.toEqual([]);
    const complex = first((o) => o.format === 'complex' && accepted(o));
    expect(
      withHelpers(complex, {
        complexFormToComplex: (form) => {
          const held = library.complexFormToComplex(form);
          return { ...held, imaginary: { unscaled: held.imaginary.unscaled + 1n, exponent: 0 } };
        },
      }),
    ).not.toEqual([]);
  });

  it('fails a grammar whose isHexFloat answers otherwise, on a text of each answer', () => {
    const inverted: Helpers['numberGrammar'] = (options) => {
      const grammar = library.numberGrammar(options);
      return Object.freeze({
        ...grammar,
        isHexFloat: (...args: Parameters<typeof grammar.isHexFloat>) =>
          !grammar.isHexFloat(...args),
      });
    };
    const form = first((o) => o.format === 'hex-float' && accepted(o));
    const bound = first((o) => o.format === 'hex-float32' && o.refused?.constraint === 'max');
    const reason = first((o) => o.format === 'hex-float' && o.refused?.reason !== undefined);
    const length = first((o) => o.format === 'hex-float' && ofLength(o));
    for (const c of [form, bound, reason, length]) {
      expect(withHelpers(c, { numberGrammar: inverted }), c.id).not.toEqual([]);
    }
  });
});

describe('the recorder of the package functions the adapter calls', () => {
  it('tells the tally the name of each, and answers as the function', () => {
    beginTally();
    const form = formOf({ kind: 'integer', digits: '42' });
    expect(HELPERS.numberFormToBigInt(form as never)).toBe(42n);
    expect(HELPERS.numberGrammar({}).isValid('1')).toBe(true);
    const asked = tally().asked;
    expect(asked.get('numberFormToBigInt')).toBe(1);
    expect(asked.get('numberGrammar')).toBe(1);
    expect([...asked.keys()].sort()).toEqual(['numberFormToBigInt', 'numberGrammar']);
  });

  it('is what every helper of the adapter is', () => {
    for (const [name, helper] of Object.entries(HELPERS)) {
      expect(helper, name).not.toBe(library[name as keyof typeof library]);
    }
  });
});

/**
 * The package's exports that the reader asks by name: each format's factory, the standard formats,
 * the refusals, and the helpers; and those set aside, each with what holds it.
 */
const ASKED: readonly string[] = [
  ...new Set(
    Object.values(FORMATS).flatMap((fa) => [fa.factory, ...(fa.also ?? []).map((a) => a.factory)]),
  ),
  ...Object.values(FORMATS).flatMap((fa) => (fa.standard === undefined ? [] : [fa.standard.name])),
  'JSON_NUMBER_GRAMMAR',
  'numberOptionViolations',
  'NumberSyntaxError',
  'NumberConstraintError',
  'NumberLimitError',
  'NumberTextError',
  ...Object.keys(HELPERS),
];

const SET_ASIDE: Readonly<Record<string, string>> = {
  INTEGER_READ_REFUSAL: 'the refusals of a format made with no caller’s, which the reader asks so',
  INTEGER_WRITE_REFUSAL: 'the refusals of a format made with no caller’s, which the reader asks so',
  FLOAT_READ_REFUSAL: 'the refusals of a format made with no caller’s, which the reader asks so',
  FLOAT_WRITE_REFUSAL: 'the refusals of a format made with no caller’s, which the reader asks so',
  DECIMAL_READ_REFUSAL: 'the refusals of a format made with no caller’s, which the reader asks so',
  DECIMAL_WRITE_REFUSAL: 'the refusals of a format made with no caller’s, which the reader asks so',
  RATIONAL_READ_REFUSAL: 'the refusals of a format made with no caller’s, which the reader asks so',
  RATIONAL_WRITE_REFUSAL:
    'the refusals of a format made with no caller’s, which the reader asks so',
  COMPLEX_READ_REFUSAL: 'the refusals of a format made with no caller’s, which the reader asks so',
  COMPLEX_WRITE_REFUSAL: 'the refusals of a format made with no caller’s, which the reader asks so',
  numberFormToNumber: 'a binary64 of any form, which no format of the suite is: values.test.ts',
  bigintToSafeInteger: 'a narrowing of a value read, of no format of the suite: narrowing.test.ts',
  decimalFromBigInt: 'a narrowing of a value read, of no format of the suite: narrowing.test.ts',
  decimalFromNumber: 'a narrowing of a value read, of no format of the suite: narrowing.test.ts',
  decimalToNumber: 'a narrowing of a value read, of no format of the suite: narrowing.test.ts',
  compareDecimals: 'an order of decimals, which no case states: decimal.test.ts',
  compareRationals: 'an order of rationals, which no case states: rational.test.ts',
  decimalText: 'the text of a decimal for a message, which no case states: decimal.test.ts',
  rationalText: 'the text of a rational for a message, which no case states: rational.test.ts',
  rational: 'the constructor of a value the reader builds from its fields: rational.test.ts',
  isNumberParserError: 'a test of the kind of an error, which no case states: kinds.test.ts',
};

describe("the package's exports", () => {
  it('are the names the reader asks and those set aside, both ways', () => {
    const exported = Object.keys(library).sort();
    const named = [...new Set([...ASKED, ...Object.keys(SET_ASIDE)])].sort();
    expect(exported).toEqual(named);
    for (const name of ASKED) expect(Object.keys(SET_ASIDE), name).not.toContain(name);
  });

  it('are asked by every entry point of each format', () => {
    for (const [name, fa] of Object.entries(FORMATS)) {
      expect(entryNames(fa).length, name).toBeGreaterThan(0);
    }
  });
});

describe('the capabilities the port declares it lacks', () => {
  it('are octets alone, as the hub’s docs/differences.md states them', () => {
    expect(Object.keys(DECLARED)).toEqual(['octets']);
    expect(numberAdapter().declared).toBe(DECLARED);
  });
});

/**
 * The limits of the library, a `Record`, so that a limit added is listed, with the formats of the
 * suite the README lists for each. The port's `complex` refuses `EXPONENT` too, of a part past
 * decimal128's exponents, which the README's table does not list.
 */
const LIMITS: Readonly<Record<NumberLimit, readonly string[]>> = {
  EXPONENT: ['decimal'],
  RANGE: ['int64', 'uint64'],
};

describe.skipIf(HUB === undefined)("the README's list of limits", () => {
  it('is the limits of this port, each of the formats it lists', () => {
    const limits = HUB?.readme.limits ?? [];
    const listed = new Map<string, string[]>();
    for (const { refusal, reads } of limits) {
      const name = refusal.toUpperCase();
      listed.set(name, [...(listed.get(name) ?? []), ...reads].sort());
    }
    expect(Object.fromEntries(listed)).toEqual(LIMITS);
  });
});
