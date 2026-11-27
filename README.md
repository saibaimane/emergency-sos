# Emergency SOS Practice

Run `npm run dev` and open [http://localhost:4173](http://localhost:4173). Run `npm run build` to create the deployable static app in `dist/`. The frontend has no dependencies.

1. On **Choose role**, select **Requester**, choose an emergency type, and press **Send SOS**.
2. On **Hospital**, press **Accept request**, **Mark help ready**, then **Complete request**.
3. Return to **Requester** to see the status and history. Press **Reset demo** to start over.

You can keep `#requester` and `#hospital` open in two tabs of the same browser profile. Both tabs update automatically and the active request survives a reload. The app uses fictional data and browser storage, so separate browsers and devices each have their own practice session.

## Deploy and install

Publish the contents of `dist/` on an HTTPS static host. For Vercel, use the **Other** framework preset, set the build command to `npm run build`, and set **Output Directory** to `dist`. Open the deployed URL at its root to choose a role. The `#requester` and `#hospital` links work with the same static files.

Open the app online once to let the service worker cache its files. Use **Install app** in a supported browser or **Add to Home Screen** in Safari on iPhone. To check offline use, reload after disconnecting and repeat the practice handoff. Bump the cache version in `public/sw.js` whenever the cached files change for a release.
