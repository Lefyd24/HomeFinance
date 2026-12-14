# Changelog

All notable changes are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

Releases that add database migrations or new `.env` settings say so, so you know what to check before updating. Migrations always apply automatically on start, so [back up first](docs/operations.md#backups).

## [Unreleased]

## [1.6.0] - 2026-12-14

Adds the Owed page, credit for overpaid recurring bills, and a redesigned interface. Adds migration `029`. No new `.env` settings. Migrations apply automatically on start, so [back up first](docs/operations.md#backups).

### Added
- **Owed.** A new page for one-off amounts with a deadline, both what you owe ("50 € to Giorgos by 5 January") and what others owe you. Each one can send a reminder before the due date and another once it is overdue. Record partial or full payments as a new transaction, link one that already exists (for example from bank sync), or record just the payment. Open amounts also appear under "Due in 30 days" on the dashboard.
- **Paying more than a recurring bill.** When a payment for a recurring expense is larger than what is due, you are asked whether to deduct the extra from later payments. This works both from "Mark as paid" and when linking a transaction from the transaction form. A large extra covers whole payments first. A payment fully covered by credit shows as "Covered", can be marked with one tap, and sends no reminder. Deleting a payment puts the credit back.

### Changed
- **A cleaner, more consistent interface.** Buttons, fields, tabs, dialogs and side panels now share one set of styles:
  - Buttons are flat, with no borders or shadows.
  - Corners are tighter.
  - Forms lay out their fields the same way everywhere.
  - Pages and panels open and close with short, smooth transitions. If your device asks for reduced motion, they appear instantly instead.
- **Phones and tablets.**
  - Detail panels and forms open from the bottom of the screen, with their buttons always in reach.
  - Buttons and fields get larger tap targets on touch screens.
  - The transaction filters fit in two rows on a phone.
- **Sidebar.**
  - The current page stays marked when the sidebar is collapsed.
  - The collapsed or expanded state is remembered between visits.
  - Every link shows a visible outline when you move through it with the keyboard.

### Fixed
- The dashboard's upcoming recurring payments no longer get a new random key on every render.
- Links in the collapsed sidebar lost their styling.
- The dashboard's total balance was grey on phones and hard to read.

## [1.5.0] - 2026-11-25

Fixes Freedom24 values, returns and history. Adds migration `028`. No new `.env` settings. Migrations apply automatically on start, so [back up first](docs/operations.md#backups). On its first sync after the update, each Freedom24 account rebuilds its past portfolio history once, so charts and returns change.

### Fixed
- **Freedom24 holdings show live prices.** Positions were valued at the broker's overnight figure, so all day they showed the previous close (for example MOH.GR at 56.65 while it traded at 56.00). Stocks and funds are now valued at the live last price, which matches the Freedom24 app. Bonds keep the broker's own valuation.
- **"Today" for Greek stocks.** Freedom24's quote feed reports no change for ATHEX stocks even on days they move, so they always showed 0.00%. The day's move is now worked out from the previous close.
- **Currency conversions.** Only one side of each FX trade was recorded, so every conversion looked like money arriving from nowhere. Both sides are now recorded.
- **Rebuilt portfolio history.** The broker reports trades but not deposits or withdrawals. The rebuilt history used to leave cash negative for years and then make the value jump overnight, which showed up as gains of over 100% and a meaningless best day. Now:
  - Trade amounts and prices are converted into the account currency.
  - A deposit is assumed on the day a purchase needed one.
  - The history starts with the first trade instead of two years back, so all-time figures include early trades.
- **Daily prices from Freedom24 were dated one day early**, because Freedom24 stamps each day's price at midnight Moscow time.

## [1.4.0] - 2026-11-01

A security hardening release. No new migrations. One new optional `.env` setting, `NOTIFICATION_ENCRYPTION_KEY_PREVIOUS`, used only while rotating keys. Everyone has to sign in once after updating.

### Security
- **Data isolation.** Every account, category, transaction and budget id that a request references must now belong to the signed-in user, or the request gets a 404. Before this fix, a signed-in user could:
  - point a transaction, bulk edit, debt payment, recurring expense, goal or category at another user's account or category, which could change that account's balance and reveal its name;
  - read another user's budget through a budget alert rule.
- **Tokens and sessions.**
  - The refresh token moved to an `HttpOnly; Secure; SameSite=Strict` cookie, and the access token is kept in memory only. Neither token is stored in `localStorage` or put in a URL any more.
  - Documents are previewed and downloaded with the `Authorization` header instead of a `?token=` link.
  - Logging out ends every session for that account, including refresh tokens on other devices.
- **Rate limits.**
  - Refresh, logout, reset-password, verify-email and change-password are now rate-limited.
  - A successful login no longer resets the per-IP limit. Before, an attacker could reset it by logging in to their own account between guesses.
- **Security headers.** Every response now carries a Content-Security-Policy, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin` and HSTS. The interactive API docs (`/docs`, `/redoc`, `/openapi.json`) are served only with `DEBUG=true`.
- **Outbound requests.**
  - A personal SMTP server must be on a public host, and it never inherits the server's global SMTP username or password.
  - Web Push endpoints must be `https` on a public host, and they time out after 10 seconds.
  - One failing user no longer stops notification checks for everyone else.
- **AI chat** no longer renders images, so a prompt-injected reply can't send your data to an outside server through an image URL.
- **Uploads** are size-checked as they are read, not after the whole file is in memory.
- **Key rotation.** Stored bank, broker and SMTP secrets can now be re-encrypted under a new key: set `NOTIFICATION_ENCRYPTION_KEY_PREVIOUS`, then run `backend/scripts/rotate_encryption_key.py`. Startup warns in production when `NOTIFICATION_ENCRYPTION_KEY` is unset or the same as `SECRET_KEY`. See [rotating secrets](docs/operations.md#rotating-secrets).
- **Backups.** `scripts/backup-finance-db.sh` creates its files readable by the owner only. It can encrypt backups with [age](https://age-encryption.org) (`BACKUP_AGE_RECIPIENT`) and delete old ones (`BACKUP_RETENTION_DAYS`, default 30).
- **Dependencies.** `python-jose` was replaced by `PyJWT`, which removes `ecdsa`, `rsa` and `pyasn1` from the dependencies.

### Changed
- **Breaking for scripts that use login tokens:**
  - `POST /api/auth/refresh?refresh_token=…` no longer works. Refresh reads the cookie.
  - The login response's `refresh_token` is always `null`.
  - Document links with `?token=` no longer work.
  - API keys (`X-API-Key`) are unaffected.
- On LAN mode over plain HTTP (`http://<host-ip>`), browsers don't keep the `Secure` refresh cookie. Signing in still works, but a page reload signs you out. Put HTTPS in front to keep sessions across reloads. `http://localhost` is not affected.

### Added
- A cross-user test suite (`backend/tests/test_cross_user_routes.py`) tries every `/api` route that takes an id with another user's data, and fails when a new route is added without a case.

## [1.3.3] - 2026-10-30

Adds migration `027`. No new `.env` settings. Migrations apply automatically on start, so [back up first](docs/operations.md#backups).

### Added
- **Portfolio performance that ignores deposits.** The Investments overview now shows time-weighted return, money-weighted return (XIRR), volatility, max drawdown and Sharpe ratio, compared against the S&P 500. Deposits and withdrawals no longer count as gains or losses. When a broker doesn't report them, they are inferred from cash moves that trades, dividends and fees don't explain. (#61)
- **Where your gain came from.** An all-time P&L breakdown splits the total gain into unrealized, realized, dividends, fees, taxes and FX/other, and the parts add up to the total.
- **Fee schedules per account.** Set commission, deposit and withdrawal fees (fixed and/or %) from an account's menu. They apply wherever the broker's data leaves fees out.

### Changed
- Redesigned Investments overview: a KPI strip, a performance tile (Value / Performance vs S&P 500 / Drawdown, 1M to All), a P&L waterfall, a risk tile, allocation donuts, and a sortable holdings table in place of the side rail. Mobile keeps the card list.
- The old balance-based returns chart is gone, since it counted deposits as gains.

### Fixed
- Position history uses each day's exchange rate, and the trade-date rate for cost, instead of today's rate.
- Fees charged under a renamed ticker now move to the new ticker's position.
- Freedom24 day change is worked out from prices when the broker leaves it blank (e.g. ATHEX stocks). If it's still unknown it shows as unknown, not 0.00%.

## [1.3.2] - 2026-10-25

Adds migration `026`. No new `.env` settings. Migrations apply automatically on start, so [back up first](docs/operations.md#backups).

### Fixed
- Reconnecting a bank no longer creates a duplicate account and re-imports its history. Accounts are matched by Enable Banking's stable account hash, since the account id changes with each authorisation. Accounts linked before this fix learn their hash on the next sync, so sync once after updating and reconnect before the old authorisation lapses. Accounts already duplicated by the old behaviour are not merged. (#59)

## [1.3.1] - 2026-10-20

No new migrations and no new `.env` settings.

### Fixed
- A transaction's details no longer crowd the footer with buttons that overlap. Linking a repayment now lives in a **Repayments** box in the body.

## [1.3.0] - 2026-10-20

Adds migration `025`. No new `.env` settings. Migrations apply automatically on start, so [back up first](docs/operations.md#backups).

### Added
- **Shared expenses.** When you pay a bill for a group and friends send you their share, link those repayments to the expense. Totals then count only what you really spent: a €100 dinner repaid with €33 + €33 counts as €34 of spending, and the repayments no longer count as income. One expense can take several repayments and one transfer can cover several expenses. Account balances are unchanged. (#46)
  - Link from the row menu ("Link repayment…" / "Mark as repayment…") or from a transaction's details, which list the links with an unlink button and show what was paid, paid back and counted.
  - Works for bank-synced transactions too; pending ones can be linked once the bank books them.
  - Reports, the CSV export, budgets, trackers, budget alerts, forecasts, insights and the AI advisor all use the amounts after repayments.
- Right-click (or long-press) a transaction to open its actions menu.

### Fixed
- Choosing an action from a transaction's row menu no longer also opens its details behind it.
- The Reports page refreshes after a transaction changes.

## [1.2.0] - 2026-10-05

### Added
- File import wizard is complete: pick the file's date format, choose the account, review rows, skip duplicates, set categories, flip signs, and import. The page explains the accepted file format and offers a template. (#37)
- Import review is a paginated table with search and select-all, and you can name the date, description and amount columns when a file has several candidates.

### Fixed
- Import parser handles Greek bank exports (cp1253, accented headers, metadata lines above the header) and reports unreadable rows instead of dating them today.
- A file import can no longer be confirmed twice.
- `.xls` files can be imported.

## [1.1.0] - 2026-10-05

Adds migration `024`. No new `.env` settings. Migrations apply automatically on start, so [back up first](docs/operations.md#backups).

### Added
- **Multiple API keys.** Create up to 10 named keys from **API Keys**, each read-only (GET requests only) or full access, and revoke them one at a time. The list shows when each key was created and last used.
- **API key guide.** The API Keys page now explains how to authenticate with the `X-API-Key` header, what read-only and full access mean, and lists the main endpoints grouped by area with copy-able `curl` examples.
- **Last login** column on the Admin users table.
- **Delete invite codes** from the Admin page, in any state. Anyone who already registered with a deleted code keeps their account and data.
- **How to invite someone** guide on the Admin page, and used invites now show the user's email instead of an id.

### Changed
- API keys are now stored as hashes and shown once. Your existing key is migrated to a "Default key" with full access, so current integrations keep working.
- API keys can no longer create or revoke API keys; that requires being signed in.
- `/api/auth/api-key` is replaced by `/api/auth/api-keys`. Only the bundled web app used it.

## [1.0.1] - 2026-10-03

No new migrations and no new `.env` settings.

### Fixed
- The app could stall for about 30 seconds, mostly while loading the dashboard, and then return a 500. Authentication and file-upload handlers ran blocking database calls on the event loop, so once the connection pool filled up nothing could release a connection. They now run in the thread pool.
- The AI chat no longer holds a database connection for the whole streamed answer; tool calls and usage bookkeeping use short-lived sessions.
- The investments watchlist refreshes stale prices concurrently under a 5 second limit instead of one ticker at a time, and no longer holds a connection while waiting on Yahoo.
- Investment sync fetches chart-history candles before opening its write transaction, so a slow broker no longer blocks other writes.
- Every request was logged twice (once by uvicorn, once by the app logger). Only the app logger remains.
- A brand-new Docker install started with an empty database: the entrypoint created no tables but still stamped Alembic at head, so account creation failed with `no such table: users`. `init_db()` now registers all models itself. If you hit this, delete the empty `data/finance.db*` files and start again.

### Changed
- Investment sync and the notification check now start 2 minutes and 1 minute after boot instead of immediately, so they don't compete with the first page load after a restart.
- The SQLite connection pool is larger (20 + 20 overflow) with a 10 second timeout, so exhaustion fails fast.

## [1.0.0] - 2026-10-03

First public release.

### Added
- Accounts, transactions (income, expense, transfer, split), categories and categorization rules.
- Budgets, recurring expenses, debts (snowball and avalanche comparison) and goals.
- Reports with saved views, scheduled report emails and CSV export, plus a dashboard.
- Bank sync through Enable Banking (PSD2, read-only), with consent-expiry reminders.
- Investments: Freedom24 and Binance sync, portfolio analytics, ticker comparison, backtesting and scenarios, technical analysis, company research.
- AI advisor through OpenRouter with a model picker, cost caps, skills and an investor profile with undo.
- Email and Web Push notifications with quiet hours and de-duplication.
- Documents, trackers, English and Greek interface, light and dark themes, installable PWA.
- Invite-only registration, email verification, password reset and rate limiting.
- Prebuilt multi-arch (amd64 and arm64) Docker image on GitHub Container Registry.
- Full documentation in [`docs/`](docs/README.md), an ISC `LICENSE`, and CI and release workflows.

### Changed
- The Privacy Policy and Terms pages read the operator's name, contact email and jurisdiction from the server instead of compiled-in values. **Action required:** set `LEGAL_OPERATOR_NAME`, `LEGAL_CONTACT_EMAIL` and `LEGAL_JURISDICTION` in `.env`. Until you do, those pages show a "not configured" notice. See [Configuration](docs/configuration.md#legal-pages).
- `docker-compose.yml` now names the published image. `docker compose pull && docker compose up -d` updates without building.

[Unreleased]: https://github.com/Lefyd24/HomeFinance/compare/v1.6.0...HEAD
[1.6.0]: https://github.com/Lefyd24/HomeFinance/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/Lefyd24/HomeFinance/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/Lefyd24/HomeFinance/compare/v1.3.3...v1.4.0
[1.3.3]: https://github.com/Lefyd24/HomeFinance/compare/v1.3.2...v1.3.3
[1.3.2]: https://github.com/Lefyd24/HomeFinance/compare/v1.3.1...v1.3.2
[1.3.1]: https://github.com/Lefyd24/HomeFinance/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/Lefyd24/HomeFinance/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/Lefyd24/HomeFinance/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/Lefyd24/HomeFinance/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/Lefyd24/HomeFinance/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/Lefyd24/HomeFinance/releases/tag/v1.0.0
