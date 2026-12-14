import { afterEach, describe, expect, it, vi } from 'vitest';

import { isLongerThan, isShorterThan } from '../src/utf8-length.js';

/** A text's UTF-8 against a limit, at the edges of each width and on each side of each limit. */

const TEXTS: readonly (readonly [text: string, bytes: number])[] = [
  ['', 0],
  ['a', 1],
  ['\u007f', 1],
  ['\u0080', 2],
  ['߿', 2],
  ['ࠀ', 3],
  ['￿', 3],
  ['\u{10000}', 4],
  ['\u{10ffff}', 4],
  // A lone surrogate counts three, at the end, before another and in the wrong order.
  ['\ud800', 3],
  ['\udfff', 3],
  ['\ud800\ud800', 6],
  ['\udc00\ud800', 6],
  ['\ud800a', 4],
  // Nor is a pair made by the unit before the first of the surrogates, or after the last.
  ['\ud7ff\udc00', 6],
  ['\ud800\ue000', 6],
  // What follows a pair is counted, and its second half is not.
  ['\u{10000}a', 5],
  ['a\u{10000}\u{10000}', 9],
  ['\u0080a', 3],
  ['aࠀ\u0080\u{10000}a', 11],
];

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the length of a text in UTF-8', () => {
  it.each(TEXTS)('of %j is %i bytes, against every limit about it', (text, bytes) => {
    for (let limit = 0; limit <= bytes + 4; limit++) {
      expect(isLongerThan(text, limit), `more than ${String(limit)}`).toBe(bytes > limit);
      expect(isShorterThan(text, limit), `fewer than ${String(limit)}`).toBe(bytes < limit);
    }
  });

  it('is what the host encodes, of a text with no lone surrogate', () => {
    for (const [text, bytes] of TEXTS) {
      if (!/\p{Cs}/u.test(text)) {
        expect(new TextEncoder().encode(text).length).toBe(bytes);
      }
    }
  });

  it('is what a count of every code point gives, of texts drawn at random', () => {
    const characters = ['a', '\u007f', '\u0080', '\u07ff', '\u0800', '\uffff', '\u{1f600}'];
    const halves = ['\ud800', '\udbff', '\udc00', '\udfff'];
    // A fixed sequence, so that a failure is the same at every run.
    let seed = 1;
    const draw = (below: number): number => {
      seed = (seed * 48271) % 2147483647;
      return seed % below;
    };
    for (let n = 0; n < 5000; n++) {
      const from = n % 2 === 0 ? characters : [...characters, ...halves];
      const text = Array.from({ length: draw(12) }, () => from[draw(from.length)] ?? '').join('');
      const bytes = Array.from(text, (character) => {
        const point = character.codePointAt(0) ?? 0;
        return point < 0x80 ? 1 : point < 0x800 ? 2 : point < 0x10000 ? 3 : 4;
      }).reduce((sum, width) => sum + width, 0);
      for (let limit = Math.max(0, bytes - 3); limit <= bytes + 3; limit++) {
        const said = `${JSON.stringify(text)} against ${String(limit)}`;
        expect(isLongerThan(text, limit), said).toBe(bytes > limit);
        expect(isShorterThan(text, limit), said).toBe(bytes < limit);
      }
    }
  });

  it('is counted no further than the units left can change the answer', () => {
    const unit = vi.spyOn(String.prototype, 'charCodeAt');
    const looks = (ask: () => boolean): number => {
      unit.mockClear();
      ask();
      return unit.mock.calls.length;
    };
    // A hundred characters of three bytes.
    const wide = '\u20ac'.repeat(100);
    expect(looks(() => isLongerThan(wide, 99))).toBe(0);
    expect(looks(() => isLongerThan(wide, 300))).toBe(0);
    expect(looks(() => isLongerThan(wide, 299))).toBe(100);
    expect(looks(() => isLongerThan(wide, 100))).toBe(1);
    expect(looks(() => isShorterThan(wide, 100))).toBe(0);
    expect(looks(() => isShorterThan(wide, 301))).toBe(0);
    expect(looks(() => isShorterThan(wide, 300))).toBe(100);
    expect(looks(() => isShorterThan(wide, 101))).toBe(1);
    // A hundred of one byte.
    const narrow = 'a'.repeat(100);
    expect(looks(() => isLongerThan(narrow, 298))).toBe(1);
    expect(looks(() => isLongerThan(narrow, 100))).toBe(100);
    expect(looks(() => isShorterThan(narrow, 299))).toBe(1);
    expect(looks(() => isShorterThan(narrow, 101))).toBe(100);
  });
});
