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
  description: string;
  icon: string;
}

export interface AdminIntegrationTemplate {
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

interface ProviderPreset {
  name: string;
  suggestedCategory: string;
  description: string;
  icon: string;
  iconColor: string;
  schema: ConfigFieldSchema[];
}

/* ============================================================================
   QUICK-FILL FORM TEMPLATES (FORM HELPERS ONLY — NOT SEEDED INTO STATE)
============================================================================ */

const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    name: 'Resend',
    suggestedCategory: 'Communication',
    description: 'Transactional email delivery API',
    icon: 'bi-envelope-paper-fill',
    iconColor: '#f8fafc',
    schema: [
      {
        key: 'api_key',
        label: 'Resend API Key',
        type: 'password',
        required: true,
        placeholder: 're_xxxxxxxxxxxxxxxxxxxxxxxxx',
      },
      {
        key: 'from_email',
        label: 'Default Sender Email',
        type: 'text',
        required: false,
        placeholder: 'noreply@yourdomain.com',
      },
    ],
  },
  {
    name: 'PayPal',
    suggestedCategory: 'Payments',
    description: 'Global checkout, payouts & subscription billing',
    icon: 'bi-paypal',
    iconColor: '#3b82f6',
    schema: [
      {
        key: 'environment',
        label: 'Environment Mode',
        type: 'select',
        required: true,
        options: ['sandbox', 'live'],
      },
      {
        key: 'client_id',
        label: 'Client ID',
        type: 'text',
        required: true,
        placeholder: 'PayPal REST Client ID',
      },
      {
        key: 'client_secret',
        label: 'Client Secret',
        type: 'password',
        required: true,
        placeholder: 'PayPal REST Client Secret',
      },
      {
        key: 'webhook_id',
        label: 'Webhook ID',
        type: 'text',
        required: false,
        placeholder: 'WH-XXXXXXXXXXXXXXXXX',
      },
      {
        key: 'auto_capture',
        label: 'Auto-Capture Authorized Payments',
        type: 'boolean',
        required: false,
      },
    ],
  },
  {
    name: 'M-Pesa Daraja',
    suggestedCategory: 'Payments',
    description: 'STK Push, C2B Paybill & B2C disbursements',
    icon: 'bi-phone-vibrate-fill',
    iconColor: '#22c55e',
    schema: [
      {
        key: 'environment',
        label: 'Environment',
        type: 'select',
        required: true,
        options: ['sandbox', 'production'],
      },
      {
        key: 'consumer_key',
        label: 'Consumer Key',
        type: 'password',
        required: true,
        placeholder: 'Daraja Consumer Key',
      },
      {
        key: 'consumer_secret',
        label: 'Consumer Secret',
        type: 'password',
        required: true,
        placeholder: 'Daraja Consumer Secret',
      },
      {
        key: 'shortcode',
        label: 'Business Shortcode / Paybill',
        type: 'text',
        required: true,
        placeholder: '174379',
      },
      {
        key: 'passkey',
        label: 'Lipa Na M-Pesa Passkey',
        type: 'password',
        required: true,
        placeholder: 'Daraja Passkey',
      },
      {
        key: 'callback_url',
        label: 'Callback URL',
        type: 'url',
        required: true,
        placeholder: 'https://api.yourdomain.com/mpesa/callback',
      },
    ],
  },
  {
    name: 'HubSpot CRM',
    suggestedCategory: 'CRM',
    description: 'Sync leads, contacts, deals & pipeline stages',
    icon: 'bi-diagram-3-fill',
    iconColor: '#f97316',
    schema: [
      {
        key: 'access_token',
        label: 'Private App Access Token',
        type: 'password',
        required: true,
        placeholder: 'pat-na1-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
      },
      {
        key: 'portal_id',
        label: 'HubSpot Portal ID',
        type: 'text',
        required: true,
        placeholder: '44910293',
      },
      {
        key: 'two_way_sync',
        label: 'Enable Two-Way Contact Sync',
        type: 'boolean',
        required: false,
      },
    ],
  },
];

/* ============================================================================
   MAIN COMPONENT
============================================================================ */

export default function IntegrationsPage() {
  const [roleView, setRoleView] = useState<'admin' | 'user'>('admin');

  const [categories, setCategories] = useState<IntegrationCategory[]>([]);
  const [templates, setTemplates] = useState<AdminIntegrationTemplate[]>([]);
  const [userConnections, setUserConnections] = useState<
    Record<string, UserIntegrationConnection>
  >({});

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [toastMsg, setToastMsg] = useState<{
    text: string;
    type: 'success' | 'danger';
  } | null>(null);

  // Admin Category Modal
  const [categoryModal, setCategoryModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    id?: string;
    name: string;
    description: string;
    icon: string;
  }>({ open: false, mode: 'create', name: '', description: '', icon: 'bi-grid' });

  // Admin Integration Blueprint Modal
  const [templateModal, setTemplateModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    id?: string;
    categoryId: string;
    name: string;
    description: string;
    icon: string;
    iconColor: string;
    published: boolean;
    schema: ConfigFieldSchema[];
  }>({
    open: false,
    mode: 'create',
    categoryId: '',
    name: '',
    description: '',
    icon: 'bi-plug-fill',
    iconColor: '#b4f736',
    published: true,
    schema: [
      {
        key: 'api_key',
        label: 'API Key',
        type: 'password',
        required: true,
        placeholder: 'Enter API Key',
      },
    ],
  });

  // User Credential Linking Modal
  const [userConnectModal, setUserConnectModal] = useState<{
    open: boolean;
    template: AdminIntegrationTemplate | null;
    values: Record<string, string | boolean>;
    revealedSecrets: Record<string, boolean>;
  }>({ open: false, template: null, values: {}, revealedSecrets: {} });

  const notify = (text: string, type: 'success' | 'danger' = 'success') => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 3500);
  };

  /* --------------------------------------------------------------------------
     INITIAL FETCH FROM API (NO FALLBACKS / NO SAMPLE DATA)
  -------------------------------------------------------------------------- */
  const fetchIntegrations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/super-admin/integrations', { method: 'GET' });
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.message || json.error || 'Failed to load integrations');
      }

      const payload = json.data ?? json;
      setCategories(payload.categories ?? []);
      setTemplates(payload.templates ?? []);
      setUserConnections(payload.userConnections ?? {});
    } catch (err: any) {
      notify(err.message || 'Unable to load integrations from API.', 'danger');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchIntegrations();
  }, [fetchIntegrations]);

  /* --------------------------------------------------------------------------
     LEAN API MUTATION DISPATCHER
  -------------------------------------------------------------------------- */
  const sendMutation = async (payload: {
    scope: 'admin' | 'user';
    action: string;
    id?: string;
    data?: Record<string, unknown>;
  }) => {
    setSubmitting(true);
    try {
      const res = await fetch('/api/super-admin/integrations', {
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
     ADMIN: CATEGORY CRUD
  -------------------------------------------------------------------------- */
  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = categoryModal.name.trim();
    if (!trimmedName) return;

    const categoryData = {
      name: trimmedName,
      description: categoryModal.description.trim() || `${trimmedName} integrations`,
      icon: categoryModal.icon || 'bi-grid',
    };

    try {
      if (categoryModal.mode === 'create') {
        const res = await sendMutation({
          scope: 'admin',
          action: 'create_category',
          data: categoryData,
        });

        const created: IntegrationCategory = res.category ?? {
          id: res.id,
          ...categoryData,
        };
        setCategories((prev) => [...prev, created]);
        setSelectedCategoryId(created.id);
        notify(`Category "${created.name}" created.`);
      } else if (categoryModal.id) {
        const res = await sendMutation({
          scope: 'admin',
          action: 'update_category',
          id: categoryModal.id,
          data: categoryData,
        });

        const updated: IntegrationCategory = res.category ?? {
          id: categoryModal.id,
          ...categoryData,
        };
        setCategories((prev) =>
          prev.map((c) => (c.id === categoryModal.id ? updated : c))
        );
        notify(`Category "${updated.name}" updated.`);
      }

      setCategoryModal((p) => ({ ...p, open: false }));
    } catch (err: any) {
      notify(err.message || 'Failed to save category.', 'danger');
    }
  };

  const handleDeleteCategory = async (cat: IntegrationCategory) => {
    const affected = templates.filter((t) => t.categoryId === cat.id);
    if (
      !window.confirm(
        `Delete category "${cat.name}"?${
          affected.length > 0
            ? ` This will also remove ${affected.length} integration template(s).`
            : ''
        }`
      )
    ) {
      return;
    }

    try {
      await sendMutation({
        scope: 'admin',
        action: 'delete_category',
        id: cat.id,
      });

      const removedIds = new Set(affected.map((t) => t.id));
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      setTemplates((prev) => prev.filter((t) => t.categoryId !== cat.id));
      setUserConnections((prev) => {
        const copy = { ...prev };
        removedIds.forEach((id) => delete copy[id]);
        return copy;
      });

      if (selectedCategoryId === cat.id) setSelectedCategoryId('ALL');
      notify(`Category "${cat.name}" deleted.`, 'danger');
    } catch (err: any) {
      notify(err.message || 'Failed to delete category.', 'danger');
    }
  };

  /* --------------------------------------------------------------------------
     ADMIN: INTEGRATION BLUEPRINT TEMPLATE CRUD
  -------------------------------------------------------------------------- */
  const openCreateTemplateModal = () => {
    const defaultCat =
      selectedCategoryId !== 'ALL' ? selectedCategoryId : categories[0]?.id || '';
    setTemplateModal({
      open: true,
      mode: 'create',
      categoryId: defaultCat,
      name: '',
      description: '',
      icon: 'bi-plug-fill',
      iconColor: '#b4f736',
      published: true,
      schema: [
        {
          key: 'api_key',
          label: 'API Key',
          type: 'password',
          required: true,
          placeholder: 'sk_live_...',
        },
      ],
    });
  };

  const openEditTemplateModal = (tpl: AdminIntegrationTemplate) => {
    setTemplateModal({
      open: true,
      mode: 'edit',
      id: tpl.id,
      categoryId: tpl.categoryId,
      name: tpl.name,
      description: tpl.description,
      icon: tpl.icon,
      iconColor: tpl.iconColor,
      published: tpl.published,
      schema: tpl.schema.map((f) => ({ ...f })),
    });
  };

  const applyPresetToTemplate = (preset: ProviderPreset) => {
    const matchedCat = categories.find(
      (c) => c.name.toLowerCase() === preset.suggestedCategory.toLowerCase()
    );
    setTemplateModal((prev) => ({
      ...prev,
      categoryId: matchedCat ? matchedCat.id : prev.categoryId,
      name: preset.name,
      description: preset.description,
      icon: preset.icon,
      iconColor: preset.iconColor,
      schema: preset.schema.map((f) => ({ ...f })),
    }));
  };

  const addSchemaField = () => {
    const idx = templateModal.schema.length + 1;
    setTemplateModal((prev) => ({
      ...prev,
      schema: [
        ...prev.schema,
        {
          key: `field_${idx}`,
          label: `Field ${idx}`,
          type: 'text',
          required: false,
          placeholder: '',
        },
      ],
    }));
  };

  const updateSchemaField = (idx: number, patch: Partial<ConfigFieldSchema>) => {
    setTemplateModal((prev) => {
      const updated = [...prev.schema];
      const item = { ...updated[idx], ...patch };
      if (patch.label !== undefined) {
        item.key =
          patch.label
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_|_$/g, '') || `field_${idx + 1}`;
      }
      updated[idx] = item;
      return { ...prev, schema: updated };
    });
  };

  const removeSchemaField = (idx: number) => {
    setTemplateModal((prev) => ({
      ...prev,
      schema: prev.schema.filter((_, i) => i !== idx),
    }));
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!templateModal.name.trim() || !templateModal.categoryId || templateModal.schema.length === 0) {
      return;
    }

    const templateData = {
      categoryId: templateModal.categoryId,
      name: templateModal.name.trim(),
      description: templateModal.description.trim() || 'Preset integration blueprint',
      icon: templateModal.icon,
      iconColor: templateModal.iconColor,
      published: templateModal.published,
      schema: templateModal.schema,
    };

    try {
      if (templateModal.mode === 'create') {
        const res = await sendMutation({
          scope: 'admin',
          action: 'create_template',
          data: templateData,
        });

        const created: AdminIntegrationTemplate = res.template ?? {
          id: res.id,
          ...templateData,
        };
        setTemplates((prev) => [created, ...prev]);
        notify(
          created.published
            ? `"${created.name}" created & published to User end.`
            : `"${created.name}" saved as Draft.`
        );
      } else if (templateModal.id) {
        const res = await sendMutation({
          scope: 'admin',
          action: 'update_template',
          id: templateModal.id,
          data: templateData,
        });

        const updated: AdminIntegrationTemplate = res.template ?? {
          id: templateModal.id,
          ...templateData,
        };
        setTemplates((prev) =>
          prev.map((t) => (t.id === templateModal.id ? updated : t))
        );
        notify(`Updated "${updated.name}" blueprint.`);
      }

      setTemplateModal((p) => ({ ...p, open: false }));
    } catch (err: any) {
      notify(err.message || 'Failed to save integration blueprint.', 'danger');
    }
  };

  const handleTogglePublish = async (tpl: AdminIntegrationTemplate) => {
    const nextPublished = !tpl.published;
    try {
      await sendMutation({
        scope: 'admin',
        action: 'toggle_publish',
        id: tpl.id,
        data: { published: nextPublished },
      });

      setTemplates((prev) =>
        prev.map((t) => (t.id === tpl.id ? { ...t, published: nextPublished } : t))
      );
      notify(
        nextPublished
          ? `"${tpl.name}" is now live on the User end.`
          : `"${tpl.name}" unpublished from User end.`
      );
    } catch (err: any) {
      notify(err.message || 'Failed to update publish status.', 'danger');
    }
  };

  const handleDeleteTemplate = async (tpl: AdminIntegrationTemplate) => {
    if (!window.confirm(`Delete integration blueprint "${tpl.name}"?`)) return;

    try {
      await sendMutation({
        scope: 'admin',
        action: 'delete_template',
        id: tpl.id,
      });

      setTemplates((prev) => prev.filter((t) => t.id !== tpl.id));
      setUserConnections((prev) => {
        const copy = { ...prev };
        delete copy[tpl.id];
        return copy;
      });
      notify(`Deleted "${tpl.name}".`, 'danger');
    } catch (err: any) {
      notify(err.message || 'Failed to delete integration blueprint.', 'danger');
    }
  };

  /* --------------------------------------------------------------------------
     USER / TENANT: CREDENTIAL LINKING CRUD
  -------------------------------------------------------------------------- */
  const openUserConfigModal = (tpl: AdminIntegrationTemplate) => {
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

    setUserConnectModal({
      open: true,
      template: tpl,
      values: initialValues,
      revealedSecrets: {},
    });
  };

  const handleSaveUserCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userConnectModal.template) return;

    const tplId = userConnectModal.template.id;
    try {
      const res = await sendMutation({
        scope: 'user',
        action: 'save_credentials',
        id: tplId,
        data: { credentials: userConnectModal.values },
      });

      const savedConnection: UserIntegrationConnection = res.connection ?? {
        templateId: tplId,
        connected: true,
        enabled: true,
        lastSynced: 'Last synced: Just now',
        credentials: { ...userConnectModal.values },
      };

      setUserConnections((prev) => ({
        ...prev,
        [tplId]: savedConnection,
      }));
      notify(`Your ${userConnectModal.template.name} credentials have been linked.`);
      setUserConnectModal({
        open: false,
        template: null,
        values: {},
        revealedSecrets: {},
      });
    } catch (err: any) {
      notify(err.message || 'Failed to save credentials.', 'danger');
    }
  };

  const handleUserToggleEnabled = async (tplId: string, tplName: string) => {
    const current = userConnections[tplId];
    if (!current) return;

    const nextEnabled = !current.enabled;
    try {
      await sendMutation({
        scope: 'user',
        action: 'toggle_connection',
        id: tplId,
        data: { enabled: nextEnabled },
      });

      setUserConnections((prev) => ({
        ...prev,
        [tplId]: { ...current, enabled: nextEnabled },
      }));
      notify(`${tplName} ${nextEnabled ? 'resumed' : 'paused'}.`);
    } catch (err: any) {
      notify(err.message || 'Failed to toggle connection.', 'danger');
    }
  };

  const handleUserDisconnect = async (tplId: string, tplName: string) => {
    if (!window.confirm(`Disconnect ${tplName} and remove your saved API keys?`)) return;

    try {
      await sendMutation({
        scope: 'user',
        action: 'disconnect',
        id: tplId,
      });

      setUserConnections((prev) => {
        const copy = { ...prev };
        delete copy[tplId];
        return copy;
      });
      notify(`Disconnected ${tplName}.`, 'danger');
    } catch (err: any) {
      notify(err.message || 'Failed to disconnect integration.', 'danger');
    }
  };

  /* --------------------------------------------------------------------------
     FILTERED DATA
  -------------------------------------------------------------------------- */
  const visibleTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((tpl) => {
      if (roleView === 'user' && !tpl.published) return false;

      const catMatch =
        selectedCategoryId === 'ALL' || tpl.categoryId === selectedCategoryId;
      if (!catMatch) return false;

      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q)
      );
    });
  }, [templates, roleView, selectedCategoryId, search]);

  const getCategoryName = (catId: string) =>
    categories.find((c) => c.id === catId)?.name || 'Uncategorized';

  const activeCategoryObj = categories.find((c) => c.id === selectedCategoryId);

  const userConnectedCount = useMemo(
    () =>
      templates.filter((t) => t.published && userConnections[t.id]?.connected).length,
    [templates, userConnections]
  );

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

      {/* Top Header + Admin / User Switcher */}
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
        <div>
          <div className="d-flex flex-wrap align-items-center gap-3 mb-1">
            <h1 className="h3 fw-bold mb-0">
              {roleView === 'admin' ? 'Integrations Blueprint Manager' : 'Integrations'}
            </h1>
            <span className="badge rounded-pill px-3 py-2 bg-panel border border-subtle text-lime fw-semibold">
              {roleView === 'admin'
                ? `${templates.filter((t) => t.published).length} of ${templates.length} published`
                : `${userConnectedCount} connected`}
            </span>
          </div>
          <p className="text-muted-slate small mb-0">
            {roleView === 'admin'
              ? 'Admin Console: Create categories and define required credential fields for tenants.'
              : 'Connect your favorite tools and services using your own API keys.'}
          </p>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-3">
          {/* Role Mode Switcher */}
          <div
            className="p-1 rounded-3 border border-subtle d-inline-flex"
            style={{ backgroundColor: '#0e141f' }}
          >
            <button
              type="button"
              onClick={() => setRoleView('admin')}
              className={`btn btn-sm px-3 py-1 border-0 d-flex align-items-center gap-2 ${
                roleView === 'admin' ? 'btn-primary fw-semibold' : 'text-muted-slate'
              }`}
              style={{ borderRadius: '0.5rem', fontSize: '0.78rem' }}
            >
              <i className="bi bi-shield-lock" />
              <span>Admin Config</span>
            </button>
            <button
              type="button"
              onClick={() => setRoleView('user')}
              className={`btn btn-sm px-3 py-1 border-0 d-flex align-items-center gap-2 ${
                roleView === 'user' ? 'btn-primary fw-semibold' : 'text-muted-slate'
              }`}
              style={{ borderRadius: '0.5rem', fontSize: '0.78rem' }}
            >
              <i className="bi bi-person-check" />
              <span>User View</span>
            </button>
          </div>

          {/* Admin Creation Buttons */}
          {roleView === 'admin' && (
            <div className="d-flex gap-2">
              <button
                type="button"
                onClick={() =>
                  setCategoryModal({
                    open: true,
                    mode: 'create',
                    name: '',
                    description: '',
                    icon: 'bi-layers',
                  })
                }
                className="btn btn-dark-outline px-3 py-2 small fw-medium d-flex align-items-center gap-2"
              >
                <i className="bi bi-folder-plus text-lime" />
                <span>New Category</span>
              </button>
              <button
                type="button"
                disabled={categories.length === 0}
                title={
                  categories.length === 0
                    ? 'Create at least one category first'
                    : 'Add Integration Blueprint'
                }
                onClick={openCreateTemplateModal}
                className="btn btn-primary px-3 py-2 small fw-semibold d-flex align-items-center gap-2"
              >
                <i className="bi bi-plus-lg" />
                <span>Add Integration</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Category Filter Bar + Search */}
      <div className="app-card p-3 mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div className="d-flex flex-wrap align-items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategoryId('ALL')}
              className={`btn btn-sm px-3 py-2 ${
                selectedCategoryId === 'ALL' ? 'btn-primary' : 'btn-dark-outline text-light'
              }`}
            >
              All
            </button>

            {categories.map((cat) => {
              const isActive = selectedCategoryId === cat.id;
              const count = templates.filter(
                (t) => t.categoryId === cat.id && (roleView === 'admin' || t.published)
              ).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`btn btn-sm px-3 py-2 d-flex align-items-center gap-2 ${
                    isActive ? 'btn-primary' : 'btn-outline-primary text-light'
                  }`}
                >
                  <i className={`bi ${cat.icon}`} />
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

          <div className="position-relative" style={{ minWidth: 250 }}>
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

        {/* Admin Category Edit / Delete Strip */}
        {roleView === 'admin' && activeCategoryObj && (
          <div className="mt-3 pt-3 border-top border-subtle d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div className="small text-muted-slate">
              <strong className="text-light">{activeCategoryObj.name}:</strong>{' '}
              {activeCategoryObj.description}
            </div>
            <div className="d-flex gap-2">
              <button
                type="button"
                onClick={() =>
                  setCategoryModal({
                    open: true,
                    mode: 'edit',
                    id: activeCategoryObj.id,
                    name: activeCategoryObj.name,
                    description: activeCategoryObj.description,
                    icon: activeCategoryObj.icon,
                  })
                }
                className="btn btn-sm btn-dark-outline px-2 py-1"
                style={{ fontSize: '0.75rem' }}
              >
                <i className="bi bi-pencil me-1" />
                Edit Category
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDeleteCategory(activeCategoryObj)}
                className="btn btn-sm btn-outline-danger px-2 py-1"
                style={{ fontSize: '0.75rem' }}
              >
                <i className="bi bi-trash me-1" />
                Delete Category
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Loading State vs. Empty State vs. Grid */}
      {loading ? (
        <div className="app-card p-5 text-center text-muted-slate small">
          <div className="spinner-border spinner-border-sm text-lime me-2" role="status" />
          Loading integrations...
        </div>
      ) : visibleTemplates.length === 0 ? (
        <div className="app-card p-5 text-center">
          <div
            className="rounded-circle d-inline-flex align-items-center justify-content-center mb-3"
            style={{ width: 52, height: 52, backgroundColor: '#182234' }}
          >
            <i className="bi bi-plug text-muted-slate fs-4" />
          </div>
          <h2 className="h5 fw-bold mb-1">
            {categories.length === 0 && roleView === 'admin'
              ? 'Start by creating a category'
              : 'No integrations found'}
          </h2>
          <p className="text-muted-slate small mb-3">
            {categories.length === 0 && roleView === 'admin'
              ? 'Create categories such as Communication, Payments, or CRM before adding integration blueprints.'
              : roleView === 'admin'
              ? 'Add an integration blueprint in this category so users can link their API keys.'
              : 'No integrations are currently published in this category.'}
          </p>
          {roleView === 'admin' && (
            <div className="d-flex justify-content-center gap-2">
              {categories.length === 0 ? (
                <button
                  type="button"
                  onClick={() =>
                    setCategoryModal({
                      open: true,
                      mode: 'create',
                      name: '',
                      description: '',
                      icon: 'bi-layers',
                    })
                  }
                  className="btn btn-primary px-4 py-2 small"
                >
                  <i className="bi bi-folder-plus me-2" />
                  Create First Category
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openCreateTemplateModal}
                  className="btn btn-primary px-4 py-2 small"
                >
                  <i className="bi bi-plus-lg me-2" />
                  Add Integration
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="row g-4">
          {visibleTemplates.map((tpl) => {
            const userConn = userConnections[tpl.id];
            const isUserConnected = !!userConn?.connected;

            return (
              <div key={tpl.id} className="col-12 col-md-6 col-lg-4 col-xl-4">
                <div
                  className={`p-4 h-100 d-flex flex-column justify-content-between ${
                    (roleView === 'user' && isUserConnected) ||
                    (roleView === 'admin' && tpl.published)
                      ? 'app-card-active'
                      : 'app-card'
                  }`}
                >
                  <div>
                    {/* Top Header */}
                    <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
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
                            className={`bi ${tpl.icon} fs-5`}
                            style={{ color: tpl.iconColor }}
                          />
                        </div>
                        <div className="min-w-0">
                          <h2 className="h6 fw-bold mb-0 text-truncate">{tpl.name}</h2>
                          <span className="text-muted-slate" style={{ fontSize: '0.75rem' }}>
                            {getCategoryName(tpl.categoryId)}
                          </span>
                        </div>
                      </div>

                      {roleView === 'admin' ? (
                        <span
                          className="badge rounded-pill px-2 py-1"
                          style={{
                            backgroundColor: tpl.published
                              ? 'rgba(34, 197, 94, 0.16)'
                              : '#182234',
                            color: tpl.published ? '#4ade80' : '#94a3b8',
                            fontSize: '0.68rem',
                          }}
                        >
                          {tpl.published ? 'Published' : 'Draft'}
                        </span>
                      ) : (
                        isUserConnected && (
                          <span
                            className="rounded-circle d-inline-flex align-items-center justify-content-center flex-shrink-0"
                            style={{
                              width: 22,
                              height: 22,
                              backgroundColor: userConn.enabled ? '#16a34a' : '#d97706',
                            }}
                          >
                            <i
                              className={`bi ${
                                userConn.enabled ? 'bi-check' : 'bi-pause'
                              } text-white small`}
                            />
                          </span>
                        )
                      )}
                    </div>

                    <p className="text-muted-slate small mb-3">{tpl.description}</p>

                    {/* Schema Field Chips */}
                    <div className="d-flex flex-wrap gap-1 mb-4">
                      {tpl.schema.map((field) => {
                        const userFilled =
                          roleView === 'user' &&
                          userConn?.credentials?.[field.key] !== undefined &&
                          userConn?.credentials?.[field.key] !== '';
                        return (
                          <span
                            key={field.key}
                            className="badge rounded-2 fw-normal"
                            style={{
                              backgroundColor: userFilled
                                ? 'rgba(34, 197, 94, 0.12)'
                                : '#141d2d',
                              color: userFilled ? '#4ade80' : '#8b9bb4',
                              border: '1px solid #1e293b',
                              fontSize: '0.68rem',
                            }}
                          >
                            {userFilled && <i className="bi bi-key-fill me-1" />}
                            {field.label}
                            {field.required && roleView === 'admin' ? ' *' : ''}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {/* Card Footer */}
                  {roleView === 'admin' ? (
                    <div className="pt-3 border-top border-subtle d-flex justify-content-between align-items-center">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleTogglePublish(tpl)}
                        className="btn btn-sm btn-dark-outline px-2 py-1"
                        style={{ fontSize: '0.73rem' }}
                      >
                        {/* <i
                          className={`bi ${
                            tpl.published
                              ? 'bi-eye-slash me-1'
                              : 'bi-send-check me-1 text-lime'
                          }`}
                        />
                        {tpl.published ? 'Unpublish' : 'Publish'} */}
                      </button>
                      

                      <div className="d-flex align-items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditTemplateModal(tpl)}
                          className="btn btn-sm btn-dark-outline px-2 py-1"
                          title="Edit Fields & Settings"
                          style={{ fontSize: '0.73rem' }}
                        >
                          <i className="bi bi-pencil me-1" />
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleDeleteTemplate(tpl)}
                          className="btn btn-sm btn-outline-danger px-2 py-1"
                          title="Delete Blueprint"
                          style={{ fontSize: '0.73rem' }}
                        >
                          <i className="bi bi-trash" />
                        </button>
                      </div>
                    </div>
                  ) : isUserConnected ? (
                    <div className="pt-3 border-top border-subtle d-flex justify-content-between align-items-center">
                      <span className="text-muted-slate" style={{ fontSize: '0.74rem' }}>
                        {userConn.enabled ? userConn.lastSynced || 'Connected' : 'Paused'}
                      </span>
                      <div className="d-flex align-items-center gap-3">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleUserToggleEnabled(tpl.id, tpl.name)}
                          className="btn btn-link p-0 text-muted-slate"
                          title={userConn.enabled ? 'Pause' : 'Resume'}
                        >
                          <i
                            className={`bi ${
                              userConn.enabled
                                ? 'bi-toggle-on text-lime fs-5'
                                : 'bi-toggle-off fs-5'
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => openUserConfigModal(tpl)}
                          className="btn btn-link p-0 text-light"
                          title="Edit My API Keys"
                        >
                          <i className="bi bi-gear" />
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleUserDisconnect(tpl.id, tpl.name)}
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
                      onClick={() => openUserConfigModal(tpl)}
                      className="btn btn-dark-outline w-100 py-2 small fw-semibold"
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

      {/* ======================================================================
          MODAL 1: ADMIN CREATE / EDIT CATEGORY
      ====================================================================== */}
      {categoryModal.open && (
        <div
          className="modal d-block"
          tabIndex={-1}
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.75)', zIndex: 1055 }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <form
              onSubmit={handleSaveCategory}
              className="modal-content bg-panel border border-subtle text-light rounded-4 overflow-hidden"
            >
              <div className="modal-header border-subtle">
                <h2 className="modal-title h5 fw-bold">
                  {categoryModal.mode === 'create' ? 'Create Category' : 'Edit Category'}
                </h2>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setCategoryModal((p) => ({ ...p, open: false }))}
                />
              </div>

              <div className="modal-body">
                <div className="mb-3">
                  <label className="form-label small text-muted-slate">Category Name</label>
                  <input
                    type="text"
                    required
                    value={categoryModal.name}
                    onChange={(e) => setCategoryModal((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Communication, Payments, CRM"
                    className="form-control search-input-dark small"
                  />
                </div>

                <div className="mb-3">
                  <label className="form-label small text-muted-slate">Description</label>
                  <input
                    type="text"
                    value={categoryModal.description}
                    onChange={(e) =>
                      setCategoryModal((p) => ({ ...p, description: e.target.value }))
                    }
                    placeholder="Short description of this category"
                    className="form-control search-input-dark small"
                  />
                </div>

                <div>
                  <label className="form-label small text-muted-slate">Icon</label>
                  <div className="d-flex flex-wrap gap-2">
                    {[
                      'bi-chat-dots',
                      'bi-credit-card',
                      'bi-people',
                      'bi-kanban',
                      'bi-cloud-arrow-up',
                      'bi-shield-lock',
                      'bi-graph-up',
                      'bi-box-seam',
                    ].map((ic) => (
                      <button
                        key={ic}
                        type="button"
                        onClick={() => setCategoryModal((p) => ({ ...p, icon: ic }))}
                        className={`btn btn-sm p-2 ${
                          categoryModal.icon === ic ? 'btn-success' : 'btn-outline-success'
                        }`}
                      >
                        <i className={`bi ${ic}`} />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="modal-footer border-subtle">
                <button
                  type="button"
                  onClick={() => setCategoryModal((p) => ({ ...p, open: false }))}
                  className="btn btn-dark-outline px-3 small"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn btn-primary px-4 small fw-semibold"
                >
                  {submitting
                    ? 'Saving...'
                    : categoryModal.mode === 'create'
                    ? 'Create Category'
                    : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================
          MODAL 2: ADMIN CREATE / EDIT INTEGRATION BLUEPRINT
      ====================================================================== */}
      {templateModal.open && (
        <div
          className="modal d-block"
          tabIndex={-1}
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.75)', zIndex: 1055 }}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <form
              onSubmit={handleSaveTemplate}
              className="modal-content bg-panel border border-subtle text-light rounded-4 d-flex flex-column"
              style={{ maxHeight: '88vh' }}
            >
              <div className="modal-header border-subtle flex-shrink-0">
                <h2 className="modal-title h5 fw-bold">
                  {templateModal.mode === 'create'
                    ? 'Create Integration Blueprint'
                    : `Edit Blueprint: ${templateModal.name}`}
                </h2>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setTemplateModal((p) => ({ ...p, open: false }))}
                />
              </div>

              <div className="modal-body overflow-y-auto flex-grow-1" style={{ minHeight: 0 }}>
                {templateModal.mode === 'create' && (
                  <div className="mb-4 p-3 rounded-3 border border-subtle bg-canvas">
                    <div className="small fw-semibold text-muted-slate mb-2">
                      Load Preset Template (or build custom fields below):
                    </div>
                    <div className="d-flex flex-wrap gap-2">
                      {PROVIDER_PRESETS.map((preset) => (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() => applyPresetToTemplate(preset)}
                          className="btn btn-sm btn-dark-outline d-flex align-items-center gap-2"
                        >
                          <i className={`bi ${preset.icon}`} style={{ color: preset.iconColor }} />
                          <span>{preset.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <label className="form-label small text-muted-slate">Provider Name</label>
                    <input
                      type="text"
                      required
                      value={templateModal.name}
                      onChange={(e) =>
                        setTemplateModal((p) => ({ ...p, name: e.target.value }))
                      }
                      placeholder="e.g. Resend, PayPal, Stripe"
                      className="form-control search-input-dark small"
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small text-muted-slate">Category</label>
                    <select
                      required
                      value={templateModal.categoryId}
                      onChange={(e) =>
                        setTemplateModal((p) => ({ ...p, categoryId: e.target.value }))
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
                </div>

                <div className="row g-3 mb-4 align-items-end">
                  <div className="col-md-8">
                    <label className="form-label small text-muted-slate">Description</label>
                    <input
                      type="text"
                      value={templateModal.description}
                      onChange={(e) =>
                        setTemplateModal((p) => ({ ...p, description: e.target.value }))
                      }
                      placeholder="Shown to users on the integration card"
                      className="form-control search-input-dark small"
                    />
                  </div>
                  <div className="col-md-4">
                    <div className="form-check form-switch p-2 px-3 rounded-3 border border-subtle bg-canvas d-flex align-items-center justify-content-between">
                      <label htmlFor="publishSwitch" className="form-check-label small fw-medium mb-0">
                        Visible to Users
                      </label>
                      <input
                        type="checkbox"
                        id="publishSwitch"
                        checked={templateModal.published}
                        onChange={(e) =>
                          setTemplateModal((p) => ({ ...p, published: e.target.checked }))
                        }
                        className="form-check-input ms-2 my-0"
                      />
                    </div>
                  </div>
                </div>

                <div className="d-flex justify-content-between align-items-center mb-2">
                  <div>
                    <h3 className="h6 fw-bold mb-0">User Configuration Fields</h3>
                    <p className="text-muted-slate mb-0" style={{ fontSize: '0.75rem' }}>
                      Users will fill out these exact fields when linking their account.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addSchemaField}
                    className="btn btn-sm btn-dark-outline text-lime"
                  >
                    <i className="bi bi-plus-lg me-1" />
                    Add Field
                  </button>
                </div>

                <div className="d-flex flex-column gap-2">
                  {templateModal.schema.map((field, idx) => (
                    <div key={idx} className="p-3 rounded-3 border border-subtle bg-canvas">
                      <div className="row g-2 align-items-center">
                        <div className="col-12 col-md-4">
                          <label className="text-muted-slate" style={{ fontSize: '0.7rem' }}>
                            Field Label
                          </label>
                          <input
                            type="text"
                            required
                            value={field.label}
                            onChange={(e) =>
                              updateSchemaField(idx, { label: e.target.value })
                            }
                            placeholder="e.g. Client Secret"
                            className="form-control form-control-sm search-input-dark"
                          />
                        </div>

                        <div className="col-6 col-md-3">
                          <label className="text-muted-slate" style={{ fontSize: '0.7rem' }}>
                            Input Type
                          </label>
                          <select
                            value={field.type}
                            onChange={(e) =>
                              updateSchemaField(idx, {
                                type: e.target.value as ConfigFieldType,
                                options:
                                  e.target.value === 'select'
                                    ? ['sandbox', 'live']
                                    : undefined,
                              })
                            }
                            className="form-select form-select-sm search-input-dark"
                          >
                            <option value="password">Secret / API Key</option>
                            <option value="text">Plain Text / ID</option>
                            <option value="url">Webhook / Callback URL</option>
                            <option value="select">Dropdown Options</option>
                            <option value="boolean">Toggle Switch</option>
                          </select>
                        </div>

                        <div className="col-6 col-md-3">
                          <label className="text-muted-slate" style={{ fontSize: '0.7rem' }}>
                            {field.type === 'select' ? 'Options (comma-sep)' : 'Placeholder'}
                          </label>
                          {field.type === 'select' ? (
                            <input
                              type="text"
                              value={(field.options || []).join(', ')}
                              onChange={(e) =>
                                updateSchemaField(idx, {
                                  options: e.target.value
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                })
                              }
                              placeholder="sandbox, live"
                              className="form-control form-control-sm search-input-dark"
                            />
                          ) : (
                            <input
                              type="text"
                              value={field.placeholder || ''}
                              onChange={(e) =>
                                updateSchemaField(idx, { placeholder: e.target.value })
                              }
                              placeholder="Hint text..."
                              className="form-control form-control-sm search-input-dark"
                            />
                          )}
                        </div>

                        <div className="col-12 col-md-2 d-flex justify-content-end align-items-end gap-2 pt-3">
                          <div className="form-check mb-0">
                            <input
                              type="checkbox"
                              id={`req-${idx}`}
                              checked={field.required}
                              onChange={(e) =>
                                updateSchemaField(idx, { required: e.target.checked })
                              }
                              className="form-check-input"
                            />
                            <label
                              htmlFor={`req-${idx}`}
                              className="form-check-label text-muted-slate"
                              style={{ fontSize: '0.72rem' }}
                            >
                              Req
                            </label>
                          </div>

                          {templateModal.schema.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeSchemaField(idx)}
                              className="btn btn-link p-0 text-danger"
                              title="Remove field"
                            >
                              <i className="bi bi-trash small" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="modal-footer border-subtle flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setTemplateModal((p) => ({ ...p, open: false }))}
                  className="btn btn-dark-outline px-3 small"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn btn-primary px-4 small fw-semibold"
                >
                  {submitting
                    ? 'Saving...'
                    : templateModal.mode === 'create'
                    ? 'Save Integration'
                    : 'Update Integration'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================
          MODAL 3: USER / TENANT CREDENTIAL LINKING MODAL
      ====================================================================== */}
      {userConnectModal.open && userConnectModal.template && (
        <div
          className="modal d-block"
          tabIndex={-1}
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.75)', zIndex: 1055 }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <form
              onSubmit={handleSaveUserCredentials}
              className="modal-content bg-panel border border-subtle text-light rounded-4 d-flex flex-column"
              style={{ maxHeight: '88vh' }}
            >
              <div className="modal-header border-subtle flex-shrink-0">
                <div className="d-flex align-items-center gap-2">
                  <i
                    className={`bi ${userConnectModal.template.icon} fs-5`}
                    style={{ color: userConnectModal.template.iconColor }}
                  />
                  <div>
                    <h2 className="modal-title h5 fw-bold mb-0">
                      Connect {userConnectModal.template.name}
                    </h2>
                    <div className="text-muted-slate" style={{ fontSize: '0.75rem' }}>
                      {getCategoryName(userConnectModal.template.categoryId)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() =>
                    setUserConnectModal({
                      open: false,
                      template: null,
                      values: {},
                      revealedSecrets: {},
                    })
                  }
                />
              </div>

              <div className="modal-body overflow-y-auto flex-grow-1" style={{ minHeight: 0 }}>
                {userConnectModal.template.schema.map((field) => {
                  const val = userConnectModal.values[field.key];
                  const isRevealed = !!userConnectModal.revealedSecrets[field.key];

                  return (
                    <div key={field.key} className="mb-3">
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <label className="form-label small text-light mb-0 fw-medium">
                          {field.label}{' '}
                          {field.required && <span className="text-danger">*</span>}
                        </label>
                        <code className="text-muted-slate" style={{ fontSize: '0.7rem' }}>
                          {field.key}
                        </code>
                      </div>

                      {field.type === 'select' ? (
                        <select
                          required={field.required}
                          value={String(val ?? '')}
                          onChange={(e) =>
                            setUserConnectModal((prev) => ({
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
                            id={`ucfg-${field.key}`}
                            checked={Boolean(val)}
                            onChange={(e) =>
                              setUserConnectModal((prev) => ({
                                ...prev,
                                values: { ...prev.values, [field.key]: e.target.checked },
                              }))
                            }
                            className="form-check-input"
                          />
                          <label
                            htmlFor={`ucfg-${field.key}`}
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
                              setUserConnectModal((prev) => ({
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
                              setUserConnectModal((prev) => ({
                                ...prev,
                                revealedSecrets: {
                                  ...prev.revealedSecrets,
                                  [field.key]: !isRevealed,
                                },
                              }))
                            }
                            className="btn btn-dark-outline px-3"
                            title={isRevealed ? 'Hide key' : 'Reveal key'}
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
                            setUserConnectModal((prev) => ({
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
                    setUserConnectModal({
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
                  {submitting ? 'Saving...' : 'Save & Connect'}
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