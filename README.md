# Penny — Personal Finance Bot for Telegram

![Penny banner](assets/banner.png)

Track expenses and income in seconds, keep monthly budgets under control, and get clear reports without leaving Telegram. Built with Node.js, grammY and MongoDB.

![CI](https://github.com/shok-ui/penny-bot/actions/workflows/ci.yml/badge.svg)
![Node](https://img.shields.io/badge/Node.js-18%2B-339933?logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-6-4EA94B?logo=mongodb&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)

## Features

- **Fast capture with a forgiving amount parser** — currency symbols, comma grouping, decimal commas, `k`/`m` suffixes and Persian/Arabic digits are normalized automatically: `/add 12.50 coffee`, `/add 3k groceries`, `/add 12,50 sandwich`
- **Guided flow with inline keyboards** — expense or income, paginated category picker, optional note on every record
- **Monthly budgets per category** — progress bars, a "close to the limit" hint at 80% and an over-budget warning right after the expense that crosses the line
- **Period reports** — today, last 7 days, this month or last month: expenses, income, net balance, per-day average and a top-category breakdown rendered as aligned bars; while a period is still running, a pace-based projection shows where spending is heading by period end, and the largest single expense is called out with its category and date
- **Transaction browser** — paginated lists with per-row delete plus `/undo` for the last record
- **Note search** — `/search <keyword>` finds transactions whose note contains the keyword, case-insensitive and newest first
- **CSV export** — the most recent 1,000 transactions as a downloadable document
- **Settings** — display currency (8 options), IANA timezone and an optional daily digest with the month so far
- **Engineering baseline** — money stored as integer minor units, timezone-aware period math, server-side MongoDB aggregation, structured logging with pino, graceful shutdown and a central error handler

## Commands

| Command | Description |
| --- | --- |
| `/add [amount note]` | Record an expense or income |
| `/expenses` | Browse recent expenses (paginated, deletable) |
| `/income` | Browse recent income |
| `/search <keyword>` | Find transactions whose note contains the keyword |
| `/report` | Totals and category breakdown for a period |
| `/budget` | Monthly category budgets with progress bars |
| `/undo` | Revert the last transaction |
| `/export` | Download transactions as CSV |
| `/settings` | Currency, timezone and daily digest |
| `/cancel` | Abandon the current dialog |
| `/help` | Full command reference |

## Quick start

Requirements: Node.js 18.17+ and a reachable MongoDB instance.

1. Create a bot with [@BotFather](https://t.me/BotFather) and copy the token.
2. Install and configure:

```bash
npm install
cp .env.example .env
# edit .env: set BOT_TOKEN (and MONGODB_URI if not local)
```

3. Start the bot:

```bash
npm start
```

## Docker

```bash
cp .env.example .env   # set BOT_TOKEN
docker compose up -d --build
```

The compose file starts MongoDB 7 and the bot together, with a persistent data volume for the database.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `BOT_TOKEN` | (required) | Bot token from @BotFather |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/penny` | MongoDB connection string |
| `LOG_LEVEL` | `info` | `trace`, `debug`, `info`, `warn` or `error` |
| `DIGEST_HOUR_UTC` | `20` | Hour (0–23, UTC) at which the daily digest is sent |

## Architecture

```
src/
  index.js               Entry point: config, database, bot, scheduler, shutdown
  config.js              Environment parsing and validation
  logger.js              Structured logging (pino)
  bot/
    bot.js               Session, per-user middleware, handler registration
    keyboards.js         Inline keyboard builders
    texts.js             All user-facing message templates in one place
    handlers/            One module per feature (add, list, report, budget, ...)
  db/
    mongo.js             Connection, ping and index management
    repositories/        Thin data access layer (users, transactions, budgets)
  services/              Business logic (transactions, reports, CSV, digest)
  utils/                 Pure helpers (amount parsing, dates, formatting, categories)
tests/                   Unit tests plus MongoDB integration tests
```

### Design decisions

- **Integer minor units.** Every amount is stored as an integer (1 unit = 1/100 of the main currency), so a floating point value never represents money anywhere in the system.
- **Timezone-aware periods.** Users set an IANA timezone; day, week and month ranges are computed in local time and converted to absolute UTC instants before querying.
- **Server-side aggregation.** Reports and budget progress use MongoDB aggregation pipelines instead of loading transactions into memory.
- **Ownership checks.** Deleting a transaction requires both the record id and the owning user id, so one user can never touch another user's data.
- **Repository pattern.** Telegram handlers stay thin: storage details live in repositories, business rules in services, and both layers are covered by tests.

## Testing

```bash
npm test
```

The suite covers the amount parser (including comma variants, suffixes and Persian digits), timezone-aware date math, report and bar rendering, CSV serialization and configuration validation. Integration tests exercise the repositories and services against a disposable MongoDB spun up by mongodb-memory-server; they skip automatically when no local server can be provided.

## License

Released under the [MIT License](LICENSE).
