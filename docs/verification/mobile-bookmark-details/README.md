# Mobile bookmark details fix

Selecting **View details** on mobile now opens one standalone details drawer.
The website preview dialog and iframe are not mounted behind it. The extra X
button beside Pin has been removed. Desktop retains its preview and inspector.

![Mobile details drawer without the extra X button](mobile-drawer.png)

## Validation

- Authenticated local app, Chrome: one drawer, zero preview dialogs, zero iframes,
  and no horizontal overflow at 320, 390, 768, and 1023 px.
- Desktop checks at 1024 and 1440 px: one preview dialog, no drawer, and inspector
  visibility toggles independently of the website preview.
- Edited a note, closed the drawer, reloaded the page, and verified the saved edit.
- Escape dismissed the drawer.
- Latest mobile screenshot: 390 × 844 CSS pixels at 2× resolution; header contains
  Pin, Favorite, and Archive, without an X button.
- 98 unit tests passed; ESLint completed with no errors.

Browser regression coverage is provided by `pnpm --filter @cabinet/web test:details`
and `apps/web/test/bookmark-webview.browser.mjs`. These Playwright scripts were
updated but not successfully run in this session because the required Playwright
browser builds are unavailable; the UI checks above used the connected Chrome.
