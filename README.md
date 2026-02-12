# EsportWager: Quick Start Guide

A decentralized esports betting platform built on Midnight. Place private bets on your favorite teams using Zero-Knowledge Proofs — your wager amount and choice stay hidden until payout.

## 📋 Contract Address
02007d099c4b95e31e7772bd458061ca144ff3a0733c2b6b51a91142bc02f364

---

## Architecture

```
esport-wager/
  contract/          # Compact contract + compiled output (ZK circuits)
  cli/               # Node.js CLI for deploy + circuit calls via Midnight SDK
  frontend/          # React + Vite + Tailwind simulation UI
  package.json       # Root workspace (workspaces: ["cli","contract"])
  docker-compose.yml # proof-server + indexer + midnight-node
```

### Three Layers

| Layer | Purpose | Real Contract Interaction |
|:------|:--------|:--------------------------|
| **Contract** | Defines ZK circuits in Compact language | Source of truth for all provable wagers |
| **CLI** | Deploys contract, calls circuits via Midnight SDK | Yes -- `callTx.*` via `midnight-js-contracts` |
| **Frontend** | Simulation UI with localStorage ledger | Not yet -- simulates the flow client-side |

---

## Installation & Setup

**Prerequisites**: Node.js v22+, Compact Compiler v0.28.0

### 1. Build the Contract

```bash
cd contract && npm install && npm run compact && npm run build && cd ..
```

### 2. Start the Frontend

```bash
cd frontend && npm install && npm run dev
```

### 3. (Optional) Run the CLI

```bash
npm install          # root workspace install
cd cli && npm run build && npm run start
```

### 4. (Optional) Local Midnight Infrastructure

```bash
docker compose up -d
```

This starts:
- **Midnight Node** (port 9944)
- **Standalone Indexer** (port 8088)
- **Proof Server** (port 6300)

---

## Running the Components

| Component | Command | Purpose |
|:----------|:--------|:--------|
| **Frontend** | `npm run dev` (in `/frontend`) | Opens the web UI @ `http://localhost:5173` |
| **CLI** | `npm run start` (in `/cli`) | Developer terminal tool for manual blockchain calls |
| **Contract** | `npm run compact` (in `/contract`) | Re-compiles the ZK circuits if you change the logic |

---

## Contract Circuits

The Compact contract (`contract/src/wager.compact`) exposes these circuits:

| Circuit | Purpose |
|:--------|:--------|
| `create_game(id)` | Create a new esports match on-chain |
| `place_bet(game_id, bet_amount, bet_choice, salt)` | Place a private bet (amount + choice hidden via ZK) |
| `resolve_game(game_id, winner)` | Admin declares the winning team |
| `claim_payout(game_id, bet_amount, bet_choice, salt)` | Claim winnings by proving you bet on the winner |

All private parameters (`bet_amount`, `bet_choice`, `salt`) are supplied as `Witness<>` types — the verifier never sees the actual values, only that the ZK proof is valid.

---

## Key Version Pins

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
| Docker: proof-server | 7.0.0 |
| Docker: indexer-standalone | 3.0.0 |
| Docker: midnight-node | 0.20.1 |

---

## Troubleshooting

- **Compiler Errors**: Ensure you have `compact` version `0.28.0` via `compact update`.
- **Port Conflict**: If `http://localhost:5173` is busy, Vite will automatically try `5174`.
- **Midnight SDK**: The `signRecipe` workaround is included in `cli/src/api.ts` to prevent transaction failures with `wallet-sdk-facade` 1.0.0.
