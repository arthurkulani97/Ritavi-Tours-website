# travel-website

## Quote request email

The quote form sends requests through the Node.js server to `ritavitours@outlook.com`. Configure these environment variables on the server before accepting requests:

- `SMTP_HOST`: SMTP server hostname
- `SMTP_PORT`: SMTP port (defaults to `587`)
- `SMTP_SECURE`: set to `true` for implicit TLS; defaults to `true` on port `465`
- `SMTP_USER` and `SMTP_PASS`: SMTP account credentials
- `SMTP_FROM`: optional sender address; defaults to `SMTP_USER`

Keep SMTP credentials in the hosting provider's secret environment settings, never in browser code or committed files. Run the server with `npm start` (or `npm run dev` locally); static-only hosting and `npm run preview` do not provide the quote API.