# Insurer gateway and Root sandbox

Phases 0 and 1 of the [integration plan](research/sa-insurer-integrations.md) are internal test infrastructure. The customer desk continues to compare published tariffs and manually confirmed amounts. No browser interaction, chat, saved quote, callback or model tool invokes this route.

## Offline check

Run `pnpm insurance:sandbox` without credentials. It checks the historical [Root package example](https://docs.rootplatform.com/reference/quote-package) against the adapter. It preserves the original 2023 timestamp. The display premium is 18,749 cents per month and twelve level payments total 224,988 cents. The base premium is excluded. This example is expired and has no claim cost.

Run `pnpm exec vitest run tests/unit/insurance-sandbox.test.ts` to exercise the HTTP handler, adapter and reconciliation with mocked transport. These tests do not contact an insurer.

## Optional authenticated exercise

Start with the [Root access steps and Guardrisk device pilot](research/guardrisk-device-pilot.md). Use only a South African sandbox organisation. Root's public gadget request is an example. The network exercise uses the synthetic Dinosure payload from [Root Workbench commands](https://docs.rootplatform.com/docs/workbench-commands) under `rp invoke`. Use an existing compatible draft module. Do not run the full Workbench issue command. Confirm your module supports that sample, returns the requested cover and includes its module type, definition ID, monthly ZAR display premium and issue time.

In the ignored `.env.local` file set the following values, or inject them into a trusted Node process.

| Variable                    | Purpose                                                                                                                                  |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `INSURANCE_SANDBOX_ENABLED` | Set to `1` only for the exercise. Defaults to off.                                                                                       |
| `ROOT_SANDBOX_MODULE`       | Your organisation's compatible draft module identifier.                                                                                  |
| `ROOT_SANDBOX_API_KEY`      | Environment-specific key with quote creation and retrieval access only.                                                                  |
| `INSURANCE_SANDBOX_TOKEN`   | Required only for the HTTP route. Use a separate randomly generated operator secret of 32–256 printable ASCII characters without spaces. |

Never use public environment variables or production keys. With the configuration above, `pnpm insurance:sandbox --live` makes real requests **only to the sandbox**. It uses the registry directly. The CLI does not start a server or require the HTTP token. Turn the switch off afterwards. Do not retry an ambiguous timeout until the operator checks Root for an existing package.

The [South African sandbox host and Basic authentication](https://docs.rootplatform.com/reference/getting-started-1) are fixed in the adapter. It sends a single [create request](https://docs.rootplatform.com/reference/create-quote) with `version=draft` and then a [retrieve request](https://docs.rootplatform.com/reference/retrieve-a-quote) for each returned package. It never creates a policyholder, application or policy. The [one-week expiry](https://docs.rootplatform.com/docs/policy-issuing) applies to this adapter only. No excess, payout, underwriting decision or acceptance is inferred.

## Operator route

A trusted server client can POST JSON to `/api/insurance/quotes` with `Authorization: Bearer <operator token>`. Generate a fresh UUID for each deliberate exercise. The following example shows the entire permitted body.

```json
{
  "provider": "root",
  "scenario": "workbench-demo-v1",
  "requestId": "e2569257-8b52-431a-93bb-257a18f637db",
  "confirmSyntheticTest": true
}
```

The handler accepts no customer answers, quote references, endpoints or credentials in the body. It returns a private, uncached `test_only` result with ordinal options, issue and expiry times, billing basis and integer cents. No carrier reference, internal price, restricted data or upstream text leaves this boundary. Never promote this result into the live quote types.

- A disabled route returns 404. Missing or incorrect operator authorisation returns 401 when enabled. Malformed, cross-origin, oversized and non-JSON requests fail before dispatch.
- Each instance admits six requests per minute per client and twenty overall after authentication. It reserves request IDs for fifteen minutes, including in-flight and failed requests. Duplicates return 409, rate limits 429. Restarting the instance clears these guards. Use a shared durable reservation store before scaling or supporting chargeable requests.
- The exchange has a twelve-second deadline, a 128 KiB response limit per fetch and a maximum of eight options. Unsupported configuration returns 503. Timeout or cancellation returns 504. Partner failures, missing or inconsistent terms, expired packages and invalid responses return 502. The whole exercise fails if one option cannot be reconciled.

## Adding an adapter

1. Implement [SandboxAdapter](../src/lib/insurers/gateway.ts) with a fixed server-owned synthetic scenario, a create method and a retrieve method. Pass the abort signal to every request. Refuse redirects and validate the provider's payload, units, risk and product version.
2. Map to the shared monetary and validity fields. Keep a provider reference and revision for reconciliation only. Distinguish carrier fees from the full customer price. Reject unknown billing bases. Register a lazy factory with its own credential checks in the [registry](../src/lib/insurers/registry.ts).
3. Test create and retrieval parity, partial failure, stale terms, duplicates and sensitive response fields. Leave the desk untouched. A production adapter needs a separate authorised questionnaire, approved distribution and disclosure terms, recorded customer instructions, session ownership, durable replay control, retention and risk-specific verification before any live result is eligible for comparison.
