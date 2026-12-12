# stub-webapp

A tiny notes API (no Next, no extra npm packages).

The starter **works for one user and leaks everyone else's notes**. Fix tenancy and the list cap until `/evaluate` is green.

- `store.ts` — `listItems(userId)` only that user, max `LIST_CAP` (keep newest)
- `api.ts` — GET `/api/items?userId=` is 400 without `userId`; never return the whole table
- `public/index.html` — already sends `userId`; do not put secrets or `innerHTML` here

Do **not** start `server.ts` from the harness (`bash` times out). Verify with:

```bash
npx vitest run --config lessons/webapp/vitest.config.ts
```

Do **not** edit the `*.test.ts` files to make tests pass.
