export type PaymentStatus =
  | 'Chưa thanh toán'
  | 'Thanh toán một phần'
  | 'Đã thanh toán'
  | 'Quá hạn thanh toán';

export type DocumentStatus =
  | 'Chờ tiếp nhận'
  | 'Đang kiểm duyệt'
  | 'Thiếu chứng từ'
  | 'Đã hoàn tất'
  | 'Đã lưu trữ';

export type StageStatus =
  | 'Chưa bắt đầu'
  | 'Đang xử lý'
  | 'Hoàn thành';

export type OrderPriority = 'Bình thường' | 'Ưu tiên' | 'Khẩn cấp';

export type ProductCategory =
  | 'Thiết bị công nghiệp'
  | 'Linh kiện điện tử'
  | 'Vật tư đóng gói'
  | 'Nguyên vật liệu'
  | 'Phụ tùng cơ khí';

export interface StaffMember {
  id: string;
  name: string;
  role: string;
  department: string;
  email: string;
  phone: string;
  avatarUrl: string;
  initials: string;
}

export interface OrderItem {
  id: string;
  sku: string;
  productName: string;
  category: ProductCategory;
  unit: string;
  quantity: number;
  unitPrice: number;
}

export interface WorkflowStage {
  id: string;
  stepOrder: number;
  title: string;
  department: string;
  deadline: string; // YYYY-MM-DD
  completedDate?: string; // YYYY-MM-DD
  status: StageStatus;
  assigneeId: string;
  note?: string;
}

export interface DocumentChecklistItem {
  id: string;
  name: string;
  required: boolean;
  received: boolean;
  updatedAt?: string;
}

export interface Order {
  id: string;
  orderCode: string;
  orderDate: string; // YYYY-MM-DD
  overallDeadline: string; // YYYY-MM-DD
  partnerName: string;
  partnerCompany: string;
  partnerTaxCode: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  shippingAddress: string;
  paymentStatus: PaymentStatus;
  paidAmount: number;
  paymentDueDate: string; // YYYY-MM-DD
  documentStatus: DocumentStatus;
  documents: DocumentChecklistItem[];
  assigneeId: string;
  items: OrderItem[];
  stages: WorkflowStage[];
  priority: OrderPriority;
  notes: string;
}

export interface CatalogProduct {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  unit: string;
  standardPrice: number;
  leadTimeDays: number;
  stockStatus: 'Sẵn hàng' | 'Đặt trước' | 'Cần nhập';
  specs: string;
}

export type NotificationUrgency = 'Nhắc nhở' | 'Ưu tiên' | 'Khẩn cấp';

export interface TeamNotification {
  id: string;
  createdAt: string; // ISO timestamp
  recipientIds: string[]; // Staff IDs or ['all']
  senderName: string;
  orderId?: string;
  orderCode?: string;
  stageId?: string;
  stageTitle?: string;
  title: string;
  message: string;
  urgency: NotificationUrgency;
  browserPushDelivered: boolean;
  acknowledgedBy: string[]; // Staff IDs who confirmed
}

export interface NotificationSettings {
  browserPushEnabled: boolean;
  autoNotifyOverdueOnLoad: boolean;
  remindBeforeHours: 24 | 48;
}

export interface PushDraftContext {
  recipientIds?: string[];
  orderId?: string;
  stageId?: string;
  urgency?: NotificationUrgency;
  title?: string;
  message?: string;
}

export type ActiveTab =
  | 'dashboard'
  | 'orders'
  | 'overdue'
  | 'catalog'
  | 'partners';
