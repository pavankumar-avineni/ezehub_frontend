import { useEffect, useState } from 'react';

let count = 0;
const listeners = new Set();
let memoryState = [];

function emit(toasts) {
  memoryState = toasts;
  listeners.forEach((fn) => fn(memoryState));
}

function addToast({ title, description, variant = 'default', duration = 4000 }) {
  const id = String(++count);
  emit([...memoryState.slice(-4), { id, title, description, variant, duration, open: true }]);
  return id;
}

export function dismissToast(id) {
  emit(memoryState.filter((t) => t.id !== id));
}

export const toast = {
  show: (opts) => addToast(typeof opts === 'string' ? { title: opts } : opts),
  success: (title, description) => addToast({ title, description, variant: 'success' }),
  error: (title, description) => addToast({ title, description, variant: 'error', duration: 5500 }),
  warning: (title, description) => addToast({ title, description, variant: 'warning', duration: 4800 }),
  info: (title, description) => addToast({ title, description, variant: 'info' }),
};

export function useToasts() {
  const [toasts, setToasts] = useState(memoryState);
  useEffect(() => {
    listeners.add(setToasts);
    return () => listeners.delete(setToasts);
  }, []);
  return { toasts, toast, dismiss: dismissToast };
}
