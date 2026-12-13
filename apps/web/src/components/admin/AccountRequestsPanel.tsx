"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type AccountRequest = {
  id: string;
  full_name: string;
  date_of_birth: string;
  email: string;
  phone_number: string;
  whatsapp_number: string;
  request_ip: string | null;
  status: "pending" | "processing" | "approved" | "declined";
  notification_status: "pending" | "sent" | "failed";
  created_at: string;
  decided_at: string | null;
  uses_chosen_password: boolean;
};

const PAGE_SIZE = 25;
const REQUEST_PATH = "/api/v1/admin/account-requests";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL?.trim() ||
  (process.env.NODE_ENV === "development" ? "http://localhost:8000" : "https://allsafe-ai-api.onrender.com")
).replace(/\/+$/, "");

async function apiRequest<T>(token: string, path: string, method: "GET" | "POST" | "DELETE" = "GET"): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    cache: "no-store",
    credentials: "omit",
  });
  if (response.status === 204) return undefined as T;
  if (!response.ok) {
    let message = `Account request service returned HTTP ${response.status}.`;
    try {
      const body: unknown = await response.json();
      if (typeof body === "object" && body !== null && "detail" in body) {
        const detail = (body as { detail: unknown }).detail;
        if (typeof detail === "string") message = detail;
      }
    } catch { /* Keep the HTTP message. */ }
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("en-IN", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
  }) + " IST";
}

export default function AccountRequestsPanel({ accessToken, onApproved }: { accessToken: string; onApproved: () => Promise<void> }) {
  const [requests, setRequests] = useState<AccountRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const refreshSequence = useRef(0);

  const refresh = useCallback(async () => {
    const sequence = ++refreshSequence.current;
    setLoading(true);
    try {
      const reply = await apiRequest<{ requests: AccountRequest[]; has_more: boolean }>(
        accessToken, `${REQUEST_PATH}?offset=${offset}&limit=${PAGE_SIZE}&history=${showHistory}`,
      );
      if (sequence !== refreshSequence.current) return;
      if (offset > 0 && Array.isArray(reply.requests) && reply.requests.length === 0) {
        ++refreshSequence.current;
        setError(null);
        setRequests([]);
        setHasMore(false);
        setOffset(0);
        return;
      }
      setRequests(Array.isArray(reply.requests) ? reply.requests : []);
      setHasMore(Boolean(reply.has_more));
      setError(null);
    } catch (cause) {
      if (sequence !== refreshSequence.current) return;
      setRequests([]);
      setHasMore(false);
      setError(cause instanceof Error ? cause.message : "Could not load account requests.");
    } finally {
      if (sequence === refreshSequence.current) setLoading(false);
    }
  }, [accessToken, offset, showHistory]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void refresh(); }, 0);
    const discardPreviousRefresh = () => { ++refreshSequence.current; };
    return () => {
      window.clearTimeout(timer);
      discardPreviousRefresh();
    };
  }, [refresh]);

  function selectHistory(history: boolean) {
    if (showHistory === history) return;
    ++refreshSequence.current;
    setLoading(true);
    setRequests([]);
    setHasMore(false);
    setError(null);
    setOffset(0);
    setShowHistory(history);
  }

  async function decide(request: AccountRequest, action: "approve" | "decline" | "retry-email" | "delete") {
    if (action === "delete" && !window.confirm("Permanently remove this application and its stored personal information?")) return;
    setBusyId(request.id);
    setError(null);
    setNotice(null);
    try {
      const path = `${REQUEST_PATH}/${encodeURIComponent(request.id)}`;
      if (action === "delete") {
        await apiRequest<void>(accessToken, path, "DELETE");
        setNotice("Account request removed.");
      } else {
        const updated = await apiRequest<AccountRequest>(accessToken, `${path}/${action}`, "POST");
        const actionText = action === "approve" ? "Account approved" : action === "decline" ? "Account declined" : "Email retried";
        const emailNotice = {
          sent: "The decision email was sent.",
          failed: "The decision email failed. Use Retry email.",
          pending: "The decision email is pending.",
        };
        setNotice(`${actionText}. ${emailNotice[updated.notification_status]}`);
        if (action === "approve") await onApproved();
      }
      await refresh();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not update the request.";
      await refresh();
      setError(message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section id="account-requests" aria-labelledby="request-queue-title" className="scroll-mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="request-queue-title" className="as-section-title">Account requests</h2>
          <p className="mt-1 text-sm text-ui-muted">Accounts are created only after you approve a request.</p>
        </div>
        <button type="button" onClick={() => void refresh()} disabled={loading || busyId !== null} className="as-button as-button--quiet">{loading ? "Refreshing…" : "Refresh requests"}</button>
      </div>
      <div className="as-view-switcher mt-4" role="group" aria-label="Application view">
        <button type="button" aria-pressed={!showHistory} aria-controls="application-list" disabled={busyId !== null} onClick={() => selectHistory(false)}>To review</button>
        <button type="button" aria-pressed={showHistory} aria-controls="application-list" disabled={busyId !== null} onClick={() => selectHistory(true)}>All applications</button>
      </div>
      {error && <p role="alert" className="mt-4 rounded-lg border border-ui-red/25 bg-ui-red/10 p-3 text-sm text-ui-red">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-lg border border-ui-green/25 bg-ui-green/10 p-3 text-sm text-ui-green">{notice}</p>}
      <div id="application-list" aria-busy={loading} className="mt-3 grid gap-3">
        {requests.map((request) => (
          <article key={request.id} className="as-panel request-card">
            <header className="request-card-header">
              <div className="min-w-0">
                <h3 className="font-semibold text-ui-ink">{request.full_name}</h3>
                <p className="mt-1 break-all text-sm text-ui-green">{request.email}</p>
              </div>
              <span className={`as-pill capitalize ${request.status === "pending" || request.status === "processing" ? "as-pill--amber" : request.status === "approved" ? "as-pill--green" : ""}`}>{request.status}</span>
            </header>
            <dl className="request-card-fields">
              <div><dt className="text-ui-muted">Date of birth</dt><dd className="mt-1 text-ui-ink">{request.date_of_birth}</dd></div>
              <div><dt className="text-ui-muted">Phone</dt><dd className="mt-1 text-ui-ink">{request.phone_number}</dd></div>
              <div><dt className="text-ui-muted">WhatsApp</dt><dd className="mt-1 text-ui-ink">{request.whatsapp_number}</dd></div>
              <div><dt className="text-ui-muted">Received</dt><dd className="mt-1 text-ui-ink">{formatDate(request.created_at)}</dd></div>
              <div><dt className="text-ui-muted">Decision email</dt><dd className="mt-1 text-ui-ink">{["pending", "processing"].includes(request.status) ? "Waiting for decision" : request.notification_status}</dd></div>
            </dl>
            <footer className="request-card-actions">
              {(request.status === "pending" || request.status === "processing") && (
                <>
                  <button type="button" disabled={busyId !== null} onClick={() => void decide(request, "approve")} className="as-button as-button--primary">{busyId === request.id ? "Working…" : request.status === "processing" ? "Resume approval" : "Approve and create account"}</button>
                  <button type="button" disabled={busyId !== null} onClick={() => void decide(request, "decline")} className="as-button as-button--danger">Decline</button>
                </>
              )}
              {(request.status === "approved" || (request.status === "declined" && request.notification_status !== "sent")) && (
                <button type="button" disabled={busyId !== null} onClick={() => void decide(request, "retry-email")}
                  className="as-button as-button--amber">
                  {request.notification_status !== "sent" ? "Retry email" : request.uses_chosen_password ? "Resend approval email" : "Send new setup link"}
                </button>
              )}
              <button type="button" disabled={busyId !== null} onClick={() => void decide(request, "delete")}
                className="as-button as-button--danger request-remove">
                Remove application
              </button>
            </footer>
          </article>
        ))}
        {loading && requests.length === 0 && <p className="as-panel p-5 text-center text-sm text-ui-muted" role="status">Loading applications…</p>}
        {!error && !loading && requests.length === 0 && <p className="as-panel p-5 text-center text-sm text-ui-muted">{showHistory ? "No applications yet." : "No account requests to review."}</p>}
      </div>
      {(offset > 0 || hasMore) && <nav aria-label="Account request pages" className="mt-4 flex items-center gap-4 text-sm text-ui-muted">
        <button type="button" disabled={offset === 0 || loading || busyId !== null} onClick={() => setOffset(value => value - PAGE_SIZE)}
          className="rounded-lg border border-ui-line px-3 py-2 disabled:opacity-50">Previous page</button>
        <span>Page {offset / PAGE_SIZE + 1}</span>
        <button type="button" disabled={!hasMore || loading || busyId !== null} onClick={() => setOffset(value => value + PAGE_SIZE)}
          className="rounded-lg border border-ui-line px-3 py-2 disabled:opacity-50">Next page</button>
      </nav>}
    </section>
  );
}
