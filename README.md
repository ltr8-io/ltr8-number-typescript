# @ltr8/number

`@ltr8/number` is a TypeScript library that reads a number's text in full, against a grammar the
caller sets, and gives the number's form as written and its exact value. The grammar's plainest
setting reads exactly the `number` of [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259), JSON's.
Its wider settings read forms other standards define: the hexadecimal floating constant of C99,
ISO/IEC 9899:1999 ([WG14](https://www.open-std.org/jtc1/sc22/wg14/www/standards)), which
[IEEE 754-2019](https://standards.ieee.org/ieee/754/6210/) names for a hexadecimal significand,
and the special values `.nan` and `.inf` of the core schema of
[YAML 1.2.2](https://yaml.org/spec/1.2.2/).

It is the TypeScript port of the ltr8-number project, one library in several languages, whose hub
is [ltr8-io/ltr8-number](https://github.com/ltr8-io/ltr8-number). The documentation of the ltr8
libraries is published at https://ltr8.io.

The current release is 1.0.0, on npm:

```sh
npm install @ltr8/number
```

## Use

```ts
import {
  compareDecimals,
  decimalText,
  JSON_NUMBER_GRAMMAR,
  numberFormToNumber,
  numberGrammar,
  numberParser,
} from '@ltr8/number';

const json = numberParser({ grammar: JSON_NUMBER_GRAMMAR });
json.parseNumber('0.1'); // 0.1, the nearest binary64
json.parseNumber('1e999'); // Infinity, the nearest too
json.parseBigInt('123456789012345678901234567890'); // 123456789012345678901234567890n
json.parseDecimal('0.10'); // { unscaled: 10n, exponent: -2 }
json.tryParseSafeInteger('9007199254740993'); // undefined: no number holds it exactly
json.numberRefusal('01'); // { reason: 'CHARACTER', index: 1 }
decimalText(json.parseDecimal('0.10')); // '0.10'
compareDecimals(json.parseDecimal('1.0'), json.parseDecimal('1')); // 0
```

A parser's reads of a number are `parseSafeInteger`, `parseInt64`, `parseBigInt` and
`parseDecimal`, which answer the value exactly or refuse it, and `parseNumber` and `parseBinary32`,
which round to a [float](#a-float). `parseHexFloat` and `parseHexFloat32` round a hexadecimal float,
`0x1.8p3`, which is no number to the other reads. Bounds and a step judge the exact value the text
writes, never the float it rounds to:

```ts
const cents = numberParser({
  grammar: JSON_NUMBER_GRAMMAR,
  min: json.parseDecimal('0'),
  multipleOf: json.parseDecimal('0.01'),
});
cents.parseNumber('0.30'); // 0.3
cents.numberRefusal('0.305'); // { constraint: 'MULTIPLE_OF' }
```

A grammar takes a text apart into its form, the parts as they are written, and the value is read
from the form:

```ts
const grammar = numberGrammar({ allowRadixPrefixes: true, allowSeparators: true });
grammar.parse('1_000'); // { kind: 'INTEGER', digits: '1_000' }
numberFormToNumber(grammar.parse('0xFF')); // 255
JSON_NUMBER_GRAMMAR.scan('[12,3]', 1); // 3: where the number that begins at 1 ends
```

| Switch               | Admits                                              |
| -------------------- | --------------------------------------------------- |
| `allowPlusSign`      | `+1`                                                |
| `allowLeadingPoint`  | `.5`                                                |
| `allowSeparators`    | `1_000`, a `_` between two digits                   |
| `allowRadixPrefixes` | `0xFF`, `0o17`, `0b101`                             |
| `allowSpecialValues` | `.nan`, `.inf`, `.infinity` and the last two signed |

Every switch is off where it is not given, which is `JSON_NUMBER_GRAMMAR`. A grammar also takes
`minLength` and `maxLength`, which the text's own length is held to. `maxLength` is 128 where it is
not given ([How long a text may be](#how-long-a-text-may-be)). Beside `parse`, a grammar
reads two forms no `number` is, whatever its switches: `parseRational` and `parseComplex`.
`isHexFloat` answers whether a text is a hexadecimal float, which has no form: a parser reads its
value.

## A float

| Read              | Takes                        | Answers the nearest |
| ----------------- | ---------------------------- | ------------------- |
| `parseNumber`     | a `number`                   | binary64            |
| `parseBinary32`   | a `number`                   | binary32            |
| `parseHexFloat`   | a hexadecimal float, `0x1p3` | binary64            |
| `parseHexFloat32` | a hexadecimal float, `0x1p3` | binary32            |

Each answers a `number`, the float nearest the text's value, ties to even. Past the greatest float
that is an infinity, and below half the least a zero. A parser given `refuseOverflow` refuses a
finite text that rounds to an infinity, for the constraint `REFUSE_OVERFLOW`. It refuses no zero,
and not `.inf`, which says what it is:

```ts
const finite = numberParser({ grammar: JSON_NUMBER_GRAMMAR, refuseOverflow: true });
finite.numberRefusal('1e999'); // { constraint: 'REFUSE_OVERFLOW' }
finite.parseNumber('1e-400'); // 0
finite.parseHexFloat('0x1.8p3'); // 12
```

A `max` is no substitute for it. A bound judges the text's value, and an overflow begins at the
point halfway from the greatest float to the next power of two, and for a binary32, rounded twice,
up to 2^74 below it (below). So a `max` at or past where an overflow begins still admits an
infinity: under a `max` of 1e400, `1e350` is read as `Infinity`.

A binary32 is rounded twice, to the nearest binary64 and that to the nearest binary32, which the hub
lists among its
[differences](https://github.com/ltr8-io/ltr8-number/blob/main/docs/differences.md). So a few texts
beside the point halfway between two binary32 values read as the other of the two. At the greatest
binary32 the other is an infinity: a few texts just below 2^128 - 2^103 read as `Infinity`, or are
refused for `REFUSE_OVERFLOW` under `refuseOverflow`.

The library reads to a binary64 and to a binary32, and to no other format of IEEE 754. A binary128
and a binary256, `float128` and `float256`, are not supported. That is a decision on what the
library is for. Both are rare in data interchange, and call for handling of the caller's own. None
of the languages that the library is written in has a stable built-in type for either.

In place of them, the form of a number holds its text whole, whatever its exponent. Its exact
decimal covers a binary128's range, which goes to about 1.19e4932, and not a binary256's: its
exponent is held to decimal128's (below).

## What it refuses

A read refuses with one of three kinds of error, told apart by `instanceof`, and each read has a
refusal function that answers the same as frozen data and makes no error:

| Error                                   | Refuses                                                                    | The caller                                            |
| --------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------- |
| `NumberSyntaxError`, a `SyntaxError`    | a text that is not of the form, or that the target of the read cannot take | changes the text                                      |
| `NumberConstraintError`, a `RangeError` | a text or a value that an option of the grammar or the parser refuses      | moves the option                                      |
| `NumberLimitError`, a `RangeError`      | a value past a limit of the read, which no option moves                    | stores the value another way, or reads it another way |

`NumberParserError` is the type of the three, and `isNumberParserError(error)` answers whether an
error is one of them. A `tryParse` throws nothing, whatever it is given.

A `NumberSyntaxError` has a `reason` and an `index` in UTF-16 units, as `String.prototype.at` takes
it:

| `reason`        | What is wrong                                              |
| --------------- | ---------------------------------------------------------- |
| `CHARACTER`     | a character no text of the form continues with             |
| `END`           | the text ends before its form is complete: `-`, `1.`, `0x` |
| `DECIMAL`       | a decimal read as an integer                               |
| `SPECIAL_VALUE` | `.nan` or an infinity read to a target that has none       |

A grammar refuses with the first two only. A `NumberConstraintError` has the `constraint` and no
index: `MIN_LENGTH` or `MAX_LENGTH` of a text whose length the grammar does not admit, with the
`bound` it was held to, the `minLength` or the `maxLength`; `REFUSE_OVERFLOW`; and `MIN`,
`EXCLUSIVE_MIN`, `MAX`, `EXCLUSIVE_MAX` and `MULTIPLE_OF` of a value. Only a length has a `bound`.

A `NumberLimitError` has the `limit`, its `bound`, a `bigint`, the end of the limit the value is
past, and the `index` where the limit names one:

| `limit`    | Of                                                            | `bound`                                                                                                         | `index`                |
| ---------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `RANGE`    | `parseInt64`, `parseSafeInteger`                              | by the value's sign, the least or the greatest the target holds: -2^63 or 2^63 - 1, and -(2^53 - 1) or 2^53 - 1 | 0, the first character |
| `EXPONENT` | `parseDecimal`, `numberFormToDecimal`, `complexFormToComplex` | -6,176 or 6,144, the end of decimal128's exponents that the power of ten of the leading digit is past           | none                   |

```ts
json.int64Refusal('-9223372036854775809'); // { limit: 'RANGE', bound: -9223372036854775808n, index: 0 }
json.decimalRefusal('1e6145'); // { limit: 'EXPONENT', bound: 6144n }
```

A minor version may add a reason; a caller that matches every reason keeps a default case.
A minor version may add a constraint; a caller that matches every constraint keeps a default case.
A minor version may add a limit, or a kind of refusal, too; a caller that matches every one keeps
a default case.

A refusal holds nothing of the input, and is safe to log whatever was read. Its message states the
reason and the index, the option and the bound of one on a length, or the limit and its bound, and
no character of the text
and no value it writes: `the text has a character out of place at index 2`,
`the value is less than min`. No field of an error or of a refusal returns the text, and no error
has a cause. A caller that shows the text quotes it itself, with `@ltr8/unicode-units`' `quote`:

```ts
import { quote } from '@ltr8/unicode-units';

const text = '1x';
const refusal = json.numberRefusal(text); // { reason: 'CHARACTER', index: 1 }
if (refusal !== undefined && 'reason' in refusal) {
  console.log(`${quote(text)}: ${refusal.reason} at index ${String(refusal.index)}`);
}
```

### How long a text may be

| What is read                                                                  | Default | At most | Counted in                                                                                                  |
| ----------------------------------------------------------------------------- | ------- | ------- | ----------------------------------------------------------------------------------------------------------- |
| A number, rational, complex number or hexadecimal float                       | 128     | 1,024   | Code points of the text, every sign, point, separator and letter among them                                 |
| An integer read from a decimal, by `parseBigInt` with `allowIntegralDecimals` | 128     | 1,024   | Code points of the text, and then digits of the integer, those an exponent adds among them: `1e128` has 129 |

Both bounds are this library's and no standard's. Every integer of 256 bits fits the default, in
decimal or hexadecimal, with a separator every three digits, and a grammar takes a longer one, up to
1,024:

```ts
const long = numberGrammar({ maxLength: 1000 });
const modulus = numberParser({ grammar: long }).tryParseBigInt('9'.repeat(617)); // a bigint
JSON_NUMBER_GRAMMAR.refusal('9'.repeat(617)); // { constraint: 'MAX_LENGTH', bound: 128 }
```

A longer number is for a reader of its own, and `maxLength` takes no word for no bound. The length
is the text's code points, a lone surrogate counting one, the same in every language, and for every
number that is its characters. It bounds the work a text costs and not the value, which `max` does.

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
`complexFormToComplex` hold it as `parseDecimal` does, throwing the `NumberLimitError` of
`EXPONENT` it refuses with, its bound and all; and they hold its digits to the 1,024 of the longest
text, throwing a plain `RangeError` past that, since no text has more.

A text past `maxLength` is refused before any of it is read as a number, so it may be one or not. It
is refused for the constraint `MAX_LENGTH`: a `NumberConstraintError`, whose message says `the text
is longer than maxLength, 128 code points`, and never the `NumberSyntaxError` of a malformed text. A
`tryParse` answers `undefined` for both, and a refusal tells them apart: `'constraint' in refusal`.
A caller who reads a token as text where it is no number asks a scan, which holds no length, since
it makes nothing and takes time in line with the text:

```ts
const token = '9'.repeat(617);
JSON_NUMBER_GRAMMAR.tryParse(token); // undefined
JSON_NUMBER_GRAMMAR.tryScan(token) === token.length; // true: a number, and one past maxLength
```

`minLength` is optional, and refuses a text as `MIN_LENGTH` in the same way. One above 128 needs a
`maxLength` beside it. Both are on a text that is read: `decimalText`, `rationalText` and the rest
write a value whole, and may write a text longer than a grammar reads.

A bound or a `multipleOf` of a parser has at most 1,024 digits, and an exponent of -8,192 to 8,192.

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
