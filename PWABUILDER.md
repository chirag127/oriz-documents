# Package Oriz Documents for the stores

One web app covers three folders on one domain: `/pdf/`, `/invoice/` and `/resume/`.
Both store packages start from the same Web App Manifest.

| Field | Value |
| --- | --- |
| Live URL | <https://oriz.in/pdf/> |
| Manifest | <https://oriz.in/pdf/manifest.webmanifest> |
| Manifest `id` and `start_url` | `/pdf/` |
| Manifest `scope` | `/` (so `/invoice/` and `/resume/` stay inside the app) |
| Icons | `/pdf/icons/pwa-192.png`, `/pdf/icons/pwa-512.png`, `/pdf/icons/pwa-512-maskable.png` |
| Android package id | `in.oriz.documents` |
| Digital Asset Links | <https://oriz.in/.well-known/assetlinks.json> |
| Service worker | `/_documents/sw.js`, scope `/` |

## Before you start

- The site must be live on `oriz.in`, not only on the workers.dev preview.
  Store tools fetch the manifest and icons from the real domain.
- The manifest scope is `/`. The service worker sends `Service-Worker-Allowed: /`
  (see `public/_headers`).
- Store text comes from `pnpm store:listing`, which writes `store/listing.md`.

## Android (Bubblewrap TWA)

1. Install Bubblewrap: `npm i -g @bubblewrap/cli`. It asks for a JDK and the Android SDK on first run.
2. In this repo run `bubblewrap build`. It reads `twa-manifest.json`.
   To start fresh instead, run `bubblewrap init --manifest https://oriz.in/pdf/manifest.webmanifest`.
3. Keep the signing key (`android.keystore`) outside Git. Back it up. Losing it blocks updates.
4. Get the SHA-256 fingerprint: `bubblewrap fingerprint list`, or `keytool -list -v -keystore android.keystore`.
   If Play App Signing is on, also add the fingerprint that Play Console shows.
5. Publish `https://oriz.in/.well-known/assetlinks.json` with package `in.oriz.documents` and those
   fingerprints. It lives on the root domain, so the main `oriz.in` site must serve it.
   Without it the app shows a browser address bar.
6. Upload `app-release-bundle.aab` to Play Console.

## Windows (PWABuilder MSIX)

1. Open <https://www.pwabuilder.com> and enter `https://oriz.in/pdf/`.
2. Check that the report finds the manifest, the service worker and all three icons.
3. Choose Package for stores, then Windows.
4. Enter the publisher values from Partner Center (Package ID, Publisher ID, Publisher display name).
5. Download the zip. Upload the `.msixbundle` to Partner Center.

## Common problems

- Wrong icon paths: all icons live under `/pdf/icons/`. The maskable icon needs a safe zone.
- Address bar in the Android app: `assetlinks.json` is missing or the fingerprint does not match.
- Pages outside the app: the scope must stay `/`. Do not narrow it to `/pdf/`.
