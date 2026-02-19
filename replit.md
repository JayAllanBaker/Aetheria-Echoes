# Aetheria: Echoes of the Void

## Overview

Aetheria is a cinematic sci-fi fantasy roguelite game built as a web-playable vertical slice. Players survive "the void," upgrade their Echoes (characters), and rebuild the Bastion (a persistent upgrade hub). The app uses a hybrid architecture: React for menus and meta screens, Phaser 3 for real-time action gameplay, and an Express backend with PostgreSQL for persistence. The project is designed to be wrapped as a native iOS app via Capacitor for TestFlight distribution.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend (client/)

- **Framework**: React with TypeScript, using Vite as the build tool
- **Routing**: Wouter (lightweight client-side router)
- **State Management**: Zustand (`client/src/store/gameStore.ts`) manages all game state including player data, screen navigation, character selection, currency, upgrades, and run data
- **Game Engine**: Phaser 3 embedded in a React component (`client/src/components/game/PhaserGame.tsx`). The Phaser game runs in a `<div id="phaser-game">` with arcade physics and no gravity (top-down/space style). Scenes are in `client/src/game/scenes/`
- **UI Components**: shadcn/ui (new-york style) with Radix UI primitives, styled with Tailwind CSS v4. Components live in `client/src/components/ui/`
- **Audio**: Howler.js via `client/src/game/audio.ts` (sounds are defined but playback is commented out pending actual audio assets)
- **Animations**: Framer Motion for UI transitions
- **Styling**: Custom dark "Void Palette" theme with deep purple backgrounds, cyan primary, gold secondary, and magenta destructive colors. Fonts: Cinzel, Exo 2, Orbitron, Rajdhani
- **Data Fetching**: TanStack React Query with a custom `apiRequest` helper

### Backend (server/)

- **Framework**: Express.js on Node with TypeScript
- **Entry Point**: `server/index.ts` creates an HTTP server, registers API routes, and serves the built client in production or uses Vite dev middleware in development
- **API Routes** (`server/routes.ts`):
  - `GET /api/player` — Get or create a default player
  - `PATCH /api/player/:id` — Update player stats/progression
  - `POST /api/runs` — Save a completed run and update player stats
  - `GET /api/runs/:playerId` — Get run history for a player
- **Storage Layer** (`server/storage.ts`): `DatabaseStorage` class implementing `IStorage` interface, using Drizzle ORM queries

### Database

- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Schema** (`shared/schema.ts`):
  - `players` table: id (UUID), name, aether (currency), shards (currency), unlockedCharacters (text array), bastionUpgrades (JSONB), totalRuns, bestTime, totalKills, createdAt
  - `runs` table: id (UUID), playerId (FK to players), characterUsed, timeSurvived, enemiesKilled, levelReached, aetherEarned, shardsEarned, completedAt
- **Validation**: Zod schemas generated via `drizzle-zod`
- **Migrations**: Run via `drizzle-kit push` (config in `drizzle.config.ts`)
- **Connection**: `server/db.ts` uses `pg.Pool` with `DATABASE_URL` environment variable

### Mobile Deployment

- **Capacitor** is configured (`capacitor.config.ts`) to wrap the web app for iOS
  - App ID: `com.replit.aetheria`
  - Web directory: `dist/public`
  - Splash screen configured with void-dark background (#05040a)

### Build System

- **Client**: Vite builds to `dist/public/`
- **Server**: esbuild bundles server to `dist/index.cjs` with selective dependency bundling (allowlist in `script/build.ts` for commonly used packages to reduce cold start times)
- **Dev**: `tsx server/index.ts` with Vite dev middleware for HMR
- **Production**: `node dist/index.cjs` serves static files with SPA fallback

### Key Design Patterns

- **Shared types**: The `shared/` directory contains schema definitions used by both client and server
- **Screen-based navigation**: The game uses a state-driven screen system (boot → menu → loadout → game → upgrade → results → bastion) managed in Zustand rather than URL routing
- **Game-UI bridge**: The Phaser game and React UI communicate via window events (e.g., `window.dispatchEvent(new Event('game-action-dash'))`)

## External Dependencies

- **PostgreSQL**: Required. Connected via `DATABASE_URL` environment variable. Used for all persistent data (player profiles, run history)
- **Google Fonts**: Cinzel, Exo 2, Orbitron, Rajdhani loaded via Google Fonts CDN
- **No authentication**: Currently uses a single default player model (no auth system implemented)
- **No external APIs**: The game is self-contained with no third-party game services or analytics integrations yet
- **Audio assets**: Expected at `/assets/audio/` (click.mp3, hover.mp3, shoot.mp3, hit.mp3, levelup.mp3, menu_theme.mp3, game_theme.mp3) but not yet present — playback is commented out