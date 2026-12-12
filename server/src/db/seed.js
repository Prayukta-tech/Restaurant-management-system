import bcrypt from 'bcryptjs';
import { count } from 'drizzle-orm';
import { createDbConnection } from './index.js';
import {
  auditLogs,
  customers,
  diningTables,
  feedback,
  inventoryStock,
  menuItems,
  orderItems,
  orders,
  payments,
  reservations,
  usersMaster,
} from './schema.js';

export const DEMO_PASSWORD = 'password123';

export async function seedDatabase(db) {
  const existingUsers = await db.select({ value: count() }).from(usersMaster);
  if (Number(existingUsers[0]?.value || 0) > 0) {
    return false;
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const insertedUsers = await db
    .insert(usersMaster)
    .values([
      { name: 'Vikramaditya Rao', username: 'admin', passwordHash, role: 'ADMIN', active: true },
      { name: 'Ananya Deshmukh', username: 'manager', passwordHash, role: 'MANAGER', active: true },
      { name: 'Rohan Verma', username: 'waiter', passwordHash, role: 'WAITER', active: true },
      { name: 'Meera Nair', username: 'cashier', passwordHash, role: 'CASHIER', active: true },
      { name: 'Chef Kabir Singh', username: 'kitchen', passwordHash, role: 'KITCHEN', active: true },
      { name: 'Aarav Sharma', username: 'customer', passwordHash, role: 'CUSTOMER', active: true },
    ])
    .returning();

  const userByRole = Object.fromEntries(insertedUsers.map((u) => [u.role, u]));

  const insertedCustomers = await db
    .insert(customers)
    .values([
      { name: 'Aarav Sharma', phone: '+91-9876543210', email: 'aarav.sharma@example.in', visitsCount: 5 },
      { name: 'Priya Kulkarni', phone: '+91-9811122233', email: 'priya.k@example.in', visitsCount: 3 },
      { name: 'Siddharth Malhotra', phone: '+91-9822233344', email: 'sid.m@example.in', visitsCount: 2 },
      { name: 'Kavya Iyer', phone: '+91-9833344455', email: 'kavya.iyer@example.in', visitsCount: 7 },
    ])
    .returning();

  const insertedTables = await db
    .insert(diningTables)
    .values([
      { tableNumber: 'T-01', capacity: 2, section: 'Main Hall', status: 'AVAILABLE' },
      { tableNumber: 'T-02', capacity: 2, section: 'Main Hall', status: 'OCCUPIED' },
      { tableNumber: 'T-03', capacity: 4, section: 'Main Hall', status: 'OCCUPIED' },
      { tableNumber: 'T-04', capacity: 4, section: 'Main Hall', status: 'AVAILABLE' },
      { tableNumber: 'T-05', capacity: 4, section: 'Patio', status: 'RESERVED' },
      { tableNumber: 'T-06', capacity: 6, section: 'Patio', status: 'AVAILABLE' },
      { tableNumber: 'T-07', capacity: 4, section: 'Patio', status: 'CLEANING' },
      { tableNumber: 'T-08', capacity: 6, section: 'VIP', status: 'AVAILABLE' },
      { tableNumber: 'T-09', capacity: 8, section: 'VIP', status: 'RESERVED' },
      { tableNumber: 'T-10', capacity: 10, section: 'VIP', status: 'AVAILABLE' },
    ])
    .returning();

  const tableMap = Object.fromEntries(insertedTables.map((t) => [t.tableNumber, t]));

  await db.insert(reservations).values([
    {
      customerId: insertedCustomers[1].customerId,
      tableId: tableMap['T-05'].tableId,
      reservationTime: new Date(Date.now() + 2 * 60 * 60 * 1000),
      partySize: 4,
      status: 'CONFIRMED',
      notes: 'Window-side Patio seating requested',
    },
    {
      customerId: insertedCustomers[3].customerId,
      tableId: tableMap['T-09'].tableId,
      reservationTime: new Date(Date.now() + 4 * 60 * 60 * 1000),
      partySize: 8,
      status: 'CONFIRMED',
      notes: 'Family celebration — anniversary cake at 9 PM',
    },
    {
      customerId: insertedCustomers[0].customerId,
      tableId: tableMap['T-02'].tableId,
      reservationTime: new Date(Date.now() - 30 * 60 * 1000),
      partySize: 2,
      status: 'SEATED',
      notes: 'Regular guest',
    },
  ]);

  const insertedInventory = await db
    .insert(inventoryStock)
    .values([
      { itemName: 'Malai Paneer Cubes', stockQuantity: '24.00', reorderLevel: '6.00', unit: 'kg' },
      { itemName: 'Basmati Aged Rice', stockQuantity: '45.00', reorderLevel: '10.00', unit: 'kg' },
      { itemName: 'Boneless Chicken Thigh', stockQuantity: '18.00', reorderLevel: '8.00', unit: 'kg' },
      { itemName: 'Whole Wheat Atta & Maida Dough', stockQuantity: '60.00', reorderLevel: '20.00', unit: 'portions' },
      { itemName: 'Fresh Kesar & Cardamom Syrup', stockQuantity: '4.00', reorderLevel: '5.00', unit: 'liters' },
      { itemName: 'Kagzi Lime & Mint Crate', stockQuantity: '3.50', reorderLevel: '4.00', unit: 'kg' },
      { itemName: 'Black Lentils (Urad Dal)', stockQuantity: '22.00', reorderLevel: '6.00', unit: 'kg' },
      { itemName: 'Alphonso Mango Pulp', stockQuantity: '14.00', reorderLevel: '5.00', unit: 'liters' },
    ])
    .returning();

  const invByName = Object.fromEntries(insertedInventory.map((i) => [i.itemName, i]));

  const insertedMenu = await db
    .insert(menuItems)
    .values([
      {
        itemCode: 'M101',
        itemName: 'Paneer Tikka Angara',
        category: 'Starters',
        description: 'Charcoal-grilled cottage cheese marinated in Kashmiri chili and hung curd',
        price: '320.00',
        taxRate: '5.00',
        available: true,
        inventoryId: invByName['Malai Paneer Cubes'].inventoryId,
        stockUsagePerOrder: '0.25',
      },
      {
        itemCode: 'M102',
        itemName: 'Murgh Malai Kebab',
        category: 'Starters',
        description: 'Tender chicken morsels glazed with cream, cardamom, and white pepper',
        price: '380.00',
        taxRate: '5.00',
        available: true,
        inventoryId: invByName['Boneless Chicken Thigh'].inventoryId,
        stockUsagePerOrder: '0.30',
      },
      {
        itemCode: 'M103',
        itemName: 'Crispy Lotus Stem Honey Chili',
        category: 'Starters',
        description: 'Wok-tossed lotus stem chips with roasted sesame and spring onion',
        price: '290.00',
        taxRate: '5.00',
        available: true,
        inventoryId: null,
        stockUsagePerOrder: '1.00',
      },
      {
        itemCode: 'M201',
        itemName: 'Paneer Butter Masala',
        category: 'Main Course',
        description: 'Silky tomato-cashew makhani gravy finished with fenugreek & butter',
        price: '390.00',
        taxRate: '5.00',
        available: true,
        inventoryId: invByName['Malai Paneer Cubes'].inventoryId,
        stockUsagePerOrder: '0.30',
      },
      {
        itemCode: 'M202',
        itemName: 'Hyderabadi Chicken Dum Biryani',
        category: 'Main Course',
        description: 'Slow-cooked saffron basmati rice layered with spiced chicken and caramelized onions',
        price: '440.00',
        taxRate: '5.00',
        available: true,
        inventoryId: invByName['Basmati Aged Rice'].inventoryId,
        stockUsagePerOrder: '0.40',
      },
      {
        itemCode: 'M203',
        itemName: 'Dal Makhani Signature',
        category: 'Main Course',
        description: '24-hour slow-simmered black lentils with white butter and cream',
        price: '340.00',
        taxRate: '5.00',
        available: true,
        inventoryId: invByName['Black Lentils (Urad Dal)'].inventoryId,
        stockUsagePerOrder: '0.25',
      },
      {
        itemCode: 'M204',
        itemName: 'Mutton Rogan Josh',
        category: 'Main Course',
        description: 'Kashmiri braised lamb curry infused with saffron and fennel',
        price: '540.00',
        taxRate: '5.00',
        available: true,
        inventoryId: null,
        stockUsagePerOrder: '1.00',
      },
      {
        itemCode: 'M301',
        itemName: 'Garlic Naan',
        category: 'Breads',
        description: 'Clay-oven leavened flatbread brushed with roasted garlic butter',
        price: '85.00',
        taxRate: '5.00',
        available: true,
        inventoryId: invByName['Whole Wheat Atta & Maida Dough'].inventoryId,
        stockUsagePerOrder: '1.00',
      },
      {
        itemCode: 'M302',
        itemName: 'Tandoori Butter Roti',
        category: 'Breads',
        description: 'Crisp whole wheat tandoori flatbread with clarified butter',
        price: '55.00',
        taxRate: '5.00',
        available: true,
        inventoryId: invByName['Whole Wheat Atta & Maida Dough'].inventoryId,
        stockUsagePerOrder: '1.00',
      },
      {
        itemCode: 'M401',
        itemName: 'Fresh Lime Soda',
        category: 'Beverages',
        description: 'Chilled sparkling kagzi lime fizz with sweet & salted masala twist',
        price: '120.00',
        taxRate: '5.00',
        available: true,
        inventoryId: invByName['Kagzi Lime & Mint Crate'].inventoryId,
        stockUsagePerOrder: '0.10',
      },
      {
        itemCode: 'M402',
        itemName: 'Mango Lassi',
        category: 'Beverages',
        description: 'Rich Alphonso mango churned with chilled probiotic curd and pistachio',
        price: '160.00',
        taxRate: '5.00',
        available: true,
        inventoryId: invByName['Alphonso Mango Pulp'].inventoryId,
        stockUsagePerOrder: '0.25',
      },
      {
        itemCode: 'M501',
        itemName: 'Saffron Gulab Jamun (2 pcs)',
        category: 'Desserts',
        description: 'Warm khoya dumplings soaked in rose & saffron cardamom syrup',
        price: '180.00',
        taxRate: '5.00',
        available: true,
        inventoryId: invByName['Fresh Kesar & Cardamom Syrup'].inventoryId,
        stockUsagePerOrder: '0.15',
      },
      {
        itemCode: 'M502',
        itemName: 'Kesar Pista Kulfi',
        category: 'Desserts',
        description: 'Traditional slow-reduced milk ice cream topped with rabri & nuts',
        price: '195.00',
        taxRate: '5.00',
        available: false,
        inventoryId: null,
        stockUsagePerOrder: '1.00',
      },
    ])
    .returning();

  const menuByCode = Object.fromEntries(insertedMenu.map((m) => [m.itemCode, m]));

  // Seed 2 historical PAID orders so reports & dashboard have real financial records
  const paidOrder1Subtotal = 390 + 85 * 2 + 440 + 120 * 2; // 1240
  const paidOrder1Cgst = Number((paidOrder1Subtotal * 0.025).toFixed(2));
  const paidOrder1Sgst = Number((paidOrder1Subtotal * 0.025).toFixed(2));
  const paidOrder1Total = Number((paidOrder1Subtotal + paidOrder1Cgst + paidOrder1Sgst).toFixed(2));

  const [paidOrder1] = await db
    .insert(orders)
    .values({
      orderNumber: 'ORD-2026-1001',
      customerId: insertedCustomers[3].customerId,
      tableId: tableMap['T-01'].tableId,
      staffId: userByRole.WAITER.userId,
      orderType: 'DINE_IN',
      orderDatetime: new Date(Date.now() - 3 * 60 * 60 * 1000),
      status: 'PAID',
      subtotal: paidOrder1Subtotal.toFixed(2),
      discountAmount: '0.00',
      cgstAmount: paidOrder1Cgst.toFixed(2),
      sgstAmount: paidOrder1Sgst.toFixed(2),
      totalAmount: paidOrder1Total.toFixed(2),
    })
    .returning();

  await db.insert(orderItems).values([
    { orderId: paidOrder1.orderId, itemId: menuByCode.M201.itemId, quantity: 1, unitPrice: '390.00', itemStatus: 'SERVED' },
    { orderId: paidOrder1.orderId, itemId: menuByCode.M301.itemId, quantity: 2, unitPrice: '85.00', itemStatus: 'SERVED' },
    { orderId: paidOrder1.orderId, itemId: menuByCode.M202.itemId, quantity: 1, unitPrice: '440.00', itemStatus: 'SERVED' },
    { orderId: paidOrder1.orderId, itemId: menuByCode.M401.itemId, quantity: 2, unitPrice: '120.00', itemStatus: 'SERVED' },
  ]);

  await db.insert(payments).values({
    orderId: paidOrder1.orderId,
    invoiceNumber: 'INV-2026-1212-001',
    idempotencyKey: 'seed-pay-1001',
    amount: paidOrder1Total.toFixed(2),
    mode: 'UPI',
    status: 'SUCCESS',
    gatewayRef: 'UPI-REF-88342019',
    paidAt: new Date(Date.now() - 2.5 * 60 * 60 * 1000),
  });

  const paidOrder2Subtotal = 320 + 340 + 55 * 2 + 180; // 950
  const paidOrder2Discount = 50;
  const paidOrder2Net = paidOrder2Subtotal - paidOrder2Discount; // 900
  const paidOrder2Cgst = Number((paidOrder2Net * 0.025).toFixed(2));
  const paidOrder2Sgst = Number((paidOrder2Net * 0.025).toFixed(2));
  const paidOrder2Total = Number((paidOrder2Net + paidOrder2Cgst + paidOrder2Sgst).toFixed(2));

  const [paidOrder2] = await db
    .insert(orders)
    .values({
      orderNumber: 'ORD-2026-1002',
      customerId: insertedCustomers[2].customerId,
      tableId: null,
      staffId: userByRole.CASHIER.userId,
      orderType: 'TAKEAWAY',
      orderDatetime: new Date(Date.now() - 90 * 60 * 1000),
      status: 'PAID',
      subtotal: paidOrder2Subtotal.toFixed(2),
      discountAmount: paidOrder2Discount.toFixed(2),
      cgstAmount: paidOrder2Cgst.toFixed(2),
      sgstAmount: paidOrder2Sgst.toFixed(2),
      totalAmount: paidOrder2Total.toFixed(2),
    })
    .returning();

  await db.insert(orderItems).values([
    { orderId: paidOrder2.orderId, itemId: menuByCode.M101.itemId, quantity: 1, unitPrice: '320.00', itemStatus: 'SERVED' },
    { orderId: paidOrder2.orderId, itemId: menuByCode.M203.itemId, quantity: 1, unitPrice: '340.00', itemStatus: 'SERVED' },
    { orderId: paidOrder2.orderId, itemId: menuByCode.M302.itemId, quantity: 2, unitPrice: '55.00', itemStatus: 'SERVED' },
    { orderId: paidOrder2.orderId, itemId: menuByCode.M501.itemId, quantity: 1, unitPrice: '180.00', itemStatus: 'SERVED' },
  ]);

  await db.insert(payments).values({
    orderId: paidOrder2.orderId,
    invoiceNumber: 'INV-2026-1212-002',
    idempotencyKey: 'seed-pay-1002',
    amount: paidOrder2Total.toFixed(2),
    mode: 'CARD',
    status: 'SUCCESS',
    gatewayRef: 'CARD-AUTH-550192',
    paidAt: new Date(Date.now() - 80 * 60 * 1000),
  });

  // Active Dine-In Order on T-02 (PREPARING)
  const activeSub1 = 380 + 390 + 85 * 2; // 940
  const [activeOrder1] = await db
    .insert(orders)
    .values({
      orderNumber: 'ORD-2026-1003',
      customerId: insertedCustomers[0].customerId,
      tableId: tableMap['T-02'].tableId,
      staffId: userByRole.WAITER.userId,
      orderType: 'DINE_IN',
      orderDatetime: new Date(Date.now() - 14 * 60 * 1000),
      status: 'PREPARING',
      subtotal: activeSub1.toFixed(2),
      discountAmount: '0.00',
      cgstAmount: (activeSub1 * 0.025).toFixed(2),
      sgstAmount: (activeSub1 * 0.025).toFixed(2),
      totalAmount: (activeSub1 * 1.05).toFixed(2),
    })
    .returning();

  await db.insert(orderItems).values([
    { orderId: activeOrder1.orderId, itemId: menuByCode.M102.itemId, quantity: 1, unitPrice: '380.00', notes: 'Serve hot with mint chutney', itemStatus: 'READY' },
    { orderId: activeOrder1.orderId, itemId: menuByCode.M201.itemId, quantity: 1, unitPrice: '390.00', notes: 'Medium spice', itemStatus: 'COOKING' },
    { orderId: activeOrder1.orderId, itemId: menuByCode.M301.itemId, quantity: 2, unitPrice: '85.00', itemStatus: 'QUEUED' },
  ]);

  // Active Dine-In Order on T-03 (CONFIRMED -> QUEUED on KDS)
  const activeSub2 = 440 * 2 + 120 * 2; // 1120
  const [activeOrder2] = await db
    .insert(orders)
    .values({
      orderNumber: 'ORD-2026-1004',
      customerId: insertedCustomers[1].customerId,
      tableId: tableMap['T-03'].tableId,
      staffId: userByRole.WAITER.userId,
      orderType: 'DINE_IN',
      orderDatetime: new Date(Date.now() - 4 * 60 * 1000),
      status: 'CONFIRMED',
      subtotal: activeSub2.toFixed(2),
      discountAmount: '0.00',
      cgstAmount: (activeSub2 * 0.025).toFixed(2),
      sgstAmount: (activeSub2 * 0.025).toFixed(2),
      totalAmount: (activeSub2 * 1.05).toFixed(2),
    })
    .returning();

  await db.insert(orderItems).values([
    { orderId: activeOrder2.orderId, itemId: menuByCode.M202.itemId, quantity: 2, unitPrice: '440.00', notes: 'Extra raita on side', itemStatus: 'QUEUED' },
    { orderId: activeOrder2.orderId, itemId: menuByCode.M401.itemId, quantity: 2, unitPrice: '120.00', notes: 'Less sugar', itemStatus: 'QUEUED' },
  ]);

  await db.insert(feedback).values([
    {
      orderId: paidOrder1.orderId,
      customerId: insertedCustomers[3].customerId,
      rating: 5,
      comment: 'Paneer Butter Masala and Garlic Naan were phenomenal! Super quick service.',
    },
    {
      orderId: paidOrder2.orderId,
      customerId: insertedCustomers[2].customerId,
      rating: 4,
      comment: 'Dal Makhani had authentic smoky flavor. Takeaway packing was spill-proof.',
    },
  ]);

  await db.insert(auditLogs).values([
    {
      userId: userByRole.ADMIN.userId,
      action: 'SYSTEM_SEED',
      entity: 'DATABASE',
      details: 'Initialized The Grand Gourmet Restaurant master catalog, tables, and staff accounts.',
    },
    {
      userId: userByRole.CASHIER.userId,
      action: 'PAYMENT_SETTLED',
      entity: 'PAYMENTS',
      details: 'Settled ORD-2026-1001 via UPI (INV-2026-1212-001).',
    },
  ]);

  return true;
}

if (process.argv[1] && import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  const conn = await createDbConnection();
  try {
    await conn.runMigrations();
    const seeded = await seedDatabase(conn.db);
    console.log(seeded ? 'Database seeded successfully.' : 'Database already seeded.');
  } finally {
    await conn.close();
  }
}
