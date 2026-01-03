# DEX AMM Project (Automated Market Maker)

## Overview

This project implements a **simplified Decentralized Exchange (DEX)** using the **Automated Market Maker (AMM)** model similar to **Uniswap V2**.

The DEX allows users to:

- Provide liquidity to a token pair
- Receive Liquidity Provider (LP) tokens
- Remove liquidity at any time
- Swap between two ERC-20 tokens
- Earn trading fees as liquidity providers

The entire system is built using **Solidity**, **Hardhat**, and **Docker**, and includes **25+ automated tests** with **more than 80% code coverage**.

---

## Features

- Initial and subsequent liquidity provision
- Proportional liquidity removal
- LP token accounting using internal mapping
- Token swaps using constant product formula (x \* y = k)
- 0.3% trading fee on swaps
- Fee accumulation for liquidity providers
- Event emission for all major actions
- Edge case handling
- Fully Dockerized testing environment

---

## Architecture

### Contracts

- contracts/
  ├── DEX.sol
  └── MockERC20.sol

### DEX.sol Responsibilities

- Manages the liquidity pool
- Stores token reserves
- Calculates swap outputs
- Handles liquidity provider accounting
- Emits `LiquidityAdded`, `LiquidityRemoved`, and `Swap` events

### MockERC20.sol Responsibilities

- Provides mintable ERC-20 tokens
- Used only for local testing

---

## Mathematical Implementation

### Constant Product Formula

The AMM follows the formula:

- x \* y = k

Where:

- `x` = reserve of token A
- `y` = reserve of token B
- `k` = constant value

This formula ensures automatic price discovery based on supply and demand.

---

### Price Calculation

- price = reserveB / reserveA

If reserves are zero, the function safely returns `0`.

---

### Fee Calculation (0.3%)

Each swap charges a **0.3% trading fee**.

- amountInWithFee = amountIn \* 997
- numerator = amountInWithFee \* reserveOut
- denominator = (reserveIn \* 1000) + amountInWithFee
- amountOut = numerator / denominator

- The fee remains in the pool
- Liquidity providers benefit from accumulated fees
- The constant `k` increases slightly after each trade

---

### LP Token Minting

#### Initial Liquidity Provider

- liquidityMinted = sqrt(amountA \* amountB)

#### Subsequent Liquidity Providers

Liquidity must match the pool ratio:

---

### Liquidity Removal

When liquidity is removed:

amountA = (liquidityBurned _ reserveA) / totalLiquidity
amountB = (liquidityBurned _ reserveB) / totalLiquidity

---

## Repository Structure

dex-amm/
├── contracts/
│ ├── DEX.sol
│ └── MockERC20.sol
├── test/
│ └── DEX.test.js
├── scripts/
│ └── deploy.js
├── Dockerfile
├── docker-compose.yml
├── .dockerignore
├── hardhat.config.js
├── package.json
└── README.md

---

## Setup Instructions

### Prerequisites

- Docker
- Docker Compose
- Git

---

### Installation (Using Docker – Recommended)

#### 1. Clone the repository

```bash
git clone <your-repo-url>
cd dex-amm
```

#### 2. Start Docker environment

```bash
docker-compose up -d
```

#### 3. Compile contracts

```bash
docker-compose exec app npm run compile
```

#### 4. Run tests

```bash
docker-compose exec app npm test
```

#### 5. Run coverage

```bash
docker-compose exec app npm run coverage
```

#### 6. Stop Docker

```bash
docker-compose down
```
