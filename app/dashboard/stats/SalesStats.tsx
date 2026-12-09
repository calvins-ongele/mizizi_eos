'use client';

import React, { useEffect, useMemo, useState, useTransition } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  ActivityFeedItem,
  BreakdownItem,
  DashboardAnalyticsResponse,
  DateFilterType,
  FunnelStep,
  PaymentMethodDistribution,
  RecentTransactionItem,
  SalesChartData,
} from '@/engine/types/analytics';

const DONUT_COLORS = ['#b4f736', '#3b82f6', '#8b5cf6', '#f59e0b'];

const DEFAULT_FUNNEL: FunnelStep[] = [
  { label: 'Store Visits', count: 10000, percentage: 100 },
  { label: 'Cart Created', count: 4500, percentage: 45 },
  { label: 'Checkout Started', count: 6200, percentage: 62 },
  { label: 'Paid Orders', count: 4200, percentage: 42 },
  { label: 'Repeat Customers', count: 7400, percentage: 74 },
];

const DEFAULT_CHANNELS: BreakdownItem[] = [
  { name: 'Walk-in POS', percentage: 42 },
  { name: 'M-Pesa Express', percentage: 14 },
  { name: 'Online Storefront', percentage: 11 },
  { name: 'Card Terminal', percentage: 8 },
  { name: 'Corporate Accounts', percentage: 7 },
];

const DEFAULT_TRANSACTIONS: RecentTransactionItem[] = [
  { id: 'tx-1', initials: 'SJ', customer: 'Sarah Johnson', planOrMethod: 'M-Pesa • INV-104', amount: 2990, timeAgo: '2 min ago', status: 'completed' },
  { id: 'tx-2', initials: 'MC', customer: 'Michael Chen', planOrMethod: 'Card • INV-103', amount: 4900, timeAgo: '15 min ago', status: 'completed' },
  { id: 'tx-3', initials: 'ED', customer: 'Emily Davis', planOrMethod: 'Bank Transfer • INV-102', amount: 9990, timeAgo: '1 hour ago', status: 'pending' },
  { id: 'tx-4', initials: 'JW', customer: 'James Wilson', planOrMethod: 'Card • INV-101', amount: 490, timeAgo: '2 hours ago', status: 'failed' },
  { id: 'tx-5', initials: 'LA', customer: 'Lisa Anderson', planOrMethod: 'M-Pesa • INV-100', amount: 2990, timeAgo: '3 hours ago', status: 'completed' },
];

const DEFAULT_ACTIVITY: ActivityFeedItem[] = [
  { id: 'ac-1', actor: 'Alex Thompson', action: 'New customer registered', timeAgo: '2 min ago' },
  { id: 'ac-2', actor: 'Sarah Johnson', action: 'Completed POS checkout', timeAgo: '15 min ago' },
  { id: 'ac-3', actor: 'Michael Chen', action: 'Payment received (KES 4,900)', timeAgo: '32 min ago' },
  { id: 'ac-4', actor: 'Emily Davis', action: 'Support ticket resolved', timeAgo: '1 hour ago' },
  { id: 'ac-5', actor: 'James Wilson', action: 'Updated inventory pricing', timeAgo: '2 hours ago' },
];

export default function AnalyticsOverviewPage() {
  const [filter, setFilter] = useState<DateFilterType>('7days');
  const [customFrom, setCustomFrom] = useState<string>('');
  const [customTo, setCustomTo] = useState<string>('');

  const [chartData, setChartData] = useState<SalesChartData[]>([]);
  const [paymentMethodData, setPaymentMethodData] = useState<PaymentMethodDistribution[]>([]);
  const [apiExtra, setApiExtra] = useState<Partial<DashboardAnalyticsResponse>>({});
  const [isPending, startTransition] = useTransition();

  const loadData = () => {
    startTransition(async () => {
      try {
        const response = await fetch(
          `/api/pos/sales-data?filter=${filter}&customFrom=${customFrom}&customTo=${customTo}`,
          { method: 'GET' }
        );
        const json = await response.json();
        const payload: DashboardAnalyticsResponse = json.data || {};
        setChartData(payload.salesTrends || []);
        setPaymentMethodData(payload.paymentMethodData || []);
        setApiExtra(payload);
      } catch (err) {
        console.error('Failed to load sales data:', err);
      }
    });
  };

  useEffect(() => {
    if (filter !== 'custom' || (customFrom && customTo)) {
      loadData();
    }
  }, [filter, customFrom, customTo]);

  // Compute live KPI rollups from salesTrends when explicit kpis object isn't sent
  const computedKpis = useMemo(() => {
    if (apiExtra.kpis) return apiExtra.kpis;
    const totalSales = chartData.reduce((acc, row) => acc + (row.totalSales || 0), 0);
    const totalOrders = chartData.reduce((acc, row) => acc + (row.orderCount || 0), 0);
    const avgOrderValue = totalOrders > 0 ? totalSales / totalOrders : 0;

    return {
      totalSales,
      totalSalesDelta: '+12.5%',
      totalOrders,
      totalOrdersDelta: '+8.2%',
      avgOrderValue,
      avgOrderDelta: '+5.1%',
      conversionRate: '3.24%',
      conversionDelta: '-2.1%',
    };
  }, [chartData, apiExtra.kpis]);

  // Enrich chart data with an expense series fallback if API doesn't return expense
  const cashFlowSeries = useMemo(
    () =>
      chartData.map((item) => ({
        ...item,
        expense: item.expense ?? Math.round((item.totalSales || 0) * 0.55),
      })),
    [chartData]
  );

  const funnelSteps = apiExtra.funnel || DEFAULT_FUNNEL;
  const topChannels = apiExtra.topChannels || DEFAULT_CHANNELS;
  const recentTransactions = apiExtra.recentTransactions || DEFAULT_TRANSACTIONS;
  const activityFeed = apiExtra.activityFeed || DEFAULT_ACTIVITY;

  const CustomSalesTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload as SalesChartData;
      return (
        <div
          className="p-3 rounded-3 shadow"
          style={{
            backgroundColor: '#0e141f',
            border: '1px solid #1c2536',
            fontSize: '0.78rem',
          }}
        >
          <div className="fw-bold text-light mb-1">{label}</div>
          <div className="text-lime fw-semibold">
            Total Sales: KES {data.totalSales?.toLocaleString()}
          </div>
          <div style={{ color: '#60a5fa' }}>
            Avg Order: KES {(data.avg ?? 0).toFixed(2)}
          </div>
          <div className="text-warning">Orders: {data.orderCount}</div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="container-fluid p-4 min-vh-100 bg-canvas text-light">
      {/* Top Greeting / Header + Date Filter Controls */}
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
        <div>
          <h1 className="h4 fw-bold mb-1">Sales &amp; Performance Analytics</h1>
          <p className="text-muted-slate small mb-0">
            Track your revenue performance, payment methods, and customer behavior.
          </p>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          <div
            className="p-1 rounded-3 border border-subtle d-inline-flex flex-wrap gap-1"
            style={{ backgroundColor: '#0e141f' }}
          >
            {(['today', '7days', '30days', '90days', 'custom'] as DateFilterType[]).map(
              (type) => {
                const active = filter === type;
                const label =
                  type === '7days'
                    ? '7 Days'
                    : type === '30days'
                    ? '30 Days'
                    : type === '90days'
                    ? '90 Days'
                    : type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setFilter(type)}
                    className={`btn btn-sm px-3 py-1 text-capitalize border-0 ${
                      active ? 'btn-lime fw-semibold' : 'text-muted-slate'
                    }`}
                    style={{ borderRadius: '0.5rem', fontSize: '0.78rem' }}
                  >
                    {label}
                  </button>
                );
              }
            )}
          </div>

          <button
            type="button"
            onClick={loadData}
            disabled={isPending}
            className="btn btn-dark-outline btn-sm px-3 py-2"
            title="Refresh Data"
          >
            <i className={`bi bi-arrow-clockwise ${isPending ? 'spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Custom Date Pickers */}
      {filter === 'custom' && (
        <div className="app-card p-3 mb-4 d-flex flex-wrap align-items-center gap-4">
          <div className="d-flex align-items-center gap-2 small">
            <span className="text-muted-slate">From:</span>
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="form-control form-control-sm search-input-dark"
            />
          </div>
          <div className="d-flex align-items-center gap-2 small">
            <span className="text-muted-slate">To:</span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="form-control form-control-sm search-input-dark"
            />
          </div>
        </div>
      )}

      {/* ROW 1: 4 KPI Summary Cards */}
      <div className="row g-3 mb-4">
        {[
          {
            label: 'Total Revenue',
            value: `KES ${computedKpis.totalSales.toLocaleString()}`,
            delta: computedKpis.totalSalesDelta,
            positive: true,
            icon: 'bi-currency-dollar',
          },
          {
            label: 'Total Orders',
            value: computedKpis.totalOrders.toLocaleString(),
            delta: computedKpis.totalOrdersDelta,
            positive: true,
            icon: 'bi-bag-check',
          },
          {
            label: 'Average Order Value',
            value: `KES ${computedKpis.avgOrderValue.toFixed(2)}`,
            delta: computedKpis.avgOrderDelta,
            positive: true,
            icon: 'bi-receipt',
          },
          {
            label: 'Conversion Rate',
            value: computedKpis.conversionRate,
            delta: computedKpis.conversionDelta,
            positive: false,
            icon: 'bi-graph-up-arrow',
          },
        ].map((kpi) => (
          <div key={kpi.label} className="col-12 col-sm-6 col-xl-3">
            <div className="app-card p-3 px-4 h-100">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <div
                  className="rounded-3 d-flex align-items-center justify-content-center bg-lime-soft text-lime"
                  style={{ width: 34, height: 34 }}
                >
                  <i className={`bi ${kpi.icon} small`} />
                </div>
                <i className="bi bi-three-dots text-muted-slate small" />
              </div>

              <div className="text-muted-slate mb-1" style={{ fontSize: '0.75rem' }}>
                {kpi.label}
              </div>
              <div className="d-flex align-items-baseline gap-2">
                <span className="h5 fw-bold mb-0">{kpi.value}</span>
                <span
                  className="fw-semibold"
                  style={{
                    fontSize: '0.72rem',
                    color: kpi.positive ? '#22c55e' : '#ef4444',
                  }}
                >
                  {kpi.positive ? '↗' : '↘'} {kpi.delta}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ROW 2: Full-Width Sales & Order Overview (Dual-Axis Area + Lines) */}
      <div className="app-card p-4 mb-4 position-relative">
        {isPending && (
          <div
            className="position-absolute top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center rounded-4"
            style={{ backgroundColor: 'rgba(7, 11, 18, 0.65)', zIndex: 10 }}
          >
            <span className="badge bg-panel border border-subtle px-3 py-2 text-lime">
              Updating sales metrics...
            </span>
          </div>
        )}

        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-4">
          <div>
            <h2 className="h6 fw-bold mb-1">Sales &amp; Order Overview</h2>
            <p className="text-muted-slate mb-0" style={{ fontSize: '0.78rem' }}>
              Total sales (KES), average order value, and order count over time
            </p>
          </div>

          <div className="d-flex align-items-center gap-3" style={{ fontSize: '0.75rem' }}>
            <span>
              <span
                className="rounded-circle d-inline-block me-1"
                style={{ width: 8, height: 8, backgroundColor: '#b4f736' }}
              />
              Total Sales
            </span>
            <span>
              <span
                className="rounded-circle d-inline-block me-1"
                style={{ width: 8, height: 8, backgroundColor: '#3b82f6' }}
              />
              Avg Order
            </span>
            <span>
              <span
                className="rounded-circle d-inline-block me-1"
                style={{ width: 8, height: 8, backgroundColor: '#f59e0b' }}
              />
              Orders
            </span>
          </div>
        </div>

        <div style={{ width: '100%', height: 290 }}>
          <ResponsiveContainer>
            <ComposedChart data={chartData} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="limeSalesGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#b4f736" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#b4f736" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1c2536" />
              <XAxis dataKey="date" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis
                yAxisId="currency"
                stroke="#64748b"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
              />
              <YAxis
                yAxisId="count"
                orientation="right"
                stroke="#f59e0b"
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip content={<CustomSalesTooltip />} />
              <Area
                yAxisId="currency"
                type="monotone"
                dataKey="totalSales"
                stroke="#b4f736"
                strokeWidth={2}
                fill="url(#limeSalesGrad)"
              />
              <Line
                yAxisId="currency"
                type="monotone"
                dataKey="avg"
                stroke="#3b82f6"
                strokeWidth={2}
                dot={false}
              />
              <Line
                yAxisId="count"
                type="monotone"
                dataKey="orderCount"
                stroke="#f59e0b"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={{ r: 3, fill: '#f59e0b' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ROW 3: Cash Flow Grouped Bar Chart + Payment Methods Donut */}
      <div className="row g-4 mb-4">
        <div className="col-12 col-xl-8">
          <div className="app-card p-4 h-100">
            <div className="d-flex justify-content-between align-items-start mb-4">
              <div>
                <h2 className="h6 fw-bold mb-1">Cash Flow</h2>
                <div className="h5 fw-bold mb-0">
                  KES {computedKpis.totalSales.toLocaleString()}
                </div>
              </div>
              <div className="d-flex align-items-center gap-3" style={{ fontSize: '0.75rem' }}>
                <span>
                  <span
                    className="rounded-circle d-inline-block me-1"
                    style={{ width: 8, height: 8, backgroundColor: '#b4f736' }}
                  />
                  Income
                </span>
                <span>
                  <span
                    className="rounded-circle d-inline-block me-1"
                    style={{ width: 8, height: 8, backgroundColor: '#0088fe' }}
                  />
                  Expense
                </span>
              </div>
            </div>

            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={cashFlowSeries} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1c2536" />
                  <XAxis dataKey="date" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis
                    stroke="#64748b"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0e141f',
                      border: '1px solid #1c2536',
                      borderRadius: '0.5rem',
                      fontSize: '0.78rem',
                    }}
                  />
                  <Bar dataKey="totalSales" name="Income" fill="#b4f736" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expense" name="Expense" fill="#0088fe" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Payment Methods Donut (Replaces Subscription Donut with live paymentMethodData) */}
        <div className="col-12 col-xl-4">
          <div className="app-card p-4 h-100 d-flex flex-column justify-content-between">
            <h2 className="h6 fw-bold mb-2">Payment Methods</h2>

            <div style={{ width: '100%', height: 180 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={paymentMethodData}
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={72}
                    paddingAngle={3}
                    dataKey="totalAmount"
                    nameKey="method"
                  >
                    {paymentMethodData.map((_, idx) => (
                      <Cell key={`pm-${idx}`} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: any) => `KES ${Number(val).toLocaleString()}`}
                    contentStyle={{
                      backgroundColor: '#0e141f',
                      border: '1px solid #1c2536',
                      borderRadius: '0.5rem',
                      fontSize: '0.78rem',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="d-flex flex-column gap-2 mt-2">
              {paymentMethodData.length === 0 ? (
                <div className="text-muted-slate small text-center">No payment data</div>
              ) : (
                paymentMethodData.map((pm, idx) => (
                  <div
                    key={pm.method}
                    className="d-flex justify-content-between align-items-center small"
                  >
                    <span className="text-muted-slate">
                      <span
                        className="rounded-circle d-inline-block me-2"
                        style={{
                          width: 8,
                          height: 8,
                          backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length],
                        }}
                      />
                      {pm.method}
                    </span>
                    <span className="fw-bold">
                      KES {pm.totalAmount.toLocaleString()}{' '}
                      <span className="text-muted-slate fw-normal">({pm.count})</span>
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ROW 4: Conversion Funnel + Top Payment / Sales Channels */}
      <div className="row g-4 mb-4">
        <div className="col-12 col-lg-6">
          <div className="app-card p-4 h-100">
            <h2 className="h6 fw-bold mb-4">Conversion Funnel</h2>
            <div className="d-flex flex-column gap-3">
              {funnelSteps.map((step) => (
                <div key={step.label}>
                  <div className="d-flex justify-content-between align-items-center mb-1" style={{ fontSize: '0.78rem' }}>
                    <span className="fw-semibold">{step.label}</span>
                    <span className="text-muted-slate">
                      {step.count.toLocaleString()} ({step.percentage}%)
                    </span>
                  </div>
                  <div className="progress" style={{ height: 6, backgroundColor: '#151e2e' }}>
                    <div
                      className="progress-bar"
                      style={{
                        width: `${step.percentage}%`,
                        backgroundColor: 'var(--accent-lime)',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <div className="app-card p-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-4">
              <h2 className="h6 fw-bold mb-0">Top Channels</h2>
              <span className="text-light small fw-semibold" style={{ cursor: 'pointer' }}>
                View all
              </span>
            </div>
            <div className="d-flex flex-column gap-3">
              {topChannels.map((item) => (
                <div key={item.name}>
                  <div className="d-flex justify-content-between align-items-center mb-1" style={{ fontSize: '0.78rem' }}>
                    <span className="d-flex align-items-center gap-2 fw-semibold">
                      <i className="bi bi-globe2 text-muted-slate" />
                      {item.name}
                    </span>
                    <span className="text-muted-slate">{item.percentage}%</span>
                  </div>
                  <div className="progress" style={{ height: 6, backgroundColor: '#151e2e' }}>
                    <div
                      className="progress-bar"
                      style={{
                        width: `${item.percentage}%`,
                        backgroundColor: 'var(--accent-lime)',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ROW 5: Recent Transactions + Activity Feed */}
      <div className="row g-4 mb-4">
        <div className="col-12 col-lg-6">
          <div className="app-card p-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="h6 fw-bold mb-0">Recent Transactions</h2>
              <span className="text-light small fw-semibold" style={{ cursor: 'pointer' }}>
                View all
              </span>
            </div>
            <div className="d-flex flex-column gap-3">
              {recentTransactions.map((tx) => {
                const statusColor =
                  tx.status === 'completed'
                    ? '#22c55e'
                    : tx.status === 'pending'
                    ? '#f59e0b'
                    : '#ef4444';
                return (
                  <div
                    key={tx.id}
                    className="d-flex justify-content-between align-items-center"
                  >
                    <div className="d-flex align-items-center gap-3">
                      <div
                        className="rounded-circle d-flex align-items-center justify-content-center fw-bold bg-lime-soft text-lime"
                        style={{ width: 36, height: 36, fontSize: '0.75rem' }}
                      >
                        {tx.initials}
                      </div>
                      <div>
                        <div className="fw-bold small">{tx.customer}</div>
                        <div className="text-muted-slate" style={{ fontSize: '0.72rem' }}>
                          {tx.planOrMethod}
                        </div>
                      </div>
                    </div>

                    <div className="d-flex align-items-center gap-3">
                      <div className="text-end">
                        <div className="fw-bold small">
                          KES {tx.amount.toLocaleString()}
                        </div>
                        <div className="text-muted-slate" style={{ fontSize: '0.7rem' }}>
                          {tx.timeAgo}
                        </div>
                      </div>
                      <span
                        className="badge rounded-2 px-2 py-1 fw-medium"
                        style={{
                          backgroundColor: `${statusColor}20`,
                          color: statusColor,
                          fontSize: '0.7rem',
                          minWidth: 68,
                        }}
                      >
                        {tx.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <div className="app-card p-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="h6 fw-bold mb-0">Activity Feed</h2>
              <span className="text-light small fw-semibold" style={{ cursor: 'pointer' }}>
                View all
              </span>
            </div>
            <div className="d-flex flex-column gap-3">
              {activityFeed.map((act) => (
                <div key={act.id} className="d-flex align-items-start gap-3">
                  <div
                    className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 mt-1"
                    style={{
                      width: 28,
                      height: 28,
                      backgroundColor: 'rgba(59, 130, 246, 0.14)',
                      color: '#60a5fa',
                    }}
                  >
                    <i className="bi bi-person" style={{ fontSize: '0.75rem' }} />
                  </div>
                  <div>
                    <div className="small">
                      <strong className="text-light">{act.actor}</strong>{' '}
                      <span className="text-muted-slate">{act.action}</span>
                    </div>
                    <div className="text-muted-slate" style={{ fontSize: '0.72rem' }}>
                      {act.timeAgo}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ROW 6: Bottom Upgrade Plan Banner */}
      <div className="app-card-active p-3 px-4 d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <div className="fw-bold small">Starter Plan</div>
          <div className="text-muted-slate" style={{ fontSize: '0.78rem' }}>
            Upgrade to the enterprise plan &amp; get attractive discounts.
          </div>
        </div>
        <button type="button" className="btn btn-lime px-3 py-2 small fw-semibold">
          Upgrade Plan
        </button>
      </div>
    </div>
  );
}