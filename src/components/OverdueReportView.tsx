import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarPlus,
  Check,
  Download,
} from 'lucide-react';
import { Order, PushDraftContext, StaffMember } from '../types/order';
import { STANDARD_WORKFLOW_TEMPLATES } from '../data/seedData';
import {
  exportOrdersToCSV,
  formatCompactVND,
  formatCurrencyVND,
  formatDateVN,
  getOrderHealth,
  getOrderTotal,
  getStaffById,
  getTodayISO,
} from '../utils/orderMetrics';
import { buildOrderReminderDraft } from '../utils/pushNotifications';
import { Avatar } from './Avatar';
import { DocumentStatusText, PaymentStatusText } from './StatusIndicator';

interface OverdueReportViewProps {
  orders: Order[];
  staffList: StaffMember[];
  onSelectOrder: (orderId: string) => void;
  onCompleteStage: (orderId: string, stageId: string) => void;
  onExtendStageDeadline: (
    orderId: string,
    stageId: string,
    extraDays: number
  ) => void;
  onOpenPushModal: (draft?: PushDraftContext) => void;
  onBatchPushOverdue: () => void;
}

type SeverityFilter = 'all' | 'critical' | 'warning';

export const OverdueReportView: React.FC<OverdueReportViewProps> = ({
  orders,
  staffList,
  onSelectOrder,
  onCompleteStage,
  onExtendStageDeadline,
  onOpenPushModal,
  onBatchPushOverdue,
}) => {
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all');
  const [stageStepFilter, setStageStepFilter] = useState<number | 'all'>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');

  const overdueEntries = useMemo(() => {
    return orders
      .map((order) => ({
        order,
        health: getOrderHealth(order),
        total: getOrderTotal(order),
      }))
      .filter((entry) => entry.health.isOverdue)
      .sort((a, b) => b.health.maxDaysOverdue - a.health.maxDaysOverdue);
  }, [orders]);

  const filteredEntries = useMemo(() => {
    return overdueEntries.filter(({ order, health }) => {
      if (severityFilter === 'critical' && health.maxDaysOverdue < 4)
        return false;
      if (severityFilter === 'warning' && health.maxDaysOverdue >= 4)
        return false;

      if (
        stageStepFilter !== 'all' &&
        !health.overdueStages.some(
          (os) => os.stage.stepOrder === stageStepFilter
        )
      ) {
        return false;
      }

      if (assigneeFilter !== 'all' && order.assigneeId !== assigneeFilter) {
        return false;
      }

      return true;
    });
  }, [overdueEntries, severityFilter, stageStepFilter, assigneeFilter]);

  const totalOverdueStagesCount = overdueEntries.reduce(
    (sum, e) => sum + e.health.overdueStages.length,
    0
  );
  const totalOverdueValue = overdueEntries.reduce((sum, e) => sum + e.total, 0);
  const avgDaysOverdue =
    overdueEntries.length > 0
      ? (
          overdueEntries.reduce((sum, e) => sum + e.health.maxDaysOverdue, 0) /
          overdueEntries.length
        ).toFixed(1)
      : '0';

  const handleExportOverdueCSV = () => {
    const today = getTodayISO();
    exportOrdersToCSV(
      filteredEntries.map((e) => e.order),
      staffList,
      `bao-cao-don-tre-han-${today}.csv`
    );
  };

  return (
    <div className="space-y-6">
      {/* 1. Summary KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-slate-200/90 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
        <div className="p-5 sm:p-6">
          <div className="text-xs font-medium text-slate-500">
            Tổng đơn hàng trễ hạn
          </div>
          <p className="mt-2.5 text-2xl font-bold font-mono tabular-nums text-red-600">
            {overdueEntries.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Chiếm{' '}
            {orders.length
              ? Math.round((overdueEntries.length / orders.length) * 100)
              : 0}
            % tổng số đơn hàng
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <div className="text-xs font-medium text-slate-500">
            Số hạng mục vượt deadline
          </div>
          <p className="mt-2.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {totalOverdueStagesCount}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Cần ưu tiên tháo gỡ điểm nghẽn
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <div className="text-xs font-medium text-slate-500">
            Giá trị đơn hàng bị ảnh hưởng
          </div>
          <p className="mt-2.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatCompactVND(totalOverdueValue)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {formatCurrencyVND(totalOverdueValue)}
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <div className="text-xs font-medium text-slate-500">
            Mức trễ hạn trung bình
          </div>
          <p className="mt-2.5 text-2xl font-bold font-mono tabular-nums text-amber-700">
            {avgDaysOverdue} ngày
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Tính theo hạng mục trễ lâu nhất
          </p>
        </div>
      </section>

      {/* 2. Filter Bar, Batch Push & Export */}
      <div className="bg-white border border-slate-200/90 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(
              [
                { id: 'all', label: 'Tất cả mức độ' },
                { id: 'critical', label: 'Nghiêm trọng (≥ 4 ngày)' },
                { id: 'warning', label: 'Cảnh báo (1–3 ngày)' },
              ] as { id: SeverityFilter; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSeverityFilter(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  severityFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Lọc theo hạng mục tắc nghẽn"
            value={stageStepFilter}
            onChange={(e) =>
              setStageStepFilter(
                e.target.value === 'all' ? 'all' : Number(e.target.value)
              )
            }
            className="h-8 px-2.5 text-xs bg-slate-50/80 border border-slate-200 rounded text-slate-700"
          >
            <option value="all">Hạng mục: Tất cả</option>
            {STANDARD_WORKFLOW_TEMPLATES.map((tpl) => (
              <option key={tpl.stepOrder} value={tpl.stepOrder}>
                Bước {tpl.stepOrder}: {tpl.title}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc theo người phụ trách"
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="h-8 px-2.5 text-xs bg-slate-50/80 border border-slate-200 rounded text-slate-700"
          >
            <option value="all">Phụ trách: Tất cả</option>
            {staffList.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2.5">
          {filteredEntries.length > 0 && (
            <button
              type="button"
              onClick={onBatchPushOverdue}
              className="inline-flex items-center gap-1.5 h-8 px-3.5 text-xs font-semibold text-white bg-red-600 rounded hover:bg-red-700 whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Push cảnh báo team</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportOverdueCSV}
            disabled={filteredEntries.length === 0}
            className="inline-flex items-center gap-1.5 h-8 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Xuất CSV</span>
          </button>
        </div>
      </div>

      {/* 3. Overdue Orders Breakdown Table */}
      <section className="bg-white border border-slate-200/90 rounded-lg overflow-hidden">
        {filteredEntries.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-slate-900">
              Không có đơn hàng trễ hạn nào trong danh sách lọc
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Mọi hạng mục thuộc phạm vi đang xem đều đang nằm trong ngưỡng deadline cho phép.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-5 whitespace-nowrap">Đơn hàng & Mức trễ</th>
                  <th className="py-3 px-5 whitespace-nowrap">Đối tác & Liên hệ</th>
                  <th className="py-3 px-5 whitespace-nowrap">Hạng mục quá hạn</th>
                  <th className="py-3 px-5 whitespace-nowrap">Hồ sơ & Thanh toán</th>
                  <th className="py-3 px-5 whitespace-nowrap">Phụ trách</th>
                  <th className="py-3 px-5 whitespace-nowrap text-right">Xử lý nhanh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredEntries.map(({ order, health, total }) => {
                  const primaryOverdue = health.overdueStages[0];
                  const assignee = getStaffById(staffList, order.assigneeId);
                  const isCritical = health.maxDaysOverdue >= 4;

                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-4 px-5 align-top whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectOrder(order.id)}
                          className="font-mono font-semibold text-blue-700 hover:underline text-sm"
                        >
                          {order.orderCode}
                        </button>
                        <div className="mt-1 flex items-center gap-1.5">
                          <AlertTriangle
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isCritical ? 'text-red-600' : 'text-amber-600'
                            }`}
                          />
                          <span
                            className={`font-semibold tabular-nums ${
                              isCritical ? 'text-red-700' : 'text-amber-700'
                            }`}
                          >
                            Trễ {health.maxDaysOverdue} ngày
                          </span>
                        </div>
                        <div className="font-mono tabular-nums text-[11px] text-slate-400 mt-1">
                          {formatCurrencyVND(total)}
                        </div>
                      </td>

                      <td className="py-4 px-5 align-top min-w-[200px]">
                        <div className="font-semibold text-slate-900">
                          {order.partnerName}
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
                          {order.contactName} ·{' '}
                          <span className="font-mono">{order.contactPhone}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 truncate max-w-[190px]">
                          {order.contactEmail}
                        </div>
                      </td>

                      <td className="py-4 px-5 align-top min-w-[260px]">
                        <div className="space-y-2">
                          {health.overdueStages.length === 0 ? (
                            <div className="text-red-700 font-medium">
                              Vượt deadline tổng ({formatDateVN(order.overallDeadline)})
                            </div>
                          ) : (
                            health.overdueStages.map(({ stage, daysOverdue }) => {
                              const stageOwner = getStaffById(
                                staffList,
                                stage.assigneeId
                              );
                              return (
                                <div
                                  key={stage.id}
                                  className="pb-1.5 border-b border-slate-100 last:border-b-0 last:pb-0"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium text-slate-900">
                                      Bước {stage.stepOrder}: {stage.title}
                                    </span>
                                    <span className="font-mono tabular-nums text-[11px] font-semibold text-red-700 shrink-0">
                                      -{daysOverdue}d
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-slate-500 mt-0.5">
                                    Hạn{' '}
                                    <span className="font-mono tabular-nums">
                                      {formatDateVN(stage.deadline)}
                                    </span>
                                    {stageOwner && ` · ${stageOwner.name}`}
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </td>

                      <td className="py-4 px-5 align-top whitespace-nowrap space-y-1.5">
                        <PaymentStatusText status={order.paymentStatus} />
                        <div>
                          <DocumentStatusText status={order.documentStatus} />
                        </div>
                      </td>

                      <td className="py-4 px-5 align-top whitespace-nowrap">
                        {assignee && (
                          <div className="flex items-center gap-2">
                            <Avatar
                              src={assignee.avatarUrl}
                              alt={assignee.name}
                              initials={assignee.initials}
                              size="sm"
                            />
                            <div>
                              <div className="font-medium text-slate-900">
                                {assignee.name}
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                                {assignee.phone}
                              </div>
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="py-4 px-5 align-top text-right whitespace-nowrap">
                        <div className="flex flex-col items-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPushModal(
                                buildOrderReminderDraft(
                                  order,
                                  primaryOverdue?.stage
                                )
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 transition-colors"
                          >
                            <Bell className="w-3 h-3" />
                            <span>Nhắc phụ trách</span>
                          </button>

                          {primaryOverdue && (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  onExtendStageDeadline(
                                    order.id,
                                    primaryOverdue.stage.id,
                                    3
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50"
                                title="Gia hạn thêm 3 ngày"
                              >
                                <CalendarPlus className="w-3 h-3" />
                                <span>+3 ngày</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onCompleteStage(
                                    order.id,
                                    primaryOverdue.stage.id
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                              >
                                <Check className="w-3 h-3" />
                                <span>Xong B{primaryOverdue.stage.stepOrder}</span>
                              </button>
                            </div>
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
    </div>
  );
};
