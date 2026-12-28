import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import * as library from '../../src/index.js';
import {
  NumberConstraintError,
  NumberLimitError,
  NumberSyntaxError,
  type NumberLimit,
} from '../../src/index.js';
import {
  BINARY32_TWICE,
  CallerRefusal,
  COUNTS,
  HELPERS,
  type Helpers,
  numberAdapter,
} from './number.js';
import {
  describeHubSuite,
  describeReaderProofs,
  type Hub,
  hubCases,
  type HubCase,
  judgeCase,
  openHub,
  plantedAdapter,
  REQUIRE,
  withMember,
} from './suite.js';

/**
 * ltr8-number's stated cases, judged by the shared reader through this port's adapter; the
 * reader's proofs over them; and the answers of this library planted wrong, each failing a case.
 */

describeHubSuite(numberAdapter());
describeHubSuite(numberAdapter({ ...COUNTS, run: COUNTS.run - 1 }), true);
describeReaderProofs(numberAdapter(), ['octets']);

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
 * What the reader finds in `c` where the adapter's helpers are `helpers`, each of the name of the
 * one it stands for, which the recorder notes, so that the tally finds what it requires and only
 * the answer is wrong.
 */
function withHelpers(c: HubCase, helpers: Partial<Helpers>): readonly string[] {
  if (HUB === undefined) return [];
  const named = Object.fromEntries(
    Object.entries(helpers).map(([name, helper]) => {
      const fn = helper as (...args: unknown[]) => unknown;
      return [
        name,
        Object.defineProperty((...args: unknown[]) => fn(...args), 'name', { value: name }),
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

  it('fails a limit of another bound or end, or with no index where the case states one', () => {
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
    // A text past the least exponent, of no sign, refused at the other end of the bound.
    const below = first(
      (o) =>
        o.format === 'decimal' && o.input === '1e-6177' && o.refused?.constraint === 'exponent',
    );
    const atEnd = (b: bigint) => () => new NumberLimitError('EXPONENT', b);
    expect(planted(below, 'read', refusing(atEnd(-6176n)))).toEqual([]);
    expect(planted(below, 'read', refusing(atEnd(6144n)))).not.toEqual([]);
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
                caller: 'write',
              }),
          )(original)
        : original;
    expect(planted(value, 'write', handed)).not.toEqual([]);
  });

  it('fails a constraint with an index, where a constraint names no place', () => {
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
    expect(planted(special, 'write', () => () => '7.0')).not.toEqual([]);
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

/** A text as a sentence of it is compared: links as their words, no backquotes, one space. */
function plain(text: string): string {
  return text
    .replace(/\[([^\]]*)\]\([^)]*\)/gu, '$1')
    .replace(/`/gu, '')
    .replace(/\.\.\/\.\.\//gu, '')
    .replace(/\s+/gu, ' ');
}

/** The section of a Markdown text under the heading `## heading`, to the next of its level. */
function section(text: string, heading: string): string {
  const start = text.indexOf(`\n## ${heading}\n`);
  if (start < 0) return '';
  const end = text.indexOf('\n## ', start + 1);
  return text.slice(start, end < 0 ? undefined : end);
}

/** The hub's `docs/differences.md`, beside the checkout's `conformance/`, where it is there. */
const DIFFERENCES_MD =
  'directory' in SUITE ? join(SUITE.directory, '..', '..', 'docs', 'differences.md') : undefined;
const HAS_DIFFERENCES_MD = DIFFERENCES_MD !== undefined && existsSync(DIFFERENCES_MD);
/** Whether the hub is required, read as the reader reads it: an empty value is unset. */
const REQUIRED = (process.env[REQUIRE] ?? '') !== '';

describe.skipIf(HUB === undefined)('the 58 differences, held to the hub', () => {
  it("quote the README's Allowed differences, sentence for sentence", () => {
    const quoted = /"([^"]+)"/u.exec(BINARY32_TWICE)?.[1] ?? '';
    expect(quoted).not.toBe('');
    const readme = readFileSync(join(HUB?.directory ?? '', 'README.md'), 'utf8');
    expect(plain(section(readme, 'Allowed differences'))).toContain(plain(quoted));
  });

  it.skipIf(!HAS_DIFFERENCES_MD && !REQUIRED)(
    "are this port's entry in the hub's docs/differences.md, which changes an answer",
    () => {
      expect(HAS_DIFFERENCES_MD, `${String(DIFFERENCES_MD)} is no file`).toBe(true);
      const entries = section(
        readFileSync(DIFFERENCES_MD ?? '', 'utf8'),
        'Ones that change an answer',
      );
      expect(plain(entries)).toContain('**The TypeScript port rounds a binary32 twice.**');
      // The entry names the cases it is of, two of the 58.
      expect(entries).toContain('at-a-bound.binary32.rounded.34');
      expect(entries).toContain('at-a-bound.hex-float32.rounded.25');
    },
  );
});
