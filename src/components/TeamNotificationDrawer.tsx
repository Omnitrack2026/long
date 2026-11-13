import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  CheckCheck,
  Copy,
  Send,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  NotificationSettings,
  NotificationUrgency,
  Order,
  PushDraftContext,
  StaffMember,
  TeamNotification,
} from '../types/order';
import {
  formatDateVN,
  getOrderHealth,
  getStaffById,
} from '../utils/orderMetrics';
import {
  buildOrderReminderDraft,
  formatTimeVN,
  getBrowserPermission,
  isBrowserPushSupported,
  requestBrowserPermission,
} from '../utils/pushNotifications';
import { Avatar } from './Avatar';

interface TeamNotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  orders: Order[];
  staffList: StaffMember[];
  notifications: TeamNotification[];
  settings: NotificationSettings;
  initialDraft?: PushDraftContext | null;
  onSendNotification: (payload: {
    recipientIds: string[];
    orderId?: string;
    stageId?: string;
    urgency: NotificationUrgency;
    title: string;
    message: string;
  }) => void;
  onBatchPushOverdue: () => void;
  onToggleAcknowledge: (notificationId: string, staffId: string) => void;
  onUpdateSettings: (next: NotificationSettings) => void;
  onSelectOrder: (orderId: string) => void;
}

type DrawerTab = 'compose' | 'auto' | 'history';

export const TeamNotificationDrawer: React.FC<TeamNotificationDrawerProps> = ({
  isOpen,
  onClose,
  orders,
  staffList,
  notifications,
  settings,
  initialDraft,
  onSendNotification,
  onBatchPushOverdue,
  onToggleAcknowledge,
  onUpdateSettings,
  onSelectOrder,
}) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>('compose');
  const [recipientIds, setRecipientIds] = useState<string[]>([
    staffList[1]?.id ?? 'staff-2',
  ]);
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [selectedStageId, setSelectedStageId] = useState<string>('');
  const [urgency, setUrgency] = useState<NotificationUrgency>('Ưu tiên');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [permissionState, setPermissionState] = useState(getBrowserPermission);

  useEffect(() => {
    if (!isOpen) return;
    setPermissionState(getBrowserPermission());

    if (initialDraft) {
      setActiveTab('compose');
      setRecipientIds(
        initialDraft.recipientIds && initialDraft.recipientIds.length > 0
          ? initialDraft.recipientIds
          : [staffList[0]?.id ?? 'staff-1']
      );
      setSelectedOrderId(initialDraft.orderId ?? '');
      setSelectedStageId(initialDraft.stageId ?? '');
      setUrgency(initialDraft.urgency ?? 'Ưu tiên');
      setTitle(initialDraft.title ?? '');
      setMessage(initialDraft.message ?? '');
    }
  }, [isOpen, initialDraft, staffList]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId),
    [orders, selectedOrderId]
  );

  // Compute pending overdue & due-soon stage items for the Auto-Push Queue
  const autoSuggestions = useMemo(() => {
    const list: {
      order: Order;
      stageId: string;
      stepOrder: number;
      stageTitle: string;
      deadline: string;
      daysOverdue: number;
      daysLeft?: number;
      assigneeId: string;
    }[] = [];

    orders.forEach((order) => {
      const health = getOrderHealth(order);
      health.overdueStages.forEach(({ stage, daysOverdue }) => {
        list.push({
          order,
          stageId: stage.id,
          stepOrder: stage.stepOrder,
          stageTitle: stage.title,
          deadline: stage.deadline,
          daysOverdue,
          assigneeId: stage.assigneeId,
        });
      });
      health.approachingStages.forEach(({ stage, daysLeft }) => {
        list.push({
          order,
          stageId: stage.id,
          stepOrder: stage.stepOrder,
          stageTitle: stage.title,
          deadline: stage.deadline,
          daysOverdue: 0,
          daysLeft,
          assigneeId: stage.assigneeId,
        });
      });
    });

    return list.sort((a, b) => b.daysOverdue - a.daysOverdue);
  }, [orders]);

  const unacknowledgedCount = useMemo(
    () => notifications.filter((n) => n.acknowledgedBy.length === 0).length,
    [notifications]
  );

  if (!isOpen) return null;

  const toggleRecipient = (id: string) => {
    setRecipientIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const selectAllRecipients = () => {
    setRecipientIds(staffList.map((s) => s.id));
  };

  const handlePickOrder = (ordId: string) => {
    setSelectedOrderId(ordId);
    const ord = orders.find((o) => o.id === ordId);
    if (!ord) {
      setSelectedStageId('');
      return;
    }
    const draft = buildOrderReminderDraft(ord);
    setSelectedStageId(draft.stageId ?? '');
    if (draft.recipientIds) setRecipientIds(draft.recipientIds);
    if (draft.urgency) setUrgency(draft.urgency);
    if (draft.title) setTitle(draft.title);
    if (draft.message) setMessage(draft.message);
  };

  const handlePickStage = (stgId: string) => {
    setSelectedStageId(stgId);
    if (!selectedOrder) return;
    const stg = selectedOrder.stages.find((s) => s.id === stgId);
    if (!stg) return;
    const draft = buildOrderReminderDraft(selectedOrder, stg);
    if (draft.recipientIds) setRecipientIds(draft.recipientIds);
    if (draft.urgency) setUrgency(draft.urgency);
    if (draft.title) setTitle(draft.title);
    if (draft.message) setMessage(draft.message);
  };

  const handleEnableBrowserPush = async () => {
    const res = await requestBrowserPermission();
    setPermissionState(res);
    if (res === 'granted') {
      onUpdateSettings({ ...settings, browserPushEnabled: true });
    }
  };

  const handleSubmitCompose = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim() || recipientIds.length === 0) return;

    onSendNotification({
      recipientIds,
      orderId: selectedOrderId || undefined,
      stageId: selectedStageId || undefined,
      urgency,
      title: title.trim(),
      message: message.trim(),
    });

    setTitle('');
    setMessage('');
    setSelectedOrderId('');
    setSelectedStageId('');
    setActiveTab('history');
  };

  const handleCopyForZalo = () => {
    const names = recipientIds
      .map((id) => getStaffById(staffList, id)?.name)
      .filter(Boolean)
      .join(', ');
    const text = `[${urgency.toUpperCase()}] Gửi: ${names}\n${title}\n${message}`;
    navigator.clipboard?.writeText(text);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-2xl bg-white h-full border-l border-slate-200 flex flex-col overflow-hidden">
        {/* Clean Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Trung tâm Push thông báo Team
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Gửi cảnh báo deadline trực tiếp đến người phụ trách qua Web Push & Bảng tin vận hành
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
            aria-label="Đóng trung tâm thông báo"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Browser Push Status Strip */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs">
            <BellRing
              className={`w-4 h-4 shrink-0 ${
                permissionState === 'granted' && settings.browserPushEnabled
                  ? 'text-emerald-600'
                  : 'text-slate-500'
              }`}
            />
            {permissionState === 'unsupported' ? (
              <span className="text-slate-600">
                Trình duyệt không hỗ trợ Web Push — thông báo sẽ ghi nhận trong hệ thống.
              </span>
            ) : permissionState === 'granted' ? (
              <span className="text-slate-700">
                Web Push trình duyệt:{' '}
                <strong className="font-semibold text-emerald-700">
                  {settings.browserPushEnabled ? 'Đang bật' : 'Đang tạm tắt'}
                </strong>
              </span>
            ) : permissionState === 'denied' ? (
              <span className="text-amber-700">
                Quyền thông báo trình duyệt đang bị chặn — thông báo vẫn hiển thị trong ứng dụng.
              </span>
            ) : (
              <span className="text-slate-700">
                Bật thông báo đẩy trình duyệt để nhận cảnh báo ngay cả khi thu nhỏ tab.
              </span>
            )}
          </div>

          {permissionState === 'default' && isBrowserPushSupported() && (
            <button
              type="button"
              onClick={handleEnableBrowserPush}
              className="px-3 py-1 text-xs font-semibold text-white bg-slate-900 rounded hover:bg-slate-800 whitespace-nowrap"
            >
              Cho phép Web Push
            </button>
          )}
          {permissionState === 'granted' && (
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  browserPushEnabled: !settings.browserPushEnabled,
                })
              }
              className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 whitespace-nowrap"
            >
              {settings.browserPushEnabled ? 'Tạm tắt Push' : 'Bật lại Push'}
            </button>
          )}
        </div>

        {/* Segmented Sub-Navigation */}
        <div className="px-6 pt-4 pb-2 border-b border-slate-200 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('compose')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'compose'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Soạn & Gửi Push
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('auto')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === 'auto'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Đề xuất nhắc việc</span>
              <span className="font-mono tabular-nums text-[11px] text-red-600 font-semibold">
                {autoSuggestions.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === 'history'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Lịch sử & Quy tắc</span>
              <span className="font-mono tabular-nums text-[11px] text-slate-500">
                {notifications.length}
                {unacknowledgedCount > 0 ? ` · ${unacknowledgedCount} chờ` : ''}
              </span>
            </button>
          </div>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* TAB 1: COMPOSE PUSH */}
          {activeTab === 'compose' && (
            <form onSubmit={handleSubmitCompose} className="space-y-5">
              {/* Recipients */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Người nhận thông báo
                  </label>
                  <button
                    type="button"
                    onClick={selectAllRecipients}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Chọn cả team ({staffList.length})</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {staffList.map((member) => {
                    const selected = recipientIds.includes(member.id);
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => toggleRecipient(member.id)}
                        className={`p-3 rounded-md border text-left transition-colors flex items-center gap-2.5 ${
                          selected
                            ? 'border-blue-600 bg-blue-50/60'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <Avatar
                          src={member.avatarUrl}
                          alt={member.name}
                          initials={member.initials}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {member.name}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {member.department}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Order & Stage Quick Link */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Gắn với đơn hàng (tùy chọn)
                  </label>
                  <select
                    value={selectedOrderId}
                    onChange={(e) => handlePickOrder(e.target.value)}
                    className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                  >
                    <option value="">-- Thông báo chung cho Team --</option>
                    {orders.map((o) => {
                      const h = getOrderHealth(o);
                      return (
                        <option key={o.id} value={o.id}>
                          {o.orderCode} · {o.partnerName}
                          {h.isOverdue ? ` (Trễ ${h.maxDaysOverdue}d)` : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Hạng mục quy trình
                  </label>
                  <select
                    value={selectedStageId}
                    disabled={!selectedOrder}
                    onChange={(e) => handlePickStage(e.target.value)}
                    className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-md disabled:bg-slate-50 disabled:text-slate-400 focus:outline-none focus:border-blue-600"
                  >
                    <option value="">-- Toàn bộ đơn hàng --</option>
                    {selectedOrder?.stages.map((st) => (
                      <option key={st.id} value={st.id}>
                        Bước {st.stepOrder}: {st.title} (Hạn{' '}
                        {formatDateVN(st.deadline)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Urgency */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Mức độ khẩn cấp
                </label>
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                  {(
                    ['Nhắc nhở', 'Ưu tiên', 'Khẩn cấp'] as NotificationUrgency[]
                  ).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setUrgency(level)}
                      className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                        urgency === level
                          ? level === 'Khẩn cấp'
                            ? 'bg-red-600 text-white'
                            : level === 'Ưu tiên'
                            ? 'bg-amber-600 text-white'
                            : 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>

              {/* Title & Message */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tiêu đề thông báo *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="VD: Nhắc kiểm duyệt chứng từ CO/CQ · DH-2026-0841"
                    className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nội dung chi tiết gửi đến nhân sự *
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Nhập hướng dẫn xử lý, deadline cụ thể hoặc thông tin đối tác cần liên hệ..."
                    className="w-full p-3 text-xs bg-white border border-slate-200 rounded-md leading-relaxed focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={!title.trim() || !message.trim()}
                  onClick={handleCopyForZalo}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>
                    {copiedSummary ? 'Đã sao chép mẫu tin' : 'Sao chép gửi Zalo / Chat'}
                  </span>
                </button>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Gửi Push cho {recipientIds.length} người</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: AUTO SUGGESTIONS QUEUE */}
          {activeTab === 'auto' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Hạng mục quá hạn & sắp đến hạn cần đôn đốc
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Hệ thống tự động gom nhóm theo người phụ trách từng bước
                  </p>
                </div>

                {autoSuggestions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onBatchPushOverdue();
                      setActiveTab('history');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-red-600 rounded-md hover:bg-red-700 whitespace-nowrap"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>Push nhắc hàng loạt ({autoSuggestions.length})</span>
                  </button>
                )}
              </div>

              {autoSuggestions.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  Không có hạng mục nào bị trễ hoặc sắp đến hạn trong 48 giờ tới.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
                  {autoSuggestions.map((item) => {
                    const owner = getStaffById(staffList, item.assigneeId);
                    return (
                      <div
                        key={`${item.order.id}-${item.stageId}`}
                        className="p-3.5 flex items-start justify-between gap-4 hover:bg-slate-50/60"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-mono font-semibold text-slate-900">
                              {item.order.orderCode}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span className="text-slate-700 font-medium">
                              {item.order.partnerName}
                            </span>
                            <span className="text-slate-300">·</span>
                            {item.daysOverdue > 0 ? (
                              <span className="font-semibold text-red-700 tabular-nums">
                                Trễ {item.daysOverdue} ngày
                              </span>
                            ) : (
                              <span className="font-semibold text-amber-700 tabular-nums">
                                {item.daysLeft === 0
                                  ? 'Hạn hôm nay'
                                  : `Còn ${item.daysLeft} ngày`}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-700">
                            Bước {item.stepOrder}: {item.stageTitle}{' '}
                            <span className="text-slate-400 font-mono tabular-nums">
                              (Hạn {formatDateVN(item.deadline)})
                            </span>
                          </div>
                          {owner && (
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 pt-0.5">
                              <Avatar
                                src={owner.avatarUrl}
                                alt={owner.name}
                                initials={owner.initials}
                                size="sm"
                              />
                              <span>Phụ trách: {owner.name}</span>
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            const stage = item.order.stages.find(
                              (s) => s.id === item.stageId
                            );
                            const draft = buildOrderReminderDraft(
                              item.order,
                              stage
                            );
                            onSendNotification({
                              recipientIds: draft.recipientIds ?? [
                                item.assigneeId,
                              ],
                              orderId: item.order.id,
                              stageId: item.stageId,
                              urgency: draft.urgency ?? 'Ưu tiên',
                              title:
                                draft.title ??
                                `Nhắc việc ${item.order.orderCode}`,
                              message:
                                draft.message ??
                                `Vui lòng xử lý bước ${item.stepOrder}.`,
                            });
                            setActiveTab('history');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 whitespace-nowrap shrink-0"
                        >
                          <Send className="w-3 h-3" />
                          <span>Push ngay</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: HISTORY & AUTO-RULES */}
          {activeTab === 'history' && (
            <div className="space-y-6">
              {/* Auto Rules */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                  <Sparkles className="w-3.5 h-3.5 text-blue-700" />
                  <span>Quy tắc tự động nhắc việc cho Team</span>
                </div>

                <label className="flex items-center justify-between gap-4 text-xs text-slate-700 cursor-pointer">
                  <span>
                    Tự động phát cảnh báo Push khi phát hiện đơn trễ hạn lúc mở hệ thống
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.autoNotifyOverdueOnLoad}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        autoNotifyOverdueOnLoad: e.target.checked,
                      })
                    }
                    className="w-4 h-4 rounded border-slate-300 text-blue-700"
                  />
                </label>

                <div className="flex items-center justify-between gap-4 text-xs text-slate-700">
                  <span>Ngưỡng cảnh báo trước deadline hạng mục</span>
                  <select
                    value={settings.remindBeforeHours}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        remindBeforeHours: Number(e.target.value) as 24 | 48,
                      })
                    }
                    className="h-7 px-2 text-xs bg-white border border-slate-200 rounded"
                  >
                    <option value={24}>Trước 24 giờ</option>
                    <option value={48}>Trước 48 giờ</option>
                  </select>
                </div>
              </div>

              {/* Sent Feed */}
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-slate-500">
                  Nhật ký Push thông báo gần đây ({notifications.length})
                </h3>

                {notifications.length === 0 ? (
                  <p className="text-xs text-slate-500 py-8 text-center">
                    Chưa có thông báo nào được gửi.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
                    {notifications.map((notif) => {
                      const recipients = notif.recipientIds
                        .map((id) => getStaffById(staffList, id))
                        .filter((s): s is StaffMember => Boolean(s));
                      const allAck =
                        recipients.length > 0 &&
                        recipients.every((r) =>
                          notif.acknowledgedBy.includes(r.id)
                        );

                      return (
                        <div key={notif.id} className="p-4 space-y-2.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span
                                  className={`font-semibold ${
                                    notif.urgency === 'Khẩn cấp'
                                      ? 'text-red-700'
                                      : notif.urgency === 'Ưu tiên'
                                      ? 'text-amber-700'
                                      : 'text-slate-700'
                                  }`}
                                >
                                  {notif.urgency}
                                </span>
                                <span className="text-slate-300">·</span>
                                <span className="font-semibold text-slate-900">
                                  {notif.title}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                                {formatTimeVN(notif.createdAt)} ·{' '}
                                {notif.browserPushDelivered
                                  ? 'Đã đẩy Web Push & Hệ thống'
                                  : 'Đã gửi trong hệ thống'}
                              </div>
                            </div>

                            {notif.orderId && notif.orderCode && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectOrder(notif.orderId!);
                                  onClose();
                                }}
                                className="font-mono text-xs font-semibold text-blue-700 hover:underline shrink-0"
                              >
                                {notif.orderCode}
                              </button>
                            )}
                          </div>

                          <p className="text-xs text-slate-700 leading-relaxed">
                            {notif.message}
                          </p>

                          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100">
                            <div className="flex flex-wrap items-center gap-2">
                              {recipients.map((rec) => {
                                const ack = notif.acknowledgedBy.includes(rec.id);
                                return (
                                  <button
                                    key={rec.id}
                                    type="button"
                                    onClick={() =>
                                      onToggleAcknowledge(notif.id, rec.id)
                                    }
                                    className={`inline-flex items-center gap-1.5 px-2 py-1 text-[11px] rounded border transition-colors ${
                                      ack
                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                    }`}
                                    title="Nhấn để đánh dấu nhân sự đã xác nhận tiếp nhận"
                                  >
                                    <Check className="w-3 h-3" />
                                    <span>{rec.name}</span>
                                    <span className="text-[10px] opacity-75">
                                      {ack ? '(Đã nhận)' : '(Chờ xác nhận)'}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>

                            {allAck && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                                <CheckCheck className="w-3.5 h-3.5" />
                                <span>Team đã xác nhận</span>
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
