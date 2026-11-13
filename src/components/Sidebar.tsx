import React, { useState } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  AlertOctagon,
  Package,
  Users,
  RotateCcw,
  X,
} from 'lucide-react';
import { ActiveTab, StaffMember } from '../types/order';
import { Avatar } from './Avatar';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  overdueCount: number;
  totalOrders: number;
  currentAdmin: StaffMember;
  onResetSampleData: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  overdueCount,
  totalOrders,
  currentAdmin,
  onResetSampleData,
  mobileOpen,
  onCloseMobile,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  const navItems: {
    id: ActiveTab;
    label: string;
    icon: React.ReactNode;
    count?: number;
    alert?: boolean;
  }[] = [
    {
      id: 'dashboard',
      label: 'Tổng quan Dashboard',
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'orders',
      label: 'Quản lý đơn hàng',
      icon: <ClipboardList className="w-4 h-4 shrink-0" />,
      count: totalOrders,
    },
    {
      id: 'overdue',
      label: 'Báo cáo trễ hạn',
      icon: <AlertOctagon className="w-4 h-4 shrink-0" />,
      count: overdueCount,
      alert: overdueCount > 0,
    },
    {
      id: 'catalog',
      label: 'Danh mục sản phẩm',
      icon: <Package className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'partners',
      label: 'Phụ trách & Đối tác',
      icon: <Users className="w-4 h-4 shrink-0" />,
    },
  ];

  const handleNavClick = (tab: ActiveTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const sidebarBody = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200/90 w-[248px]">
      {/* Brand Zone */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200/90 shrink-0">
        <button
          type="button"
          onClick={() => handleNavClick('dashboard')}
          className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Sổ Đơn Hàng
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
          aria-label="Đóng thanh điều hướng"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Navigation */}
      <nav
        className="flex-1 px-3 py-5 space-y-1 overflow-y-auto"
        aria-label="Điều hướng chính"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-[13px] font-medium rounded-md transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className={
                    isActive
                      ? 'text-white'
                      : item.alert
                      ? 'text-red-600'
                      : 'text-slate-400'
                  }
                >
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.count === 'number' && (
                <span
                  className={`font-mono tabular-nums text-xs ${
                    isActive
                      ? 'text-slate-300'
                      : item.alert
                      ? 'text-red-600 font-semibold'
                      : 'text-slate-400'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Admin Profile & Reset */}
      <div className="p-4 border-t border-slate-100 space-y-3 shrink-0 bg-slate-50/40">
        <div className="flex items-center gap-3">
          <Avatar
            src={currentAdmin.avatarUrl}
            alt={currentAdmin.name}
            initials={currentAdmin.initials}
            size="md"
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {currentAdmin.name}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {currentAdmin.role}
            </p>
          </div>
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-slate-500 hover:text-slate-900 bg-white border border-slate-200/90 rounded-md hover:bg-slate-50 transition-colors"
          >
            <RotateCcw className="w-3 h-3 shrink-0" />
            <span>Khôi phục dữ liệu mẫu</span>
          </button>
        ) : (
          <div className="p-2.5 bg-white border border-slate-200 rounded-md space-y-2">
            <p className="text-[11px] text-slate-700 leading-snug">
              Đặt lại toàn bộ dữ liệu mẫu ban đầu?
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetSampleData();
                  setConfirmReset(false);
                }}
                className="flex-1 px-2 py-1 text-[11px] font-medium text-white bg-slate-900 rounded hover:bg-slate-800"
              >
                Xác nhận
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="flex-1 px-2 py-1 text-[11px] font-medium text-slate-600 bg-slate-100 rounded hover:bg-slate-200"
              >
                Hủy
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">
        {sidebarBody}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{sidebarBody}</div>
        </div>
      )}
    </>
  );
};
