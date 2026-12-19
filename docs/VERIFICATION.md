# Verification evidence

Verified on **2026-12-19** against the production build served by Express on port 3001.

## Automated local gate

The following commands completed successfully:

```text
npm run format:check     Prettier formatting
npm run typecheck        Shared build + strict backend/frontend TypeScript
npm run lint             ESLint, zero errors/warnings
npm test                 18/18 Node tests passed
npm run check:agent      Official SDK exports and initialization; no generation
npm run build            Shared, backend, and frontend production builds
npm audit                0 vulnerabilities
```

The 18 tests cover:

- idempotent message retry and follow-up conversation/artifact context;
- configuration-failure recovery with the same command;
- clarification validation, same-response answers, and accepted-answer retry;
- cancellation failure recovery with the original idempotency key across browser command IDs;
- guest ownership, settings, validation, configuration errors, and default/iframe cookie attributes;
- production static/SPA hosting without intercepting API 404s;
- SSE complete `ResponseResult` snapshots and final artifact persistence;
- artifact refresh persistence, owner isolation, successful test-double download, malformed/HTTP URL rejection, and the 25 MB limit;
- snapshot serialization, creative-direction validation, SDK answer field mapping, and shared media URL classification;
- JSON restart persistence and owner-isolated reads.

**Test boundary:** fal SDK and upstream HTTP behavior in these tests is represented by explicit test doubles. No test result below is presented as live fal proof.

## Real browser verification

Temporary Puppeteer tooling drove **Chromium 158** against the real production app. Browser tooling was installed outside the repository and is not an application dependency.

Viewports:

- Desktop: **1440 × 1000**
- Mobile: **390 × 844**, touch enabled

Passed interactions:

1. Desktop and mobile rendering with no JavaScript page errors.
2. Starter suggestion fills the real composer without automatically generating.
3. A real submission without `FAL_KEY` returns the backend's intentional 503 configuration error.
4. The failed command survives reload; retry returns 503 again without duplicating the user message.
5. Conversation history persists across reload.
6. Aspect ratio and reduced-motion settings save and persist across reload.
7. Explore shows its real empty state when no artifacts exist.
8. Mobile has no horizontal overflow; off-canvas links are hidden from focus.
9. Mobile drawer moves focus to Close, traps Tab in both directions, supports Escape, and restores focus to the menu trigger.
10. Unknown SPA routes render the not-found page through Express fallback.
11. Clear-history confirmation deletes the current guest's conversations.
12. The only console errors were the two expected HTTP 503 resource messages from the intentional credential-guard submissions/retry.

### Cross-site iframe session regression

A separate Chromium reproduction embedded the app from `127.0.0.1` inside a parent page on `localhost`, creating a cross-site iframe context.

- **Before the fix:** the default `SameSite=Lax` cookie was not sent by the subsequent API subrequest. The UI reproduced “Conversation unavailable / Conversation not found,” and persistence contained one empty conversation with no command.
- **After the fix:** with `COOKIE_SAME_SITE=none` on the trusted HTTPS-preview configuration, the identical workflow retained one guest owner, one user message, and one saved command. It reached the real missing-`FAL_KEY` recovery screen instead of the routing error.
- The production preview was restarted with this embed-specific setting, and the two empty stale conversations created by the original bug were removed.

This verifies session continuity, not live generation. `SameSite=None` remains limited to trusted HTTPS embeds and requires security review before broader production use.

### Accessibility

`axe-core 4.11.1` reported **zero WCAG 2 A/AA and 2.1 A/AA violations** in seven audited states:

- desktop welcome;
- configuration-failure thread;
- desktop settings;
- empty Explore;
- mobile welcome;
- open mobile navigation dialog;
- open clear-history confirmation dialog.

A contrast issue found in the first audit was fixed with a shared readable muted-text theme color. Keyboard testing also exposed and verified a reduced-motion/focus timing issue; reduced motion now disables nonessential transitions and animations outright.

## Genuine screenshots

All files under `docs/screenshots/` are direct Chromium captures:

1. `01-welcome-desktop.png` — desktop welcome and starter directions.
2. `02-honest-configuration-failure.png` — actual missing-key failure with saved-command resume.
3. `03-settings-desktop.png` — saved generation/motion preferences.
4. `04-explore-empty.png` — real empty artifact gallery.
5. `05-welcome-mobile.png` — mobile welcome with no horizontal overflow.
6. `06-mobile-navigation.png` — open accessible mobile drawer.

The failure/history shown in some captures is intentional test data, not generated content. **There is no media-success screenshot because no real fal artifact has been generated.**

## Remaining verification gates

- [ ] Live AGENT-enabled SDK request and real image artifact (`npm run smoke:agent`).
- [ ] Real conversational refinement with source-artifact context.
- [ ] Real pending clarification/approval if requested by the agent.
- [ ] Real preview, expired-URL refresh, source opening, and download.
- [ ] Media-success and refinement screenshots from those real results.
- [ ] Firefox/WebKit and real iOS/Android device checks; only Chromium was available here.
- [ ] Load, multi-process, and hostile public-deployment security review.

No `FAL_KEY` or `backend/.env` exists in the workspace. No credential, billable request, live response, or real generated media has occurred.
