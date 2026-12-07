# Email setup

Every email the app sends (sign-up code, password reset, receipts) goes through one method,
`EmailService.send`. The provider is chosen by an environment variable, so changing provider
never means editing the message code.

| EMAIL_PROVIDER | What happens |
|----------------|--------------|
| `console` (default) | Nothing is sent. With `DEMO_MODE=true` the full email, including the code, is printed in the terminal. Without demo mode only a warning is logged. |
| `brevo` | Sent through Brevo. Needs `BREVO_API_KEY` and `EMAIL_FROM_ADDRESS`. |
| `sendgrid` | Old behaviour. Needs `SENDGRID_API_KEY` and `EMAIL_FROM_ADDRESS`. SendGrid's free plan is now a 60-day trial, so this only works on a paid plan. |

## Local testing (no provider needed)
Leave `EMAIL_PROVIDER` unset and run with `DEMO_MODE=true`. Register an account, then read the
6-digit code in the terminal.

## Going live with Brevo
1. Create a Brevo account and verify the address you will send from (look under Senders).
2. Create an API key in Brevo (look under SMTP & API).
3. In Railway set: `EMAIL_PROVIDER=brevo`, `BREVO_API_KEY=<the key>`, `EMAIL_FROM_ADDRESS=<verified sender>`.
4. Never put the key in a file or in Git.

The free Brevo plan adds Brevo's footer to every email and has a daily sending cap, so check the
current limits on their pricing page before launch.
