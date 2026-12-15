<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## App rules
- Theme switching uses root light/dark classes and browser-local persistence after hydration; keep the existing dark palette as the SSR default to avoid hydration mismatches.
- Marketplace validation is shared with authenticated server functions and reinforced by database constraints/triggers; private photos are re-encoded as JPEG and served via live-checked endpoints with no-store caching (active listings through `/api/product-photo`, deleted listings through an admin-verified server function) rather than signed URLs, while `storage.objects` policies bind direct reads/uploads to the owner.
- Marketplace roles live in protected user_roles with `has_role` bound to `auth.uid()`; ordinary writes use caller RLS, owners soft-delete only their own active items, and verified admins alone list removed items and hard-delete them.
- Use the official npm registry for package installation so an unavailable package-cache mirror cannot prevent preview startup; retain the release-age guard.
- Preserve existing browser-storage identifiers during branding changes so saved profiles, login history, setup and notification state remain available.
- Advertising campaign content and notification announcements live in a shared browser-safe data module so destinations and messages have one source.
- Notification read state is browser-local and is not an account inbox; avoid adding private messages to this public announcement list.
- Google sign-in uses the generated Lovable OAuth helper and returns to the public sign-in page; navigate to training only after the account session is available.
- Account creation is delegated to Google only; there is no email/password registration page or form, so avoid adding password auth flows unless the user asks for them.
- Account persistence uses profiles only, with no subscription dependency; preserve Google profile creation without billing records so free account saving stays independent of legacy billing structures.
- Remembered login is a browser-local navigation preference only, never authentication; profile controls derive from the actual session, saved local identity, and that preference to avoid treating a blank auto-generated identity as a returning account.
- Prebundle shared Radix UI and OAuth dependencies in Vite's initial optimization pass to prevent late discovery from mixing React runtime generations in an open preview; preserve the config package's built-in React deduplication.

- Free-text fields share `text-input.ts` sanitization and Zod validation; enforce the same allowlist on Cloud writes, preserve structured planner metadata, and leave feedback and format-specific fields independent.
- Schedule PDFs are generated from the current seven-day plan in a dynamically loaded browser module; pre-generate before the click to preserve mobile user activation, open the finished file in a new browser tab for review before saving, and paginate activities without clipping.
- Unrecoverable DOM-desync errors (`removeChild`/`insertBefore`) reload the page once through `src/lib/dom-desync.ts` instead of leaving a blank screen; the once-only guard lives in session storage so a repeated failure falls back to the visible warning.
- Home scroll reveals use the effect-only `useScrollReveal` observer; expandable sections use `AnimatedCollapse` with mounted children and inert closed content to preserve state and keyboard safety. Both effects respect reduced motion and keep SSR content visible.
