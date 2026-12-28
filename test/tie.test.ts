import { describe, expect, it } from 'vitest';
import {
  complexFormat,
  decimalFormat,
  floatFormat,
  integerFormat,
  rationalFormat,
  type Decimal,
  type FloatReadRefusal,
  type IntegerReadRefusal,
} from '../src/index.js';

/**
 * A caller that binds a field's type to one read and one write of a configured format, as a
 * schema-backed serializer does, through the public surface alone. TypeScript erases a type when
 * the program runs, so the binding is by name: a format's functions are bound to it already, and
 * a caller takes them as function values.
 */

/** The facets a schema states of a number: its kind, its size, its bounds and its length. */
interface NumberType {
  readonly kind: 'int' | 'uint' | 'float32' | 'float64' | 'decimal' | 'rational' | 'complex';
  readonly bits?: number;
  readonly min?: string;
  readonly max?: string;
  readonly maxLength?: number;
}

/** A caller's diagnostic, which its refusal makes so that the caller words its own message. */
class Diagnostic extends Error {}

const INTEGER: IntegerReadRefusal = {
  syntax: (_text, from, _to, _format, reason, index) =>
    new Diagnostic(`not an integer: ${reason} at ${String(index - from)}`),
  length: (_text, _from, _to, _format, constraint, count, bound) =>
    new Diagnostic(`${String(count ?? 'its digits')} past ${constraint} ${String(bound)}`),
  size: (_text, _from, _to, _format, size) =>
    new Diagnostic(`outside ${size.signed ? 'int' : 'uint'}${String(size.bits)}`),
  bound: (_text, _from, _to, _format, constraint) => new Diagnostic(`out of ${constraint}`),
  limit: (_text, _from, _to, _format, limit) => new Diagnostic(`past ${limit}`),
};

const FLOAT: FloatReadRefusal = {
  syntax: (_text, from, _to, _format, reason, index) =>
    new Diagnostic(`not a float: ${reason} at ${String(index - from)}`),
  length: (_text, _from, _to, _format, constraint, count, bound) =>
    new Diagnostic(`${String(count)} past ${constraint} ${String(bound)}`),
  bound: (_text, _from, _to, _format, constraint, bound) =>
    new Diagnostic(`out of ${constraint} ${String(bound)}`),
  constraint: (_text, _from, _to, _format, constraint) => new Diagnostic(constraint),
};

/** A decimal of a schema's facet. */
function facet(text: string): Decimal {
  const format = decimalFormat({ maxLength: 1024 });
  return format.read(text);
}

/** One read, the same read of a range, and one write of a field's type. */
interface Tie<T> {
  readonly read: (text: string) => T;
  readonly ranged: (text: string, from: number, to: number) => T;
  readonly write: (value: T) => string;
}

function bounds(type: NumberType): object {
  return {
    ...(type.min === undefined ? {} : { min: facet(type.min) }),
    ...(type.max === undefined ? {} : { max: facet(type.max) }),
    ...(type.maxLength === undefined ? {} : { maxLength: type.maxLength }),
  };
}

function tieInteger(type: NumberType): Tie<bigint> {
  const format = integerFormat({
    ...bounds(type),
    ...(type.bits === undefined ? {} : { size: { bits: type.bits, signed: type.kind === 'int' } }),
    readRefusal: INTEGER,
  });
  return { read: format.read, ranged: format.read, write: format.write };
}

function tieFloat(type: NumberType): Tie<number> {
  const format = floatFormat({
    ...bounds(type),
    width: type.kind === 'float32' ? 'BINARY32' : 'BINARY64',
    readRefusal: FLOAT,
  });
  return { read: format.read, ranged: format.read, write: format.write };
}

/** A caller's own type of a fraction, and of a complex number. */
class Fraction {
  constructor(
    readonly top: bigint,
    readonly bottom: bigint,
  ) {}
}

class Point {
  constructor(
    readonly x: Decimal,
    readonly y: Decimal,
  ) {}
}

function tieFraction(): Tie<Fraction> {
  const format = rationalFormat();
  return {
    read: (text) => format.readValue(text, (n, m) => new Fraction(n, m)),
    ranged: (text, from, to) => format.readValue(text, (n, m) => new Fraction(n, m), from, to),
    write: (value) => format.writeParts(value.top, value.bottom),
  };
}

function tiePoint(): Tie<Point> {
  const format = complexFormat();
  return {
    read: (text) => format.readValue(text, (x, y) => new Point(x, y)),
    ranged: (text, from, to) => format.readValue(text, (x, y) => new Point(x, y), from, to),
    write: (value) => format.writeParts(value.x, value.y),
  };
}

describe('a caller that binds a field to a format', () => {
  it('reads and writes an integer of a size and bounds', () => {
    const tie = tieInteger({ kind: 'uint', bits: 16, max: '1000' });
    expect(tie.read('999')).toBe(999n);
    expect(tie.ranged('[999]', 1, 4)).toBe(999n);
    expect(tie.read(tie.write(42n))).toBe(42n);
    expect(() => tie.read('-1')).toThrow(new Diagnostic('outside uint16'));
    expect(() => tie.read('1001')).toThrow(new Diagnostic('out of MAX'));
    expect(() => tie.ranged('[9x]', 1, 3)).toThrow(
      new Diagnostic('not an integer: CHARACTER at 1'),
    );
  });

  it('reads and writes a float of each width, its bounds rounded to it', () => {
    const single = tieFloat({ kind: 'float32', max: '0.1' });
    expect(single.read('0.1')).toBe(Math.fround(0.1));
    expect(single.write(Math.fround(0.1))).toBe('0.1');
    expect(() => single.read('0.2')).toThrow(
      new Diagnostic(`out of MAX ${String(Math.fround(0.1))}`),
    );
    const double = tieFloat({ kind: 'float64', maxLength: 4 });
    expect(double.ranged('x1.5x', 1, 4)).toBe(1.5);
    expect(() => double.read('1.2345')).toThrow(new Diagnostic('6 past MAX_LENGTH 4'));
    expect(() => tieFloat({ kind: 'float64' }).read('1e999')).toThrow(
      new Diagnostic('REFUSE_OVERFLOW'),
    );
  });

  it('reads and writes a type of its own, through the parts', () => {
    const fraction = tieFraction();
    const read = fraction.read('6/4');
    expect(read).toBeInstanceOf(Fraction);
    expect(read).toStrictEqual(new Fraction(6n, 4n));
    expect(fraction.ranged('(6/4)', 1, 4)).toStrictEqual(read);
    expect(fraction.write(read)).toBe('6/4');
    const point = tiePoint();
    expect(point.read('42')).toStrictEqual(
      new Point({ unscaled: 42n, exponent: 0 }, { unscaled: 0n, exponent: 0 }),
    );
    expect(point.write(point.read('1.5-2i'))).toBe('1.5-2i');
    expect(point.write(point.read('42'))).toBe('42+0i');
  });
});
