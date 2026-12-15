# Changelog

What each version of `@ltr8/number` changed. The versions are the project's, the same in every port.

## Unreleased

What breaks, for a caller of `main`, since nothing is released (ltr8-io/ltr8-number#45):

- A refusal holds nothing of the input. The messages of `NumberSyntaxError` and
  `NumberConstraintError` no longer quote the text: they state the reason and the index, or the
  option and the limit of one on a length, `"1ex" has a character out of place at index 2` being
  now `the text has a character out of place at index 2`, and `"-1.5" is less than min` now
  `the value is less than min`. A caller that matched on a message matches on `reason`, `index` or
  `constraint`; one that showed the text quotes it itself, with `@ltr8/unicode-units`' `quote`.
- The constructors take no text: `new NumberSyntaxError(reason, index)`, and
  `new NumberConstraintError(constraint, limit?, counted?)`, where `counted`, `'CODE_POINTS'` or
  `'DIGITS'`, says what a `MAX_LENGTH` counted. A caller that made one drops the text.

The first release. It reads a number's text in full, against a grammar the caller sets, from the
`number` of RFC 8259 to wider forms other standards define, and gives its form as written and its
exact value. It reads a number, and a hexadecimal float, to the nearest binary64 or binary32, which
past the greatest is an infinity, or with `refuseOverflow` a refusal. It depends on
`@ltr8/unicode-units`, which counts a text, and a refusal holds nothing of the text. A grammar's
`minLength` and `maxLength` count the text's code points, a lone surrogate counting one.
