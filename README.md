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
| `STUDENT_AREA` | Secret, optional | The school district, e.g. the county. Kept out of this public repo |
| `DAILY_LIMIT` | Text, optional | Messages per day, default 300 (needs a KV binding named `KV`) |
| `GOOGLE_TTS_KEY` | Secret, optional | Google Cloud API key, restricted to **Cloud Text-to-Speech API** only. Turns on the natural voice |
| `TTS_VOICE` | Text, optional | Chirp 3: HD voice for all languages, default `Achird`. `TTS_VOICE_EN`, `TTS_VOICE_ES`, `TTS_VOICE_HE` override one language |
| `TTS_MONTHLY_CHARS` | Text, optional | Characters sent to Google per month before switching to device voices. Default 900000 (Google's free tier is 1,000,000) |

## Natural voice

`relay/tts.js` reads text with Google's Chirp 3: HD voices in English, Spanish and Hebrew. Every clip is saved in the R2 bucket `papt-tts` (binding `TTS`) and replayed from there for free. A monthly character count in KV stops calls to Google at `TTS_MONTHLY_CHARS`, so the free tier is never passed; Google has no monthly cap of its own. Until the 1st, and whenever the relay can't make a clip, the app uses the device voices. The parent gets one inbox note when the month's allowance runs out.

