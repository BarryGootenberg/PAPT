# PAPT

A private AI tutor app for one 7th grader. The tutor never does homework: it checks work the student already did, gives hints, teaches, and runs a boss fight at the end.

## What is in this repo

| File | What it is |
|---|---|
| `index.html` | The app (served by GitHub Pages) |
| `bossfight.html`, `art/` | Boss Fight practice arena and its artwork |
| `relay/worker.js` | The relay. Paste it into a Cloudflare Worker. It holds the secrets and talks to Claude |

## What must never be in this repo

API keys, the family code, GitHub tokens, the student's profile, homework photos, or session results. Secrets live only in the Cloudflare Worker's settings. Results live only in the private `PAPT-data` repo.

## Relay settings (Cloudflare > Worker > Settings > Variables and Secrets)

| Name | Type | Value |
|---|---|---|
| `ANTHROPIC_API_KEY` | Secret | Anthropic API key |
| `FAMILY_CODE` | Secret | A long code only the parent knows |
| `GITHUB_TOKEN` | Secret | Fine-grained token, `PAPT-data` only, Contents: Read and write |
| `ALLOWED_ORIGIN` | Text | `https://barrygootenberg.github.io` |
| `DATA_REPO` | Text | `BarryGootenberg/PAPT-data` |
| `MODEL` | Text, optional | Default `claude-sonnet-5-5` |
| `DAILY_LIMIT` | Text, optional | Messages per day, default 300 (needs a KV binding named `KV`) |
