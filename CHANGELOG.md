# Changelog

What each version of `@ltr8/number` changed. Its `MAJOR.MINOR` is the project's, the same in every
port; its patch is this port's own.

## 1.1.0 - YYYY-MM-DD

Formats in place of the parser, for ltr8-io/ltr8-io-standards#99. Against 1.0.0 it removes
released names and changes released answers.

What a caller of 1.0.0 loses:

- `numberParser` and the types `NumberParser` and `NumberParserOptions`, with a parser's
  `parseSafeInteger`, `parseInt64`, `parseBigInt`, `parseDecimal`, `parseNumber`,
  `parseBinary32`, `parseHexFloat` and `parseHexFloat32`, the `tryParse...` of each, each
  `...Refusal`, `violation` and `options`. The README's table, From 1.0, names the call that
  replaces each.
- A grammar's `refusal`, `scanRefusal`, `rationalRefusal` and `complexRefusal`, and the types of
  the refusal as data: `NumberRefusal`, `NumberSyntaxRefusal`, `NumberConstraintRefusal` and
  `NumberLimitRefusal`. The errors carry the same.
- `ComplexForm`'s `imaginaryMagnitude` is declared optional, `imaginaryMagnitude?: string`, where
  it was a `string`: of a real alone, `42` or `-3.14`, it is absent, as `imaginarySign` is. A
  caller that types it as a `string`, as `const digits: string = form.imaginaryMagnitude`, checks
  that it is present first, or writes `form.imaginaryMagnitude ?? '0'`.

What it gains:

- A format a type, each a frozen object of functions made from its own options:
  `integerFormat`, `decimalFormat`, `floatFormat`, `rationalFormat` and `complexFormat`, with
  `STANDARD_INTEGER_FORMAT`, `STANDARD_DECIMAL_FORMAT`, `STANDARD_FLOAT_FORMAT`,
  `STANDARD_RATIONAL_FORMAT` and `STANDARD_COMPLEX_FORMAT` of no option. `format.options` answers
  what holds, the defaults included. A format's options are the grammar's and its own, read once
  where it is made; options that cannot hold together make no format, a `RangeError`. An own
  enumerable property the format does not take makes none either, a `TypeError`, at its default
  value too: a size or a bound given to `rationalFormat`, `complexFormat` or `numberGrammar`,
  `width` to any but `floatFormat`, `allowIntegralDecimals` to any but `integerFormat`, any but
  its own four to `decimalWriter`, and a name no format has. One given as `undefined` is not
  given, and a property that is inherited, not enumerable or keyed by a symbol is not looked for.
  A size given to `floatFormat` or `decimalFormat` is theirs, as the hub says, and they read as
  with none.
- Each format's reads, `read`, `readString` and the reads of its other types, with a `tryRead...`
  beside each and `isValid`, of a string whole or a range `from` to `to`, an index into the whole
  text. A range that is no range of the text, `null` among its bounds, is a `RangeError` from every
  read, quiet ones included. The integer format reads a `bigint`, one of 64 bits signed
  (`readInt64`) or unsigned (`readUint64`, new), and a safe integer; the float format a hexadecimal
  float too (`readHexFloat`). The rational and the complex formats read to a caller's own value,
  `readValue`.
- Each format's writes, `write`, `writeString` and of the rational and the complex `writeParts`,
  with `isWritable` and the rest, which answer `false` for what is no value of their type. A write
  of such a value throws a `TypeError`, a rational's of a denominator of 0 or below among them,
  where `rational()` throws a `RangeError`. A write judges the text it spells by the format's own
  read, so it is held to the length, the size, the bounds and the step, and a refusal of a length
  carries the count of the text it would have written. A check and a write read the value once, by
  its fields.
- How each type is written. A float in its shortest digits, in ECMAScript's layout, `-0` kept; a
  binary32 in its own shortest digits, and a `number` no binary32 holds refused as
  `NumberTextError` of `WIDTH`. A decimal with its scale kept, a lowercase `e` and a sign on its
  exponent, `1e+3`, and plain under `refuseExponent`, `1000`. The owner: "if the source is a
  BigDecimal and is stored as 1x10^3 and it is being written to a decimal format with
  refuse_exponent true, why refuse it? 1000 is a valid number that another program reading with the
  same schema could read. So why reject it?" A complex with both parts, `42+0i`. The owner: "yes..
  I think 42+0i makes sense." A rational as given, not reduced, `2/4`. The owner: "For languages
  without Rational I don't think we should be requiring calculation."
- `IntegerReadRefusal`, `IntegerWriteRefusal` and the read and write refusal of each other type,
  whose methods answer the error a refused read or write throws; `INTEGER_READ_REFUSAL` and the
  rest are the library's. A read's are handed the very text, its range, the format and why. A
  write's are handed the text it spelt, never the value, and of a length the count alone. Each
  method is read once where the format is made, and called with the caller's object as `this`.
- An integer's `size`, `{ bits, signed }`, of ltr8-io/ltr8-number#84, refused as the constraint
  `SIZE`, with its bits as the `bound` and `signed`. A bound outside the size makes no format.
- `allowLeadingZeros`, `refuseExponent`, `maxIntegerDigits`, `maxDecimalIntegerDigits` and
  `maxFractionDigits`, of ltr8-io/ltr8-number#72. A digit bound refuses as `CHARACTER` at the first
  digit past it.
- The float format's `width`, `'BINARY64'` or `'BINARY32'`, in place of the reads of each.
- `decimalWriter(options)`, of ltr8-io/ltr8-number#72, which writes an exact decimal plain to
  places: `maxFractionDigits`, `minFractionDigits`, `rounding` and `maxIntegerDigits`, which it
  refuses past as the constraint `MAX_INTEGER_DIGITS`. A text longer than a string holds, 2^29 - 24
  characters as in V8, is refused with a `RangeError` before any of it is built, of a vast exponent
  of either sign, on every host alike.
- `NumberConstraintError` carries `count`, the code points of the text refused, beside the `bound`
  of a length, and `signed` of a size. An integer whose digits written out broke `maxLength`, where
  its text did not, has no count. The owner: "agree with no count when the value written out broke
  it".
- `NumberTextError`, a `RangeError` with a `reason` of `NumberTextReason`, whose one member is
  `WIDTH`: what a write of a float throws where no text of its width spells the value.
- The reasons `NAN` and `INFINITY`, and the limit `RANGE` of `readUint64`, with a bound of 0 or
  2^64 - 1.
- The `limit` method of `DecimalReadRefusal`, `DecimalWriteRefusal`, `ComplexReadRefusal` and
  `ComplexWriteRefusal` takes a last parameter, `index: number | undefined`, as the integer's read
  does: the index the `NumberLimitError` holds, which `EXPONENT` names none of, so `undefined`. A
  caller's refusal takes the parameter (ltr8-io/ltr8-io-standards#118). A caller's own `limit`
  function of the old parameter list still compiles, since TypeScript takes a function of fewer
  parameters; a caller that calls the library's refusal's `limit` itself passes the index.

What changed:

- A special value whole, where the format reads no special value, is refused as `NAN` or
  `INFINITY` at 0, and no longer as `CHARACTER` at its point. So is a scan of a text that opens
  with one, `.nan+1` or `.inf5`, which 1.0.0 refused as `CHARACTER` at 0. One the format reads, read
  to a type that holds none, is still `SPECIAL_VALUE`. A NaN under any bound or step of a float is
  refused as `NAN` at 0.
- A float format that reads no infinity, which is every one without `allowSpecialValues`, refuses
  a finite text that rounds to an infinity as `REFUSE_OVERFLOW`, as `refuseOverflow` does. 1.0.0
  read `1e999` as `Infinity` unless `refuseOverflow` was given. A hexadecimal float that rounds to
  an infinity is refused always.
- A float's bounds are rounded once to its width where the format is made, and judge the float a
  text rounds to; 1.0.0 judged the exact value. The step judges the exact value still. A bound that
  rounds to an infinity makes no format. The owner, on ltr8-io/ltr8-number#93: "yes.. the Java
  reading is the right approach for every language."
- A float's step with two bounds makes no format where no multiple of it rounds to a float within
  the bounds as rounded, beside the greatest float of either sign too.
- A real alone, `42`, reads as a complex of no imaginary part.
- `floatText(Infinity)` is `.inf`, and was `+.inf`; `.inf` and `+.inf` are both read
  (ltr8-io/ltr8-number#95). Every other answer of the functions of a form and of a value is
  1.0.0's.
- A refusal of a length carries its count, of a read and of a write.
- The limit `RANGE` of a value below 0 under an unsigned read says
  `less than 0, the least the read holds`.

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
