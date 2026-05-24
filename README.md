# Gmail Cleaner & AI Summarizer

A full-stack Gmail management app that connects to Gmail with OAuth 2.0, fetches inbox/category email, summarizes and prioritizes messages with AI, and runs policy-based auto-cleaning that moves safe candidates to Gmail Trash.

## Stack

- Client: React, TypeScript, Vite, Tailwind CSS
- Server: Node.js, Express, TypeScript, MongoDB, Gmail API
- AI: OpenAI Responses API by default, optional Gemini fallback

## Quick Start

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy environment files:

   ```bash
   copy server\.env.example server\.env
   copy client\.env.example client\.env
   ```

3. Configure Google OAuth:

   - Create a Google Cloud OAuth client.
   - Add `http://localhost:4000/api/auth/google/callback` as an authorized redirect URI.
   - Enable the Gmail API.
   - Put the client ID and secret in `server/.env`.

4. Start MongoDB locally, then run:

   ```bash
   npm run dev
   ```

5. Open `http://localhost:5173`.

## Gmail Permissions

The app requests `gmail.modify` and `gmail.send`, plus Google profile/email scopes. `gmail.modify` is needed to read messages and move them to Trash, archive, and mark read/unread. `gmail.send` is needed to send the daily digest email to your own Gmail account. The app does not request broad Drive access, so storage usage is shown as an estimate from sampled Gmail message sizes.

## Auto-Cleaning Behavior

Auto-cleaning is intentionally policy based:

- It moves matching messages to Gmail Trash rather than permanently deleting them.
- Dry run mode previews candidates without changing Gmail.
- The UI exposes rule thresholds, sender denylist, max per run, and important/starred exclusions.
- Scheduled auto-cleaning only runs when `ENABLE_SCHEDULER=true` and a user has enabled their policy.
- Daily automation can send one digest email for the last 24 hours, then optionally trash unwanted categories such as Promotions, Social, Updates, and Spam.

## Production Notes

- Use a strong `SESSION_SECRET`.
- Set `TOKEN_ENCRYPTION_KEY` to a 32-byte base64 string.
- Use HTTPS and a persistent session store before production deployment.
- Keep OAuth scopes minimal and publish a privacy policy for Google verification.
