# Current review
- [x] Show the entire cover photograph on portrait mobile, tablet and desktop; verified at 390, 768 and 1280 pixels.
- [x] Review payment safeguards: eight existing tests pass; deployed webhook rejects unsigned events with 503 because verification is not configured. No successful live payment verified.
- [x] Review business connections: forms exist; deployed handler rejects unauthenticated access. Real provider credentials and end-to-end checks are still required.
- [x] Review external destinations: Taste Flow returns 200; Agent demo and Flow Studio return 404.
- [x] Apply compatible dependency security updates; remaining advisories require migration beyond currently pinned compatibility ranges.
- [ ] Resolve public resource-type access finding after owner chooses the intended public audience.
- [ ] Replace broken external destinations after owner supplies current URLs.

# Launch backlog identified by this review
- Stripe: configure live catalog and signed webhook, then exercise payment, provisioning, renewal and cancellation.
- Connections: validate each customer's Apify, Notion and mail account; connect Apify search and confirmed mail delivery to B2B (currently opens the email application and marks sent without delivery confirmation).
- Marketing: goal-based growth advisor, campaign/creative drafts and provider-authorized publishing are not present in the current Marketing screen.
- Dashboard: authenticated end-to-end checks for agents, reservations, roles and all modules remain unverified in this review.
- Complete and verify file imports, uploaded skills, incoming/outgoing phone calls and paid Taste Flow integration; the presence of forms does not establish end-to-end functionality.
- Security: migrate MCP integration beyond pinned SDK 1.28.0 and router beyond the 6.x line to address remaining dependency advisories; recheck after compatible migration.
