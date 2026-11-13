import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Bell,
  Download,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  DocumentStatus,
  Order,
  PaymentStatus,
  ProductCategory,
  PushDraftContext,
  StaffMember,
} from '../types/order';
import { PRODUCT_CATEGORIES } from '../data/seedData';
import {
  diffDaysFromToday,
  formatCurrencyVND,
  formatDateVN,
  getOrderHealth,
  getOrderTotal,
  getStaffById,
} from '../utils/orderMetrics';
import { buildOrderReminderDraft } from '../utils/pushNotifications';
import { Avatar } from './Avatar';
import {
  DocumentStatusText,
  PaymentStatusText,
  PriorityLabel,
} from './StatusIndicator';

interface OrdersTableViewProps {
  orders: Order[];
  staffList: StaffMember[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectOrder: (orderId: string) => void;
  onOpenNewOrder: () => void;
  onExportCSV: () => void;
  onOpenPushModal: (draft?: PushDraftContext) => void;
  initialPartnerFilter?: string;
  onClearPartnerFilter?: () => void;
}

type SegmentFilter = 'all' | 'overdue' | 'approaching' | 'active' | 'completed';
type SortKey = 'date_desc' | 'deadline_asc' | 'overdue_desc' | 'value_desc';

export const OrdersTableView: React.FC<OrdersTableViewProps> = ({
  orders,
  staffList,
  searchQuery,
  onSearchChange,
  onSelectOrder,
  onOpenNewOrder,
  onExportCSV,
  onOpenPushModal,
  initialPartnerFilter = '',
  onClearPartnerFilter,
}) => {
  const [segment, setSegment] = useState<SegmentFilter>('all');
  const [paymentFilter, setPaymentFilter] = useState<PaymentStatus | 'all'>('all');
  const [docFilter, setDocFilter] = useState<DocumentStatus | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | 'all'>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortKey>('overdue_desc');

  const ordersWithHealth = useMemo(
    () =>
      orders.map((order) => ({
        order,
        health: getOrderHealth(order),
        total: getOrderTotal(order),
      })),
    [orders]
  );

  const counts = useMemo(
    () => ({
      all: ordersWithHealth.length,
      overdue: ordersWithHealth.filter((i) => i.health.isOverdue).length,
      approaching: ordersWithHealth.filter(
        (i) => !i.health.isOverdue && i.health.approachingStages.length > 0
      ).length,
      active: ordersWithHealth.filter((i) => !i.health.isFullyCompleted).length,
      completed: ordersWithHealth.filter((i) => i.health.isFullyCompleted).length,
    }),
    [ordersWithHealth]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return ordersWithHealth
      .filter(({ order, health }) => {
        if (segment === 'overdue' && !health.isOverdue) return false;
        if (
          segment === 'approaching' &&
          (health.isOverdue || health.approachingStages.length === 0)
        )
          return false;
        if (segment === 'active' && health.isFullyCompleted) return false;
        if (segment === 'completed' && !health.isFullyCompleted) return false;

        if (paymentFilter !== 'all' && order.paymentStatus !== paymentFilter)
          return false;
        if (docFilter !== 'all' && order.documentStatus !== docFilter)
          return false;
        if (assigneeFilter !== 'all' && order.assigneeId !== assigneeFilter)
          return false;
        if (
          categoryFilter !== 'all' &&
          !order.items.some((item) => item.category === categoryFilter)
        )
          return false;

        if (
          initialPartnerFilter &&
          order.partnerName !== initialPartnerFilter
        ) {
          return false;
        }

        if (q) {
          const assigneeName =
            getStaffById(staffList, order.assigneeId)?.name.toLowerCase() ?? '';
          const haystack = [
            order.orderCode,
            order.partnerName,
            order.partnerCompany,
            order.contactName,
            order.contactPhone,
            order.contactEmail,
            assigneeName,
            ...order.items.map(
              (it) => `${it.sku} ${it.productName} ${it.category}`
            ),
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'overdue_desc') {
          if (b.health.maxDaysOverdue !== a.health.maxDaysOverdue) {
            return b.health.maxDaysOverdue - a.health.maxDaysOverdue;
          }
          return a.order.overallDeadline.localeCompare(b.order.overallDeadline);
        }
        if (sortBy === 'deadline_asc') {
          return a.order.overallDeadline.localeCompare(b.order.overallDeadline);
        }
        if (sortBy === 'value_desc') {
          return b.total - a.total;
        }
        return b.order.orderDate.localeCompare(a.order.orderDate);
      });
  }, [
    ordersWithHealth,
    segment,
    paymentFilter,
    docFilter,
    categoryFilter,
    assigneeFilter,
    initialPartnerFilter,
    searchQuery,
    staffList,
    sortBy,
  ]);

  const hasActiveFilters =
    segment !== 'all' ||
    paymentFilter !== 'all' ||
    docFilter !== 'all' ||
    categoryFilter !== 'all' ||
    assigneeFilter !== 'all' ||
    Boolean(initialPartnerFilter) ||
    searchQuery.trim() !== '';

  const resetAllFilters = () => {
    setSegment('all');
    setPaymentFilter('all');
    setDocFilter('all');
    setCategoryFilter('all');
    setAssigneeFilter('all');
    onSearchChange('');
    if (onClearPartnerFilter) onClearPartnerFilter();
  };

  return (
    <div className="space-y-4">
      {/* Segmented Status Controls & Mobile Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/60 rounded-lg">
          {(
            [
              { id: 'all', label: 'Tất cả', count: counts.all },
              { id: 'overdue', label: 'Trễ hạn', count: counts.overdue },
              { id: 'approaching', label: 'Sắp đến hạn', count: counts.approaching },
              { id: 'active', label: 'Đang xử lý', count: counts.active },
              { id: 'completed', label: 'Hoàn tất', count: counts.completed },
            ] as { id: SegmentFilter; label: string; count: number }[]
          ).map((tab) => {
            const active = segment === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSegment(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    tab.id === 'overdue' && tab.count > 0
                      ? 'text-red-600 font-semibold'
                      : 'text-slate-400'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 md:hidden">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Tìm mã đơn, đối tác, SKU..."
              className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-slate-200 rounded-md text-slate-900"
            />
          </div>

          <button
            type="button"
            onClick={onExportCSV}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Xuất CSV</span>
          </button>
        </div>
      </div>

      {/* Attribute Filter Row */}
      <div className="bg-white border border-slate-200/90 rounded-lg p-3 flex flex-wrap items-center gap-2.5">
        <select
          aria-label="Lọc trạng thái thanh toán"
          value={paymentFilter}
          onChange={(e) =>
            setPaymentFilter(e.target.value as PaymentStatus | 'all')
          }
          className="h-8 px-2.5 text-xs bg-slate-50/80 border border-slate-200 rounded text-slate-700 focus:outline-none focus:border-blue-600"
        >
          <option value="all">Thanh toán: Tất cả</option>
          <option value="Chưa thanh toán">Chưa thanh toán</option>
          <option value="Thanh toán một phần">Thanh toán một phần</option>
          <option value="Đã thanh toán">Đã thanh toán</option>
          <option value="Quá hạn thanh toán">Quá hạn thanh toán</option>
        </select>

        <select
          aria-label="Lọc trạng thái hồ sơ"
          value={docFilter}
          onChange={(e) => setDocFilter(e.target.value as DocumentStatus | 'all')}
          className="h-8 px-2.5 text-xs bg-slate-50/80 border border-slate-200 rounded text-slate-700 focus:outline-none focus:border-blue-600"
        >
          <option value="all">Hồ sơ: Tất cả</option>
          <option value="Chờ tiếp nhận">Chờ tiếp nhận</option>
          <option value="Đang kiểm duyệt">Đang kiểm duyệt</option>
          <option value="Thiếu chứng từ">Thiếu chứng từ</option>
          <option value="Đã hoàn tất">Đã hoàn tất</option>
          <option value="Đã lưu trữ">Đã lưu trữ</option>
        </select>

        <select
          aria-label="Lọc danh mục sản phẩm"
          value={categoryFilter}
          onChange={(e) =>
            setCategoryFilter(e.target.value as ProductCategory | 'all')
          }
          className="h-8 px-2.5 text-xs bg-slate-50/80 border border-slate-200 rounded text-slate-700 focus:outline-none focus:border-blue-600"
        >
          <option value="all">Danh mục: Tất cả</option>
          {PRODUCT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc người phụ trách"
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className="h-8 px-2.5 text-xs bg-slate-50/80 border border-slate-200 rounded text-slate-700 focus:outline-none focus:border-blue-600"
        >
          <option value="all">Phụ trách: Tất cả</option>
          {staffList.map((staff) => (
            <option key={staff.id} value={staff.id}>
              {staff.name}
            </option>
          ))}
        </select>

        <div className="ml-auto flex items-center gap-2.5">
          {initialPartnerFilter && (
            <button
              type="button"
              onClick={onClearPartnerFilter}
              className="inline-flex items-center gap-1 h-8 px-2.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded"
            >
              <span>{initialPartnerFilter}</span>
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="h-8 px-2 text-xs font-medium text-slate-500 hover:text-slate-900 underline underline-offset-2"
            >
              Xóa lọc
            </button>
          )}

          <div className="flex items-center gap-1.5 border-l border-slate-200 pl-2.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <select
              aria-label="Sắp xếp đơn hàng"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="h-8 px-2 text-xs bg-white border border-slate-200 rounded text-slate-700 focus:outline-none focus:border-blue-600"
            >
              <option value="overdue_desc">Ưu tiên trễ hạn</option>
              <option value="deadline_asc">Deadline gần nhất</option>
              <option value="date_desc">Ngày tạo mới nhất</option>
              <option value="value_desc">Giá trị cao nhất</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main High-Density Orders Table */}
      <div className="bg-white border border-slate-200/90 rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-slate-900">
              Không có đơn hàng nào khớp với bộ lọc hiện tại
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Thử thay đổi từ khóa tìm kiếm, đặt lại bộ lọc hoặc tạo đơn hàng mới.
            </p>
            <div className="mt-4 flex items-center justify-center gap-3">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
                >
                  Đặt lại bộ lọc
                </button>
              )}
              <button
                type="button"
                onClick={onOpenNewOrder}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tạo đơn hàng mới</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-5 whitespace-nowrap">Mã đơn & Ngày</th>
                  <th className="py-3 px-5 whitespace-nowrap">Đối tác & Liên hệ</th>
                  <th className="py-3 px-5 whitespace-nowrap">Chi tiết mã hàng</th>
                  <th className="py-3 px-5 whitespace-nowrap text-right">Giá trị & Thanh toán</th>
                  <th className="py-3 px-5 whitespace-nowrap">Hồ sơ</th>
                  <th className="py-3 px-5 whitespace-nowrap">Tiến độ & Deadline</th>
                  <th className="py-3 px-5 whitespace-nowrap">Phụ trách</th>
                  <th className="py-3 px-5 whitespace-nowrap text-right">Nhắc việc</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map(({ order, health, total }) => {
                  const assignee = getStaffById(staffList, order.assigneeId);
                  const receivedDocs = order.documents.filter((d) => d.received).length;
                  const overallDiff = diffDaysFromToday(order.overallDeadline);

                  return (
                    <tr
                      key={order.id}
                      onClick={() => onSelectOrder(order.id)}
                      className="hover:bg-slate-50/80 cursor-pointer transition-colors group"
                    >
                      {/* Mã đơn & Ngày */}
                      <td className="py-3.5 px-5 align-middle whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-blue-700">
                            {order.orderCode}
                          </span>
                          <PriorityLabel priority={order.priority} />
                        </div>
                        <div className="font-mono tabular-nums text-[11px] text-slate-400 mt-0.5">
                          {formatDateVN(order.orderDate)}
                        </div>
                      </td>

                      {/* Đối tác & Liên hệ */}
                      <td className="py-3.5 px-5 align-middle min-w-[180px]">
                        <div className="font-medium text-slate-900">
                          {order.partnerName}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {order.contactName} ·{' '}
                          <span className="font-mono tabular-nums">
                            {order.contactPhone}
                          </span>
                        </div>
                      </td>

                      {/* Chi tiết mã hàng */}
                      <td className="py-3.5 px-5 align-middle min-w-[200px]">
                        <div className="font-mono text-slate-800 font-medium">
                          {order.items[0]?.sku}
                          {order.items.length > 1 && (
                            <span className="font-sans text-[11px] text-slate-400 ml-1">
                              +{order.items.length - 1} mã
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[210px] mt-0.5">
                          {order.items[0]?.productName}
                        </div>
                      </td>

                      {/* Giá trị & Thanh toán */}
                      <td className="py-3.5 px-5 align-middle text-right whitespace-nowrap">
                        <div className="font-mono tabular-nums font-semibold text-slate-900">
                          {formatCurrencyVND(total)}
                        </div>
                        <div className="mt-0.5 flex justify-end">
                          <PaymentStatusText status={order.paymentStatus} />
                        </div>
                      </td>

                      {/* Hồ sơ */}
                      <td className="py-3.5 px-5 align-middle whitespace-nowrap">
                        <DocumentStatusText status={order.documentStatus} />
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                          {receivedDocs}/{order.documents.length} chứng từ
                        </div>
                      </td>

                      {/* Tiến độ hạng mục & Deadline */}
                      <td className="py-3.5 px-5 align-middle min-w-[190px]">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-mono tabular-nums font-medium text-slate-700">
                            {health.completedStages}/{health.totalStages} bước
                          </span>
                          {health.isOverdue ? (
                            <span className="font-semibold text-red-700 tabular-nums">
                              Trễ {health.maxDaysOverdue} ngày
                            </span>
                          ) : health.isFullyCompleted ? (
                            <span className="font-medium text-emerald-700">
                              Hoàn thành
                            </span>
                          ) : overallDiff <= 2 ? (
                            <span className="font-semibold text-amber-700 tabular-nums">
                              {overallDiff === 0
                                ? 'Hạn hôm nay'
                                : `Còn ${overallDiff} ngày`}
                            </span>
                          ) : (
                            <span className="font-mono tabular-nums text-slate-400">
                              {formatDateVN(order.overallDeadline)}
                            </span>
                          )}
                        </div>

                        <div className="mt-1.5 h-1.5 w-full bg-slate-100 rounded-sm overflow-hidden">
                          <div
                            style={{ width: `${health.progressPercent}%` }}
                            className={`h-full ${
                              health.isOverdue
                                ? 'bg-red-600'
                                : health.isFullyCompleted
                                ? 'bg-emerald-600'
                                : 'bg-blue-600'
                            }`}
                          />
                        </div>
                      </td>

                      {/* Người phụ trách */}
                      <td className="py-3.5 px-5 align-middle whitespace-nowrap">
                        {assignee && (
                          <div className="flex items-center gap-2">
                            <Avatar
                              src={assignee.avatarUrl}
                              alt={assignee.name}
                              initials={assignee.initials}
                              size="sm"
                            />
                            <span className="font-medium text-slate-800">
                              {assignee.name}
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Push Notification Trigger */}
                      <td
                        className="py-3.5 px-5 align-middle text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onOpenPushModal(buildOrderReminderDraft(order))
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded border border-transparent hover:border-blue-200 transition-colors"
                          title="Push thông báo nhắc việc đơn này"
                        >
                          <Bell className="w-3.5 h-3.5" />
                          <span>Push</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
