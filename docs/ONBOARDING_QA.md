# ZenFlow Post-Signup Onboarding — Architecture Notes & Manual QA Script

## Architecture & Operational Notes
- **Single-instance rate limiter:** `server/src/middleware/rateLimit.js` uses an in-memory `Map` behind `checkRateLimit(key, limit, windowMs)`. When scaling to multiple API instances behind a load balancer, swap the implementation inside `rateLimit.js` to a shared store (e.g., Postgres or Redis) without changing callers.
- **SPA Routing:** Both `deploy/nginx/default.conf` (`try_files $uri $uri/ /index.html;`), `deploy/nginx/https.conf.template`, and `vercel.json` (`/(.*) -> /index.html`) rewrite `/verify-email`, `/onboarding`, and `/welcome` to `index.html`.
- **In-Code Onboarding Settings:** `ONBOARDING_SETTINGS` in `server/src/modules/onboarding/onboarding.config.js` configures `enabled` (`true`), `aiWelcomeEnabled` (`false`), `trialPlanSlug` (`free-trial-7d`), `trialDays` (`7`), `trialCredits` (`5`), and `encryptionKeyVersion` (`1`) directly in code without extra `.env` keys. Limitations encryption derives its 32-byte AES-256-GCM key in `server/src/modules/onboarding/onboarding.crypto.js` from existing server credentials.

---

## Manual UI QA Checklist

Verify every scenario in both **Light** and **Dark** themes at **360px**, **768px**, and **1280px**, across **English (`en`)**, **Hindi (`hi`)**, and **Punjabi (`pa`)**, and with **keyboard-only navigation** (`Tab`, `Shift+Tab`, `Space`/`Enter` on cards, `Esc` on drawers):

1. **Signup & Referral/Gift Capture**
   - Visit `/signup?ref=TESTREF&gift=TESTGIFT`, submit valid name/email/8+ char password.
   - Confirm redirect to `/verify-email` showing pending confirmation status.
   - Click `Resend verification email`: verify 60s cooldown timer activates.
   - Click `Personalize my practice first (skip for now)`: verify `/onboarding` is accessible while unverified.
2. **7-Step Quiz & Autosave**
   - Click `Start personalization` on Welcome intro.
   - Confirm Step 1 (`Experience`) disables `Continue` until selected; selecting an option autosaves (`Saved` pill appears).
   - Refresh browser mid-quiz (e.g. at Step 4 `Styles`): verify quiz resumes at Step 4 with previous answers intact.
   - At Step 3 (`Limitations`), confirm privacy notice is visible; select `None` and verify selecting another limitation clears `None`, and `Other` reveals the optional note box.
   - At Step 7 (`Locale`), switch to `hi` and `pa`: verify all labels, progress counter, and Back/Next buttons translate cleanly.
   - Check offline resilience: toggle browser DevTools Offline, change an answer, confirm offline notice appears and answers remain preserved locally.
3. **Summary, Trial Grant & First Booking**
   - On Summary (`Here is what we will personalize`), click `Finish & start 7-day trial`.
   - Confirm redirect to `/welcome` (if verified) with `5 trial credits available` badge and up to 4 tailored beginner-friendly sessions (or friendly empty state if none scheduled).
   - Book a class with one tap: verify redirect to `/dashboard`, checklist item `Book your first live class` marked complete, and credits decremented to `4`.
4. **Checklist, Retake, Privacy & Admin Funnel**
   - If skipped (`Skip for now` / `Skip to dashboard`), verify `GettingStartedChecklist` appears on `/dashboard` and persists dismissal across reloads.
   - In `/dashboard/settings`, test `Retake onboarding quiz`, `Erase Limitations`, `Export My Data (JSON)`, and `WhatsApp/Marketing` consent toggles.
   - In `/admin` (`Overview`), confirm `Practitioner Acquisition Funnel` shows live `Onboarding Started`, `Quiz Completed`, `Quiz Skipped`, `Trials Started`, `First-Booking Shown`, `First Booking Made`, median completion time, and per-step drop-off bars.
