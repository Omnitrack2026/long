import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Building2,
  Calendar,
  Check,
  Copy,
  Mail,
  MapPin,
  Phone,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  DocumentStatus,
  Order,
  OrderPriority,
  PaymentStatus,
  PushDraftContext,
  StaffMember,
  StageStatus,
} from '../types/order';
import {
  diffDaysFromToday,
  formatCurrencyVND,
  formatDateVN,
  getOrderHealth,
  getOrderTotal,
  getStaffById,
  getTodayISO,
} from '../utils/orderMetrics';
import { buildOrderReminderDraft } from '../utils/pushNotifications';
import { Avatar } from './Avatar';
import {
  DocumentStatusText,
  PaymentStatusText,
  PriorityLabel,
} from './StatusIndicator';

interface OrderDetailDrawerProps {
  order: Order;
  staffList: StaffMember[];
  onClose: () => void;
  onUpdateOrder: (updated: Order) => void;
  onDeleteOrder: (orderId: string) => void;
  onOpenPushModal: (draft: PushDraftContext) => void;
}

type DetailTab = 'stages' | 'items' | 'docs';

export const OrderDetailDrawer: React.FC<OrderDetailDrawerProps> = ({
  order,
  staffList,
  onClose,
  onUpdateOrder,
  onDeleteOrder,
  onOpenPushModal,
}) => {
  const [activeTab, setActiveTab] = useState<DetailTab>('stages');
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [newDocName, setNewDocName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const health = getOrderHealth(order);
  const totalAmount = getOrderTotal(order);
  const assignee = getStaffById(staffList, order.assigneeId);

  const handleCopy = (val: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedText(val);
    setTimeout(() => setCopiedText(null), 1500);
  };

  const handleStageUpdate = (
    stageId: string,
    patch: Partial<Order['stages'][number]>
  ) => {
    const updatedStages = order.stages.map((s) => {
      if (s.id !== stageId) return s;
      const next = { ...s, ...patch };
      if (patch.status === 'Hoàn thành' && !next.completedDate) {
        next.completedDate = getTodayISO();
      } else if (patch.status && patch.status !== 'Hoàn thành') {
        next.completedDate = undefined;
      }
      return next;
    });
    onUpdateOrder({ ...order, stages: updatedStages });
  };

  const handleToggleDocument = (docId: string) => {
    const today = getTodayISO();
    const updatedDocs = order.documents.map((doc) =>
      doc.id === docId
        ? {
            ...doc,
            received: !doc.received,
            updatedAt: !doc.received ? today : undefined,
          }
        : doc
    );
    const allReceived = updatedDocs.every((d) => d.received);
    const nextDocStatus: DocumentStatus = allReceived
      ? 'Đã hoàn tất'
      : order.documentStatus === 'Đã hoàn tất'
      ? 'Đang kiểm duyệt'
      : order.documentStatus;

    onUpdateOrder({
      ...order,
      documents: updatedDocs,
      documentStatus: nextDocStatus,
    });
  };

  const handleAddDocumentItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDocName.trim()) return;
    const updatedDocs = [
      ...order.documents,
      {
        id: `doc-${Date.now()}`,
        name: newDocName.trim(),
        required: true,
        received: false,
      },
    ];
    onUpdateOrder({ ...order, documents: updatedDocs });
    setNewDocName('');
  };

  const handleMarkPaidFull = () => {
    onUpdateOrder({
      ...order,
      paymentStatus: 'Đã thanh toán',
      paidAmount: totalAmount,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-3xl bg-white h-full border-l border-slate-200 flex flex-col overflow-hidden">
        {/* Clean Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-bold font-mono text-slate-900">
                {order.orderCode}
              </h2>
              <span className="text-slate-300">·</span>
              <span className="text-sm font-semibold text-slate-800">
                {order.partnerName}
              </span>
              <PriorityLabel priority={order.priority} />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1 tabular-nums">
              <span>Ngày đặt {formatDateVN(order.orderDate)}</span>
              <span aria-hidden="true">·</span>
              <span>Hạn tổng {formatDateVN(order.overallDeadline)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-medium text-slate-800">
                {formatCurrencyVND(totalAmount)}
              </span>
              {health.isOverdue && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Trễ {health.maxDaysOverdue} ngày
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenPushModal(buildOrderReminderDraft(order))}
              className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Push nhắc team</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
              aria-label="Đóng chi tiết đơn hàng"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Clean Segmented Tabs inside Drawer */}
        <div className="px-6 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-4 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/60 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('stages')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'stages'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tiến độ & Deadline ({health.completedStages}/{health.totalStages})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('items')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'items'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mã hàng & Thanh toán ({order.items.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('docs')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'docs'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Hồ sơ & Đối tác
            </button>
          </div>

          {assignee && (
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-600">
              <Avatar
                src={assignee.avatarUrl}
                alt={assignee.name}
                initials={assignee.initials}
                size="sm"
              />
              <span className="font-medium text-slate-800">{assignee.name}</span>
            </div>
          )}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* TAB 1: WORKFLOW STAGES & DEADLINES */}
          {activeTab === 'stages' && (
            <div className="space-y-5">
              {/* Quick Admin Controls */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-5 border-b border-slate-100">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Phụ trách chính
                  </label>
                  <select
                    value={order.assigneeId}
                    onChange={(e) =>
                      onUpdateOrder({ ...order, assigneeId: e.target.value })
                    }
                    className="w-full h-8 px-2 text-xs bg-white border border-slate-200 rounded text-slate-800"
                  >
                    {staffList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Mức ưu tiên
                  </label>
                  <select
                    value={order.priority}
                    onChange={(e) =>
                      onUpdateOrder({
                        ...order,
                        priority: e.target.value as OrderPriority,
                      })
                    }
                    className="w-full h-8 px-2 text-xs bg-white border border-slate-200 rounded text-slate-800"
                  >
                    <option value="Bình thường">Bình thường</option>
                    <option value="Ưu tiên">Ưu tiên</option>
                    <option value="Khẩn cấp">Khẩn cấp</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Ngày đặt hàng
                  </label>
                  <input
                    type="date"
                    value={order.orderDate}
                    onChange={(e) =>
                      onUpdateOrder({ ...order, orderDate: e.target.value })
                    }
                    className="w-full h-8 px-2 text-xs font-mono bg-white border border-slate-200 rounded text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Deadline tổng
                  </label>
                  <input
                    type="date"
                    value={order.overallDeadline}
                    onChange={(e) =>
                      onUpdateOrder({
                        ...order,
                        overallDeadline: e.target.value,
                      })
                    }
                    className="w-full h-8 px-2 text-xs font-mono bg-white border border-slate-200 rounded text-slate-800"
                  />
                </div>
              </div>

              {/* Stages List */}
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                {order.stages.map((stage) => {
                  const diff = diffDaysFromToday(stage.deadline);
                  const isDone = stage.status === 'Hoàn thành';
                  const isStageOverdue = !isDone && diff < 0;
                  const isApproaching = !isDone && diff >= 0 && diff <= 2;

                  return (
                    <div
                      key={stage.id}
                      className={`p-4 space-y-3 ${
                        isStageOverdue ? 'bg-red-50/35' : 'bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-6 rounded text-[11px] font-mono font-semibold flex items-center justify-center shrink-0 ${
                              isDone
                                ? 'bg-emerald-600 text-white'
                                : isStageOverdue
                                ? 'bg-red-600 text-white'
                                : 'bg-slate-100 text-slate-700 border border-slate-200'
                            }`}
                          >
                            {isDone ? '✓' : stage.stepOrder}
                          </span>
                          <div>
                            <div className="text-xs font-semibold text-slate-900">
                              {stage.title}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {stage.department}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {isStageOverdue && (
                            <span className="text-[11px] font-semibold text-red-700 tabular-nums">
                              Trễ {Math.abs(diff)} ngày
                            </span>
                          )}
                          {isApproaching && (
                            <span className="text-[11px] font-semibold text-amber-700 tabular-nums">
                              {diff === 0 ? 'Hạn hôm nay' : `Còn ${diff} ngày`}
                            </span>
                          )}
                          {isDone && stage.completedDate && (
                            <span className="text-[11px] text-emerald-700 font-mono tabular-nums">
                              Xong {formatDateVN(stage.completedDate)}
                            </span>
                          )}

                          {!isDone && (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenPushModal(
                                  buildOrderReminderDraft(order, stage)
                                )
                              }
                              className="inline-flex items-center gap-1 h-7 px-2 text-[11px] font-medium text-blue-700 bg-blue-50/80 border border-blue-200 rounded hover:bg-blue-100"
                              title="Push nhắc người phụ trách bước này"
                            >
                              <Bell className="w-3 h-3" />
                              <span>Nhắc</span>
                            </button>
                          )}

                          <select
                            aria-label={`Trạng thái ${stage.title}`}
                            value={stage.status}
                            onChange={(e) =>
                              handleStageUpdate(stage.id, {
                                status: e.target.value as StageStatus,
                              })
                            }
                            className={`h-7 px-2 text-xs font-medium rounded border focus:outline-none ${
                              isDone
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                : isStageOverdue
                                ? 'bg-red-50 border-red-200 text-red-800'
                                : 'bg-white border-slate-200 text-slate-800'
                            }`}
                          >
                            <option value="Chưa bắt đầu">Chưa bắt đầu</option>
                            <option value="Đang xử lý">Đang xử lý</option>
                            <option value="Hoàn thành">Hoàn thành</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pl-8">
                        <div>
                          <label className="flex items-center gap-1 text-[10px] text-slate-500 mb-0.5">
                            <Calendar className="w-3 h-3" />
                            <span>Deadline hạng mục</span>
                          </label>
                          <input
                            type="date"
                            value={stage.deadline}
                            onChange={(e) =>
                              handleStageUpdate(stage.id, {
                                deadline: e.target.value,
                              })
                            }
                            className="w-full h-7 px-2 text-xs font-mono bg-white border border-slate-200 rounded text-slate-800"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] text-slate-500 mb-0.5">
                            Phụ trách bước này
                          </label>
                          <select
                            value={stage.assigneeId}
                            onChange={(e) =>
                              handleStageUpdate(stage.id, {
                                assigneeId: e.target.value,
                              })
                            }
                            className="w-full h-7 px-2 text-xs bg-white border border-slate-200 rounded text-slate-800"
                          >
                            {staffList.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] text-slate-500 mb-0.5">
                            Ghi chú xử lý
                          </label>
                          <input
                            type="text"
                            value={stage.note ?? ''}
                            onChange={(e) =>
                              handleStageUpdate(stage.id, {
                                note: e.target.value,
                              })
                            }
                            placeholder="Thêm ghi chú..."
                            className="w-full h-7 px-2 text-xs bg-white border border-slate-200 rounded text-slate-800 placeholder:text-slate-400"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Ghi chú điều hành đơn hàng
                </label>
                <textarea
                  rows={2}
                  value={order.notes}
                  onChange={(e) =>
                    onUpdateOrder({ ...order, notes: e.target.value })
                  }
                  placeholder="Ghi chú nội bộ..."
                  className="w-full p-3 text-xs bg-white border border-slate-200 rounded-md text-slate-800"
                />
              </div>
            </div>
          )}

          {/* TAB 2: LINE ITEMS & PAYMENT */}
          {activeTab === 'items' && (
            <div className="space-y-6">
              <div className="border border-slate-200 rounded-lg overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                      <th className="py-2.5 px-4 whitespace-nowrap">Mã SKU</th>
                      <th className="py-2.5 px-4">Sản phẩm & Danh mục</th>
                      <th className="py-2.5 px-4 text-right whitespace-nowrap">SL</th>
                      <th className="py-2.5 px-4 text-right whitespace-nowrap">Đơn giá</th>
                      <th className="py-2.5 px-4 text-right whitespace-nowrap">Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {order.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3 px-4 font-mono font-medium text-slate-800 whitespace-nowrap">
                          {item.sku}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">
                            {item.productName}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {item.category}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {formatCurrencyVND(item.unitPrice)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                          {formatCurrencyVND(item.quantity * item.unitPrice)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 border-t border-slate-200">
                      <td
                        colSpan={4}
                        className="py-3 px-4 text-right font-semibold text-slate-700"
                      >
                        Tổng giá trị đơn hàng:
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900 text-sm whitespace-nowrap">
                        {formatCurrencyVND(totalAmount)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Payment Control Box */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-semibold text-slate-800">
                      Trạng thái thanh toán:
                    </span>
                    <PaymentStatusText status={order.paymentStatus} />
                  </div>
                  {order.paidAmount < totalAmount && (
                    <button
                      type="button"
                      onClick={handleMarkPaidFull}
                      className="px-3 py-1.5 text-xs font-medium text-emerald-700 bg-white border border-emerald-200 rounded hover:bg-emerald-50"
                    >
                      Đánh dấu đã thu đủ 100%
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      Trạng thái thanh toán
                    </label>
                    <select
                      value={order.paymentStatus}
                      onChange={(e) =>
                        onUpdateOrder({
                          ...order,
                          paymentStatus: e.target.value as PaymentStatus,
                        })
                      }
                      className="w-full h-8 px-2 text-xs bg-white border border-slate-200 rounded text-slate-800"
                    >
                      <option value="Chưa thanh toán">Chưa thanh toán</option>
                      <option value="Thanh toán một phần">Thanh toán một phần</option>
                      <option value="Đã thanh toán">Đã thanh toán</option>
                      <option value="Quá hạn thanh toán">Quá hạn thanh toán</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      Số tiền đã thu (VND)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={totalAmount}
                      step={500000}
                      value={order.paidAmount}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        const nextPayStatus: PaymentStatus =
                          val >= totalAmount
                            ? 'Đã thanh toán'
                            : val > 0
                            ? 'Thanh toán một phần'
                            : 'Chưa thanh toán';
                        onUpdateOrder({
                          ...order,
                          paidAmount: val,
                          paymentStatus: nextPayStatus,
                        });
                      }}
                      className="w-full h-8 px-2.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      Hạn thanh toán
                    </label>
                    <input
                      type="date"
                      value={order.paymentDueDate}
                      onChange={(e) =>
                        onUpdateOrder({
                          ...order,
                          paymentDueDate: e.target.value,
                        })
                      }
                      className="w-full h-8 px-2 text-xs font-mono bg-white border border-slate-200 rounded text-slate-800"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200">
                  <span className="text-slate-500">Số tiền còn phải thu:</span>
                  <span
                    className={`font-mono tabular-nums font-bold text-sm ${
                      health.remainingPayment > 0
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                    }`}
                  >
                    {formatCurrencyVND(health.remainingPayment)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: DOCUMENTS & PARTNER CONTACT */}
          {activeTab === 'docs' && (
            <div className="space-y-6">
              {/* Partner Card */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                <div className="text-xs font-semibold text-slate-500">
                  Thông tin đối tác & Đầu mối liên hệ
                </div>
                <div className="text-sm font-semibold text-slate-900">
                  {order.partnerCompany}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 pt-1">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>MST:</span>
                    <span className="font-mono text-slate-800">
                      {order.partnerTaxCode}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-medium text-slate-800">
                      {order.contactName}
                    </span>
                    <span className="font-mono tabular-nums text-slate-800">
                      {order.contactPhone}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(order.contactPhone)}
                      className="text-slate-400 hover:text-blue-700 p-0.5"
                      title="Sao chép SĐT"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    {copiedText === order.contactPhone && (
                      <span className="text-[10px] text-emerald-700 font-medium">
                        Đã chép
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="text-slate-800">{order.contactEmail}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span>{order.shippingAddress}</span>
                  </div>
                </div>
              </div>

              {/* Documents Checklist */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Trạng thái hồ sơ & Chứng từ
                    </h3>
                    <DocumentStatusText status={order.documentStatus} />
                  </div>

                  <select
                    aria-label="Cập nhật trạng thái hồ sơ"
                    value={order.documentStatus}
                    onChange={(e) =>
                      onUpdateOrder({
                        ...order,
                        documentStatus: e.target.value as DocumentStatus,
                      })
                    }
                    className="h-8 px-2.5 text-xs bg-white border border-slate-200 rounded text-slate-800"
                  >
                    <option value="Chờ tiếp nhận">Chờ tiếp nhận</option>
                    <option value="Đang kiểm duyệt">Đang kiểm duyệt</option>
                    <option value="Thiếu chứng từ">Thiếu chứng từ</option>
                    <option value="Đã hoàn tất">Đã hoàn tất</option>
                    <option value="Đã lưu trữ">Đã lưu trữ</option>
                  </select>
                </div>

                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                  {order.documents.map((doc) => (
                    <label
                      key={doc.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 cursor-pointer text-xs"
                    >
                      <span className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={doc.received}
                          onChange={() => handleToggleDocument(doc.id)}
                          className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                        />
                        <span
                          className={
                            doc.received
                              ? 'text-slate-900 font-medium'
                              : 'text-slate-700'
                          }
                        >
                          {doc.name}
                        </span>
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400">
                        {doc.received
                          ? doc.updatedAt
                            ? `Đã nhận ${formatDateVN(doc.updatedAt)}`
                            : 'Đã đủ'
                          : 'Chưa có'}
                      </span>
                    </label>
                  ))}
                </div>

                <form
                  onSubmit={handleAddDocumentItem}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={newDocName}
                    onChange={(e) => setNewDocName(e.target.value)}
                    placeholder="Thêm đầu mục chứng từ cần kiểm tra..."
                    className="flex-1 h-8 px-3 text-xs bg-white border border-slate-200 rounded text-slate-900 placeholder:text-slate-400"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 h-8 px-3 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded hover:bg-slate-200 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm</span>
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between shrink-0">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:text-red-800"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa đơn hàng</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-red-700 font-medium">
                Xác nhận xóa đơn {order.orderCode}?
              </span>
              <button
                type="button"
                onClick={() => onDeleteOrder(order.id)}
                className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 rounded hover:bg-red-700"
              >
                Xóa ngay
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-2.5 py-1 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded"
              >
                Hủy
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800"
          >
            Đóng & Lưu tự động
          </button>
        </div>
      </div>
    </div>
  );
};
