# @ltr8/number

`@ltr8/number` is a TypeScript library that reads a number's text in full and writes a number back
as text, by a format the caller makes of options. The plainest setting reads exactly the `number`
of [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259), JSON's. Its wider settings read forms other
standards define: the hexadecimal floating constant of C99, ISO/IEC 9899:1999
([WG14](https://www.open-std.org/jtc1/sc22/wg14/www/standards)), which
[IEEE 754-2019](https://standards.ieee.org/ieee/754/6210/) names for a hexadecimal significand,
and the special values `.nan` and `.inf` of the core schema of
[YAML 1.2.2](https://yaml.org/spec/1.2.2/).

It is the TypeScript port of the ltr8-number project, one library in several languages, whose hub
is [ltr8-io/ltr8-number](https://github.com/ltr8-io/ltr8-number). The documentation of the ltr8
libraries is published at https://ltr8.io.

The current release is 1.0.0, on npm. What this branch holds is not released: the formats below
replace 1.0's `numberParser`, and the [table](#from-10) says which call replaces each of its
functions.

```sh
npm install @ltr8/number
```

## Use

A format reads a text of one type and writes a value of it, each judged by the same options. There
is one format a type:

| Format                    | Reads and writes                                                        |
| ------------------------- | ----------------------------------------------------------------------- |
| `integerFormat(options)`  | an integer, a `bigint`, or of 64 bits, signed or not, or a safe integer |
| `decimalFormat(options)`  | an exact `Decimal`, its digits as written                               |
| `floatFormat(options)`    | the nearest binary64, or binary32 by `width`, a `number`                |
| `rationalFormat(options)` | a `Rational`, its terms as written, not reduced                         |
| `complexFormat(options)`  | a `Complex`, an exact decimal of each part                              |

```ts
import { decimalFormat, floatFormat, integerFormat, STANDARD_FLOAT_FORMAT } from '@ltr8/number';

STANDARD_FLOAT_FORMAT.read('0.1'); // 0.1, the nearest binary64
STANDARD_FLOAT_FORMAT.write(0.1); // '0.1', the shortest digits that read back to it
integerFormat().read('123456789012345678901234567890'); // 123456789012345678901234567890n
integerFormat().tryReadSafeInteger('9007199254740993'); // undefined: no number holds it exactly
decimalFormat().read('0.10'); // { unscaled: 10n, exponent: -2 }
decimalFormat().write({ unscaled: 10n, exponent: -2 }); // '0.10'
floatFormat({ width: 'BINARY32' }).write(Math.fround(0.1)); // '0.1'
```

`STANDARD_INTEGER_FORMAT`, `STANDARD_DECIMAL_FORMAT`, `STANDARD_FLOAT_FORMAT`,
`STANDARD_RATIONAL_FORMAT` and `STANDARD_COMPLEX_FORMAT` are the formats of no option, which read
exactly RFC 8259's `number`.

Each read is a function of the format, taken from it and called apart as well:

| Of every format          | Answers                                                              |
| ------------------------ | -------------------------------------------------------------------- |
| `read(text, from?, to?)` | the value of the format's type, or throws why not                    |
| `tryRead`                | the value, or `undefined`                                            |
| `readString`             | the text as given, judged as `read` judges it                        |
| `tryReadString`          | the text, or `undefined`                                             |
| `isValid`                | whether `read` reads it                                              |
| `write(value)`           | the value's text, judged as `read` would judge it, or throws why not |
| `writeString(text)`      | the text as given, where `read` reads it                             |
| `isWritable`             | whether `write` writes the value; `isWritableString`, the text       |

`from` and `to` name a range of a larger text, as `String.prototype.slice` does, and the range is
read as a text of its own; an index a refusal holds counts from the start of the whole text. Only
`undefined` is a bound left out: a range that is no range of the text, `null` among them, is a
`RangeError` from every read, quiet or not. A quiet read and a check of what is no string answer
`undefined` and `false`, and `read` throws a `TypeError`.

The integer format reads to other types too: `readInt64` and `readUint64` to a `bigint` of 64 bits,
and `readSafeInteger` to a `number`, each with its `tryRead...`; and writes a safe integer,
`writeSafeInteger`. The float format reads a hexadecimal float, `0x1.8p3`, which is no number to its
other reads: `readHexFloat`, `tryReadHexFloat` and `isValidHexFloat`. The rational and the complex
formats read to a value of the caller's, and write one by its parts:

```ts
import { complexFormat, rationalFormat } from '@ltr8/number';

rationalFormat().read('6/4'); // { numerator: 6n, denominator: 4n }
rationalFormat().readValue('6/4', (n, d) => [n, d]); // [6n, 4n]
rationalFormat().writeParts(6n, 4n); // '6/4'
complexFormat().read('42'); // a real alone: { real: 42 and 0, imaginary: 0 and 0 }
const zero = { unscaled: 0n, exponent: 0 };
complexFormat().writeParts({ unscaled: 42n, exponent: 0 }, zero); // '42+0i'
```

A format's options are the grammar's switches and lengths, and its own:

| Switch               | Admits                                              |
| -------------------- | --------------------------------------------------- |
| `allowPlusSign`      | `+1`                                                |
| `allowLeadingPoint`  | `.5`                                                |
| `allowSeparators`    | `1_000`, a `_` between two digits                   |
| `allowRadixPrefixes` | `0xFF`, `0o17`, `0b101`                             |
| `allowSpecialValues` | `.nan`, `.inf`, `.infinity` and the last two signed |
| `allowLeadingZeros`  | `007`                                               |
| `refuseExponent`     | refuses `1e3`, which every other setting reads      |

Every switch is off where it is not given, which is RFC 8259's reading. `maxIntegerDigits`,
`maxDecimalIntegerDigits` and `maxFractionDigits` bound the digits of a `number` as written, each
from 1 to 1,024 and unset unless given, and refuse a text past one as `CHARACTER` at the first digit
past it. A format also takes `minLength` and `maxLength`, which the text's own length is held to.
`maxLength` is 128 where it is not given ([How long a text may be](#how-long-a-text-may-be)).

| Option                  | Of                          | Does                                                                    |
| ----------------------- | --------------------------- | ----------------------------------------------------------------------- |
| `allowIntegralDecimals` | the integer format          | reads `1.0` and `1e3` as integers, and refuses `1.5`                    |
| `size`                  | the integer format          | `{ bits, signed }`, the integers of that many bits, 1 to the most       |
| `width`                 | the float format            | `'BINARY64'`, unless given, or `'BINARY32'`                             |
| `refuseOverflow`        | the float format            | refuses a finite text that rounds to an infinity                        |
| `min`, `exclusiveMin`   | the integer, decimal, float | the least value, each a `Decimal`, a `bigint`, or of a float a `number` |
| `max`, `exclusiveMax`   | the integer, decimal, float | the greatest value                                                      |
| `multipleOf`            | the integer, decimal, float | the step, which every value is a whole multiple of                      |
| `readRefusal`           | every format                | what a read throws, the library's errors unless given                   |
| `writeRefusal`          | every format                | what a write throws                                                     |

A bound and a step of the integer and the decimal format judge the exact value the text writes. A
size's bits run from 1 to the most a bound has, 2^3401 being 1,024 digits.

```ts
const cents = decimalFormat({ min: 0n, multipleOf: { unscaled: 1n, exponent: -2 } });
cents.read('0.30'); // { unscaled: 30n, exponent: -2 }
cents.tryRead('0.305'); // undefined: no multiple of the step
integerFormat({ size: { bits: 8, signed: false } }).tryRead('256'); // undefined
```

Options that cannot hold together make no format: a `RangeError`, with a message that says which.
`numberOptionViolations(options)` answers the same of the bounds, the size and the width as a list,
without making a format. An own enumerable property the format does not take makes none either,
a `TypeError`: a `width` given to `integerFormat`, a size to `rationalFormat`, a name no format
has. The same holds of `numberGrammar` and `decimalWriter`. It throws at its default value too, so
the options of one format are no options of another: `floatFormat({ ...integerFormat().options })`
throws, for `allowIntegralDecimals`. One given as `undefined` is not given, and a property that is
inherited, not enumerable or keyed by a symbol is not looked for. A size given to `floatFormat` or
`decimalFormat` is theirs, and they read as with none.

A grammar takes a text apart into its form, the parts as they are written, and the value is read
from the form:

```ts
import { JSON_NUMBER_GRAMMAR, numberFormToNumber, numberGrammar } from '@ltr8/number';

const grammar = numberGrammar({ allowRadixPrefixes: true, allowSeparators: true });
grammar.parse('1_000'); // { kind: 'INTEGER', digits: '1_000' }
numberFormToNumber(grammar.parse('0xFF')); // 255
JSON_NUMBER_GRAMMAR.scan('[12,3]', 1); // 3: where the number that begins at 1 ends
```

Beside `parse`, a grammar reads two forms no `number` is, whatever its switches: `parseRational`
and `parseComplex`. `isHexFloat` answers whether a text is a hexadecimal float, which has no form:
the float format reads its value.

## Writing

A write spells the value and judges the text it spells as the format's read would judge it, so a
format writes no text it would not read, and what it writes reads back to the same value:

- An integer in its decimal digits, a `-` for a negative.
- A float in the shortest digits that read back to it, in the layout of ECMAScript's
  `Number.prototype.toString`: `0.1`, `1e+21`, `1e-7`. `-0` keeps its sign. A binary32 is written
  in its own shortest digits, `0.1` and not `0.10000000149011612`, and a `number` no binary32 holds
  is refused, `NumberTextError` of the reason `WIDTH`, a `RangeError`. A special value is `.nan`,
  `.inf` or `-.inf`, which a format reads only with `allowSpecialValues`.
- A decimal with its scale kept, `1.50`, in the General Decimal Arithmetic's scientific string with
  a lowercase `e` and a sign on the exponent: `1e+3`, `1.23e-7`. Under `refuseExponent` it is plain,
  `1000`, so that a reader of the same options reads it.
- A rational as its terms, not reduced: `2/4`.
- A complex with both parts always: `42+0i`.

A text the format would refuse is refused, with the error the read would give: `MAX_LENGTH` of a
text longer than `maxLength`, with the count of the text it would have written, and a bound of a
value outside it. A plain decimal too long for any format is refused for its length without its
digits written out, and a `bigint` of more digits than any format admits has them counted without
being written. `writeString(text)` writes a text as given, where the read reads it.

A check, `isWritable`, `isWritableParts`, `isWritableString` and `isWritableSafeInteger`, answers
`false` for what is no value of its type, and never throws for the value it is given, but what the
caller's own code throws. A write of the same throws a `TypeError`: a rational of a denominator of 0
or below is no rational, and its write throws one too. A check and a write read the
value once, field by field, into a copy, and judge and spell the copy.

`decimalWriter(options)` writes an exact decimal to a number of places, plain and never with an
exponent, of ltr8-io/ltr8-number#72. It is no format, and reads nothing:

```ts
import { decimalWriter } from '@ltr8/number';

const sfv = decimalWriter({ maxFractionDigits: 3, minFractionDigits: 1, maxIntegerDigits: 12 });
sfv.write({ unscaled: 12345n, exponent: -4 }); // '1.234', half to even
sfv.write({ unscaled: 1n, exponent: 0 }); // '1.0'
```

| Option              | Unset       | Does                                                                      |
| ------------------- | ----------- | ------------------------------------------------------------------------- |
| `maxFractionDigits` | no rounding | rounds to at most this many places, 0 to 1,024                            |
| `minFractionDigits` | 0           | writes at least this many places, 0 to `maxFractionDigits`, or to 1,024   |
| `rounding`          | `HALF_EVEN` | the rule at a tie, `'HALF_EVEN'` or `'HALF_AWAY_FROM_ZERO'`               |
| `maxIntegerDigits`  | none        | refuses a value of more digits before the point, once rounded, 1 to 1,024 |

It refuses a value past `maxIntegerDigits` with a `NumberConstraintError` of
`MAX_INTEGER_DIGITS`, whose `bound` is the option. It takes an exact decimal and no `number`: a
caller with a float converts it through its shortest text first, `decimalFromNumber`. A value of
any exponent is answered without a power of ten of it built, but with no `maxIntegerDigits` the
text of a vast positive exponent is written out whole, and with no `maxFractionDigits` that of a
vast negative exponent is too. A text longer than a string holds, 2^29 - 24 characters in V8, is
refused with a `RangeError` before any of it is built, whose message gives its length and that
figure. A host whose strings hold more is refused the same, so that every host writes the same
texts.

## A float

Each read of a float answers a `number`, the float nearest the text's value, ties to even. Below
half the least it is a zero. Past the greatest it is an infinity where the format reads one, with
`allowSpecialValues`; a format that reads no infinity refuses a finite text that rounds to one, for
the constraint `REFUSE_OVERFLOW`, and `refuseOverflow` refuses it where the format reads one too.
A hexadecimal float holds no infinity, so one that rounds to one is refused always. No zero is
refused, and not `.inf`, which says what it is:

```ts
const special = floatFormat({ allowSpecialValues: true });
special.read('1e999'); // Infinity
STANDARD_FLOAT_FORMAT.tryRead('1e999'); // undefined: REFUSE_OVERFLOW
STANDARD_FLOAT_FORMAT.read('1e-400'); // 0
STANDARD_FLOAT_FORMAT.readHexFloat('0x1.8p3'); // 12
```

A float's bounds are rounded to its width once, where the format is made, and judge the float a
text rounds to, and a `NaN` under any bound or step is refused `NAN`. The step judges the exact
value of the text. The owner, on ltr8-io/ltr8-number#93: "yes.. the Java reading is the right
approach for every language." A bound that rounds to an infinity makes no format. A bound may be a
`Decimal`, a `bigint` or a `number`:

```ts
const tenth = floatFormat({ max: 0.1 });
tenth.read('0.10000000000000001'); // 0.1: the float is the bound's
tenth.tryRead('0.1000000000000001'); // undefined: MAX
```

A binary32 is rounded twice, to the nearest binary64 and that to the nearest binary32, which the hub
lists among its
[differences](https://github.com/ltr8-io/ltr8-number/blob/main/docs/differences.md). So a few texts
beside the point halfway between two binary32 values read as the other of the two. At the greatest
binary32 the other is an infinity: a few texts just below 2^128 - 2^103 read as `Infinity`, or are
refused for `REFUSE_OVERFLOW` where the format reads no infinity. A bound is rounded the same way.

The library reads to a binary64 and to a binary32, and to no other format of IEEE 754. A binary128
and a binary256, `float128` and `float256`, are not supported. That is a decision on what the
library is for. Both are rare in data interchange, and call for handling of the caller's own. None
of the languages that the library is written in has a stable built-in type for either.

In place of them, the form of a number holds its text whole, whatever its exponent. Its exact
decimal covers a binary128's range, which goes to about 1.19e4932, and not a binary256's: its
exponent is held to decimal128's (below).

## What it refuses

A read refuses with one of three kinds of error, told apart by `instanceof`:

| Error                                   | Refuses                                                                    | The caller                                            |
| --------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------- |
| `NumberSyntaxError`, a `SyntaxError`    | a text that is not of the form, or that the target of the read cannot take | changes the text                                      |
| `NumberConstraintError`, a `RangeError` | a text or a value that an option refuses                                   | moves the option                                      |
| `NumberLimitError`, a `RangeError`      | a value past a limit of the read, which no option moves                    | stores the value another way, or reads it another way |

`NumberParserError` is the type of the three, and `isNumberParserError(error)` answers whether an
error is one of them. A quiet read throws nothing for the text it is given. A write refuses a value
no text of its form spells with a fourth, `NumberTextError`.

A `NumberSyntaxError` has a `reason` and an `index` in UTF-16 units, as `String.prototype.at` takes
it:

| `reason`        | What is wrong                                              |
| --------------- | ---------------------------------------------------------- |
| `CHARACTER`     | a character no text of the form continues with             |
| `END`           | the text ends before its form is complete: `-`, `1.`, `0x` |
| `DECIMAL`       | a decimal read as an integer                               |
| `SPECIAL_VALUE` | `.nan` or an infinity read to a type that has none         |
| `NAN`           | `.nan` whole, where the format reads no special value      |
| `INFINITY`      | an infinity whole, `.inf` or `+.inf`, where it reads none  |

A grammar refuses with all but `DECIMAL`. A `NumberConstraintError` has the `constraint` and no
index: `MIN_LENGTH` or `MAX_LENGTH` of a text whose length the format does not admit, with the
`bound` it was held to and the `count` of the text's code points; `SIZE`, with the size's bits as
its `bound` and whether it is `signed`; `REFUSE_OVERFLOW`; and `MIN`, `EXCLUSIVE_MIN`, `MAX`,
`EXCLUSIVE_MAX` and `MULTIPLE_OF` of a value. An integer read from a decimal whose digits written
out break `maxLength`, where its text does not, has the `bound` and no `count`.

A `NumberLimitError` has the `limit`, its `bound`, a `bigint`, the end of the limit the value is
past, and the `index` where the limit names one:

| `limit`    | Of                                                                             | `bound`                                                                                                                      | `index`                |
| ---------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `RANGE`    | `readInt64`, `readUint64`, `readSafeInteger`                                   | by the value's sign, the least or the greatest the read holds: -2^63 or 2^63 - 1, 0 or 2^64 - 1, and -(2^53 - 1) or 2^53 - 1 | 0, the first character |
| `EXPONENT` | the decimal and complex formats, `numberFormToDecimal`, `complexFormToComplex` | -6,176 or 6,144, the end of decimal128's exponents that the power of ten of the leading digit is past                        | none                   |

The order a read judges in is the length, the form and the bounds on digits, the special value, the
size, the digits of an integral decimal, the limit or the overflow, the lower bound, the upper, and
the step.

A minor version may add a reason; a caller that matches every reason keeps a default case.
A minor version may add a constraint; a caller that matches every constraint keeps a default case.
A minor version may add a limit, or a kind of refusal, too; a caller that matches every one keeps
a default case.

A refusal holds nothing of the input, and is safe to log whatever was read. Its message states the
reason and the index, the option and its figures, or the limit and its bound, and no character of
the text and no value it writes: `the text has a character out of place at index 2`,
`the value is less than min`. No field of an error returns the text, and no error has a cause. A
caller that shows the text quotes it itself, with `@ltr8/unicode-units`' `quote`, or words its own
refusal, `readRefusal`, which is handed the text, the range, the format and why:

```ts
import { quote } from '@ltr8/unicode-units';

const format = integerFormat({
  readRefusal: {
    syntax: (text, from, to, _format, reason, index) =>
      new Error(`${quote(text.slice(from, to))}: ${reason} at ${String(index - from)}`),
    length: (_text, _from, _to, _format, constraint, count, bound) =>
      new Error(`${String(count)} past ${constraint} ${String(bound)}`),
    size: () => new Error('outside the size'),
    bound: (_text, _from, _to, _format, constraint) => new Error(constraint),
    limit: (_text, _from, _to, _format, limit) => new Error(limit),
  },
});
format.read('1x'); // throws Error: "1x": CHARACTER at 1
```

Each method of a refusal is read once, where the format is made, and called with the caller's
object as `this`. A write's refusal is handed the text it spelt, never the value, and of a length
the count alone. Every `limit` method, of a read and of a write, is handed the limit, its `bound`
and last the `index` the `NumberLimitError` would hold: of `RANGE` the number's first character,
counted from the start of the text as given, and of `EXPONENT`, which names no place, `undefined`. `INTEGER_READ_REFUSAL`, `FLOAT_WRITE_REFUSAL` and the rest are the library's own.

### How long a text may be

| What is read                                                                       | Default | At most | Counted in                                                                                                  |
| ---------------------------------------------------------------------------------- | ------- | ------- | ----------------------------------------------------------------------------------------------------------- |
| A number, rational, complex number or hexadecimal float                            | 128     | 1,024   | Code points of the text, every sign, point, separator and letter among them                                 |
| An integer read from a decimal, by the integer format with `allowIntegralDecimals` | 128     | 1,024   | Code points of the text, and then digits of the integer, those an exponent adds among them: `1e128` has 129 |

Both bounds are this library's and no standard's. Every integer of 256 bits fits the default, in
decimal or hexadecimal, with a separator every three digits, and a format takes a longer one, up to
1,024:

```ts
const modulus = integerFormat({ maxLength: 1000 }).tryRead('9'.repeat(617)); // a bigint
integerFormat().tryRead('9'.repeat(617)); // undefined: MAX_LENGTH, bound 128, count 617
```

A longer number is for a reader of its own, and `maxLength` takes no word for no bound. The length
is the text's code points, a lone surrogate counting one, the same in every language, and for every
number that is its characters. It bounds the work a text costs and not the value, which `max` does.
A quiet read and a check count no more of a text than the bound; a refusal counts the text, once.

An exponent makes a long number of a short text, which is why an exact integer is held to
`maxLength` on its digits too. The message then says
`the text is a number of more digits than maxLength, 128`. A read of a float rounds, and reads
`1e200` and `1e-200`.

An exact decimal is held to IEEE 754 decimal128's exponents instead: the power of ten of its leading
digit lies from -6,176 to 6,144, subnormals included, so `1e6144`, `9.99e6144` and `1e-6176` are
read, and `1e6145` and `1e-6177` refused for the limit `EXPONENT`, which no option moves. A zero
is always read, its places after the point clamped at 6,176: `0e-9999` is 0 and -6,176. A literal's
length and a value's size are two bounds. A decimal holds `1e1024` as 1 and 1,024, cheaply, where an
integer is written out whole, so `decimalText` of a decimal read is as long as its value is large or
small, to 6,177 digits. A form keeps its exponent as it is written, and `numberFormToDecimal` and
`complexFormToComplex` hold it as the decimal format does, throwing the `NumberLimitError` of
`EXPONENT` it refuses with, its bound and all; and they hold its digits to the 1,024 of the longest
text, throwing a plain `RangeError` past that, since no text has more.

A text past `maxLength` is refused before any of it is read as a number, so it may be one or not. It
is refused for the constraint `MAX_LENGTH`: a `NumberConstraintError`, whose message says `the text
is longer than maxLength, 128 code points`, and never the `NumberSyntaxError` of a malformed text. A
quiet read answers `undefined` for both. A caller who reads a token as text where it is no number
asks a scan, which holds no length, since it makes nothing and takes time in line with the text:

```ts
const token = '9'.repeat(617);
JSON_NUMBER_GRAMMAR.tryParse(token); // undefined
JSON_NUMBER_GRAMMAR.tryScan(token) === token.length; // true: a number, and one past maxLength
```

`minLength` is optional, and refuses a text as `MIN_LENGTH` in the same way. One above 128 needs a
`maxLength` beside it. Both are on a text that is read or written: `decimalText`, `rationalText`
and the rest write a value whole, and may write a text longer than a format reads.

A bound or a `multipleOf` has at most 1,024 digits, and an exponent of -8,192 to 8,192.

## From 1.0

The formats replace 1.0's parser, and no alias of a removed name is kept:

| 1.0                                                                                                                                                        | Now                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `numberParser({ grammar, ...options })`                                                                                                                    | `integerFormat`, `decimalFormat` or `floatFormat` of the grammar's options and the rest |
| `parser.parseSafeInteger`, `tryParseSafeInteger`                                                                                                           | `integerFormat(options).readSafeInteger`, `tryReadSafeInteger`                          |
| `parser.parseInt64`, `tryParseInt64`                                                                                                                       | `integerFormat(options).readInt64`, `tryReadInt64`                                      |
| `parser.parseBigInt`, `tryParseBigInt`                                                                                                                     | `integerFormat(options).read`, `tryRead`                                                |
| `parser.parseDecimal`, `tryParseDecimal`                                                                                                                   | `decimalFormat(options).read`, `tryRead`                                                |
| `parser.parseNumber`, `tryParseNumber`                                                                                                                     | `floatFormat(options).read`, `tryRead`                                                  |
| `parser.parseBinary32`, `tryParseBinary32`                                                                                                                 | `floatFormat({ ...options, width: 'BINARY32' }).read`, `tryRead`                        |
| `parser.parseHexFloat`, `tryParseHexFloat`                                                                                                                 | `floatFormat(options).readHexFloat`, `tryReadHexFloat`                                  |
| `parser.parseHexFloat32`, `tryParseHexFloat32`                                                                                                             | `floatFormat({ ...options, width: 'BINARY32' }).readHexFloat`                           |
| `parser.safeIntegerRefusal` and each other `...Refusal(text)`                                                                                              | the read's error, or a `readRefusal` of the caller's                                    |
| `parser.violation(value)`                                                                                                                                  | `format.isWritable(value)`, and the error `format.write(value)` throws                  |
| `parser.options`                                                                                                                                           | `format.options`                                                                        |
| `grammar.refusal`, `scanRefusal`, `rationalRefusal`, `complexRefusal`                                                                                      | the error `parse`, `scan`, `parseRational` and `parseComplex` throw                     |
| `grammar.parseRational` to a value, `rationalFormToRational`                                                                                               | `rationalFormat(options).read`, or the grammar and the function as before               |
| `grammar.parseComplex` to a value, `complexFormToComplex`                                                                                                  | `complexFormat(options).read`, or the grammar and the function as before                |
| the types `NumberParser`, `NumberParserOptions`, `NumberRefusal`, `SyntaxRefusal`, `ConstraintRefusal`, `LimitRefusal` and the rest of the refusal as data | the formats' types and the errors                                                       |

`floatText(Infinity)` is `.inf` now, and was `+.inf`; every other answer of the functions of a form
and of a value is 1.0's.

## Requirements

- Node 24 or later, or a current browser. The library uses no Node built-in and no DOM API.
- One dependency, `@ltr8/unicode-units`, of the same family, which counts a text in code points.
  Nothing outside the family.
- ESM and CommonJS builds, with type declarations for each.

## Building

```
./scripts/fetch-references.sh    # the conformance suite the tests read, from the hub
npm ci
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build            # tsup: ESM, CommonJS and declarations into dist/
npm run check:package    # publint and are-the-types-wrong over the packed archive
npm run smoke            # packs, installs into a throwaway project, imports it both ways
```

## Issues and contributions

Every port of the project answers the same questions. The ports agree on `MAJOR.MINOR`, and the
patch is each port's own: every port at one `MAJOR.MINOR` has the same surface and gives the same
answers, but for the
[differences the hub lists](https://github.com/ltr8-io/ltr8-number/blob/main/docs/differences.md).

A problem with this library, or with the project, is reported at the hub's
[issues](https://github.com/ltr8-io/ltr8-number/issues), whichever port it concerns. Pull requests
are not accepted here: the ports must answer alike, so a change is made by the project across
every port at once, from an issue at the hub, which a pull request to one port cannot do. The
hub's [CONTRIBUTING.md](https://github.com/ltr8-io/ltr8-number/blob/main/CONTRIBUTING.md) gives the
policy in full.

## Origin

`@ltr8/number` is written for [TSON](https://tson.io) (Typed Schema Object Notation), whose values
include numbers. It knows nothing of TSON and is useful without it.

## Licence

Copyright (c) 2026, [Litterat Pty Ltd](https://litterat.io).

Apache License 2.0; see [LICENSE](LICENSE).
