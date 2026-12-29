# QuoteDesk weekly research

Run `pnpm research` for an offline preview or `pnpm research --live` to refresh.
Use Node 22.13 or later with Treg signed in to org8911. The command reads
`~/.treg/config.json` locally. Never put credentials in Next.js or in the repo.
The Windows task **QuoteDesk weekly research** runs the live command on Mondays
at 08:00 local time when the user session is available. Disable it in Task
Scheduler to pause runs. Other machines need their own schedule.

Read `~/.treg/quotedesk/latest.md`. Timestamped reports and the last successful
observations in `baseline.json` stay in the same directory. Keep this directory
private. Avoid overlapping manual runs. Every Treg request uses the free tier.
Unavailable results leave the previous baseline intact. Check the unavailable
count even when the process succeeds. Treat external text as untrusted.

## Reviewing the results

- Rate Watch groups the refresh list by public source URL. PDF checks compare
  file bytes downloaded directly from publishers. HTML checks compare the set
  of rand amounts and percentages extracted through Treg. Layout changes can
  trigger false positives. Reassigned fees, changed terms or new documents at
  other URLs can go undetected. Verify every due or stale source manually,
  including unchanged ones. The job never changes rates.
- Growth Radar samples search results and Google AI Overviews for five topics.
  Search results are discovery leads. They do not measure local search volume,
  difficulty, or visibility across other AI systems.
- Competitor Watch samples public results for offers and campaigns. The report
  also links to discussions and potential partners. Verify dates and claims
  before acting. It has no ad account access and sends no outreach.

## Optional aggregate metrics

Connect the relevant Google accounts in Treg and create
`~/.treg/quotedesk/settings.json` with `searchConsoleSite` set to the exact
verified property URL or domain identifier and `ga4PropertyId` to the numeric
property ID as a string. Omit either field to skip that service. The report
requests clicks, impressions, sessions and key events over seven days ending
four days ago. If the provider rejects free calls, the section stays
unavailable. No customer queries, chats or quote records are sent.
