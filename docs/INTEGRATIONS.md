# External integrations and limitations

| Service | State | Needed to go live |
|---|---|---|
| OCR | Local Tesseract/Poppler, English; unreliable for handwriting | Hosted OCR if accuracy is insufficient |
| Prescription storage | Encrypted on local disk | Managed object storage and key management for scale |
| Payments | Simulator works; Razorpay adapter written but **never run against Razorpay** | Razorpay account, test keys, webhook (`payment.captured` to `/api/webhooks/razorpay`), then KYC for live |
| Refunds | Not automated; orders are marked `refund_due` | Manual refunds or refund API |
| Pharmacy | **Not connected.** Without a partner, prescription orders stay awaiting verification and paid orders are not dispatched | Licensed pharmacy partner |
| Delivery tracking | **Not connected.** Updates arrive only via the signed webhook | Partner sending updates |
| Reminders | In-app and browser alerts while the app is open (India time) | `NOTIFY_WEBHOOK_URL` relay to an SMS, email or push provider |
| Email/SMS verification, password reset | Not implemented | Email or SMS provider |

## Pharmacy protocol
Outbound to `PHARMACY_API_URL` (HTTPS) and inbound to `/api/webhooks/pharmacy`, both with header `x-signature` = hex HMAC-SHA256 of the raw body using `PHARMACY_WEBHOOK_SECRET`.
Inbound body: `{"eventId":"unique","type":"prescription|order","id":1,"status":"verified|rejected|out_for_delivery|delivered|cancelled"}`

## Before real customers (needs qualified legal and pharmacy review)
- Drug licensing and e-pharmacy rules; a registered pharmacist verifying and dispensing.
- Per-prescription quantity and repeat limits (currently a verification covers the listed medicines for 180 days from upload, without quantity limits).
- DPDP Act: privacy notice, consent records, grievance contact, breach process, retention rules. Account deletion currently erases order and prescription records, which may conflict with pharmacy record-keeping duties.
- Catalogue prices, stock (seeded at 100) and Rx flags are **demo data** from the prototype and must be replaced and checked, including whether each product may legally be sold.
