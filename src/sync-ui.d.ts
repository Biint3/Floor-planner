import type { Sync, SyncState } from './sync-core';
export function mountSyncButton(host: HTMLElement, sync: Sync, opts?: { appName?: string; what?: string }): (s: SyncState) => void;
