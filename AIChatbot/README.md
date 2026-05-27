# AI Chatbot Microservice

Reusable Python chatbot for portfolio/service websites.

## Run Locally

```bash
cd AIChatbot
python3 app.py
```

If your terminal is already inside the `AIChatbot` folder, run only:

```bash
python3 app.py
```

Do not run `python3 AIChatbot/app.py` from inside `AIChatbot`, because that looks for `AIChatbot/AIChatbot/app.py`.

Default URL:

```text
http://localhost:5055
```

Health check:

```bash
curl http://localhost:5055/health
```

Ask a question:

```bash
curl -X POST http://localhost:5055/chat \
  -H "Content-Type: application/json" \
  -d '{"message":"What services do you offer?"}'
```

## Connect To Another Website

Copy this folder anywhere and run:

```bash
CHATBOT_PORT=5055 WEBSITE_API_BASE=https://your-website.com python3 app.py
```

The bot uses `knowledge.json` as fallback knowledge and can also sync live:

- `/api/services?active=1`
- `/api/projects?published=1`
- `/api/faqs`

## Customize Knowledge

Edit `knowledge.json` to add services, projects, FAQs, pricing, timeline, support, or revision policy.

No external Python packages are required.
