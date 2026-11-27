# SEO pages — handoff to Developer (TES-31)
Publish each file as a static page at the slug in its front matter (e.g. /guides/<slug>). Replace `{{CHECKER_URL}}` with the live free checker URL (e.g. https://<host>/check) and `{{SIGNUP_URL}}` with the trial signup URL. Keep the `?src=` query on the checker link — it is how we measure by source (log `src` with each checker run / email).
Each file has `title`, `description`, `slug`, `src` in front matter. Add canonical + OG tags from these. Add all pages to sitemap.xml.
Rules: do not edit claims about competitors; if the product changes (more engines enabled), tell Marketing to update the pages.
