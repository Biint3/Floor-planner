// The buildings on the plot are the same in every variant of a case: the variants are designs for one home, and the
// warehouse beside it is one warehouse. Every variant is still a whole project of its own (cases.ts), so each has them
// all inside; what changes in the open one is passed on to the others whenever it is stored. A variant can leave a
// building out for itself (`Project.buildingsOff`); it then keeps following along unseen.

import { degrees, tidy } from './buildings';
import { facing, Frame, keepSide } from './locations';
import { mergeBuildings, same } from './merge';
import type { Building, Project } from './model';

/** Another variant may have another side of its home to the view, and the land lies the other way around it there:
 *  the buildings as they stand in `to`, on the same side of the home as in `from`. */
function seenIn(from: Project, to: Project): Building[] {
  const list = structuredClone(from.buildings ?? []), a = facing(from), b = facing(to);
  if (a === b) return list;
  const middle = [{ x: 0, y: 0 }], A = new Frame(middle, a), B = new Frame(middle, b);
  return list.map((x) => ({ ...x, at: tidy(B.in(A.out(x.at))), turn: degrees(x.turn + (b - a) * 90) }));
}

/** Gives `to` what changed in the buildings of `now` since `was` (unset: only those `to` doesn't have). Says whether
 *  there was anything. */
export function passOn(was: Project | undefined, now: Project, to: Project): boolean {
  if (was ? same(was.buildings ?? [], now.buildings ?? []) : !now.buildings?.length) return false;
  if (now.buildings?.length) { to.location ??= structuredClone(now.location); keepSide(to); }
  const next = seenIn(now, to), base = was ? seenIn(was, to) : next, theirs = to.buildings ?? [];
  // one that is missing there never came: a deleted one is gone from all of them
  const here = new Set(theirs.map((b) => b.id)), out = mergeBuildings(base, next, [...theirs, ...structuredClone(base.filter((b) => !here.has(b.id)))]);
  if (same(out, theirs)) return false;
  if (out.length) to.buildings = out; else delete to.buildings;
  return true;
}

/** Plans that became one case: each gets the buildings only others have. */
export function pool(all: Project[]): Project[] {
  return all.filter((to) => all.map((p) => p !== to && passOn(undefined, p, to)).some(Boolean));
}
