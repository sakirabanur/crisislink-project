# CrisisLink

CrisisLink is a three-portal emergency coordination demo for hotel guests, hotel staff, and first responders. It simulates the full workflow from QR check-in to live dispatch, responder tracking, hotel command, safety confirmation, and incident reporting.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

## What the app includes

- Guest portal with QR check-in, room-based floor detection, current-floor override, one-tap alerting, AI-enriched safety instructions, live responder route tracking, room-scoped chat, and a 60-second safety confirmation loop.
- Hotel command centre with dashboard metrics, active alert cards, floor-map highlighting, guest safety list, responder scoring visibility, scoped broadcast composer with language previews, and incident reports generated from the live timeline.
- Responder portal with manual verification flow, availability toggle, scored dispatch takeover cards, shared live navigation, scoped floor-plan access messaging, GPS broadcast, operational chat, and incident history.
- Workflow blueprint screen showing the guest, hotel, and responder flow plus the event bus, safety loop, and technical system breakdown.
- Shared local demo state across all three portals, including route progress, dispatch escalation, follow-up alerts, and report generation.
- Optional Gemini alert classification endpoint at `/api/classify-alert` when `GEMINI_API_KEY` is configured.

## Demo flow

1. Open the guest portal and complete QR check-in.
2. Raise a fire, medical, security, or general alert.
3. Switch to the responder portal, complete manual verification once, and accept the dispatch.
4. Watch the live route update in guest, hotel, and responder views.
5. Mark the responder on scene, then resolve the incident.
6. Return to the guest portal and confirm safety to close the loop.
7. Open the hotel reports tab to view the generated incident report.

## Verification

- `npm run lint`
- `npm run build`

The production build succeeds. Vite still reports a large JavaScript bundle warning because the single demo app includes all three portals plus Firebase and motion libraries.
