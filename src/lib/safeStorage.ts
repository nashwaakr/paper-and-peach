import type { StateStorage } from 'zustand/middleware';

/** localStorage yang tidak melempar error saat penuh / diblokir (mis. mode privat). */
export const safeStorage: StateStorage = {
  getItem: (name) => {
    try { return window.localStorage.getItem(name); } catch { return null; }
  },
  setItem: (name, value) => {
    try { window.localStorage.setItem(name, value); } catch { /* penyimpanan penuh: abaikan */ }
  },
  removeItem: (name) => {
    try { window.localStorage.removeItem(name); } catch { /* abaikan */ }
  },
};
