import { useSyncExternalStore } from 'react';

/** Whether the last request had to be served from the local cache. */

let offline = false;
const listeners = new Set<() => void>();

function setOffline(value: boolean) {
  if (offline === value) {
    return;
  }
  offline = value;
  for (const listener of listeners) {
    listener();
  }
}

export function markOnline() {
  setOffline(false);
}

export function markOffline() {
  setOffline(true);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return offline;
}

export function useOffline(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
