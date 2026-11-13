import { Order, StaffMember, WorkflowStage } from '../types/order';

export function getTodayISO(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatCurrencyVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCompactVND(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `${(amount / 1_000_000_000).toFixed(2).replace('.', ',')} tỷ ₫`;
  }
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1).replace('.', ',')} tr ₫`;
  }
  return formatCurrencyVND(amount);
}

export function formatDateVN(isoDate?: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/**
 * Positive = days remaining until deadline.
 * 0 = due today.
 * Negative = days overdue.
 */
export function diffDaysFromToday(isoDate: string): number {
  const todayStr = getTodayISO();
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const [dy, dm, dd] = isoDate.split('-').map(Number);
  const todayMs = Date.UTC(ty, tm - 1, td);
  const targetMs = Date.UTC(dy, dm - 1, dd);
  return Math.round((targetMs - todayMs) / (1000 * 60 * 60 * 24));
}

export function getOrderTotal(order: Order): number {
  return order.items.reduce(
    (sum, item) => sum + item.quantity * item.unitPrice,
    0
  );
}

export interface OverdueStageDetail {
  stage: WorkflowStage;
  daysOverdue: number;
}

export interface OrderHealthInfo {
  totalStages: number;
  completedStages: number;
  progressPercent: number;
  isFullyCompleted: boolean;
  isOverdue: boolean;
  maxDaysOverdue: number;
  overdueStages: OverdueStageDetail[];
  approachingStages: { stage: WorkflowStage; daysLeft: number }[];
  nextActiveStage: WorkflowStage | null;
  isPaymentOverdue: boolean;
  remainingPayment: number;
}

export function getOrderHealth(order: Order): OrderHealthInfo {
  const totalStages = order.stages.length || 1;
  const completedStages = order.stages.filter(
    (s) => s.status === 'Hoàn thành'
  ).length;
  const progressPercent = Math.round((completedStages / totalStages) * 100);
  const isFullyCompleted = completedStages === order.stages.length && order.stages.length > 0;

  const unfinishedStages = order.stages.filter((s) => s.status !== 'Hoàn thành');

  const overdueStages: OverdueStageDetail[] = [];
  const approachingStages: { stage: WorkflowStage; daysLeft: number }[] = [];

  for (const stage of unfinishedStages) {
    const diff = diffDaysFromToday(stage.deadline);
    if (diff < 0) {
      overdueStages.push({
        stage,
        daysOverdue: Math.abs(diff),
      });
    } else if (diff <= 2) {
      approachingStages.push({
        stage,
        daysLeft: diff,
      });
    }
  }

  overdueStages.sort((a, b) => b.daysOverdue - a.daysOverdue);
  approachingStages.sort((a, b) => a.daysLeft - b.daysLeft);

  const overallDiff = !isFullyCompleted
    ? diffDaysFromToday(order.overallDeadline)
    : 0;
  const overallDaysOverdue = overallDiff < 0 ? Math.abs(overallDiff) : 0;

  const maxStageOverdue =
    overdueStages.length > 0 ? overdueStages[0].daysOverdue : 0;
  const maxDaysOverdue = Math.max(maxStageOverdue, overallDaysOverdue);

  const isOverdue = !isFullyCompleted && (overdueStages.length > 0 || overallDaysOverdue > 0);
  const nextActiveStage =
    unfinishedStages.sort((a, b) => a.stepOrder - b.stepOrder)[0] ?? null;

  const totalAmount = getOrderTotal(order);
  const remainingPayment = Math.max(0, totalAmount - order.paidAmount);
  const isPaymentOverdue =
    remainingPayment > 0 &&
    (order.paymentStatus === 'Quá hạn thanh toán' ||
      diffDaysFromToday(order.paymentDueDate) < 0);

  return {
    totalStages,
    completedStages,
    progressPercent,
    isFullyCompleted,
    isOverdue,
    maxDaysOverdue,
    overdueStages,
    approachingStages,
    nextActiveStage,
    isPaymentOverdue,
    remainingPayment,
  };
}

export function getStaffById(
  staffList: StaffMember[],
  id: string
): StaffMember | undefined {
  return staffList.find((s) => s.id === id);
}

export function exportOrdersToCSV(
  orders: Order[],
  staffList: StaffMember[],
  filename: string
): void {
  const headers = [
    'Mã đơn hàng',
    'Ngày đặt',
    'Deadline tổng',
    'Đối tác',
    'Công ty',
    'Mã số thuế',
    'Người liên hệ',
    'SĐT liên hệ',
    'Email liên hệ',
    'Chi tiết mã hàng',
    'Tổng giá trị (VND)',
    'Đã thanh toán (VND)',
    'Trạng thái thanh toán',
    'Trạng thái hồ sơ',
    'Người phụ trách',
    'Hạng mục hiện tại',
    'Trạng thái trễ hạn',
    'Số ngày trễ tối đa',
  ];

  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = orders.map((order) => {
    const health = getOrderHealth(order);
    const total = getOrderTotal(order);
    const assignee = getStaffById(staffList, order.assigneeId)?.name ?? '';
    const itemsSummary = order.items
      .map((it) => `${it.sku} (${it.productName} x ${it.quantity} ${it.unit})`)
      .join(' | ');
    const currentStage = health.nextActiveStage
      ? `${health.nextActiveStage.stepOrder}. ${health.nextActiveStage.title} (Hạn: ${formatDateVN(health.nextActiveStage.deadline)})`
      : 'Đã hoàn tất toàn bộ';

    return [
      order.orderCode,
      formatDateVN(order.orderDate),
      formatDateVN(order.overallDeadline),
      order.partnerName,
      order.partnerCompany,
      order.partnerTaxCode,
      order.contactName,
      order.contactPhone,
      order.contactEmail,
      itemsSummary,
      total,
      order.paidAmount,
      order.paymentStatus,
      order.documentStatus,
      assignee,
      currentStage,
      health.isOverdue ? 'Trễ hạn' : health.isFullyCompleted ? 'Hoàn thành' : 'Đúng hạn',
      health.maxDaysOverdue,
    ]
      .map(escapeCell)
      .join(',');
  });

  const csvContent = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
