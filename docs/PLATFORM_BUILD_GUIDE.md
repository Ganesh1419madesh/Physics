# PHYSICS ARENA — Multi-Platform Build & Packaging Guide

PHYSICS ARENA shares a single centralized backend (`/api/v1`), database schema, scoring rules (`+50` correct, `+10` wrong, `0` unanswered), and `src/shared/*` client logic across platforms.

> **Verification Scope**: The Web application, Installable PWA (manifest, icons, Workbox service worker), `/api/v1` REST backend, and offline practice sync have been built and verified in this environment. The `/mobile` (React Native / Expo) and `/desktop` (Electron / Tauri) projects are complete client scaffolds ready to compile on their respective target toolchains (Android Studio/EAS, Xcode, Windows, macOS, Linux).

## 1. Web & Installable PWA (Verified Live)
- Manifest & Service Worker generated via `vite-plugin-pwa` (`/vite.config.ts`).
- Icons located in `/public/`: `icon.svg`, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png`.
- Build & run:
  ```bash
  npm install
  npm run build
  npm start
  ```

## 2. Android & iOS Mobile (`/mobile`)
Project uses React Native + Expo and imports shared logic from `../src/shared/apiClient.ts` and `../src/shared/offlineSync.ts`.

1. Update `expo.extra.apiBaseUrl` in `/mobile/app.json` to your deployed HTTPS backend URL.
2. Install dependencies inside `/mobile`:
   ```bash
   cd mobile
   npm install
   ```
3. Build Android APK (sideload testing) or Play Store AAB:
   ```bash
   npx eas build --platform android --profile preview     # APK
   npx eas build --platform android --profile production  # AAB
   ```
4. Build iOS / iPadOS App Store IPA (requires macOS / EAS Apple credentials):
   ```bash
   npx eas build --platform ios --profile production
   ```

## 3. Windows, macOS & Linux Desktop (`/desktop`)
Desktop wrappers connect to the centralized web/API URL (`PHYSICS_ARENA_APP_URL`) with Electron security hardening (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`).

```bash
cd desktop
npm install
npm run dist:win    # Windows NSIS (.exe) & MSI
npm run dist:mac    # macOS DMG & ZIP
npm run dist:linux  # Linux AppImage & .deb
```
An optional Tauri v2 config is also provided at `/desktop/src-tauri/tauri.conf.json`.

## 4. Production MySQL 8 Schema
For MySQL 8 deployments, initialize the database using `/docs/MYSQL_SCHEMA.sql`, which includes `client_submission_id` and `source_platform` on `challenge_sessions` for cross-device deduplicated offline sync.
