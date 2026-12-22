import type * as THREE from 'three';
import { DEF } from '../furniture';
import type { Furniture } from '../model';

/** What a builder gets: the group to fill and the size and colour to build in. */
export interface Piece {
  g: THREE.Group;
  f: Furniture;
  w: number;
  d: number;
  /** Catalogue height. */
  h: number;
  /** Main colour: the picked one or the kind's default. */
  col: string;
  floorHeight: number;
}

/** On while a piece is drawn for the top view: like any floor plan, that looks down into the room from
 *  about head height, so wall cabinets are left out and tall cupboards are open at the top. */
export const PLAN = { on: false };

/** Height of the underside of a wall or ceiling item above the floor. */
export function elevation(f: Furniture): number {
  return f.z ?? DEF[f.kind]?.z ?? 0;
}
