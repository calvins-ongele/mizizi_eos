export type DateFilterType = 'today' | '7days' | '30days' | '90days' | 'custom';

export interface SalesFilterParams {
  filter: DateFilterType;
  customFrom?: string;
  customTo?: string;
}

export interface SalesChartData {
  date: string;
  totalSales: number;
  orderCount: number;
  avg?: number;
  expense?: number; // Optional for grouped Income vs Expense bar chart
}

export interface PaymentMethodDistribution {
  method: string;
  count: number;
  totalAmount: number;
}

export interface KpiSummary {
  totalSales: number;
  totalSalesDelta: string;
  totalOrders: number;
  totalOrdersDelta: string;
  avgOrderValue: number;
  avgOrderDelta: string;
  conversionRate: string;
  conversionDelta: string;
}

export interface FunnelStep {
  label: string;
  count: number;
  percentage: number;
}

export interface BreakdownItem {
  name: string;
  percentage: number;
}

export interface RecentTransactionItem {
  id: string;
  initials: string;
  customer: string;
  planOrMethod: string;
  amount: number;
  timeAgo: string;
  status: 'completed' | 'pending' | 'failed';
}

export interface ActivityFeedItem {
  id: string;
  actor: string;
  action: string;
  timeAgo: string;
}

export interface DashboardAnalyticsResponse {
  salesTrends: SalesChartData[];
  paymentMethodData: PaymentMethodDistribution[];
  kpis?: KpiSummary;
  funnel?: FunnelStep[];
  topChannels?: BreakdownItem[];
  recentTransactions?: RecentTransactionItem[];
  activityFeed?: ActivityFeedItem[];
}