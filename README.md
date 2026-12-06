# DevCollab

DevCollab is a full-stack platform for developers to post project ideas and find collaborators.

## Workspace structure

- `client/` - Next.js 15 App Router frontend with Tailwind CSS and reusable UI components.
- `server/` - Express.js backend with TypeScript, JWT authentication scaffolding, MongoDB connection, and feature-based controllers/services.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create environment files:
   - `client/.env.local` from `client/.env.local.example`
   - `server/.env` from `server/.env.example`
3. Start the frontend and backend separately:
   ```bash
   npm run dev:client
   npm run dev:server
   ```

## Scripts

- `npm run dev:client` - start Next.js development server
- `npm run dev:server` - start Express development server
- `npm run build:client` - build frontend
- `npm run build:server` - build backend
- `npm run lint:client` - lint frontend
- `npm run lint:server` - lint backend
