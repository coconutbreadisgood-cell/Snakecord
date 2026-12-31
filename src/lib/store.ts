import { useEffect, useState } from 'react';

/** A tiny observable value, for UI state that does not belong in Redux. */
export function createValue<T>(initial: T) {
  let value = initial;
  let listeners: ((v: T) => void)[] = [];
  const subscribe = (listener: (v: T) => void) => {
    listeners.push(listener);
    return () => {
      listeners = listeners.filter(l => l !== listener);
    };
  };
  return {
    get: () => value,
    set: (next: Partial<T>) => {
      value = { ...(value as any), ...(next as any) };
      listeners.forEach(l => l(value));
    },
    useValue: (): T => {
      const [current, setCurrent] = useState(value);
      useEffect(() => {
        const off = subscribe(setCurrent);
        setCurrent(value);
        return off;
      }, []);
      return current;
    }
  };
}

export const load = (key: string, fallback: any) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
};

export const save = (key: string, value: any) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.log(e);
  }
};

export const ui = createValue({ settingsOpen: false, musicOpen: false });
