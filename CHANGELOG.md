# Changelog

What each version of `@ltr8/number` changed. Its `MAJOR.MINOR` is the project's, the same in every
port; its patch is this port's own.

## Unreleased

What breaks, for a caller of `main`, since nothing is released (ltr8-io/ltr8-number#45):

- A refusal holds nothing of the input. The messages of `NumberSyntaxError` and
  `NumberConstraintError` no longer quote the text: they state the reason and the index, or the
  option and the bound of one on a length, `"1ex" has a character out of place at index 2` being
  now `the text has a character out of place at index 2`, and `"-1.5" is less than min` now
  `the value is less than min`. A caller that matched on a message matches on `reason`, `index` or
  `constraint`; one that showed the text quotes it itself, with `@ltr8/unicode-units`' `quote`.
- The constructors take no text: `new NumberSyntaxError(reason, index)`, and
  `new NumberConstraintError(constraint, bound?, counted?)`, where `counted`, `'CODE_POINTS'` or
  `'DIGITS'`, says what a `MAX_LENGTH` counted. A caller that made one drops the text.
- An exact decimal is held to IEEE 754 decimal128's exponents, not to `maxLength` on its digits
  written out (ltr8-io/ltr8-number#50). `parseDecimal` reads a value whose leading digit's power of
  ten is from -6,176 to 6,144, `1e1024` and `1e-6176` among them, and refuses one past either for
  the limit `EXPONENT`, below, judged after the length and before the bounds; `1e6145` was
  `MAX_LENGTH`. A zero is always read, its exponent clamped at -6,176, so `0e-9999` is 0 and -6,176.
  `numberFormToDecimal` and `complexFormToComplex` hold a form the same way, throwing the
  `NumberLimitError` of `EXPONENT` with its bound, and its digits to 1,024, throwing a plain
  `RangeError` past them. `MAX_LENGTH` with `'DIGITS'` is an integer's alone.
- A limit is a kind of refusal of its own, beside syntax and a constraint, by the rule of
  ltr8-io-standards `docs/limits.md`: a value past a bound of the read that no option moves. It is
  thrown as the new `NumberLimitError`, a `RangeError`, with `limit`, `'EXPONENT'` or `'RANGE'`,
  `bound`, a `bigint`, and `index` where the limit names one, and answered as the new
  `NumberLimitRefusal`, `{ limit, bound, index? }`, which `NumberRefusal` now holds;
  `'limit' in refusal` tells it apart.
  - `EXPONENT` is no longer a constraint. `parseDecimal('1e6145')` throws a `NumberLimitError`
    whose `bound` is `6144n`, and `1e-6177` one whose `bound` is `-6176n`, with no index, where
    each threw a `NumberConstraintError` of `EXPONENT`.
  - `RANGE` is no longer a reason. `parseInt64` and `parseSafeInteger` of an integer past the
    target throw a `NumberLimitError` whose `bound` is the end it is past, by its sign:
    `-(2n ** 63n)` or `2n ** 63n - 1n` of an int64, and `-(2n ** 53n - 1n)` or `2n ** 53n - 1n` of
    a safe integer, and whose `index` is 0, where each threw a `NumberSyntaxError` of `RANGE` at 0.
  - With `refuseOverflow`, a finite text that a float read rounds to an infinity is refused for the
    new constraint `REFUSE_OVERFLOW`, a `NumberConstraintError`, where it was `RANGE`.
  - `NumberParserError` is the type of the three errors, and `isNumberParserError(error)` answers
    whether an error is one of them.
  - A `NumberConstraintError` and a `NumberConstraintRefusal` of `MIN_LENGTH` or `MAX_LENGTH` carry
    `bound`, the `minLength` or `maxLength` the text, or an integer's digits, was held to; every
    other constraint has none. `new NumberConstraintError(constraint, bound?, counted?)` keeps
    `bound` of a length alone.

  A caller that matched every reason drops `RANGE`, one that matched every constraint drops
  `EXPONENT` and adds `REFUSE_OVERFLOW`, and one that caught the two errors catches the third, or
  asks `isNumberParserError`. A minor version may add a kind of refusal, as it may a reason, so a
  caller that matches every kind keeps a default case.

The first release. It reads a number's text in full, against a grammar the caller sets, from the
`number` of RFC 8259 to wider forms other standards define, and gives its form as written and its
exact value. It reads a number, and a hexadecimal float, to the nearest binary64 or binary32, which
past the greatest is an infinity, or with `refuseOverflow` a refusal. It depends on
`@ltr8/unicode-units`, which counts a text, and a refusal holds nothing of the text. A grammar's
`minLength` and `maxLength` count the text's code points, a lone surrogate counting one.
