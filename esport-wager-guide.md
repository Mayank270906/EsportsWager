# EsportWager -- Midnight Full-Stack DApp Reproduction Guide

> A step-by-step guide to building a privacy-preserving esports betting platform on Midnight, following the exact same architecture and patterns as the KYC starter DApp.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [How It Maps to the KYC Starter](#how-it-maps-to-the-kyc-starter)
3. [Layer 1: Compact Contract](#layer-1-compact-contract)
4. [Layer 2: CLI (Real Blockchain Interaction)](#layer-2-cli-real-blockchain-interaction)
5. [Layer 3: Frontend (Simulation UI)](#layer-3-frontend-simulation-ui)
6. [Frontend-to-Contract Communication Flow](#frontend-to-contract-communication-flow)
7. [Version Pins](#version-pins)
8. [Setup & Run](#setup--run)

---

## Architecture Overview

```
esport-wager/
  contract/                          # Compact contract + compiled output
    src/
      wager.compact                  # ZK circuit source code
      index.ts                       # Re-exports EsportsWager namespace
      witnesses.ts                   # WagerPrivateState type
      managed/wager/contract/        # Compiler output (types + JS)
        index.d.ts                   # TypeScript declarations for all circuits
        index.js                     # Compiled contract runtime
  cli/                               # Node.js CLI for deploy + circuit calls
    src/
      api.ts                         # deploy(), createGame(), placeBet(), etc.
      common-types.ts                # Typed providers and contract aliases
      config.ts                      # Local/preprod network URLs
      index.ts                       # Interactive readline menu
    package.json                     # @esport-wager/cli
  frontend/                          # React + Vite + Tailwind simulation UI
    src/
      App.tsx                        # Main app (Bettor/Admin modes)
      main.tsx                       # React entry point
      index.css                      # Tailwind theme (esports palette)
    package.json                     # esport-wager-frontend
  package.json                       # Root workspace
  docker-compose.yml                 # proof-server, indexer, midnight-node
  README.md
```

### Key Principle

The same three-layer pattern used by the KYC DApp:

| Layer | Role | Talks to Midnight? |
|:------|:-----|:--------------------|
| **Contract** | Defines provable circuits in Compact | Yes (is the on-chain logic) |
| **CLI** | Deploys and calls circuits via `midnight-js-contracts` | Yes (`callTx.*`) |
| **Frontend** | Simulation UI with `localStorage` as mock ledger | Not yet (simulation mode) |

---

## How It Maps to the KYC Starter

| KYC Starter File | EsportWager File | What Changed |
|:-----------------|:-----------------|:-------------|
| `kyc.compact` | `wager.compact` | Game/bet data structures. Circuits: create_game, place_bet, resolve_game, claim_payout instead of age/residency checks |
| `KYCPrivateState` | `WagerPrivateState` | Fields: `betAmount`, `betChoice`, `salt` instead of `kycSecret` |
| `cli/src/api.ts` (KYC) | `cli/src/api.ts` (Wager) | Same `signTransactionIntents` workaround. Functions: `createGame`, `placeBet`, `resolveGame`, `claimPayout` |
| `frontend/src/App.tsx` (Owner/Verifier) | `frontend/src/App.tsx` (Bettor/Admin) | Game creation, bet placement, resolution, and payout claiming instead of profile/verification flows |

Everything else (tsconfigs, docker-compose, package versions, wallet connection, `createWalletAndMidnightProvider`) is **identical**.

---

## Layer 1: Compact Contract

### `contract/src/wager.compact`

The contract defines:

- `GameStatus` enum: `Open` (0), `Resolved` (1)
- `Game` struct: `id` (Uint<32>), `winner` (Uint<32>)
- `EsportsWager` contract with four circuits

### Pattern Breakdown

| Circuit | Privacy | Logic |
|:--------|:--------|:------|
| `create_game(id)` | Public | Creates a new game entry in the ledger |
| `place_bet(game_id, bet_amount, bet_choice, salt)` | Private (Witness params) | Commits a hash of (gameID + teamID + amount + salt) as a nullifier |
| `resolve_game(game_id, winner)` | Public | Sets the winning team ID for a game |
| `claim_payout(game_id, bet_amount, bet_choice, salt)` | Private (Witness params) | Verifies the bet was placed AND the choice matches the winner |

The `place_bet` and `claim_payout` circuits use the **commit-reveal** pattern: bet details are hashed into a commitment (nullifier) on bet placement, and revealed during payout claim. The verifier never sees the actual bet amount or choice.

---

## Layer 2: CLI (Real Blockchain Interaction)

### `cli/src/api.ts`

Key components:

1. **`signTransactionIntents`** -- workaround for `wallet-sdk-facade` 1.0.0 `signRecipe` bug
2. **`createWalletAndMidnightProvider`** -- bridges `WalletFacade` to `midnight-js-contracts` API
3. **`deploy(providers, adminPk)`** -- deploys the contract with admin public key
4. **`createGame(contract, gameId)`** -- calls `callTx.create_game()`
5. **`placeBet(contract, gameId, betAmount, betChoice, salt)`** -- calls `callTx.place_bet()`
6. **`resolveGame(contract, gameId, winner)`** -- calls `callTx.resolve_game()`
7. **`claimPayout(contract, gameId, betAmount, betChoice, salt)`** -- calls `callTx.claim_payout()`

---

## Layer 3: Frontend (Simulation UI)

### `frontend/src/App.tsx`

Two modes:

**Bettor Mode** (places bets and claims payouts):
1. Browse active games
2. Select a game, pick a team, enter bet amount
3. Place bet (generates commitment hash, stores in localStorage)
4. After game resolution, claim payout

**Admin Mode** (manages games):
1. Create new game with ID and team names
2. Resolve game by declaring the winner

### Wallet Connection

Identical to KYC -- attempts `window.midnight.mnLace.connect('undeployed')`, falls back to mock address if extension is not installed.

### Simulated Ledger

`localStorage` keys:
- `esport_wager_games` -- Array of game entries with team names, winner, and pool
- `esport_wager_bets` -- Array of bet entries with game ID, team choice, amount, salt, and claim status

---

## Frontend-to-Contract Communication Flow

### Current State (Simulation)

```
Admin Browser
  -> Fill game ID + team names
  -> Store in localStorage
  -> Resolve game: set winner in localStorage

Bettor Browser
  -> Browse games from localStorage
  -> Pick team + amount -> SHA-256 hash(gameID + team + amount + salt)
  -> Store bet in localStorage
  -> After resolution, claim payout by verifying choice == winner
```

### Target State (Real Midnight)

```
Admin Browser
  -> Call contract.callTx.create_game(id) via Midnight SDK
  -> Transaction submitted -> proof generated -> indexed

Admin Browser
  -> Call contract.callTx.resolve_game(game_id, winner)
  -> Winner recorded on-chain

Bettor Browser
  -> Call contract.callTx.place_bet(game_id, amount, choice, salt)
  -> Commitment hash stored as nullifier on-chain
  -> Amount and choice remain private (Witness types)

Bettor Browser
  -> Call contract.callTx.claim_payout(game_id, amount, choice, salt)
  -> ZK proof verifies: choice == winner AND commitment exists
  -> Payout processed without revealing bet details
```

---

## Version Pins

All versions are pinned to match the KYC starter exactly:

| Package | Version |
|:--------|:--------|
| `@midnight-ntwrk/compact-runtime` | 0.14.0 |
| `@midnight-ntwrk/ledger` | 4.0.0 |
| `@midnight-ntwrk/midnight-js-contracts` | 3.0.0 |
| `@midnight-ntwrk/midnight-js-types` | 3.0.0 |
| `@midnight-ntwrk/wallet-sdk-facade` | 1.0.0 |
| `@midnight-ntwrk/wallet-sdk-hd` | 3.0.0 |
| `@midnight-ntwrk/dapp-connector-api` | 4.0.0 |
| Compact compiler | 0.28.0 |
| Compact pragma | `language_version >= 0.20` |
| Docker: `bricktowers/proof-server` | 7.0.0 |
| Docker: `midnightntwrk/indexer-standalone` | 3.0.0 |
| Docker: `midnightntwrk/midnight-node` | 0.20.1 |

---

## Setup & Run

```bash
# 1. Build the contract
cd contract && npm install && npm run compact && npm run build && cd ..

# 2. Start the frontend
cd frontend && npm install && npm run dev

# 3. (Optional) Run CLI for manual blockchain calls
npm install   # root workspace
cd cli && npm run build && npm run start

# 4. (Optional) Start local Midnight infrastructure
docker compose up -d
```

| Component | Command | URL |
|:----------|:--------|:----|
| Frontend | `npm run dev` in `/frontend` | http://localhost:5173 |
| CLI | `npm run start` in `/cli` | Terminal interactive menu |
| Midnight Node | `docker compose up` | ws://localhost:9944 |
| Indexer | `docker compose up` | http://localhost:8088 |
| Proof Server | `docker compose up` | http://localhost:6300 |
