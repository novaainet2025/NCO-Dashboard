# Bitcoin Price Checker Skill

## Overview
This skill retrieves the current Bitcoin price in USD using the CoinGecko API.

## Installation
The skill is automatically installed with IPC-Redis.

## Usage
```
ipc-redis-send codex "Get current Bitcoin price" --async
```

## Implementation
- Uses CoinGecko API to fetch real-time Bitcoin price
- Returns price in USD format
- Includes basic error handling

## Dependencies
- curl
- bash
