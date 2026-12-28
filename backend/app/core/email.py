"""Env-driven SMTP email adapter using stdlib smtplib (zero paid SDKs).

When EMAIL_BACKEND=smtp and SMTP_HOST is configured, sends real email via SMTP.
Otherwise operates transparently as `local_dev_no_smtp` without fabricating delivery.
"""
from __future__ import annotations

import logging
import smtplib
from dataclasses import dataclass
from email.message import EmailMessage

from app.core.config import get_settings

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class EmailResult:
    sent: bool
    adapter: str
    error: str | None = None


def send_email(to_email: str, subject: str, body_text: str) -> EmailResult:
    settings = get_settings()
    if not settings.smtp_configured:
        return EmailResult(sent=False, adapter="local_dev_no_smtp")

    msg = EmailMessage()
    msg["From"] = settings.SMTP_FROM
    msg["To"] = to_email
    msg["Subject"] = subject
    msg.set_content(body_text)

    try:
        host = (settings.SMTP_HOST or "").strip()
        port = settings.SMTP_PORT
        timeout = settings.SMTP_TIMEOUT_SECONDS
        if settings.SMTP_USE_SSL:
            server: smtplib.SMTP = smtplib.SMTP_SSL(host=host, port=port, timeout=timeout)
        else:
            server = smtplib.SMTP(host=host, port=port, timeout=timeout)
        with server:
            server.ehlo()
            if settings.SMTP_USE_TLS and not settings.SMTP_USE_SSL:
                server.starttls()
                server.ehlo()
            if settings.SMTP_USER:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD or "")
            server.send_message(msg)
        return EmailResult(sent=True, adapter="smtp")
    except Exception as exc:
        logger.warning("SMTP send failed for %s: %s", to_email, exc.__class__.__name__)
        return EmailResult(sent=False, adapter="smtp", error=exc.__class__.__name__)
