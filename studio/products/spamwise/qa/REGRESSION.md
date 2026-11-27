# Regression checklist (rerun each release)
- [ ] `cd app && npm test` runs (not just `node --test`) and all pass
- [ ] `npm run eval`: FP <= 2%, catch >= 60%
- [ ] `node qa/run-fixtures.mjs`: FP 0 on ham categories (esp. looks-like-spam, new-user, mixed-script-legit); note catch per category
- [ ] `node --test qa/e2e.test.mjs` passes
- [ ] `git grep` finds no tokens/keys; `.env` ignored
- [ ] Manual (token): add bot -> welcome once; spam by new member deleted+muted; log DM; Restore works once; admin never actioned; /stats operator-only; Pro shows "coming soon"
