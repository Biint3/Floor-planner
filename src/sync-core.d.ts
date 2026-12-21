export interface SyncState { configured: boolean; email: string | null; busy: boolean; error: string; last: number; checked: boolean }
export interface SyncAdapter {
  list(): Promise<Record<string, string>> | Record<string, string>;
  read(key: string): Promise<string> | string;
  write(key: string, text: string): Promise<string | undefined | void> | string | undefined | void;
  remove(key: string): Promise<void> | void;
  merge?(key: string, local: string, remote: string, first: boolean): string;
  print?(key: string): Promise<string | undefined> | string | undefined;
  skip?(key: string): boolean;
  synced?(key: string, text: string): void;
}
export interface Sync {
  state: SyncState;
  init(): Promise<SyncState>;
  start(email: string): Promise<void>;
  verify(email: string, code: string): Promise<void>;
  logout(): Promise<void>;
  sync(): Promise<void>;
  touch(): void;
}
export function syncHash(s: string): string;
export function createSync(o: { prefix: string; adapter: SyncAdapter; onApplied?: (keys: string[]) => void | Promise<void>; onChange?: (s: SyncState) => void; base?: string; delay?: number }): Sync;
