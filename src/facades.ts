// What the outside walls can be made of. Each has a picture in public/facades, taken in the app itself.

import type { Facade } from './model';

export const FACADES: { id: Facade; label: string }[] = [
  { id: 'white', label: 'White render' },
  { id: 'grey', label: 'Grey render' },
  { id: 'redbrick', label: 'Red brick' },
  { id: 'yellowbrick', label: 'Yellow brick' },
  { id: 'blackwood', label: 'Black wood' },
  { id: 'redwood', label: 'Red wood' },
  { id: 'logs', label: 'Log wall' },
];
