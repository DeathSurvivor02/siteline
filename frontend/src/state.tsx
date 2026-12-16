import { createContext, useContext } from 'react';
import type { HistoryEntry, MallProperty, Store, User, WorkItem } from './types';

export type WindowKind =
  | { kind: 'detail'; storeNumber: string; tab: number }
  | { kind: 'calendar' }
  | { kind: 'compliance'; mallCode?: string }
  | { kind: 'history'; storeNumber?: string }
  | { kind: 'addStore' }
  | { kind: 'import' }
  | { kind: 'reset' };

export interface AppState {
  dark: boolean;
  user: User | null;
  stores: Store[];
  items: WorkItem[];
  malls: MallProperty[];
  history: HistoryEntry[];
  unsaved: number;
  lastSaved: Date | null;
  week: number;
  windows: WindowKind[];
}

export interface AppApi {
  state: AppState;
  toggleTheme: () => void;
  signIn: (u: User) => void;
  signOut: () => void;
  setWeek: (w: number) => void;
  open: (w: WindowKind) => void;
  close: () => void;
  /** Replace a store and record each changed field in the audit log. */
  updateStore: (storeNumber: string, next: Store, category: string, changes: { field: string; prev: string; next: string }[]) => void;
  addStores: (stores: Store[], summary: string) => void;
  setItems: (fn: (items: WorkItem[]) => WorkItem[], log?: { field: string; prev: string; next: string; target: string; storeNumber?: string; summary: string }) => void;
  updateMall: (mall: MallProperty, changes: { field: string; prev: string; next: string }[]) => void;
  saveAll: (where: string) => void;
  log: (e: Omit<HistoryEntry, 'id' | 'timestamp' | 'operator'>) => void;
}

export const Ctx = createContext<AppApi>(null as unknown as AppApi);
export const useApp = () => useContext(Ctx);
