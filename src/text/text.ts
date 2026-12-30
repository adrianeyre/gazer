import { en } from './en.ts'

/** What a translation must have. Give it to the site by choosing between them here. */
export type Text = typeof en

/** Everything the site says. Nothing else may hold words that people read or hear. */
export const text: Text = en
