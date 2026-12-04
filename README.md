# Dot

Dot is an accessibility-configurable personal-agent prototype for reminders, reading and summarizing, communication drafts, task planning, and careful web-task checklists.

## Run locally

Requirements: Node.js 20.19+ and npm.

```powershell
npm install
npm run dev
```

Open the local URL printed by Vite. Create a production build with `npm run build`; check code style with `npm run lint`.

## What works in this prototype

- Save and complete reminders, task drafts, and personal context notes.
- Choose optional support preferences and adjust text size, contrast, motion, and layout.
- Reopen the app in the same browser to see locally saved workspace data.
- Review editable checklists for planning and online tasks.
- Clear all app data stored in the browser from Access settings.

## Important limitations

This is a local interactive prototype, not a connected cloud agent. It has no AI model, server, cloud computer, background worker, file upload, website browsing, or external integrations. Drafts are generated with simple local demo logic; they are not AI-generated. Reminders can only appear while the app is open. Data is saved in browser `localStorage` on this device and is not encrypted or synced. Do not store sensitive information here.

Accessibility preferences are optional interface controls, not diagnoses or assumptions about a person. The app is designed to be configurable and should be tested with people with disabilities before being relied on.
