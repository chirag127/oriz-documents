'use client';

import { useEffect } from 'react';

const SW_URL = '/_documents/sw.js';

/** Registers the Serwist service worker in production builds. Renders nothing. */
export function SwRegister(): null {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register(SW_URL, { scope: '/' }).catch(() => {
      // Offline support is optional; the site works without a service worker.
    });
  }, []);
  return null;
}
