import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileWarning,
  FileCheck2,
  CircleDashed,
} from 'lucide-react';
import {
  DocumentStatus,
  OrderPriority,
  PaymentStatus,
} from '../types/order';

export const PaymentStatusText: React.FC<{ status: PaymentStatus }> = ({
  status,
}) => {
  switch (status) {
    case 'Đã thanh toán':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
          <span>Đã thanh toán</span>
        </span>
      );
    case 'Thanh toán một phần':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0 text-amber-600" />
          <span>TT một phần</span>
        </span>
      );
    case 'Quá hạn thanh toán':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-red-600" />
          <span>Quá hạn TT</span>
        </span>
      );
    case 'Chưa thanh toán':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
          <CircleDashed className="w-3.5 h-3.5 shrink-0 text-slate-400" />
          <span>Chưa thanh toán</span>
        </span>
      );
  }
};

export const DocumentStatusText: React.FC<{ status: DocumentStatus }> = ({
  status,
}) => {
  switch (status) {
    case 'Đã hoàn tất':
    case 'Đã lưu trữ':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
          <FileCheck2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
          <span>{status}</span>
        </span>
      );
    case 'Thiếu chứng từ':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
          <FileWarning className="w-3.5 h-3.5 shrink-0 text-red-600" />
          <span>Thiếu chứng từ</span>
        </span>
      );
    case 'Đang kiểm duyệt':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0 text-blue-600" />
          <span>Đang kiểm duyệt</span>
        </span>
      );
    case 'Chờ tiếp nhận':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
          <CircleDashed className="w-3.5 h-3.5 shrink-0 text-amber-600" />
          <span>Chờ tiếp nhận</span>
        </span>
      );
  }
};

export const PriorityLabel: React.FC<{ priority: OrderPriority }> = ({
  priority,
}) => {
  if (priority === 'Khẩn cấp') {
    return (
      <span className="text-[11px] font-semibold text-red-700 whitespace-nowrap">
        Khẩn cấp
      </span>
    );
  }
  if (priority === 'Ưu tiên') {
    return (
      <span className="text-[11px] font-medium text-amber-700 whitespace-nowrap">
        Ưu tiên
      </span>
    );
  }
  return null;
};
