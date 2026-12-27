// Champion's floor stand for a television, on wooden legs: which screen hangs on it. The model is in furn/tv-stand.ts.
// Imports nothing that needs shops.ts, which has the product itself.

import type { Furniture } from './model';

export const TV_STAND = 's-champion-tv-stand-wooden-legs';
export const isTvStand = (kind: string) => kind === TV_STAND;
/** Screens it is shown with, by their diagonal in inches; 0 is the stand on its own. The shop says up to 65. */
export const STAND_SCREENS = [0, 43, 50, 55, 65];
/** The screen on it: 55 inches unless another one was picked. */
export const screenOn = (f: Pick<Furniture, 'screen'>): number => f.screen ?? 55;
export const setScreen = (f: Furniture, inches: number) => { if (inches === 55) delete f.screen; else f.screen = inches; };
export const screenName = (inches: number) => (inches ? `${inches}″` : 'None');
