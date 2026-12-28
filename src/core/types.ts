export type PersonId = 'gabriel' | 'ana';
export type Assignee = PersonId | 'both';

export interface Subtask { id: string; title: string; done: boolean }

export interface Reminder {
  id: string;
  kind: 'task' | 'event';
  title: string;
  note?: string;
  assignee: Assignee;
  /** YYYY-MM-DD or null (sem hora / sem data) */
  date: string | null;
  time?: string; // HH:mm
  remindBefore?: string;
  repeat?: string;
  place?: string;
  listName?: string;
  subtasks: Subtask[];
  status: 'open' | 'done';
  createdBy: PersonId;
  createdLabel: string;
  completedBy?: PersonId;
  completedLabel?: string;
}

export interface ShoppingList { id: string; name: string }

export interface ShoppingItem {
  id: string;
  listId: string;
  productId?: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  note?: string;
  status: 'missing' | 'in_cart' | 'bought';
  addedBy: PersonId;
  lastPriceCents?: number;
  lastStore?: string;
  lastBoughtLabel?: string;
  purchaseCount: number;
}

export interface ReceiptItem {
  name: string;
  quantity: number;
  unit: string;
  unitPriceCents: number;
  totalCents: number;
  match: 'listed' | 'offlist' | 'notbought';
  itemId?: string;
  confidence: number;
}

export interface Receipt {
  id: string;
  store: string;
  dateLabel: string;
  totalCents: number;
  status: 'pending_review' | 'confirmed';
  items: ReceiptItem[];
}

export interface Expense {
  id: string;
  description: string;
  amountCents: number;
  dateLabel: string;
  category: string;
}

export type TabId = 'hoje' | 'lembretes' | 'compras' | 'mais';
export type Route =
  | { name: 'tabs' }
  | { name: 'calendario' }
  | { name: 'mercado'; listId: string }
  | { name: 'nota'; receiptId: string }
  | { name: 'busca' }
  | { name: 'resumo' }
  | { name: 'modulo'; moduleId: string };

export const people: Record<PersonId, { name: string; initial: string; color: string }> = {
  gabriel: { name: 'Gabriel', initial: 'G', color: '#3A3A3C' },
  ana: { name: 'Ana', initial: 'A', color: '#A8A29A' },
};

export const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const addDays = (base: Date, n: number) => {
  const d = new Date(base);
  d.setDate(d.getDate() + n);
  return d;
};

export const uid = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

export const isUuid = (v: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
