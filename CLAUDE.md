# @ltr8/number — a number's text and its value

A TypeScript library that reads a number's text in full and gives its exact value, and writes a
value back as text, by a format a type: RFC 8259's `number`, and the forms other standards define.
Its runtime dependencies are of the ltr8 family alone. It has one, `@ltr8/unicode-units`, which
counts a text in code points, and `scripts/smoke.sh` checks that the archive installs nothing but
itself and that.

`README.md` is the account a consumer reads.

This repository is the TypeScript port of the ltr8-number project, one library in several
languages, managed from its hub, `../ltr8-number`
([ltr8-io/ltr8-number](https://github.com/ltr8-io/ltr8-number)). The hub holds what every port
shares:

- the issues, for every port: this repository takes none and keeps no list of outstanding work;
- `conformance/` — the suite that says the ports agree;
- `docs/surface.md` — each question's name in each language;
- `docs/differences.md` — the differences that are deliberate;
- `docs/releasing.md` — the rules every release keeps.

Five rules are the project's:

- **No port is the reference.** Where two ports differ is settled by the standard that defines
  the form, and never by what another port answers.
- **The value's type is the host's, where it has one.** A number's value is answered with the
  platform's own type for it, preferably an immutable one, and no new type is defined beside it:
  the library parses strictly itself, answers with the platform's type, and adds what the type
  lacks as functions over it. Where the platform has no such type, or its type cannot hold the
  standard's value exactly, the library defines its own. The ports agree in their answers, not in
  their types.
- **A parser refuses with a typed syntax exception** that carries a stable reason code and an
  index, and nothing returns null. The reason and the index are the contract between ports; the
  message is this port's own. A check that answers a boolean, with no exception, may stand beside a
  parser.
- **A change starts from an issue at the hub**, which a commit and a pull request name as
  `Refs ltr8-io/ltr8-number#N` and never close: an issue that names ports is closed at the hub, when
  its fix is released in every port it names. No issue is opened here, and no pull request is
  taken from outside the project (`CONTRIBUTING.md`): a change is made in every port at once.
- **The ports agree on `MAJOR.MINOR`, and the patch is this port's own.** Every port at one
  `MAJOR.MINOR` has the same surface and gives the same answers, but for the differences
  `docs/differences.md` lists. A minor or major version changes what a caller sees, and is released
  in every port together, on the owner's word; a port with nothing to change still releases the
  number. A patch is this port's alone: a fix to a defect against the suite, to the cost or to the
  build, or what npm alone needs for the packaging, that breaks no dependent. It changes no surface
  and no answer the suite asks for, and moves no other port's number. A prerelease is this port's
  own, `1.0.1-rc.0`, and claims no alignment.

The library was written in the TSON implementation for TypeScript,
`litterat/ltr8-io-tson-typescript`, and imported here with its tests; the commit that brought it
names its source in an `Imported-from:` trailer.

## Build

**This list is the CI job, in order** (`.github/workflows/ci.yml`).

```bash
./scripts/fetch-references.sh    # the hub's suite, at its pinned commit
npm ci
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build            # tsup, ESM + CJS + dts
npm run check:package    # publint + are-the-types-wrong
npm run smoke            # packs, installs into a throwaway project, imports it both ways
```

CI runs the job on Node 24, the oldest `package.json` admits, and on the newest released line.

`test/hub/` asks the library every case of the hub's conformance suite, through every entry point it
gives the case's format. `test/hub/suite.ts` is the reader: it reads a suite to the contract in its
`README.md`, at version 3 of the case format, and judges each case. It holds nothing of this
library, so that another TypeScript port whose hub is at version 3 copies it unchanged, with its own
tests `test/hub/suite.test.ts` and `test/hub/engine.test.ts`; its header says what a library's
adapter gives. `test/hub/engine.test.ts` proves, by a small made-up library, each part of the
contract this library's suite does not reach, each by a wrong answer it fails.
`test/hub/number.ts` is this library's adapter: its formats, their entry points, its refusals, the
caller's refusals each read and write is asked through as well, the helpers it asks beside the
formats, each through the reader's recorder, the package's exports it sets aside, each with why,
the names the README states in prose alone, the fields a refusal holds, and the figures a run comes
to (`COUNTS`). Each case this port rounds twice is a difference that states the port's answer in
the case's terms, which the reader judges in place of the case's own. `test/hub/number.test.ts`
runs the suite through the adapter, and proves by planted wrong answers each comparison over this
library's cases.
`test/hub/twice.test.ts` works out from each case of `binary32` and `hex-float32` what the README
holds a port that rounds a binary32 twice to, and holds the list of differences and the port's
reads to it. Each case's judge tells a tally every entry point it asks, and is faulted for one the
case's shape requires and it did not ask, and for one it asked that the shape does not require; the
totals over the suite are held to exact figures, which change with the pin. It finds the hub where
`LTR8_HUB_NUMBER` names a checkout, or in the directory `LTR8_HUBS` names, or in
`.references/hubs/`, or beside this repository. **A hub that is not found reads green**: its cases
skip unless `LTR8_REQUIRE_HUB_VECTORS` is set, as CI and the release set it. The commit is pinned in
`scripts/fetch-references.sh`, and moving it is a change like any other. The script writes the
commit it checked out to `PIN` at the checkout's root, beside `conformance/`; the adapter states
the same commit as `pin`, and the reader faults a checkout at another, and one with no `PIN` where
the hub is required. It fetches the hub's `docs/differences.md` too, which holds this port's
entry.

Packing builds first (`prepack`), so an archive made by `npm pack` or any publish holds the source
at hand, never a `dist/` left from an earlier build.

## A change

All work goes through a pull request: a branch off `main`, a pull request against `main`, and
nothing committed to `main` directly. A commit to a branch waits for nothing.

A pull request of code is assessed by an agent that did not write it, one given this repository
and the pull request and nothing else, and its assessment is a comment on the pull request. Code
is everything but prose: sources, tests, the build, the workflows and the scripts. A pull request
of documentation alone, the Markdown files, needs no assessment. The hub's manager merges, as a
merge commit, when the assessment is clean and CI is green for the head commit. A finding goes
back to the writer, and the pull request is assessed again.

Whoever writes a change does not assess it and does not merge it.

### Before a pull request

Run these and report the results; fix what fails.

1. **The CI job, every step and in its order** (Build): `npm ci` and never a fresh resolve,
   typecheck, lint, format, the tests, the build, `check:package`, the smoke test. Count the tests
   that ran from the test run's summary, and say which Node ran them: CI runs the Nodes this
   machine lacks.
2. **A fix's test fails without the fix.** Undo the source change in the working tree, rerun the
   new test, watch it fail, restore. Say in the report that you did. A test that passes either
   way guards nothing.
3. **Comments in every edited file say why, never what**: the ones the edit made untrue or
   unnecessary are deleted, and none was added to describe the change (Conventions).
4. **`README.md` says what the library now does.** A change a caller can see changes the README
   in the same pull request.
5. **This file's invariants are updated only if an invariant changed**, and each still names the
   test that holds it.
6. **A change to the surface is a change for its consumers.** `test/surface.test.ts` and
   `scripts/smoke.sh` list the exports exactly, and the hub's `docs/surface.md` names each. Until
   a version is published the names are free to change.
7. **Check the hub's open issues**, which are the outstanding work
   (`gh issue list -R ltr8-io/ltr8-number`). Ask of each "does this branch settle it, or make it
   false?", not only the issue the work started from, and name each one that it does in the
   report, for the manager. Closing an issue is the hub's.

### The pull request

1. The issue at the hub that the work starts from (`gh issue view <n> -R ltr8-io/ltr8-number`): the
   defect or the goal, with the reproduction, and the durable record of _why_. It exists before
   the work does. No issue is opened in this repository; where the work has none at the hub, say
   so and wait for it.
2. One commit, or the cadence the manager set; the message ends `Refs ltr8-io/ltr8-number#N`, then
   the co-author line. Never a closing keyword (`Closes`, `Fixes`, `Resolves`) against a hub
   issue, in the commit or in the pull request: it would close the issue at the merge, and an
   issue that names ports is closed when its fix is released in every port it names.
3. `git push -u origin <branch>`, then `gh pr create --base main`.
4. CI, matched to the head commit: `gh pr checks --watch` can return at once with the _previous_
   commit's finished run.

   ```
   SHA=$(git rev-parse HEAD)
   gh run list --commit "$SHA" --json databaseId,status,conclusion
   gh run watch <id> --exit-status        # never piped: a pipe reports the last command's status
   ```

   Report the pull request's link and the conclusion for that SHA, with each Node of the matrix.
   Then stop: the assessment and the merge are not the writer's.

A tag is no part of a change: pushing `v<version>` starts a release.

## Releasing

A release waits for the owner's word for that version, and it is the one thing here that does. It
goes to npm, and once published a version is permanent. No npm token is stored anywhere.
`.github/workflows/release.yml` stages a version and nothing more, and staging publishes nothing.

A minor or major version is the project's: every port releases it together, each by its own steps,
under the rules of the hub's `docs/releasing.md`. A patch is this port's own, and is released here
alone.

1. A pull request sets the version to the release, in `package.json` and `package-lock.json`
   alike (`npm version <version> --no-git-tag-version`), and its merge commit on `main` is tagged
   `v<version>`.
2. Pushing the tag runs the release workflow. It refuses a tag that is not `v` and the version
   `package.json` states, or whose commit is not on `main`, and an npm that cannot stage, runs the
   steps of the CI job, and ends with `npm stage publish --provenance`, under the tag `latest`, or
   `next` for a prerelease. npm holds the version and shows it to nobody.
3. The owner looks at what is held (`npm stage list @ltr8/number`,
   `npm stage download <stage-id>`) and publishes it with `npm stage approve <stage-id>`, or on
   npmjs.com; either asks for the owner's second factor. Nothing else publishes it.

The `npm stage` commands need npm 11.15.0 or later, the version they are new in. The workflow
stages with the npm its Node brings and installs none, so it states the same number (`needed`, in
the step that refuses) and stops before it builds anything where that npm is older.

The workflow is the package's trusted publisher only once the owner makes it so, and a package
that does not exist yet has none: the first version is staged by the owner, signed in. After it,
`npm trust github @ltr8/number --file release.yml --repo ltr8-io/ltr8-number-typescript
--allow-stage-publish` makes the workflow the trusted publisher. A workflow with no trusted
publisher fails its last step with E401.

## Conventions

- A runtime dependency is another ltr8 library and nothing outside the family. There is one,
  `@ltr8/unicode-units`, and `scripts/smoke.sh` checks that the archive installs nothing but itself
  and that.
- Node 24 or later and current browsers: no Node built-in and no DOM API in `src/`, which
  `tsconfig.json`'s empty `types` enforces.
- Functions over plain data.
- **A comment says why, never what.** Present tense, current contract: no dates, no "used to", no
  "no longer". An edit deletes the comments it makes untrue.
- `src/index.ts` is the whole surface, an explicit list. Its comment, and that of each exported
  declaration, says what: what a caller may pass and what comes back.
- A behaviour is pinned by a test that asserts results exactly, and a fix's test is shown to fail
  without the fix.
- No literal control, BOM, NEL, LS or PS character and no lone surrogate in source or tests:
  `\uXXXX` escapes.
- `noUncheckedIndexedAccess` is on and non-null assertions are not used: an indexed read is
  written `?? 0` where the index is in bounds by construction.
- Dev dependencies are pinned exactly, so that a tool's release breaks no build. A change moves a
  pin.

## Invariants

Each is easy to break silently; the test that holds it is named.

- The runtime exports are exactly those `surface.test.ts` lists, in the ES module and in the
  CommonJS build alike (`surface.test.ts`, `scripts/smoke.sh`).
- **The grammar is one function for each ABNF rule, and no regular expression**: a grammar written as
  one is written in a dialect no other language shares. The tests hold the two to agree
  (`scanner-equivalence.test.ts`, `json-grammar.test.ts`).
- **With every switch off the grammar is exactly RFC 8259's `number`**, of a text whose length the
  grammar admits (`json-grammar.test.ts`).
- **A switch only adds texts, and never changes a form** (`switches.test.ts`).
- **A text of a length the grammar does not admit is refused before any of it is read as a number**,
  by every read but a scan, as a constraint and never as a syntax error. `minLength` and `maxLength`
  count the text's code points, a lone surrogate counting one, so that every port refuses the same
  texts, and `maxLength` is 1 to 1,024, 128 by default. A text is counted by ltr8-unicode-units'
  bounds, no further than the answer needs, so a quiet read or a check costs what the bound does;
  a refusal counts the text once. A refusal for a length carries the `bound` it was held to and
  the `count`, but an integer whose digits written out broke `maxLength`, which has no count.
  `README.md` states the figures (`length.test.ts`).
- **A short text makes no long number**: the integer format with `allowIntegralDecimals` holds
  `maxLength` on the digits of the integer written out too, before it is made. The decimal format
  holds the power of ten of the
  value's leading digit to decimal128's, -6,176 to 6,144, judged from the digits and the exponent
  before the value is made, and refuses past it for the limit `EXPONENT`; a zero is always read,
  its exponent clamped at -6,176 (ltr8-io/ltr8-number#50). A form, which does not say what grammar
  read it, is held to the same exponents and to 1,024 digits (`length.test.ts`,
  `values.test.ts`).
- **Equal values read equal, and a form keeps what was written** (`grammar.test.ts`,
  `values.test.ts`).
- **A bound and a step of an integer and a decimal judge the exact value of the text.** A float's
  bounds are rounded once to its width where the format is made, and judge the float; its step
  judges the exact value; and a NaN under either is refused `NAN` (ltr8-io/ltr8-number#93;
  `constraints.test.ts`, `float.test.ts`).
- **A hostile exponent builds no large integer**: `1e999999999` is judged by its digits and its
  exponent, and `0x1p999999999` by its size (`constraints.test.ts`, `float.test.ts`).
- **A read answers its value or its refusal, and never the host's error**, whatever the text's
  length (`length.test.ts`).
- **Every figure an option is held to is one that every host holds with no code of its own.** A
  bound or a step has at most 1,024 digits and an exponent of -8,192 to 8,192, and one past either
  makes no format (`constraints.test.ts`). A higher figure is not one to change alone: where it
  needs a chunked read, or a rule for one host, it is too high.
- **A refusal is one of three kinds**, by what its receiver must do: a `NumberSyntaxError` changes
  the text, a `NumberConstraintError` moves an option, and a `NumberLimitError` stores the value
  another way. A limit is one the hub's README lists under `## The limits`, `RANGE` of an integer
  and `EXPONENT` of a decimal, and carries its `bound` as a `bigint` and the case's index, which
  every `limit` method of a read and of a write is handed too, `undefined` where the limit names
  no place (`format.test.ts`); a
  constraint carries the `bound` and the `count` of a length, and the `bound` and `signed` of a
  size. `NumberParserError` is the union and
  `isNumberParserError` its guard (ltr8-io-standards `docs/limits.md`). `test/hub/number.test.ts`
  holds the README's list to the port's limits, and the reader holds every case refused for one to
  the limit kind (`kinds.test.ts`, `test/hub/number.test.ts`).
- **Only the reads of the float format round**, `read` and `readHexFloat`, each to the nearest of
  its width, which past the greatest is an infinity. A format that reads no infinity, or one given
  `refuseOverflow`, refuses a finite text that rounds to one for the constraint `REFUSE_OVERFLOW`,
  and an integer past its target is always the limit `RANGE` (`parser.test.ts`, `float.test.ts`).
- **A write is judged by the format's own read**: the text it spells is held to the length, the
  size, the bounds and the step, so a format writes nothing it would not read, and what it writes
  reads back to the value (`format.test.ts`, `length.test.ts`).
- **A format reads each option once, and a value once**: the options into a copy where the format
  is made, each method of a refusal into a frozen record called by `Reflect.apply`, and a value
  field by field into a snapshot that the write judges and spells. A refusal is handed the text,
  never the value (`format.test.ts`, `decimal-writer.test.ts`).
- **A check catches nothing**: no source file has a `try`, which ESLint refuses, so a check judges
  a value into a fault and answers from it (`eslint.config.js`).
- **A scan gives back nothing it took**: `1.` refuses, and does not end at the `1`
  (`scan.test.ts`).
- **A binary32 is rounded twice**, to the binary64 and then by `Math.fround`, which the hub's
  `docs/differences.md` lists. The README holds such a port to the binary32 nearest the binary64
  nearest the text, and its bounds rounded so; the 58 cases where that is not the answer stated are
  the adapter's differences, and `test/hub/twice.test.ts` works the list out from the cases and
  holds the port's read of each to it. `test/hub/number.test.ts` holds the sentence the
  differences quote to the README's Allowed differences, and the port's entry to the hub's
  `docs/differences.md`.
- **A refusal holds nothing of the input**, safe to log: a message states the reason and the
  index, the option and the bound of one on a length, or the limit and its bound, and no character
  of the text and no value it writes; no field of an error returns the text, and no error has a
  cause. A caller that shows the text quotes it with ltr8-unicode-units' `quote`
  (`no-input.test.ts`, `syntax-error.test.ts`).
- **Every case of the hub's suite runs and passes**, but the 779 of `octets`, which the hub's
  `docs/differences.md` says the port lacks, since every read takes a string, and the 58 the
  adapter lists as differences, which `test/hub/twice.test.ts` holds to the README's answer
  (`test/hub/number.test.ts`). A failing case is a defect of the library or of the
  case, and either is an issue at the hub: neither the reader nor the case is bent to pass.
