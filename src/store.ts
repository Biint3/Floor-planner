import { cloneProject, emptyProject, standing, type Floor, type Project } from './model';
import { EMBED, embedId, SHARED } from './embed';
import { buildingOf, seenFrom } from './buildings';
import { passOn, pool } from './case-buildings';
import { caseKey, caseOf } from './cases';
import { keepSide } from './locations';
import { mergePlans, same, thin } from './merge';
import { sampleProject } from './sample';
import { itemsOf, selectionOf, stillThere, type Ref } from './selection';

export type ViewMode = 'plan' | '3d' | 'interior' | 'exterior' | 'walk';
export type Tool = 'select' | 'wall' | 'room' | 'roomfill' | 'door' | 'window' | 'furniture' | 'measure' | 'calibrate' | 'pan' | 'paint' | 'area';

export type Selection =
  | { type: 'wall'; id: string }
  | { type: 'opening'; id: string }
  | { type: 'room'; id: string }
  | { type: 'furniture'; id: string }
  /** Several at once (selection.ts). */
  | { type: 'many'; id: ''; items: Ref[] }
  | null;

export interface UIState {
  view: ViewMode;
  /** The building being edited: the id of one of the other buildings, or null for the home. */
  building: string | null;
  floorIndex: number;
  tool: Tool;
  selection: Selection;
  showFurniture: boolean;
  showDimensions: boolean;
  showUnderlay: boolean;
  bothFloors: boolean;
  hour: number;
  /** Day of the year the sun is drawn for (when the project knows where north is). */
  sunDay: number;
  /** The catalogue item a click in the plan places; null until one is picked, and again once the furniture tool is left. */
  furnitureKind: string | null;
  /** When placing one of the user's own bikes. */
  furnitureBikeId: string | null;
  interiorRoomId: string | null;
}

/** A plan to go back to, and how many of the changes from others it has. */
interface Step { s: string; n: number }

type Listener = (reason: string) => void;

const LS_PROJECTS = 'fp.projects.v1';
const LS_CURRENT = 'fp.current.v1';

export class Store {
  /** Everything that is open: the home, with the other buildings on its plot. */
  whole: Project;
  /** The same as seen from the building that is picked: its floors, facade and roof stand in for those of the home
   *  (buildings.ts). What only one building has is read and changed through this; what is saved, copied or compared is `whole`. */
  get project(): Project { return seenFrom(this.whole, this.ui.building); }
  ui: UIState = {
    view: 'plan', building: null, floorIndex: 0, tool: 'select', selection: null,
    showFurniture: true, showDimensions: true, showUnderlay: true, bothFloors: false,
    hour: 14, sunDay: Math.floor((Date.now() - Date.UTC(new Date().getUTCFullYear(), 0, 0)) / 864e5), furnitureKind: null, furnitureBikeId: null, interiorRoomId: null,
  };
  private undoStack: Step[] = [];
  private redoStack: Step[] = [];
  /** What came in from others while the project was open, before and after: undo steps from before that don't have it. */
  private incoming: { from: Project; to: Project }[] = [];
  private listeners = new Set<Listener>();
  private saveTimer = 0;
  /** The open project has changes that are not in storage yet. */
  private dirty = false;
  /** Whether the open project has been in storage, and the `updated` it had there when this tab last read or
   *  wrote it: another tab (or a sync) may have saved a newer one since. */
  private known = false;
  private savedAt = 0;

  /** Shown inside another page (embed.ts): nothing is saved and the open project is never changed. */
  readonly readOnly = EMBED;

  constructor() {
    const saved = EMBED ? null : this.loadCurrent();
    this.whole = EMBED ? this.embedded() : saved ?? sampleProject();
    if (saved) this.inStorage(saved);
  }

  /** The project asked for by #embed=<id>, or an empty one while there is none. */
  private embedded(): Project {
    const id = embedId();
    return (id && this.listProjects().find((p) => p.id === id)) || emptyProject('');
  }

  /** Embed mode: show the project the hash now asks for (after a hash change or new data). */
  showEmbedded() {
    const p = this.embedded();
    const same = p.id === this.whole.id && p.updated === this.whole.updated;
    if (same) return;
    const fit = p.id !== this.whole.id;
    this.whole = p;
    this.forgetSteps();
    this.ui.selection = null;
    if (fit) { this.ui.floorIndex = 0; this.ui.building = null; }
    else if (this.ui.floorIndex >= this.project.floors.length) this.ui.floorIndex = 0;
    this.emit(fit ? 'open' : 'sync');
  }

  get floor(): Floor {
    const i = Math.min(this.ui.floorIndex, this.project.floors.length - 1);
    return this.project.floors[Math.max(0, i)];
  }

  /** How the open project is drawn: with what others are doing to it right now (live.ts). */
  display: (p: Project) => Project = (p) => p;
  /** Run `draw` with the project as it is to be shown. Only for drawing: nothing may be changed in it. */
  asShown<T>(draw: () => T): T {
    const own = this.whole;
    this.whole = this.display(own);
    try { return draw(); } finally { this.whole = own; }
  }

  /** The other building that is being edited, or null for the home. */
  get building() { return buildingOf(this.whole, this.ui.building); }

  /** Run `fn` with another building picked (null: the home). Only for drawing. */
  as<T>(building: string | null, fn: () => T): T {
    const { building: was, floorIndex } = this.ui;
    this.ui.building = building; this.ui.floorIndex = 0;
    try { return fn(); } finally { this.ui.building = was; this.ui.floorIndex = floorIndex; }
  }

  on(fn: Listener) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(reason: string) {
    // what was picked to place is not kept for the next time the furniture opens
    if (this.ui.tool !== 'furniture') this.ui.furnitureKind = this.ui.furnitureBikeId = null;
    for (const l of this.listeners) l(reason);
  }

  setUI(patch: Partial<UIState>, reason = 'ui') {
    Object.assign(this.ui, patch);
    this.emit(reason);
  }

  /** Snapshot before a mutation so it can be undone. */
  checkpoint() {
    keepSide(this.whole);
    this.undoStack.push(this.step());
    if (this.undoStack.length > 120) this.undoStack.shift();
    this.redoStack = [];
  }

  /** Apply a mutation with undo support. */
  mutate(fn: (p: Project) => void, reason = 'project') {
    this.checkpoint();
    fn(this.project);
    this.changed(reason);
  }

  /** Signal a change that was already applied (e.g. live drag after a checkpoint). */
  changed(reason = 'project') {
    this.whole.updated = Date.now();
    this.dirty = true;
    this.scheduleSave();
    this.emit(reason);
  }

  /** Drop the most recent checkpoint (used when a drag ended without changes). */
  undoDiscard() { this.undoStack.pop(); }

  /** Take back a drag that was called off: the last checkpoint goes, and with it what was `changed` since. */
  dropStep(changed: boolean) {
    const s = this.undoStack.pop();
    if (!s || !changed) return;
    this.whole = this.back(s);
    this.changed('undo');
  }

  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }

  private step(): Step { return { s: JSON.stringify(this.whole), n: this.incoming.length }; }

  /** An undo step without what files the design: its case's name and shopping list are shared with the other variants. What others
   *  changed since stays: undo only takes back what was done here. */
  private back({ s, n }: Step): Project {
    const { name, variant, caseId, shopping } = this.whole;
    let p = JSON.parse(s) as Project;
    for (const { from, to } of this.incoming.slice(n)) p = mergePlans(from, p, to);
    return { ...p, name, variant, caseId, shopping };
  }

  /** Back to the home when the building that was being edited does not stand here any more. */
  private leaveGone(): boolean {
    if (!this.ui.building || standing(this.whole).some((b) => b.id === this.ui.building)) return false;
    this.ui.building = null; this.ui.floorIndex = 0; this.ui.interiorRoomId = null;
    return true;
  }

  private forgetSteps() { this.undoStack = []; this.redoStack = []; this.incoming = []; }

  undo() {
    const s = this.undoStack.pop();
    if (!s) return;
    this.redoStack.push(this.step());
    this.whole = this.back(s);
    this.ui.selection = null;
    this.changed(this.leaveGone() ? 'building' : 'undo');
  }

  redo() {
    const s = this.redoStack.pop();
    if (!s) return;
    this.undoStack.push(this.step());
    this.whole = this.back(s);
    this.ui.selection = null;
    this.changed(this.leaveGone() ? 'building' : 'redo');
  }

  // ------------------------------------------------------------ persistence

  private scheduleSave() {
    clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => this.save(), 400);
  }

  /** The open project is as stored: nothing to save. */
  private inStorage(p: Project) { this.dirty = false; this.known = true; this.savedAt = p.updated; }

  /** Don't store the sample a new visitor starts with as long as they changed nothing in it (join-ui.ts). */
  skipUntouched = false;

  /** Store the open project, if it has changes. A tab without changes never writes: its copy may be older than
   *  the one another tab or a sync has stored, or the project may have been deleted there. */
  save() {
    if (this.readOnly || (!this.dirty && (this.known || this.skipUntouched))) return;
    clearTimeout(this.saveTimer);
    try {
      const all = this.listProjects();
      const idx = all.findIndex((p) => p.id === this.whole.id);
      const copy = cloneProject(this.whole);
      // changed in another tab too since this one read it: keep that version beside this one
      if (idx >= 0 && this.known && all[idx].updated !== this.savedAt) this.addCopy(all, all[idx], copy);
      const at = all.findIndex((p) => p.id === copy.id);
      const was = at >= 0 ? all[at] : undefined;
      if (at >= 0) all[at] = copy; else all.unshift(copy);
      // the buildings on the plot are the same in every variant; this one stays the latest edit of the case
      if (!was || !same(was.buildings, copy.buildings)) for (const v of caseOf(copy, all).variants) if (v.id !== copy.id && passOn(was, copy, v)) v.updated = Math.max(v.updated + 1, copy.updated - 1);
      localStorage.setItem(LS_PROJECTS, JSON.stringify(all));
      this.inStorage(copy);
      localStorage.setItem(LS_CURRENT, this.whole.id);
      dispatchEvent(new Event('fp:saved'));
    } catch (e) {
      console.warn('Could not save project (storage full? large underlay images count against the quota)', e);
      this.emit('save-error');
    }
  }

  /** Store changes of the last moment now. */
  flush() { if (this.dirty) this.save(); }

  /** The open project was deleted in another tab or on another device; an edit would store it again. */
  get deletedElsewhere() { return this.known && !this.dirty && !this.listProjects().some((p) => p.id === this.whole.id); }

  /** #embed-shared: the designs the page around handed over; this browser's own are not looked at. */
  shared: Project[] = [];

  listProjects(): Project[] {
    if (SHARED) return this.shared;
    try { return JSON.parse(localStorage.getItem(LS_PROJECTS) || '[]'); } catch { return []; }
  }

  private loadCurrent(): Project | null {
    const id = localStorage.getItem(LS_CURRENT);
    const all = this.listProjects();
    return all.find((p) => p.id === id) ?? all[0] ?? null;
  }

  /** Asks whether to lose changes that could not be stored; `go` opens the other project after all. */
  onUnsaved?: (go: () => void) => void;

  /** Open a project. A stored one is opened as it is stored: opening is not an edit, so it keeps its
   *  `updated` (else an old copy would win over newer work on another device). A new one is saved.
   *  False when it was not opened, to keep changes that could not be stored.
   *  `sameFloor`: stay on the floor of that name (another variant of the same home).
   *  `lose`: open it even though the latest changes to the open one could not be stored.
   *  `stand`: choose the floor and the view in it, before it is shown. */
  open(p: Project, sameFloor = false, lose = false, stand?: () => void): boolean {
    if (this.readOnly) return false;
    this.save();
    if (this.dirty && !lose) { this.onUnsaved?.(() => this.open(p, sameFloor, true, stand)); return false; }
    const stored = this.listProjects().find((x) => x.id === p.id);
    const floor = this.floor.name;
    this.whole = stored ?? cloneProject(p);
    // a new variant has the buildings of its case
    if (!stored) for (const v of caseOf(this.whole, this.listProjects()).variants) if (v.id !== this.whole.id) passOn(undefined, v, this.whole);
    this.forgetSteps();
    if (!sameFloor) this.ui.building = null;
    this.leaveGone();
    this.ui.floorIndex = sameFloor ? Math.max(0, this.project.floors.findIndex((f) => f.name === floor)) : 0;
    this.ui.selection = null; this.ui.interiorRoomId = null;
    stand?.();
    if (!stored) { this.known = false; this.changed('open'); return true; }
    this.inStorage(stored);
    try { localStorage.setItem(LS_CURRENT, stored.id); } catch { /* full: only the choice of project is lost */ }
    this.emit('open');
    return true;
  }

  /** Something is being dragged, typed or previewed: the open project must not be replaced right now. */
  hold: () => boolean = () => false;
  private reloadTimer = 0;

  /** Another tab changed the stored projects: show its version of the open one, unless this tab has changes. */
  reloadStored() {
    if (this.readOnly) return;
    if (this.hold()) { clearTimeout(this.reloadTimer); this.reloadTimer = window.setTimeout(() => this.reloadStored(), 500); return; }
    const p = this.listProjects().find((x) => x.id === this.whole.id);
    if (!p || this.dirty || p.updated === this.savedAt) { this.emit('projects'); return; }
    this.replaceOpen(p);
    this.emit('sync');
  }

  private replaceOpen(p: Project) {
    clearTimeout(this.saveTimer);
    const floor = this.floor.id, sel = this.ui.selection;
    if (this.undoStack.length || this.redoStack.length) {
      this.incoming.push({ from: thin(this.whole), to: thin(p) });
      if (this.incoming.length > 300) this.forgetSteps();
    }
    this.whole = p;
    this.leaveGone();
    // stay on the same floor, with the same thing selected, if they are still there
    this.ui.floorIndex = Math.max(0, this.project.floors.findIndex((f) => f.id === floor));
    if (sel) this.ui.selection = selectionOf(stillThere(this.floor, itemsOf(sel)));
    this.inStorage(p);
  }

  /** Add `other` to the list as another variant of the case, unless it says the same as `kept`. */
  private addCopy(all: Project[], other: Project, kept: Project) {
    const plain = (p: Project) => JSON.stringify({ ...p, updated: 0 });
    const id = `${other.id}-c${other.updated.toString(36)}`; // the same version is never copied twice
    if (plain(other) === plain(kept) || all.some((p) => p.id === id)) return;
    all.push({ ...cloneProject(other), id, asIs: undefined, name: kept.name, caseId: caseKey(kept), variant: `${other.variant?.trim() || 'Design'} (other version)` });
  }

  /** Two devices changed the same project: the newer one stays, the other is kept beside it as a copy. */
  keepBoth(a: Project, b: Project): Project {
    const [win, lose] = b.updated > a.updated ? [b, a] : [a, b];
    const all = this.listProjects(), n = all.length;
    this.addCopy(all, lose, win);
    if (all.length > n) { localStorage.setItem(LS_PROJECTS, JSON.stringify(all)); this.emit('projects'); dispatchEvent(new Event('fp:saved')); }
    return win;
  }

  deleteProject(id: string) {
    const all = this.listProjects().filter((p) => p.id !== id);
    localStorage.setItem(LS_PROJECTS, JSON.stringify(all));
    dispatchEvent(new Event('fp:saved'));
    this.flush(); // there may be room now for changes that did not fit before
    this.emit('projects');
  }

  /** Change what files projects (name, case, variant label) or belongs to the whole case (shopping), the open one or others. Not an undo step: a case's
   *  name is shared by several projects, and undo only knows the open one. */
  refile(ids: string[], fn: (p: Project) => void) {
    if (ids.includes(this.whole.id)) { fn(this.whole); this.changed('meta'); this.save(); }
    const all = this.listProjects();
    const rest = all.filter((p) => p.id !== this.whole.id && ids.includes(p.id));
    if (!rest.length) return;
    for (const p of rest) { fn(p); p.updated = Date.now(); }
    try { localStorage.setItem(LS_PROJECTS, JSON.stringify(all)); } catch (e) { console.warn(e); this.emit('save-error'); return; }
    dispatchEvent(new Event('fp:saved'));
    this.emit('projects');
  }

  /** Plans were put in one case, that of project `id`: all of them get all its buildings. */
  poolBuildings(id: string) {
    const p = this.listProjects().find((x) => x.id === id);
    if (!p) return;
    const got = new Map(pool(caseOf(p, this.listProjects()).variants).map((x) => [x.id, x]));
    if (got.size) this.refile([...got.keys()], (x) => { const { buildings, location } = got.get(x.id)!; Object.assign(x, { buildings, location }); });
  }

  // ------------------------------------------------------------ sync (sync.ts)

  /** Store a project that came from another device; the open one is replaced in place. */
  putProject(p: Project) {
    if (p.id === this.whole.id && this.dirty) throw new Error('Your latest changes could not be saved: this browser’s storage is full.');
    const all = this.listProjects();
    const idx = all.findIndex((x) => x.id === p.id);
    if (idx >= 0) all[idx] = p; else all.push(p);
    localStorage.setItem(LS_PROJECTS, JSON.stringify(all)); // before the open one is replaced: this may fail
    if (p.id === this.whole.id) this.replaceOpen(p);
    this.emit(p.id === this.whole.id ? 'sync' : 'projects');
  }

  /** Delete a project that was deleted on another device. The open one stays on the screen, and is only stored
   *  again if you edit it. */
  dropProject(id: string) {
    localStorage.setItem(LS_PROJECTS, JSON.stringify(this.listProjects().filter((p) => p.id !== id)));
    this.emit('projects');
  }
}

export const store = new Store();
