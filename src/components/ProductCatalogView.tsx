import React, { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import {
  CatalogProduct,
  Order,
  ProductCategory,
} from '../types/order';
import { PRODUCT_CATEGORIES } from '../data/seedData';
import { formatCurrencyVND } from '../utils/orderMetrics';

interface ProductCatalogViewProps {
  catalog: CatalogProduct[];
  orders: Order[];
  onAddProduct: (product: CatalogProduct) => void;
}

export const ProductCatalogView: React.FC<ProductCatalogViewProps> = ({
  catalog,
  orders,
  onAddProduct,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<
    ProductCategory | 'all'
  >('all');
  const [localSearch, setLocalSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  const [newSku, setNewSku] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<ProductCategory>(
    'Thiết bị công nghiệp'
  );
  const [newUnit, setNewUnit] = useState('Chiếc');
  const [newPrice, setNewPrice] = useState(1000000);
  const [newLeadTime, setNewLeadTime] = useState(3);
  const [newStock, setNewStock] = useState<'Sẵn hàng' | 'Đặt trước' | 'Cần nhập'>('Sẵn hàng');
  const [newSpecs, setNewSpecs] = useState('');

  // Compute live demand across current orders
  const demandBySku = useMemo(() => {
    const map = new Map<string, { totalQty: number; orderCount: number; revenue: number }>();
    orders.forEach((order) => {
      const seenInOrder = new Set<string>();
      order.items.forEach((item) => {
        const prev = map.get(item.sku) ?? {
          totalQty: 0,
          orderCount: 0,
          revenue: 0,
        };
        map.set(item.sku, {
          totalQty: prev.totalQty + item.quantity,
          orderCount: prev.orderCount + (seenInOrder.has(item.sku) ? 0 : 1),
          revenue: prev.revenue + item.quantity * item.unitPrice,
        });
        seenInOrder.add(item.sku);
      });
    });
    return map;
  }, [orders]);

  const filteredCatalog = useMemo(() => {
    const q = localSearch.trim().toLowerCase();
    return catalog.filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory)
        return false;
      if (q) {
        const hay = `${p.sku} ${p.name} ${p.category} ${p.specs}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalog, selectedCategory, localSearch]);

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSku.trim() || !newName.trim()) return;
    onAddProduct({
      id: `cat-${Date.now()}`,
      sku: newSku.trim().toUpperCase(),
      name: newName.trim(),
      category: newCategory,
      unit: newUnit.trim() || 'Chiếc',
      standardPrice: Math.max(0, newPrice),
      leadTimeDays: Math.max(1, newLeadTime),
      stockStatus: newStock,
      specs: newSpecs.trim() || 'Tiêu chuẩn kỹ thuật nhà sản xuất',
    });
    setNewSku('');
    setNewName('');
    setNewSpecs('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-5">
      {/* Category Tabs & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              selectedCategory === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tất cả ({catalog.length})
          </button>
          {PRODUCT_CATEGORIES.map((cat) => {
            const count = catalog.filter((p) => p.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Tìm mã SKU, tên sản phẩm..."
              className="w-full h-9 pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm mã hàng</span>
          </button>
        </div>
      </div>

      {/* Inline Add Product Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateProduct}
          className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Thêm sản phẩm mới vào danh mục
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs text-slate-500 hover:text-slate-900"
            >
              Đóng
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Mã SKU *
              </label>
              <input
                type="text"
                required
                value={newSku}
                onChange={(e) => setNewSku(e.target.value)}
                placeholder="VD: TB-HMI-700"
                className="w-full h-8 px-2.5 text-xs font-mono bg-white border border-slate-200 rounded"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Tên sản phẩm *
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="VD: Màn hình điều khiển HMI 7 inch"
                className="w-full h-8 px-2.5 text-xs bg-white border border-slate-200 rounded"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Danh mục
              </label>
              <select
                value={newCategory}
                onChange={(e) =>
                  setNewCategory(e.target.value as ProductCategory)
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

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Đơn vị tính
              </label>
              <input
                type="text"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                className="w-full h-8 px-2.5 text-xs bg-white border border-slate-200 rounded"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Đơn giá niêm yết (VND)
              </label>
              <input
                type="number"
                min={0}
                step={50000}
                value={newPrice}
                onChange={(e) => setNewPrice(Number(e.target.value) || 0)}
                className="w-full h-8 px-2.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Lead time chuẩn (ngày)
              </label>
              <input
                type="number"
                min={1}
                value={newLeadTime}
                onChange={(e) => setNewLeadTime(Number(e.target.value) || 1)}
                className="w-full h-8 px-2.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Tình trạng kho
              </label>
              <select
                value={newStock}
                onChange={(e) =>
                  setNewStock(
                    e.target.value as 'Sẵn hàng' | 'Đặt trước' | 'Cần nhập'
                  )
                }
                className="w-full h-8 px-2 text-xs bg-white border border-slate-200 rounded"
              >
                <option value="Sẵn hàng">Sẵn hàng</option>
                <option value="Đặt trước">Đặt trước</option>
                <option value="Cần nhập">Cần nhập</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-end">
            <div className="flex-1 w-full">
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Thông số kỹ thuật chi tiết
              </label>
              <input
                type="text"
                value={newSpecs}
                onChange={(e) => setNewSpecs(e.target.value)}
                placeholder="Mô tả quy cách, tiêu chuẩn, chứng từ đi kèm..."
                className="w-full h-8 px-2.5 text-xs bg-white border border-slate-200 rounded"
              />
            </div>
            <button
              type="submit"
              className="h-8 px-4 text-xs font-semibold text-white bg-blue-700 rounded hover:bg-blue-800 whitespace-nowrap"
            >
              Lưu sản phẩm
            </button>
          </div>
        </form>
      )}

      {/* Product Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                <th className="py-3 px-4 whitespace-nowrap">Mã SKU</th>
                <th className="py-3 px-4">Sản phẩm & Quy cách chi tiết</th>
                <th className="py-3 px-4 whitespace-nowrap">Danh mục</th>
                <th className="py-3 px-4 whitespace-nowrap">Tình trạng kho</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Lead time</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Đơn giá chuẩn</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Đang đặt trong đơn</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filteredCatalog.map((prod) => {
                const demand = demandBySku.get(prod.sku);
                return (
                  <tr key={prod.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap align-top">
                      {prod.sku}
                    </td>
                    <td className="py-3 px-4 align-top">
                      <div className="font-semibold text-slate-900">
                        {prod.name}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {prod.specs}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap align-top">
                      {prod.category}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap align-top">
                      <span
                        className={`font-medium ${
                          prod.stockStatus === 'Sẵn hàng'
                            ? 'text-emerald-700'
                            : prod.stockStatus === 'Đặt trước'
                            ? 'text-amber-700'
                            : 'text-red-700'
                        }`}
                      >
                        {prod.stockStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap align-top">
                      {prod.leadTimeDays} ngày
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap align-top">
                      {formatCurrencyVND(prod.standardPrice)}
                      <span className="text-[11px] font-normal text-slate-400">
                        {' '}
                        / {prod.unit}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap align-top">
                      {demand ? (
                        <div>
                          <div className="font-mono tabular-nums font-semibold text-slate-900">
                            {demand.totalQty} {prod.unit}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {demand.orderCount} đơn · {formatCurrencyVND(demand.revenue)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">Chưa phát sinh</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
