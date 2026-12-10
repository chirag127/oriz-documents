'use client';

import { type Dispatch, type SetStateAction, useEffect, useRef, useState } from 'react';

export interface PersistentStateOptions<T> {
  /** Optional validator/normalizer for parsed localStorage data. Return null to reject. */
  readonly validate?: (value: unknown) => T | null;
  /** Optional fallback initializer used after mount when no valid value is stored. */
  readonly onEmpty?: () => T;
}

/**
 * localStorage-backed state that stays SSR-safe by reading storage only after mount.
 */
export function usePersistentState<T>(
  key: string,
  initial: T | (() => T),
  options?: PersistentStateOptions<T>,
): [T, Dispatch<SetStateAction<T>>, boolean] {
  const [value, setValue] = useState<T>(initial);
  const [loaded, setLoaded] = useState(false);
  const firstWrite = useRef(true);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    let restored = false;
    try {
      const raw = localStorage.getItem(key);
      if (raw != null) {
        const parsed: unknown = JSON.parse(raw);
        const validate = optionsRef.current?.validate;
        if (validate) {
          const valid = validate(parsed);
          if (valid !== null) {
            setValue(valid);
            restored = true;
          }
        } else {
          setValue(parsed as T);
          restored = true;
        }
      }
    } catch {
      // Ignore corrupt storage or restricted browser environments.
    }
    if (!restored && optionsRef.current?.onEmpty) {
      setValue(optionsRef.current.onEmpty());
    }
    setLoaded(true);
  }, [key]);

  useEffect(() => {
    if (firstWrite.current) {
      firstWrite.current = false;
      return;
    }
    if (!loaded) return;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors or private-browsing restrictions.
    }
  }, [key, value, loaded]);

  return [value, setValue, loaded];
}
