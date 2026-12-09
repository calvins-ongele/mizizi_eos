'use client';

import React, { useEffect, useMemo, useState } from 'react';

import OverlayScrollbarsInit from "@/app/components/customscrollbar";
import { 
  BootstrapBundle, 
  CustomMin, 
  JqueryMin, 
  MomentMin, 
} from "@/app/components/JsClients";
import { Toast } from '@/app/components/Toast';

type LogCategory = 'Auth' | 'User' | 'Settings' | 'Data' | 'Api';

// 1. Exact shape returned by your API
interface ApiActivityLog {
  id: number | string;
  user_id: number;
  action: string;
  details: string;
  user_ip: string;
  user_agent?: string;
  created_at: string;
  uuid?: string;
  name: string;
  email: string;
  phone?: string;
}

// 2. Normalized shape for UI rendering
interface NormalizedActivityLog extends ApiActivityLog {
  category: LogCategory;
  formattedTimestamp: string;
  badges: { label: string; value: string; icon?: string }[];
  iconClass: string;
  iconBg: string;
  iconColor: string;
}

const CATEGORIES: ('All' | LogCategory)[] = [
  'All',
  'Auth',
  'User',
  'Settings',
  'Data',
  'Api',
];

const CATEGORY_STYLES: Record<
  LogCategory,
  { iconClass: string; iconBg: string; iconColor: string }
> = {
  Auth: {
    iconClass: 'bi-shield-lock',
    iconBg: 'rgba(99, 102, 241, 0.14)',
    iconColor: '#818cf8',
  },
  User: {
    iconClass: 'bi-person',
    iconBg: 'rgba(56, 189, 248, 0.14)',
    iconColor: '#38bdf8',
  },
  Settings: {
    iconClass: 'bi-gear',
    iconBg: 'rgba(245, 158, 11, 0.14)',
    iconColor: '#fbbf24',
  },
  Data: {
    iconClass: 'bi-database',
    iconBg: 'rgba(16, 185, 129, 0.14)',
    iconColor: '#34d399',
  },
  Api: {
    iconClass: 'bi-terminal',
    iconBg: 'rgba(236, 72, 153, 0.14)',
    iconColor: '#f472b6',
  },
};

// Helper to infer category from raw API action string
function inferCategory(action: string): LogCategory {
  const lower = action.toLowerCase();
  if (lower.includes('login') || lower.includes('logout') || lower.includes('auth') || lower.includes('password')) {
    return 'Auth';
  }
  if (lower.includes('user') || lower.includes('role') || lower.includes('invite') || lower.includes('profile')) {
    return 'User';
  }
  if (lower.includes('setting') || lower.includes('config') || lower.includes('company')) {
    return 'Settings';
  }
  if (lower.includes('api') || lower.includes('token') || lower.includes('webhook')) {
    return 'Api';
  }
  return 'Data';
}

// Helper to extract Browser, OS, and Device from user_agent
function parseUserAgent(ua?: string): { browser: string; os: string; device: string } | null {
  if (!ua || !ua.trim()) return null;

  // 1. Detect Browser (order matters because Chrome/Edge/Opera include Safari)
  let browser = 'Unknown Browser';
  if (/Edg\/(\d+)/i.test(ua)) {
    browser = `Edge ${ua.match(/Edg\/(\d+)/i)?.[1]}`;
  } else if (/OPR\/(\d+)|Opera\/(\d+)/i.test(ua)) {
    const ver = ua.match(/(?:OPR|Opera)\/(\d+)/i)?.[1];
    browser = `Opera ${ver || ''}`.trim();
  } else if (/Chrome\/(\d+)/i.test(ua) && !/Chromium/i.test(ua)) {
    browser = `Chrome ${ua.match(/Chrome\/(\d+)/i)?.[1]}`;
  } else if (/Firefox\/(\d+)/i.test(ua)) {
    browser = `Firefox ${ua.match(/Firefox\/(\d+)/i)?.[1]}`;
  } else if (/Safari\/(\d+)/i.test(ua) && /Version\/(\d+)/i.test(ua)) {
    browser = `Safari ${ua.match(/Version\/(\d+)/i)?.[1]}`;
  } else if (/PostmanRuntime|curl|axios|node-fetch|Python/i.test(ua)) {
    browser = ua.split('/')[0];
  }

  // 2. Detect OS
  let os = 'Unknown OS';
  if (/Windows NT 10\.0/i.test(ua)) {
    os = 'Windows 10/11';
  } else if (/Windows NT/i.test(ua)) {
    os = 'Windows';
  } else if (/Android (\d+)/i.test(ua)) {
    os = `Android ${ua.match(/Android (\d+)/i)?.[1]}`;
  } else if (/iPhone OS (\d+)|iPad.*OS (\d+)/i.test(ua)) {
    const ver = ua.match(/OS (\d+)/i)?.[1];
    os = `iOS ${ver || ''}`.trim();
  } else if (/Mac OS X/i.test(ua)) {
    os = 'macOS';
  } else if (/Linux/i.test(ua)) {
    os = 'Linux';
  }

  // 3. Detect Device Type
  let device = 'Desktop';
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) {
    device = 'Tablet';
  } else if (/Mobile|iPhone|iPod|Android.*Mobile|BlackBerry|IEMobile/i.test(ua)) {
    device = 'Mobile';
  } else if (/PostmanRuntime|curl|axios|bot|crawler|spider/i.test(ua)) {
    device = 'CLI / Bot';
  }

  return { browser, os, device };
}
const defaultLimit = process.env.NEX_PUBLIC_DEFAULT_OFFSET;
export default function ActivityLogPage() {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | LogCategory>('All');
  const [rawLogs, setRawLogs] = useState<ApiActivityLog[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState<number>(1); 
  const [limit, setLimit] = useState<string|undefined>(defaultLimit );
  const [data, setData] = useState<any>(null);
  console.log('Current limit:', limit, 'Current page:', page);

  async function getActivityLog() {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/management/activity-logs?page=${page}&limit=${limit}`, { method: 'GET' });
      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
      }
      const json = await response.json();
      if (json.success && Array.isArray(json.data.data)) {
        setRawLogs(json.data.data);
        console.log('Fetched activity logs:', json.data);
        setData(json.data);
      } else {
        setRawLogs([]);
      }
    } catch (err) {
      console.error('Error fetching activity logs:', err);
      setError('Failed to load activity logs. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    getActivityLog();
  }, [page, limit]);

  // Normalize API records into UI-ready items
  const normalizedLogs: NormalizedActivityLog[] = useMemo(() => {
    return rawLogs.map((item) => {
      const category = inferCategory(item.action || '');
      const style = CATEGORY_STYLES[category];
      const uaInfo = parseUserAgent(item.user_agent);

      const badges: { label: string; value: string; icon?: string }[] = [
        { label: 'category', value: category },
        { label: 'user_id', value: String(item.user_id) },
      ];

      if (item.phone) {
        badges.push({ label: 'phone', value: item.phone });
      }

      if (uaInfo) {
        badges.push(
          { label: 'browser', value: uaInfo.browser, icon: 'bi-globe2' },
          { label: 'os', value: uaInfo.os, icon: 'bi-cpu' },
          {
            label: 'device',
            value: uaInfo.device,
            icon: uaInfo.device === 'Mobile' ? 'bi-phone' : uaInfo.device === 'Tablet' ? 'bi-tablet' : 'bi-laptop',
          }
        );
      }

      const formattedTimestamp = item.created_at
        ? new Date(item.created_at).toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        : 'Unknown time';

      return {
        ...item,
        category,
        formattedTimestamp,
        badges,
        ...style,
      };
    });
  }, [rawLogs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return normalizedLogs.filter((log) => {
      const matchesCategory =
        selectedCategory === 'All' || log.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!q) return true;

      return (
        (log.details || '').toLowerCase().includes(q) ||
        (log.name || '').toLowerCase().includes(q) ||
        (log.email || '').toLowerCase().includes(q) ||
        (log.action || '').toLowerCase().includes(q) ||
        (log.user_ip || '').toLowerCase().includes(q) ||
        (log.user_agent || '').toLowerCase().includes(q) ||
        log.badges.some(
          (b) =>
            b.label.toLowerCase().includes(q) || b.value.toLowerCase().includes(q)
        )
      );
    });
  }, [normalizedLogs, search, selectedCategory]);

  const handleExportCsv = () => {
    const headers = [
      'Timestamp',
      'Category',
      'Details',
      'Actor',
      'Email',
      'Action Key',
      'IP Address',
      'Browser',
      'OS',
      'Device',
    ];
    const rows = filteredLogs.map((log) => {
      const uaInfo = parseUserAgent(log.user_agent);
      return [
        `"${log.created_at}"`,
        log.category,
        `"${(log.details || '').replace(/"/g, '""')}"`,
        `"${(log.name || '').replace(/"/g, '""')}"`,
        log.email || '',
        log.action || '',
        log.user_ip || '',
        `"${uaInfo?.browser || ''}"`,
        `"${uaInfo?.os || ''}"`,
        `"${uaInfo?.device || ''}"`,
      ];
    });

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `activity-logs-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container-fluid p-4 p-md-5 min-vh-100 bg-canvas">
      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">Activity Log</h1>
          <p className="text-muted-slate small mb-0">
            Track all actions and changes in your workspace.
          </p>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            onClick={getActivityLog}
            disabled={isLoading}
            className="btn btn-outline-secondary px-3 py-2 small fw-medium d-flex align-items-center gap-2"
          >
            <i className="bi bi-arrow-clockwise" />
            <span>{isLoading ? 'Loading...' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredLogs.length === 0}
            className="btn btn-outline-primary px-3 py-2 small fw-medium d-flex align-items-center gap-2"
          >
            <i className="bi bi-download" />
            <span>Export Logs</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar Panel */}
      <div className="app-card p-3 mb-4">
        <div className="d-flex flex-wrap align-items-center gap-3">
          <div
            className="position-relative"
            style={{ minWidth: 300, maxWidth: 380, flex: '1 1 300px' }}
          >
            <i className="bi bi-search position-absolute top-50 start-0 translate-middle-y ms-3 text-muted-slate small" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search logs, browser, OS, IP..."
              className="form-control search-input-dark ps-5 py-2 small"
            />
          </div>

          <div className="d-flex flex-wrap gap-2">
            {CATEGORIES.map((category, index) => {
              const isActive = selectedCategory === category;
              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`btn btn-sm px-3 py-2 ${
                    isActive ? 'btn-lime' : 'btn-dark-outline text-light'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="alert alert-danger d-flex justify-content-between align-items-center mb-4">
          <span>{error}</span>
          <button type="button" onClick={getActivityLog} className="btn btn-sm btn-outline-danger">
            Retry
          </button>
        </div>
      )}

      {/* Activity Feed Cards */}
      <div className="d-flex flex-column gap-3">
        {isLoading ? (
          <div className="app-card p-5 text-center text-muted-slate small">
            <div className="spinner-border spinner-border-sm me-2" role="status" />
            Loading activity logs...
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="app-card p-5 text-center text-muted-slate small">
            No activity logs match your current filter.
          </div>
        ) : (
          filteredLogs.map((log, index) => (
            <div key={index} className="app-card p-4">
              <div className="d-flex flex-column flex-md-row justify-content-between align-items-start gap-3">
                {/* Left Icon + Details */}
                <div className="d-flex align-items-start gap-3">
                  <div
                    className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 mt-1"
                    style={{
                      width: 40,
                      height: 40,
                      backgroundColor: log.iconBg,
                      color: log.iconColor,
                    }}
                  >
                    <i className={`bi ${log.iconClass} fs-6`} />
                  </div>

                  <div>
                    <h2 className="h6 fw-bold mb-1">{log.details}</h2>
                    <div className="text-muted-slate small mb-2">
                      {log.name} <span className="mx-1">&bull;</span> {log.email}
                    </div>

                    {/* Metadata Key-Value Pills (includes Browser, OS, Device) */}
                    <div className="d-flex flex-wrap gap-2 mb-2">
                      {log.badges.map((badge, index) => (
                        <span
                          key={`${log.id}-${badge.label}-${index}`}
                          className="badge rounded-2 fw-medium px-2 py-1 d-inline-flex align-items-center gap-1"
                          style={{
                            backgroundColor: '#151d2c',
                            color: '#cbd5e1',
                            fontSize: '0.74rem',
                            border: '1px solid #1e293b',
                          }}
                        >
                          {badge.icon && <i className={`bi ${badge.icon} text-muted-slate`} />}
                          <span className="text-muted-slate fw-normal">{badge.label}:</span>{' '}
                          <strong className="text-light">{badge.value}</strong>
                        </span>
                      ))}
                    </div>

                    {/* Action Key & IP Footer */}
                    <div className="d-flex flex-wrap align-items-center gap-3 mt-1">
                      <code
                        className="px-2 py-1 rounded-2"
                        style={{
                          backgroundColor: '#131b29',
                          color: '#94a3b8',
                          fontSize: '0.73rem',
                        }}
                      >
                        {log.action}
                      </code>
                      <span className="text-muted-slate" style={{ fontSize: '0.75rem' }}>
                        IP: {log.user_ip === '::1' ? '127.0.0.1 (localhost)' : log.user_ip}
                      </span>
                      {log.user_agent && (
                        <span
                          className="text-muted-slate text-truncate"
                          style={{ fontSize: '0.72rem', maxWidth: 260 }}
                          title={log.user_agent}
                        >
                          UA: {log.user_agent}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Timestamp */}
                <div
                  className="text-muted-slate d-flex align-items-center gap-2 flex-shrink-0"
                  style={{ fontSize: '0.78rem' }}
                >
                  <i className="bi bi-clock" />
                  <span>{log.formattedTimestamp}</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
      <section className="mt-5">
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
                                disabled={page === data.data.totalPages}
                                onClick={() => setPage((p) => p + 1)}
                              >
                                Next
                              </button>
                            </div>
                          </div>
                        )}
        </section>
      
            <JqueryMin />
            <BootstrapBundle />
            <MomentMin />
            <OverlayScrollbarsInit /> 
            <CustomMin />
    </div>
  );
}