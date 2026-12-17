# Regenerating src/components/ui

The `src/components/ui/` directory holds 53 shadcn/ui components in the standard
"new-york" style. They are verbatim CLI boilerplate (button, dialog, select,
table, form, chart, sidebar, …) totaling ~176 KB, so they are **excluded from
this repository** — regenerating them from the registry is one command and
always produces identical output for a given `components.json`.

## Restore

```bash
npm install   # fetch deps first — the CLI writes imports against installed packages
npx shadcn@latest add accordion alert-dialog alert aspect-ratio avatar badge breadcrumb button-group button calendar card carousel chart checkbox collapsible command context-menu dialog drawer dropdown-menu empty field form hover-card input-group input-otp input item kbd label menubar navigation-menu pagination popover progress radio-group resizable scroll-area select separator sheet sidebar skeleton slider sonner spinner switch table tabs textarea toggle-group toggle tooltip
```

This writes every component into `src/components/ui/` using the repo's existing
`components.json` (aliases `@/components`, `@/lib/utils` already configured).

## Notes

- The components are used as-is from the pages (`import { Select } from "@/components/ui/select"` etc.).
  Nothing in this repository patches or forks them.
- They are styled through `src/index.css` tokens and `tailwind.config.js`, so no
  extra setup is needed after regeneration.
