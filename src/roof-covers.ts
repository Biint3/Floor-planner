// What a roof can be covered with. `color`: how it looks on the whole.

import type { Project } from './model';

export type RoofCover = 'slate' | 'red' | 'black' | 'zinc';
export const ROOF_COVERS: { id: RoofCover; label: string; color: string }[] = [
  { id: 'slate', label: 'Slate', color: '#4d4a44' },
  { id: 'red', label: 'Red tiles', color: '#a4583e' },
  { id: 'black', label: 'Black tiles', color: '#2d2e31' },
  { id: 'zinc', label: 'Zinc grey', color: '#7f878d' },
];
export const roofOf = (p: Project) => ROOF_COVERS.find((x) => x.id === p.roofCover) ?? ROOF_COVERS[0];
