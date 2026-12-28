import type { NumberConstraint, NumberLimit, NumberSyntaxReason } from './errors.js';
import type { IntegerSize } from './constraints.js';
import type { LengthFault } from './length.js';

/**
 * What every format shares: the range a read is given, the reads made of one judgement, the
 * refusals a caller gives, and what a judgement answers where it refuses.
 */

/** A text the grammar does not read, or reads to a value the format does not take. */
export interface SyntaxFault {
  readonly fault: 'SYNTAX';
  readonly reason: NumberSyntaxReason;
  /** Into the text judged, from its start. */
  readonly index: number;
}

/** A value a bound or the step refuses, and the bound or the step as the format holds it. */
export interface BoundFault<B> {
  readonly fault: 'BOUND';
  readonly constraint: NumberConstraint;
  readonly bound: B;
}

/** A constraint that has no figure to hand: `REFUSE_OVERFLOW`, and a float's step. */
export interface ConstraintFault {
  readonly fault: 'CONSTRAINT';
  readonly constraint: NumberConstraint;
}

/** A value outside the format's size. */
export interface SizeFault {
  readonly fault: 'SIZE';
  readonly size: IntegerSize;
}

/** A value past a limit of the read. */
export interface LimitFault {
  readonly fault: 'LIMIT';
  readonly limit: NumberLimit;
  readonly bound: bigint;
  /** Into the text judged, from its start, where the limit names a place. */
  readonly index: number | undefined;
}

/** Every refusal a judgement answers. */
export type Fault =
  SyntaxFault | LengthFault | BoundFault<unknown> | ConstraintFault | SizeFault | LimitFault;

/** Whether what a judgement answered is a refusal: no value a format reads has a `fault`. */
export function isFault(judged: unknown): judged is Fault {
  return typeof judged === 'object' && judged !== null && 'fault' in judged;
}

export function syntaxFault(reason: NumberSyntaxReason, index: number): SyntaxFault {
  return { fault: 'SYNTAX', reason, index };
}

/**
 * The range `from` to `to` of `text`, the whole of it where they are not given.
 *
 * @throws RangeError if they are not integers with `0 <= from <= to <= text.length`
 */
export function rangeOf(
  text: string,
  from: number | undefined,
  to: number | undefined,
): readonly [number, number] {
  // Only `undefined` is an absent bound: `null` is no integer, and is refused below, where `??`
  // would take it for 0 or for the text's length.
  // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
  const start = from === undefined ? 0 : from;
  // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
  const end = to === undefined ? text.length : to;
  if (!(Number.isInteger(start) && Number.isInteger(end) && 0 <= start && start <= end)) {
    throw new RangeError('from and to must be integers with 0 <= from <= to');
  }
  if (end > text.length) {
    throw new RangeError('to must be at most the length of the text');
  }
  // Adding 0 makes an index written -0 the zero every other is.
  return [start + 0, end + 0];
}

/** `from` to `to` of `text`: the text itself where the range is all of it, else a slice. */
export function part(text: string, from: number, to: number): string {
  return from === 0 && to === text.length ? text : text.slice(from, to);
}

/** @throws TypeError if `text` is not a string */
export function checkedText(text: unknown): string {
  if (typeof text !== 'string') {
    throw new TypeError('text must be a string');
  }
  return text;
}

/** The reads a format makes of one judgement. */
export interface Reads<V> {
  /** The value of the range, or the read refusal's error thrown. */
  readonly judged: (text: string, from?: number, to?: number) => V;
  /** The value of the range, or `undefined` where it is refused or is no text. */
  readonly quiet: (text: string, from?: number, to?: number) => V | undefined;
  readonly readString: (text: string, from?: number, to?: number) => string;
  readonly tryReadString: (text: string, from?: number, to?: number) => string | undefined;
  readonly isValid: (text: string, from?: number, to?: number) => boolean;
}

/**
 * The reads of one judgement: `judge` answers the value of a whole text or its fault, each index
 * into it; `refuse` answers the error the format's read refusal answers for a fault of the range
 * `from` to `to` of `text`, each index moved by `from`.
 */
export function readsOf<V>(
  judge: (text: string) => V | Fault,
  refuse: (text: string, from: number, to: number, fault: Fault) => unknown,
): Reads<V> {
  const judged = (text: string, from?: number, to?: number): V => {
    const plain = checkedText(text);
    const [start, end] = rangeOf(plain, from, to);
    const answer = judge(part(plain, start, end));
    if (isFault(answer)) {
      // The refusal is handed the text the caller gave, as it gave it.
      throw refuse(text, start, end, answer);
    }
    return answer;
  };
  /** The value of a range of a text, or `undefined` where it is refused or is no text. */
  const quiet = (text: string, from?: number, to?: number): V | undefined => {
    if (typeof text !== 'string') {
      return undefined;
    }
    const [start, end] = rangeOf(text, from, to);
    const answer = judge(part(text, start, end));
    return isFault(answer) ? undefined : answer;
  };
  return {
    judged,
    quiet,
    readString: (text, from, to) => {
      const plain = checkedText(text);
      const [start, end] = rangeOf(plain, from, to);
      judged(plain, start, end);
      return part(plain, start, end);
    },
    tryReadString: (text, from, to) => {
      if (typeof text !== 'string') {
        return undefined;
      }
      const [start, end] = rangeOf(text, from, to);
      return isFault(judge(part(text, start, end))) ? undefined : part(text, start, end);
    },
    isValid: (text, from, to) => {
      if (typeof text !== 'string') {
        return false;
      }
      const [start, end] = rangeOf(text, from, to);
      return !isFault(judge(part(text, start, end)));
    },
  };
}

/**
 * A fault's index into the text as given: a fault of a range counts from the range's start.
 */
export function moved(index: number, from: number): number {
  return index + from;
}

/**
 * Refuses a value function that is no function.
 *
 * @throws TypeError if `value` is not a function
 */
export function checkedValue(value: unknown): void {
  if (typeof value !== 'function') {
    throw new TypeError('value must be a function');
  }
}

/**
 * What a value function answered, which must be a value.
 *
 * @throws TypeError if it answered `null` or `undefined`
 */
export function answered<T>(value: T): T {
  if (value === null || value === undefined) {
    throw new TypeError('the value function answered no value');
  }
  return value;
}

/**
 * The refusal given, or `fallback` where none is. Each of `methods` is read from the refusal given
 * once, here, and held in a frozen record that calls it with the caller's object as `this`, so that
 * a method reassigned or deleted after the format is made, or a getter that answers another
 * function later, changes nothing of what the format calls.
 *
 * @throws TypeError if one is given that is not an object with each of `methods` a function
 */
export function settledRefusal<R>(
  refusal: unknown,
  name: string,
  methods: readonly string[],
  fallback: R,
): R {
  if (refusal === undefined) {
    return fallback;
  }
  if (typeof refusal !== 'object' || refusal === null) {
    throw new TypeError(`${name} must be an object`);
  }
  const held: Record<string, (...args: unknown[]) => unknown> = {};
  for (const method of methods) {
    const read: unknown = (refusal as Readonly<Record<string, unknown>>)[method];
    if (typeof read !== 'function') {
      throw new TypeError(`${name}.${method} must be a function`);
    }
    held[method] = (...args: unknown[]): unknown => Reflect.apply(read, refusal, args);
  }
  return Object.freeze(held) as R;
}

/**
 * The text of a write, where the format's own read admits it; else the error the write refusal
 * answers for its fault, thrown. The text is judged whole, its indices its own.
 */
export function admitted(
  text: string,
  judge: (text: string) => unknown,
  refuse: (text: string, fault: Fault) => unknown,
): string {
  const answer = judge(text);
  if (isFault(answer)) {
    throw refuse(text, answer);
  }
  return text;
}

/** A write refused: the text it would have written, `''` where that is too long to build. */
export interface Unwritten {
  readonly text: string;
  readonly fault: Fault;
}

/**
 * The text of a write spelt, where the format's own read admits it, or its refusal. A spelling
 * past any length a format admits, given as its length alone, is refused for `maxLength` with that
 * count, and no text is built.
 */
export function judgedWrite(
  spelt: string | { readonly length: number },
  judge: (text: string) => unknown,
  maxLength: number,
): string | Unwritten {
  if (typeof spelt !== 'string') {
    return {
      text: '',
      fault: {
        fault: 'LENGTH',
        constraint: 'MAX_LENGTH',
        bound: maxLength,
        count: () => spelt.length,
      },
    };
  }
  const answer = judge(spelt);
  return isFault(answer) ? { text: spelt, fault: answer } : spelt;
}

/**
 * The count of a length fault of a text, which every one holds; only an integer's value of more
 * digits than `maxLength`, which no text broke, holds none.
 */
export function counted(count: (() => number) | undefined): number {
  if (count === undefined) {
    throw new Error('a length refusal of a text holds its count');
  }
  return count();
}
