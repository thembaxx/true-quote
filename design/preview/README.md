# React previews

`QuoteDeskPreviewRoot` applies the app's light/dark theme and uses its compiled Tailwind stylesheet. It does not run the Next.js layout or its server-side code. After a fresh checkout, or after changing app styles or classes, run from the repository root:

```sh
pnpm build
node design/preview/refresh-css.mjs
```

The helper points the ignored `.next/elyx-preview.css` at the built global stylesheet; don't commit `.next/` files. Reopen the design if the canvas still shows the previous styles. The CSS and app layout remain owned by `src/app/`.

The design-only adapters supply editable example data for `ContactConsent`, `FaqPanel`, and choice controls. For `Select` or `Segmented`, set `value` to `light`, `dark`, or `system` to show a choice from the appearance option adapter. Standalone previews show the first paint, not menu interactions, navigation, or approval behavior.
