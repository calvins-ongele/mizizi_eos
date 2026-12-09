'use client';

import React from 'react';
import OverlayScrollbarsInit from "@/app/components/customscrollbar";
import { 
  BootstrapBundle, 
  CustomMin, 
  JqueryMin, 
  MomentMin, 
} from "@/app/components/JsClients";

const KPIS = [
  { label: 'MRR', value: '$63,000', delta: '+8.7%', icon: 'bi-graph-up-arrow' },
  { label: 'ARR', value: '$756,000', delta: '+12.3%', icon: 'bi-currency-dollar' },
  { label: 'Outstanding', value: '$12,450', delta: '-5.2%', icon: 'bi-receipt' },
  { label: 'Net Revenue', value: '$58,200', delta: '+6.1%', icon: 'bi-wallet2' },
];

const INVOICES = [
  { client: 'Acme Corp', id: 'INV-001', amount: '$2,500.00', status: 'Paid', color: '#22c55e' },
  { client: 'TechStart Inc', id: 'INV-002', amount: '$1,200.00', status: 'Paid', color: '#22c55e' },
  { client: 'Global Solutions', id: 'INV-003', amount: '$4,800.00', status: 'Pending', color: '#f59e0b' },
  { client: 'Startup Labs', id: 'INV-004', amount: '$950.00', status: 'Overdue', color: '#ef4444' },
];

const PLANS = [
  { name: 'Enterprise Annual', subscribers: '45 subscribers', total: '$89,100', growth: '+12%' },
  { name: 'Pro Monthly', subscribers: '234 subscribers', total: '$18,486', growth: '+8%' },
  { name: 'Pro Annual', subscribers: '156 subscribers', total: '$46,644', growth: '+15%' },
  { name: 'Starter Monthly', subscribers: '892 subscribers', total: '$26,760', growth: '+5%' },
];

export default function BillingAnalyticsPage() {
  return (
    <div className="container-fluid p-4 min-vh-100">
      {/* Top 4 KPI Cards */}
      <div className="row g-3 mb-4">
        {KPIS.map((kpi) => (
          <div key={kpi.label} className="col-12 col-sm-6 col-xl-3">
            <div className="app-card p-4 h-100">
              <div className="d-flex justify-content-between align-items-start mb-3">
                <div
                  className="rounded-3 d-flex align-items-center justify-content-center bg-lime-soft text-lime"
                  style={{ width: 38, height: 38 }}
                >
                  <i className={`bi ${kpi.icon}`} />
                </div>
                <span className="small fw-semibold" style={{ color: '#22c55e', fontSize: '0.78rem' }}>
                  &#8599; {kpi.delta}
                </span>
              </div>
              <div className="text-muted-slate small mb-1">{kpi.label}</div>
              <div className="h3 fw-bold mb-0">{kpi.value}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Revenue Growth Area Chart */}
      <div className="app-card p-4 mb-4">
        <div className="d-flex justify-content-between align-items-start mb-4">
          <div>
            <h2 className="h5 fw-bold mb-1">Revenue Growth</h2>
            <p className="text-muted-slate small mb-0">Monthly and annual recurring revenue</p>
          </div>
          <div className="d-flex align-items-center gap-3 small">
            <span>
              <span className="rounded-circle d-inline-block me-2" style={{ width: 8, height: 8, backgroundColor: 'var(--accent-lime)' }} />
              MRR
            </span>
            <span>
              <span className="rounded-circle d-inline-block me-2" style={{ width: 8, height: 8, backgroundColor: '#3b82f6' }} />
              ARR
            </span>
          </div>
        </div>

        <div className="position-relative" style={{ height: 240 }}>
          <svg viewBox="0 0 1000 220" className="w-100 h-100" preserveAspectRatio="none">
            <defs>
              <linearGradient id="mrrGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#b4f736" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#b4f736" stopOpacity="0.0" />
              </linearGradient>
            </defs>
            {/* Horizontal Grid Lines */}
            {[20, 65, 110, 155, 200].map((y) => (
              <line key={y} x1="40" y1={y} x2="980" y2={y} stroke="#1c2536" strokeDasharray="3 3" />
            ))}
            {/* Area Fill */}
            <polygon
              fill="url(#mrrGrad)"
              points="40,108 228,100 416,22 604,82 792,68 980,55 980,200 40,200"
            />
            {/* Line */}
            <polyline
              fill="none"
              stroke="#b4f736"
              strokeWidth="2.5"
              points="40,108 228,100 416,22 604,82 792,68 980,55"
            />
            {/* Active Endpoint */}
            <circle cx="980" cy="55" r="5" fill="#b4f736" stroke="#070b12" strokeWidth="2" />
          </svg>

          {/* Floating Tooltip Callout */}
          <div
            className="position-absolute p-2 px-3 rounded-3 border border-subtle bg-canvas shadow"
            style={{ right: 28, bottom: 38 }}
          >
            <div className="small fw-semibold">Jun</div>
            <div className="small text-lime fw-bold">: $63,000</div>
          </div>

          {/* X-Axis Labels */}
          <div className="d-flex justify-content-between text-muted-slate px-4" style={{ fontSize: '0.72rem' }}>
            {['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'].map((m) => (
              <span key={m}>{m}</span>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Split Tables */}
      <div className="row g-4">
        {/* Recent Invoices */}
        <div className="col-12 col-lg-6">
          <div className="app-card p-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h3 className="h5 fw-bold mb-0">Recent Invoices</h3>
              <a href="#" className="text-light text-decoration-none small fw-semibold">
                View all
              </a>
            </div>
            <div className="d-flex flex-column">
              {INVOICES.map((inv) => (
                <div
                  key={inv.id}
                  className="py-3 border-bottom border-subtle d-flex justify-content-between align-items-center"
                >
                  <div className="d-flex align-items-center gap-3">
                    <div
                      className="rounded-3 d-flex align-items-center justify-content-center"
                      style={{ width: 38, height: 38, backgroundColor: 'rgba(255,255,255,0.04)' }}
                    >
                      <i className="bi bi-receipt text-muted-slate" />
                    </div>
                    <div>
                      <div className="fw-semibold small">{inv.client}</div>
                      <div className="text-muted-slate" style={{ fontSize: '0.75rem' }}>
                        {inv.id}
                      </div>
                    </div>
                  </div>
                  <div className="text-end">
                    <div className="fw-bold small">{inv.amount}</div>
                    <div className="fw-semibold" style={{ fontSize: '0.72rem', color: inv.color }}>
                      {inv.status}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Subscription Plans */}
        <div className="col-12 col-lg-6">
          <div className="app-card p-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h3 className="h5 fw-bold mb-0">Subscription Plans</h3>
              <a href="#" className="text-light text-decoration-none small fw-semibold">
                Manage
              </a>
            </div>
            <div className="d-flex flex-column">
              {PLANS.map((plan) => (
                <div
                  key={plan.name}
                  className="py-3 border-bottom border-subtle d-flex justify-content-between align-items-center"
                >
                  <div className="d-flex align-items-center gap-3">
                    <div
                      className="rounded-3 d-flex align-items-center justify-content-center bg-lime-soft text-lime"
                      style={{ width: 38, height: 38 }}
                    >
                      <i className="bi bi-credit-card" />
                    </div>
                    <div>
                      <div className="fw-semibold small">{plan.name}</div>
                      <div className="text-muted-slate" style={{ fontSize: '0.75rem' }}>
                        {plan.subscribers}
                      </div>
                    </div>
                  </div>
                  <div className="text-end">
                    <div className="fw-bold small">{plan.total}</div>
                    <div className="fw-semibold" style={{ fontSize: '0.72rem', color: '#22c55e' }}>
                      {plan.growth}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      
            <JqueryMin />
            <BootstrapBundle />
            <MomentMin />
            <OverlayScrollbarsInit /> 
            <CustomMin />
    </div>
  );
}