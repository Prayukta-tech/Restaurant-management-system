import { sql } from 'drizzle-orm';
import {
  bigserial,
  bigint,
  boolean,
  check,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', [
  'ADMIN',
  'MANAGER',
  'WAITER',
  'CASHIER',
  'KITCHEN',
  'CUSTOMER',
]);

export const tableStatusEnum = pgEnum('table_status', [
  'AVAILABLE',
  'OCCUPIED',
  'RESERVED',
  'CLEANING',
]);

export const reservationStatusEnum = pgEnum('reservation_status', [
  'CONFIRMED',
  'SEATED',
  'CANCELLED',
  'COMPLETED',
]);

export const orderTypeEnum = pgEnum('order_type', ['DINE_IN', 'TAKEAWAY']);

export const orderStatusEnum = pgEnum('order_status', [
  'DRAFT',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'SERVED',
  'PAID',
  'CANCELLED',
]);

export const orderItemStatusEnum = pgEnum('order_item_status', [
  'QUEUED',
  'COOKING',
  'READY',
  'SERVED',
  'CANCELLED',
]);

export const paymentModeEnum = pgEnum('payment_mode', ['CASH', 'CARD', 'UPI']);

export const paymentStatusEnum = pgEnum('payment_status', [
  'INITIATED',
  'SUCCESS',
  'FAILED',
  'REFUNDED',
]);

export const usersMaster = pgTable('users_master', {
  userId: bigserial('user_id', { mode: 'number' }).primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  username: varchar('username', { length: 50 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: userRoleEnum('role').notNull(),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const customers = pgTable('customers', {
  customerId: bigserial('customer_id', { mode: 'number' }).primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  phone: varchar('phone', { length: 20 }).notNull().unique(),
  email: varchar('email', { length: 100 }),
  visitsCount: integer('visits_count').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const diningTables = pgTable(
  'dining_tables',
  {
    tableId: bigserial('table_id', { mode: 'number' }).primaryKey(),
    tableNumber: varchar('table_number', { length: 10 }).notNull().unique(),
    capacity: integer('capacity').notNull(),
    section: varchar('section', { length: 50 }).notNull().default('Main Hall'),
    status: tableStatusEnum('status').notNull().default('AVAILABLE'),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [check('dining_tables_capacity_check', sql`${table.capacity} > 0`)]
);

export const reservations = pgTable(
  'reservations',
  {
    reservationId: bigserial('reservation_id', { mode: 'number' }).primaryKey(),
    customerId: bigint('customer_id', { mode: 'number' })
      .notNull()
      .references(() => customers.customerId, { onDelete: 'restrict' }),
    tableId: bigint('table_id', { mode: 'number' })
      .notNull()
      .references(() => diningTables.tableId, { onDelete: 'restrict' }),
    reservationTime: timestamp('reservation_time').notNull(),
    partySize: integer('party_size').notNull(),
    status: reservationStatusEnum('status').notNull().default('CONFIRMED'),
    notes: text('notes'),
  },
  (table) => [check('reservations_party_size_check', sql`${table.partySize} > 0`)]
);

export const inventoryStock = pgTable(
  'inventory_stock',
  {
    inventoryId: bigserial('inventory_id', { mode: 'number' }).primaryKey(),
    itemName: varchar('item_name', { length: 120 }).notNull(),
    stockQuantity: numeric('stock_quantity', { precision: 10, scale: 2 }).notNull().default('0.00'),
    reorderLevel: numeric('reorder_level', { precision: 10, scale: 2 }).notNull().default('5.00'),
    unit: varchar('unit', { length: 20 }).notNull(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [check('inventory_stock_qty_check', sql`${table.stockQuantity} >= 0`)]
);

export const menuItems = pgTable(
  'menu_items',
  {
    itemId: bigserial('item_id', { mode: 'number' }).primaryKey(),
    itemCode: varchar('item_code', { length: 20 }).notNull().unique(),
    itemName: varchar('item_name', { length: 120 }).notNull(),
    category: varchar('category', { length: 60 }).notNull(),
    description: text('description'),
    price: numeric('price', { precision: 10, scale: 2 }).notNull(),
    taxRate: numeric('tax_rate', { precision: 5, scale: 2 }).notNull().default('5.00'),
    available: boolean('available').notNull().default(true),
    inventoryId: bigint('inventory_id', { mode: 'number' }).references(
      () => inventoryStock.inventoryId,
      { onDelete: 'set null' }
    ),
    stockUsagePerOrder: numeric('stock_usage_per_order', { precision: 10, scale: 2 })
      .notNull()
      .default('1.00'),
  },
  (table) => [check('menu_items_price_check', sql`${table.price} >= 0`)]
);

export const orders = pgTable('orders', {
  orderId: bigserial('order_id', { mode: 'number' }).primaryKey(),
  orderNumber: varchar('order_number', { length: 30 }).notNull().unique(),
  customerId: bigint('customer_id', { mode: 'number' }).references(() => customers.customerId, {
    onDelete: 'set null',
  }),
  tableId: bigint('table_id', { mode: 'number' }).references(() => diningTables.tableId, {
    onDelete: 'set null',
  }),
  staffId: bigint('staff_id', { mode: 'number' }).references(() => usersMaster.userId, {
    onDelete: 'set null',
  }),
  orderType: orderTypeEnum('order_type').notNull().default('DINE_IN'),
  orderDatetime: timestamp('order_datetime').notNull().defaultNow(),
  status: orderStatusEnum('status').notNull().default('CONFIRMED'),
  subtotal: numeric('subtotal', { precision: 10, scale: 2 }).notNull().default('0.00'),
  discountAmount: numeric('discount_amount', { precision: 10, scale: 2 }).notNull().default('0.00'),
  cgstAmount: numeric('cgst_amount', { precision: 10, scale: 2 }).notNull().default('0.00'),
  sgstAmount: numeric('sgst_amount', { precision: 10, scale: 2 }).notNull().default('0.00'),
  totalAmount: numeric('total_amount', { precision: 10, scale: 2 }).notNull().default('0.00'),
});

export const orderItems = pgTable(
  'order_items',
  {
    orderItemId: bigserial('order_item_id', { mode: 'number' }).primaryKey(),
    orderId: bigint('order_id', { mode: 'number' })
      .notNull()
      .references(() => orders.orderId, { onDelete: 'cascade' }),
    itemId: bigint('item_id', { mode: 'number' })
      .notNull()
      .references(() => menuItems.itemId, { onDelete: 'restrict' }),
    quantity: integer('quantity').notNull(),
    unitPrice: numeric('unit_price', { precision: 10, scale: 2 }).notNull(),
    notes: varchar('notes', { length: 255 }),
    itemStatus: orderItemStatusEnum('item_status').notNull().default('QUEUED'),
  },
  (table) => [check('order_items_qty_check', sql`${table.quantity} > 0`)]
);

export const payments = pgTable(
  'payments',
  {
    paymentId: bigserial('payment_id', { mode: 'number' }).primaryKey(),
    orderId: bigint('order_id', { mode: 'number' })
      .notNull()
      .references(() => orders.orderId, { onDelete: 'restrict' }),
    invoiceNumber: varchar('invoice_number', { length: 30 }).unique(),
    idempotencyKey: varchar('idempotency_key', { length: 100 }).notNull().unique(),
    amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
    mode: paymentModeEnum('mode').notNull(),
    status: paymentStatusEnum('status').notNull().default('INITIATED'),
    gatewayRef: varchar('gateway_ref', { length: 100 }),
    paidAt: timestamp('paid_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('payments_order_success_uidx')
      .on(table.orderId)
      .where(sql`${table.status} = 'SUCCESS'`),
  ]
);

export const feedback = pgTable(
  'feedback',
  {
    feedbackId: bigserial('feedback_id', { mode: 'number' }).primaryKey(),
    orderId: bigint('order_id', { mode: 'number' }).references(() => orders.orderId, {
      onDelete: 'set null',
    }),
    customerId: bigint('customer_id', { mode: 'number' }).references(() => customers.customerId, {
      onDelete: 'set null',
    }),
    rating: integer('rating').notNull(),
    comment: text('comment').notNull().default(''),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [check('feedback_rating_check', sql`${table.rating} BETWEEN 1 AND 5`)]
);

export const auditLogs = pgTable('audit_logs', {
  logId: bigserial('log_id', { mode: 'number' }).primaryKey(),
  userId: bigint('user_id', { mode: 'number' }).references(() => usersMaster.userId, {
    onDelete: 'set null',
  }),
  action: varchar('action', { length: 100 }).notNull(),
  entity: varchar('entity', { length: 50 }).notNull(),
  details: text('details').notNull(),
  timestamp: timestamp('timestamp').notNull().defaultNow(),
});

export const restaurantSettings = pgTable('restaurant_settings', {
  settingId: bigserial('setting_id', { mode: 'number' }).primaryKey(),
  restaurantName: varchar('restaurant_name', { length: 120 }).notNull().default('Darbar-e-Khaas'),
  openTime: varchar('open_time', { length: 10 }).notNull().default('11:00'),
  closeTime: varchar('close_time', { length: 10 }).notNull().default('23:30'),
  statusMode: varchar('status_mode', { length: 12 }).notNull().default('AUTO'),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});
