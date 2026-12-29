// Keys used for browser storage (do not write them anywhere else).
// Changing a key makes what users saved in their browser unreadable.
export const STORAGE_KEYS = {
  /** Dress-up state (localStorage) */
  state: 'gopher-generator:state',
  /** Save preferences: format and long-side px (localStorage) */
  savePrefs: 'gopher-generator:save',
  /** Contents of added images (localStorage; assets.ts) */
  assets: 'gopher-generator:assets',
  /** Display language (localStorage; i18n.ts) */
  lang: 'gopher-generator:lang',
  /** Open tab (sessionStorage; restores the same tab after a reload) */
  tab: 'gopher-generator:tab',
} as const;
