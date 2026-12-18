# For Sale — Final Build Specification

## Feedback Decision Matrix (Gemini + Codex Synthesis)

| Proposal / Source | Decision | Rationale |
| :--- | :--- | :--- |
| Explicit Bid total + Pass refund math preview (`Take #12 · pay $2K / get $1K back`) (Codex #1 & Gemini #6) | **Accepted** | Eliminates the #1 first-timer confusion in *For Sale*. Highlights the lowest property card directly on the felt table as the live Pass target. |
| Exact integer `$1K` currency units + separate bid escrow + Gryphon rules contract (Codex Edge Case #1) | **Accepted** | Guarantees zero rounding bugs (`refund = floor(bid / 2)`), exact deck trim (`6/2/0` removed for `3/4/5-6` seats), and clean co-winner tie handling. |
| Two-step Phase 2 commit (tap card → `Lock #X`) + crisp simultaneous reveal (`#8 → $12K`) without sluggish 3s countdowns (Codex #2) | **Accepted** | Prevents mobile fat-finger misplays while keeping Phase 2 snappy, dramatic, and readable (~2.2s reveal hold). |
| Server-filtered per-seat snapshots (no secret cash/hand leaks over WS) (Codex Edge Case #4) | **Accepted** | Ensures real secrecy in Host+Join multiplayer; names the toggle `Hide Balances` for honesty. |
| Authoritative Durable Object reducer with `actionId` dedup, alarms, and disconnect auto-play fallback (Codex #3 & Edge Cases #2–3) | **Accepted** | Prevents double-settlements, stale timer races, and AFK room stalls. Solo mode omits stress timers for relaxed learning; Multiplayer enforces clean turn deadlines. |
| Fair, non-omniscient AI bots with 4 archetypes & 0.45–0.75s pacing (Codex #6 & Gemini #2) | **Accepted** | Bots only inspect public table state + their own hand/cash, making solo and small-group tables feel genuinely strategic. |
| Live Auctioneer one-liner bar + rate-limited Heckle Stickers disabled during secret Phase 2 picks (Gemini #1 + Codex #5) | **Modified** | Preserves the user's chosen lively party tone while preventing visual clutter and side-channel leaks during secret card selection. |
| Quick Blitz 4-round mode with stratified 3-tier deck sampling (Gemini #4 + Codex #7) | **Accepted** | Delivers a fast ~5 min match without unbalancing property/check distributions. |
| Optional "Hot Market" party toggle (OFF by default, announced upfront, no retroactive `$0` fines) (Gemini #4 + Codex review) | **Modified** | Honors user's approval while adopting Codex's fairness rule: twists are positive/known upfront (e.g., *Housing Boom: Top check +$2K*) rather than punitive surprises. |
| End-of-game ledger + factual positive party awards (*Best Flip*, *Cardboard King*, *Bargain Hunter*) + 1-tap Rematch (Gemini #5 + Codex #4) | **Modified** | Keeps the celebratory party recap without shaming awards; 1-click **Play Again (Same Room)** keeps everyone connected without re-scanning QR. |
| Host "Play on this device" vs "TV Display Only" mode toggle (Codex UX) | **Accepted** | Supports both laptop/phone co-play (default so 2-device QA and 2-player rooms start cleanly) and living-room TV casting. |
| Custom timer sliders & 3rd-party expansion ("Advisors") (Codex) | **Deferred** | Preserves tight 10-second learnability and uncluttered lobby UX. |

## Locked Scope & Mechanics
- **Decks:**
  - **30 Property Cards** (`#1`–`#30`) with custom mid-century SVG architecture art and witty realtor blurbs.
  - **30 Currency Check Cards**: Two each of `$0` and `$2K`–`$15K` (no `$1K` checks).
- **Classic Mode (Default):**
  - 3 players: remove 6 properties & 6 checks unseen (8 rounds/phase), `$18K` starting cash.
  - 4 players: remove 2 properties & 2 checks unseen (7 rounds/phase), `$18K` starting cash.
  - 5 players: all 30 cards (6 rounds/phase), `$14K` starting cash.
  - 6 players: all 30 cards (5 rounds/phase), `$14K` starting cash.
- **Quick Blitz Mode:**
  - Exactly 4 rounds per phase (`4 * N` cards sampled across 3 stratified tiers of 10 cards so low/mid/high ranges stay balanced).
  - Starting cash: `$12K` (3–4 players) or `$10K` (5–6 players).
- **Optional Hot Market Toggle (OFF by default):**
  - Announced before each phase begins (no ambush penalties):
    - Phase 1 perk: **Closing Rebate** — Winning the highest property in the final auction round returns `$1K` bonus cashback.
    - Phase 2 perk: **Housing Boom** — In the final selling round, the highest check on the table gets a `+$2K` bonus!
- **Phase 1 (Buying Auction):**
  - `N` properties revealed sorted low-to-high. Lead bidder (random Round 1; previous round's highest-property winner thereafter) acts first.
  - **Raise:** Set total bid `>= highBid + 1`, requiring `availableCash + currentBid >= newBid`. Only the delta (`newBid - currentBid`) moves into escrow.
  - **Pass:** Immediately claim the lowest remaining property on the table; receive `Math.floor(currentBid / 2)` back into `availableCash`; `Math.ceil(currentBid / 2)` goes to the bank. Passing with `currentBid === 0` gets the lowest property for `$0`.
  - **Last Bidder Standing:** Automatically wins the highest remaining property, forfeiting their full `currentBid` escrow (or `$0` if everyone else passed without bidding), and leads the next round.
- **Phase 2 (Simultaneous Sealed-Bid Selling):**
  - `N` Currency Checks revealed sorted low-to-high with spread callout (`Spread: $XK – $YK`).
  - Each player taps a property in hand to select it, then taps **Lock #X** to commit face-down.
  - When all players lock, simultaneous flip matches highest property → highest check down to lowest property → lowest check.
  - Auctioneer reacts to steals (low property winning big check) and `$0` flops.
- **Scoring & End Game:**
  - `Net Worth = Sum(Won Checks) + Remaining Cash`.
  - Tie-breaker: most remaining cash; if still tied, shared co-victory.
  - Factual positive awards: **Best Flip**, **Cardboard King**, **Bargain Hunter**.
  - 1-click **Play Again** resets deck and cash inside the same room.

## UI Screens & Interactive Test Hooks
1. **Home / Title Screen:**
   - Immediate 1-sentence rules banner: *"Buy one property each auction. Sell one each showdown. Checks + cash left wins."*
   - Primary buttons above the fold:
     - `data-testid="play-solo-btn"` — **Play Solo vs. AI** (instant 4-seat Classic match)
     - `data-testid="host-game-btn"` — **Host Party Room** (creates Cloudflare Durable Object room)
     - `data-testid="join-open-btn"` — **Join Room** (opens code + nickname form)
   - Quick mode strip (`Classic` / `Quick Blitz`) and **How to Play** drawer (`data-testid="rules-btn"`).
2. **Host Lobby Screen (Multi-Device):**
   - Bold 4-character Room Code (`data-testid="room-code"`).
   - Client-rendered crisp SVG QR code (`data-testid="room-qr"`) encoding `https://for-sale.carpediem007.workers.dev/?room=XXXX`.
   - Copy Invite Link button (`data-testid="copy-invite-btn"`).
   - Host seat toggle (`Play on this device` vs `TV Display Only`).
   - Game settings toggles: `Classic / Quick Blitz`, `Hide Balances / Open Cash`, `Hot Market Off / On`.
   - Live player roster showing explicit `X Humans + Y Bots`, with **+ Add Bot** (`data-testid="add-bot-btn"`) and **Start Game** (`data-testid="start-game-btn"`). Starting with 1–2 humans automatically fills bots up to 3–4 seats if needed so the game never soft-locks!
3. **Join Screen (`/?room=XXXX` or manual Join):**
   - Room Code input (`data-testid="join-code-input"`), auto-filled from URL `?room=XXXX`.
   - Nickname input (`data-testid="player-name-input"`), preassigned editable avatar badge.
   - Submit button (`data-testid="join-submit-btn"`).
   - Instant confirmation (`You're in · <Name> · Seat <N>`) and `sessionStorage` reconnect persistence.
4. **Active Play Table (Phase 1 Auction & Phase 2 Selling):**
   - Top bar: Phase pill (`Phase 1 · Buy` / `Phase 2 · Sell`), Round progress (`Round 2/7`), Room badge, Mute SFX button (`data-testid="mute-btn"`), Rules button, Leave/Home button.
   - Auctioneer callout banner (single crisp line) + Rival seats strip (avatars, current bid / passed / locked badges, cash or hidden stack pips, floating heckle bubbles).
   - Center Felt Market: Illustrated mid-century property cards (with `Pass takes this` badge on the lowest remaining card) OR sorted crisp Currency Checks + spread badge.
   - Docked Action Bar (48px+ targets, zero horizontal overflow on 390px mobile):
     - Phase 1: Cash readout, `−` / `+` bid stepper (`data-testid="bid-minus-btn"`, `data-testid="bid-plus-btn"`), **Bid $XK** (`data-testid="bid-submit-btn"`), **Pass · Take #N** with exact refund preview (`data-testid="pass-btn"`).
     - Phase 2: Scrollable personal property hand (`data-testid="hand-card-<id>"`) + **Lock #N** button (`data-testid="lock-sell-btn"`).
   - Quick-tap Heckle Bar (`data-testid="heckle-btn-<id>"`), active during Phase 1 & reveals, paused during secret Phase 2 picks.
5. **Phase 2 Reveal & End-of-Game Ledger:**
   - Aligned `Player · #Prop → $Check` reveal rows with sound effects.
   - Final podium, net worth ledger (`Checks + Cash = Total`), awards, and **Play Again** (`data-testid="play-again-btn"`).

## Verification Checklist
1. Desktop (`1440x900`) and Mobile (`390x844`) initial load: HTTP 200, zero console/page/network errors, zero horizontal overflow (`overflowX <= 4px`).
2. Solo vs. AI full interactive loop: Start Solo → execute multiple Phase 1 Raise & Pass turns (verify exact half-bid-back refund math and property collection) → transition into Phase 2 → select & lock property cards → verify simultaneous reveal & check payout → inspect Rules drawer & Mute toggle → complete match or verify smooth round progression.
3. Multi-device Host + Join (`--multiplayer`): Host creates room → verify 4-letter Room Code + locally rendered SVG QR code → Mobile viewport opens `/?room=XXXX` with code prefilled → enters nickname `CodexQA` → joins room → verify `CodexQA` syncs live onto Host screen over WebSocket with zero errors.
4. Responsive mobile playability: Switch to `390x844` mid-match and confirm bid/pass buttons, hand cards, and market cards are readable and tappable without horizontal scrolling.
