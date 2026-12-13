"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { contractsApi } from "@/engine/types/contracts.client";

const STATUS_BADGES: Record<string, string> = {
  draft: "bg-secondary-subtle text-secondary-emphasis",
  internal_review: "bg-info-subtle text-info-emphasis",
  ready: "bg-primary-subtle text-primary-emphasis",
  sent: "bg-warning-subtle text-warning-emphasis",
  partially_signed: "bg-warning text-dark",
  completed: "bg-success-subtle text-success-emphasis",
  declined: "bg-danger-subtle text-danger-emphasis",
  revision_requested: "bg-dark-subtle text-dark-emphasis",
};

export default function ContractCenterPage() {
  const router = useRouter();
  const [contracts, setContracts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [form, setForm] = useState({
    title: "",
    contractType: "Service Agreement",
    description: "",
    initiatingOrganization: "",
    effectiveDate: "",
    expiryDate: "",
    jurisdiction: "Republic of Kenya",
    currency: "KES",
    contractValue: "",
    confidentiality: "confidential" as const,
  });
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadContracts = async () => {
    setLoading(true);
    try {
      const data = await contractsApi.listContracts({
        search: search || undefined,
        executionStatus: statusFilter || undefined,
      });
      setContracts(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadContracts();
  }, [statusFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault(); 
    setCreating(true);
    setError(null);
    try {
      const created = await contractsApi.createContract({
        title: form.title,
        contractType: form.contractType,
        description: form.description || undefined,
        initiatingOrganization: form.initiatingOrganization || undefined,
        effectiveDate: form.effectiveDate || undefined,
        expiryDate: form.expiryDate || undefined,
        jurisdiction: form.jurisdiction || undefined,
        currency: form.currency || undefined,
        contractValue: form.contractValue ? Number(form.contractValue) : undefined,
        confidentiality: form.confidentiality,
      });
      router.push(`/contract-center/${created.uuid}`);
    } catch (err: any) {
      setError(err.message);
      setCreating(false);
    }
  };

  const totalCount = contracts.length;
  const awaitingCount = contracts.filter((c) =>
    ["sent", "viewed", "partially_signed"].includes(c.execution_status)
  ).length;
  const executedCount = contracts.filter((c) => c.execution_status === "completed").length;
  const draftReadyCount = contracts.filter((c) =>
    ["draft", "ready", "internal_review"].includes(c.execution_status)
  ).length;

  return (
    <div className="container-xl py-4">
      {/* Header */}
      {(!showCreateModal) && (
        <>
      <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">Contract Center</h1>
          <p className="text-muted small mb-0">
            Create, manage, and execute agreements with tamper-evident audit trails.
          </p>
        </div>
        <div className="d-flex gap-2">
          <Link href="/contract-center/templates" className="btn btn-outline-secondary">
            Templates
          </Link>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="btn btn-primary"
          >
            + New Contract
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="row g-3 mb-4">
        <div className="col-12 col-sm-6 col-lg-3">
          <div className="card shadow-sm h-100">
            <div className="card-body">
              <div className="text-uppercase text-muted fw-semibold small">Total Contracts</div>
              <div className="fs-2 fw-bold mt-2">{totalCount}</div>
            </div>
          </div>
        </div>
        <div className="col-12 col-sm-6 col-lg-3">
          <div className="card shadow-sm h-100">
            <div className="card-body">
              <div className="text-uppercase text-muted fw-semibold small">In Preparation</div>
              <div className="fs-2 fw-bold text-primary mt-2">{draftReadyCount}</div>
            </div>
          </div>
        </div>
        <div className="col-12 col-sm-6 col-lg-3">
          <div className="card shadow-sm h-100">
            <div className="card-body">
              <div className="text-uppercase text-muted fw-semibold small">Awaiting Signatures</div>
              <div className="fs-2 fw-bold text-warning mt-2">{awaitingCount}</div>
            </div>
          </div>
        </div>
        <div className="col-12 col-sm-6 col-lg-3">
          <div className="card shadow-sm h-100">
            <div className="card-body">
              <div className="text-uppercase text-muted fw-semibold small">Fully Executed</div>
              <div className="fs-2 fw-bold text-success mt-2">{executedCount}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card shadow-sm mb-4">
        <div className="card-body">
          <div className="row g-2">
            <div className="col-12 col-md-7">
              <input
                type="text"
                className="form-control"
                placeholder="Search by title or reference (e.g. CTR-2026-...)..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && loadContracts()}
              />
            </div>
            <div className="col-12 col-md-3">
              <select
                className="form-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All Execution States</option>
                <option value="draft">Draft</option>
                <option value="ready">Ready for Execution</option>
                <option value="sent">Sent</option>
                <option value="partially_signed">Partially Signed</option>
                <option value="completed">Completed</option>
              </select>
            </div>
            <div className="col-12 col-md-2 d-grid">
              <button type="button" onClick={loadContracts} className="btn btn-primary">
                Search
              </button>
            </div>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {/* Contracts Table */}
      <div className="card shadow-sm">
        {loading ? (
          <div className="card-body text-center py-5 text-muted">Loading contracts...</div>
        ) : contracts.length === 0 ? (
          <div className="card-body text-center py-5">
            <p className="fw-semibold mb-1">No contracts found</p>
            <p className="text-muted small mb-0">Create your first contract to begin.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Reference & Title</th>
                  <th>Type</th>
                  <th>Parties / Actors</th>
                  <th>Execution State</th>
                  <th>Effective Date</th>
                  <th className="text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {contracts.map((c) => (
                  <tr key={c.uuid}>
                    <td>
                      <div className="fw-semibold">{c.title}</div>
                      <div className="small font-monospace text-muted">{c.reference_number}</div>
                    </td>
                    <td>{c.contract_type}</td>
                    <td>
                      {c.party_count} parties · {c.participant_count} actors
                    </td>
                    <td>
                      <span
                        className={`badge rounded-pill text-capitalize ${
                          STATUS_BADGES[c.execution_status] || "bg-secondary-subtle text-secondary-emphasis"
                        }`}
                      >
                        {c.execution_status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="text-muted">
                      {c.effective_date ? String(c.effective_date).slice(0, 10) : "—"}
                    </td>
                    <td className="text-end">
                      <Link
                        href={`/contract-center/${c.uuid}`}
                        className="btn btn-sm btn-outline-primary"
                      >
                        Open Workspace →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </>
      )}

      {/* Create Contract Modal */}
      {showCreateModal && (
        <>
          {/* <div className="modal-backdrop fade show" >
          <div className="modal fade show d-block" tabIndex={-1} role="dialog">
            <div className="modal-dialog modal-lg modal-dialog-centered"> */}
              <div className="modal-content">
                <div className="modal-header mb-3">
                  <div>
                    <button
                      type="button" className="btn btn-outline-secondary"
                      onClick={() => setShowCreateModal(false)}
                    ><i className="bi bi-arrow-left"></i> Back </button>
                  </div>
                  <h5 className="modal-title fw-bold mx-5">Create New Contract</h5>
                  
                </div>
                {error && <div className="alert alert-danger">{error}</div>}
                <form onSubmit={handleCreate}>
                  <div className="modal-body">
                    <div className="mb-3">
                      <label className="form-label small fw-semibold">Contract Title *</label>
                      <input
                        required
                        className="form-control"
                        value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                        placeholder="e.g., Master Services Agreement - Acme Corp"
                      />
                    </div>
                    <div className="row g-3 mb-3">
                      <div className="col-md-6">
                        <label className="form-label small fw-semibold">Contract Type *</label>
                        <select
                          className="form-select"
                          value={form.contractType}
                          onChange={(e) => setForm({ ...form, contractType: e.target.value })}
                        >
                          <option>Service Agreement</option>
                          <option>Employment Agreement</option>
                          <option>Non-Disclosure Agreement (NDA)</option>
                          <option>Business Partnership</option>
                          <option>Vendor / Supplier Contract</option>
                          <option>Independent Contractor</option>
                        </select>
                      </div>
                      <div className="col-md-6">
                        <label className="form-label small fw-semibold">Confidentiality</label>
                        <select
                          className="form-select"
                          value={form.confidentiality}
                          onChange={(e) => setForm({ ...form, confidentiality: e.target.value as any })}
                        >
                          <option value="public">Public</option>
                          <option value="internal">Internal</option>
                          <option value="confidential">Confidential</option>
                          <option value="strictly_confidential">Strictly Confidential</option>
                        </select>
                      </div>
                    </div>
                    <div className="row g-3 mb-3">
                      <div className="col-md-6">
                        <label className="form-label small fw-semibold">Effective Date</label>
                        <input
                          type="date"
                          className="form-control"
                          value={form.effectiveDate}
                          onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })}
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="form-label small fw-semibold">Expiry Date</label>
                        <input
                          type="date"
                          className="form-control"
                          value={form.expiryDate}
                          onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="row g-3">
                      <div className="col-md-5">
                        <label className="form-label small fw-semibold">Jurisdiction</label>
                        <input
                          className="form-control"
                          value={form.jurisdiction}
                          onChange={(e) => setForm({ ...form, jurisdiction: e.target.value })}
                        />
                      </div>
                      <div className="col-md-3">
                        <label className="form-label small fw-semibold">Currency</label>
                        <input
                          maxLength={3}
                          className="form-control"
                          value={form.currency}
                          onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })}
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label small fw-semibold">Value</label>
                        <input
                          type="number"
                          step="0.01"
                          className="form-control"
                          value={form.contractValue}
                          onChange={(e) => setForm({ ...form, contractValue: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="modal-footer mt-3">
                    {/* <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => setShowCreateModal(false)}
                    >
                      Cancel
                    </button> */}
                    <button type="submit" disabled={creating} className="btn btn-primary">
                      {creating ? "Creating..." : "Create Draft"}
                    </button>
                  </div>
                </form>
              </div>
            {/* </div>
          </div> 
          </div> */}
        </>
      )}
    </div>
  );
}