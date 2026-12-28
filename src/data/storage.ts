import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type { StateStorage } from 'zustand/middleware';

interface MMKVLike {
  getString: (key: string) => string | undefined;
  set: (key: string, value: string) => void;
  remove?: (key: string) => boolean | void;
  delete?: (key: string) => void;
}

const memoryFallback = new Map<string, string>();
let mmkvInstance: MMKVLike | null | undefined;

/**
 * Lazily initializes MMKV in native builds (Android/iOS).
 * Wrapped in try/catch so Expo Go (without native Nitro/MMKV modules)
 * falls back cleanly to AsyncStorage without crashing.
 */
function getMMKV(): MMKVLike | null {
  if (Platform.OS === 'web') return null;
  if (mmkvInstance !== undefined) return mmkvInstance;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react-native-mmkv') as {
      createMMKV?: (config?: { id?: string }) => MMKVLike;
      MMKV?: new (config?: { id?: string }) => MMKVLike;
    };

    if (typeof mod.createMMKV === 'function') {
      mmkvInstance = mod.createMMKV({ id: 'ritmo-storage' });
    } else if (typeof mod.MMKV === 'function') {
      mmkvInstance = new mod.MMKV({ id: 'ritmo-storage' });
    } else {
      mmkvInstance = null;
    }
  } catch {
    mmkvInstance = null;
  }

  return mmkvInstance;
}

function getWebStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Hybrid Zustand StateStorage:
 * - Web: window.localStorage (guarded against SSR/private mode)
 * - Native dev/prod builds: react-native-mmkv (synchronous JSI)
 * - Expo Go / fallback: @react-native-async-storage/async-storage
 */
export const ritmoStorage: StateStorage = {
  getItem: (name: string): string | null | Promise<string | null> => {
    if (Platform.OS === 'web') {
      const webStorage = getWebStorage();
      if (!webStorage) return memoryFallback.get(name) ?? null;
      try {
        return webStorage.getItem(name);
      } catch {
        return memoryFallback.get(name) ?? null;
      }
    }

    const mmkv = getMMKV();
    if (mmkv) {
      try {
        return mmkv.getString(name) ?? null;
      } catch {
        // Fall through to AsyncStorage if native call fails at runtime
      }
    }

    return AsyncStorage.getItem(name);
  },

  setItem: (name: string, value: string): void | Promise<void> => {
    if (Platform.OS === 'web') {
      const webStorage = getWebStorage();
      if (!webStorage) {
        memoryFallback.set(name, value);
        return;
      }
      try {
        webStorage.setItem(name, value);
      } catch {
        memoryFallback.set(name, value);
      }
      return;
    }

    const mmkv = getMMKV();
    if (mmkv) {
      try {
        mmkv.set(name, value);
        return;
      } catch {
        // Fall through to AsyncStorage
      }
    }

    return AsyncStorage.setItem(name, value);
  },

  removeItem: (name: string): void | Promise<void> => {
    if (Platform.OS === 'web') {
      const webStorage = getWebStorage();
      if (!webStorage) {
        memoryFallback.delete(name);
        return;
      }
      try {
        webStorage.removeItem(name);
      } catch {
        memoryFallback.delete(name);
      }
      return;
    }

    const mmkv = getMMKV();
    if (mmkv) {
      try {
        if (typeof mmkv.remove === 'function') mmkv.remove(name);
        else if (typeof mmkv.delete === 'function') mmkv.delete(name);
        return;
      } catch {
        // Fall through to AsyncStorage
      }
    }

    return AsyncStorage.removeItem(name);
  },
};
