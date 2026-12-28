import { create } from 'zustand';
import { ritmoStorage } from './storage';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  Expense, PersonId, Receipt, Reminder, Route, ShoppingItem, ShoppingList, TabId,
  dateKey, uid,
} from '../core/types';

/**
 * Repository boundary: UI talks only to this store's actions/selectors.
 * Local-first: AsyncStorage is the UI source of truth. When Supabase env
 * vars exist and the user is signed in with a household, mutations also
 * enqueue idempotent outbox entries (client UUIDs) that src/backend/sync.ts
 * pushes/pulls by POLLING (15s + focus + manual). Conflict rule:
 * last-write-wins per row by server updated_at/version; a row with a
 * pending outbox entry is never overwritten by a pull. Without env vars
 * the app is fully functional in local mode.
 */

export type SyncStatus = 'local' | 'idle' | 'syncing' | 'error';
export interface OutboxEntry {
  id: string;
  table: 'reminders' | 'shopping_items' | 'receipts' | 'expenses';
  op: 'upsert' | 'delete';
  rowId: string;
  snapshot: unknown;
  queuedAt: string;
}
export interface BackendUser { id: string; email: string | null }

// Empty start (Gabriel, 27/12/2026): no demo/seed data. The app begins
// blank; everything shown was created by the user and syncs to Supabase.
// Lists are empty containers only. Catalog (247 products) lives in
// catalogo.json and is reference data, not user data.
const seedLists: ShoppingList[] = [
  { id: 'mercado', name: 'Mercado' },
  { id: 'farmacia', name: 'Farmácia' },
  { id: 'casa', name: 'Casa' },
];

interface RitmoState {
  onboarded: boolean;
  online: boolean;
  pendingSync: number;
  modulesEnabled: Record<string, boolean>;
  reminders: Reminder[];
  lists: ShoppingList[];
  items: ShoppingItem[];
  receipts: Receipt[];
  expenses: Expense[];
  backendUser: BackendUser | null;
  householdId: string | null;
  outbox: OutboxEntry[];
  lastSyncedAt: string | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  setBackend: (user: BackendUser | null, householdId: string | null) => void;
  setSyncState: (patch: Partial<Pick<RitmoState, 'syncStatus' | 'syncError' | 'lastSyncedAt' | 'online'>>) => void;
  dropOutbox: (ids: string[]) => void;
  applyRemote: (remote: {
    reminders?: Reminder[]; items?: ShoppingItem[]; receipts?: Receipt[]; expenses?: Expense[];
    deletedReminderIds?: string[]; deletedItemIds?: string[];
  }) => void;
  setOnboarded: (v: boolean) => void;
  setOnline: (v: boolean) => void;
  toggleModule: (id: string) => void;
  toggleReminder: (id: string, by?: PersonId) => void;
  addReminder: (r: Partial<Reminder> & { title: string }) => string;
  updateReminder: (id: string, patch: Partial<Reminder>) => void;
  removeReminder: (id: string) => void;
  toggleSubtask: (reminderId: string, subtaskId: string) => void;
  addItem: (item: Partial<ShoppingItem> & { name: string; listId: string }) => string;
  updateItem: (id: string, patch: Partial<ShoppingItem>) => void;
  removeItem: (id: string) => void;
  confirmReceipt: (receiptId: string) => void;
}

const enqueue = (
  s: RitmoState, table: OutboxEntry['table'], op: OutboxEntry['op'], rowId: string, snapshot: unknown,
): Pick<RitmoState, 'outbox' | 'pendingSync'> => {
  // Always enqueue: rows created before login/offline push once a
  // household exists (sync.pushOutbox waits for householdId).
  const entry: OutboxEntry = { id: uid(), table, op, rowId, snapshot, queuedAt: new Date().toISOString() };
  const outbox = [...s.outbox.filter((e) => !(e.table === table && e.rowId === rowId)), entry];
  return { outbox, pendingSync: outbox.length };
};

export const useRitmo = create<RitmoState>()(
  persist(
    (set) => ({
      onboarded: false,
      online: true,
      pendingSync: 0,
      modulesEnabled: { hoje: true, lembretes: true, compras: true, financeiro: false, academia: false },
      reminders: [],
      lists: seedLists,
      items: [],
      receipts: [],
      expenses: [],
      backendUser: null,
      householdId: null,
      outbox: [],
      lastSyncedAt: null,
      syncStatus: 'local',
      syncError: null,
      setBackend: (user, householdId) =>
        set({ backendUser: user, householdId, syncStatus: user ? 'idle' : 'local' }),
      setSyncState: (patch) => set(patch),
      dropOutbox: (ids) =>
        set((s) => {
          const outbox = s.outbox.filter((e) => !ids.includes(e.id));
          return { outbox, pendingSync: s.householdId ? outbox.length : s.pendingSync };
        }),
      applyRemote: (remote) =>
        set((s) => {
          const pendingIds = new Set(s.outbox.map((e) => e.rowId));
          const merge = <T extends { id: string }>(local: T[], incoming?: T[], deleted?: string[]) => {
            if (!incoming && !deleted) return local;
            const map = new Map(local.map((x) => [x.id, x]));
            (incoming ?? []).forEach((x) => { if (!pendingIds.has(x.id)) map.set(x.id, x); });
            (deleted ?? []).forEach((id) => { if (!pendingIds.has(id)) map.delete(id); });
            return [...map.values()];
          };
          return {
            reminders: merge(s.reminders, remote.reminders, remote.deletedReminderIds),
            items: merge(s.items, remote.items, remote.deletedItemIds),
            receipts: merge(s.receipts, remote.receipts),
            expenses: merge(s.expenses, remote.expenses),
          };
        }),
      setOnboarded: (v) => set({ onboarded: v }),
      setOnline: (v) => set((s) => ({ online: v, pendingSync: v ? 0 : s.pendingSync })),
      toggleModule: (id) => set((s) => ({ modulesEnabled: { ...s.modulesEnabled, [id]: !s.modulesEnabled[id] } })),
      toggleReminder: (id, by = 'gabriel') =>
        set((s) => {
          const reminders = s.reminders.map((r) =>
            r.id === id
              ? r.status === 'done'
                ? { ...r, status: 'open' as const, completedBy: undefined, completedLabel: undefined }
                : { ...r, status: 'done' as const, completedBy: by, completedLabel: 'agora' }
              : r,
          );
          const changed = reminders.find((r) => r.id === id);
          return { reminders, ...(changed ? enqueue(s, 'reminders', 'upsert', id, changed) : {}) };
        }),
      addReminder: (r) => {
        const id = uid();
        set((s) => {
          const reminder = {
            id, kind: 'task', assignee: 'gabriel', date: dateKey(new Date()), subtasks: [],
            status: 'open', createdBy: 'gabriel', createdLabel: 'agora', ...r,
          } as Reminder;
          return { reminders: [reminder, ...s.reminders], ...enqueue(s, 'reminders', 'upsert', id, reminder) };
        });
        return id;
      },
      updateReminder: (id, patch) =>
        set((s) => {
          const reminders = s.reminders.map((r) => (r.id === id ? { ...r, ...patch } : r));
          const changed = reminders.find((r) => r.id === id);
          return { reminders, ...(changed ? enqueue(s, 'reminders', 'upsert', id, changed) : {}) };
        }),
      removeReminder: (id) =>
        set((s) => ({
          reminders: s.reminders.filter((r) => r.id !== id),
          ...enqueue(s, 'reminders', 'delete', id, s.reminders.find((r) => r.id === id) ?? { id }),
        })),
      toggleSubtask: (reminderId, subtaskId) =>
        set((s) => {
          const reminders = s.reminders.map((r) =>
            r.id === reminderId
              ? { ...r, subtasks: r.subtasks.map((st) => (st.id === subtaskId ? { ...st, done: !st.done } : st)) }
              : r,
          );
          const changed = reminders.find((r) => r.id === reminderId);
          return { reminders, ...(changed ? enqueue(s, 'reminders', 'upsert', reminderId, changed) : {}) };
        }),
      addItem: (item) => {
        const id = uid();
        set((s) => {
          const created = { id, category: 'Mercearia', quantity: 1, unit: 'un', status: 'missing', addedBy: 'gabriel', purchaseCount: 0, ...item } as ShoppingItem;
          return { items: [created, ...s.items], ...enqueue(s, 'shopping_items', 'upsert', id, created) };
        });
        return id;
      },
      updateItem: (id, patch) =>
        set((s) => {
          const items = s.items.map((i) => (i.id === id ? { ...i, ...patch } : i));
          const changed = items.find((i) => i.id === id);
          return { items, ...(changed ? enqueue(s, 'shopping_items', 'upsert', id, changed) : {}) };
        }),
      removeItem: (id) =>
        set((s) => ({
          items: s.items.filter((i) => i.id !== id),
          ...enqueue(s, 'shopping_items', 'delete', id, s.items.find((i) => i.id === id) ?? { id }),
        })),
      confirmReceipt: (receiptId) =>
        set((s) => {
          const receipt = s.receipts.find((r) => r.id === receiptId);
          if (!receipt || receipt.status === 'confirmed') return s;
          const bought = new Map(receipt.items.filter((ri) => ri.match === 'listed' && ri.itemId).map((ri) => [ri.itemId!, ri]));
          const confirmedReceipt = { ...receipt, status: 'confirmed' as const };
          const expense: Expense = { id: uid(), description: receipt.store, amountCents: receipt.totalCents, dateLabel: 'hoje', category: 'mercado' };
          const q1 = enqueue(s, 'receipts', 'upsert', receiptId, confirmedReceipt);
          const q2 = enqueue({ ...s, outbox: q1.outbox }, 'expenses', 'upsert', expense.id, expense);
          return {
            ...q2,
            receipts: s.receipts.map((r) => (r.id === receiptId ? confirmedReceipt : r)),
            items: s.items.map((i) => {
              const ri = bought.get(i.id);
              return ri
                ? { ...i, status: 'bought' as const, lastPriceCents: ri.unitPriceCents, lastStore: receipt.store, lastBoughtLabel: 'hoje', purchaseCount: i.purchaseCount + 1 }
                : i;
            }),
            expenses: [expense, ...s.expenses],
          };
        }),
    }),
    { name: 'ritmo-v2', storage: createJSONStorage(() => ritmoStorage), version: 3 },
  ),
);

/** Ephemeral navigation + sheet + toast state (not persisted). */
interface NavState {
  tab: TabId;
  route: Route;
  reminderDetailId: string | null;
  itemDetailId: string | null;
  quickAddOpen: boolean;
  toast: string | null;
  setTab: (t: TabId) => void;
  go: (r: Route) => void;
  back: () => void;
  openReminder: (id: string | null) => void;
  openItem: (id: string | null) => void;
  setQuickAdd: (v: boolean) => void;
  showToast: (msg: string) => void;
}

export const useNav = create<NavState>()((set) => ({
  tab: 'hoje',
  route: { name: 'tabs' },
  reminderDetailId: null,
  itemDetailId: null,
  quickAddOpen: false,
  toast: null,
  setTab: (t) => set({ tab: t, route: { name: 'tabs' } }),
  go: (r) => set({ route: r }),
  back: () => set({ route: { name: 'tabs' } }),
  openReminder: (id) => set({ reminderDetailId: id }),
  openItem: (id) => set({ itemDetailId: id }),
  setQuickAdd: (v) => set({ quickAddOpen: v }),
  showToast: (msg) => {
    set({ toast: msg });
    setTimeout(() => set({ toast: null }), 3200);
  },
}));
