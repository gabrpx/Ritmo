import { Bell, Dumbbell, House, ShoppingBasket, Wallet } from 'lucide-react-native';
import React from 'react';
import { AcademiaScreen } from './academia/AcademiaScreen';
import { ComprasScreen } from './compras/ComprasScreen';
import { FinanceiroScreen } from './financeiro/FinanceiroScreen';
import { HojeScreen } from './hoje/HojeScreen';
import { LembretesScreen } from './lembretes/LembretesScreen';

/**
 * Module registry — the modular chassis of Ritmo.
 *
 * A module is a self-contained sector (screen + optional tab + metadata).
 * To add a new sector (e.g. "Viagens", "Pet", "Estudos"):
 *   1. Create src/modules/<nome>/<Nome>Screen.tsx
 *   2. Add one entry below with id, title, icon, description and Screen.
 *   3. If it deserves a tab, set `tab` — the tab bar rebuilds from here.
 *   4. Persisted enable/disable state lives in the store (modulesEnabled),
 *      toggled from the Mais tab. Disabled modules unmount cleanly.
 * Data/actions for the module go in src/data/store.ts behind the same
 * repository boundary; shared UI/motion comes from src/core.
 */
export interface RitmoModule {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  /** Tab slot when enabled; modules without a tab open from Mais. */
  tab?: 'hoje' | 'lembretes' | 'compras';
  /** Core modules cannot be disabled. */
  core?: boolean;
  Screen: React.ComponentType;
}

export const modules: RitmoModule[] = [
  {
    id: 'hoje', title: 'Hoje', description: 'O dia de vocês em uma tela',
    icon: House, tab: 'hoje', core: true, Screen: HojeScreen,
  },
  {
    id: 'lembretes', title: 'Lembretes', description: 'Tarefas, compromissos e calendário',
    icon: Bell, tab: 'lembretes', core: true, Screen: LembretesScreen,
  },
  {
    id: 'compras', title: 'Compras', description: 'Lista viva, modo mercado e nota fiscal',
    icon: ShoppingBasket, tab: 'compras', core: true, Screen: ComprasScreen,
  },
  {
    id: 'financeiro', title: 'Financeiro', description: 'Conta conjunta, privadas, cartão e parcelas',
    icon: Wallet, Screen: FinanceiroScreen,
  },
  {
    id: 'academia', title: 'Academia', description: 'Treino, alimentação e corpo 3D',
    icon: Dumbbell, Screen: AcademiaScreen,
  },
];

export const moduleById = (id: string) => modules.find((m) => m.id === id);
