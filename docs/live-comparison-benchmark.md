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

## Household and mixed-product replay

The next benchmark used the running development API at commit `288ace5` as its baseline. Run `node scripts/household-eval.mjs` with the app on localhost port 3000 to repeat the final version. Unrecognised requests can consume provider quota. Each conversation starts in a new session and sends the entire prior UI reply, including the tool results, on the next turn.

The first five conversations cover 18 turns. Their median response time fell from **4,991 ms to 398 ms**. The first replay measured 121 ms. The final replay ran concurrently with the full test suite. All times include the complete response body and exclude the pause between requests. They measure server behaviour, not browser rendering or production latency.

| Shared cases                  | Baseline passes | Final passes | Baseline median | Final median |
| ----------------------------- | --------------: | -----------: | --------------: | -----------: |
| Household total and bundle    |             3/8 |          8/8 |        4,908 ms |       294 ms |
| Separate product comparisons  |            4/10 |        10/10 |        4,991 ms |       597 ms |
| Follow-ups across both groups |            5/13 |        13/13 |        4,158 ms |       378 ms |
| All shared turns              |            7/18 |        18/18 |        4,991 ms |       398 ms |

These checks are stricter than the earlier 36-turn run. A turn needs exactly the expected calls and arguments, with a result for each product. The baseline included six turns where the driver’s age was also sent to medical pricing. Counting those as failures measures input attribution, not six proven premium errors. Other failures included duplicate calls, an omitted household total and an unavailable response to a valid edit. The third and fifth comparison prompts intentionally cover both a longer conversation and the original short medical-and-car flow.

| Conversation                | Changes tested                                    | Baseline ms in turn order | Final ms in turn order |
| --------------------------- | ------------------------------------------------- | ------------------------- | ---------------------- |
| Household budget            | Adults, monthly budget, GP visits                 | 15276, 3152, 2970, 6663   | 1086, 396, 343, 102    |
| Medical, car and loan total | Term, remove loan, revise car value               | 2306, 8999, 7614, 141     | 83, 245, 399, 231      |
| Medical and car             | Car value, adults, medical alone                  | 8619, 3716, 4158, 167     | 727, 378, 1103, 371    |
| Phone and loan              | Term, phone alone, new value                      | 7511, 5235, 5810, 4747    | 1437, 730, 317, 458    |
| Original medical and car    | Medical alone                                     | 10223, 73                 | 774, 467               |
| Income and household size   | Adult count, explicit budget, child age and count | Added after baseline      | 539, 1232, 659, 1216   |

The final runner also checks the requested household categories, monthly and annual sums, the signed budget gap in cents and the budget verdict. It passed **22/22** including the four additional turns. The earlier conversation runner expected the entire income as a budget. It now checks the app's existing suggested budget calculation instead. A stated spending limit replaces the estimate. This is an application assumption and is labelled in the household decision.

These examples use synthetic English prompts. The improvement comes from reusing validated inputs and running the local pricing engines directly. The model remains available for requests outside the recognised patterns. The test does not establish accuracy on arbitrary phrasing, verify external rates or measure a change in model inference speed.
