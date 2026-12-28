/* Farmer-to-World public compliance site — vanilla JS (no tracking, no cookies, no external deps).
 *
 * Owner deployment configuration:
 * Set DELETE_REQUEST_ENDPOINT to your live HTTPS account-deletion request endpoint
 * (for example, "https://api.yourdomain.example/api/v1/public/deletion-requests")
 * ONLY after hosting and verifying your backend.
 * Leave empty ("") while pre-launch so the page honestly prepares a request preview
 * and email draft instead of simulating a backend submission.
 */
window.FTW_CONFIG = Object.assign(
  {
    DELETE_REQUEST_ENDPOINT: "",
    SUPPORT_EMAIL_PLACEHOLDER: "[OWNER_SUPPORT_EMAIL]",
  },
  window.FTW_CONFIG || {}
);

(function () {
  "use strict";

  /* ---------------- Accessible mobile navigation ---------------- */
  const toggle = document.getElementById("nav-toggle");
  const nav = document.getElementById("primary-nav");

  if (toggle && nav) {
    const closeNav = () => {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Open navigation menu");
    };

    toggle.addEventListener("click", () => {
      const isOpen = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(isOpen));
      toggle.setAttribute(
        "aria-label",
        isOpen ? "Close navigation menu" : "Open navigation menu"
      );
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && nav.classList.contains("is-open")) {
        closeNav();
        toggle.focus();
      }
    });

    document.addEventListener("click", (event) => {
      if (
        nav.classList.contains("is-open") &&
        !nav.contains(event.target) &&
        !toggle.contains(event.target)
      ) {
        closeNav();
      }
    });
  }

  /* ---------------- Account deletion request handler ---------------- */
  const form = document.getElementById("deletion-request-form");
  if (!form) {
    return;
  }

  const emailInput = document.getElementById("account-email");
  const roleSelect = document.getElementById("account-role");
  const scopeSelect = document.getElementById("request-scope");
  const reasonInput = document.getElementById("deletion-reason");
  const confirmBox = document.getElementById("confirm-understanding");
  const submitBtn = document.getElementById("submit-deletion-btn");

  const emailError = document.getElementById("account-email-error");
  const roleError = document.getElementById("account-role-error");
  const confirmError = document.getElementById("confirm-understanding-error");

  const statusPanel = document.getElementById("deletion-status-panel");
  const statusBadge = document.getElementById("deletion-status-badge");
  const statusTitle = document.getElementById("deletion-status-title");
  const statusMessage = document.getElementById("deletion-status-message");
  const previewWrap = document.getElementById("deletion-preview-wrap");
  const previewText = document.getElementById("deletion-preview-text");
  const copyBtn = document.getElementById("copy-request-btn");
  const downloadBtn = document.getElementById("download-request-btn");
  const mailtoLink = document.getElementById("mailto-request-link");
  const modeNotice = document.getElementById("endpoint-mode-notice");

  const config = window.FTW_CONFIG || {};
  const rawEndpoint = String(config.DELETE_REQUEST_ENDPOINT || "").trim();
  const isHttpsEndpoint = /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(rawEndpoint);
  const supportEmail = String(
    config.SUPPORT_EMAIL_PLACEHOLDER || "[OWNER_SUPPORT_EMAIL]"
  ).trim();
  const hasRealSupportEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail);

  if (modeNotice) {
    if (isHttpsEndpoint) {
      modeNotice.innerHTML =
        '<p class="callout-title">Live web submission endpoint configured</p>' +
        "<p>Requests submitted below are transmitted over HTTPS to the configured deletion endpoint. You may also delete your account directly inside the Farmer-to-World app.</p>";
      modeNotice.classList.remove("callout-warn");
    } else {
      modeNotice.innerHTML =
        '<p class="callout-title">Pre-launch mode: live submission endpoint not yet connected</p>' +
        "<p>No automated web backend is hosted at this URL yet. Submitting this form does <strong>not</strong> transmit data anywhere or simulate a deletion. Instead, it generates a verifiable request draft you can copy, download, or send once the owner publishes <code>" +
        escapeHtml(supportEmail) +
        "</code> or connects a live HTTPS endpoint.</p>";
    }
  }

  let latestDraft = "";
  let latestRef = "";

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function makeReferenceId() {
    const stamp = new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
    const bytes = new Uint8Array(4);
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return "FTW-DEL-" + stamp + "-" + hex.toUpperCase();
  }

  function clearErrors() {
    [
      [emailInput, emailError],
      [roleSelect, roleError],
      [confirmBox, confirmError],
    ].forEach(([el, errEl]) => {
      if (el) el.setAttribute("aria-invalid", "false");
      if (errEl) {
        errEl.textContent = "";
        errEl.hidden = true;
      }
    });
  }

  function showError(inputEl, errorEl, message) {
    if (inputEl) inputEl.setAttribute("aria-invalid", "true");
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.hidden = false;
    }
  }

  function validate() {
    clearErrors();
    let valid = true;
    const email = (emailInput.value || "").trim();
    const role = (roleSelect.value || "").trim();
    const confirmed = Boolean(confirmBox.checked);

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showError(
        emailInput,
        emailError,
        "Please enter the valid email address linked to your account."
      );
      valid = false;
    }
    if (!role) {
      showError(roleSelect, roleError, "Please select your primary account role.");
      valid = false;
    }
    if (!confirmed) {
      showError(
        confirmBox,
        confirmError,
        "Please confirm that you understand deletion consequences and ownership verification."
      );
      valid = false;
    }
    return valid;
  }

  function buildDraftText(payload) {
    const scopeLabel =
      payload.scope === "full_account_deletion"
        ? "Full account deletion and eligible personal data erasure"
        : "Partial data deletion (keep account active, request removal of specific data)";
    return [
      "Farmer-to-World — Account / Data Deletion Request",
      "=================================================",
      "Reference ID:     " + payload.reference_id,
      "Prepared At (UTC):" + " " + payload.requested_at_utc,
      "Account Email:    " + payload.email,
      "Primary Role:     " + payload.role,
      "Request Scope:    " + scopeLabel,
      "Additional Notes: " + (payload.reason || "(none provided)"),
      "",
      "Verification Statement:",
      "I confirm that I control the account associated with the email above",
      "and request processing under the Farmer-to-World Privacy Policy.",
      "Please send ownership verification instructions before permanent erasure.",
    ].join("\n");
  }

  function setStatus(kind, badgeText, titleText, messageHtml, showDraft) {
    statusPanel.hidden = false;
    statusPanel.classList.remove("is-preview", "is-error", "is-sent");
    statusBadge.classList.remove("status-tag-green", "status-tag-danger");

    if (kind === "sent") {
      statusPanel.classList.add("is-sent");
      statusBadge.classList.add("status-tag-green");
    } else if (kind === "error") {
      statusPanel.classList.add("is-error");
      statusBadge.classList.add("status-tag-danger");
    } else {
      statusPanel.classList.add("is-preview");
    }

    statusBadge.textContent = badgeText;
    statusTitle.textContent = titleText;
    statusMessage.innerHTML = messageHtml;
    previewWrap.hidden = !showDraft;

    if (showDraft) {
      previewText.textContent = latestDraft;
      const subject = encodeURIComponent(
        "Account Deletion Request [" + latestRef + "]"
      );
      const body = encodeURIComponent(latestDraft);
      if (hasRealSupportEmail) {
        mailtoLink.href = "mailto:" + encodeURIComponent(supportEmail) + "?subject=" + subject + "&body=" + body;
        mailtoLink.removeAttribute("aria-disabled");
        mailtoLink.textContent = "Open Email Draft to " + supportEmail;
      } else {
        mailtoLink.href = "mailto:?subject=" + subject + "&body=" + body;
        mailtoLink.textContent = "Open Email Draft (fill owner address)";
      }
    }

    statusPanel.focus();
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!validate()) {
      const firstInvalid = form.querySelector('[aria-invalid="true"]');
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    latestRef = makeReferenceId();
    const payload = {
      reference_id: latestRef,
      requested_at_utc: new Date().toISOString(),
      email: emailInput.value.trim(),
      role: roleSelect.value,
      scope: scopeSelect.value,
      reason: (reasonInput.value || "").trim().slice(0, 1000),
      source: "public_web_delete_account_page",
    };
    latestDraft = buildDraftText(payload);

    if (!isHttpsEndpoint) {
      setStatus(
        "preview",
        "Not Transmitted — Draft Ready",
        "Deletion request draft prepared (not sent to a server)",
        "Because this static site is in pre-launch mode without a live HTTPS deletion API connected, <strong>nothing was sent or deleted</strong>. Save reference <code>" +
          escapeHtml(latestRef) +
          "</code> and either use the in-app Delete Account control when signed in, or send the draft below to <code>" +
          escapeHtml(supportEmail) +
          "</code> once published.",
        true
      );
      return;
    }

    submitBtn.disabled = true;
    const origLabel = submitBtn.textContent;
    submitBtn.textContent = "Submitting request…";

    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 15000);
      const response = await fetch(rawEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error("HTTP " + response.status);
      }

      setStatus(
        "sent",
        "Request Submitted",
        "Account deletion request received for verification",
        "Your request was accepted by the configured HTTPS endpoint with reference <code>" +
          escapeHtml(latestRef) +
          "</code>. Please check your email for ownership verification instructions before permanent erasure proceeds.",
        true
      );
    } catch (error) {
      const errLabel =
        error && error.name === "AbortError"
          ? "Request timed out"
          : escapeHtml(String((error && error.message) || "Network error"));
      setStatus(
        "error",
        "Submission Failed",
        "Could not transmit your request right now",
        "Error: <code>" +
          errLabel +
          "</code>. Your account has <strong>not</strong> been deleted. You can copy or download the draft below and email it to <code>" +
          escapeHtml(supportEmail) +
          "</code>, or retry inside the app.",
        true
      );
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = origLabel;
    }
  });

  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      if (!latestDraft) return;
      try {
        await navigator.clipboard.writeText(latestDraft);
        const old = copyBtn.textContent;
        copyBtn.textContent = "Copied to clipboard";
        window.setTimeout(() => {
          copyBtn.textContent = old;
        }, 2400);
      } catch (_err) {
        const range = document.createRange();
        range.selectNodeContents(previewText);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
      }
    });
  }

  if (downloadBtn) {
    downloadBtn.addEventListener("click", () => {
      if (!latestDraft) return;
      const blob = new Blob([latestDraft + "\n"], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = (latestRef || "farmer-to-world-deletion-request") + ".txt";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }
})();
