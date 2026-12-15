# Birthday Patro — design prototype 0.1

Mobile-first personal event calendar with BS and AD display and annual recurrence in the original calendar. Sample events are editable. Browser local storage only; no account, cloud synchronization, push notifications, or ads. Reminder times and offsets are saved as preferences, not executed. Dates are displayed according to the device's civil date. Invalid annual dates are skipped. Calendar support depends on the conversion library's available data. This prototype is intentionally noindex.

## Deploy
Upload the contents of this directory (including package.json at repository root) to GitHub. Import the repository into Vercel. Select Astro framework, default npm install, npm run build, dist output. No environment variables are needed.

## Local development
Node 22 recommended. Run npm install, then npm run dev. Production build: npm run build.

## Verification status
Dependency installation could not be completed in the authoring environment because npm registry DNS was unavailable. Build and browser verification are outstanding. Check Vercel build logs before testing.
