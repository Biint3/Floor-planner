# Floor planner

Vite + TypeScript (strict, no framework) + three.js. See README.md for features and structure.

## Workflow

- Check with `npm run build` (runs `tsc` and the Vite build) before committing.
- Shipping is automatic: when a change is done and the build passes, commit, push the
  working branch, open a pull request into `main` and merge it, without asking first.
  Cloudflare deploys from `main`, so a merge is what makes a change live.
