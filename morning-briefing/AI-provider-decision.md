# Morning briefing: which AI writes the brief

*Decision made 11 Dec 2026. Prices and free limits change often, so check the sources below before relying on them.*

**Decision:** the client editions of the morning briefing (both Apps Script files in this folder) use **Groq's free plan** with the model `openai/gpt-oss-120b`. Claude is still built in and can be switched on with one setting. The founder's own brief is unchanged: it runs as a Claude scheduled task on the founder's Claude account, with no API key.

## Why we moved off the Claude API

The goal was to run the client editions without paying for an AI API. One brief sends roughly 4,000 tokens of data (calendar, emails, tasks) and gets back about 600. That size is an estimate, not a measurement.

| Option | Cost per brief | Cost per month (22 weekdays) |
| --- | --- | --- |
| Claude Haiku 5.5 ($0.10 / $0.50 per million tokens in / out) | about $0.0007 | about $0.02 |
| Claude Sonnet 5.5 ($2 / $10 per million tokens), the scripts' previous default | about $0.014 | about $0.31 |
| Groq free plan | $0 | $0 |

The Claude cost is small. The decision was still to start clients on a free option, and to keep Claude one setting away.

## Why Groq, of the free options

The brief reads a founder's email, so the deciding question was whether the provider trains AI models on that data.

| Provider | Free allowance (11 Dec 2026) | Uses API data for training? | Verdict |
| --- | --- | --- | --- |
| **Groq** | Free plan; one brief a day is far below the limits | No; but it stores inputs and outputs for up to 30 days unless Zero Data Retention is on | **Chosen** |
| Google Gemini (free tier) | Yes; limits vary by model | Yes: free-tier data is used to improve Google's products, and people may review it | Not suitable for client email |
| Mistral (free plan) | Yes | Yes by default; can be switched off | Risky: depends on each client switching it off |
| OpenRouter (free models) | 50 requests a day | Depends on the upstream provider; many free ones train | Risky |
| Cloudflare Workers AI | 10,000 free units a day | Not checked | Possible later; needs a Cloudflare account and more setup |
| Cerebras | No longer free: a $5 trial that ends after 30 days | Not checked | Not free |
| GitHub Models | Prototyping limits only; two sites say it shut down in 2026 (unconfirmed) | Not checked | Not suitable |

## How the scripts use Groq

- **Model:** `openai/gpt-oss-120b`, listed by Groq as a production model with no shutdown date. The Llama models Groq used to offer free (`llama-3.1-8b-instant`, `llama-3.3-70b-versatile`) were shut down on 16 Aug 2026.
- **Settings:** `reasoning_effort: 'low'` and `include_reasoning: false`, so the reply holds only the brief, and `max_completion_tokens: 2000`.
- **One prompt:** Groq and Claude get exactly the same prompt text (`briefPrompt_`). A test checks this.
- **Size guard:** Groq's rate-limits page listed 30 requests a minute, 1,000 a day, 8,000 tokens a minute and 200,000 tokens a day on 11 Dec 2026. To stay under 8,000 tokens a minute, the data sent is capped at `MAX_DATA_CHARS` (14,000 characters). On a heavy day the script keeps overdue tasks first, then High-priority ones, then the soonest due, plus the newest emails. The brief then opens with "Note: left out N lower-priority tasks…".
- **Failures:** if Groq's limit is used up (HTTP 429) or it returns an empty reply, the run stops with a clear error. Nothing is emailed or saved, so running it again later the same day still works. A scheduled run that fails sends Google's trigger-failure email.

## Risks and open points

- **Limits can change.** Groq's limits page notes exceptions, and one blog reports a cut planned for 14 Dec 2026 (not confirmed by Groq). Each account's real limits are in console.groq.com under Settings → Limits.
- **Brief quality is not yet checked.** The tests use a canned reply, so they check what is sent, filtered, saved and emailed, not how well `gpt-oss-120b` writes, especially from Hindi or Hinglish emails. The first real `previewBriefing` run will check this.
- **Data still leaves Google.** Calendar titles, email subjects and snippets, and tasks go to Groq. By default Groq may store inputs and outputs for up to 30 days for reliability and compliance. Each client should turn on Zero Data Retention. Login and verification-code emails are filtered out before anything is sent.

## Setup for a client (Groq)

1. At console.groq.com, open **API Keys** and create a key. Then open **Settings → Data Controls** and turn on **Global ZDR**. It is off by default. It also switches off Batch and Fine-tuning, which the brief doesn't use. The minimum is **Inference APIs ZDR**. Reload the page and check it shows Enabled.
2. In the Apps Script project, open **Project Settings → Script properties** and add `GROQ_API_KEY` with that key. Never paste a key into the code.
3. Run `dryRunBriefing`. It makes no AI call and shows what would be sent. Then run `previewBriefing`, which writes the brief to the log without sending it. If both look right, run `turnOnDailyBrief`.

## Switching to Claude

In `CONFIG`, set `AI: 'claude'` (the model is `CLAUDE_MODEL`, by default `claude-sonnet-5-5`). Add `ANTHROPIC_API_KEY` in Script properties. If you're no longer on Groq's free limits, you can raise `MAX_DATA_CHARS`.

## Tests

`node tests/test_morning_briefing_cases.js` runs 19 mock cases on both editions, with no network and no keys. Tests T16 to T20 cover this change:

| Test | Checks |
| --- | --- |
| T16 | The Groq request: endpoint, model, reasoning settings, prompt as the system message, and the key only in the header |
| T17 | Free limit used up (429): a clear error, and nothing sent or saved |
| T18 | Empty reply: an error instead of a blank brief |
| T19 | 200 long tasks and 25 long emails: the data stays under 14,000 characters, all overdue tasks are kept, and the brief says what was left out |
| T20 | The Claude option still works, with the identical prompt |

## Sources

- Groq: [models](https://console.groq.com/docs/models), [rate limits](https://console.groq.com/docs/rate-limits), [reasoning](https://console.groq.com/docs/reasoning), [API reference](https://console.groq.com/docs/api-reference), [deprecations](https://console.groq.com/docs/deprecations)
- Gemini: [pricing](https://ai.google.dev/pricing), [API terms](https://ai.google.dev/gemini-api/terms), [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)
- Mistral: [Experiment plan](https://help.mistral.ai/en/articles/455206-how-can-i-try-the-api-for-free-with-the-experiment-plan), [opting out of training](https://help.mistral.ai/en/articles/455207-can-i-opt-out-of-my-input-or-output-data-being-used-for-training)
- OpenRouter: [FAQ](https://openrouter.ai/docs/faq), [free LLM APIs compared](https://openrouter.ai/blog/tutorials/free-llm-apis-compared/)
- Cloudflare: [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)
- Cerebras: [rate limits](https://inference-docs.cerebras.ai/support/rate-limits)
- GitHub: [GitHub Models](https://docs.github.com/en/github-models/use-github-models/prototyping-with-ai-models)
- Claude prices: Anthropic's published API prices, as listed on 3 Nov 2026
