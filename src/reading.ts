import { syntaxFault, type SyntaxFault } from './format.js';
import type { NumberForm } from './forms.js';
import { brokenLength, type LengthFault } from './length.js';
import type { Settings } from './options.js';
import {
  MATCH,
  number,
  numberForm,
  refusal,
  specialScanned,
  specialWhole,
  type Switches,
} from './scanner.js';

/**
 * How a whole text is judged by a production of the grammar, before any format makes a value of
 * it: its length first, then the production, a special value whole named for what it is.
 */

/** A production of the grammar: the end of what it reads from `at`, or the complement of an index. */
export type Rule = (text: string, at: number, switches: Switches) => number;

/** The refusal of a text `rule` stops in at `index`: its end, or a character. */
function stoppedAt(text: string, index: number): SyntaxFault {
  return syntaxFault(index === text.length ? 'END' : 'CHARACTER', index);
}

/**
 * The form of a whole `number`, or why it is none: its length, a special value whole where the
 * switch is off, `NAN` or `INFINITY` at 0, or where the grammar stops.
 */
export function judgedNumber(
  text: string,
  settings: Settings,
): NumberForm | SyntaxFault | LengthFault {
  const broken = brokenLength(text, settings);
  if (broken !== undefined) {
    return broken;
  }
  const index = refusal(number(text, 0, settings), text);
  if (index === MATCH) {
    return numberForm(text, settings);
  }
  if (!settings.allowSpecialValues) {
    const special = specialWhole(text, settings);
    if (special !== undefined) {
      return syntaxFault(special, 0);
    }
  }
  return stoppedAt(text, index);
}

/**
 * Whether a whole text is of a production that holds no special value, `rational`, `complex` and
 * `hex-float`, or why it is not: its length; a special value whole that `number` would read with
 * the switch on, `SPECIAL_VALUE` at 0 where it is on and `NAN` or `INFINITY` where it is off; or
 * where the production stops.
 */
export function judgedRule(
  rule: Rule,
  text: string,
  settings: Settings,
): true | SyntaxFault | LengthFault {
  const broken = brokenLength(text, settings);
  if (broken !== undefined) {
    return broken;
  }
  const special = specialWhole(text, settings);
  if (special !== undefined) {
    return syntaxFault(settings.allowSpecialValues ? 'SPECIAL_VALUE' : special, 0);
  }
  const index = refusal(rule(text, 0, settings), text);
  return index === MATCH ? true : stoppedAt(text, index);
}

/**
 * Where the `number` opening `text` ends, or why it is refused: a special value the switch leaves
 * out, where the grammar with it on would end after one, at 0; or where the grammar stops. No
 * length holds a scan.
 */
export function scanned(text: string, settings: Settings): number | SyntaxFault {
  const end = number(text, 0, settings);
  if (end >= 0) {
    return end;
  }
  if (!settings.allowSpecialValues) {
    const special = specialScanned(text, 0, settings);
    if (special !== undefined) {
      return syntaxFault(special, 0);
    }
  }
  return stoppedAt(text, ~end);
}
