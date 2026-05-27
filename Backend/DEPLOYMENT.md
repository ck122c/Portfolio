# Portfolio Backend Deployment

## Start Server

```bash
cd "/Users/chandankumar/ Scorce Code/Portfolio./Backend"
npm install
npm start
```

Local URL:

```text
http://localhost:5001
```

Admin login:

```text
http://localhost:5001/admin/login.html
```

## Required Environment Variables

Copy `Backend/.env.example` to `Backend/.env` locally. Never commit real secrets.

Production must set:

```text
NODE_ENV=production
PORT=5001
DB_HOST=your-db-host
DB_PORT=3306
DB_USER=portfolio_app_user
DB_PASS=strong-db-password
DB_NAME=portfolio
FRONTEND_URL=https://yourdomain.com
LOCAL_FRONTEND_URL=http://localhost:5001
ADMIN_PASS=strong-private-admin-password
ADMIN_TOKEN_SECRET=long-random-secret
ADMIN_TOKEN_TTL_MS=3600000
MAIL_HOST=smtp.gmail.com
MAIL_PORT=465
MAIL_SECURE=true
MAIL_USER=your-alert-sender@gmail.com
MAIL_PASS=your-gmail-app-password
ALERT_EMAIL_TO=your-alert-inbox@example.com
```

## Generate `ADMIN_TOKEN_SECRET`

Use a long random value:

```bash
openssl rand -base64 48
```

Paste the output into `ADMIN_TOKEN_SECRET`. Do not reuse your admin password.

## Gmail App Password For Alerts

1. Enable 2-Step Verification on the Gmail account.
2. Open Google Account > Security > App passwords.
3. Create an app password for Mail.
4. Put the generated 16-character password in `MAIL_PASS`.
5. Set `MAIL_USER` to the Gmail sender and `ALERT_EMAIL_TO` to your receiving address.

## MySQL User Recommendation

Create a limited-permission user for this app instead of using `root`.

```sql
CREATE USER 'portfolio_app'@'%' IDENTIFIED BY 'use-a-strong-password';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX
ON portfolio.* TO 'portfolio_app'@'%';
FLUSH PRIVILEGES;
```

Use that user in `DB_USER` and `DB_PASS`.

## HTTPS Recommendation

Run the site behind HTTPS in production through your hosting provider, Nginx, Apache, Cloudflare, or a managed platform. Keep `app.set('trust proxy', 1)` enabled when a reverse proxy terminates TLS. Set `FRONTEND_URL` to the exact public HTTPS origin, for example `https://yourdomain.com`.

## Test Email Alerts

Start the server with mail variables set, then:

```bash
curl -i -X POST http://localhost:5001/api/admin/login \
  -H "Content-Type: application/json" \
  -d '{"password":"wrong-password"}'
```

You should receive a failed admin login alert. Alerts are throttled by event type and IP, so repeated identical events may not send again for about 10 minutes.

## Test Rate Limiting

Run the wrong login command more than five times within 15 minutes. The API should return `429 Too Many Requests`, and a login rate-limit alert should be sent.

For contact/review spam protection, post more than ten submissions from the same IP within 10 minutes to `/api/contact` or `/api/reviews`.

## Verify CORS Allow-List

Allowed origins must exactly match `FRONTEND_URL` or `LOCAL_FRONTEND_URL`.

Allowed local example:

```bash
curl -i http://localhost:5001/api/projects \
  -H "Origin: http://localhost:5001"
```

Blocked example:

```bash
curl -i http://localhost:5001/api/projects \
  -H "Origin: https://unknown.example"
```

The blocked request should return a CORS error and trigger a throttled blocked-origin alert.
