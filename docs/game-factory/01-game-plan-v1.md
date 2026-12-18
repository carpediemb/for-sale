# For Sale — Game Plan v1

## Game Overview
- **Slug:** `for-sale`
- **Genre / Category:** `Party` (Real Estate Bidding & Bluffing Card Game)
- **Elevator Pitch:** Step onto a lively mid-century auction floor in **For Sale**, the iconic two-phase real estate bidding and bluffing game. In Phase 1, outbid rivals (or strategically pass to reclaim half your bid) to assemble a portfolio of quirky properties ranging from a Soggy Cardboard Box (#1) to an Orbital Space Penthouse (#30); in Phase 2, secretly play properties head-to-head to snag top-dollar currency checks while dodging \$0 flops and trading one-tap heckles with the table.
- **Target Audience & Session Length:** Friends, family, and game-night groups (1–6 human players, padded with personality AI bots to 3–6 seats). Classic mode runs 10–15 minutes; Quick Blitz mode runs 3–5 minutes.

## Player Modes & Multiplayer
- **Supported Modes:**
  - **Hybrid Multi-Device Host + Join:** One screen (laptop/TV/tablet) hosts a room displaying a bold 4-letter Room Code and locally generated SVG QR code (`https://for-sale.carpediem007.workers.dev/?room=XXXX`). Friends join instantly on phones with zero login, view their private wallet/hand on their phone, place bids, pick Phase 2 cards secretly, and toss party heckle bubbles onto the shared table.
  - **Solo vs. Smart Personality AI Bots:** Instant 1-click launch against 3 or 4 mid-century tycoon AI bots so a single player can jump into a full 4–5 player match immediately.
  - **Small-Group Bot Padding:** A 2-player Host + Join room (or 1 Host + 1 joined phone) can toggle "Add AI Bots" (auto-filling up to 4 seats by default when starting with 2 players) so the auction dynamics shine even with two humans.
- **Host + Join Flow:** Host clicks "Host Game", receives a 4-letter uppercase code (using unambiguous characters `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`) and a scannable client-rendered QR code. Players open `/?room=XXXX` (auto-filling the code), enter a nickname, pick an avatar badge, and tap "Join Room". Session state (`roomCode`, `playerId`, `playerToken`) persists in `sessionStorage` for seamless phone reconnects.
- **Player Count Buckets (`jengames.com`):** `["1", "2", "3+"]`

## Core Game Loop & Win Conditions
1. **Onboarding & Lobby:**
   - Title screen presents clear one-tap paths: **Play Solo vs. AI**, **Host Party Room**, and **Join Room**, plus a concise 10-second visual "How to Play" drawer.
   - Lobby lets Host pick **Classic (Full Deck)** or **Quick Blitz (4 Rounds/Phase)**, toggle **Hot Market Twists** (On/Off), toggle **Cash Visibility** (Secret Stack vs. Open Cash), and add/remove Personality AI Bots.
2. **Phase 1 — The Open Property Auction:**
   - Deck of **30 Property Cards (1–30)** and **30 Currency Check Cards** (two each of \$0 and \$2K–\$15K; no \$1K checks).
   - Classic deck scaling: 3 players removes 6 of each (8 rounds); 4 players removes 2 of each (7 rounds); 5 players uses all 30 (6 rounds); 6 players uses all 30 (5 rounds). Quick Blitz deals exactly 4 rounds per phase (`4 * N` cards sampled evenly across value tiers).
   - Starting cash: \$18K for 3–4 players; \$14K for 5–6 players (Quick Blitz: \$12K for 3–4 players, \$10K for 5–6 players).
   - Each round reveals `N` sorted property cards. Starting bidder (random on Round 1; previous highest-property winner thereafter) opens the bidding or passes.
   - Active bidder either **Raises** (strictly higher than current high bid, capped by their cash) or **Passes**.
   - **Pass Rule:** Passing player immediately receives the **lowest remaining property** on the table and **reclaims half their current bid rounded down** (`floor(bid / 2)` returned; `ceil(bid / 2)` paid to bank). Passing at \$0 bid gets the lowest property free.
   - **Auction Winner:** Last bidder standing pays their **full bid** and takes the **highest remaining property**, becoming next round's lead bidder.
3. **Phase 2 — Simultaneous Sealed-Bid Selling:**
   - Each round reveals `N` Currency Checks sorted low-to-high.
   - All players secretly select 1 property card from their hand (locked face-down on the felt table with a "Ready" checkmark).
   - Synchronized **"3... 2... 1... FLIP!"** showdown reveals all chosen properties; highest property claims the highest check down to lowest property taking the lowest check (including \$0).
4. **Victory Condition & Rematch Flow:**
   - Final Net Worth = Sum of won Currency Checks + remaining unspent Coins. Tie-breaker: most leftover Coins.
   - End-of-game ledger reveals full net-worth breakdown, animated podium, and party superlative awards (*Steal of the Century*, *Biggest Overpayer*, *Bluff Master*, *Cardboard King*), plus a 1-click **"Play Again (Same Room)"** rematch button.

## Engagement & Fun Upgrades
All 6 user-approved upgrades from Stage 1B research:
1. **Live Auctioneer Persona & One-Tap Heckle Reactions:** Dynamic auctioneer commentary ticker reacting to bidding wars, steals, overpays, and \$0 flops, paired with synced floating heckle stickers (`💸 Overpaid!`, `🔥 Bidding War!`, `😬 Bold Bluff`, `🔨 Sold!`, `🏠 Free House!`).
2. **Smart Personality AI Bots:** Four distinct tycoon archetypes (*The Shark*, *Bargain Hunter*, *High Roller*, *The Bluffer*) with believable bidding heuristics, Phase 2 card valuation, and occasional witty bot quips.
3. **Bespoke Mid-Century Illustrated Property Cards (1–30):** Custom crisp inline SVG mid-century architectural illustrations and satirical realtor listings for every property from `#1 Soggy Cardboard Box` to `#30 Orbital Space Penthouse`.
4. **Quick Blitz Mode + Optional "Hot Market" Twists:** Classic full-deck or fast 4-round Quick Blitz with turn countdowns, plus an optional party twist toggle introducing 1 colorful market event per phase (e.g., *Housing Boom: Top Check +\$2K*, *Surprise Inspection: \$0 Check costs -\$1K*, *Hot Neighborhood: Mystery Bonus*).
5. **Dramatic Phase 2 Flip Showdown & Party Superlatives:** Face-down lock-in, timed flip animation, sliding check payout visual, and end-of-game party awards celebrating memorable deals.
6. **Pass Refund Preview & Cash Visibility Toggle:** Live dynamic refund preview directly on the Pass button (`Pass · Take #4 · Pay $2K (Get $2K back)`) eliminating first-timer math friction, plus a lobby toggle between Classic Secret Cash and Casual Open Cash.

## Visual Direction, Audio & UX
- **Aesthetic:** Warm mid-century modern tabletop real estate aesthetic — walnut wood trim (`#3B2618`), sage felt table (`#1E4D3B`), cream linen cardstock (`#FAF4E6`), brass gold accents (`#D49B35`), and terracotta vermilion highlights (`#C94A32`).
- **Signature `jengames.com` Accent Hex:** `#1E4D3B` (Mid-Century Estate Green).
- **Typography:** Bold retro geometric display headings (`Fraunces` / `Bricolage Grotesque` fallback to Georgia/system serif) paired with crisp tabular numerals (`Inter` / system sans with `font-variant-numeric: tabular-nums`) so bids and checks align effortlessly.
- **Audio & Juice:** Procedural Web Audio API sound effects (wooden gavel strike, poker chip clink, card flip whoosh, cash register cha-ching, sad trombone for \$0 check, fanfare on victory) with a persistent Mute toggle in the top header.
- **Responsive Priorities:**
  - Desktop (`1440x900`): Full felt auction table with rival seats around the top arc, centered property/check display, auctioneer banner, and personal hand + bidding controls docked cleanly at the bottom.
  - Mobile (`390x844`): Zero horizontal overflow; vertical priority layout with compact opponent strip, scrollable/grid market strip, prominent active-turn Bid/Pass thumb bar (`min-height: 48px`), and quick-tap heckle pill bar.

## Technical Architecture
- **Frontend Stack:** Vite + TypeScript + React (or clean modular TS/HTML/CSS bundled via Vite into `./dist`) with client-side SVG QR generation (`qrcode-generator` bundled locally — zero external QR API calls).
- **Backend & Realtime Sync:** Single Cloudflare Worker (`src/worker.ts`) serving static `./dist` assets plus a Cloudflare Durable Object (`GameRoom` with `new_sqlite_classes`) handling authoritative room state, WebSocket sync (`/api/room/:code/ws`), REST room creation/status (`/api/rooms`), periodic keepalive pings, turn auto-advance timeouts, and AI bot scheduling.
- **Deployment Target:** `https://for-sale.carpediem007.workers.dev` (Cloudflare Account `3ab8ba861c376f301ac4445ff0777f62`).
- **Repository:** `https://github.com/carpediemb/for-sale` archiving full source + `docs/game-factory/` pipeline artifacts.

## Research Sources
- [How to Play For Sale (Setup for 3 to 6 Players) — King Panda Games](https://www.kingpandagames.com/for-sale-rules/) — Verified exact starting coins (\$18K for 3–4p, \$14K for 5–6p), card removals per player count, half-bid-back rounded-down pass rule, and leftover coin tiebreaker.
- [For Sale Strategy (How to Win Both Phases) — King Panda Games](https://www.kingpandagames.com/for-sale-strategy/) — Informed AI bot heuristics for Phase 1 pass timing, cash conservation, and Phase 2 check spread reading.
- [How To Play For Sale — Zatu Games](https://zatu.com/en-us/blogs/how-to-play/how-to-play-for-sale) — Confirmed exact 30-property and 30-check deck composition (\$0 and \$2K–\$15K, no \$1K check).
- [Dale Yu: Review of For Sale and Advisors Expansion — Opinionated Gamers](https://opinionatedgamers.com/2020/10/18/dale-yu-review-of-for-sale-and-for-sale-advisors-expansion/) — Inspired keeping the core two-phase loop pure while offering optional light twists ("Hot Market") without bloating rules.
- [Psychological Strategies for Higher Bids & Better Engagement — PHP Pro Bid](https://www.phpprobid.com/articles/auction-software-secrets-psychological-strategies-for-higher-bids-and-better-engagement/447) — Applied clear visible high-bid escalation cues and lively auctioneer energy to heighten table tension.
