# SourceCheck — testing instructions for judges

## Option A: install SourceCheck on your own Atlassian site (2 minutes)

1. Open the installation link: https://developer.atlassian.com/console/install/3a0dc824-e3c6-4261-a3f3-e8cf5de62323?signature=AYABeDFymzQuJeGNw673%2BKhBMYYAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBSk5B9mmoDIwcOYzE5UKVUAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDGLml17hK97vW1ZCtAIBEIA7KpQtw1PF9OrFISXGKMs%2FJDE7Iyzi6eS4WjrmHL2js00jkkFjSZQP2dY6TlBCtnl09JjYcvkkMsVb5pEAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGmHTcMkf9qlaDB2yc35DZ1AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMC4jwQ3jZc1JNv1%2F8AgEQgDt%2Fj0jL2dMcGPzIG2Rik11svwEdX8zAj%2F1EzfRTOSXxIrA6o9et1X7YBB6QT3qr%2B46j1zDIeOA%2Fp25%2FQAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAYPGK4o3W%2Bucxd6H%2B8ei3dsAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAw4EuT4d5nIW9dGPyYCARCAO8pi62HcKC%2FsvYJfeAZeBqjPDs4qvVBSj1hzFXu0YQvabaipKaGGy7acBWqmUF1Xg3GLeFAf9YHJVRWlAgAAAAAMAAAQAAAAAAAAAAAAAAAAAKv%2BH35dEZBHXVU0v6IcSuf%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI7dXSYLqhCHdYFES15%2BBZS4T%2BVoW2TRnLwQb0xVQtVcsx6TdEXbs7fEobgMDXfplX%2B22nvMlSpvMUsufeO4nfxOB8%3D&product=confluence&product=jira
2. Choose a site that has Confluence (Jira optional — only needed for the
   status-conflict check) and accept the scopes
   (`read:page:confluence`, `read:space:confluence`,
   `read:confluence-content.all`, `read:jira-work`).
3. Open **Rovo Chat** on that site, pick the **SourceCheck** agent, and
   try the starters below.

Note: the app only sees spaces its app user is allowed to view. If a space
returns "not found", it is restricted — pick a space that is open to all
users of the site.

## Option B: watch the demo

- Demo video (under 5 minutes): **VIDEO_URL_TO_BE_FILLED**
- The video shows the live agent on a provisioned demo site auditing the
  "Tally KB" knowledge base: 25 stale pages listed, a full page audit
  (freshness 0/100), and 2 unsourced claims flagged.

## Prompts to try (Rovo Chat → SourceCheck agent)

1. "List the stale pages in the Tally KB space (key TK)"
   → a table of stale pages with age in days and severity.
2. "Audit the page 'How Can I Convert Money'"
   (or give any page ID from your own site)
   → freshness score, unsourced claims, Jira conflicts.
3. "Check whether the claims on page <pageId> have sources"
   → the claims found and which ones lack a source.

Space inputs accept a **space key** (e.g. `TK`) or a numeric space ID —
the app resolves keys to IDs itself.

## MCP surface

The same three tools are exposed through the app's `rovo:mcp` server:
`audit-page`, `list-stale-pages`, `check-claim-sources`. After installing,
a custom agent in **Rovo Studio** can call them; third-party MCP clients
can connect to `https://mcp.atlassian.com/forge/<appId>` once a site admin
enables external exposure (app ID:
`ari:cloud:ecosystem::app/3a0dc824-e3c6-4261-a3f3-e8cf5de62323`).

## Companion skill

`skill.md` in the project repository documents how an agent should call
the SourceCheck tools and interpret their results (severity thresholds,
what "unsourced" means, and the access caveat above).
