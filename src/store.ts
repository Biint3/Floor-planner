import { cloneProject, emptyProject, type Floor, type Project } from './model';
import { EMBED, embedId } from './embed';
import { sampleProject } from './sample';

export type ViewMode = 'plan' | '3d' | 'interior' | 'exterior' | 'walk';
export type Tool = 'select' | 'wall' | 'room' | 'roomfill' | 'door' | 'window' | 'furniture' | 'measure' | 'calibrate' | 'pan';

export type Selection =
  | { type: 'wall'; id: string }
  | { type: 'opening'; id: string }
  | { type: 'room'; id: string }
  | { type: 'furniture'; id: string }
  | null;

export interface UIState {
  view: ViewMode;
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
  furnitureKind: string;
  /** When placing one of the user's own bikes. */
  furnitureBikeId: string | null;
  interiorRoomId: string | null;
}

type Listener = (reason: string) => void;

const LS_PROJECTS = 'fp.projects.v1';
const LS_CURRENT = 'fp.current.v1';

class Store {
  project: Project;
  ui: UIState = {
    view: 'plan', floorIndex: 0, tool: 'select', selection: null,
    showFurniture: true, showDimensions: true, showUnderlay: true, bothFloors: false,
    hour: 19, sunDay: Math.floor((Date.now() - Date.UTC(new Date().getUTCFullYear(), 0, 0)) / 864e5), furnitureKind: 'sofa', furnitureBikeId: null, interiorRoomId: null,
  };
  private undoStack: string[] = [];
  private redoStack: string[] = [];
  private listeners = new Set<Listener>();
  private saveTimer = 0;

  /** Shown inside another page (embed.ts): nothing is saved and the open project is never changed. */
  readonly readOnly = EMBED;

  constructor() {
    this.project = EMBED ? this.embedded() : this.loadCurrent() ?? sampleProject();
  }

  /** The project asked for by #embed=<id>, or an empty one while there is none. */
  private embedded(): Project {
    const id = embedId();
    return (id && this.listProjects().find((p) => p.id === id)) || emptyProject('');
  }

  /** Embed mode: show the project the hash now asks for (after a hash change or new data). */
  showEmbedded() {
    const p = this.embedded();
    const same = p.id === this.project.id && p.updated === this.project.updated;
    if (same) return;
    const fit = p.id !== this.project.id;
    this.project = p;
    this.undoStack = []; this.redoStack = [];
    this.ui.selection = null;
    if (fit) this.ui.floorIndex = 0;
    else if (this.ui.floorIndex >= p.floors.length) this.ui.floorIndex = 0;
    this.emit(fit ? 'open' : 'sync');
  }

  get floor(): Floor {
    const i = Math.min(this.ui.floorIndex, this.project.floors.length - 1);
    return this.project.floors[Math.max(0, i)];
  }

  on(fn: Listener) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(reason: string) { for (const l of this.listeners) l(reason); }

  setUI(patch: Partial<UIState>, reason = 'ui') {
    Object.assign(this.ui, patch);
    this.emit(reason);
  }

  /** Snapshot before a mutation so it can be undone. */
  checkpoint() {
    this.undoStack.push(JSON.stringify(this.project));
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
    this.project.updated = Date.now();
    this.scheduleSave();
    this.emit(reason);
  }

  /** Drop the most recent checkpoint (used when a drag ended without changes). */
  undoDiscard() { this.undoStack.pop(); }

  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }

  undo() {
    const s = this.undoStack.pop();
    if (!s) return;
    this.redoStack.push(JSON.stringify(this.project));
    this.project = JSON.parse(s);
    this.ui.selection = null;
    this.changed('undo');
  }

  redo() {
    const s = this.redoStack.pop();
    if (!s) return;
    this.undoStack.push(JSON.stringify(this.project));
    this.project = JSON.parse(s);
    this.ui.selection = null;
    this.changed('redo');
  }

  // ------------------------------------------------------------ persistence

  private scheduleSave() {
    clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => this.save(), 400);
  }

  save() {
    if (this.readOnly) return;
    try {
      const all = this.listProjects();
      const idx = all.findIndex((p) => p.id === this.project.id);
      const copy = cloneProject(this.project);
      if (idx >= 0) all[idx] = copy; else all.unshift(copy);
      localStorage.setItem(LS_PROJECTS, JSON.stringify(all));
      localStorage.setItem(LS_CURRENT, this.project.id);
      dispatchEvent(new Event('fp:saved'));
    } catch (e) {
      console.warn('Could not save project (storage full? large underlay images count against the quota)', e);
      this.emit('save-error');
    }
  }

  listProjects(): Project[] {
    try { return JSON.parse(localStorage.getItem(LS_PROJECTS) || '[]'); } catch { return []; }
  }

  private loadCurrent(): Project | null {
    const id = localStorage.getItem(LS_CURRENT);
    const all = this.listProjects();
    return all.find((p) => p.id === id) ?? all[0] ?? null;
  }

  open(p: Project) {
    if (this.readOnly) return;
    this.save();
    this.project = cloneProject(p);
    this.undoStack = []; this.redoStack = [];
    this.ui.floorIndex = 0; this.ui.selection = null;
    this.changed('open');
  }

  deleteProject(id: string) {
    const all = this.listProjects().filter((p) => p.id !== id);
    localStorage.setItem(LS_PROJECTS, JSON.stringify(all));
    dispatchEvent(new Event('fp:saved'));
    this.emit('projects');
  }

  // ------------------------------------------------------------ sync (sync.ts)

  /** Store a project that came from another device; the open one is replaced in place (its undo history is dropped). */
  putProject(p: Project) {
    if (p.id === this.project.id) {
      clearTimeout(this.saveTimer);
      this.project = p;
      this.undoStack = []; this.redoStack = [];
      this.ui.selection = null;
      if (this.ui.floorIndex >= p.floors.length) this.ui.floorIndex = 0;
    }
    const all = this.listProjects();
    const idx = all.findIndex((x) => x.id === p.id);
    if (idx >= 0) all[idx] = p; else all.push(p);
    localStorage.setItem(LS_PROJECTS, JSON.stringify(all));
    this.emit(p.id === this.project.id ? 'sync' : 'projects');
  }

  /** Delete a project that was deleted on another device (the open one stays until another is opened). */
  dropProject(id: string) {
    if (id === this.project.id) return;
    localStorage.setItem(LS_PROJECTS, JSON.stringify(this.listProjects().filter((p) => p.id !== id)));
    this.emit('projects');
  }
}

export const store = new Store();
