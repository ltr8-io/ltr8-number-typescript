# Changelog

What each version of `@ltr8/number` changed. Its `MAJOR.MINOR` is the project's, the same in every
port; its patch is this port's own.

## Unreleased

## 1.0.0 - 2026-12-17

The first release (ltr8-io/ltr8-number#7). It reads a number's text in full, against a grammar the
caller sets, from the `number` of RFC 8259 to wider forms other standards define, and gives its
form as written and its exact value. It needs Node 24 or a current browser, is ESM and CommonJS
alike, and depends on `@ltr8/unicode-units` alone, which counts a text's code points.

- `numberGrammar(options)` makes a grammar of five switches, each off until given as `true`:
  `allowPlusSign`, `allowLeadingPoint`, `allowSeparators`, `allowRadixPrefixes` and
  `allowSpecialValues`. `JSON_NUMBER_GRAMMAR`, every switch off, reads exactly RFC 8259's
  `number`. A grammar reads a `number` to its `NumberForm` (`parse`, `tryParse`, `isValid`,
  `refusal`), a `RationalForm` and a `ComplexForm` with the same four reads, and answers whether a
  text is a hexadecimal float (`isHexFloat`) and where the number that opens a text ends (`scan`,
  `tryScan`, `scanRefusal`, from any place in it).
- A text is held to `minLength` and `maxLength`, in code points, before it is read: 128 at most
  unless the grammar sets another, and 1,024 at most whatever it sets. A scan is held to neither.
- `numberParser(options)` reads a text to a safe integer (`parseSafeInteger`), a `bigint` of 64
  bits (`parseInt64`) or of any size (`parseBigInt`), the nearest binary64 or binary32
  (`parseNumber`, `parseBinary32`), a hexadecimal float to either (`parseHexFloat`,
  `parseHexFloat32`), and an exact `Decimal` with its digits as written (`parseDecimal`). Each
  has a `tryParse...` that answers `undefined`, and a `...Refusal` that answers why and where as
  frozen data. `violation(value)` judges a value already read by the parser's bounds and step.
- The parser's options: `allowIntegralDecimals`, which reads `1.0` and `1e3` as integers;
  `refuseOverflow`, which refuses a finite text that rounds to an infinity; and `min`,
  `exclusiveMin`, `max`, `exclusiveMax` and `multipleOf`, each a `Decimal` and each judging the
  exact value the text writes. `numberOptionViolations(options)` lists why options make no parser.
- `parseBigInt` holds `maxLength` on its value's digits written out too. `parseDecimal` holds the
  power of ten of a value's leading digit to IEEE 754 decimal128's, -6,176 to 6,144, subnormals
  included, and reads a zero whatever its exponent, with an exponent of 0 to -6,176.
- A binary32 is rounded twice, to the nearest binary64 and that by `Math.fround`, the host's one
  conversion to it: the hub's `docs/differences.md` lists the texts where this differs.
- A refusal is a `NumberSyntaxError`, a `SyntaxError` with a `reason`, `'CHARACTER'`, `'END'`,
  `'DECIMAL'` or `'SPECIAL_VALUE'`, and an `index`; a `NumberConstraintError`, a `RangeError` with
  the `constraint` broken and the `bound` of a length; or a `NumberLimitError`, a `RangeError` with
  the `limit`, `'EXPONENT'` or `'RANGE'`, its `bound`, a `bigint`, and an `index` where it names
  one. `NumberParserError` is their union, and `isNumberParserError` the guard. A message holds
  nothing of the text.
- The values: `numberFormToBigInt`, `numberFormToDecimal` and `numberFormToNumber` read a form,
  and `numberFormToDecimal` and `complexFormToComplex` refuse an exponent past decimal128's as
  `parseDecimal` does. `Decimal`, `Rational` and `Complex` are exact values the host has no type
  for, with `compareDecimals`, `decimalText`, `rational`, `compareRationals`, `rationalText` and
  `rationalFormToRational`. `decimalFromBigInt`, `decimalFromNumber`, `decimalToNumber` and
  `bigintToSafeInteger` move an exact value to another of the host's numbers. `floatText` writes a
  `number` as a token the grammar reads.
