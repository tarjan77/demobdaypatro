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

## Account sign-in methods

Keep Firebase Authentication > Settings > User account linking set to "Link accounts that use the same email". Keep email enumeration protection enabled. Settings > Data & backup > Sign-in methods shows the providers on the currently authenticated Firebase user. Setting or changing a password requires a verified email and fresh Google or password authentication; it updates the existing user rather than creating a new one. Connecting Google explicitly links the selected Google identity to that user; credentials already associated with another user are rejected rather than merged. If the reauthentication popup is unavailable, request a secure password link instead.

Live smoke test (use a disposable account with a saved test event):
1. Create an account with Google, then try a bad email/password sign-in. Both sign-in surfaces must say "Incorrect email or password."
2. Sign back in with Google. In Settings > Data & backup > Sign-in methods, set a password and reauthenticate with the same Google identity. Verify the password method appears and the Firebase UID is unchanged.
3. Sign out, sign in with the new password and verify the saved event. Sign out and repeat with Google; check the same UID/event.
4. Change the password with the current password, confirm the old one fails and the new one works. Google should remain connected.
5. Test the signed-out password recovery link for a separate Google-only account and verify the original UID/event afterwards. Test email-first sign-up with a verified Gmail address, then Google, and check UID preservation. In the account settings, test explicit Google connection using an unlinked account, and a credential already linked elsewhere (must fail without merging).
6. Test cancelled/wrong-account Google reauthentication, unverified email, mismatched passwords and mobile popup fallback via the email link. Never use a real user's account to test destructive or credential changes without their participation.
