export type Role = "customer" | "barista" | "admin";

export type OrderStatus =
  | "pending"
  | "preparing"
  | "ready"
  | "completed"
  | "cancelled";

export const ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "preparing",
  "ready",
  "completed",
  "cancelled",
];

/** Allowed order status transitions (enforced server-side). */
export const STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

export const PRODUCT_CATEGORIES = [
  "Espresso",
  "Latte",
  "Mocha",
  "Cold Brew",
  "Specialty",
  "Pastry",
] as const;

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  category: string;
  isAvailable: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CartLine {
  productId: string;
  name: string;
  price: number;
  imageUrl: string;
  quantity: number;
}

export interface OrderItemDTO {
  id: string;
  productId: string | null;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface OrderDTO {
  id: string;
  status: OrderStatus;
  totalAmount: number;
  trackingRef: string;
  createdAt: string;
  updatedAt: string;
  customerName?: string;
  customerFirstName?: string;
  items: OrderItemDTO[];
}

export interface TrackedOrder {
  trackingRef: string;
  status: OrderStatus;
  totalAmount: number;
  createdAt: string;
  updatedAt: string;
  customerFirstName: string;
  items: Array<{ productName: string; quantity: number; subtotal: number }>;
}

export interface Analytics {
  today: {
    orders: number;
    revenue: number;
    pending: number;
    completed: number;
    cancelled: number;
  };
  daily: Array<{ date: string; orders: number; revenue: number }>;
  weekly: Array<{ weekStart: string; orders: number; revenue: number }>;
  monthly: Array<{ month: string; orders: number; revenue: number }>;
}

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
  orderCount: number;
}
