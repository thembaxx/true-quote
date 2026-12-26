# QuoteDesk live comparison benchmark

26 December 2026 · Local development server · Synthetic prompts only

Keep Gemini 3.5 Flash Lite as the primary model. The larger Flash model was slower on this workload and frequently unavailable. GPT-6 Luna was close to Flash Lite on completed calls. These measurements do not justify changing the configured provider order.

## Live model routing

Each request used the installed AI SDK, the app's system rules and typed tools, one generation step, and no automatic retries. The test used the 18 prompts in `scripts/llm-routing-eval.mjs` and a building insurance prompt for a house worth R1 500 000 at age 42. The app's intake gate and deterministic parser were deliberately outside this test. A match requires the expected tool, both tools for the mixed request, or no call for a gated question. This measures routing, not the accuracy of every answer.

| Model                 | Requests including retries | Completed | Matches out of 19 prompts | Median completed request |
| --------------------- | -------------------------: | --------: | ------------------------: | -----------------------: |
| Gemini 3.5 Flash Lite |                         20 |        19 |                        19 |                   2.51 s |
| GPT-6 Luna via Flovia |                         22 |        19 |                        18 |                   2.60 s |
| Gemini 3.5 Flash      |                         23 |        14 |                        14 |                  17.44 s |

Flash Lite had one rate-limit error. Flovia had three provider errors and asked for a plan before pricing a GP visit. That clarification is defensible but missed the routing rubric. Flash had four HTTP 503s, two HTTP 429s and three timeouts. Contents, life, GP, hospital lookup and the declined-details case did not complete on Flash. Initial timeouts were 30 seconds and later attempts allowed 40 seconds. Calls were paused after consecutive failures and resumed in separate batches. Medians exclude failed requests. The samples are small, collected under varying load and include no quality rating for provider prose.

## Actual comparison conversations

Run `node scripts/conversation-eval.mjs` with the app running on localhost port 3000. This uses provider quota. The runner sends the first prompt and then the full assistant UI message with the follow-up, preserving real tool outputs. It prints one JSON record per turn. The endpoint can use local pricing engines, a gate card or a live model. Times cover the complete HTTP response and exclude browser rendering. The first request may include compilation.

The first replay passed 30 of 36 turns. The second passed 36 of 36. Checks look for the expected number and kind of tools, required input values and output presence, or the expected card or prose. Extra optional fields are allowed. The checks do not independently verify every price, confirm a provider's current terms or grade prose. The replay used the same synthetic prompts as the saved runner. The runner also checks for empty insurance and household result lists.

| Conversation                    | Initial request before / after (ms) | Follow-up before / after (ms) |
| ------------------------------- | ----------------------------------: | ----------------------------: |
| Personal loan                   |                         4053 / 1268 |                   11101 / 375 |
| Home loan                       |                            76 / 216 |                   5275 / 2277 |
| Credit card repayment           |                           273 / 232 |                    7107 / 681 |
| Credit card limit               |                            99 / 439 |                     120 / 604 |
| Car insurance                   |                           133 / 153 |                      58 / 116 |
| Phone insurance                 |                            68 / 151 |                    9387 / 111 |
| Contents insurance              |                            68 / 244 |                      63 / 116 |
| Building insurance              |                           123 / 155 |                    5907 / 177 |
| Life insurance                  |                           109 / 101 |                       86 / 72 |
| Medical aid                     |                           115 / 155 |                     108 / 263 |
| Annual medical costs            |                           258 / 416 |                     215 / 394 |
| Household total                 |                         8947 / 8522 |                  9932 / 10633 |
| Vehicle loan                    |                            90 / 256 |                    6126 / 273 |
| Medical aid and car cover       |                       13076 / 14581 |                     101 / 235 |
| Missing details                 |                            46 / 153 |                      88 / 263 |
| Network coverage and definition |                         7961 / 9631 |                   1261 / 2909 |
| GP visits                       |                           736 / 274 |                   15489 / 826 |
| Co-payment and excess           |                         5374 / 3905 |                   4378 / 2654 |

Median follow-up latency fell from 2,820 to 324 ms. Across all 36 turns the median rose from 237 to 268 ms. The ten targeted corrections fell from 6,017 to 225 ms at the median. These include three earlier fast refusals. Household and mixed comparisons remain slow. Development server compilation and concurrent local checks affect latency.

The personal loan correction previously triggered unrelated insurance searches with an invented age. Car, contents and life corrections produced unavailable cards. The GP revision made redundant calls after the annual calculation. A network definition was treated as a coverage lookup. The updated parser revalidates narrowly recognised changes against the tool schema. Category pauses and stale-data guards still run.

## Separate explanation check

Manual review after the second replay caught an overstatement about full payment at network hospitals. The revised prompt distinguishes network membership from payment guarantees and avoids universal claims about co-payments. The network lookup now returns an unavailable card locally. The explanatory follow-up remains available. The distinction was checked against the [Council for Medical Schemes guidance](https://www.medicalschemes.co.za/pmb-questions/).

| Flash Lite explanation | Medium reasoning | Low reasoning |
| ---------------------- | ---------------: | ------------: |
| Hospital network       |          3448 ms |       4248 ms |
| Co-payment             |          6330 ms |       2764 ms |
| Contrast with excess   |          6246 ms |       2575 ms |

One sample per setting per question is directional. Lower reasoning is limited to explanation-only turns. Pricing tool selection retains medium reasoning. The full replay above predates this final prompt and reasoning adjustment. The affected two conversations were rerun separately.
