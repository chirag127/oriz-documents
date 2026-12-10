/// <reference lib="webworker" />
// Serwist service worker. @serwist/next injects the precache list into self.__SW_MANIFEST at build time
// and writes the result to public/_documents/sw.js (next.config.mjs). It is registered with scope '/'
// (components/shell/SwRegister.tsx); public/_headers sends Service-Worker-Allowed: / for it.
import { defaultCache } from '@serwist/next/worker';
import type { PrecacheEntry, SerwistGlobalConfig } from 'serwist';
import { Serwist } from 'serwist';

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: false,
  runtimeCaching: defaultCache,
});

serwist.addEventListeners();
