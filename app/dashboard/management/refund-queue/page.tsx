'use client';

import React, { useState, useEffect, useMemo } from 'react';

import OverlayScrollbarsInit from "@/app/components/customscrollbar";
import { 
  BootstrapBundle, 
  CustomMin, 
  JqueryMin, 
  MomentMin, 
} from "@/app/components/JsClients";
import { Toast } from '@/app/components/Toast';


// --- Types ---
type RefundStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

interface RefundRequest {
  id: string;
  orderId: string;
  customerName: string;
  customerEmail: string;
  amount: number;
  currency: string;
  reason: string;
  status: RefundStatus;
  requestedAt: string;
  adminNote?: string;
}

export default function AdminRefundQueuePage() {
  // Data & Fetching State
  const [refunds, setRefunds] = useState<RefundRequest[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filter & Search State
  const [statusFilter, setStatusFilter] = useState<'ALL' | RefundStatus>('PENDING');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Action & Modal State
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [rejectModalTarget, setRejectModalTarget] = useState<RefundRequest | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>('');

  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<string|undefined>(process.env.NEX_PUBLIC_DEFAULT_OFFSET);
  const [data, setData] = useState<any>([]);

  // 1. Fetch Refund Requests from API
  const fetchRefunds = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/management/refund-queue?page=${page}&limit=${limit}`, { method: 'GET' });
      if (!response.ok) {
        throw new Error(`Failed to fetch refunds: ${response.statusText}`);
      }
      const result = await response.json();
      const data: RefundRequest[] = result.data.data; 
      setData(result.data);
      setRefunds(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRefunds();
  }, [page, limit]);

  // 2. Approve Refund Handler
  const handleApprove = async (id: string) => {
    setProcessingId(id);
    try {
      const response = await fetch(`/api/admin/refunds/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'APPROVED' }),
      });

      if (!response.ok) throw new Error('Failed to approve refund');

      setRefunds((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: 'APPROVED' } : item))
      );
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error approving refund');
    } finally {
      setProcessingId(null);
    }
  };

  // 3. Reject Refund Handler
  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalTarget) return;

    const targetId = rejectModalTarget.id;
    setProcessingId(targetId);

    try {
      const response = await fetch(`/api/admin/refunds/${targetId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'REJECTED',
          adminNote: rejectionReason,
        }),
      });

      if (!response.ok) throw new Error('Failed to reject refund');

      setRefunds((prev) =>
        prev.map((item) =>
          item.id === targetId
            ? { ...item, status: 'REJECTED', adminNote: rejectionReason }
            : item
        )
      );

      setRejectModalTarget(null);
      setRejectionReason('');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error rejecting refund');
    } finally {
      setProcessingId(null);
    }
  };

  // 4. Derived / Filtered Data
  const filteredRefunds = useMemo(() => {
    return refunds.filter((refund) => {
      const matchesStatus = statusFilter === 'ALL' || refund.status === statusFilter;
      const query = searchQuery.toLowerCase();
      const matchesSearch =
        refund.orderId.toLowerCase().includes(query) ||
        refund.customerName.toLowerCase().includes(query) ||
        refund.customerEmail.toLowerCase().includes(query);

      return matchesStatus && matchesSearch;
    });
  }, [refunds, statusFilter, searchQuery]);

  const pendingCount = useMemo(
    () => refunds.filter((r) => r.status === 'PENDING').length,
    [refunds]
  );

  // Helper for formatting currency
  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
    }).format(amount);
  };

  return (
    <>
    <div className="bg-body-tertiary min-vh-100 py-4 py-md-5">
      <div className="container">
        {/* Header */}
        <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3 mb-4">
          <div>
            <h1 className="h3 fw-bold mb-1">Refund Approval Queue</h1>
            <p className="text-body-secondary small mb-0">
              Review, approve, or reject customer refund requests.
            </p>
          </div>
          <div className="d-flex align-items-center gap-2">
            <span className="badge rounded-pill text-bg-warning px-3 py-2">
              {pendingCount} Pending
            </span>
            <button
              type="button"
              onClick={fetchRefunds}
              disabled={isLoading}
              className="btn btn-outline-secondary btn-sm"
            >
              {isLoading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>

        {/* Controls: Nav Pills & Search */}
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
          <ul className="nav nav-pills bg-body p-1 rounded border">
            {(['PENDING', 'APPROVED', 'REJECTED', 'ALL'] as const).map((tab) => (
              <li className="nav-item" key={tab}>
                <button
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`nav-link py-1 px-3 small fw-medium ${
                    statusFilter === tab ? 'active' : 'text-body-secondary'
                  }`}
                >
                  {tab.charAt(0) + tab.slice(1).toLowerCase()}
                </button>
              </li>
            ))}
          </ul>

          <div className="w-100" style={{ maxWidth: '320px' }}>
            <input
              type="search"
              placeholder="Search order ID, name, or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="form-control form-control-sm"
            />
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div
            className="alert alert-danger d-flex align-items-center justify-content-between"
            role="alert"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={fetchRefunds}
              className="btn btn-sm btn-outline-danger fw-semibold"
            >
              Try again
            </button>
          </div>
        )}

        {/* Main Table Card */}
        <div className="card shadow-sm border-0">
          {isLoading ? (
            <div className="card-body text-center py-5 text-body-secondary">
              <div className="spinner-border spinner-border-sm me-2" role="status" />
              Loading refund requests...
            </div>
          ) : filteredRefunds.length === 0 ? (
            <div className="card-body text-center py-5 text-body-secondary">
              No refund requests found matching your filters.
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light text-uppercase small text-body-secondary">
                  <tr>
                    <th className="ps-4">Order / Date</th>
                    <th>Customer</th>
                    <th>Amount</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th className="text-end pe-4">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRefunds.map((refund) => {
                    const isProcessing = processingId === refund.id;

                    return (
                      <tr key={refund.id}>
                        <td className="ps-4 text-nowrap">
                          <div className="fw-semibold">#{refund.orderId}</div>
                          <div className="small text-body-secondary">
                            {new Date(refund.requestedAt).toLocaleDateString()}
                          </div>
                        </td>
                        <td>
                          <div className="fw-medium">{refund.customerName}</div>
                          <div className="small text-body-secondary">{refund.customerEmail}</div>
                        </td>
                        <td className="text-nowrap fw-semibold">
                          {formatCurrency(refund.amount, refund.currency)}
                        </td>
                        <td style={{ maxWidth: '280px' }}>
                          <p
                            className="mb-0 text-truncate"
                            style={{ maxWidth: '280px' }}
                            title={refund.reason}
                          >
                            {refund.reason}
                          </p>
                          {refund.adminNote && (
                            <div className="small text-danger mt-1">
                              Note: {refund.adminNote}
                            </div>
                          )}
                        </td>
                        <td className="text-nowrap">
                          <StatusBadge status={refund.status} />
                        </td>
                        <td className="text-end pe-4 text-nowrap">
                          {refund.status === 'PENDING' ? (
                            <div className="btn-group btn-group-sm" role="group">
                              <button
                                type="button"
                                onClick={() => handleApprove(refund.id)}
                                disabled={isProcessing}
                                className="btn btn-success"
                              >
                                {isProcessing ? 'Saving...' : 'Approve'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setRejectModalTarget(refund)}
                                disabled={isProcessing}
                                className="btn btn-outline-danger"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="small text-body-tertiary fst-italic">Resolved</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

         {/* <!-- Pagination --> */} 
                        {data && (
                          <div className="d-flex justify-content-between align-items-center mt-2 p-2">
                            <select className="pagination-select"
                            onChange={(e)=>{setLimit(e.target.value); }} defaultValue={limit} >
                              <option value="10" >10 per page</option>
                              <option value="24"  >24 per page</option>
                              <option value="40" >40 per page</option>
                              <option value="60" >60 per page</option>
                              <option value="80" >80 per page</option>
                              <option value="100" >100 per page</option>
                            </select>
                            <small>
                              Page {data.page} of {data.totalPages} — Total {data.total}{" "}
                              items
                            </small>

                            <div className="btn-group">
                              <button
                                className="btn btn-sm btn-outline-secondary"
                                disabled={page === 1}
                                onClick={() => setPage((p) => p - 1)}
                              >
                                Prev
                              </button>

                              <button
                                className="btn btn-sm btn-outline-secondary"
                                disabled={page === data.totalPages}
                                onClick={() => setPage((p) => p + 1)}
                              >
                                Next
                              </button>
                            </div>
                          </div>
                        )}
      </div>

      {/* Bootstrap 5.3 React-Controlled Modal */}
      {rejectModalTarget && (
        <>
          <div className="modal-backdrop fade show" />
          <div
            className="modal fade show d-block"
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
          >
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content shadow">
                <form onSubmit={handleRejectSubmit}>
                  <div className="modal-header">
                    <h5 className="modal-title fw-bold">Reject Refund Request</h5>
                    <button
                      type="button"
                      className="btn-close"
                      aria-label="Close"
                      onClick={() => {
                        setRejectModalTarget(null);
                        setRejectionReason('');
                      }}
                    />
                  </div>

                  <div className="modal-body">
                    <p className="small text-body-secondary">
                      Provide a reason for rejecting order{' '}
                      <span className="fw-semibold text-body">
                        #{rejectModalTarget.orderId}
                      </span>{' '}
                      ({formatCurrency(rejectModalTarget.amount, rejectModalTarget.currency)}).
                    </p>

                    <div className="mb-3">
                      <label htmlFor="rejectionReason" className="form-label small fw-medium">
                        Rejection Reason
                      </label>
                      <textarea
                        id="rejectionReason"
                        required
                        rows={3}
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="e.g., Outside the 30-day return window..."
                        className="form-control"
                      />
                    </div>
                  </div>

                  <div className="modal-footer">
                    <button
                      type="button"
                      onClick={() => {
                        setRejectModalTarget(null);
                        setRejectionReason('');
                      }}
                      className="btn btn-secondary btn-sm"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={processingId === rejectModalTarget.id || !rejectionReason.trim()}
                      className="btn btn-danger btn-sm"
                    >
                      {processingId === rejectModalTarget.id
                        ? 'Rejecting...'
                        : 'Confirm Rejection'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </>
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

// --- Subcomponents ---
function StatusBadge({ status }: { status: RefundStatus }) {
  const styles: Record<RefundStatus, string> = {
    PENDING: 'text-bg-warning',
    APPROVED: 'text-bg-success',
    REJECTED: 'text-bg-danger',
  };

  return <span className={`badge rounded-pill ${styles[status]}`}>{status}</span>;
}