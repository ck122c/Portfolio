from __future__ import annotations

import json
import os
import re
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any


BASE_DIR = Path(__file__).resolve().parent
KNOWLEDGE_FILE = BASE_DIR / "knowledge.json"
PORT = int(os.environ.get("CHATBOT_PORT", "5055"))
WEBSITE_API_BASE = os.environ.get("WEBSITE_API_BASE", "http://localhost:5001").rstrip("/")

STOP_WORDS = {
    "a", "an", "and", "are", "can", "do", "for", "from", "hai", "how", "i", "in",
    "is", "it", "ka", "ke", "ki", "kya", "me", "my", "of", "on", "or", "the",
    "to", "tum", "website", "what", "with", "you", "your"
}

DEFAULT_QUESTIONS = [
    "View Projects",
    "Services",
    "Resume",
    "Hire Me",
    "Contact",
    "Blogs"
]

_knowledge_cache: dict[str, Any] | None = None
_knowledge_loaded_at = 0.0


def read_json(path: Path) -> dict[str, Any]:
    if not path.exists():
      return {}
    with path.open("r", encoding="utf-8") as file:
        return json.load(file)


def fetch_json(url: str, timeout: float = 2.5) -> Any:
    req = urllib.request.Request(url, headers={"User-Agent": "Chandan-AI-Assistant/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as response:
        return json.loads(response.read().decode("utf-8"))


def normalize_live_project(item: dict[str, Any]) -> dict[str, Any]:
    return {
        "title": item.get("title") or "Untitled Project",
        "category": item.get("category_label") or item.get("category") or "Project",
        "tech": item.get("tech") or item.get("tags") or "",
        "description": item.get("description") or item.get("content") or "",
        "keywords": [
            item.get("title", ""),
            item.get("category", ""),
            item.get("category_label", ""),
            item.get("tech", ""),
            item.get("tags", "")
        ],
        "url": f"/moreproject/project-detail.html?slug={item.get('slug')}" if item.get("slug") else ""
    }


def normalize_live_service(item: dict[str, Any]) -> dict[str, Any]:
    return {
        "title": item.get("title") or "Service",
        "category": item.get("category") or item.get("service_type") or "Service",
        "description": item.get("description") or item.get("short_description") or "",
        "keywords": [
            item.get("title", ""),
            item.get("category", ""),
            item.get("short_description", "")
        ],
        "url": item.get("demo_url") or "/services.html"
    }


def load_knowledge(force: bool = False) -> dict[str, Any]:
    global _knowledge_cache, _knowledge_loaded_at
    now = time.time()
    if _knowledge_cache is not None and not force and now - _knowledge_loaded_at < 60:
        return _knowledge_cache

    knowledge = read_json(KNOWLEDGE_FILE)
    knowledge.setdefault("services", [])
    knowledge.setdefault("projects", [])
    knowledge.setdefault("faq", [])

    try:
        services = fetch_json(f"{WEBSITE_API_BASE}/api/services?active=1")
        if isinstance(services, list) and services:
            knowledge["services"] = [normalize_live_service(item) for item in services]
    except (urllib.error.URLError, TimeoutError, ValueError, OSError):
        pass

    try:
        projects = fetch_json(f"{WEBSITE_API_BASE}/api/projects?published=1")
        if isinstance(projects, list) and projects:
            knowledge["projects"] = [normalize_live_project(item) for item in projects]
    except (urllib.error.URLError, TimeoutError, ValueError, OSError):
        pass

    try:
        faqs = fetch_json(f"{WEBSITE_API_BASE}/api/faqs")
        if isinstance(faqs, list) and faqs:
            knowledge["faq"] = [
                {"question": item.get("question", ""), "answer": item.get("answer", "")}
                for item in faqs
            ]
    except (urllib.error.URLError, TimeoutError, ValueError, OSError):
        pass

    _knowledge_cache = knowledge
    _knowledge_loaded_at = now
    return knowledge


def tokens(text: str) -> list[str]:
    words = re.findall(r"[a-zA-Z0-9+#.]+", text.lower())
    return [word for word in words if len(word) > 1 and word not in STOP_WORDS]


def item_text(item: dict[str, Any]) -> str:
    parts: list[str] = []
    for key in ("title", "category", "tech", "description", "question", "answer", "url"):
        value = item.get(key)
        if value:
            parts.append(str(value))
    keywords = item.get("keywords")
    if isinstance(keywords, list):
        parts.extend(str(value) for value in keywords)
    return " ".join(parts)


def score_item(query_tokens: list[str], item: dict[str, Any]) -> int:
    text = item_text(item).lower()
    score = 0
    for token in query_tokens:
        if token in text:
            score += 3 if token in str(item.get("title", "")).lower() else 1
    return score


def top_matches(question: str, knowledge: dict[str, Any], limit: int = 4) -> list[dict[str, Any]]:
    query_tokens = tokens(question)
    items: list[dict[str, Any]] = []
    for group in ("services", "projects", "faq"):
        for item in knowledge.get(group, []):
            if isinstance(item, dict):
                items.append({"group": group, **item})

    ranked = sorted(
        ((score_item(query_tokens, item), item) for item in items),
        key=lambda pair: pair[0],
        reverse=True
    )
    return [item for score, item in ranked[:limit] if score > 0]


def service_summary(knowledge: dict[str, Any]) -> str:
    services = knowledge.get("services", [])[:5]
    if not services:
        return (
            "Available services:\n"
            "- Portfolio websites\n"
            "- Data dashboards\n"
            "- AI tools and chatbots\n"
            "- Automation workflows\n\n"
            "Ask any service name and I will explain what is included."
        )

    lines = ["Available services:"]
    for item in services:
        title = item.get("title", "Service")
        category = item.get("category", "Service")
        description = item.get("description", "")
        short = description[:135].rstrip()
        if len(description) > 135:
            short += "..."
        lines.append(f"- {title} ({category}): {short}")
    lines.append("\nAsk about any one service, like website, Power BI dashboard, AI chatbot, resume, or automation.")
    return "\n".join(lines)


def service_detail(question: str, knowledge: dict[str, Any]) -> dict[str, Any] | None:
    services = [item for item in knowledge.get("services", []) if isinstance(item, dict)]
    if not services:
        return None

    q_tokens = tokens(question)
    ranked = sorted(
        ((score_item(q_tokens, {"group": "services", **item}), item) for item in services),
        key=lambda pair: pair[0],
        reverse=True
    )
    score, service = ranked[0]
    if score <= 0:
        return None

    title = service.get("title", "Service")
    category = service.get("category", "Service")
    description = service.get("description", "")
    answer = (
        f"{title} ({category})\n"
        f"What it includes: {description}\n\n"
        "Typical flow: requirement discussion, scope confirmation, design/build, review, revisions, and final delivery.\n"
        "Best for: clients who want a usable product with clean UI, practical features, and support after delivery."
    )
    return {"answer": answer, "service": service}


def build_answer(question: str) -> dict[str, Any]:
    knowledge = load_knowledge()
    q = question.strip()
    q_lower = q.lower()
    matches = top_matches(q, knowledge)

    if any(word in q_lower for word in ["price", "pricing", "cost", "budget", "charge", "kitna"]):
        faq = next((item for item in knowledge.get("faq", []) if "pricing" in item.get("question", "").lower()), None)
        answer = faq.get("answer") if faq else "Pricing depends on scope, features, integrations, and timeline. Share your requirement for a fixed quote."
    elif any(word in q_lower for word in ["timeline", "time", "days", "kab", "delivery"]):
        faq = next((item for item in knowledge.get("faq", []) if "timeline" in item.get("question", "").lower()), None)
        answer = faq.get("answer") if faq else "Timeline depends on scope. Small pages are faster; dashboards and admin systems take longer."
    elif any(word in q_lower for word in ["contact", "hire", "whatsapp", "email"]):
        answer = "You can contact Chandan through the website contact form, Hire Me button, WhatsApp, or email. Share project type, budget, timeline, and details."
    elif any(word in q_lower for word in ["website", "dashboard", "power bi", "chatbot", "automation", "resume", "cv", "ai", "ml model", "python"]):
        detail = service_detail(q, knowledge)
        if detail:
            answer = detail["answer"]
            matches = [{"group": "services", **detail["service"]}, *matches]
        elif matches:
            lead = matches[0]
            title = lead.get("title") or lead.get("question") or "this item"
            description = lead.get("description") or lead.get("answer") or ""
            answer = f"Best match: {title}. {description}"
        else:
            answer = service_summary(knowledge)
    elif any(word in q_lower for word in ["service", "services", "offer", "kya karte"]):
        answer = service_summary(knowledge)
    elif matches:
        lead = matches[0]
        title = lead.get("title") or lead.get("question") or "this item"
        description = lead.get("description") or lead.get("answer") or ""
        answer = f"Best match: {title}. {description}"
    else:
        answer = (
            "Hi, I am Chandan AI Assistant. I can help with projects, services, resume, blogs, FAQ, testimonials, "
            "hiring, dashboards, AI tools, and portfolio websites."
        )

    suggestions = DEFAULT_QUESTIONS
    sources = [
        {
            "type": item.get("group", "knowledge"),
            "title": item.get("title") or item.get("question") or "Knowledge",
            "url": item.get("url", "")
        }
        for item in matches[:3]
    ]
    return {"answer": answer, "sources": sources, "suggestions": suggestions}


def json_response(handler: BaseHTTPRequestHandler, status: int, payload: dict[str, Any]) -> None:
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Access-Control-Allow-Origin", "*")
    handler.send_header("Access-Control-Allow-Headers", "Content-Type")
    handler.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
    handler.send_header("Content-Length", str(len(body)))
    handler.end_headers()
    handler.wfile.write(body)


class ChatbotHandler(BaseHTTPRequestHandler):
    def do_OPTIONS(self) -> None:
        json_response(self, 200, {"success": True})

    def do_GET(self) -> None:
        if self.path.startswith("/health"):
            json_response(self, 200, {"success": True, "service": "AIChatbot", "port": PORT})
            return
        if self.path.startswith("/knowledge"):
            json_response(self, 200, {"success": True, "knowledge": load_knowledge(force=True)})
            return
        json_response(self, 404, {"success": False, "error": "Not found"})

    def do_POST(self) -> None:
        if not self.path.startswith("/chat"):
            json_response(self, 404, {"success": False, "error": "Not found"})
            return

        try:
            content_length = int(self.headers.get("Content-Length", "0"))
            raw_body = self.rfile.read(content_length).decode("utf-8")
            payload = json.loads(raw_body or "{}")
            question = str(payload.get("message") or payload.get("question") or "").strip()
            if not question:
                json_response(self, 400, {"success": False, "error": "Message is required"})
                return
            result = build_answer(question[:600])
            json_response(self, 200, {"success": True, **result})
        except Exception as error:
            json_response(self, 500, {"success": False, "error": str(error)})

    def log_message(self, format: str, *args: Any) -> None:
        print(f"[AIChatbot] {self.address_string()} - {format % args}")


def main() -> None:
    load_knowledge(force=True)
    server = ThreadingHTTPServer(("0.0.0.0", PORT), ChatbotHandler)
    print(f"AI chatbot running on http://localhost:{PORT}")
    print(f"Website API sync source: {WEBSITE_API_BASE}")
    server.serve_forever()


if __name__ == "__main__":
    main()


# run krne ke liye
# kill 3886
# python3 AIChatbot/app.py

# python3 app.py
