# For Sale — Mid-Century Real Estate Auction

A web adaptation of the two-phase real estate bidding and bluffing card game, built via the **Game Factory** pipeline.

- **Live Game:** https://for-sale.carpediem007.workers.dev
- **Game Factory Directory:** https://jengames.com/factory/

## Highlights
- **Hybrid Play:** Jump right into **Solo vs. Smart Personality AI Bots** or **Host a Multi-Device Party Room** with a 4-letter Room Code and locally generated SVG QR code.
- **Authentic Two-Phase Loop:** Open ascending property auctions (with exact half-bid-back Pass refund previews) followed by simultaneous sealed-bid selling for currency checks (`$0` and `$2K–$15K`).
- **30 Illustrated Mid-Century Property Cards:** Bespoke inline SVG architectural artwork and satirical realtor blurbs from `#1 Soggy Cardboard Box` to `#30 Orbital Space Penthouse`.
- **Classic & Quick Blitz Modes:** Plus optional `Hide Balances` and `Hot Market` bonus toggles, procedural Web Audio SFX, and rate-limited party heckle stickers.

## Stack
- **Frontend:** React 19, TypeScript, Vite, `qrcode-generator`
- **Multiplayer Realtime:** Cloudflare Workers + Durable Objects (`GameRoom`) WebSockets & Alarms

## Pipeline Artifacts
All Game Factory planning, Codex design critique, final build spec, live QA reports, and release notes are archived under `docs/game-factory/`.
