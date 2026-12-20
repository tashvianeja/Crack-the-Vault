# Lighthouse

Run against http://localhost:3212 (production build) on 2026-12-20.
Full reports: reports/lighthouse/mobile.html and reports/lighthouse/desktop.html.

| Preset | performance | accessibility | best practices | seo |
|---|---|---|---|---|
| mobile | 95 | 100 | 100 | 100 |
| desktop | 100 | 100 | 100 | 100 |

- mobile: first contentful paint 0.8 s, largest contentful paint 0.8 s, total blocking time 260 ms, layout shift 0
  Audits under 90:
  - Total Blocking Time (83)
  - Max Potential First Input Delay (48)
  - Reduce unused JavaScript (50)
  - Legacy JavaScript (50)
  - Network dependency tree (0)
  - Render-blocking requests (0)
- desktop: first contentful paint 0.2 s, largest contentful paint 0.2 s, total blocking time 10 ms, layout shift 0
  Audits under 90:
  - Reduce unused JavaScript (50)
  - Legacy JavaScript (50)
  - Network dependency tree (0)
  - Render-blocking requests (0)
