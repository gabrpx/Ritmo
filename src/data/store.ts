import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  Expense, PersonId, Receipt, Reminder, Route, ShoppingItem, ShoppingList, TabId,
  addDays, dateKey, uid,
} from '../core/types';

/**
 * Repository boundary: UI talks only to this store's actions/selectors.
 * Local-first: AsyncStorage is the UI source of truth. When Supabase env
 * vars exist and the user is signed in with a household, mutations also
 * enqueue idempotent outbox entries (client UUIDs) that src/backend/sync.ts
 * pushes/pulls by POLLING (15s + focus + manual). Conflict rule:
 * last-write-wins per row by server updated_at/version; a row with a
 * pending outbox entry is never overwritten by a pull. Without env vars
 * the app is fully functional in local/demo mode.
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

const today = new Date();
const d = (offset: number) => dateKey(addDays(today, offset));

const seedReminders: Reminder[] = [
  { id: 'r1', kind: 'event', title: 'Buscar Ana no quiosque', note: 'Levar a jaqueta dela.', assignee: 'gabriel', date: d(0), time: '19:00', remindBefore: '30 minutos antes', repeat: 'Toda sexta', place: 'Quiosque Encontro dos Amigos', subtasks: [{ id: 's1', title: 'Conferir o tanque da moto', done: true }, { id: 's2', title: 'Levar a jaqueta da Ana', done: false }], status: 'open', createdBy: 'ana', createdLabel: 'ontem, 22:14' },
  { id: 'r2', kind: 'task', title: 'Pagar a internet', assignee: 'ana', date: d(0), time: '14:32', remindBefore: '1 hora antes', subtasks: [], status: 'done', createdBy: 'gabriel', createdLabel: 'segunda, 09:02', completedBy: 'ana', completedLabel: 'hoje, 14:32' },
  { id: 'r3', kind: 'task', title: 'Fechar a lista do mercado', note: 'Falta revisar o hortifruti.', assignee: 'gabriel', date: d(0), subtasks: [{ id: 's3', title: 'Revisar hortifruti', done: false }, { id: 's4', title: 'Conferir limpeza', done: true }], status: 'open', createdBy: 'ana', createdLabel: 'hoje, 08:40' },
  { id: 'r4', kind: 'task', title: 'Separar roupa da academia', assignee: 'gabriel', date: d(0), subtasks: [], status: 'open', createdBy: 'gabriel', createdLabel: 'hoje, 07:15' },
  { id: 'r5', kind: 'task', title: 'Renovar assinatura de música', assignee: 'both', date: d(1), time: '09:00', remindBefore: '1 dia antes', repeat: 'Todo mês', subtasks: [], status: 'open', createdBy: 'gabriel', createdLabel: 'dia 20, 18:03' },
  { id: 'r6', kind: 'task', title: 'Trocar o filtro do purificador', assignee: 'gabriel', date: d(-2), subtasks: [], status: 'open', createdBy: 'ana', createdLabel: 'semana passada' },
  { id: 'r7', kind: 'event', title: 'Almoço na casa da mãe da Ana', assignee: 'both', date: d(3), time: '12:00', remindBefore: '2 horas antes', place: 'Campina Grande', subtasks: [{ id: 's5', title: 'Comprar sobremesa', done: false }], status: 'open', createdBy: 'ana', createdLabel: 'ontem, 20:11' },
  { id: 'r8', kind: 'task', title: 'Organizar a despensa', assignee: 'ana', date: null, subtasks: [], status: 'open', createdBy: 'ana', createdLabel: 'hoje, 10:22' },
  { id: 'r9', kind: 'task', title: 'Regar as plantas da varanda', assignee: 'ana', date: d(0), time: '08:00', repeat: 'Dia sim, dia não', subtasks: [], status: 'done', createdBy: 'ana', createdLabel: 'ontem, 21:00', completedBy: 'ana', completedLabel: 'hoje, 08:05' },
  { id: 'r10', kind: 'task', title: 'Conferir a pressão dos pneus', assignee: 'gabriel', date: d(2), time: '07:30', subtasks: [], status: 'open', createdBy: 'gabriel', createdLabel: 'hoje, 06:50' },
];

const seedLists: ShoppingList[] = [
  { id: 'mercado', name: 'Mercado' },
  { id: 'farmacia', name: 'Farmácia' },
  { id: 'casa', name: 'Casa' },
];

const it = (partial: Partial<ShoppingItem> & Pick<ShoppingItem, 'id' | 'name' | 'category'>): ShoppingItem => ({
  listId: 'mercado', quantity: 1, unit: 'un', status: 'missing', addedBy: 'ana', purchaseCount: 0, ...partial,
});

const seedItems: ShoppingItem[] = [
  it({ id: 'i1', name: 'Cenoura', category: 'Hortifruti', unit: 'kg', note: 'Escolher as mais firmes', lastPriceCents: 649, lastStore: 'Mercado Bom Preço', lastBoughtLabel: '20 dez', purchaseCount: 4 }),
  it({ id: 'i2', name: 'Batata', category: 'Hortifruti', unit: 'kg', quantity: 2, addedBy: 'gabriel', lastPriceCents: 799, lastStore: 'Mercado Bom Preço', lastBoughtLabel: '20 dez', purchaseCount: 6 }),
  it({ id: 'i3', name: 'Tomate', category: 'Hortifruti', unit: 'kg', status: 'in_cart' }),
  it({ id: 'i4', name: 'Banana', category: 'Hortifruti', unit: 'dz', status: 'in_cart', addedBy: 'gabriel' }),
  it({ id: 'i5', name: 'Alface', category: 'Hortifruti', status: 'in_cart' }),
  it({ id: 'i6', name: 'Arroz', category: 'Mercearia', unit: 'kg', quantity: 5, addedBy: 'gabriel', lastPriceCents: 2890, lastStore: 'Atacadão', lastBoughtLabel: '06 dez', purchaseCount: 3 }),
  it({ id: 'i7', name: 'Feijão carioca', category: 'Mercearia', unit: 'kg', quantity: 2 }),
  it({ id: 'i8', name: 'Creme de leite', category: 'Mercearia', quantity: 3, lastPriceCents: 379, lastStore: 'Mercado Bom Preço', lastBoughtLabel: '20 dez', purchaseCount: 5 }),
  it({ id: 'i9', name: 'Café', category: 'Mercearia', unit: 'pct', status: 'in_cart', addedBy: 'gabriel' }),
  it({ id: 'i10', name: 'Leite', category: 'Frios e laticínios', unit: 'L', quantity: 6, status: 'in_cart' }),
  it({ id: 'i11', name: 'Ovos', category: 'Frios e laticínios', unit: 'dz', quantity: 2, status: 'in_cart' }),
  it({ id: 'i12', name: 'Queijo coalho', category: 'Frios e laticínios', unit: 'kg', addedBy: 'gabriel' }),
  it({ id: 'i13', name: 'Peito de frango', category: 'Frios e laticínios', unit: 'kg', quantity: 2 }),
  it({ id: 'i14', name: 'Amaciante', category: 'Limpeza', unit: 'L', quantity: 2, lastPriceCents: 1699, lastStore: 'Mercado Bom Preço', lastBoughtLabel: '13 dez', purchaseCount: 2 }),
  it({ id: 'i15', name: 'Detergente', category: 'Limpeza', quantity: 3, status: 'in_cart' }),
  it({ id: 'i16', name: 'Vassoura', category: 'Casa e utilidades', addedBy: 'gabriel' }),
  it({ id: 'i17', name: 'Pegador de roupa', category: 'Casa e utilidades', unit: 'pct' }),
  it({ id: 'i18', name: 'Papel higiênico', category: 'Higiene e beleza', unit: 'pct', status: 'in_cart' }),
  it({ id: 'i19', name: 'Pão francês', category: 'Padaria', unit: 'un', quantity: 10 }),
  it({ id: 'i20', name: 'Água mineral', category: 'Bebidas', unit: 'L', quantity: 5, addedBy: 'gabriel' }),
  it({ id: 'i21', name: 'Protetor solar', category: 'Farmácia', listId: 'farmacia' }),
  it({ id: 'i22', name: 'Analgésico', category: 'Farmácia', listId: 'farmacia', addedBy: 'gabriel' }),
  it({ id: 'i23', name: 'Lâmpada', category: 'Casa e utilidades', listId: 'casa', quantity: 2, addedBy: 'gabriel' }),
];

/**
 * Simulated receipt extraction for v1 demo. The real flow (photo/QR ->
 * vision AI in an Edge Function -> this same review screen) is backend
 * phase. Totals reconcile exactly; nothing saves without confirmation.
 */
const seedReceipt: Receipt = {
  id: 'nf1',
  store: 'Mercado Bom Preço',
  dateLabel: 'hoje, 18:42',
  status: 'pending_review',
  items: [
    { name: 'Cenoura', quantity: 1, unit: 'kg', unitPriceCents: 689, totalCents: 689, match: 'listed', itemId: 'i1', confidence: 0.98 },
    { name: 'Creme de leite', quantity: 3, unit: 'un', unitPriceCents: 399, totalCents: 1197, match: 'listed', itemId: 'i8', confidence: 0.97 },
    { name: 'Amaciante', quantity: 2, unit: 'L', unitPriceCents: 1749, totalCents: 3498, match: 'listed', itemId: 'i14', confidence: 0.94 },
    { name: 'Batata', quantity: 2, unit: 'kg', unitPriceCents: 829, totalCents: 1658, match: 'listed', itemId: 'i2', confidence: 0.91 },
    { name: 'Chocolate meio amargo', quantity: 2, unit: 'un', unitPriceCents: 899, totalCents: 1798, match: 'offlist', confidence: 0.89 },
    { name: 'Vassoura', quantity: 1, unit: 'un', unitPriceCents: 0, totalCents: 0, match: 'notbought', itemId: 'i16', confidence: 1 },
  ],
  totalCents: 689 + 1197 + 3498 + 1658 + 1798,
};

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
  toggleSubtask: (reminderId: string, subtaskId: string) => void;
  addItem: (item: Partial<ShoppingItem> & { name: string; listId: string }) => string;
  updateItem: (id: string, patch: Partial<ShoppingItem>) => void;
  removeItem: (id: string) => void;
  confirmReceipt: (receiptId: string) => void;
}

const enqueue = (
  s: RitmoState, table: OutboxEntry['table'], op: OutboxEntry['op'], rowId: string, snapshot: unknown,
): Pick<RitmoState, 'outbox' | 'pendingSync'> => {
  if (!s.householdId) return { outbox: s.outbox, pendingSync: s.online ? s.pendingSync : s.pendingSync + 1 };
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
      reminders: seedReminders,
      lists: seedLists,
      items: seedItems,
      receipts: [seedReceipt],
      expenses: [
        { id: 'e1', description: 'Mercado Bom Preço', amountCents: 16420, dateLabel: '20 dez', category: 'mercado' },
        { id: 'e2', description: 'Atacadão', amountCents: 24860, dateLabel: '13 dez', category: 'mercado' },
      ],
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
    { name: 'ritmo-v1', storage: createJSONStorage(() => AsyncStorage), version: 2 },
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
