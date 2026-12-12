import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { DEMO_PASSWORD } from '../src/db/seed.js';

describe('Darbar-e-Khaas RMS — Full Integration & SRS Verification', () => {
  let server;
  let dbConn;
  let baseUrl;
  const tokens = {};

  before(async () => {
    const instance = await createApp({ dataDir: 'memory://', seed: true });
    server = instance.server;
    dbConn = instance.dbConn;

    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    for (const username of ['admin', 'manager', 'waiter', 'cashier', 'kitchen', 'customer']) {
      const res = await api('/api/auth/login', {
        method: 'POST',
        body: { username, password: DEMO_PASSWORD },
      });
      assert.equal(res.status, 200);
      assert.equal(res.data.user.passwordHash, undefined);
      tokens[username] = res.data.token;
    }
  });

  after(async () => {
    await new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    await dbConn.close();
  });

  async function api(path, { token, ...options } = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    };
    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    return { status: res.status, data };
  }

  it('1. Enforces Login & RBAC (401 on bad password, 403 when Waiter calls Admin endpoints)', async () => {
    const badLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: 'wrong-password' },
    });
    assert.equal(badLogin.status, 401);

    const noAuth = await api('/api/users');
    assert.equal(noAuth.status, 401);

    const waiterUsers = await api('/api/users', { token: tokens.waiter });
    assert.equal(waiterUsers.status, 403);

    const waiterAudit = await api('/api/audit-logs', { token: tokens.waiter });
    assert.equal(waiterAudit.status, 403);

    const adminUsers = await api('/api/users', { token: tokens.admin });
    assert.equal(adminUsers.status, 200);
    assert.ok(adminUsers.data.every((u) => u.passwordHash === undefined));
  });

  it('2. Enforces atomic concurrent table allocation (409 conflict on double booking)', async () => {
    const tablesRes = await api('/api/tables', { token: tokens.waiter });
    const availableTable = tablesRes.data.find((t) => t.status === 'AVAILABLE');
    assert.ok(availableTable);

    // Fire two concurrent allocation requests for the same AVAILABLE table
    const [r1, r2] = await Promise.all([
      api(`/api/tables/${availableTable.tableId}/status`, {
        method: 'PATCH',
        token: tokens.waiter,
        body: { status: 'OCCUPIED', requireAvailable: true },
      }),
      api(`/api/tables/${availableTable.tableId}/status`, {
        method: 'PATCH',
        token: tokens.waiter,
        body: { status: 'OCCUPIED', requireAvailable: true },
      }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [200, 409]);

    // Release back to AVAILABLE for subsequent tests
    const release = await api(`/api/tables/${availableTable.tableId}/status`, {
      method: 'PATCH',
      token: tokens.waiter,
      body: { status: 'AVAILABLE' },
    });
    assert.equal(release.status, 200);
  });

  it('3. Rejects entire order atomically when any unavailable menu item is included', async () => {
    const beforeOrders = await api('/api/orders', { token: tokens.waiter });
    const menuRes = await api('/api/menu');
    const availableItem = menuRes.data.find((m) => m.available);
    const unavailableItem = menuRes.data.find((m) => !m.available);
    assert.ok(availableItem && unavailableItem);

    const tablesRes = await api('/api/tables', { token: tokens.waiter });
    const freeTable = tablesRes.data.find((t) => t.status === 'AVAILABLE');

    const badOrder = await api('/api/orders', {
      method: 'POST',
      token: tokens.waiter,
      body: {
        orderType: 'DINE_IN',
        tableId: freeTable.tableId,
        items: [
          { itemId: availableItem.itemId, quantity: 1 },
          { itemId: unavailableItem.itemId, quantity: 1 },
        ],
      },
    });
    assert.equal(badOrder.status, 400);

    const afterOrders = await api('/api/orders', { token: tokens.waiter });
    assert.equal(afterOrders.data.length, beforeOrders.data.length);

    // Table must remain AVAILABLE since transaction rolled back
    const afterTables = await api('/api/tables', { token: tokens.waiter });
    const stillFree = afterTables.data.find((t) => t.tableId === freeTable.tableId);
    assert.equal(stillFree.status, 'AVAILABLE');
  });

  it('4. Preserves unitPrice snapshot when menu item price changes after order placement', async () => {
    const menuRes = await api('/api/menu');
    const paneerDish = menuRes.data.find((m) => m.itemCode === 'M201');
    const originalPrice = paneerDish.price;

    const tablesRes = await api('/api/tables', { token: tokens.waiter });
    const freeTable = tablesRes.data.find((t) => t.status === 'AVAILABLE');

    const orderRes = await api('/api/orders', {
      method: 'POST',
      token: tokens.waiter,
      body: {
        orderType: 'DINE_IN',
        tableId: freeTable.tableId,
        customerName: 'Snapshot Test Guest',
        items: [{ itemId: paneerDish.itemId, quantity: 2 }],
      },
    });
    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.data.items[0].unitPrice, originalPrice);

    // Manager increases menu price
    const priceBump = await api(`/api/menu/${paneerDish.itemId}`, {
      method: 'PATCH',
      token: tokens.manager,
      body: { price: originalPrice + 100 },
    });
    assert.equal(priceBump.status, 200);

    // Historical order & bill MUST still show the snapshot price
    const billRes = await api(`/api/orders/${orderRes.data.orderId}/bill`, {
      token: tokens.cashier,
    });
    assert.equal(billRes.status, 200);
    assert.equal(billRes.data.order.items[0].unitPrice, originalPrice);
  });

  it('5. Enforces payment idempotency and supports simulated gateway failure + safe retry', async () => {
    const menuRes = await api('/api/menu');
    const gulabJamun = menuRes.data.find((m) => m.itemCode === 'M501');

    // Create a takeaway order with item linked to Kesar Syrup inventory (stock=4.00, reorder=5.00 or usage=0.15)
    const orderRes = await api('/api/orders', {
      method: 'POST',
      token: tokens.waiter,
      body: {
        orderType: 'TAKEAWAY',
        customerName: 'Idempotency Guest',
        items: [{ itemId: gulabJamun.itemId, quantity: 2 }],
      },
    });
    assert.equal(orderRes.status, 201);
    const orderId = orderRes.data.orderId;
    const idempotencyKey = `test-idem-${Date.now()}`;

    // Simulated gateway failure keeps order unpaid
    const failRes = await api('/api/payments', {
      method: 'POST',
      token: tokens.cashier,
      body: {
        orderId,
        idempotencyKey,
        mode: 'UPI',
        simulateFailure: true,
      },
    });
    assert.equal(failRes.status, 402);
    assert.equal(failRes.data.payment.status, 'FAILED');

    const checkOrder = await api(`/api/orders/${orderId}`, { token: tokens.cashier });
    assert.notEqual(checkOrder.data.status, 'PAID');

    // Retry with SAME idempotencyKey succeeds
    const successRes = await api('/api/payments', {
      method: 'POST',
      token: tokens.cashier,
      body: {
        orderId,
        idempotencyKey,
        mode: 'UPI',
        simulateFailure: false,
      },
    });
    assert.equal(successRes.status, 201);
    assert.equal(successRes.data.payment.status, 'SUCCESS');
    assert.equal(successRes.data.idempotentReplay, false);

    // Duplicate retry with SAME idempotencyKey replays without creating duplicate settlement
    const replayRes = await api('/api/payments', {
      method: 'POST',
      token: tokens.cashier,
      body: {
        orderId,
        idempotencyKey,
        mode: 'UPI',
      },
    });
    assert.equal(replayRes.status, 200);
    assert.equal(replayRes.data.idempotentReplay, true);
    assert.equal(replayRes.data.payment.paymentId, successRes.data.payment.paymentId);
  });

  it('6. Automatically deducts inventory stock and triggers low-stock alert on settlement', async () => {
    const invBefore = await api('/api/inventory', { token: tokens.manager });
    const limeStockBefore = invBefore.data.find((i) => i.itemName.includes('Kagzi Lime'));
    assert.ok(limeStockBefore);

    const menuRes = await api('/api/menu');
    const limeSoda = menuRes.data.find((m) => m.itemCode === 'M401');

    const orderRes = await api('/api/orders', {
      method: 'POST',
      token: tokens.waiter,
      body: {
        orderType: 'TAKEAWAY',
        customerName: 'Inventory Deduction Guest',
        items: [{ itemId: limeSoda.itemId, quantity: 10 }],
      },
    });
    assert.equal(orderRes.status, 201);

    const payRes = await api('/api/payments', {
      method: 'POST',
      token: tokens.cashier,
      body: {
        orderId: orderRes.data.orderId,
        idempotencyKey: `inv-test-${Date.now()}`,
        mode: 'CASH',
      },
    });
    assert.equal(payRes.status, 201);
    assert.ok(payRes.data.lowStockAlerts.some((a) => a.inventoryId === limeStockBefore.inventoryId));

    const invAfter = await api('/api/inventory', { token: tokens.manager });
    const limeStockAfter = invAfter.data.find((i) => i.inventoryId === limeStockBefore.inventoryId);
    const expectedQty = Math.max(0, limeStockBefore.stockQuantity - 10 * limeSoda.stockUsagePerOrder);
    assert.equal(limeStockAfter.stockQuantity, expectedQty);
    assert.equal(limeStockAfter.isLowStock, true);
  });

  it('7. Reads and updates restaurant opening/closing hours with RBAC enforcement', async () => {
    const publicSettings = await api('/api/settings');
    assert.equal(publicSettings.status, 200);
    assert.equal(publicSettings.data.openTime, '11:00');
    assert.equal(publicSettings.data.closeTime, '23:30');

    const waiterAttempt = await api('/api/settings', {
      method: 'PATCH',
      token: tokens.waiter,
      body: { openTime: '10:00', closeTime: '22:00' },
    });
    assert.equal(waiterAttempt.status, 403);

    const adminUpdate = await api('/api/settings', {
      method: 'PATCH',
      token: tokens.admin,
      body: { openTime: '10:30', closeTime: '23:45', statusMode: 'OPEN' },
    });
    assert.equal(adminUpdate.status, 200);
    assert.equal(adminUpdate.data.openTime, '10:30');
    assert.equal(adminUpdate.data.closeTime, '23:45');
    assert.equal(adminUpdate.data.isOpenNow, true);
  });
});
