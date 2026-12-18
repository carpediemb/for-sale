# For Sale — Release Changelog & QA Summary

- **Live Preview URL:** https://for-sale.carpediem007.workers.dev
- **GitHub Repository:** https://github.com/carpediemb/for-sale
- **Cloudflare Worker:** `for-sale` (Cloudflare Workers + Durable Objects `GameRoom`)
- **`jengames.com/factory/` Status:** Held pending user confirmation per the 2-round QA loop cap (0 P0/P1 blockers; both Round 2 P2 polish items fixed and verified end-to-end; 800×450 WebP cover art prepared at `docs/game-factory/cover-for-sale.webp`).

## Top Mechanics & Upgrades Adopted (Gemini + Codex Synthesis)
1. **Authentic Two-Phase Gryphon Rules Engine:** Exact 30-property (`#1–#30`) and 30-check (`$0`, `$2K–$15K`, no `$1K`) decks, integer `$1K` units with separate bid escrow, exact half-bid-back rounded-down pass refunds (`floor(bid / 2)`), and leftover-cash tiebreaker with co-champion support.
2. **Deal-Legible Bidding & Passing UX (Codex #1 + Gemini #6):** Highlights the lowest remaining property directly on the felt table (`Pass takes this`) and previews exact pass math (`Pass · Take #4 ($2K)` / `Get $1K back from $3K bid`, or `Free` at `$0`) right on the thumb button beside `Bid $XK Total (+$YK)`.
3. **Hybrid Play — Solo AI + Multi-Device Host & QR Join:** Instant 4-seat Solo vs. 4 distinct fair, non-omniscient AI archetypes (*Shark*, *Saver*, *High Roller*, *Bluffer*) plus Cloudflare Durable Objects WebSocket rooms with client-rendered SVG QR codes (`?room=XXXX`), server-filtered private snapshots, `Play Here` vs. `TV Display Only` host toggle, and turn deadline alarms with auto-play fallback.
4. **30 Bespoke Illustrated Mid-Century Property Cards:** Inline SVG architectural art and satirical realtor blurbs from `#1 Soggy Cardboard Box` to `#30 Orbital Space Penthouse`.
5. **Classic & Quick Blitz Modes + Optional Fair Hot Market Toggle:** Full deck or stratified 3-tier 4-round Quick Blitz, plus opt-in upfront-announced Hot Market bonuses (final Phase 1 `$1K` cashback; final Phase 2 `+$2K` top check).
6. **Lively Auctioneer & Anti-Leak Heckle Stickers:** Dynamic single-line auctioneer commentary, procedural Web Audio SFX (gavel, chips, card flip, cash register, sad trombone, fanfare) with mute toggle, rate-limited party heckle bubbles disabled during secret Phase 2 picks, and factual end-of-game awards (*Best Flip*, *Cardboard King*, *Bargain Hunter*).

## Issues Caught & Fixed Through Codex Playtesting
- **Round 1 (`04-codex-qa-report.md` — 0 P0, 0 P1, 1 P2, UX 7/10):**
  - Replaced ambiguous round-end dock text (`Preparing next lot…`) with an explicit docked `Next Auction →` / `Next Sale →` primary button clearly stating auto-advance timing.
  - Fixed duplicate `You (You)` player label in Solo mode.
  - Reordered the joined-player mobile lobby so the Roster and Waiting-for-Host banner appear immediately above the fold, moving the invite QR into an expandable drawer.
  - Clarified Home eyebrow copy to `1–6 HUMANS · BOTS FILL EMPTY SEATS`.
- **Round 2 (`04-codex-qa-report-round2.md` — 0 P0, 0 P1, 2 P2, UX 7/10):**
  - **Fixed P2-1 (Clipped mobile guest lobby header `Leave` button):** Compacted lobby header indicators on mobile so `Leave` fits fully inside 390px (`x=328..380px`, `0px` horizontal overflow).
  - **Fixed P2-2 (Second-person grammar):** Added verb-agreement helper so Solo mode reads `"You win #22"` / `"You claim #22"` / `"You bid $5K"` cleanly.
  - Deduplicated round-end/reveal advance buttons to a single docked primary action.

## Final Eval Gate & End-to-End Verification Results
- **Eval Gate 1A (`plan`):** PASS (9,870 chars, 8 URLs)
- **Eval Gate 1B (`review`):** PASS (`gpt-6.2-sol`, 17,837 chars, 32 cited URLs)
- **Eval Gate 2 (`smoke --multiplayer`):** PASS (`0` console errors, `0` page errors, `0` failed requests, `0px` desktop/mobile overflow, room creation + QR verified)
- **Eval Gate 3 (`qa`):** Round 1 & Round 2 both recorded **0 P0 blockers, 0 P1 bugs, 0 telemetry errors, multiplayer verified**, scoring `ux_score: 7/10` on P2 items that have now been resolved and re-verified.
- **Full-Match Playwright E2E Verification (Post-Round-2 Deploy):** PASS — verified full Solo Quick Blitz (all 4 Phase 1 auctions → all 4 Phase 2 Lock & Reveal rounds → Final Ledger → Play Again restart) AND 2-device Host + Phone (`390×844`) URL prefill, non-clipped header (`Leave` button `328..380px`, `0px` overflow), and live WebSocket match start sync with `0` runtime errors.
