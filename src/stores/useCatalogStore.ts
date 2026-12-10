import { create } from 'zustand';
import type { CatalogExercise } from '../types';
import { normNome } from '../utils/format';
import {
  batchImportCatalog,
  deleteCatalogExercise,
  fetchCatalog,
  saveCatalogExercise,
} from '../services/firebase';
import { MOCK_CATALOG } from '../data/mockData';
import { useAuthStore } from './useAuthStore';

interface CatalogState {
  items: CatalogExercise[];
  loading: boolean;
  setItems: (items: CatalogExercise[]) => void;
  loadCatalog: () => Promise<void>;
  findByName: (name: string) => CatalogExercise | null;
  saveItem: (
    ex: Omit<CatalogExercise, 'id' | 'atualizado'>,
    id?: string | null
  ) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
  importItems: (
    items: { id: string | null; ex: Omit<CatalogExercise, 'id' | 'atualizado'> }[]
  ) => Promise<void>;
}

export const useCatalogStore = create<CatalogState>((set, get) => ({
  items: [],
  loading: false,

  setItems: (items) => set({ items }),

  loadCatalog: async () => {
    if (useAuthStore.getState().isDemoMode) {
      set({ items: MOCK_CATALOG, loading: false });
      return;
    }
    set({ loading: true });
    try {
      const list = await fetchCatalog();
      set({ items: list, loading: false });
    } catch (e) {
      console.warn('Catálogo:', e);
      set({ loading: false });
    }
  },

  findByName: (name) => {
    const k = normNome(name);
    if (!k) return null;
    return get().items.find((c) => normNome(c.nome) === k) || null;
  },

  saveItem: async (ex, id = null) => {
    const { isAdmin, isDemoMode } = useAuthStore.getState();
    if (!isAdmin) throw new Error('Apenas o administrador pode editar o catálogo.');

    if (isDemoMode) {
      const list = [...get().items];
      const nextId = id || `demo-cat-${Date.now()}`;
      const idx = list.findIndex((x) => x.id === nextId);
      const item: CatalogExercise = { id: nextId, ...ex, atualizado: Date.now() };
      if (idx >= 0) list[idx] = item;
      else list.push(item);
      list.sort((a, b) => a.nome.localeCompare(b.nome));
      set({ items: list });
      return;
    }

    await saveCatalogExercise(ex, id);
    await get().loadCatalog();
  },

  deleteItem: async (id) => {
    const { isAdmin, isDemoMode } = useAuthStore.getState();
    if (!isAdmin) throw new Error('Apenas o administrador pode editar o catálogo.');

    if (isDemoMode) {
      set((s) => ({ items: s.items.filter((x) => x.id !== id) }));
      return;
    }

    await deleteCatalogExercise(id);
    await get().loadCatalog();
  },

  importItems: async (items) => {
    const { isAdmin, isDemoMode } = useAuthStore.getState();
    if (!isAdmin) throw new Error('Apenas o administrador pode editar o catálogo.');

    if (isDemoMode) {
      const map = new Map(get().items.map((x) => [x.id, x]));
      items.forEach(({ id, ex }, idx) => {
        const key = id || `demo-imp-${Date.now()}-${idx}`;
        map.set(key, { id: key, ...ex, atualizado: Date.now() });
      });
      const next = [...map.values()].sort((a, b) => a.nome.localeCompare(b.nome));
      set({ items: next });
      return;
    }

    try {
      await batchImportCatalog(items);
    } finally {
      await get().loadCatalog().catch(() => {});
    }
  },
}));
