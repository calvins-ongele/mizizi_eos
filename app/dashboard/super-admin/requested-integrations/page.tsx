'use client';
import OverlayScrollbarsInit from "@/app/components/customscrollbar";
import { 
  BootstrapBundle, 
  CustomMin, 
  JqueryMin, 
  MomentMin, 
} from "@/app/components/JsClients";  

import React, { useCallback, useEffect, useMemo, useState } from 'react';

/* ============================================================================
   TYPES
============================================================================ */

export type RequestStatus = 'pending' | 'in_review' | 'approved' | 'built' | 'declined';

export interface IntegrationRequestItem {
  id: string;
  providerName: string;
  useCase: string;
  requestedBy: {
    name: string;
    email: string;
    tenantName?: string;
  };
  upvotes: number;
  status: RequestStatus;
  adminNote?: string;
  createdAt: string;
}

export interface IntegrationCategory {
  id: string;
  name: string;
}

const STATUS_META: Record<
  RequestStatus,
  { label: string; color: string; bg: string; icon: string }
> = {
  pending: {
    label: 'Pending',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.14)',
    icon: 'bi-hourglass-split',
  },
  in_review: {
    label: 'In Review',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.14)',
    icon: 'bi-search',
  },
  approved: {
    label: 'Approved',
    color: '#b4f736',
    bg: 'rgba(180, 247, 54, 0.14)',
    icon: 'bi-check2-circle',
  },
  built: {
    label: 'Built & Live',
    color: '#22c55e',
    bg: 'rgba(34, 197, 94, 0.14)',
    icon: 'bi-rocket-takeoff',
  },
  declined: {
    label: 'Declined',
    color: '#ef4444',
    bg: 'rgba(239, 68, 68, 0.14)',
    icon: 'bi-x-circle',
  },
};

/* ============================================================================
   MAIN COMPONENT
============================================================================ */

export default function IntegrationRequestsPage() {
  const [requests, setRequests] = useState<IntegrationRequestItem[]>([]);
  const [categories, setCategories] = useState<IntegrationCategory[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [statusFilter, setStatusFilter] = useState<'ALL' | RequestStatus>('ALL');
  const [search, setSearch] = useState<string>('');
  const [toastMsg, setToastMsg] = useState<{
    text: string;
    type: 'success' | 'danger';
  } | null>(null);

  // Triage / Review Modal State
  const [reviewModal, setReviewModal] = useState<{
    open: boolean;
    item: IntegrationRequestItem | null;
    status: RequestStatus;
    adminNote: string;
  }>({ open: false, item: null, status: 'pending', adminNote: '' });

  // Quick Convert-to-Blueprint Modal State
  const [convertModal, setConvertModal] = useState<{
    open: boolean;
    requestItem: IntegrationRequestItem | null;
    categoryId: string;
    name: string;
    description: string;
    published: boolean;
  }>({
    open: false,
    requestItem: null,
    categoryId: '',
    name: '',
    description: '',
    published: true,
  });

  const notify = (text: string, type: 'success' | 'danger' = 'success') => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 3500);
  };

  /* --------------------------------------------------------------------------
     FETCH REQUESTED INTEGRATIONS FROM API (NO LOCAL FALLBACKS / NO SEEDS)
  -------------------------------------------------------------------------- */
  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/general/integrations?scope=admin&view=requests', {
        method: 'GET',
      });
      const json = await res.json();

      if (!res.ok) {
        throw new Error(
          json.message || json.error || 'Failed to load integration requests'
        );
      } 

      const payload = json.data ?? json;
      setRequests(payload.requestedIntegrations ?? []);
      setCategories(payload.categories ?? []);
    } catch (err: any) {
      notify(err.message || 'Unable to load requested integrations.', 'danger');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  /* --------------------------------------------------------------------------
     LEAN API MUTATION HELPER
  -------------------------------------------------------------------------- */
  const sendMutation = async (payload: {
    scope: 'admin';
    action: string;
    id?: string;
    data?: Record<string, unknown>;
  }) => {
    setSubmitting(true);
    try {
      const res = await fetch('/api/general/integrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.message || json.error || `Request failed (${res.status})`);
      }

      return json.data ?? json;
    } finally {
      setSubmitting(false);
    }
  };

  /* --------------------------------------------------------------------------
     TRIAGE / STATUS UPDATE / DELETE / PROMOTE TO BLUEPRINT
  -------------------------------------------------------------------------- */
  const openReviewModal = (item: IntegrationRequestItem) => {
    setReviewModal({
      open: true,
      item,
      status: item.status,
      adminNote: item.adminNote || '',
    });
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewModal.item) return;

    const targetId = reviewModal.item.id;
    const updateData = {
      status: reviewModal.status,
      adminNote: reviewModal.adminNote.trim(),
    };

    try {
      await sendMutation({
        scope: 'admin',
        action: 'update_request',
        id: targetId,
        data: updateData,
      });

      setRequests((prev) =>
        prev.map((r) => (r.id === targetId ? { ...r, ...updateData } : r))
      );
      notify(`Updated "${reviewModal.item.providerName}" to ${STATUS_META[reviewModal.status].label}.`);
      setReviewModal({ open: false, item: null, status: 'pending', adminNote: '' });
    } catch (err: any) {
      notify(err.message || 'Failed to update request.', 'danger');
    }
  };

  const openConvertModal = (item: IntegrationRequestItem) => {
    setConvertModal({
      open: true,
      requestItem: item,
      categoryId: categories[0]?.id || '',
      name: item.providerName,
      description: item.useCase || `${item.providerName} integration`,
      published: true,
    });
  };

  const handleConvertToBlueprint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertModal.requestItem || !convertModal.name.trim() || !convertModal.categoryId) {
      return;
    }

    const reqId = convertModal.requestItem.id;
    try {
      await sendMutation({
        scope: 'admin',
        action: 'promote_request_to_template',
        id: reqId,
        data: {
          categoryId: convertModal.categoryId,
          name: convertModal.name.trim(),
          description: convertModal.description.trim(),
          published: convertModal.published,
          schema: [
            {
              key: 'api_key',
              label: 'API Key',
              type: 'password',
              required: true,
              placeholder: 'Enter API Key',
            },
          ],
        },
      });

      setRequests((prev) =>
        prev.map((r) => (r.id === reqId ? { ...r, status: 'built' } : r))
      );
      notify(`Created "${convertModal.name.trim()}" blueprint and marked request as Built.`);
      setConvertModal({
        open: false,
        requestItem: null,
        categoryId: '',
        name: '',
        description: '',
        published: true,
      });
    } catch (err: any) {
      notify(err.message || 'Failed to create blueprint from request.', 'danger');
    }
  };

  const handleDeleteRequest = async (item: IntegrationRequestItem) => {
    if (!window.confirm(`Delete integration request for "${item.providerName}"?`)) return;

    try {
      await sendMutation({
        scope: 'admin',
        action: 'delete_request',
        id: item.id,
      });

      setRequests((prev) => prev.filter((r) => r.id !== item.id));
      notify(`Deleted request for "${item.providerName}".`, 'danger');
    } catch (err: any) {
      notify(err.message || 'Failed to delete request.', 'danger');
    }
  };

  /* --------------------------------------------------------------------------
     FILTERING & SUMMARY COUNTS
  -------------------------------------------------------------------------- */
  const counts = useMemo(() => {
    const map: Record<'ALL' | RequestStatus, number> = {
      ALL: requests.length,
      pending: 0,
      in_review: 0,
      approved: 0,
      built: 0,
      declined: 0,
    };
    requests.forEach((r) => {
      if (map[r.status] !== undefined) map[r.status] += 1;
    });
    return map;
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.providerName.toLowerCase().includes(q) ||
        r.useCase.toLowerCase().includes(q) ||
        r.requestedBy.name.toLowerCase().includes(q) ||
        r.requestedBy.email.toLowerCase().includes(q) ||
        (r.requestedBy.tenantName || '').toLowerCase().includes(q)
      );
    });
  }, [requests, statusFilter, search]);

  return (
    <>
    <div className="container-fluid p-4 p-md-5 min-vh-100 bg-canvas text-light">
      {/* Toast Notification */}
      {toastMsg && (
        <div
          className="position-fixed top-0 end-0 m-4 px-4 py-3 rounded-3 shadow-lg d-flex align-items-center gap-2"
          style={{
            zIndex: 1090,
            backgroundColor: toastMsg.type === 'success' ? '#132a1c' : '#2c1218',
            border: `1px solid ${toastMsg.type === 'success' ? '#22c55e' : '#ef4444'}`,
            color: '#f8fafc',
          }}
        >
          <i
            className={`bi ${
              toastMsg.type === 'success'
                ? 'bi-check-circle-fill text-success'
                : 'bi-exclamation-triangle-fill text-danger'
            }`}
          />
          <span className="small fw-medium">{toastMsg.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
        <div>
          <div className="d-flex flex-wrap align-items-center gap-3 mb-1">
            <h1 className="h3 fw-bold mb-0">Requested Integrations</h1>
            <span className="badge rounded-pill px-3 py-2 bg-panel border border-subtle text-lime fw-semibold">
              {counts.pending} pending review
            </span>
          </div>
          <p className="text-muted-slate small mb-0">
            Review integration requests submitted by users, update roadmap status, or promote directly into a blueprint.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchRequests}
          disabled={loading}
          className="btn btn-dark-outline px-3 py-2 small fw-medium d-flex align-items-center gap-2"
        >
          <i className="bi bi-arrow-clockwise" />
          <span>Refresh</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="row g-3 mb-4">
        {[
          { label: 'Total Requests', value: counts.ALL, icon: 'bi-inbox', accent: '#f8fafc' },
          { label: 'Pending Review', value: counts.pending, icon: 'bi-hourglass-split', accent: '#f59e0b' },
          { label: 'Approved / Planned', value: counts.approved + counts.in_review, icon: 'bi-check2-circle', accent: '#b4f736' },
          { label: 'Built & Live', value: counts.built, icon: 'bi-rocket-takeoff', accent: '#22c55e' },
        ].map((stat) => (
          <div key={stat.label} className="col-12 col-sm-6 col-xl-3">
            <div className="app-card p-3 px-4 h-100 d-flex align-items-center justify-content-between">
              <div>
                <div className="text-muted-slate mb-1" style={{ fontSize: '0.75rem' }}>
                  {stat.label}
                </div>
                <div className="h4 fw-bold mb-0">{stat.value}</div>
              </div>
              <div
                className="rounded-3 d-flex align-items-center justify-content-center"
                style={{
                  width: 40,
                  height: 40,
                  backgroundColor: 'rgba(255,255,255,0.04)',
                  color: stat.accent,
                }}
              >
                <i className={`bi ${stat.icon} fs-5`} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Status Filter Pills + Search */}
      <div className="app-card p-3 mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div className="d-flex flex-wrap align-items-center gap-2">
            {(
              ['ALL', 'pending', 'in_review', 'approved', 'built', 'declined'] as const
            ).map((statusKey) => {
              const isActive = statusFilter === statusKey;
              const label =
                statusKey === 'ALL' ? 'All' : STATUS_META[statusKey].label;
              return (
                <button
                  key={statusKey}
                  type="button"
                  onClick={() => setStatusFilter(statusKey)}
                  className={`btn btn-sm px-3 py-2 d-flex align-items-center gap-2 ${
                    isActive ? 'btn-primary' : 'btn-outline-primary'
                  }`}
                >
                  <span>{label}</span>
                  <span
                    className="badge rounded-pill"
                    style={{
                      backgroundColor: isActive ? 'rgba(7,11,18,0.2)' : '#182234',
                      color: isActive ? '#070b12' : '#8b9bb4',
                    }}
                  >
                    {counts[statusKey]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="position-relative" style={{ minWidth: 260 }}>
            <i className="bi bi-search position-absolute top-50 start-0 translate-middle-y ms-3 text-muted-slate small" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search provider, user, or use case..."
              className="form-control search-input-dark ps-5 py-2 small"
            />
          </div>
        </div>
      </div>

      {/* Requests Table / Cards */}
      {loading ? (
        <div className="app-card p-5 text-center text-muted-slate small">
          <div className="spinner-border spinner-border-sm text-lime me-2" role="status" />
          Loading requested integrations...
        </div>
      ) : filteredRequests.length === 0 ? (
        <div className="app-card p-5 text-center">
          <div
            className="rounded-circle d-inline-flex align-items-center justify-content-center mb-3"
            style={{ width: 52, height: 52, backgroundColor: '#182234' }}
          >
            <i className="bi bi-inbox text-muted-slate fs-4" />
          </div>
          <h2 className="h5 fw-bold mb-1">No integration requests found</h2>
          <p className="text-muted-slate small mb-0">
            Requests submitted by users from the Integrations catalog will appear here.
          </p>
        </div>
      ) : (
        <div className="app-card overflow-hidden">
          <div className="table-responsive">
            <table className="table table-dark table-hover align-middle mb-0">
              <thead>
                <tr
                  className="text-muted-slate text-uppercase"
                  style={{ fontSize: '0.72rem', letterSpacing: '0.04em' }}
                >
                  <th className="py-3 px-4 border-subtle">Requested Service</th>
                  <th className="py-3 px-3 border-subtle">Use Case &amp; Notes</th>
                  <th className="py-3 px-3 border-subtle">Requested By</th>
                  <th className="py-3 px-3 border-subtle text-center">Votes</th>
                  <th className="py-3 px-3 border-subtle">Status</th>
                  <th className="py-3 px-3 border-subtle">Submitted</th>
                  <th className="py-3 px-4 border-subtle text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRequests.map((item) => {
                  const meta = STATUS_META[item.status] || STATUS_META.pending;
                  return (
                    <tr key={item.id}>
                      <td className="py-3 px-4 border-subtle">
                        <div className="d-flex align-items-center gap-3">
                          <div
                            className="rounded-3 d-flex align-items-center justify-content-center fw-bold flex-shrink-0 bg-lime-soft text-lime"
                            style={{ width: 38, height: 38, fontSize: '0.9rem' }}
                          >
                            {item.providerName.charAt(0).toUpperCase()}
                          </div>
                          <div className="fw-bold small">{item.providerName}</div>
                        </div>
                      </td>

                      <td className="py-3 px-3 border-subtle" style={{ maxWidth: 320 }}>
                        <div className="small text-light">
                          {item.useCase || (
                            <span className="text-muted-slate fst-italic">
                              No description provided
                            </span>
                          )}
                        </div>
                        {item.adminNote && (
                          <div
                            className="mt-1 text-muted-slate"
                            style={{ fontSize: '0.73rem' }}
                          >
                            <i className="bi bi-chat-left-text me-1 text-lime" />
                            Admin: {item.adminNote}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-3 border-subtle">
                        <div className="small fw-semibold">{item.requestedBy.name}</div>
                        <div className="text-muted-slate" style={{ fontSize: '0.72rem' }}>
                          {item.requestedBy.email}
                          {item.requestedBy.tenantName
                            ? ` • ${item.requestedBy.tenantName}`
                            : ''}
                        </div>
                      </td>

                      <td className="py-3 px-3 border-subtle text-center">
                        <span
                          className="badge rounded-pill px-2 py-1"
                          style={{
                            backgroundColor: '#182234',
                            color: '#f8fafc',
                            fontSize: '0.75rem',
                          }}
                        >
                          <i className="bi bi-arrow-up-short text-lime" />
                          {item.upvotes ?? 1}
                        </span>
                      </td>

                      <td className="py-3 px-3 border-subtle">
                        <span
                          className="badge rounded-pill px-3 py-1 fw-semibold d-inline-flex align-items-center gap-1"
                          style={{
                            backgroundColor: meta.bg,
                            color: meta.color,
                            fontSize: '0.72rem',
                          }}
                        >
                          <i className={`bi ${meta.icon}`} />
                          <span>{meta.label}</span>
                        </span>
                      </td>

                      <td className="py-3 px-3 border-subtle text-muted-slate small">
                        {item.createdAt}
                      </td>

                      <td className="py-3 px-4 border-subtle text-end">
                        <div className="d-inline-flex align-items-center gap-2">
                          {item.status !== 'built' && (
                            <button
                              type="button"
                              disabled={categories.length === 0}
                              onClick={() => openConvertModal(item)}
                              title={
                                categories.length === 0
                                  ? 'Create an integration category first'
                                  : 'Create Blueprint from Request'
                              }
                              className="btn btn-sm btn-primary px-2 py-1 fw-semibold"
                              style={{ fontSize: '0.73rem' }}
                            >
                              <i className="bi bi-plus-circle me-1" />
                              Build Blueprint
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openReviewModal(item)}
                            className="btn btn-sm btn-dark-primary px-2 py-1"
                            style={{ fontSize: '0.73rem' }}
                          >
                            <i className="bi bi-sliders me-1" />
                            Triage
                          </button>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleDeleteRequest(item)}
                            className="btn btn-sm btn-outline-danger px-2 py-1"
                            title="Delete Request"
                            style={{ fontSize: '0.73rem' }}
                          >
                            <i className="bi bi-trash" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================================================================
          MODAL 1: TRIAGE / UPDATE REQUEST STATUS & ADMIN NOTE
      ====================================================================== */}
      {reviewModal.open && reviewModal.item && (
        <div
          className="modal d-block"
          tabIndex={-1}
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.75)', zIndex: 1055 }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <form
              onSubmit={handleSaveReview}
              className="modal-content bg-panel border border-subtle text-light rounded-4 d-flex flex-column"
              style={{ maxHeight: '88vh' }}
            >
              <div className="modal-header border-subtle flex-shrink-0">
                <div>
                  <h2 className="modal-title h5 fw-bold mb-0">
                    Triage: {reviewModal.item.providerName}
                  </h2>
                  <div className="text-muted-slate" style={{ fontSize: '0.75rem' }}>
                    Requested by {reviewModal.item.requestedBy.name}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() =>
                    setReviewModal({
                      open: false,
                      item: null,
                      status: 'pending',
                      adminNote: '',
                    })
                  }
                />
              </div>

              <div className="modal-body overflow-y-auto flex-grow-1" style={{ minHeight: 0 }}>
                <div className="mb-3 p-3 rounded-3 border border-subtle bg-canvas small">
                  <div className="text-muted-slate mb-1" style={{ fontSize: '0.72rem' }}>
                    User Use Case
                  </div>
                  <div>
                    {reviewModal.item.useCase || 'No additional notes provided.'}
                  </div>
                </div>

                <div className="mb-3">
                  <label className="form-label small text-muted-slate">Request Status</label>
                  <select
                    value={reviewModal.status}
                    onChange={(e) =>
                      setReviewModal((p) => ({
                        ...p,
                        status: e.target.value as RequestStatus,
                      }))
                    }
                    className="form-select search-input-dark small"
                  >
                    {(Object.keys(STATUS_META) as RequestStatus[]).map((key) => (
                      <option key={key} value={key}>
                        {STATUS_META[key].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="form-label small text-muted-slate">
                    Internal / Response Note
                  </label>
                  <textarea
                    rows={3}
                    value={reviewModal.adminNote}
                    onChange={(e) =>
                      setReviewModal((p) => ({ ...p, adminNote: e.target.value }))
                    }
                    placeholder="e.g. Scheduled for Q1 sprint, or reason for declining..."
                    className="form-control search-input-dark small"
                  />
                </div>
              </div>

              <div className="modal-footer border-subtle flex-shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setReviewModal({
                      open: false,
                      item: null,
                      status: 'pending',
                      adminNote: '',
                    })
                  }
                  className="btn btn-dark-outline px-3 small"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn btn-primary px-4 small fw-semibold"
                >
                  {submitting ? 'Saving...' : 'Save Status'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================
          MODAL 2: PROMOTE REQUEST INTO AN INTEGRATION BLUEPRINT
      ====================================================================== */}
      {convertModal.open && convertModal.requestItem && (
        <div
          className="modal d-block"
          tabIndex={-1}
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.75)', zIndex: 1055 }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <form
              onSubmit={handleConvertToBlueprint}
              className="modal-content bg-panel border border-subtle text-light rounded-4 d-flex flex-column"
              style={{ maxHeight: '88vh' }}
            >
              <div className="modal-header border-subtle flex-shrink-0">
                <h2 className="modal-title h5 fw-bold">
                  Build Blueprint from Request
                </h2>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() =>
                    setConvertModal({
                      open: false,
                      requestItem: null,
                      categoryId: '',
                      name: '',
                      description: '',
                      published: true,
                    })
                  }
                />
              </div>

              <div className="modal-body overflow-y-auto flex-grow-1" style={{ minHeight: 0 }}>
                <div className="mb-3">
                  <label className="form-label small text-muted-slate">Provider Name</label>
                  <input
                    type="text"
                    required
                    value={convertModal.name}
                    onChange={(e) =>
                      setConvertModal((p) => ({ ...p, name: e.target.value }))
                    }
                    className="form-control search-input-dark small"
                  />
                </div>

                <div className="mb-3">
                  <label className="form-label small text-muted-slate">Assign Category</label>
                  <select
                    required
                    value={convertModal.categoryId}
                    onChange={(e) =>
                      setConvertModal((p) => ({ ...p, categoryId: e.target.value }))
                    }
                    className="form-select search-input-dark small"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mb-3">
                  <label className="form-label small text-muted-slate">Description</label>
                  <input
                    type="text"
                    value={convertModal.description}
                    onChange={(e) =>
                      setConvertModal((p) => ({ ...p, description: e.target.value }))
                    }
                    className="form-control search-input-dark small"
                  />
                </div>

                <div className="form-check form-switch p-2 px-3 rounded-3 border border-subtle bg-canvas d-flex align-items-center justify-content-between">
                  <label htmlFor="promotePublishSwitch" className="form-check-label small fw-medium mb-0">
                    Publish immediately to User end
                  </label>
                  <input
                    type="checkbox"
                    id="promotePublishSwitch"
                    checked={convertModal.published}
                    onChange={(e) =>
                      setConvertModal((p) => ({ ...p, published: e.target.checked }))
                    }
                    className="form-check-input ms-2 my-0"
                  />
                </div>
              </div>

              <div className="modal-footer border-subtle flex-shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setConvertModal({
                      open: false,
                      requestItem: null,
                      categoryId: '',
                      name: '',
                      description: '',
                      published: true,
                    })
                  }
                  className="btn btn-dark-outline px-3 small"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn btn-primary px-4 small fw-semibold"
                >
                  {submitting ? 'Creating...' : 'Create Blueprint'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
    
        <JqueryMin />
        <BootstrapBundle />
        <MomentMin />
        <OverlayScrollbarsInit /> 
        <CustomMin />
        </>
  );
}