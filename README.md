# travel-website

## Quote request email (EmailJS)

The Request a Quote form (`quote.html` / `quote.js`) sends each request through [EmailJS](https://www.emailjs.com/) directly from the browser — there is no mail server code anymore (the old Node.js `/api/quote` endpoint and Nodemailer/SMTP setup have been removed; `server.js` is now only a static file server, and the form also works on static hosting / `npm run preview`).

### Setup

1. Create an account at [emailjs.com](https://dashboard.emailjs.com/sign-in) and connect an email service (e.g. Outlook) that sends to `ritavitours@outlook.com`.
2. Create an email template for the quote notification. Set its **To Email** to `ritavitours@outlook.com` (or `{{to_email}}`) and its **Reply To** field to `{{reply_to}}` so replies go to the customer. Use the template variables listed below in the subject/body.
3. Optionally create a second template for the customer confirmation (To Email: `{{to_email}}`, Reply To: `ritavitours@outlook.com`).
4. Fill in the configuration constants at the top of `quote.js`:

   - `EMAILJS_SERVICE_ID`: your EmailJS service ID
   - `EMAILJS_TEMPLATE_ID`: the admin notification template ID from step 2
   - `EMAILJS_CONFIRMATION_TEMPLATE_ID`: optional — the confirmation template ID from step 3 (leave empty `""` to skip the confirmation email)
   - `EMAILJS_PUBLIC_KEY`: your EmailJS public key (Account → API Keys). The public key is designed to be embedded in browser code; restrict it to your domain in the EmailJS dashboard (Account → Security → Allowed Origins) to prevent abuse from other sites.

Until the `YOUR_...` placeholders are replaced, the form refuses to send and directs visitors to `ritavitours@outlook.com` instead of showing a false success.

### Template variables

`quote.js` sends these parameters with every request (several aliases are included so templates can use whichever naming they prefer):

| Variable | Value |
| --- | --- |
| `from_name`, `customer_name`, `name`, `full_name` | Customer's full name |
| `from_email`, `customer_email`, `reply_to`, `email` | Customer's email address |
| `phone`, `contact_number` | Customer's contact number |
| `destination` | Selected destination |
| `tour_package`, `tourPackage` | Selected tour package |
| `travel_date`, `preferred_travel_date`, `travelDate` | Preferred travel date (`YYYY-MM-DD`) |
| `travellers`, `number_of_travellers` | Number of travellers |
| `requirements`, `additional_requirements`, `message` | Additional requirements, or `None provided` |
| `to_email` | Recipient for this send (`ritavitours@outlook.com` for the notification, the customer for the confirmation) |
| `to_name` | `Ritavi Tours and Travel` |
| `subject` | `New Request a Quote – Ritavi Tours and Travel` |

### Notes

- The form validates all fields in the browser (same rules the old server enforced) and silently drops submissions with the honeypot field filled.
- Sending now happens client-side with the visitor's browser, so server-side rate limiting/idempotency no longer apply. Configure the limits you need in the EmailJS dashboard (request quotas and origin restrictions on the public key).
- The `mailto:` links in the page footers are plain contact links and are unchanged.
