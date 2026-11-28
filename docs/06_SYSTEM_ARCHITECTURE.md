# 06 System Architecture

## Proposed stack
React/Vite/TypeScript, Tailwind, shadcn/ui, Lucide, Recharts, Zustand, React Hook Form/Zod, Decimal.js, Dexie/IndexedDB, Firebase Auth/Firestore/Functions, Secret Manager, Vite PWA, Vitest/Playwright. Pre-render public pages. Validate dependency compatibility and size before adoption.
## Boundaries
src/components, layouts, pages, features, core/calculations, core/validation, core/migration, services, stores, hooks, styles; public/icons; functions; tests. Pure financial engine independent of UI/storage. Repository interfaces for local and cloud data. Provider adapters for market data, payments and AI. Lazy-load XLSX, reports and advanced charts. Server validates entitlements and ownership. Public pages contain no personal data. Offline service worker caches static assets, not authenticated responses. Separate dev/staging/prod Firebase projects. No Docker/VPS initially.
