import React from 'react';
import { Bell, Menu, Plus, Search } from 'lucide-react';
import { ActiveTab } from '../types/order';

interface TopBarProps {
  activeTab: ActiveTab;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenNewOrder: () => void;
  onOpenNotifications: () => void;
  pendingNotificationCount: number;
  onOpenMobileMenu: () => void;
}

const TAB_BREADCRUMBS: Record<ActiveTab, string> = {
  dashboard: 'Tổng quan điều hành',
  orders: 'Danh sách đơn hàng',
  overdue: 'Báo cáo đơn hàng trễ hạn',
  catalog: 'Danh mục sản phẩm chi tiết',
  partners: 'Phụ trách & Đối tác',
};

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  searchQuery,
  onSearchChange,
  onOpenNewOrder,
  onOpenNotifications,
  pendingNotificationCount,
  onOpenMobileMenu,
}) => {
  return (
    <header className="h-16 bg-white border-b border-slate-200/90 px-5 sm:px-7 flex items-center justify-between gap-6 sticky top-0 z-30">
      {/* Zone 1: Mobile Trigger + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-1 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100"
          aria-label="Mở menu điều hướng"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav
          className="flex items-center gap-2 text-sm min-w-0"
          aria-label="Breadcrumb"
        >
          <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
            Quản trị đơn hàng
          </span>
          <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
            /
          </span>
          <h1 className="font-semibold text-slate-900 truncate">
            {TAB_BREADCRUMBS[activeTab]}
          </h1>
        </nav>
      </div>

      {/* Zone 2 & 3: Search + Team Push Center + Primary CTA */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="relative hidden md:block w-60 lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm mã đơn, đối tác, SKU..."
            className="w-full h-9 pl-9 pr-3 text-xs bg-slate-50/80 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 transition-colors"
          />
        </div>

        <button
          type="button"
          onClick={onOpenNotifications}
          className="inline-flex items-center gap-2 h-9 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
        >
          <Bell className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span className="hidden sm:inline">Thông báo Team</span>
          {pendingNotificationCount > 0 && (
            <span className="font-mono tabular-nums text-[11px] font-semibold text-red-600">
              {pendingNotificationCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenNewOrder}
          className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Tạo đơn hàng</span>
        </button>
      </div>
    </header>
  );
};
