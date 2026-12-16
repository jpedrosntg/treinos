import { create } from 'zustand';

export type ToastType = 'info' | 'success' | 'warning' | 'error';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
  action?: ToastAction;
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
  toast: (message: string, type?: ToastType, action?: ToastAction) => void;
  dismissToast: (id: string) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  resolveConfirm: (result: boolean) => void;
}

export const useUIStore = create<UIState>((set, get) => ({
  toasts: [],
  pendingConfirm: null,

  toast: (message, type = 'info', action) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    // Máximo 1 toast por vez para nunca empilhar sobre o header ou gerar ruído
    set({ toasts: [{ id, message, type, action }] });
    const durationMs = type === 'error' ? 4500 : action ? 3200 : 2700;
    window.setTimeout(() => {
      get().dismissToast(id);
    }, durationMs);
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
