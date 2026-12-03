# Stunt Cannon

**Stunt Cannon** is a fast, juicy, cartoon HTML5 arcade launcher built with Phaser 3, TypeScript, and Vite.

## Run Locally
```bash
npm install
npm run dev
```

## Build & Size Check
```bash
npm run build -- --platform all
```
Generates `dist/{none,poki,crazygames}` and `zips/stunt-cannon-{none,poki,crazygames}.zip`, verifying:
- First download <= 5 MB
- Total build <= 8 MB
- <= 1,500 files, lowercase paths

## Test & Balance
```bash
npm run typecheck
npm run lint
npm test
npm run bot-sim
npm run test:e2e
```

## Portal Submission Guide

### Poki
- Upload `zips/stunt-cannon-poki.zip`.
- Verify `PokiSDK` script tag in `index.html` for Poki hosting if required by your Poki dashboard (`TODO: verify against current SDK docs`).
- Required assets: 16:9 icon (1920x1080), 1:1 icon (512x512), 4+ gameplay screenshots from `docs/screenshots/`.

### CrazyGames
- Upload `zips/stunt-cannon-crazygames.zip`.
- Verify CrazyGames SDK v2/v3 script tag and `CrazyGames.SDK.init()` against current CrazyGames docs (`TODO: verify against current SDK docs`).
- Required assets: Landscape thumbnail (1920x1080), Portrait thumbnail (1080x1920), 4+ screenshots from `docs/screenshots/`.

