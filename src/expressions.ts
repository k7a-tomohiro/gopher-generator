// List of expressions (order and grouping in the UI). The expression shapes themselves are in eye() / farEye() in gopher.ts.
// To add an expression, add its shape to gopher.ts first, then add it here too (otherwise it won't appear in the UI).
//
// Names are translated with t() when this file is loaded, so this file must be loaded
// after the language setup (initI18n in boot.ts) has finished (only use it from app/).
import { t } from './i18n';

export interface ExprGroup {
  label: string;
  /** [expression ID, display name] */
  items: [string, string][];
}

export const EXPR_GROUPS: ExprGroup[] = [
  { label: t('Basic'), items: [['normal', t('Normal')], ['happy', t('Happy')], ['surprised', t('Surprised')], ['sleepy', t('Sleepy')], ['sad', t('Sad')], ['angry', t('Angry')], ['wink', t('Wink')], ['sparkle', t('Sparkles')], ['dizzy', t('Dizzy')]] },
  { label: t('Feelings'), items: [['love', t('Heart eyes')], ['star', t('Star eyes')], ['excited', t('Excited')], ['teary', t('Teary')], ['cry', t('Sobbing')], ['shy', t('Shy')], ['smug', t('Smug')], ['jito', t('Side-eye')], ['rage', t('Furious')], ['tired', t('Worn out')], ['determined', t('Determined')]] },
  { label: t('Reactions'), items: [['shock', t('Shocked')], ['scared', t('Scared')], ['panic', t('Flustered')], ['squeeze', '> <'], ['xx', t('Knocked out')], ['asleep', t('Fast asleep')], ['blank', t('Dumbfounded')]] },
  { label: t('Gaze & thinking'), items: [['think', t('Thinking')], ['puzzled', t('Puzzled')], ['lookup', t('Looking up')], ['gazeup', t('Glancing up')], ['lookaway', t('Looking away')]] },
];

/** IDs of all expressions (in UI order) */
export const ALL_EXPRS = EXPR_GROUPS.flatMap(g => g.items.map(([v]) => v));
