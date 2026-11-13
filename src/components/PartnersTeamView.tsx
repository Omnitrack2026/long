import React, { useMemo } from 'react';
import { ArrowRight, Bell, Mail, Phone } from 'lucide-react';
import { Order, PushDraftContext, StaffMember } from '../types/order';
import {
  formatCompactVND,
  formatCurrencyVND,
  getOrderHealth,
  getOrderTotal,
} from '../utils/orderMetrics';
import { Avatar } from './Avatar';

interface PartnersTeamViewProps {
  orders: Order[];
  staffList: StaffMember[];
  onFilterByPartner: (partnerName: string) => void;
  onOpenPushModal: (draft: PushDraftContext) => void;
}

export const PartnersTeamView: React.FC<PartnersTeamViewProps> = ({
  orders,
  staffList,
  onFilterByPartner,
  onOpenPushModal,
}) => {
  const staffStats = useMemo(() => {
    return staffList.map((staff) => {
      const assignedOrders = orders.filter((o) => o.assigneeId === staff.id);
      const overdueCount = assignedOrders.filter(
        (o) => getOrderHealth(o).isOverdue
      ).length;
      const completedCount = assignedOrders.filter(
        (o) => getOrderHealth(o).isFullyCompleted
      ).length;
      const totalValue = assignedOrders.reduce(
        (sum, o) => sum + getOrderTotal(o),
        0
      );

      const overdueStageTasks = orders.reduce((count, o) => {
        const health = getOrderHealth(o);
        const ownedOverdue = health.overdueStages.filter(
          (os) => os.stage.assigneeId === staff.id
        ).length;
        return count + ownedOverdue;
      }, 0);

      return {
        staff,
        orderCount: assignedOrders.length,
        overdueCount,
        completedCount,
        totalValue,
        overdueStageTasks,
      };
    });
  }, [orders, staffList]);

  const partnerDirectory = useMemo(() => {
    const map = new Map<
      string,
      {
        partnerName: string;
        partnerCompany: string;
        partnerTaxCode: string;
        contactName: string;
        contactPhone: string;
        contactEmail: string;
        shippingAddress: string;
        orderCount: number;
        overdueCount: number;
        totalRevenue: number;
        outstandingBalance: number;
      }
    >();

    orders.forEach((order) => {
      const total = getOrderTotal(order);
      const health = getOrderHealth(order);
      const existing = map.get(order.partnerName);
      if (!existing) {
        map.set(order.partnerName, {
          partnerName: order.partnerName,
          partnerCompany: order.partnerCompany,
          partnerTaxCode: order.partnerTaxCode,
          contactName: order.contactName,
          contactPhone: order.contactPhone,
          contactEmail: order.contactEmail,
          shippingAddress: order.shippingAddress,
          orderCount: 1,
          overdueCount: health.isOverdue ? 1 : 0,
          totalRevenue: total,
          outstandingBalance: health.remainingPayment,
        });
      } else {
        existing.orderCount += 1;
        existing.overdueCount += health.isOverdue ? 1 : 0;
        existing.totalRevenue += total;
        existing.outstandingBalance += health.remainingPayment;
      }
    });

    return Array.from(map.values()).sort(
      (a, b) => b.totalRevenue - a.totalRevenue
    );
  }, [orders]);

  return (
    <div className="space-y-7">
      {/* 1. Team Workload & Direct Push */}
      <section className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Đội ngũ phụ trách đơn hàng
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Theo dõi khối lượng xử lý và gửi thông báo nhắc việc trực tiếp tới từng nhân sự
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onOpenPushModal({
                recipientIds: staffList.map((s) => s.id),
                urgency: 'Nhắc nhở',
                title: 'Cập nhật tiến độ đơn hàng trong ngày',
                message:
                  'Nhờ cả team rà soát lại các hạng mục đến hạn hôm nay và cập nhật trạng thái hồ sơ chứng từ trước 17:00.',
              })
            }
            className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
          >
            <Bell className="w-3.5 h-3.5 text-blue-700" />
            <span>Push thông báo cả team</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {staffStats.map(
            ({
              staff,
              orderCount,
              completedCount,
              totalValue,
              overdueStageTasks,
            }) => (
              <div
                key={staff.id}
                className="bg-white border border-slate-200/90 rounded-lg p-5 flex flex-col justify-between space-y-4"
              >
                <div className="flex items-start gap-3">
                  <Avatar
                    src={staff.avatarUrl}
                    alt={staff.name}
                    initials={staff.initials}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 truncate">
                      {staff.name}
                    </h3>
                    <p className="text-xs text-slate-500 truncate">
                      {staff.role}
                    </p>
                    <p className="text-[11px] font-mono text-slate-400 mt-1">
                      {staff.phone}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-xs">
                  <div>
                    <div className="text-[11px] text-slate-500">Đơn phụ trách</div>
                    <div className="font-mono tabular-nums font-bold text-slate-900 text-base mt-0.5">
                      {orderCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Hạng mục trễ</div>
                    <div
                      className={`font-mono tabular-nums font-bold text-base mt-0.5 ${
                        overdueStageTasks > 0
                          ? 'text-red-600'
                          : 'text-emerald-700'
                      }`}
                    >
                      {overdueStageTasks}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Hoàn tất</div>
                    <div className="font-mono tabular-nums font-bold text-slate-900 text-base mt-0.5">
                      {completedCount}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono tabular-nums font-semibold text-slate-800">
                    {formatCompactVND(totalValue)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenPushModal({
                        recipientIds: [staff.id],
                        urgency: overdueStageTasks > 0 ? 'Ưu tiên' : 'Nhắc nhở',
                        title:
                          overdueStageTasks > 0
                            ? `Nhắc xử lý ${overdueStageTasks} hạng mục đang trễ hạn`
                            : `Trao đổi tiến độ đơn hàng`,
                        message:
                          overdueStageTasks > 0
                            ? `${staff.name} vui lòng kiểm tra ${overdueStageTasks} hạng mục phụ trách đang vượt deadline và cập nhật trạng thái xử lý.`
                            : '',
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100"
                  >
                    <Bell className="w-3 h-3" />
                    <span>Gửi Push</span>
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      </section>

      {/* 2. Partner Directory */}
      <section className="bg-white border border-slate-200/90 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">
            Danh bạ đối tác & Đầu mối liên hệ
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Tổng hợp thông tin liên hệ, mã số thuế và công nợ của {partnerDirectory.length} đối tác giao dịch
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold text-slate-500">
                <th className="py-3 px-5">Đối tác & Mã số thuế</th>
                <th className="py-3 px-5">Người liên hệ</th>
                <th className="py-3 px-5 text-right whitespace-nowrap">Số đơn</th>
                <th className="py-3 px-5 text-right whitespace-nowrap">Tổng giá trị</th>
                <th className="py-3 px-5 text-right whitespace-nowrap">Công nợ còn lại</th>
                <th className="py-3 px-5 text-right whitespace-nowrap">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {partnerDirectory.map((partner) => (
                <tr key={partner.partnerName} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-5 align-top">
                    <div className="font-semibold text-slate-900">
                      {partner.partnerCompany}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {partner.partnerName} · MST{' '}
                      <span className="font-mono">{partner.partnerTaxCode}</span>
                    </div>
                  </td>

                  <td className="py-3.5 px-5 align-top whitespace-nowrap">
                    <div className="font-medium text-slate-900">
                      {partner.contactName}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {partner.contactPhone}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3 h-3 text-slate-400" />
                        {partner.contactEmail}
                      </span>
                    </div>
                  </td>

                  <td className="py-3.5 px-5 text-right align-top whitespace-nowrap">
                    <div className="font-mono tabular-nums font-semibold text-slate-900">
                      {partner.orderCount} đơn
                    </div>
                    {partner.overdueCount > 0 && (
                      <div className="text-[11px] font-semibold text-red-700 mt-0.5 tabular-nums">
                        {partner.overdueCount} đơn trễ
                      </div>
                    )}
                  </td>

                  <td className="py-3.5 px-5 text-right align-top font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                    {formatCurrencyVND(partner.totalRevenue)}
                  </td>

                  <td className="py-3.5 px-5 text-right align-top font-mono tabular-nums whitespace-nowrap">
                    <span
                      className={
                        partner.outstandingBalance > 0
                          ? 'font-semibold text-amber-700'
                          : 'text-emerald-700 font-medium'
                      }
                    >
                      {formatCurrencyVND(partner.outstandingBalance)}
                    </span>
                  </td>

                  <td className="py-3.5 px-5 text-right align-top whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onFilterByPartner(partner.partnerName)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                    >
                      <span>Xem đơn</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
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
