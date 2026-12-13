"use client";

import React, { useState } from "react";
import Swal from "sweetalert2";

interface Props {
  contract: any;
  onUpdated: () => void;
}

const LIFECYCLE_BADGES: Record<string, string> = {
  not_started: "bg-secondary",
  active: "bg-success",
  expiring_soon: "bg-warning text-dark",
  expired: "bg-danger",
  renewed: "bg-info text-dark",
  terminated: "bg-dark",
  archived: "bg-secondary",
};

function toDateInput(val: any): string {
  if (!val) return "";
  return String(val).slice(0, 10);
}

export default function ContractLifecyclePanel({ contract, onUpdated }: Props) {
  const [effectiveDate, setEffectiveDate] = useState(toDateInput(contract.effective_date));
  const [expirationDate, setExpirationDate] = useState(toDateInput(contract.expiry_date));
  const [renewalNoticeDays, setRenewalNoticeDays] = useState<number>(
    Number(contract.renewal_notice_days ?? 30)
  );
  const [autoRenew, setAutoRenew] = useState<boolean>(Number(contract.auto_renew) === 1);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState<{ type: "success" | "danger"; msg: string } | null>(null);

  const lifecycleStatus: string = contract.lifecycle_status || "not_started";
  const isCompleted = contract.execution_status === "completed";

  async function handleSaveTerms(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setAlert(null);
    try {
      const res = await fetch(`/api/contracts/${contract.uuid}/lifecycle`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          effectiveDate: effectiveDate || null,
          expirationDate: expirationDate || null,
          renewalNoticeDays: Number(renewalNoticeDays),
          autoRenew,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update terms");

      setAlert({ type: "success", msg: "Contract term dates & renewal policy saved." });
      onUpdated();
    } catch (err: any) {
      setAlert({ type: "danger", msg: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function handleTransition(action: "activate" | "renew" | "terminate" | "archive") {
    let payload: any = { action };

    if (action === "renew") {
      const { value: newDate, isConfirmed } = await Swal.fire({
        title: "Renew Contract Term",
        input: "date",
        inputLabel: "Select New Expiration Date",
        showCancelButton: true,
        confirmButtonColor: "#0d6efd",
        confirmButtonText: "Confirm Renewal",
        inputValidator: (v) => (!v ? "Please choose a new expiration date" : null),
      });
      if (!isConfirmed || !newDate) return;
      payload.newExpirationDate = newDate;
    } else if (action === "terminate") {
      const { value: reason, isConfirmed } = await Swal.fire({
        title: "Terminate Active Contract?",
        input: "textarea",
        inputLabel: "Termination Reason (logged to cryptographic audit ledger)",
        showCancelButton: true,
        confirmButtonColor: "#dc3545",
        confirmButtonText: "Terminate Contract",
        inputValidator: (v) => (!v || v.trim().length < 5 ? "Enter at least 5 characters" : null),
      });
      if (!isConfirmed || !reason) return;
      payload.reason = reason.trim();
    } else {
      const confirm = await Swal.fire({
        text: `Change contract lifecycle status to "${action}"?`,
        icon: "question",
        showCancelButton: true,
        confirmButtonText: "Confirm",
      });
      if (!confirm.isConfirmed) return;
    }

    setAlert(null);
    try {
      const res = await fetch(`/api/contracts/${contract.uuid}/lifecycle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Lifecycle transition failed");

      setAlert({ type: "success", msg: `Lifecycle updated to "${json.data?.lifecycleStatus}".` });
      onUpdated();
    } catch (err: any) {
      setAlert({ type: "danger", msg: err.message });
    }
  }

  return (
    <div className="card border-0 shadow-sm">
      <div className="card-header bg-primary py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <h6 className="mb-0 fw-bold">Contract Term, Renewals & Post-Execution Lifecycle</h6>
          <small className="text-muted">
            Manage effective duration, renewal reminders, termination, and archival status.
          </small>
        </div>
        <span className={`badge text-uppercase ${LIFECYCLE_BADGES[lifecycleStatus] || "bg-secondary"}`}>
          Lifecycle: {lifecycleStatus.replace("_", " ")}
        </span>
      </div>

      <div className="card-body">
        {alert && <div className={`alert alert-${alert.type} py-2 small`}>{alert.msg}</div>}

        {contract.terminated_at_utc && (
          <div className="alert alert-dark small">
            <strong>Terminated on {String(contract.terminated_at_utc)} UTC:</strong>{" "}
            {contract.termination_reason}
          </div>
        )}

        <form onSubmit={handleSaveTerms} className="row g-3 align-items-end">
          <div className="col-sm-6 col-md-3">
            <label className="form-label small fw-bold">Effective Date</label>
            <input
              type="date"
              className="form-control form-control-sm"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
            />
          </div>
          <div className="col-sm-6 col-md-3">
            <label className="form-label small fw-bold">Expiration Date</label>
            <input
              type="date"
              className="form-control form-control-sm"
              value={expirationDate}
              onChange={(e) => setExpirationDate(e.target.value)}
            />
          </div>
          <div className="col-sm-6 col-md-3">
            <label className="form-label small fw-bold">Notice Window (Days)</label>
            <input
              type="number"
              min={0}
              max={365}
              className="form-control form-control-sm"
              value={renewalNoticeDays}
              onChange={(e) => setRenewalNoticeDays(Number(e.target.value))}
            />
          </div>
          <div className="col-sm-6 col-md-3">
            <div className="form-check mb-2">
              <input
                type="checkbox"
                className="form-check-input"
                id="autoRenewCheck"
                checked={autoRenew}
                onChange={(e) => setAutoRenew(e.target.checked)}
              />
              <label className="form-check-label small" htmlFor="autoRenewCheck">
                Auto-Renew (+1 Year)
              </label>
            </div>
            <button type="submit" className="btn btn-primary btn-sm w-100" disabled={saving}>
              {saving ? "Saving..." : "Save Term Settings"}
            </button>
          </div>
        </form>

        {isCompleted && (
          <>
            <hr className="my-4" />
            <div className="d-flex flex-wrap gap-2">
              {lifecycleStatus !== "active" && lifecycleStatus !== "terminated" && (
                <button
                  type="button"
                  className="btn btn-outline-success btn-sm"
                  onClick={() => handleTransition("activate")}
                >
                  Mark Active
                </button>
              )}
              {lifecycleStatus !== "terminated" && lifecycleStatus !== "archived" && (
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm"
                  onClick={() => handleTransition("renew")}
                >
                  Renew Contract Term
                </button>
              )}
              {lifecycleStatus !== "terminated" && lifecycleStatus !== "archived" && (
                <button
                  type="button"
                  className="btn btn-outline-danger btn-sm"
                  onClick={() => handleTransition("terminate")}
                >
                  Terminate Early
                </button>
              )}
              {lifecycleStatus !== "archived" && (
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => handleTransition("archive")}
                >
                  Archive Record
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}