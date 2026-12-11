# travel-website

## Quote request email

The Request a Quote form sends each request to `ritavitours@outlook.com` and sends a confirmation to the customer after the company email is accepted. The emails include the customer's contact details, destination, tour package, preferred date, traveller count, and any additional requirements.

The SMTP defaults are Outlook (`smtp-mail.outlook.com`, port `587`, STARTTLS) and the recipient address as the SMTP username. Set these values in the Node.js server environment:

- `SMTP_PASS`: required Outlook SMTP password or app password
- `SMTP_HOST`: optional SMTP server override
- `SMTP_PORT`: optional port override (defaults to `587`)
- `SMTP_SECURE`: optional `true` for implicit TLS; defaults to `false` with STARTTLS on port `587`
- `SMTP_USER`: optional SMTP username override; defaults to `ritavitours@outlook.com`
- `SMTP_FROM`: optional sender address; defaults to `SMTP_USER`

Keep `SMTP_PASS` in the hosting provider's secret environment settings, never in browser code or committed files. The Outlook account must allow SMTP authentication; with multi-factor authentication, use an app password if the account supports it. Without valid SMTP credentials, the API reports a delivery error and does not show success.

The Node.js API validates all submitted fields, ignores requests with a filled honeypot, rate-limits each client to five requests per 15 minutes, and uses an idempotency key to avoid duplicate sends when the browser retries. These abuse-prevention limits are in-memory and reset when the server restarts. Run the server with `npm start` (or `npm run dev` locally); static-only hosting and `npm run preview` do not provide the quote API.