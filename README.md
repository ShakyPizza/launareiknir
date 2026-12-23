# Launareiknir

Static small website calculator for visualizing monthly salary, withholding tax, and pension savings in Iceland.

## About The Repository

This repository contains a small Vite web app written in JavaScript with TypeScript checking for exploring how Icelandic monthly gross salary is split into take-home pay, withholding tax, pension fund contributions, and optional additional private pension savings.

## Goal

The goal of the project is to provide a simple, transparent salary calculator for a typical salaried worker in Iceland, using the verified active tax profile and showing the result in a clear visual breakdown.

## Live Site

[https://launareiknir.benediktorri.is](https://launareiknir.benediktorri.is)

## Sources

The active tax year, effective dates, verified monthly amounts, annual employer assumptions and official source links are maintained in [`js/tax-tables.js`](js/tax-tables.js). The browser selects the profile using its UTC clock and renders figures and source links together. Static metadata and JSON-LD stay year-neutral. The employer cost subtotal excludes social security tax and other employer costs.

## Annual rollover checklist

1. Obtain final published withholding brackets, personal allowance, general social security rate and applicable pension rules from Skatturinn and relevant official sources. Check employer and vacation assumptions against the applicable agreements. Do not copy the previous year or use a budget proposal as final data.
2. Add a complete versioned profile with `year`, `effectiveFrom`, exclusive `effectiveUntil`, `verifiedAt`, `status: 'verified'`, all amounts, rates and source URLs. Keep historical data unchanged.
3. Register the verified profile in `annualProfiles` for review and deployment before January 1. The browser switches automatically at midnight UTC. Review rendered metadata, bracket explanations, FAQ, sources and displayed pension rates. Year-neutral structured data must stay consistent with visible FAQ copy.
4. Keep 2026 regression tests; add the new year's official bracket-boundary, allowance and default-salary fixtures. Run `npm test`, `npm run typecheck`, `npm run build` and review the built HTML and browser behavior.
5. Open a draft PR, review the diff and CI, and obtain owner approval before merging. A push to `main` deploys automatically. Do not merge unverified data.
6. If no verified update is available at January 1 UTC, the public UI blocks calculations and shows a warning. Open tabs recheck at the year boundary, every minute and on resume. The calculator preserves inputs when switching years. Historical calculation functions remain testable independently of the clock.

## Run Locally

```bash
npm install
npm run dev
```
## Build And Test

```bash
npm run test
npm run typecheck
npm run build
```

## Deployment

The site is served at `/`. Both local and container builds use `npm run build`.
PRs and pushes to `main` run tests, typecheck, build, `bash tests/deploy.sh`
(local Git, simulated Docker) and `bash tests/compose.sh` (disposable Compose
project on the hosted runner, including an unhealthy replacement). Only a
verified push to `main` runs the serialized self-hosted deploy job.

### First rollout and changes to deploy.sh

- The job checks the installed script's SHA-256 **before** invoking the existing
  no-argument command `sudo -n /opt/launareiknir/deploy.sh`. It passes the
  verified commit on stdin. An old script would ignore stdin and deploy the
  latest main. A checksum mismatch must stop the job.
- After review and authorization, an administrator must fast-forward the clean
  server checkout to the **exact approved merge SHA** whenever the script
  changes. If the first deploy job stops at the checksum gate, rerun that job
  after installation, provided the approved SHA is still the tip of main.
  Updating the checkout alone does not replace the running container.
- Keep the checkout, Git configuration and Compose files admin-controlled.
  The runner needs read access to the script and permission to run that exact
  command without a password. Check `sudo -n -l` as the runner. No Docker group,
  general shell, extra command arguments or sudo environment preservation needed.
- Requires Bash, Git, flock, cmp, sha256sum, Docker with Buildx and Compose v2.

### Production host (verified 2026-12-22)

The self-hosted runner named `traefikvm` runs as `ghrunner` on
`web-launareiknir` (Proxmox CT 124 on `optiplex202`). From the Proxmox host,
prefix individual guest commands with `pct exec 124 --`. Run the recovery
sequence below inside the guest.

Compose project `traefik` uses `/opt/traefik/docker-compose.yml`. Its only
service is `launareiknir`, built from `/opt/launareiknir/Dockerfile` with the
default image name `traefik-launareiknir:latest`. It publishes
`192.168.11.220:8080` to container port 80 with no web root mount, Docker
health override or Traefik labels. The public endpoint uses Cloudflare.
The project name alone does not establish which proxy forwards to the origin.

### Replacement and health

The script locks the checkout and rejects a dirty tree, non-main branch,
non-fast-forward history, or a SHA different from the fetched main tip. It
uses `docker build --pull` to refresh base images when building from `git archive` of the verified commit. This pins
the source revision. Base image tags can change between CI and production.
If fetching a base fails, the running service stays in place. Activation and
rollback use local image IDs with `--no-build --pull never`. The build runs the
checks again. Compose retains the existing port mapping and network and
recreates only this service, with no pulls, rebuilds or dependency changes.
A short interruption is possible during replacement.

The log records the old checkout, running image ID and revision (unknown for
unlabelled images), candidate and successful release. Docker checks the actual
calculator markup at `http://127.0.0.1/` inside the container. The script
requires the expected image ID and healthy status within 30 polls. For a
previous image without a health check it verifies the same page via docker exec.
Absent, multiple or unhealthy predecessors require administrator intervention.

Nginx supplies CSP including frame-ancestors, X-Frame-Options, nosniff and
Referrer-Policy. HSTS applies for one day with `X-Forwarded-Proto: https`. Verify
the external route separately after rollout. A container check cannot detect
DNS, TLS or routing problems.

```bash
docker compose --project-directory /opt/traefik ps launareiknir
curl -fsSI -H "X-Forwarded-Proto: https" http://192.168.11.220:8080/
curl -fsSI https://launareiknir.benediktorri.is/
```

### Recovery

The script tags the running image as `traefik-launareiknir:rollback` before
switching. A failed switch, failed check or trapped interruption restores that
image by ID and verifies it. The job still fails. A failed recovery reports
`ROLLBACK FAILED`. The checkout stays at the attempted revision, so do not
rebuild to recover. Retain the rollback tag until the next replacement.

For a host crash or manual recovery, stop concurrent deployments, confirm the
tag matches the previous image ID in the log, and use an administrator shell.
These commands are outside the runner's sudo rule.

```bash
cd /opt/traefik
docker image inspect -f '{{.Id}}' traefik-launareiknir:rollback
# Continue only after matching the ID against the release log.
docker image tag traefik-launareiknir:rollback traefik-launareiknir:latest
docker compose up -d --no-deps --no-build --pull never --force-recreate launareiknir
docker compose ps launareiknir
docker compose exec -T launareiknir wget -q -O - http://127.0.0.1/ | grep -F 'id="current-calculator-root"'
```
