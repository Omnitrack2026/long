import {
  Order,
  PushDraftContext,
  TeamNotification,
  WorkflowStage,
} from '../types/order';
import { diffDaysFromToday, formatDateVN, getOrderHealth } from './orderMetrics';

export function isBrowserPushSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getBrowserPermission(): NotificationPermission | 'unsupported' {
  if (!isBrowserPushSupported()) return 'unsupported';
  return window.Notification.permission;
}

export async function requestBrowserPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (!isBrowserPushSupported()) return 'unsupported';
  try {
    const result = await window.Notification.requestPermission();
    return result;
  } catch {
    return window.Notification.permission;
  }
}

export function triggerWebPush(title: string, body: string): boolean {
  if (!isBrowserPushSupported()) return false;
  if (window.Notification.permission !== 'granted') return false;
  try {
    new window.Notification(title, {
      body,
      tag: `sodonghang-${Date.now()}`,
    });
    return true;
  } catch {
    return false;
  }
}

export function formatTimeVN(isoTimestamp: string): string {
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return isoTimestamp;
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  const mo = String(dt.getMonth() + 1).padStart(2, '0');
  return `${hh}:${mm} · ${dd}/${mo}`;
}

export function buildOrderReminderDraft(
  order: Order,
  stage?: WorkflowStage
): PushDraftContext {
  const health = getOrderHealth(order);
  const targetStage =
    stage ?? health.overdueStages[0]?.stage ?? health.nextActiveStage ?? undefined;

  if (targetStage) {
    const diff = diffDaysFromToday(targetStage.deadline);
    const isLate = targetStage.status !== 'Hoàn thành' && diff < 0;
    const isSoon = targetStage.status !== 'Hoàn thành' && diff >= 0 && diff <= 2;

    const title = isLate
      ? `Cảnh báo trễ ${Math.abs(diff)} ngày · ${order.orderCode}`
      : isSoon
      ? `Sắp đến hạn (${diff === 0 ? 'hôm nay' : `${diff} ngày`}) · ${order.orderCode}`
      : `Nhắc tiến độ hạng mục · ${order.orderCode}`;

    const message = isLate
      ? `Đơn ${order.orderCode} (${order.partnerName}) đang trễ ${Math.abs(
          diff
        )} ngày tại Bước ${targetStage.stepOrder}: ${
          targetStage.title
        } (hạn ${formatDateVN(targetStage.deadline)}). Vui lòng ưu tiên xử lý và cập nhật trạng thái ngay.${
          targetStage.note ? ` Lưu ý: ${targetStage.note}` : ''
        }`
      : `Đơn ${order.orderCode} (${order.partnerName}) cần hoàn tất Bước ${
          targetStage.stepOrder
        }: ${targetStage.title} trước hạn ${formatDateVN(
          targetStage.deadline
        )}. Liên hệ đối tác: ${order.contactName} (${order.contactPhone}).`;

    return {
      recipientIds: [targetStage.assigneeId],
      orderId: order.id,
      stageId: targetStage.id,
      urgency: isLate ? 'Khẩn cấp' : isSoon ? 'Ưu tiên' : 'Nhắc nhở',
      title,
      message,
    };
  }

  return {
    recipientIds: [order.assigneeId],
    orderId: order.id,
    urgency: order.priority === 'Khẩn cấp' ? 'Khẩn cấp' : 'Nhắc nhở',
    title: `Cập nhật đơn hàng ${order.orderCode}`,
    message: `Vui lòng kiểm tra tình trạng hồ sơ (${order.documentStatus}) và thanh toán (${order.paymentStatus}) của đơn ${order.orderCode} - ${order.partnerName}.`,
  };
}

export function createInitialNotifications(orders: Order[]): TeamNotification[] {
  const now = Date.now();
  const o1 = orders[0];
  const o2 = orders[1];
  const logs: TeamNotification[] = [];

  if (o1) {
    const st = o1.stages[1];
    logs.push({
      id: 'notif-seed-1',
      createdAt: new Date(now - 1000 * 60 * 45).toISOString(),
      recipientIds: [st?.assigneeId ?? o1.assigneeId],
      senderName: 'Nguyễn Minh Anh',
      orderId: o1.id,
      orderCode: o1.orderCode,
      stageId: st?.id,
      stageTitle: st?.title,
      title: `Cảnh báo trễ hạn · ${o1.orderCode}`,
      message: `Đơn ${o1.orderCode} (${o1.partnerName}) đang thiếu chứng từ CO/CQ ở Bước 2. Cần đôn đốc nhà cung cấp bổ sung trong hôm nay.`,
      urgency: 'Khẩn cấp',
      browserPushDelivered: true,
      acknowledgedBy: [],
    });
  }

  if (o2) {
    const st = o2.stages[3];
    logs.push({
      id: 'notif-seed-2',
      createdAt: new Date(now - 1000 * 60 * 140).toISOString(),
      recipientIds: [st?.assigneeId ?? o2.assigneeId],
      senderName: 'Nguyễn Minh Anh',
      orderId: o2.id,
      orderCode: o2.orderCode,
      stageId: st?.id,
      stageTitle: st?.title,
      title: `Nhắc thu biên bản & công nợ · ${o2.orderCode}`,
      message: `Hàng đã giao đến VSIP Bắc Ninh, nhờ anh Kiệt thu hồi biên bản nghiệm thu bản cứng để chị Hà xuất hóa đơn GTGT.`,
      urgency: 'Ưu tiên',
      browserPushDelivered: true,
      acknowledgedBy: ['staff-2'],
    });
  }

  return logs;
}
