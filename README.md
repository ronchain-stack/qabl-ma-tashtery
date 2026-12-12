# قبل ما تشتري — Before You Buy

Paste a Solana token address, get one plain-Arabic read of the risks that matter: **liquidity, pool age, holder concentration, mint authority and sell pressure**, with the reason for every number.

Built for the [Long Tail hackathon](https://superteam.fun/earn/hackathon/long-tail) (Coingecko API × Superteam), Consumer Apps track.

Most token-safety tools dump a dashboard on you in English and leave you to work out what a 42% top-10 concentration or an open mint authority actually means. Someone who just saw a token in a Telegram group needs one line: what is risky here, and why. This does that in Arabic, in one screen, with no wallet connection and no sign-up. It explains the data so you can decide for yourself; it does not tell you what to buy or sell.

## Demo video

A 75-second walkthrough, recorded on the live app: [qabl-ma-tashtery-demo.mp4](https://github.com/ronchain-stack/qabl-ma-tashtery/blob/main/2-qabl-ma-tashtery-demo.mp4) (also in this repo).

## Screenshots

| The screen | A major token | A freshly launched one |
| --- | --- | --- |
| ![Start](https://github.com/user-attachments/assets/d87560ab-6f2a-4e3b-9f02-1fe7970dd036) | ![JUP verdict](https://github.com/user-attachments/assets/a02c6224-2ec2-4b49-92ba-2175b6802a57) | ![Risky token verdict](https://github.com/user-attachments/assets/539578b7-8d29-42ec-b600-5fe2a675a45b) |

All three are the live app at [qabl-ma-tashtery.falconron.workers.dev](https://qabl-ma-tashtery.falconron.workers.dev/), real Coingecko data, no mocked numbers.

## What it does

1. You paste a Solana token mint address (or open a shared link `/?token=<address>`).
2. The Worker pulls that token's Coingecko onchain data.
3. Five checks run against fixed thresholds: liquidity, pool age, top-holder concentration, mint/freeze authority, and recent sell pressure.
4. You get a verdict (خطر عالي / خطر متوسط / مقبول), a one-paragraph summary, and one explanation line per check.

No price predictions, no buy button, no portfolio, no login. The API key stays in the Worker; the browser never sees it.

## How it works

```
browser  ──GET /?token=<mint>──────────►  Cloudflare Worker  ──►  Coingecko Pro API
         ◄──GET /api/check?token=<mint>──  (key in secret, 60s cache)   (/onchain/...)
```

- `index.js` — Worker: serves the page, validates the address, caches each token's result for 60 seconds, maps upstream errors to plain Arabic messages.
- `coingecko.js` — the four API calls, normalised into one small object.
- `verdict.js` — the rules. Pure functions, thresholds at the top of the file, each factor returns a level plus the Arabic line shown to the user.
- `ui.js` — the page. One HTML string, no framework, no build step.

## How Coingecko API is used

All data comes from the Coingecko Pro API (`https://pro-api.coingecko.com/api/v3`), network id `solana`:

| Endpoint | What the product takes from it |
| --- | --- |
| `/onchain/networks/solana/tokens/{address}/info` | name, symbol, image, holder count, top-10 holder distribution, **mint authority**, **freeze authority** |
| `/onchain/networks/solana/tokens/{address}/pools` | the token's top pool: liquidity in USD, pool creation time, price, 24h change, 24h volume |
| `/onchain/networks/solana/tokens/{address}/top_holders` | the largest holder's share, for the concentration line |
| `/onchain/networks/solana/pools/{pool}/trades` | the last trades on the top pool, split into buy and sell USD volume |

The data is not decoration: every one of the five verdict factors is computed from it, and a token with no pool at all gets its own verdict ("no market to sell into"). Results are cached for 60 seconds to stay well inside the rate limit.

## How Solana is used

The product is Solana-native end to end: the input is a Solana mint address, validated as base58, and every data call is Solana onchain data (Solana tokens, Solana pools, Solana trades). Pool age, liquidity and sell pressure are read from Solana DEX pools, and the mint/freeze authority flags are the Solana token program's own authorities. A shared link carries the mint address, so a verdict can be forwarded in a Telegram group.

## Run it

```bash
npm install -g wrangler
cp .env.example .dev.vars      # then put your Coingecko Pro key in .dev.vars
npx wrangler dev               # http://localhost:8787
```

Deploy:

```bash
npx wrangler secret put COINGECKO_API_KEY   # paste the key when prompted
npx wrangler deploy
```

The key is never committed: `.env` and `.dev.vars` are gitignored, `.env.example` holds a placeholder, and the page only talks to the Worker.

## Tests

```bash
npm test
```

The tests stub the Coingecko responses with realistic payloads and run the whole Worker path (validate → fetch → judge → JSON) for four token shapes: a fresh pool with open mint authority, a healthy token, a middling one, and a token with no pool. They also assert the key never appears in a response.

`node preview.mjs` builds a self-contained preview of the page with mocked data for design work.

## Thresholds

Every number the verdict uses is a constant in `verdict.js`:

| Check | Medium risk | High risk |
| --- | --- | --- |
| Liquidity in the top pool | under $20,000 | under $5,000 |
| Pool age | under 72 hours | under 24 hours |
| Top-10 holder share | over 40% | over 60% (capped at medium when the token has 5,000+ holders and $250k+ liquidity, because that list is mostly pools and exchanges) |
| Mint or freeze authority still open | — | open |
| Sell share of traded USD (last 300 trades) | over 60% | over 75% |

These are deliberately blunt and public: a user can see exactly why they got their answer, and tune it.

## Limitations, stated plainly

- **Not financial advice.** The app says so on screen and here. It describes risk signals; it cannot see a dev's intentions.
- Holder distribution from Coingecko is marked beta and includes pools, exchanges and treasuries, so "top holders" can look more concentrated than the real float. The app says this in the explanation line, and on a broadly held, liquid token it will not call concentration high risk on its own.
- A token can pass every check and still go to zero. The verdict says "no obvious danger signs", not "safe".
- One pool is judged: the token's largest by liquidity.
- Coingecko's coverage of very new tokens can lag by minutes, which is exactly when a scam token is most dangerous. When data is missing, the factor says "not known" and counts against the token rather than in its favour.

## Attribution

Market and onchain data by [Coingecko](https://www.coingecko.com/en/api), shown with attribution in the page footer, per the [attribution guide](https://docs.coingecko.com/docs/attribution-guide).
