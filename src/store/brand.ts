import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { type Brand, EMPTY_BRAND } from '../lib/brand';
import { kvStorage } from './db';

interface BrandStore {
  brand: Brand;
  update: (patch: Partial<Brand>) => void;
  replace: (brand: Brand) => void;
}

export const useBrand = create<BrandStore>()(
  persist(
    (set, get) => ({
      brand: EMPTY_BRAND,
      update: (patch) => set({ brand: { ...get().brand, ...patch } }),
      replace: (brand) => set({ brand: { ...EMPTY_BRAND, ...brand } }),
    }),
    {
      name: 'brand',
      version: 1,
      storage: createJSONStorage(() => kvStorage),
      merge: (persisted, current) => ({
        ...current,
        brand: { ...EMPTY_BRAND, ...((persisted as Partial<BrandStore>)?.brand ?? {}) },
      }),
    },
  ),
);
