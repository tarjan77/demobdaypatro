# Google sign-in deployment configuration

The Firebase web client uses popup sign-in on desktop, redirects for coarse-pointer devices, and falls back to a full-page redirect when Firebase reports `auth/popup-blocked`. The same Continue with Google button handles all of these paths.

Vercel's external rewrites in `vercel.json` transparently serve Firebase's sign-in helper on the same origin. This avoids cross-site storage dependence on modern browsers. See https://firebase.google.com/docs/auth/web/redirect-best-practices (option 3).

For the stable backend preview, add the following to the **existing Firebase Google sign-in web OAuth client** in Google Cloud Auth Platform > Clients > Authorized redirect URIs:
```
https://demobdaypatro-git-v03-backend-tarjan-bhandaris-projects.vercel.app/__/auth/handler
```
Keep the existing Firebase callback URI. Also ensure the preview hostname is in Firebase Authentication > Settings > Authorized domains and the browser key's website allowlist. Do not expose the OAuth client secret or replace the client.

For the permanent domain, connect birthdaypatro.com to the Vercel deployment, keep www as a redirect to the apex, and authorize this callback on the existing Google web OAuth client:

```
https://birthdaypatro.com/__/auth/handler
```

Add birthdaypatro.com to Firebase Authentication authorized domains and API key website restrictions. The apex is in redirectHosts; Google sign-in on the domain requires these configuration steps. Keep the default Firebase auth domain for unconfigured origins. Test with the canonical hostname.

Before release, test Google registration and sign-in on desktop and mobile, automatic redirect fallback, popup blocking, user cancellation, sign-out, and authenticated Firestore sync. No authentication provider credentials or database rules need changing.
