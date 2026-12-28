import { AppState } from 'react-native';
import { Expense, Receipt, Reminder, ShoppingItem, isUuid } from '../core/types';
import { OutboxEntry, useRitmo } from '../data/store';
import { RENDER_URL, getSupabase } from './supabase';

/**
 * Polling sync engine (user chose polling over realtime sockets):
 * push outbox -> pull changes since watermark, every 15s while the app is
 * active, on foreground, and on manual "Sincronizar agora".
 * Idempotent: client UUIDs + upsert on primary key; replay never duplicates.
 * Conflict: last-write-wins per row by server updated_at/version; rows with
 * a pending outbox entry are protected from pull overwrite (store.applyRemote).
 * Seed/demo rows have non-UUID ids and are never pushed.
 */
export const POLL_INTERVAL_MS = 15_000;

let timer: ReturnType<typeof setInterval> | null = null;
let inFlight = false;

function rowFor(entry: OutboxEntry, householdId: string, userId: string): Record<string, unknown> | null {
  if (!isUuid(entry.rowId)) return null;
  const base = { id: entry.rowId, household_id: householdId, payload: entry.snapshot };
  if (entry.table === 'reminders') {
    const r = entry.snapshot as Reminder;
    return {
      ...base, kind: r.kind, title: r.title, note: r.note ?? null,
      assignee_label: r.assignee, due_date: r.date, due_time: r.time ?? null,
      remind_before: r.remindBefore ?? null, recurrence_rule: r.repeat ?? null,
      place: r.place ?? null, list_name: r.listName ?? null, status: r.status,
      created_by: userId,
      deleted_at: entry.op === 'delete' ? new Date().toISOString() : null,
    };
  }
  if (entry.table === 'shopping_items') {
    const i = entry.snapshot as ShoppingItem;
    return {
      ...base, list_key: i.listId, product_id: i.productId ?? null, custom_name: i.name,
      category: i.category, quantity: i.quantity, unit: i.unit, note: i.note ?? null,
      status: i.status, added_by: userId, added_by_label: i.addedBy,
      deleted_at: entry.op === 'delete' ? new Date().toISOString() : null,
    };
  }
  if (entry.table === 'receipts') {
    const r = entry.snapshot as Receipt;
    return {
      ...base, store_name: r.store, total_cents: r.totalCents, status: r.status,
      confirmed_by: r.status === 'confirmed' ? userId : null,
      confirmed_at: r.status === 'confirmed' ? new Date().toISOString() : null,
      created_by: userId,
    };
  }
  const e = entry.snapshot as Expense;
  return {
    ...base, description: e.description, amount_cents: e.amountCents,
    category: e.category, visibility: 'shared', created_by: userId,
  };
}

async function pushOutbox(): Promise<void> {
  const supabase = getSupabase()!;
  const { outbox, householdId, backendUser, dropOutbox } = useRitmo.getState();
  if (!householdId || !backendUser || outbox.length === 0) return;
  const done: string[] = [];
  for (const entry of outbox) {
    const row = rowFor(entry, householdId, backendUser.id);
    if (!row) { done.push(entry.id); continue; } // seed/demo row: drop silently
    const { error } = await supabase.from(entry.table).upsert(row, { onConflict: 'id' });
    if (error) throw error;
    done.push(entry.id);
  }
  dropOutbox(done);
}

async function pullChanges(): Promise<void> {
  const supabase = getSupabase()!;
  const state = useRitmo.getState();
  if (!state.householdId) return;
  const since = state.lastSyncedAt ?? '1970-01-01T00:00:00Z';
  let watermark = since;
  const payloads = async (table: string) => {
    const { data, error } = await supabase
      .from(table).select('payload, deleted_at, updated_at')
      .eq('household_id', state.householdId!)
      .gt('updated_at', since).order('updated_at', { ascending: true }).limit(500);
    if (error) throw error;
    const alive: unknown[] = []; const deleted: string[] = [];
    for (const row of data ?? []) {
      if (row.updated_at > watermark) watermark = row.updated_at;
      const payload = row.payload as { id?: string };
      if (row.deleted_at && payload?.id) deleted.push(payload.id);
      else if (payload?.id) alive.push(payload);
    }
    return { alive, deleted };
  };
  const [reminders, items, receipts, expenses] = await Promise.all([
    payloads('reminders'), payloads('shopping_items'), payloads('receipts'), payloads('expenses'),
  ]);
  state.applyRemote({
    reminders: reminders.alive as Reminder[],
    items: items.alive as ShoppingItem[],
    receipts: receipts.alive as Receipt[],
    expenses: expenses.alive as Expense[],
    deletedReminderIds: reminders.deleted,
    deletedItemIds: items.deleted,
  });
  state.setSyncState({ lastSyncedAt: watermark });
}

export async function syncNow(): Promise<boolean> {
  const supabase = getSupabase();
  const state = useRitmo.getState();
  if (!supabase || !state.householdId || inFlight) return false;
  if (!state.online) return false; // manual offline simulation in Mais
  inFlight = true;
  state.setSyncState({ syncStatus: 'syncing', syncError: null });
  try {
    await pushOutbox();
    await pullChanges();
    if (RENDER_URL) {
      // Keepalive/status ping to the Render service; failure never blocks sync.
      fetch(`${RENDER_URL}/health`).catch(() => undefined);
    }
    useRitmo.getState().setSyncState({ syncStatus: 'idle', syncError: null });
    return true;
  } catch (err) {
    useRitmo.getState().setSyncState({
      syncStatus: 'error',
      syncError: err instanceof Error ? err.message : 'Falha de sincronização',
    });
    return false;
  } finally {
    inFlight = false;
  }
}

export function startPolling() {
  if (timer) return;
  timer = setInterval(() => {
    if (AppState.currentState === 'active') void syncNow();
  }, POLL_INTERVAL_MS);
  AppState.addEventListener('change', (next) => {
    if (next === 'active') void syncNow();
  });
}

export function stopPolling() {
  if (timer) clearInterval(timer);
  timer = null;
}
