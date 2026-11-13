import React, { useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  CatalogProduct,
  DocumentStatus,
  Order,
  OrderItem,
  OrderPriority,
  PaymentStatus,
  ProductCategory,
  StaffMember,
} from '../types/order';
import {
  PRODUCT_CATEGORIES,
  STANDARD_WORKFLOW_TEMPLATES,
} from '../data/seedData';
import {
  addDaysToISO,
  formatCurrencyVND,
  getTodayISO,
} from '../utils/orderMetrics';

interface OrderFormModalProps {
  existingOrders: Order[];
  catalog: CatalogProduct[];
  staffList: StaffMember[];
  onClose: () => void;
  onCreateOrder: (newOrder: Order) => void;
}

export const OrderFormModal: React.FC<OrderFormModalProps> = ({
  existingOrders,
  catalog,
  staffList,
  onClose,
  onCreateOrder,
}) => {
  const today = getTodayISO();
  const nextNumber = 849 + existingOrders.length;
  const [orderCode, setOrderCode] = useState(`DH-2026-0${nextNumber}`);
  const [orderDate, setOrderDate] = useState(today);
  const [priority, setPriority] = useState<OrderPriority>('Bình thường');
  const [assigneeId, setAssigneeId] = useState(staffList[0]?.id ?? 'staff-1');

  const [partnerName, setPartnerName] = useState('');
  const [partnerCompany, setPartnerCompany] = useState('');
  const [partnerTaxCode, setPartnerTaxCode] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');

  const [paymentStatus, setPaymentStatus] =
    useState<PaymentStatus>('Chưa thanh toán');
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [paymentDueDate, setPaymentDueDate] = useState(
    addDaysToISO(today, 10)
  );
  const [documentStatus, setDocumentStatus] =
    useState<DocumentStatus>('Chờ tiếp nhận');
  const [notes, setNotes] = useState('');

  const [items, setItems] = useState<OrderItem[]>([
    {
      id: `item-${Date.now()}`,
      sku: catalog[0]?.sku ?? 'SP-001',
      productName: catalog[0]?.name ?? '',
      category: catalog[0]?.category ?? 'Thiết bị công nghiệp',
      unit: catalog[0]?.unit ?? 'Chiếc',
      quantity: 1,
      unitPrice: catalog[0]?.standardPrice ?? 0,
    },
  ]);

  const [stageDeadlines, setStageDeadlines] = useState<
    { stepOrder: number; title: string; department: string; deadline: string; assigneeId: string }[]
  >(() =>
    STANDARD_WORKFLOW_TEMPLATES.map((tpl) => ({
      stepOrder: tpl.stepOrder,
      title: tpl.title,
      department: tpl.department,
      deadline: addDaysToISO(today, tpl.defaultOffsetDays),
      assigneeId:
        tpl.stepOrder === 2 || tpl.stepOrder === 5
          ? 'staff-3'
          : tpl.stepOrder === 3 || tpl.stepOrder === 4
          ? 'staff-2'
          : 'staff-1',
    }))
  );

  const [formError, setFormError] = useState<string | null>(null);

  const existingPartners = useMemo(() => {
    const map = new Map<string, Order>();
    existingOrders.forEach((o) => {
      if (!map.has(o.partnerName)) map.set(o.partnerName, o);
    });
    return Array.from(map.values());
  }, [existingOrders]);

  const totalOrderValue = items.reduce(
    (sum, it) => sum + it.quantity * it.unitPrice,
    0
  );

  const handlePrefillPartner = (partnerKey: string) => {
    const found = existingPartners.find((p) => p.partnerName === partnerKey);
    if (!found) return;
    setPartnerName(found.partnerName);
    setPartnerCompany(found.partnerCompany);
    setPartnerTaxCode(found.partnerTaxCode);
    setContactName(found.contactName);
    setContactPhone(found.contactPhone);
    setContactEmail(found.contactEmail);
    setShippingAddress(found.shippingAddress);
  };

  const handleSelectCatalogProduct = (itemIndex: number, sku: string) => {
    const product = catalog.find((p) => p.sku === sku);
    if (!product) return;
    setItems((prev) =>
      prev.map((it, idx) =>
        idx === itemIndex
          ? {
              ...it,
              sku: product.sku,
              productName: product.name,
              category: product.category,
              unit: product.unit,
              unitPrice: product.standardPrice,
            }
          : it
      )
    );
  };

  const handleAddItemRow = () => {
    const defaultProd = catalog[0];
    setItems((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}-${prev.length}`,
        sku: defaultProd?.sku ?? '',
        productName: defaultProd?.name ?? '',
        category: defaultProd?.category ?? 'Thiết bị công nghiệp',
        unit: defaultProd?.unit ?? 'Chiếc',
        quantity: 1,
        unitPrice: defaultProd?.standardPrice ?? 0,
      },
    ]);
  };

  const handleRemoveItemRow = (idx: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleOrderDateChange = (newDate: string) => {
    setOrderDate(newDate);
    setPaymentDueDate(addDaysToISO(newDate, 10));
    setStageDeadlines((prev) =>
      prev.map((st, idx) => ({
        ...st,
        deadline: addDaysToISO(
          newDate,
          STANDARD_WORKFLOW_TEMPLATES[idx]?.defaultOffsetDays ?? (idx + 1) * 2
        ),
      }))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderCode.trim() || !partnerName.trim() || !contactName.trim() || !contactPhone.trim()) {
      setFormError('Vui lòng nhập đầy đủ Mã đơn hàng, Tên đối tác, Người liên hệ và Số điện thoại.');
      return;
    }
    if (items.some((it) => !it.sku.trim() || !it.productName.trim() || it.quantity <= 0)) {
      setFormError('Mỗi dòng sản phẩm phải có mã SKU, tên hàng và số lượng lớn hơn 0.');
      return;
    }

    const overallDeadline =
      stageDeadlines[stageDeadlines.length - 1]?.deadline ??
      addDaysToISO(orderDate, 10);

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderCode: orderCode.trim(),
      orderDate,
      overallDeadline,
      partnerName: partnerName.trim(),
      partnerCompany: partnerCompany.trim() || partnerName.trim(),
      partnerTaxCode: partnerTaxCode.trim() || 'Đang cập nhật',
      contactName: contactName.trim(),
      contactPhone: contactPhone.trim(),
      contactEmail: contactEmail.trim() || 'chua-cap-nhat@partner.vn',
      shippingAddress: shippingAddress.trim() || 'Giao tại kho đối tác',
      paymentStatus,
      paidAmount:
        paymentStatus === 'Đã thanh toán' ? totalOrderValue : paidAmount,
      paymentDueDate,
      documentStatus,
      documents: [
        { id: `d1-${Date.now()}`, name: 'Hợp đồng kinh tế ký số', required: true, received: false },
        { id: `d2-${Date.now()}`, name: 'Chứng chỉ xuất xứ CO/CQ', required: true, received: false },
        { id: `d3-${Date.now()}`, name: 'Biên bản giao nhận kho', required: true, received: false },
        { id: `d4-${Date.now()}`, name: 'Hóa đơn GTGT điện tử', required: true, received: false },
      ],
      assigneeId,
      items,
      stages: stageDeadlines.map((st, idx) => ({
        id: `stg-${Date.now()}-${idx}`,
        stepOrder: st.stepOrder,
        title: st.title,
        department: st.department,
        deadline: st.deadline,
        status: idx === 0 ? 'Đang xử lý' : 'Chưa bắt đầu',
        assigneeId: st.assigneeId,
      })),
      priority,
      notes: notes.trim(),
    };

    onCreateOrder(newOrder);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-4xl max-h-[90vh] bg-white border border-slate-200 rounded-lg flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Tạo đơn hàng mới & Thiết lập deadline hạng mục
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Nhập thông tin đối tác, mã hàng chi tiết và phân bổ deadline cho từng bước xử lý
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-200/70"
            aria-label="Đóng biểu mẫu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {formError && (
            <div className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md">
              {formError}
            </div>
          )}

          {/* 1. Order Core Info */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Mã đơn hàng *
              </label>
              <input
                type="text"
                value={orderCode}
                onChange={(e) => setOrderCode(e.target.value)}
                className="w-full h-9 px-3 text-xs font-mono font-semibold bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Ngày tháng năm đặt *
              </label>
              <input
                type="date"
                value={orderDate}
                onChange={(e) => handleOrderDateChange(e.target.value)}
                className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Mức ưu tiên
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as OrderPriority)}
                className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-600"
              >
                <option value="Bình thường">Bình thường</option>
                <option value="Ưu tiên">Ưu tiên</option>
                <option value="Khẩn cấp">Khẩn cấp</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Người phụ trách chính
              </label>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-600"
              >
                {staffList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 2. Partner & Contact */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-900">
                Thông tin đối tác & Liên hệ
              </h3>
              <select
                aria-label="Chọn nhanh đối tác cũ"
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) handlePrefillPartner(e.target.value);
                }}
                className="h-7 px-2 text-[11px] bg-slate-50 border border-slate-200 rounded text-slate-700"
              >
                <option value="" disabled>
                  Điền nhanh từ đối tác có sẵn...
                </option>
                {existingPartners.map((p) => (
                  <option key={p.id} value={p.partnerName}>
                    {p.partnerName} ({p.contactName})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">
                  Tên viết tắt đối tác *
                </label>
                <input
                  type="text"
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  placeholder="VD: Cơ Khí Tân Phát"
                  className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 mb-1">
                  Tên đầy đủ doanh nghiệp
                </label>
                <input
                  type="text"
                  value={partnerCompany}
                  onChange={(e) => setPartnerCompany(e.target.value)}
                  placeholder="Công ty TNHH..."
                  className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 mb-1">
                  Mã số thuế
                </label>
                <input
                  type="text"
                  value={partnerTaxCode}
                  onChange={(e) => setPartnerTaxCode(e.target.value)}
                  placeholder="031..."
                  className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 mb-1">
                  Người liên hệ *
                </label>
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Anh/Chị..."
                  className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 mb-1">
                  Số điện thoại *
                </label>
                <input
                  type="text"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="090..."
                  className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 mb-1">
                  Email liên hệ
                </label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="contact@company.vn"
                  className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-600 mb-1">
                Địa chỉ giao nhận
              </label>
              <input
                type="text"
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="Số nhà, đường, KCN, tỉnh/thành phố..."
                className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          {/* 3. Line Items */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">
                Chi tiết mã hàng & Danh mục sản phẩm
              </h3>
              <button
                type="button"
                onClick={handleAddItemRow}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm mã hàng</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  className="p-3 bg-slate-50 border border-slate-200 rounded-md grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
                >
                  <div className="md:col-span-3">
                    <label className="block text-[10px] text-slate-500 mb-1">
                      Chọn từ danh mục
                    </label>
                    <select
                      value={
                        catalog.some((c) => c.sku === item.sku) ? item.sku : ''
                      }
                      onChange={(e) =>
                        handleSelectCatalogProduct(idx, e.target.value)
                      }
                      className="w-full h-8 px-2 text-xs bg-white border border-slate-200 rounded"
                    >
                      <option value="">-- Nhập tùy chỉnh --</option>
                      {catalog.map((p) => (
                        <option key={p.id} value={p.sku}>
                          {p.sku} · {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-[10px] text-slate-500 mb-1">
                      Mã SKU
                    </label>
                    <input
                      type="text"
                      value={item.sku}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((it, i) =>
                            i === idx ? { ...it, sku: e.target.value } : it
                          )
                        )
                      }
                      className="w-full h-8 px-2 text-xs font-mono bg-white border border-slate-200 rounded"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-[10px] text-slate-500 mb-1">
                      Tên sản phẩm
                    </label>
                    <input
                      type="text"
                      value={item.productName}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((it, i) =>
                            i === idx
                              ? { ...it, productName: e.target.value }
                              : it
                          )
                        )
                      }
                      className="w-full h-8 px-2 text-xs bg-white border border-slate-200 rounded"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-[10px] text-slate-500 mb-1">
                      Danh mục
                    </label>
                    <select
                      value={item.category}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((it, i) =>
                            i === idx
                              ? {
                                  ...it,
                                  category: e.target.value as ProductCategory,
                                }
                              : it
                          )
                        )
                      }
                      className="w-full h-8 px-2 text-xs bg-white border border-slate-200 rounded"
                    >
                      {PRODUCT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-1">
                    <label className="block text-[10px] text-slate-500 mb-1">
                      SL ({item.unit})
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={item.quantity}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((it, i) =>
                            i === idx
                              ? { ...it, quantity: Math.max(1, Number(e.target.value) || 1) }
                              : it
                          )
                        )
                      }
                      className="w-full h-8 px-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded"
                    />
                  </div>

                  <div className="md:col-span-1 flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => handleRemoveItemRow(idx)}
                      disabled={items.length <= 1}
                      className="h-8 w-8 flex items-center justify-center text-slate-400 hover:text-red-600 disabled:opacity-30"
                      title="Xóa dòng sản phẩm"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="md:col-span-12 flex items-center justify-between text-[11px] pt-1 border-t border-slate-200/80">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500">Đơn giá (VND):</span>
                      <input
                        type="number"
                        min={0}
                        step={10000}
                        value={item.unitPrice}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((it, i) =>
                              i === idx
                                ? { ...it, unitPrice: Math.max(0, Number(e.target.value) || 0) }
                                : it
                            )
                          )
                        }
                        className="w-32 h-7 px-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded"
                      />
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      Thành tiền: {formatCurrencyVND(item.quantity * item.unitPrice)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end text-sm font-bold text-slate-900 font-mono tabular-nums">
              Tổng cộng: {formatCurrencyVND(totalOrderValue)}
            </div>
          </div>

          {/* 4. Payment & Documents */}
          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Trạng thái thanh toán
              </label>
              <select
                value={paymentStatus}
                onChange={(e) =>
                  setPaymentStatus(e.target.value as PaymentStatus)
                }
                className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded"
              >
                <option value="Chưa thanh toán">Chưa thanh toán</option>
                <option value="Thanh toán một phần">Thanh toán một phần</option>
                <option value="Đã thanh toán">Đã thanh toán</option>
                <option value="Quá hạn thanh toán">Quá hạn thanh toán</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Số tiền đã thanh toán
              </label>
              <input
                type="number"
                min={0}
                value={
                  paymentStatus === 'Đã thanh toán'
                    ? totalOrderValue
                    : paidAmount
                }
                disabled={paymentStatus === 'Đã thanh toán'}
                onChange={(e) =>
                  setPaidAmount(Math.max(0, Number(e.target.value) || 0))
                }
                className="w-full h-9 px-3 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Hạn thanh toán
              </label>
              <input
                type="date"
                value={paymentDueDate}
                onChange={(e) => setPaymentDueDate(e.target.value)}
                className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Trạng thái hồ sơ
              </label>
              <select
                value={documentStatus}
                onChange={(e) =>
                  setDocumentStatus(e.target.value as DocumentStatus)
                }
                className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded"
              >
                <option value="Chờ tiếp nhận">Chờ tiếp nhận</option>
                <option value="Đang kiểm duyệt">Đang kiểm duyệt</option>
                <option value="Thiếu chứng từ">Thiếu chứng từ</option>
                <option value="Đã hoàn tất">Đã hoàn tất</option>
                <option value="Đã lưu trữ">Đã lưu trữ</option>
              </select>
            </div>
          </div>

          {/* 5. Stage Deadlines */}
          <div className="pt-4 border-t border-slate-200 space-y-2.5">
            <div>
              <h3 className="text-xs font-bold text-slate-900">
                Deadline cụ thể cho từng hạng mục xử lý
              </h3>
              <p className="text-[11px] text-slate-500">
                Thiết lập mốc thời gian cam kết cho từng bộ phận để theo dõi điểm nghẽn SLA
              </p>
            </div>

            <div className="border border-slate-200 rounded-md divide-y divide-slate-200">
              {stageDeadlines.map((st, idx) => (
                <div
                  key={st.stepOrder}
                  className="px-3 py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center text-xs"
                >
                  <div className="sm:col-span-5 font-medium text-slate-800">
                    <span className="font-mono text-slate-400 mr-1.5">
                      0{st.stepOrder}.
                    </span>
                    {st.title}
                  </div>
                  <div className="sm:col-span-3">
                    <select
                      aria-label={`Phụ trách bước ${st.stepOrder}`}
                      value={st.assigneeId}
                      onChange={(e) =>
                        setStageDeadlines((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, assigneeId: e.target.value }
                              : row
                          )
                        )
                      }
                      className="w-full h-7 px-2 text-xs bg-white border border-slate-200 rounded"
                    >
                      {staffList.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <input
                      type="date"
                      aria-label={`Deadline bước ${st.stepOrder}`}
                      value={st.deadline}
                      onChange={(e) =>
                        setStageDeadlines((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, deadline: e.target.value }
                              : row
                          )
                        )
                      }
                      className="w-full h-7 px-2 text-xs font-mono bg-white border border-slate-200 rounded"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Ghi chú đơn hàng
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Yêu cầu đặc biệt về chứng từ, đóng gói hoặc lịch giao..."
              className="w-full p-2.5 text-xs bg-white border border-slate-200 rounded"
            />
          </div>

          {/* Footer Submit */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800"
            >
              Lưu & Kích hoạt quy trình
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
