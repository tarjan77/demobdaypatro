# Self-service account deletion
The API is deliberately disabled until server credentials, Firestore rules and production cron are configured and checked. No real user is deleted during tests.

Activation:
1. Publish the repository's Firestore rules to the birthday-patro project. The server-only request collection must remain inaccessible from clients; the additional rule prevents event/preference writes during deletion.
2. Set up a dedicated service account for the Firebase project with only the Firestore read/write/delete and Firebase Authentication user-management permissions required by the deletion worker. Store its credentials JSON as a sensitive server-only Vercel environment variable named FIREBASE_ADMIN_CREDENTIALS. Never commit it or put it in a PUBLIC_ variable.
3. Configure a strong random CRON_SECRET as a sensitive Vercel environment variable, and ACCOUNT_DELETION_ENABLED=true only after confirming Firebase permissions, rules and production cron. Apply variables to production and the live preview branch as necessary; restrict preview credentials to the live branch. Redeploy.
4. Verify the worker rejects unauthenticated calls and that the production schedule is registered. Test schedule/cancel with a disposable test account; do not schedule deletion of a real user. Test permanent deletion in a separate Firebase test project or emulator. Monitor cleanup job failures.

The worker runs daily at 04:00 UTC on Vercel production. It never starts before seven full days have elapsed, and may run on the next daily invocation. Requests are owned by verified ID token UID, with recent reauthentication required for changes. Cancellation is permitted only before dueAt. The transactional claim prevents cancel/cleanup races. Cleanup disables sign-in, recursively deletes the user's Firestore data, removes Firebase Auth, then removes the request. Failed cleanup remains in processing and retries on later runs.
