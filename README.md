# Emergency SOS Practice

Run `npm run dev` and open [http://localhost:4173](http://localhost:4173). Run `npm run build` to create the deployable static app in `dist/`.

## Shared practice SOS backend

The requester and hospital dashboards use a shared Supabase table through the Vercel API. Create a Supabase project, run `supabase/practice_sos.sql` in its SQL editor, then add `SUPABASE_URL` and the server-only `SUPABASE_SECRET_KEY` in Vercel Project Settings under Environment Variables. Redeploy after setting the variables. Never put the secret key in frontend code.

Set Vercel's framework preset to **Other**, build command to `npm run build`, and output directory to `dist`. The API is under `api/`. If either Supabase variable is missing, the API returns an error and requests will not sync.

The table holds one shared fictional practice request for all visitors to this demo. Do not enter real patient or emergency information. Hospital actions and reset are shared across devices.

1. On **Choose role**, select **Requester**, choose an emergency type, and press **Send SOS**.
2. On **Hospital**, press **Accept request**, **Mark help ready**, then **Complete request**.
3. Return to **Requester** to see the status and history. Press **Reset demo** to start over.

Choose Requester on one device and Hospital on another. The hospital checks for request updates every few seconds. The active practice request is shared through Supabase.

## Deploy and install

Publish the contents of `dist/` on an HTTPS static host. For Vercel, use the **Other** framework preset, set the build command to `npm run build`, and set **Output Directory** to `dist`. Open the deployed URL at its root to choose a role. The `#requester` and `#hospital` links work with the same static files.

Open the app online once to let the service worker cache its files. Use **Install app** in a supported browser or **Add to Home Screen** in Safari on iPhone. To check offline use, reload after disconnecting and repeat the practice handoff. Bump the cache version in `public/sw.js` whenever the cached files change for a release.
