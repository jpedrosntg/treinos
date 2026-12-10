import { create } from 'zustand';

export type ToastType = 'info' | 'success' | 'warning' | 'error';

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'primary' | 'danger' | 'warning';
}

interface PendingConfirm {
  options: ConfirmOptions;
  resolve: (value: boolean) => void;
}

interface UIState {
  toasts: ToastItem[];
  pendingConfirm: PendingConfirm | null;
  toast: (message: string, type?: ToastType) => void;
  dismissToast: (id: string) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  resolveConfirm: (result: boolean) => void;
}

export const useUIStore = create<UIState>((set, get) => ({
  toasts: [],
  pendingConfirm: null,

  toast: (message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, type }] }));
    window.setTimeout(() => {
      get().dismissToast(id);
    }, type === 'error' ? 5200 : 3600);
  },

  dismissToast: (id) => {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },

  confirm: (options) =>
    new Promise<boolean>((resolve) => {
      set({ pendingConfirm: { options, resolve } });
    }),

  resolveConfirm: (result) => {
    const cur = get().pendingConfirm;
    set({ pendingConfirm: null });
    cur?.resolve(result);
  },
}));
