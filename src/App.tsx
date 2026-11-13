/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import {
  ActiveTab,
  CatalogProduct,
  NotificationSettings,
  NotificationUrgency,
  Order,
  PushDraftContext,
  TeamNotification,
} from './types/order';
import {
  INITIAL_CATALOG,
  INITIAL_ORDERS,
  STAFF_MEMBERS,
} from './data/seedData';
import {
  addDaysToISO,
  exportOrdersToCSV,
  formatDateVN,
  getOrderHealth,
  getStaffById,
  getTodayISO,
} from './utils/orderMetrics';
import {
  createInitialNotifications,
  triggerWebPush,
} from './utils/pushNotifications';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardView } from './components/DashboardView';
import { OrdersTableView } from './components/OrdersTableView';
import { OverdueReportView } from './components/OverdueReportView';
import { ProductCatalogView } from './components/ProductCatalogView';
import { PartnersTeamView } from './components/PartnersTeamView';
import { OrderDetailDrawer } from './components/OrderDetailDrawer';
import { OrderFormModal } from './components/OrderFormModal';
import { TeamNotificationDrawer } from './components/TeamNotificationDrawer';

const STORAGE_ORDERS_KEY = 'sodonghang_orders_v1';
const STORAGE_CATALOG_KEY = 'sodonghang_catalog_v1';
const STORAGE_NOTIFS_KEY = 'sodonghang_notifications_v1';
const STORAGE_NOTIF_SETTINGS_KEY = 'sodonghang_notif_settings_v1';

function loadInitialOrders(): Order[] {
  try {
    const raw = localStorage.getItem(STORAGE_ORDERS_KEY);
    if (!raw) return INITIAL_ORDERS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_ORDERS;
  } catch {
    return INITIAL_ORDERS;
  }
}

function loadInitialCatalog(): CatalogProduct[] {
  try {
    const raw = localStorage.getItem(STORAGE_CATALOG_KEY);
    if (!raw) return INITIAL_CATALOG;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_CATALOG;
  } catch {
    return INITIAL_CATALOG;
  }
}

function loadInitialNotifications(orders: Order[]): TeamNotification[] {
  try {
    const raw = localStorage.getItem(STORAGE_NOTIFS_KEY);
    if (!raw) return createInitialNotifications(orders);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : createInitialNotifications(orders);
  } catch {
    return createInitialNotifications(orders);
  }
}

function loadNotificationSettings(): NotificationSettings {
  try {
    const raw = localStorage.getItem(STORAGE_NOTIF_SETTINGS_KEY);
    if (!raw) {
      return {
        browserPushEnabled: true,
        autoNotifyOverdueOnLoad: true,
        remindBeforeHours: 48,
      };
    }
    return JSON.parse(raw);
  } catch {
    return {
      browserPushEnabled: true,
      autoNotifyOverdueOnLoad: true,
      remindBeforeHours: 48,
    };
  }
}

export default function App() {
  const [orders, setOrders] = useState<Order[]>(loadInitialOrders);
  const [catalog, setCatalog] = useState<CatalogProduct[]>(loadInitialCatalog);
  const [notifications, setNotifications] = useState<TeamNotification[]>(() =>
    loadInitialNotifications(loadInitialOrders())
  );
  const [notifSettings, setNotifSettings] = useState<NotificationSettings>(
    loadNotificationSettings
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [partnerFilter, setPartnerFilter] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [isNewOrderOpen, setIsNewOrderOpen] = useState(false);
  const [isPushDrawerOpen, setIsPushDrawerOpen] = useState(false);
  const [pushDraft, setPushDraft] = useState<PushDraftContext | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ORDERS_KEY, JSON.stringify(orders));
    } catch {
      // Ignore storage quota errors
    }
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CATALOG_KEY, JSON.stringify(catalog));
    } catch {
      // Ignore storage quota errors
    }
  }, [catalog]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_NOTIFS_KEY, JSON.stringify(notifications));
    } catch {
      // Ignore storage quota errors
    }
  }, [notifications]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_NOTIF_SETTINGS_KEY,
        JSON.stringify(notifSettings)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [notifSettings]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const overdueCount = useMemo(
    () => orders.filter((o) => getOrderHealth(o).isOverdue).length,
    [orders]
  );

  const pendingNotificationCount = useMemo(
    () => notifications.filter((n) => n.acknowledgedBy.length === 0).length,
    [notifications]
  );

  // Auto Web Push summary once per session when overdue orders exist
  useEffect(() => {
    if (!notifSettings.browserPushEnabled || !notifSettings.autoNotifyOverdueOnLoad) {
      return;
    }
    if (overdueCount <= 0) return;
    try {
      const key = 'sodonghang_session_pushed';
      if (sessionStorage.getItem(key)) return;
      const delivered = triggerWebPush(
        `Có ${overdueCount} đơn hàng đang trễ hạn`,
        'Mở Trung tâm Push thông báo Team để gửi nhắc việc nhanh cho người phụ trách.'
      );
      if (delivered) sessionStorage.setItem(key, '1');
    } catch {
      // Ignore
    }
  }, [overdueCount, notifSettings]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  const handleSearchChange = (q: string) => {
    setSearchQuery(q);
    if (q.trim() && activeTab !== 'orders') {
      setActiveTab('orders');
    }
  };

  const handleOpenPushModal = (draft?: PushDraftContext) => {
    setPushDraft(draft ?? null);
    setIsPushDrawerOpen(true);
  };

  const handleSendNotification = (payload: {
    recipientIds: string[];
    orderId?: string;
    stageId?: string;
    urgency: NotificationUrgency;
    title: string;
    message: string;
  }) => {
    const linkedOrder = orders.find((o) => o.id === payload.orderId);
    const linkedStage = linkedOrder?.stages.find(
      (s) => s.id === payload.stageId
    );

    const browserPushDelivered = notifSettings.browserPushEnabled
      ? triggerWebPush(`[${payload.urgency}] ${payload.title}`, payload.message)
      : false;

    const newNotif: TeamNotification = {
      id: `notif-${Date.now()}`,
      createdAt: new Date().toISOString(),
      recipientIds: payload.recipientIds,
      senderName: STAFF_MEMBERS[0].name,
      orderId: linkedOrder?.id,
      orderCode: linkedOrder?.orderCode,
      stageId: linkedStage?.id,
      stageTitle: linkedStage?.title,
      title: payload.title,
      message: payload.message,
      urgency: payload.urgency,
      browserPushDelivered,
      acknowledgedBy: [],
    };

    setNotifications((prev) => [newNotif, ...prev]);

    const recipientNames = payload.recipientIds
      .map((id) => getStaffById(STAFF_MEMBERS, id)?.name)
      .filter(Boolean)
      .join(', ');
    showToast(`Đã gửi Push thông báo tới ${recipientNames}`);
  };

  const handleBatchPushOverdue = () => {
    // Group overdue & approaching stages by staffId
    const byStaff = new Map<
      string,
      { orderCode: string; stepOrder: number; stageTitle: string; daysOverdue: number; deadline: string }[]
    >();

    orders.forEach((order) => {
      const health = getOrderHealth(order);
      health.overdueStages.forEach(({ stage, daysOverdue }) => {
        const list = byStaff.get(stage.assigneeId) ?? [];
        list.push({
          orderCode: order.orderCode,
          stepOrder: stage.stepOrder,
          stageTitle: stage.title,
          daysOverdue,
          deadline: stage.deadline,
        });
        byStaff.set(stage.assigneeId, list);
      });
      health.approachingStages.forEach(({ stage }) => {
        const list = byStaff.get(stage.assigneeId) ?? [];
        list.push({
          orderCode: order.orderCode,
          stepOrder: stage.stepOrder,
          stageTitle: stage.title,
          daysOverdue: 0,
          deadline: stage.deadline,
        });
        byStaff.set(stage.assigneeId, list);
      });
    });

    if (byStaff.size === 0) {
      showToast('Không có hạng mục trễ hạn hoặc sắp đến hạn cần nhắc');
      return;
    }

    const newEntries: TeamNotification[] = [];
    const now = Date.now();

    byStaff.forEach((tasks, staffId) => {
      const member = getStaffById(STAFF_MEMBERS, staffId);
      const lateCount = tasks.filter((t) => t.daysOverdue > 0).length;
      const summaryLines = tasks
        .slice(0, 4)
        .map((t) =>
          t.daysOverdue > 0
            ? `• ${t.orderCode} (Bước ${t.stepOrder}: ${t.stageTitle} — trễ ${t.daysOverdue} ngày)`
            : `• ${t.orderCode} (Bước ${t.stepOrder}: ${t.stageTitle} — hạn ${formatDateVN(t.deadline)})`
        )
        .join('\n');

      const title =
        lateCount > 0
          ? `Nhắc khẩn: ${tasks.length} hạng mục cần xử lý (${lateCount} trễ hạn)`
          : `Nhắc tiến độ: ${tasks.length} hạng mục sắp đến hạn`;
      const message = `${member?.name ?? 'Anh/Chị'} vui lòng ưu tiên xử lý các đầu việc sau:\n${summaryLines}`;

      const delivered = notifSettings.browserPushEnabled
        ? triggerWebPush(title, message)
        : false;

      newEntries.push({
        id: `notif-batch-${now}-${staffId}`,
        createdAt: new Date().toISOString(),
        recipientIds: [staffId],
        senderName: STAFF_MEMBERS[0].name,
        title,
        message,
        urgency: lateCount > 0 ? 'Khẩn cấp' : 'Ưu tiên',
        browserPushDelivered: delivered,
        acknowledgedBy: [],
      });
    });

    setNotifications((prev) => [...newEntries, ...prev]);
    showToast(`Đã gửi Push nhắc việc cho ${newEntries.length} nhân sự phụ trách`);
  };

  const handleToggleAcknowledge = (notificationId: string, staffId: string) => {
    setNotifications((prev) =>
      prev.map((n) => {
        if (n.id !== notificationId) return n;
        const exists = n.acknowledgedBy.includes(staffId);
        return {
          ...n,
          acknowledgedBy: exists
            ? n.acknowledgedBy.filter((id) => id !== staffId)
            : [...n.acknowledgedBy, staffId],
        };
      })
    );
  };

  const handleUpdateOrder = (updated: Order) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === updated.id ? updated : o))
    );
  };

  const handleCreateOrder = (newOrder: Order) => {
    setOrders((prev) => [newOrder, ...prev]);
    setIsNewOrderOpen(false);
    setSelectedOrderId(newOrder.id);

    // Auto-dispatch assignment Push to primary assignee
    const assignee = getStaffById(STAFF_MEMBERS, newOrder.assigneeId);
    const title = `Đơn hàng mới ${newOrder.orderCode} · ${newOrder.partnerName}`;
    const message = `${assignee?.name ?? 'Phụ trách'} vừa được giao điều phối đơn ${newOrder.orderCode} (Hạn tổng: ${formatDateVN(newOrder.overallDeadline)}).`;
    const delivered = notifSettings.browserPushEnabled
      ? triggerWebPush(title, message)
      : false;

    setNotifications((prev) => [
      {
        id: `notif-new-${Date.now()}`,
        createdAt: new Date().toISOString(),
        recipientIds: [newOrder.assigneeId],
        senderName: STAFF_MEMBERS[0].name,
        orderId: newOrder.id,
        orderCode: newOrder.orderCode,
        title,
        message,
        urgency: newOrder.priority === 'Khẩn cấp' ? 'Khẩn cấp' : 'Nhắc nhở',
        browserPushDelivered: delivered,
        acknowledgedBy: [],
      },
      ...prev,
    ]);

    showToast(
      `Đã tạo đơn ${newOrder.orderCode} & gửi Push cho ${assignee?.name ?? 'người phụ trách'}`
    );
  };

  const handleDeleteOrder = (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    setSelectedOrderId(null);
    if (target) {
      showToast(`Đã xóa đơn hàng ${target.orderCode}`);
    }
  };

  const handleCompleteStage = (orderId: string, stageId: string) => {
    const today = getTodayISO();
    setOrders((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;
        const updatedStages = order.stages.map((st) =>
          st.id === stageId
            ? { ...st, status: 'Hoàn thành' as const, completedDate: today }
            : st
        );
        return { ...order, stages: updatedStages };
      })
    );
    showToast('Đã cập nhật hoàn thành hạng mục');
  };

  const handleExtendStageDeadline = (
    orderId: string,
    stageId: string,
    extraDays: number
  ) => {
    setOrders((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;
        const updatedStages = order.stages.map((st) =>
          st.id === stageId
            ? { ...st, deadline: addDaysToISO(st.deadline, extraDays) }
            : st
        );
        const lastDeadline =
          updatedStages[updatedStages.length - 1]?.deadline ??
          order.overallDeadline;
        const nextOverall =
          lastDeadline > order.overallDeadline
            ? lastDeadline
            : order.overallDeadline;
        return {
          ...order,
          overallDeadline: nextOverall,
          stages: updatedStages,
        };
      })
    );
    showToast(`Đã gia hạn thêm ${extraDays} ngày cho hạng mục`);
  };

  const handleAddProduct = (product: CatalogProduct) => {
    setCatalog((prev) => [product, ...prev]);
    showToast(`Đã thêm mã ${product.sku} vào danh mục`);
  };

  const handleFilterByPartner = (partnerName: string) => {
    setPartnerFilter(partnerName);
    setActiveTab('orders');
  };

  const handleExportAllCSV = () => {
    const today = getTodayISO();
    exportOrdersToCSV(orders, STAFF_MEMBERS, `danh-sach-don-hang-${today}.csv`);
    showToast('Đã xuất file CSV danh sách đơn hàng');
  };

  const handleResetSampleData = () => {
    setOrders(INITIAL_ORDERS);
    setCatalog(INITIAL_CATALOG);
    setNotifications(createInitialNotifications(INITIAL_ORDERS));
    setPartnerFilter('');
    setSearchQuery('');
    setSelectedOrderId(null);
    showToast('Đã khôi phục dữ liệu mẫu ban đầu');
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        overdueCount={overdueCount}
        totalOrders={orders.length}
        currentAdmin={STAFF_MEMBERS[0]}
        onResetSampleData={handleResetSampleData}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeTab={activeTab}
          searchQuery={searchQuery}
          onSearchChange={handleSearchChange}
          onOpenNewOrder={() => setIsNewOrderOpen(true)}
          onOpenNotifications={() => handleOpenPushModal()}
          pendingNotificationCount={pendingNotificationCount}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 p-5 sm:p-7 max-w-[1440px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              orders={orders}
              staffList={STAFF_MEMBERS}
              onSelectOrder={setSelectedOrderId}
              onNavigateTab={setActiveTab}
              onCompleteStage={handleCompleteStage}
              onOpenNewOrder={() => setIsNewOrderOpen(true)}
              onOpenPushModal={handleOpenPushModal}
              onBatchPushOverdue={handleBatchPushOverdue}
            />
          )}

          {activeTab === 'orders' && (
            <OrdersTableView
              orders={orders}
              staffList={STAFF_MEMBERS}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSelectOrder={setSelectedOrderId}
              onOpenNewOrder={() => setIsNewOrderOpen(true)}
              onExportCSV={handleExportAllCSV}
              onOpenPushModal={handleOpenPushModal}
              initialPartnerFilter={partnerFilter}
              onClearPartnerFilter={() => setPartnerFilter('')}
            />
          )}

          {activeTab === 'overdue' && (
            <OverdueReportView
              orders={orders}
              staffList={STAFF_MEMBERS}
              onSelectOrder={setSelectedOrderId}
              onCompleteStage={handleCompleteStage}
              onExtendStageDeadline={handleExtendStageDeadline}
              onOpenPushModal={handleOpenPushModal}
              onBatchPushOverdue={handleBatchPushOverdue}
            />
          )}

          {activeTab === 'catalog' && (
            <ProductCatalogView
              catalog={catalog}
              orders={orders}
              onAddProduct={handleAddProduct}
            />
          )}

          {activeTab === 'partners' && (
            <PartnersTeamView
              orders={orders}
              staffList={STAFF_MEMBERS}
              onFilterByPartner={handleFilterByPartner}
              onOpenPushModal={handleOpenPushModal}
            />
          )}
        </main>
      </div>

      {/* Order Detail Slide-Over */}
      {selectedOrder && (
        <OrderDetailDrawer
          order={selectedOrder}
          staffList={STAFF_MEMBERS}
          onClose={() => setSelectedOrderId(null)}
          onUpdateOrder={handleUpdateOrder}
          onDeleteOrder={handleDeleteOrder}
          onOpenPushModal={handleOpenPushModal}
        />
      )}

      {/* Team Push Notification Center */}
      <TeamNotificationDrawer
        isOpen={isPushDrawerOpen}
        onClose={() => {
          setIsPushDrawerOpen(false);
          setPushDraft(null);
        }}
        orders={orders}
        staffList={STAFF_MEMBERS}
        notifications={notifications}
        settings={notifSettings}
        initialDraft={pushDraft}
        onSendNotification={handleSendNotification}
        onBatchPushOverdue={handleBatchPushOverdue}
        onToggleAcknowledge={handleToggleAcknowledge}
        onUpdateSettings={setNotifSettings}
        onSelectOrder={setSelectedOrderId}
      />

      {/* New Order Creation Modal */}
      {isNewOrderOpen && (
        <OrderFormModal
          existingOrders={orders}
          catalog={catalog}
          staffList={STAFF_MEMBERS}
          onClose={() => setIsNewOrderOpen(false)}
          onCreateOrder={handleCreateOrder}
        />
      )}

      {/* Action Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-md shadow-lg border border-slate-800"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
