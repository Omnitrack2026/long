import React from 'react';
import {
  AlertOctagon,
  ArrowRight,
  Bell,
  Check,
  Clock,
  TrendingUp,
} from 'lucide-react';
import {
  ActiveTab,
  Order,
  ProductCategory,
  PushDraftContext,
  StaffMember,
} from '../types/order';
import {
  PRODUCT_CATEGORIES,
  STANDARD_WORKFLOW_TEMPLATES,
} from '../data/seedData';
import {
  formatCompactVND,
  formatCurrencyVND,
  formatDateVN,
  getOrderHealth,
  getOrderTotal,
  getStaffById,
} from '../utils/orderMetrics';
import { buildOrderReminderDraft } from '../utils/pushNotifications';
import { Avatar } from './Avatar';
import { DocumentStatusText, PaymentStatusText } from './StatusIndicator';

interface DashboardViewProps {
  orders: Order[];
  staffList: StaffMember[];
  onSelectOrder: (orderId: string) => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onCompleteStage: (orderId: string, stageId: string) => void;
  onOpenNewOrder: () => void;
  onOpenPushModal: (draft?: PushDraftContext) => void;
  onBatchPushOverdue: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  orders,
  staffList,
  onSelectOrder,
  onNavigateTab,
  onCompleteStage,
  onOpenNewOrder,
  onOpenPushModal,
  onBatchPushOverdue,
}) => {
  const totalValue = orders.reduce((sum, o) => sum + getOrderTotal(o), 0);
  const totalPaid = orders.reduce((sum, o) => sum + o.paidAmount, 0);
  const totalOutstanding = Math.max(0, totalValue - totalPaid);

  const ordersWithHealth = orders.map((o) => ({
    order: o,
    health: getOrderHealth(o),
    total: getOrderTotal(o),
  }));

  const overdueOrders = ordersWithHealth
    .filter((item) => item.health.isOverdue)
    .sort((a, b) => b.health.maxDaysOverdue - a.health.maxDaysOverdue);

  const approachingOrders = ordersWithHealth.filter(
    (item) => !item.health.isOverdue && item.health.approachingStages.length > 0
  );

  const overdueValue = overdueOrders.reduce((sum, item) => sum + item.total, 0);
  const paymentOverdueCount = ordersWithHealth.filter(
    (item) => item.health.isPaymentOverdue
  ).length;

  const allStages = orders.flatMap((o) => o.stages);
  const completedStages = allStages.filter((s) => s.status === 'Hoàn thành');
  const onTimeCompleted = completedStages.filter(
    (s) => !s.completedDate || s.completedDate <= s.deadline
  );
  const slaRate =
    completedStages.length > 0
      ? Math.round((onTimeCompleted.length / completedStages.length) * 100)
      : 100;

  const stageBreakdown = STANDARD_WORKFLOW_TEMPLATES.map((tpl) => {
    const matchingStages = orders.flatMap((o) =>
      o.stages
        .filter((s) => s.stepOrder === tpl.stepOrder)
        .map((s) => ({ order: o, stage: s }))
    );
    const activeCount = matchingStages.filter(
      (m) => m.stage.status !== 'Hoàn thành'
    ).length;
    const overdueCount = matchingStages.filter((m) => {
      if (m.stage.status === 'Hoàn thành') return false;
      const health = getOrderHealth(m.order);
      return health.overdueStages.some((os) => os.stage.id === m.stage.id);
    }).length;
    const doneCount = matchingStages.filter(
      (m) => m.stage.status === 'Hoàn thành'
    ).length;

    return {
      stepOrder: tpl.stepOrder,
      title: tpl.title,
      activeCount,
      overdueCount,
      doneCount,
      total: matchingStages.length || 1,
    };
  });

  const paymentStats = [
    {
      label: 'Đã thanh toán',
      count: orders.filter((o) => o.paymentStatus === 'Đã thanh toán').length,
      color: 'bg-emerald-600',
      textColor: 'text-emerald-700',
    },
    {
      label: 'Thanh toán một phần',
      count: orders.filter((o) => o.paymentStatus === 'Thanh toán một phần')
        .length,
      color: 'bg-amber-500',
      textColor: 'text-amber-700',
    },
    {
      label: 'Chưa thanh toán',
      count: orders.filter((o) => o.paymentStatus === 'Chưa thanh toán').length,
      color: 'bg-slate-400',
      textColor: 'text-slate-700',
    },
    {
      label: 'Quá hạn thanh toán',
      count: orders.filter((o) => o.paymentStatus === 'Quá hạn thanh toán')
        .length,
      color: 'bg-red-600',
      textColor: 'text-red-700',
    },
  ];

  const categoryMap = new Map<ProductCategory, number>();
  PRODUCT_CATEGORIES.forEach((cat) => categoryMap.set(cat, 0));
  orders.forEach((o) => {
    o.items.forEach((item) => {
      const prev = categoryMap.get(item.category) ?? 0;
      categoryMap.set(item.category, prev + item.quantity * item.unitPrice);
    });
  });

  const categoryStats = Array.from(categoryMap.entries())
    .map(([category, value]) => ({ category, value }))
    .sort((a, b) => b.value - a.value);

  const maxCategoryValue = Math.max(1, ...categoryStats.map((c) => c.value));
  const urgentQueue = [...overdueOrders, ...approachingOrders].slice(0, 5);
  const recentOrders = [...ordersWithHealth]
    .sort((a, b) => b.order.orderDate.localeCompare(a.order.orderDate))
    .slice(0, 5);

  if (orders.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-12 text-center max-w-xl mx-auto mt-10">
        <h2 className="text-lg font-semibold text-slate-900">
          Chưa có đơn hàng nào trong hệ thống
        </h2>
        <p className="text-sm text-slate-500 mt-2">
          Bắt đầu bằng cách tạo đơn hàng đầu tiên kèm thông tin đối tác, mã hàng và deadline từng hạng mục.
        </p>
        <button
          type="button"
          onClick={onOpenNewOrder}
          className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors"
        >
          Tạo đơn hàng đầu tiên
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* 1. Executive KPI Strip */}
      <section
        aria-label="Chỉ số điều hành quan trọng"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-slate-200/90 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-100"
      >
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Tổng giá trị đơn hàng</span>
            <TrendingUp className="w-4 h-4 text-slate-400" />
          </div>
          <p className="mt-3 text-2xl font-bold font-mono tabular-nums text-slate-900 tracking-tight">
            {formatCompactVND(totalValue)}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {orders.length} đơn hàng · {formatCompactVND(totalPaid)} đã thu
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Đơn hàng trễ hạn</span>
            <AlertOctagon
              className={`w-4 h-4 ${
                overdueOrders.length > 0 ? 'text-red-600' : 'text-emerald-600'
              }`}
            />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <p
              className={`text-2xl font-bold font-mono tabular-nums tracking-tight ${
                overdueOrders.length > 0 ? 'text-red-600' : 'text-slate-900'
              }`}
            >
              {overdueOrders.length}
            </p>
            <span className="text-xs text-slate-500 tabular-nums">
              đơn · {approachingOrders.length} sắp đến hạn
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-500 tabular-nums truncate">
              Rủi ro: {formatCompactVND(overdueValue)}
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('overdue')}
              className="font-medium text-red-700 hover:underline whitespace-nowrap shrink-0"
            >
              Xem báo cáo
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Công nợ chờ thanh toán</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="mt-3 text-2xl font-bold font-mono tabular-nums text-slate-900 tracking-tight">
            {formatCompactVND(totalOutstanding)}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {paymentOverdueCount > 0 ? (
              <span className="text-red-700 font-medium">
                {paymentOverdueCount} đơn quá hạn thanh toán
              </span>
            ) : (
              'Chưa có công nợ quá hạn'
            )}
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Tỷ lệ đúng hạn SLA</span>
            <span className="text-[11px] font-mono text-slate-400">Hạng mục</span>
          </div>
          <p className="mt-3 text-2xl font-bold font-mono tabular-nums text-slate-900 tracking-tight">
            {slaRate}%
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {onTimeCompleted.length}/{completedStages.length} bước hoàn thành đúng hạn
          </p>
        </div>
      </section>

      {/* 2. Urgent Action Queue with Direct Push Reminder */}
      <section className="bg-white border border-slate-200/90 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Hạng mục cần xử lý gấp
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Các bước trễ deadline hoặc đến hạn trong 48 giờ tới
            </p>
          </div>

          <div className="flex items-center gap-3">
            {urgentQueue.length > 0 && (
              <button
                type="button"
                onClick={onBatchPushOverdue}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 whitespace-nowrap transition-colors"
              >
                <Bell className="w-3.5 h-3.5 text-red-600" />
                <span>Push nhắc team ({urgentQueue.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateTab('overdue')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap"
            >
              <span>Báo cáo trễ hạn</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {urgentQueue.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Mọi hạng mục hiện tại đều đang đúng tiến độ cam kết.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-5 whitespace-nowrap">Đơn hàng</th>
                  <th className="py-2.5 px-5 whitespace-nowrap">Đối tác & Liên hệ</th>
                  <th className="py-2.5 px-5 whitespace-nowrap">Hạng mục tắc nghẽn</th>
                  <th className="py-2.5 px-5 whitespace-nowrap">Deadline</th>
                  <th className="py-2.5 px-5 whitespace-nowrap">Phụ trách</th>
                  <th className="py-2.5 px-5 whitespace-nowrap text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {urgentQueue.map(({ order, health }) => {
                  const targetStage =
                    health.overdueStages[0]?.stage ??
                    health.approachingStages[0]?.stage ??
                    health.nextActiveStage;
                  const daysOverdue = health.overdueStages[0]?.daysOverdue ?? 0;
                  const daysLeft = health.approachingStages[0]?.daysLeft;
                  const stageAssignee = targetStage
                    ? getStaffById(staffList, targetStage.assigneeId)
                    : getStaffById(staffList, order.assigneeId);

                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 px-5 align-middle whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectOrder(order.id)}
                          className="font-mono font-semibold text-blue-700 hover:underline"
                        >
                          {order.orderCode}
                        </button>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                          {formatDateVN(order.orderDate)}
                        </div>
                      </td>

                      <td className="py-3.5 px-5 align-middle">
                        <div className="font-medium text-slate-900">
                          {order.partnerName}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          {order.contactName} ·{' '}
                          <span className="font-mono">{order.contactPhone}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-5 align-middle">
                        {targetStage ? (
                          <div>
                            <div className="font-medium text-slate-900">
                              Bước {targetStage.stepOrder}: {targetStage.title}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate max-w-[240px] mt-0.5">
                              {targetStage.note || targetStage.department}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-500">Deadline tổng</span>
                        )}
                      </td>

                      <td className="py-3.5 px-5 align-middle whitespace-nowrap">
                        {targetStage && (
                          <div className="font-mono tabular-nums text-slate-700">
                            {formatDateVN(targetStage.deadline)}
                          </div>
                        )}
                        {daysOverdue > 0 ? (
                          <div className="text-[11px] font-semibold text-red-700 tabular-nums mt-0.5">
                            Trễ {daysOverdue} ngày
                          </div>
                        ) : daysLeft === 0 ? (
                          <div className="text-[11px] font-semibold text-amber-700 mt-0.5">
                            Hạn hôm nay
                          </div>
                        ) : (
                          <div className="text-[11px] font-medium text-amber-700 tabular-nums mt-0.5">
                            Còn {daysLeft} ngày
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-5 align-middle whitespace-nowrap">
                        {stageAssignee && (
                          <div className="flex items-center gap-2">
                            <Avatar
                              src={stageAssignee.avatarUrl}
                              alt={stageAssignee.name}
                              initials={stageAssignee.initials}
                              size="sm"
                            />
                            <span className="text-slate-700">
                              {stageAssignee.name}
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-5 align-middle text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPushModal(
                                buildOrderReminderDraft(
                                  order,
                                  targetStage ?? undefined
                                )
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 transition-colors"
                            title="Gửi Push nhắc việc cho người phụ trách"
                          >
                            <Bell className="w-3 h-3 text-blue-700" />
                            <span>Nhắc việc</span>
                          </button>
                          {targetStage && (
                            <button
                              type="button"
                              onClick={() =>
                                onCompleteStage(order.id, targetStage.id)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-emerald-700 bg-emerald-50/70 border border-emerald-200 rounded hover:bg-emerald-100 transition-colors"
                            >
                              <Check className="w-3 h-3" />
                              <span>Xong bước {targetStage.stepOrder}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 3. Analytics 2-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200/90 rounded-lg p-6">
          <div className="mb-5">
            <h2 className="text-base font-semibold text-slate-900">
              Tiến độ theo từng hạng mục quy trình
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Theo dõi khâu đang xử lý và tỷ lệ trễ deadline trên toàn bộ đơn
            </p>
          </div>

          <div className="space-y-4">
            {stageBreakdown.map((step) => {
              const donePct = Math.round((step.doneCount / step.total) * 100);
              const overduePct = Math.round(
                (step.overdueCount / step.total) * 100
              );
              const inProgressPct = Math.max(0, 100 - donePct - overduePct);

              return (
                <div key={step.stepOrder} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800 truncate">
                      <span className="font-mono text-slate-400 mr-1.5">
                        0{step.stepOrder}.
                      </span>
                      {step.title}
                    </span>
                    <span className="shrink-0 font-mono tabular-nums text-[11px] text-slate-500">
                      {step.doneCount} xong · {step.activeCount - step.overdueCount} đang làm
                      {step.overdueCount > 0 && (
                        <span className="text-red-700 font-semibold">
                          {' '}
                          · {step.overdueCount} trễ
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-sm overflow-hidden flex">
                    <div
                      style={{ width: `${donePct}%` }}
                      className="bg-emerald-600 h-full"
                    />
                    <div
                      style={{ width: `${inProgressPct}%` }}
                      className="bg-blue-600 h-full"
                    />
                    <div
                      style={{ width: `${overduePct}%` }}
                      className="bg-red-600 h-full"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-white border border-slate-200/90 rounded-lg p-6 flex flex-col justify-between space-y-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Cơ cấu thanh toán
            </h2>
            <div className="mt-3 h-2.5 w-full bg-slate-100 rounded-sm overflow-hidden flex">
              {paymentStats.map((ps) => {
                const pct = orders.length
                  ? (ps.count / orders.length) * 100
                  : 0;
                return (
                  <div
                    key={ps.label}
                    style={{ width: `${pct}%` }}
                    className={`${ps.color} h-full`}
                  />
                );
              })}
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-x-6 gap-y-2">
              {paymentStats.map((ps) => (
                <div
                  key={ps.label}
                  className="flex items-center justify-between text-xs py-1 border-b border-slate-100"
                >
                  <span className="flex items-center gap-2 text-slate-600">
                    <span className={`w-2 h-2 rounded-[2px] ${ps.color}`} />
                    <span>{ps.label}</span>
                  </span>
                  <span
                    className={`font-mono tabular-nums font-semibold ${ps.textColor}`}
                  >
                    {ps.count}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Giá trị theo danh mục sản phẩm
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('catalog')}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                Xem danh mục
              </button>
            </div>

            <div className="space-y-2.5">
              {categoryStats.map((cat) => {
                const widthPct = Math.round(
                  (cat.value / maxCategoryValue) * 100
                );
                return (
                  <div key={cat.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-700 truncate">
                        {cat.category}
                      </span>
                      <span className="font-mono tabular-nums text-slate-900 font-medium shrink-0">
                        {formatCompactVND(cat.value)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        style={{ width: `${widthPct}%` }}
                        className="h-full bg-slate-800 rounded-sm"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* 4. Recent Orders Preview */}
      <section className="bg-white border border-slate-200/90 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">
            Đơn hàng gần đây
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab('orders')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap"
          >
            <span>Xem toàn bộ đơn hàng</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-5 whitespace-nowrap">Mã đơn</th>
                <th className="py-2.5 px-5 whitespace-nowrap">Đối tác</th>
                <th className="py-2.5 px-5 whitespace-nowrap">Mã hàng</th>
                <th className="py-2.5 px-5 whitespace-nowrap text-right">Giá trị</th>
                <th className="py-2.5 px-5 whitespace-nowrap">Thanh toán</th>
                <th className="py-2.5 px-5 whitespace-nowrap">Hồ sơ</th>
                <th className="py-2.5 px-5 whitespace-nowrap">Tiến độ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {recentOrders.map(({ order, health, total }) => (
                <tr
                  key={order.id}
                  onClick={() => onSelectOrder(order.id)}
                  className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                >
                  <td className="py-3.5 px-5 whitespace-nowrap">
                    <div className="font-mono font-semibold text-slate-900">
                      {order.orderCode}
                    </div>
                    <div className="font-mono tabular-nums text-[11px] text-slate-400 mt-0.5">
                      {formatDateVN(order.orderDate)}
                    </div>
                  </td>
                  <td className="py-3.5 px-5">
                    <div className="font-medium text-slate-900">
                      {order.partnerName}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {order.contactName}
                    </div>
                  </td>
                  <td className="py-3.5 px-5">
                    <div className="font-mono text-slate-800">
                      {order.items[0]?.sku}
                      {order.items.length > 1 && (
                        <span className="font-sans text-slate-400 ml-1">
                          +{order.items.length - 1} mã
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate max-w-[200px] mt-0.5">
                      {order.items[0]?.productName}
                    </div>
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                    {formatCurrencyVND(total)}
                  </td>
                  <td className="py-3.5 px-5 whitespace-nowrap">
                    <PaymentStatusText status={order.paymentStatus} />
                  </td>
                  <td className="py-3.5 px-5 whitespace-nowrap">
                    <DocumentStatusText status={order.documentStatus} />
                  </td>
                  <td className="py-3.5 px-5 whitespace-nowrap">
                    <span className="font-mono tabular-nums font-medium text-slate-700 mr-2">
                      {health.completedStages}/{health.totalStages}
                    </span>
                    {health.isOverdue ? (
                      <span className="text-red-700 font-semibold tabular-nums">
                        Trễ {health.maxDaysOverdue}d
                      </span>
                    ) : health.isFullyCompleted ? (
                      <span className="text-emerald-700 font-medium">
                        Hoàn tất
                      </span>
                    ) : (
                      <span className="text-slate-500 font-mono tabular-nums">
                        Hạn {formatDateVN(order.overallDeadline)}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
