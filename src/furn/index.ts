// Builds the 3D model of every catalogue item except the bikes and their gear (three-bikes.ts).

import * as THREE from 'three';
import { DEF, defaultColor } from '../furniture';
import { isBeam, isFloorArea, isStairs, isTerraceSteps, STRUCTURE } from '../structure';
import { UNIT_FRONTS } from '../units';
import type { Furniture } from '../model';
import { DRESSINGS } from '../curtains';
import { hasOwnHeight } from '../homeware';
import * as acc from './accessories';
import * as bath from './bath';
import * as bedroom from './bedroom';
import { angledWardrobe, cornerWardrobe } from './corner-wardrobe';
import * as drapes from './curtains';
import { STYLING } from './decor';
import * as dining from './dining';
import { boxGeo, paint, setStyle } from './kit';
import { UNIT_BUILD } from './kitchen-units';
import { sofaL } from './corner-sofa';
import { hammockChair } from './hammock';
import * as lights from './lights';
import * as living from './living';
import { OBJECT_BUILD, styled } from './objects';
import { elevation, type Piece } from './piece';
import { readingBench } from './reading-bench';
import * as sauna from './sauna';
import { secretary } from './secretary';
import * as shelving from './shelving';
import * as structure from './structure';
import { tvMount } from './tvmount';
import * as utility from './utility';
import * as wall from './wallpieces';

const BUILD: Record<string, (p: Piece) => void> = {
  sofa: (p) => living.sofa(p), 'sofa-bed': (p) => living.sofa(p, 2, true), 'sofa-corner': sofaL('corner'), 'sofa-chaise-left': sofaL('left'), 'sofa-chaise-right': sofaL('right'), armchair: living.armchair, 'hammock-chair': hammockChair, 'coffee-table': living.coffeeTable, 'coffee-round': living.coffeeRound,
  rug: living.rug, 'rug-round': living.rugRound, 'tv-unit': living.tvUnit, 'tv-mount': tvMount, sideboard: living.sideboard, bookshelf: living.bookshelf, 'wood-stove': living.woodStove, radiator: living.radiator,
  projector: living.projector, 'projector-ceiling': living.projector, 'projector-screen': living.projectorScreen, 'floor-lamp': living.floorLamp, plant: living.plantPiece,
  'dining-table': (p) => dining.diningTable(p), 'dining-wall': (p) => dining.diningTable(p, true), 'dining-round': dining.diningRound, chair: ({ g }) => { dining.chairAt(g, 0, 0, 0).userData = {}; }, 'dining-bench': dining.bench, 'reading-bench': readingBench, pendant: dining.pendant, stool: dining.stool,
  'kitchen-run': (p) => dining.kitchenRun(p), 'utility-counter': (p) => dining.kitchenRun(p, true), 'kitchen-tall': dining.kitchenTall, island: dining.island, fridge: dining.fridge, stove: dining.cooker, dishwasher: dining.dishwasher,
  'bed-double': (p) => bedroom.bed(p, true), 'bed-single': (p) => bedroom.bed(p, false), 'bunk-bed': bedroom.bunkBed, 'bed-wall': bedroom.bedWall, nightstand: bedroom.nightstand, wardrobe: bedroom.wardrobe,
  'wardrobe-corner': cornerWardrobe, 'wardrobe-angled': angledWardrobe, dresser: bedroom.dresser, desk: bedroom.desk, secretary, 'office-chair': bedroom.officeChair,
  toilet: bath.toilet, vanity: bath.vanity, shower: bath.shower, bathtub: bath.bathtub, washer: bath.frontLoader, dryer: bath.frontLoader,
  'sauna-bench': sauna.bench, 'sauna-bench-corner': sauna.cornerBench, 'sauna-bench-low': sauna.lowBench, 'sauna-heater': sauna.heater, 'sauna-pillar': sauna.pillarHeater, 'sauna-stove': sauna.saunaStove,
  'sauna-bucket': sauna.bucket, 'sauna-headrest': sauna.headrest, 'sauna-light': sauna.saunaLight, 'sauna-gauge': sauna.gauge, 'sauna-timer': sauna.sandTimer,
  'drying-rack': utility.dryingRack, 'shoe-rack': utility.shoeRack, 'coat-hooks': utility.coatHooks, pram: utility.pram, 'balcony-bbq': utility.bbq, car: utility.car,
  'coffee-oval': living.coffeeOval, 'lounge-chair': living.loungeChair,
  'cube-shelf': shelving.cubeShelf, 'shelf-system': shelving.shelfSystem, 'open-shelf': shelving.openShelf, 'floating-shelf': shelving.floatingShelf, 'picture-ledge': shelving.pictureLedge, 'console-table': shelving.consoleTable, 'side-table': shelving.sideTable, 'tray-table': shelving.trayTable, trolley: shelving.trolley, pouf: shelving.pouf,
  'table-lamp': lights.tableLamp, 'dome-lamp': lights.domeLamp, 'reading-lamp': lights.readingLamp, 'wall-lamp': lights.wallLamp, 'pendant-globe': lights.globePendant, 'pendant-woven': lights.wovenPendant, 'pendant-linear': lights.linearPendant,
  'ceiling-lamp': lights.ceilingLamp, 'ceiling-spot': lights.ceilingSpot, 'spot-bar': lights.spotBar, 'led-strip': lights.ledStrip, 'ceiling-fan': lights.ceilingFan,
  'wall-art': wall.wallArt, 'gallery-wall': wall.galleryWall, 'mirror-round': wall.mirrorRound, 'mirror-tall': wall.mirrorTall, 'wall-clock': wall.wallClock, 'slat-panel': wall.slatPanel,
  curtains: drapes.curtains, 'curtains-sheer': drapes.curtains, 'curtains-cafe': drapes.cafe, 'blind-roman': drapes.romanBlind, 'blind-roller': drapes.rollerBlind, 'blind-venetian': drapes.venetianBlind, 'blind-pleated': drapes.pleatedBlind, 'blind-vertical': drapes.verticalBlind,
  'plant-palm': acc.palm, 'plant-strelitzia': acc.strelitzia, 'plant-olive': acc.olive, 'plant-small': acc.smallPlant, 'floor-vase': acc.floorVase, vase: acc.vasePiece, 'vase-twigs': acc.vaseTwigs, 'book-stack': acc.bookStack, 'book-row': acc.bookRow,
  'fruit-bowl': acc.fruitBowl, candles: acc.candles, tray: acc.trayPiece, beads: acc.beads, sculpture: acc.sculpture, jars: acc.jars, 'cutting-boards': acc.cuttingBoards, cushion: acc.cushion, basket: acc.basketPiece,
  ...Object.fromEntries(STRUCTURE.map((s) => [s.kind, isStairs(s.kind) ? structure.stairs : isBeam(s.kind) ? structure.beam : isTerraceSteps(s.kind) ? structure.terraceSteps : isFloorArea(s.kind) ? structure.floorArea : structure.column])),
  ...UNIT_BUILD,
  ...OBJECT_BUILD,
};

/** Pieces whose picked colour goes to their upholstery, bedding, fronts or bodywork; all others take it on their main surface. */
const OWN_COLOR = new Set(['sofa', 'sofa-bed', 'sofa-corner', 'sofa-chaise-left', 'sofa-chaise-right', 'armchair', 'lounge-chair', 'rug', 'rug-round', 'bed-double', 'bed-single', 'bunk-bed', 'bed-wall', 'stool', 'office-chair', 'kitchen-run', 'utility-counter', 'kitchen-tall', 'island',
  'wardrobe', 'wardrobe-corner', 'wardrobe-angled', 'dresser', 'sideboard', 'pram', 'balcony-bbq', 'car', 'pouf', 'cushion', ...DRESSINGS.map((d) => d.kind), ...UNIT_FRONTS]);
export const pickFor = (f: Furniture) => (OWN_COLOR.has(f.kind) ? undefined : f.color);

export { elevation };

/** The built-in model of an item, standing at the origin. */
export function buildPiece(f: Furniture, floorHeight: number): THREE.Group {
  const g = new THREE.Group(), def = DEF[f.kind], h = (hasOwnHeight(f.kind) ? f.h : undefined) ?? def?.h ?? 0.8;
  const look = f.mat && f.color ? { mat: f.mat, color: f.color } : undefined;
  setStyle(f.finish, f.accent, pickFor(f), look, !OWN_COLOR.has(f.kind) || f.kind === 'bunk-bed');
  STYLING.on = !f.bare;
  try {
    const make = f.style ? styled : BUILD[f.kind];
    if (make) make({ g, f, w: f.w, d: f.d, h, col: f.color ?? defaultColor(f.kind), floorHeight });
    else {
      const m = new THREE.Mesh(boxGeo(f.w, h, f.d, { r: 0.01 }), paint('#8b8e92', 0.6));
      m.position.y = h / 2; m.castShadow = m.receiveShadow = true; g.add(m);
    }
  } finally { setStyle(); STYLING.on = true; }
  return g;
}
