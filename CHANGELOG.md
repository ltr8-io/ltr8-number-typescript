# Changelog

What each version of `@ltr8/number` changed. The versions are the project's, the same in every port.

## Unreleased

The first release. It reads a number's text in full, against a grammar the caller sets, from the
`number` of RFC 8259 to wider forms other standards define, and gives its form as written and its
exact value. It reads a number, and a hexadecimal float, to the nearest binary64 or binary32, which
past the greatest is an infinity, or with `refuseOverflow` a refusal. It depends on
`@ltr8/unicode-units`, and a refusal quotes the text by that library's quotation. A grammar's
`minLength` and `maxLength` count the text's code points, a lone surrogate counting one.
