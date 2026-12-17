# vgs – Game Zone PS5 offer bookings

Booking notebook for the 17–25 Dec PS5 offer (4 screens, 11 AM–11 PM).
Static page + one Netlify Function, data in Netlify Blobs (free, no extra account).

## Run locally

```
npm install
netlify dev        # http://localhost:8888
```

## Deploy

```
netlify login
netlify deploy --prod
```

Use the CLI (or a Git-linked site), not drag-and-drop: the `/api/bookings` function must deploy too.

## Checks

- `node check.mjs` – booking rules (capacity, validation, payments)
- `ui-test.html` – browser scenarios; how to run is in the comment at its top
