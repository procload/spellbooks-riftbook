# Cloudflare deployment

Riftbook serves only the generated files in `dist/`. The production Worker is **spellbooks-riftbook** in the account that owns `spellbooks.ai`. The public URL is [riftbook.spellbooks.ai](https://riftbook.spellbooks.ai/). There is no application server, account service, storage binding, inference service or application secret.

## Production and branch previews

In [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages), open **spellbooks-riftbook → Settings → Builds**. These settings live in Workers Builds, separately from [wrangler.jsonc](../wrangler.jsonc).

| Setting | Value |
| --- | --- |
| Git repository | `procload/spellbooks-riftbook` |
| Production branch | `main` |
| Root directory | `/` |
| Runtime | Node 24 via `.node-version`, npm via `package-lock.json` |
| Build command on both tabs | `npm run ci:build` |
| Production deploy command | `npm run ci:deploy` |
| Previews Base → Builds for Preview branches | Enabled |
| Preview command | `npx wrangler preview` |
| Build credential | Cloudflare-managed Workers Builds token |
| Custom domain | `riftbook.spellbooks.ai` |
| Production workers.dev | Disabled |
| Preview URLs | Enabled, public |

Cloudflare installs the locked dependencies. Build runs the Node suite before assembling the assets, so a test failure stops publication. The production command requires Workers Builds on `main`, leaves domain attachment alone, publishes with the pinned Wrangler and then checks each public file over HTTPS. A failed **post-deploy** check needs investigation because the new version can already be live. Review the latest version under **Deployments** and roll back to a known good version there if necessary.

For a pull request, push a review branch in this repository. Cloudflare runs the same build and posts a check with the isolated Preview URL. The preview command cannot promote the new version to production. Treat the URL as public. Fork contributions have a separate [read-only check](../.github/workflows/fork-check.yml) that builds the site and dry-runs its packaging without any deployment credentials. Only promote reviewed changes to a repository branch for a hosted preview. Never use a privileged `pull_request_target` job to run a contributor's code.

## Protected releases

Open a pull request against `main` and keep it up to date. Resolve review threads and wait for the Cloudflare Workers build and CodeQL checks. With a single maintainer, the ruleset requires a PR and passing checks without a second person's approval. Direct pushes, force pushes and deletion of `main` are blocked.

Outside contributors need approval for fork workflow runs. Review the changes, including workflows and build scripts, before approving a run. Forks get no Cloudflare preview. For a release, bring reviewed changes onto a repository branch and open a PR from that branch so Cloudflare can verify the build.

## Optional Claude reviews

On an open PR from this repository into `main`, the owner can start a new conversation comment with `@claude review`. The [workflow](../.github/workflows/claude.yml) checks eligibility before the read-only review job runs. A separate job posts the result for the reviewed commit. Reviews are public and optional.

Keep `CLAUDE_CODE_OAUTH_TOKEN` in the `claude-review` environment, restricted to the `main` branch. Remove any repository copy after confirming the environment secret. Only the review job uses this environment. When updating Actions, verify and allow the full commit SHAs in the repository's Actions settings, including any nested actions, then remove obsolete entries after the update lands.

## First deployment or recovery

Only use this procedure when provisioning the domain or restoring a disconnected project. Normal releases come from `main`.

1. Check the selected account with `npx wrangler whoami`. Confirm that the account owns the active zone, the Worker name is available or already belongs to this project, and DNS, custom hostnames and Workers routes have no competing assignment. Investigate any conflict before proceeding.
2. From a clean, reviewed checkout of `main`, run `npm ci`, `npm run ci:build`, `npm run ci:check` and the browser suite. Use a Wrangler login with access to deploy the Worker and manage Workers routes in the zone.
3. Run `npx wrangler deploy` using the checked-in configuration. Workers provisions the DNS record and certificate for the custom domain. Do not create a separate CNAME or attach a second host. Wait for resolution and run `npm run check-production`.
4. To reconnect Git, choose **Connect** in Builds. Choose the GitHub account, repository and commands above, enable previews, and let Cloudflare manage its build credential. Check both the Production and Previews Base tabs. Confirm the next branch and production builds in GitHub and Cloudflare.

For a fork, change the Worker name and remove the Spellbooks route and production checks before deploying to your own account. See [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/), [Preview branches](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/) and [Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).
