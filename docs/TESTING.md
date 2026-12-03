# Test results (3 December 2026, Node 22)
- `npm test`: 7 API tests passing (auth, access control, CSRF, cart, idempotent orders, test payment, signed webhooks, prescription gating, encryption at rest, upload validation, reminders and doses, partner outbox, export/deletion).
- Browser run (Chromium): demo login, OCR of a typed-text PNG and image-only PDF, prescription submission, order with simulated payment, schedule and dose logging, HTML injection check, persistence after reload, logout, 390 px width.
- Not tested: handwriting OCR, Razorpay, a real pharmacy or notification endpoint, Docker build, deployment, load, independent security audit.
