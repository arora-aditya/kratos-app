# Kratos App

Desktop client for **Kratos**, a local-first AI file watcher and organizer built with **Electron**, **Next.js**, **React**, and **TypeScript**.

> **Project Context (Mid-2025):** Built in mid-2025 as the desktop frontend for the [`arora-aditya/kratos`](https://github.com/arora-aditya/kratos) FastAPI + DSPy backend during the **DSPy 2.6 / GPT-4.1** structured-LLM era.

## Overview

Kratos App runs on your local machine to watch a user-selected directory in real time, compute file hashes and metadata inside the Electron main process, and synchronize directory trees and file updates with the local Kratos backend service.

### Key Capabilities

- **Recursive directory watching (`chokidar`)** with debounced, batched change events dispatched over Electron IPC.
- **Directory tree UI** rendered in Next.js + Tailwind CSS with Storybook component previews.
- **Incremental file sync** coordinating directory creation, hash checks, and file metadata sync against the Kratos FastAPI backend.
- **Local-only desktop scope**: designed exclusively for single-user local desktop usage paired with a local backend (`http://localhost:8000` by default).

## Architecture & Security Posture

- `backend/` — Electron main process (`main.ts`) and context-isolated preload bridge (`preload.ts`).
  - Browser windows explicitly enforce `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`, and `webSecurity: true`.
  - Window popups are denied (`setWindowOpenHandler`) and navigations are restricted via a `will-navigate` allowlist.
  - Filesystem IPC handlers (`file:generateHash`, `file:getStats`, `file:sync`) resolve symlinks and strictly scope access inside the active watched directory.
  - Event subscriptions (`onFileChangesBatch`, `onDirectoryScanComplete`) return explicit unsubscribe functions to prevent listener leaks.
- `frontend/` — Next.js App Router renderer, Tailwind CSS styling, file tree component, and sync coordinator talking to the Kratos backend API.
- `stories/` — Storybook stories for isolated UI and sync-coordinator development.

## Getting Started

### Prerequisites

- **Node.js** 20.x (with Corepack / Yarn 4)
- The companion [**Kratos Backend**](https://github.com/arora-aditya/kratos) running locally (default: `http://localhost:8000`)

### Install Dependencies

```bash
corepack enable
yarn install
```

### Run in Development Mode

Start the Kratos FastAPI backend first, then launch the Next.js dev server and Electron shell together:

```bash
yarn start
```

To point the renderer at a custom backend URL instead of `http://localhost:8000`, set:

```bash
NEXT_PUBLIC_API_URL=http://localhost:8000 yarn start
```

### Useful Scripts

| Script | Description |
| --- | --- |
| `yarn start` | Starts the Next.js dev server and Electron desktop app |
| `yarn frontend:dev` | Runs the Next.js frontend dev server on `http://localhost:3000` |
| `yarn frontend:build` | Builds the static Next.js export into `frontend/build/` |
| `yarn backend:build` | Compiles Electron main/preload TypeScript into `backend/build/` |
| `yarn lint` | Runs Prettier check plus ESLint on `backend/` and `frontend/` |
| `yarn lint:fix` | Formats files in-place with Prettier |
| `yarn storybook` | Starts Storybook on `http://localhost:6006` |
| `yarn build` | Builds frontend, backend, and packages the Electron app |

## License

Released under the [MIT License](LICENSE.md).

Originally scaffolded from [DarkGuy10/NextJS-Electron-Boilerplate](https://github.com/DarkGuy10/NextJS-Electron-Boilerplate) (MIT).
