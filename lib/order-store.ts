import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { get, put } from '@vercel/blob';

export interface OrderRecord {
  id: string;
  date: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  address: string;
  shippingAddress?: ShippingAddress;
  paymentMethod?: 'prepaid' | 'cod';
  payment?: unknown;
  shipment?: unknown;
  lifecycleStatus?: 'placed' | 'cancelled' | 'return_requested' | 'returned';
  cancellation?: OrderActionState;
  returnRequest?: OrderActionState;
  refund?: OrderActionState;
  items: unknown[];
  total: number;
  isNew: boolean;
  status?: 'new' | 'finished';
  finishedAt?: string;
}

export interface OrderActionState {
  status?: string;
  reason?: string;
  requestedAt?: string;
  completedAt?: string;
  error?: string;
  providerResponse?: unknown;
  [key: string]: unknown;
}

export interface ShipmentState {
  status?: string;
  [key: string]: unknown;
}

export interface ShippingAddress {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
}

export interface OrderInput {
  id?: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  address: string;
  shippingAddress?: ShippingAddress;
  paymentMethod?: 'prepaid' | 'cod';
  payment?: unknown;
  shipment?: unknown;
  items: unknown[];
  total: number;
}

const ORDERS_BLOB_PATH = 'customer/orders.json';
const BLOB_TIMEOUT_MS = 10000;

function getLocalDataDirectory() {
  if (isProduction()) {
    return path.join(process.env.TMPDIR || os.tmpdir(), 'rishabh-shop', 'data');
  }

  return path.join(process.cwd(), 'data');
}

const ordersFile = path.join(getLocalDataDirectory(), 'orders.json');

function hasBlobConfig() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

function isProduction() {
  return process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
}

async function withBlobTimeout<T>(operation: Promise<T>) {
  let timeoutId: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error('Vercel Blob request timed out.')), BLOB_TIMEOUT_MS);
  });

  try {
    return await Promise.race([operation, timeout]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

function normalizeOrders(value: unknown): OrderRecord[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is OrderRecord => {
    if (!item || typeof item !== 'object') return false;
    const order = item as OrderRecord;
    return Boolean(order.id && order.date && order.customerName && order.customerEmail && Array.isArray(order.items));
  });
}

function mergeOrders(...orderLists: OrderRecord[][]) {
  const ordersById = new Map<string, OrderRecord>();

  for (const orders of orderLists) {
    for (const order of orders) {
      ordersById.set(order.id, order);
    }
  }

  return Array.from(ordersById.values()).sort((a, b) => {
    const dateA = new Date(a.date).getTime();
    const dateB = new Date(b.date).getTime();
    return dateA - dateB;
  });
}

async function streamToText(stream: ReadableStream<Uint8Array>) {
  return new Response(stream).text();
}

async function ensureOrdersFile() {
  const dir = path.dirname(ordersFile);
  await fs.mkdir(dir, { recursive: true });
  try {
    await fs.access(ordersFile);
  } catch {
    try {
      await fs.writeFile(ordersFile, '[]', 'utf8');
    } catch (error) {
      // In serverless/prod environments the filesystem may be read-only.
      // Swallow EROFS here and allow callers to fall back to blob or in-memory behavior.
      if ((error as NodeJS.ErrnoException).code === 'EROFS') {
        console.warn('Local orders file is not writable (read-only filesystem).', error);
        return;
      }

      throw error;
    }
  }
}

async function readLocalOrders(): Promise<OrderRecord[]> {
  try {
    await ensureOrdersFile();
    const data = await fs.readFile(ordersFile, 'utf8');
    return normalizeOrders(JSON.parse(data));
  } catch (error) {
    // If file cannot be read (missing or read-only), return empty list so callers
    // can rely on blob storage or treat as no persisted orders.
    console.warn('Could not read local orders file; returning empty orders list.', error);
    return [];
  }
}

async function writeLocalOrders(orders: OrderRecord[]): Promise<void> {
  try {
    await ensureOrdersFile();
    await fs.writeFile(ordersFile, JSON.stringify(normalizeOrders(orders), null, 2), 'utf8');
  } catch (error) {
    // Swallow EROFS (read-only filesystem) and do not fail the request; rely on Blob
    // storage in production or in-memory behavior.
    if ((error as NodeJS.ErrnoException).code === 'EROFS') {
      console.warn('Local orders file is not writable (read-only filesystem). Skipping local write.', error);
      return;
    }

    throw error;
  }
}

export async function readOrders(): Promise<OrderRecord[]> {
  const localOrders = await readLocalOrders();

  if (hasBlobConfig()) {
    try {
      const result = await withBlobTimeout(get(ORDERS_BLOB_PATH, { access: 'public' }));
      if (!result || result.statusCode !== 200 || !result.stream) {
        throw new Error('Blob returned no stream.');
      }

      const text = await streamToText(result.stream);
      if (!text.trim()) {
        throw new Error('Blob contained no data.');
      }

      const blobOrders = normalizeOrders(JSON.parse(text));
      return mergeOrders(blobOrders, localOrders);
    } catch (error) {
      console.warn('Vercel Blob orders read failed; falling back to local storage.', error);
    }
  }

  return localOrders;
}

export async function writeOrders(orders: OrderRecord[]): Promise<void> {
  const normalizedOrders = normalizeOrders(orders);
  let blobWriteError: unknown = null;

  if (hasBlobConfig()) {
    try {
      await withBlobTimeout(
        put(ORDERS_BLOB_PATH, JSON.stringify(normalizedOrders, null, 2), {
          access: 'public',
          allowOverwrite: true,
          contentType: 'application/json',
          cacheControlMaxAge: 30,
        })
      );
    } catch (error) {
      blobWriteError = error;
      console.error('Vercel Blob orders write failed.', error);
    }
  }

  await writeLocalOrders(normalizedOrders);

  if (blobWriteError && isProduction()) {
    throw new Error('Could not save orders to Vercel Blob. Please try again.');
  }
}

export async function saveOrder(order: OrderInput): Promise<OrderRecord> {
  const orders = await readOrders();
  const newOrder: OrderRecord = {
    id: order.id || `order_${Date.now()}`,
    date: new Date().toISOString(),
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    address: order.address,
    shippingAddress: order.shippingAddress,
    paymentMethod: order.paymentMethod,
    payment: order.payment,
    shipment: order.shipment,
    lifecycleStatus: 'placed',
    items: order.items,
    total: order.total,
    isNew: true,
    status: 'new',
  };
  orders.push(newOrder);
  await writeOrders(orders);
  return newOrder;
}

export async function replaceOrder(updatedOrder: OrderRecord): Promise<OrderRecord> {
  const orders = await readOrders();
  const orderIndex = orders.findIndex((order) => order.id === updatedOrder.id);

  if (orderIndex === -1) {
    throw new Error('Order not found.');
  }

  orders[orderIndex] = updatedOrder;
  await writeOrders(orders);
  return updatedOrder;
}

export async function updateOrderStatus(orderId: string, status: 'new' | 'finished'): Promise<OrderRecord> {
  const orders = await readOrders();
  const orderIndex = orders.findIndex((order) => order.id === orderId);

  if (orderIndex === -1) {
    throw new Error('Order not found.');
  }

  const updatedOrder: OrderRecord = {
    ...orders[orderIndex],
    status,
    isNew: status === 'new',
    finishedAt: status === 'finished' ? new Date().toISOString() : undefined,
  };

  orders[orderIndex] = updatedOrder;
  await writeOrders(orders);
  return updatedOrder;
}

export async function deleteOrder(orderId: string): Promise<OrderRecord[]> {
  const orders = await readOrders();
  const nextOrders = orders.filter((order) => order.id !== orderId);

  await writeOrders(nextOrders);
  return nextOrders;
}

export async function clearOrders(): Promise<OrderRecord[]> {
  await writeOrders([]);
  return [];
}

export async function updateOrderShipment(orderId: string, shipment: ShipmentState): Promise<OrderRecord> {
  const orders = await readOrders();
  const orderIndex = orders.findIndex((order) => order.id === orderId);

  if (orderIndex === -1) {
    throw new Error('Order not found.');
  }

  const updatedOrder: OrderRecord = {
    ...orders[orderIndex],
    shipment,
  };

  orders[orderIndex] = updatedOrder;
  await writeOrders(orders);
  return updatedOrder;
}
