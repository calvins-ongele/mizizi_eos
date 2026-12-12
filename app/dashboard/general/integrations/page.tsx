'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import OverlayScrollbarsInit from "@/app/components/customscrollbar";
import { 
  BootstrapBundle, 
  CustomMin, 
  JqueryMin, 
  MomentMin, 
} from "@/app/components/JsClients"

/* ============================================================================
   TYPES (ALIGNED WITH ADMIN BLUEPRINT API)
============================================================================ */

export type ConfigFieldType = 'text' | 'password' | 'url' | 'select' | 'boolean';

export interface ConfigFieldSchema {
  key: string;
  label: string;
  type: ConfigFieldType;
  required: boolean;
  placeholder?: string;
  options?: string[];
}

export interface IntegrationCategory {
  id: string;
  name: string;
  description?: string;
  icon?: string;
}

export interface PublishedIntegrationTemplate {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  icon: string;
  iconColor: string;
  published: boolean;
  schema: ConfigFieldSchema[];
}

export interface UserIntegrationConnection {
  templateId: string;
  connected: boolean;
  enabled: boolean;
  lastSynced?: string;
  credentials: Record<string, string | boolean>;
}

/* ============================================================================
   USER INTEGRATIONS PAGE
============================================================================ */

export default function UserIntegrationsPage() {
  const [categories, setCategories] = useState<IntegrationCategory[]>([]);
  const [templates, setTemplates] = useState<PublishedIntegrationTemplate[]>([]);
  const [userConnections, setUserConnections] = useState<
    Record<string, UserIntegrationConnection>
  >({});

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [toastMsg, setToastMsg] = useState<{
    text: string;
    type: 'success' | 'danger';
  } | null>(null);

  // Dynamic Credential Configuration Modal
  const [configModal, setConfigModal] = useState<{
    open: boolean;
    template: PublishedIntegrationTemplate | null;
    values: Record<string, string | boolean>;
    revealedSecrets: Record<string, boolean>;
  }>({ open: false, template: null, values: {}, revealedSecrets: {} });

  // Request Integration Modal
  const [requestModal, setRequestModal] = useState<{
    open: boolean;
    providerName: string;
    useCase: string;
  }>({ open: false, providerName: '', useCase: '' });

  const notify = (text: string, type: 'success' | 'danger' = 'success') => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 3500);
  };

  /* --------------------------------------------------------------------------
     FETCH CATEGORIES, PUBLISHED TEMPLATES & USER CONNECTIONS FROM API
  -------------------------------------------------------------------------- */
  const fetchIntegrations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/general/integrations?scope=user', { method: 'GET' });
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.message || json.error || 'Failed to load integrations');
      }

      const payload = json.data ?? json;
      const fetchedCategories: IntegrationCategory[] = payload.categories ?? [];
      const fetchedTemplates: PublishedIntegrationTemplate[] = (
        payload.templates ?? []
      ).filter((t: PublishedIntegrationTemplate) => t.published !== false);

      setCategories(fetchedCategories);
      setTemplates(fetchedTemplates);
      setUserConnections(payload.userConnections ?? {});
    } catch (err: any) {
      notify(err.message || 'Unable to load integrations.', 'danger');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchIntegrations();
  }, [fetchIntegrations]);

  /* --------------------------------------------------------------------------
     LEAN API MUTATION HELPER
  -------------------------------------------------------------------------- */
  const sendUserMutation = async (payload: {
    scope: 'user';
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
     OPEN / SAVE / TOGGLE / DISCONNECT USER CONFIGURATION
  -------------------------------------------------------------------------- */
  const openConfigureModal = (tpl: PublishedIntegrationTemplate) => {
    const existing = userConnections[tpl.id];
    const initialValues: Record<string, string | boolean> = {};

    tpl.schema.forEach((field) => {
      if (existing?.credentials?.[field.key] !== undefined) {
        initialValues[field.key] = existing.credentials[field.key];
      } else if (field.type === 'select' && field.options?.length) {
        initialValues[field.key] = field.options[0];
      } else if (field.type === 'boolean') {
        initialValues[field.key] = false;
      } else {
        initialValues[field.key] = '';
      }
    });

    setConfigModal({
      open: true,
      template: tpl,
      values: initialValues,
      revealedSecrets: {},
    });
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configModal.template) return;

    const tpl = configModal.template;
    try {
      const res = await sendUserMutation({
        scope: 'user',
        action: 'save_credentials',
        id: tpl.id,
        data: { credentials: configModal.values },
      });

      const savedConnection: UserIntegrationConnection = res.connection ?? {
        templateId: tpl.id,
        connected: true,
        enabled: true,
        lastSynced: 'Last synced: Just now',
        credentials: { ...configModal.values },
      };

      setUserConnections((prev) => ({
        ...prev,
        [tpl.id]: savedConnection,
      }));
      notify(`${tpl.name} connected successfully.`);
      setConfigModal({
        open: false,
        template: null,
        values: {},
        revealedSecrets: {},
      });
    } catch (err: any) {
      notify(err.message || 'Failed to save configuration.', 'danger');
    }
  };

  const handleToggleEnabled = async (tpl: PublishedIntegrationTemplate) => {
    const current = userConnections[tpl.id];
    if (!current) return;

    const nextEnabled = !current.enabled;
    try {
      await sendUserMutation({
        scope: 'user',
        action: 'toggle_connection',
        id: tpl.id,
        data: { enabled: nextEnabled },
      });

      setUserConnections((prev) => ({
        ...prev,
        [tpl.id]: { ...current, enabled: nextEnabled },
      }));
      notify(`${tpl.name} ${nextEnabled ? 'enabled' : 'paused'}.`);
    } catch (err: any) {
      notify(err.message || 'Failed to update status.', 'danger');
    }
  };

  const handleDisconnect = async (tpl: PublishedIntegrationTemplate) => { 
    const swal = await Swal.fire({
      text: `Disconnect ${tpl.name} and clear your saved API keys?`,
      icon:"warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, Continue!"
    });

    if (!swal.isConfirmed) return;

    try {
      await sendUserMutation({
        scope: 'user',
        action: 'disconnect',
        id: tpl.id,
      });

      setUserConnections((prev) => {
        const copy = { ...prev };
        delete copy[tpl.id];
        return copy;
      });
      notify(`Disconnected ${tpl.name}.`, 'danger');
    } catch (err: any) {
      notify(err.message || 'Failed to disconnect integration.', 'danger');
    }
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestModal.providerName.trim()) return;

    try {
      await sendUserMutation({
        scope: 'user',
        action: 'request_integration',
        data: {
          providerName: requestModal.providerName.trim(),
          useCase: requestModal.useCase.trim(),
        },
      });
      notify(`Request submitted for ${requestModal.providerName.trim()}.`);
      setRequestModal({ open: false, providerName: '', useCase: '' });
    } catch (err: any) {
      notify(err.message || 'Unable to submit integration request.', 'danger');
    }
  };

  /* --------------------------------------------------------------------------
     FILTERED VIEW & COUNTS
  -------------------------------------------------------------------------- */
  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((tpl) => {
      const catMatch =
        selectedCategoryId === 'ALL' || tpl.categoryId === selectedCategoryId;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q)
      );
    });
  }, [templates, selectedCategoryId, search]);

  const connectedCount = useMemo(
    () => templates.filter((t) => userConnections[t.id]?.connected).length,
    [templates, userConnections]
  );

  const getCategoryName = (catId: string) =>
    categories.find((c) => c.id === catId)?.name || 'General';

  return (
    <>
    <div className="container-fluid p-4 p-md-5 min-vh-100 bg-canvas text-light">
      {/* Feedback Toast */}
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
          <h1 className="h3 fw-bold mb-1">Integrations</h1>
          <p className="text-muted-slate mb-0 small">
            Connect your favorite tools and services.
          </p>
        </div>
        <span className="badge rounded-pill px-3 py-2 bg-panel border border-subtle text-lime fw-semibold">
          {connectedCount} connected
        </span>
      </div>

      {/* Category Filter Pills + Search */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategoryId('ALL')}
            className={`btn btn-sm px-3 py-2 ${
              selectedCategoryId === 'ALL' ? 'btn-primary' : 'btn-outline-primary text-light'
            }`}
          >
            All ({templates.length})
          </button>

          {categories.map((cat) => {
            const isActive = selectedCategoryId === cat.id;
            const count = templates.filter((t) => t.categoryId === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(cat.id)}
                className={`btn btn-sm px-3 py-2 d-flex align-items-center gap-2 ${
                  isActive ? 'btn-primary' : 'btn-outline-primary '
                }`}
              >
                {cat.icon && <i className={`bi ${cat.icon}`} />}
                <span>{cat.name}</span>
                <span
                  className="badge rounded-pill"
                  style={{
                    backgroundColor: isActive ? 'rgba(7,11,18,0.2)' : '#182234',
                    color: isActive ? '#070b12' : '#8b9bb4',
                  }}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="position-relative" style={{ minWidth: 240 }}>
          <i className="bi bi-search position-absolute top-50 start-0 translate-middle-y ms-3 text-muted-slate small" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search integrations..."
            className="form-control search-input-dark ps-5 py-2 small"
          />
        </div>
      </div>

      {/* Integration Cards Grid */}
      {loading ? (
        <div className="app-card p-5 text-center text-muted-slate small mb-4">
          <div className="spinner-border spinner-border-sm text-lime me-2" role="status" />
          Loading available integrations...
        </div>
      ) : filteredTemplates.length === 0 ? (
        <div className="app-card p-5 text-center text-muted-slate small mb-4">
          No integrations available in this category yet.
        </div>
      ) : (
        <div className="row g-4 mb-4">
          {filteredTemplates.map((item) => {
            const conn = userConnections[item.id];
            const isConnected = !!conn?.connected;

            return (
              <div key={item.id} className="col-12 col-md-6 col-lg-4 col-xl-4">
                <div
                  className={`p-4 h-100 d-flex flex-column justify-content-between ${
                    isConnected ? 'app-card-active' : 'app-card'
                  }`}
                >
                  <div>
                    <div className="d-flex justify-content-between align-items-start mb-3">
                      <div className="d-flex align-items-center gap-3 min-w-0">
                        <div
                          className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
                          style={{
                            width: 44,
                            height: 44,
                            backgroundColor: 'rgba(255,255,255,0.05)',
                          }}
                        >
                          <i
                            className={`bi ${item.icon || 'bi-plug-fill'} fs-5`}
                            style={{ color: item.iconColor || '#b4f736' }}
                          />
                        </div>
                        <div className="min-w-0">
                          <h2 className="h5 fw-bold mb-0 text-truncate">{item.name}</h2>
                          <span className="text-muted-slate small">
                            {getCategoryName(item.categoryId)}
                          </span>
                        </div>
                      </div>

                      {isConnected && (
                        <span
                          className="rounded-circle d-inline-flex align-items-center justify-content-center flex-shrink-0"
                          title={conn.enabled ? 'Connected & Active' : 'Paused'}
                          style={{
                            width: 24,
                            height: 24,
                            backgroundColor: conn.enabled ? '#16a34a' : '#d97706',
                          }}
                        >
                          <i
                            className={`bi ${
                              conn.enabled ? 'bi-check' : 'bi-pause'
                            } text-white small`}
                          />
                        </span>
                      )}
                    </div>

                    <p className="text-muted-slate small mb-3">{item.description}</p>

                    {/* Configured vs. Required Credential Keys Preview */}
                    <div className="d-flex flex-wrap gap-1 mb-4">
                      {item.schema.map((field) => {
                        const isSet =
                          isConnected &&
                          conn.credentials?.[field.key] !== undefined &&
                          conn.credentials?.[field.key] !== '';
                        return (
                          <span
                            key={field.key}
                            className="badge rounded-2 fw-normal"
                            style={{
                              backgroundColor: isSet
                                ? 'rgba(34, 197, 94, 0.12)'
                                : '#141d2d',
                              color: isSet ? '#4ade80' : '#8b9bb4',
                              border: '1px solid #1e293b',
                              fontSize: '0.7rem',
                            }}
                          >
                            {isSet && <i className="bi bi-key-fill me-1" />}
                            {field.label}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {isConnected ? (
                    <div className="pt-3 border-top border-subtle d-flex justify-content-between align-items-center">
                      <span className="text-muted-slate" style={{ fontSize: '0.78rem' }}>
                        {conn.enabled ? conn.lastSynced || 'Connected' : 'Paused'}
                      </span>
                      <div className="d-flex align-items-center gap-3">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleToggleEnabled(item)}
                          className="btn btn-link p-0 text-muted-slate"
                          title={conn.enabled ? 'Pause integration' : 'Resume integration'}
                        >
                          <i
                            className={`bi ${
                              conn.enabled
                                ? 'bi-toggle-on text-lime fs-5'
                                : 'bi-toggle-off fs-5'
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => openConfigureModal(item)}
                          className="btn btn-link p-0 text-light"
                          title="Configure Keys & Options"
                        >
                          <i className="bi bi-gear" />
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleDisconnect(item)}
                          className="btn btn-link p-0 text-danger"
                          title="Disconnect"
                        >
                          <i className="bi bi-trash" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openConfigureModal(item)}
                      className="btn btn-outline-primary w-100 py-2 fw-medium"
                    >
                      <i className="bi bi-plus-lg me-2 text-lime" />
                      Connect
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom CTA Banner */}
      <div className="row">
        <div className="col-12 col-xl-9">
          <div className="app-card p-5 text-center">
            <div
              className="rounded-circle d-inline-flex align-items-center justify-content-center mb-3"
              style={{ width: 48, height: 48, backgroundColor: '#182234' }}
            >
              <i className="bi bi-plug text-muted-slate fs-5" />
            </div>
            <h3 className="h4 fw-bold mb-2">Missing an integration?</h3>
            <p className="text-muted-slate small mb-4">
              We&apos;re constantly adding new integrations. Let us know what you need.
            </p>
            <button
              type="button"
              onClick={() => setRequestModal({ open: true, providerName: '', useCase: '' })}
              className="btn btn-dark-outline px-4 py-2 small fw-medium"
            >
              <i className="bi bi-box-arrow-up-right me-2" />
              Request Integration
            </button>
            <a href='/dashboard/general/integrations/requested'>View Requested Integrations</a>
          </div>
        </div>
      </div>

      {/* ======================================================================
          DYNAMIC CONFIGURATION MODAL (RENDERS ADMIN-DEFINED SCHEMA FIELDS)
      ====================================================================== */}
      {configModal.open && configModal.template && (
        <div
          className="modal d-block"
          tabIndex={-1}
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.75)', zIndex: 1055 }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <form
              onSubmit={handleSaveCredentials}
              className="modal-content bg-panel border border-subtle text-light rounded-4 d-flex flex-column"
              style={{ maxHeight: '88vh' }}
            >
              <div className="modal-header border-subtle flex-shrink-0">
                <div className="d-flex align-items-center gap-3">
                  <div
                    className="rounded-3 d-flex align-items-center justify-content-center"
                    style={{ width: 38, height: 38, backgroundColor: 'rgba(255,255,255,0.05)', }} >
                    <i
                      className={`bi ${configModal.template.icon || 'bi-plug-fill'} fs-5`}
                      style={{ color: configModal.template.iconColor || '#b4f736' }}
                    />
                  </div>
                  <div>
                    <h2 className="modal-title h5 fw-bold mb-0">
                      Configure {configModal.template.name}
                    </h2>
                    <div className="text-muted-slate" style={{ fontSize: '0.75rem' }}>
                      {getCategoryName(configModal.template.categoryId)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() =>
                    setConfigModal({
                      open: false,
                      template: null,
                      values: {},
                      revealedSecrets: {},
                    })
                  }
                />
              </div>

              <div className="modal-body overflow-y-auto flex-grow-1" style={{ minHeight: 0 }}>
                {configModal.template.schema.map((field) => {
                  const val = configModal.values[field.key];
                  const isRevealed = !!configModal.revealedSecrets[field.key];

                  return (
                    <div key={field.key} className="mb-3">
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <label className="form-label small text-light mb-0 fw-medium">
                          {field.label}{' '}
                          {field.required && <span className="text-danger">*</span>}
                        </label>
                        <code className="text-muted-slate" style={{ fontSize: '0.7rem' }}>
                          {field.key.replaceAll('_', ' ')}
                        </code>
                      </div>

                      {field.type === 'select' ? (
                        <select
                          required={field.required}
                          value={String(val ?? '')}
                          onChange={(e) =>
                            setConfigModal((prev) => ({
                              ...prev,
                              values: { ...prev.values, [field.key]: e.target.value },
                            }))
                          }
                          className="form-select search-input-dark small"
                        >
                          {(field.options || []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : field.type === 'boolean' ? (
                        <div className="form-check form-switch mt-1">
                          <input
                            type="checkbox"
                            id={`user-cfg-${field.key}`}
                            checked={Boolean(val)}
                            onChange={(e) =>
                              setConfigModal((prev) => ({
                                ...prev,
                                values: { ...prev.values, [field.key]: e.target.checked },
                              }))
                            }
                            className="form-check-input"
                          />
                          <label
                            htmlFor={`user-cfg-${field.key}`}
                            className="form-check-label small text-muted-slate"
                          >
                            {Boolean(val) ? 'Enabled' : 'Disabled'}
                          </label>
                        </div>
                      ) : field.type === 'password' ? (
                        <div className="input-group">
                          <input
                            type={isRevealed ? 'text' : 'password'}
                            required={field.required}
                            value={String(val ?? '')}
                            onChange={(e) =>
                              setConfigModal((prev) => ({
                                ...prev,
                                values: { ...prev.values, [field.key]: e.target.value },
                              }))
                            }
                            placeholder={field.placeholder}
                            className="form-control search-input-dark small"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setConfigModal((prev) => ({
                                ...prev,
                                revealedSecrets: {
                                  ...prev.revealedSecrets,
                                  [field.key]: !isRevealed,
                                },
                              }))
                            }
                            className="btn btn-outline-secondary px-3"
                            title={isRevealed ? 'Hide secret' : 'Reveal secret'}
                          >
                            <i className={`bi ${isRevealed ? 'bi-eye-slash' : 'bi-eye'}`} />
                          </button>
                        </div>
                      ) : (
                        <input
                          type={field.type === 'url' ? 'url' : 'text'}
                          required={field.required}
                          value={String(val ?? '')}
                          onChange={(e) =>
                            setConfigModal((prev) => ({
                              ...prev,
                              values: { ...prev.values, [field.key]: e.target.value },
                            }))
                          }
                          placeholder={field.placeholder}
                          className="form-control search-input-dark small"
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="modal-footer border-subtle flex-shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setConfigModal({
                      open: false,
                      template: null,
                      values: {},
                      revealedSecrets: {},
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
                  {submitting ? 'Saving...' : 'Save Configuration'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================
          REQUEST INTEGRATION MODAL
      ====================================================================== */}
      {requestModal.open && (
        <div
          className="modal d-block"
          tabIndex={-1}
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.75)', zIndex: 1055 }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <form
              onSubmit={handleSubmitRequest}
              className="modal-content bg-panel border border-subtle text-light rounded-4 overflow-hidden"
            >
              <div className="modal-header border-subtle">
                <h2 className="modal-title h5 fw-bold">Request an Integration</h2>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() =>
                    setRequestModal({ open: false, providerName: '', useCase: '' })
                  }
                />
              </div>

              <div className="modal-body">
                <div className="mb-3">
                  <label className="form-label small text-muted-slate">
                    Service or App Name
                  </label>
                  <input
                    type="text"
                    required
                    value={requestModal.providerName}
                    onChange={(e) =>
                      setRequestModal((p) => ({ ...p, providerName: e.target.value }))
                    }
                    placeholder="e.g. QuickBooks, Mailgun, WhatsApp Cloud API"
                    className="form-control search-input-dark small"
                  />
                </div>
                <div>
                  <label className="form-label small text-muted-slate">
                    How would you use it? (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={requestModal.useCase}
                    onChange={(e) =>
                      setRequestModal((p) => ({ ...p, useCase: e.target.value }))
                    }
                    placeholder="Briefly describe the workflow or data you want synced..."
                    className="form-control search-input-dark small"
                  />
                </div>
              </div>

              <div className="modal-footer border-subtle">
                <button
                  type="button"
                  onClick={() =>
                    setRequestModal({ open: false, providerName: '', useCase: '' })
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
                  {submitting ? 'Submitting...' : 'Submit Request'}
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