# alpaca-dashboard

Public, sanitized performance dashboard for automated AI & quantamental paper trading experiments.

**Live URL:** https://prestontai.github.io/alpaca-dashboard/

## Data Privacy & Security
- Contains **only** normalized performance metrics (`Indexed 100`, `Return %`, `Drawdown %`, Sharpe/Sortino, Rank IC, execution bps), exact ticker allocations in `%`, and sanitized run uptime statuses.
- Raw dollar balances, order dollar amounts, brokerage account IDs, order UUIDs, news headlines, prompts, and raw errors are strictly stripped before publishing.
- Updated automatically from the private `prestontai/alpaca` repository via `export_public_dashboard.py` and `.github/workflows/publish_dashboard.yml`.

> **Disclaimer:** Simulated paper trading experiment. Not financial advice.
