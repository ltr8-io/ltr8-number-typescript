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

Nothing is released yet.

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
json.parseBigInt('123456789012345678901234567890'); // 123456789012345678901234567890n
json.parseDecimal('0.10'); // { unscaled: 10n, exponent: -2 }
json.tryParseSafeInteger('9007199254740993'); // undefined: no number holds it exactly
json.numberRefusal('01'); // { reason: 'CHARACTER', index: 1 }
decimalText(json.parseDecimal('0.10')); // '0.10'
compareDecimals(json.parseDecimal('1.0'), json.parseDecimal('1')); // 0
```

A parser's five reads are `parseSafeInteger`, `parseInt64`, `parseNumber`, `parseBigInt` and
`parseDecimal`. Nothing is lost silently: a read refuses what its target does not hold, and only
`parseNumber` rounds. Bounds and a step judge the exact value the text writes, never the binary64
it rounds to:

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
reads three forms no `number` is, whatever its switches: `parseHexFloat`, `parseRational` and
`parseComplex`. `parseBinary32` answers the binary32 nearest the binary64 nearest the value,
which the hub lists among its
[differences](https://github.com/ltr8-io/ltr8-number/blob/main/docs/differences.md).

## What it refuses

A text refused is a `NumberSyntaxError`, a `SyntaxError`, with a `reason` and an `index` in UTF-16
units, as `String.prototype.at` takes it:

| `reason`        | What is wrong                                              |
| --------------- | ---------------------------------------------------------- |
| `CHARACTER`     | a character no text of the form continues with             |
| `END`           | the text ends before its form is complete: `-`, `1.`, `0x` |
| `DECIMAL`       | a decimal read as an integer                               |
| `SPECIAL_VALUE` | `.nan` or an infinity read to a target that has none       |
| `RANGE`         | a value the target does not hold                           |

A grammar refuses with the first two only. A text of a length the grammar does not admit, or a value
that a parser's options refuse, is a `NumberConstraintError`, a `RangeError`, with the `constraint`
and no index. Each read has its refusal, which answers the same as frozen data and makes no error,
and a `tryParse` throws nothing, whatever it is given.

### How long a text may be

| What is read                                                                  | Default | At most | Counted in                                                                                                              |
| ----------------------------------------------------------------------------- | ------- | ------- | ----------------------------------------------------------------------------------------------------------------------- |
| A number, rational, complex number or hex float                               | 128     | 1,024   | UTF-8 bytes of the text, every sign, point, separator and letter among them                                             |
| An integer read from a decimal, by `parseBigInt` with `allowIntegralDecimals` | 128     | 1,024   | UTF-8 bytes of the text, and then digits of the integer, those an exponent adds among them: `1e128` has 129             |
| A decimal, by `parseDecimal`                                                  | 128     | 1,024   | UTF-8 bytes of the text, and then digits of the decimal written out with no exponent: `1e128` has 129, and `1e-128` too |

Both limits are this library's and no standard's. Every integer of 256 bits fits the default, in
decimal or hexadecimal, with a separator every three digits, and a grammar takes a longer one, up to
1,024:

```ts
const long = numberGrammar({ maxLength: 1000 });
const modulus = numberParser({ grammar: long }).tryParseBigInt('9'.repeat(617)); // a bigint
JSON_NUMBER_GRAMMAR.refusal('9'.repeat(617)); // { constraint: 'MAX_LENGTH' }
```

A longer number is for a reader of its own, and `maxLength` takes no word for no limit. The length
is the text's UTF-8 bytes, the same in every language, and for every number that is its characters.
It bounds the work a text costs and not the value, which `max` does.

An exponent makes a long number of a short text, which is why an exact integer and an exact decimal
are held to the limit on their digits too. The message then says `is a number of more digits than
maxLength, 128`. So `decimalText` writes a decimal read from `1e127` in 128 digits, and none read
from an exponent in more. `parseNumber` rounds, and reads `1e200` and `1e-200`. A form keeps its
exponent as it is written, and `numberFormToDecimal` and `complexFormToComplex` throw a `RangeError`
for a decimal of more than 1,024 digits.

A text past the limit is refused before any of it is read as a number, so it may be one or not. It
is refused for the constraint `MAX_LENGTH`: a `NumberConstraintError`, whose message says `is longer
than maxLength, 128 UTF-8 bytes`, and never the `NumberSyntaxError` of a malformed text. A
`tryParse` answers `undefined` for both, and a refusal tells them apart: `'constraint' in refusal`.
A caller who reads a token as text where it is no number asks a scan, which holds no length, since
it makes nothing and takes time in line with the text:

```ts
const token = '9'.repeat(617);
JSON_NUMBER_GRAMMAR.tryParse(token); // undefined
JSON_NUMBER_GRAMMAR.tryScan(token) === token.length; // true: a number, and one past the limit
```

`minLength` is optional, and refuses a text as `MIN_LENGTH` in the same way. One above 128 needs a
`maxLength` beside it. Both are on a text that is read: `decimalText`, `rationalText` and the rest
write a value whole, and may write a text longer than a grammar reads.

A bound or a `multipleOf` of a parser has at most 1,024 digits, and an exponent of -8,192 to 8,192.

## Requirements

- Node 24 or later, or a current browser. The library uses no Node built-in and no DOM API.
- No dependencies.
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

Every port of the project answers the same questions, and the same version number means the same
answers in each, but for the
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
