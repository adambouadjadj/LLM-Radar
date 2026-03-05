# LLM Radar — AI-Powered GEO Monitoring Tool

Track and analyze brand visibility across ChatGPT, Perplexity, Gemini and other LLMs.

> **Status:** In active development — v1 private beta

---

## What it does

LLM Radar monitors how and where a brand appears in AI-generated responses across major LLM platforms. As generative search reshapes organic visibility, traditional SEO metrics no longer capture the full picture. LLM Radar fills that gap by systematically querying AI engines, analyzing brand mentions, and tracking visibility trends over time.

---

## Features

- **Multi-LLM monitoring** — Query ChatGPT, Perplexity, Gemini and other LLMs simultaneously to benchmark visibility across platforms
- **Fan-out query analysis** — Auto-generate semantically varied prompts from a seed query to capture the full surface area of brand exposure
- **Competitive benchmarking** — Compare brand presence against competitors within the same AI-generated responses
- **Sentiment analysis** — Evaluate the tone and context of brand mentions, not just their presence
- **Historical tracking** — Store and visualize visibility trends over time to measure the impact of GEO/AEO initiatives

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js |
| Server | Express |
| Database | Supabase (PostgreSQL) |
| LLM APIs | OpenAI API, Perplexity API |
| Frontend | Vanilla JS, Tailwind CSS |

---

## Getting Started

### Prerequisites

- Node.js 18+
- Supabase account
- OpenAI API key
- Perplexity API key

### Setup

1. Clone the repo
   ```bash
   git clone https://github.com/zhanpyu/LLM-Radar.git
   cd LLM-Radar
   ```

2. Install dependencies
   ```bash
   npm install
   ```

3. Configure environment variables
   ```bash
   cp .env.example .env
   # Fill in your API keys in .env
   ```

4. Run database migrations
   ```bash
   npm run migrate
   ```

5. Start the server
   ```bash
   npm run dev     # development
   npm start       # production
   ```

---

## Project Structure

```
LLM-Radar/
├── public/             # Static frontend (HTML, CSS, JS)
├── src/
│   ├── agents/         # LLM query agents
│   ├── monitors/       # Brand monitoring logic
│   ├── llm/            # LLM config and prompt templates
│   ├── db/             # Database client and config
│   ├── services/       # Business logic layer
│   ├── controllers/    # Route handlers
│   └── server.js       # Entry point
├── scripts/db/         # Database utilities and migrations
├── .env.example        # Environment variables template
└── package.json
```

---

## License

MIT
