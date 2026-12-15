import { quote } from '@ltr8/unicode-units';
import { describe, expect, it } from 'vitest';
import { NumberConstraintError } from '../src/index.js';
import { ALL_ON } from './grammars.js';

/**
 * A refusal quotes the text by ltr8-unicode-units' quotation, the family's one rule: its first 40
 * code points, each control, separator, lone surrogate and invisible character escaped by a frozen
 * set, the Hangul fillers among them, and `"` and `\`.
 */
const MIXED = '\u0007\u0085\u200B\u{E0001}\u2028\u2029\uD800\u115F\u3164\uFFA0\uDC00é';

const QUOTED =
  '"\\u0007\\u0085\\u200B\\u{E0001}\\u2028\\u2029\\uD800\\u115F\\u3164\\uFFA0\\uDC00é"';

function messageOf(text: string): string {
  try {
    ALL_ON.parse(text);
  } catch (error) {
    if (error instanceof Error) return error.message;
  }
  throw new Error(`${JSON.stringify(text)} was not refused`);
}

describe('a refused text quoted', () => {
  it('is quoted by the units library, every invisible character escaped', () => {
    expect(quote(MIXED)).toBe(QUOTED);
    expect(messageOf(MIXED)).toBe(`${QUOTED} has a character out of place at index 0`);
  });

  it('holds nothing of the text beyond the quotation', () => {
    const text = `\u0007${'a'.repeat(1 << 20)}`;
    const message = messageOf(text);
    expect(message.startsWith(`${quote(text)} `)).toBe(true);
    expect(message).toContain(`"\\u0007${'a'.repeat(39)}..."`);
    expect(message.length).toBeLessThan(200);
  });

  it('quotes every refused text alike, a pair whole and its halves escaped', () => {
    for (const text of ['x', '"\\\'', `${'a'.repeat(39)}\u{1F600}b`, 'x\uD800', '\u{1F600}']) {
      expect(messageOf(text).startsWith(`${quote(text)} `), text).toBe(true);
    }
  });

  it('is the quotation an option refusing the text states too', () => {
    const text = `\u3164${'1'.repeat(200)}`;
    const message = new NumberConstraintError('MAX_LENGTH', text, 128).message;
    expect(message).toBe(`${quote(text)} is longer than maxLength, 128 UTF-8 bytes`);
  });
});
