import 'server-only';

const DEFAULT_SHIPMOZO_API_URL = 'https://shipping-api.com/app/api/v1';
const DEFAULT_CREATE_SHIPMENT_PATH = '/push-order';
const DEFAULT_CANCEL_SHIPMENT_PATH = '/cancel-order';
const DEFAULT_RETURN_SHIPMENT_PATH = '/push-return-order';
const DEFAULT_TIMEOUT_MS = 8000;
const DEFAULT_COD_AMOUNT_TYPE = 'INVOICE_AMOUNT';
const DEFAULT_ITEM_WEIGHT_KG = 0.35;
const PACKAGE_LENGTH_CM = 30;
const PACKAGE_WIDTH_CM = 25;
const PACKAGE_HEIGHT_CM = 3;

export const SHIPMOZO_PICKUP_ADDRESS = {
  company_name: 'RISHABH THE FAMILY SHOP',
  address: 'New B.V.V.S Complex, VIDHAGIRI-BAGALKOT, College circle VIDHYAGIRI-BAGALKOT',
  city: 'Bagalkot',
  state: 'Karnataka',
  country: 'India',
} as const;

type PaymentMethod = 'Prepaid' | 'COD' | 'prepaid' | 'cod';
type AuthMode = 'auto' | 'x-headers' | 'hyphen-headers' | 'snake-headers' | 'basic';

interface ShipmentItem {
  name: string;
  quantity: number;
  price: number;
  sku?: string;
  size?: string;
  weight_kg?: number;
  weightKg?: number;
  weight_grams?: number;
  weightGrams?: number;
}

interface ShipmentDetails {
  order_id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  customer_address: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
    country: string;
  };
  payment_method: PaymentMethod;
  items: ShipmentItem[];
  subtotal?: number;
  tax?: number;
  total?: number;
  total_amount?: number;
  raw_weight_kg?: number;
  razorpay_transaction_id?: string;
  metadata?: Record<string, unknown>;
}

interface ShipmozoCredentials {
  publicKey: string;
  privateKey: string;
}

interface ShipmozoAttempt {
  label: AuthMode;
  headers: Record<string, string>;
}

function getTrimmedEnv(name: string) {
  return process.env[name]?.trim() || '';
}

function getPackageNumber(envName: string, fallback: number) {
  const value = Number(getTrimmedEnv(envName));
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function getShipmozoCredentials(): ShipmozoCredentials {
  return {
    publicKey: getTrimmedEnv('SHIPMOZO_PUBLIC_KEY'),
    privateKey: getTrimmedEnv('SHIPMOZO_PRIVATE_KEY'),
  };
}

function getShipmozoPickupAddressId() {
  return (
    getTrimmedEnv('SHIPMOZO_WAREHOUSE_ID') ||
    getTrimmedEnv('SHIPMOZO_PICKUP_ADDRESS_ID') ||
    getTrimmedEnv('SHIPMOZO_PICKUP_ID') ||
    getTrimmedEnv('SHIPMOZO_PICKUP_LOCATION_ID')
  );
}

function getShipmozoAuthMode(): AuthMode {
  const mode = getTrimmedEnv('SHIPMOZO_AUTH_MODE').toLowerCase();
  return mode === 'x-headers' || mode === 'hyphen-headers' || mode === 'snake-headers' || mode === 'basic' ? mode : 'auto';
}

function toBasicAuth(publicKey: string, privateKey: string) {
  return Buffer.from(`${publicKey}:${privateKey}`, 'utf8').toString('base64');
}

function baseHeaders() {
  return {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
}

function buildAuthAttempt(credentials: ShipmozoCredentials, label: AuthMode): ShipmozoAttempt {
  if (label === 'basic') {
    return {
      label,
      headers: {
        ...baseHeaders(),
        Authorization: `Basic ${toBasicAuth(credentials.publicKey, credentials.privateKey)}`,
      },
    };
  }

  if (label === 'snake-headers') {
    return {
      label,
      headers: {
        ...baseHeaders(),
        public_key: credentials.publicKey,
        private_key: credentials.privateKey,
      },
    };
  }

  if (label === 'hyphen-headers') {
    return {
      label,
      headers: {
        ...baseHeaders(),
        'public-key': credentials.publicKey,
        'private-key': credentials.privateKey,
      },
    };
  }

  return {
    label: 'x-headers',
    headers: {
      ...baseHeaders(),
      'X-Public-Key': credentials.publicKey,
      'X-Private-Key': credentials.privateKey,
    },
  };
}

function getAuthAttempts(credentials: ShipmozoCredentials) {
  const mode = getShipmozoAuthMode();
  const labels: AuthMode[] = mode === 'auto' ? ['hyphen-headers', 'x-headers', 'snake-headers', 'basic'] : [mode];
  return labels.map((label) => buildAuthAttempt(credentials, label));
}

export function buildShipmozoHeaders(publicKey: string, privateKey: string) {
  return buildAuthAttempt({ publicKey, privateKey }, getShipmozoAuthMode()).headers;
}

export function buildShipmozoUrl(pathEnvName = 'SHIPMOZO_CREATE_SHIPMENT_PATH', fallbackPath = DEFAULT_CREATE_SHIPMENT_PATH) {
  const baseUrl = getTrimmedEnv('SHIPMOZO_API_URL') || DEFAULT_SHIPMOZO_API_URL;
  const rawPath = getTrimmedEnv(pathEnvName) || fallbackPath;
  const base = baseUrl.replace(/\/+$/, '');
  const path = rawPath.replace(/^\/+/, '').replace(/\/+$/, '');

  return `${base}/${path}`;
}

function todayForShipmozo() {
  return new Date().toISOString().slice(0, 10);
}

function normalizePaymentType(paymentMethod: PaymentMethod) {
  return paymentMethod === 'cod' || paymentMethod === 'COD' ? 'COD' : 'PREPAID';
}

function money(value: unknown, fallback = 0) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? Number(amount.toFixed(2)) : fallback;
}

function getItemWeightKg(item: ShipmentItem) {
  const kg = Number(item.weight_kg ?? item.weightKg);
  if (Number.isFinite(kg) && kg > 0) {
    return kg;
  }

  const grams = Number(item.weight_grams ?? item.weightGrams);
  if (Number.isFinite(grams) && grams > 0) {
    return grams / 1000;
  }

  return DEFAULT_ITEM_WEIGHT_KG;
}

function getRawCartWeightKg(details: ShipmentDetails) {
  const explicitWeight = Number(details.raw_weight_kg);
  if (Number.isFinite(explicitWeight) && explicitWeight > 0) {
    return explicitWeight;
  }

  return details.items.reduce((sum, item) => {
    const quantity = Number.isFinite(Number(item.quantity)) && item.quantity > 0 ? item.quantity : 1;
    return sum + getItemWeightKg(item) * quantity;
  }, 0);
}

export function roundUpToHalfKg(rawWeightKg: number) {
  if (!Number.isFinite(rawWeightKg) || rawWeightKg <= 0) {
    return 0.5;
  }

  return Math.max(0.5, Math.ceil(rawWeightKg / 0.5) * 0.5);
}

function redactHeaders(headers: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(headers).map(([key, value]) => {
      const sensitive = /authorization|private/i.test(key);
      return [key, sensitive ? '[redacted]' : value];
    })
  );
}

function isAuthFailure(status: number, body: string) {
  return status === 401 || status === 403 || /auth|credential|token|unauthori[sz]ed|forbidden/i.test(body);
}

function summarizeResponseBody(body: string) {
  return body.length > 2000 ? `${body.slice(0, 2000)}... [truncated]` : body;
}

function assertShipmozoSuccess(result: unknown) {
  if (!result || typeof result !== 'object') {
    throw new Error('Shipmozo returned an empty response.');
  }

  const response = result as { result?: unknown; status?: unknown; success?: unknown; message?: unknown; error?: unknown };
  const rejected =
    response.result === '0' ||
    response.result === 0 ||
    response.status === '0' ||
    response.status === 0 ||
    response.success === false;

  if (rejected) {
    const responseJson = JSON.stringify(response);
    const message =
      typeof response.message === 'string' && response.message.toLowerCase() !== 'error'
        ? response.message
        : typeof response.error === 'string'
          ? response.error
          : responseJson;
    throw new Error(`Shipmozo rejected the request: ${message}. Response=${responseJson}`);
  }

  return result;
}

async function postToShipmozo(pathEnvName: string, fallbackPath: string, payload: Record<string, unknown>) {
  const credentials = getShipmozoCredentials();

  if (!credentials.publicKey || !credentials.privateKey) {
    throw new Error('Shipmozo API keys are not configured.');
  }

  const shipmozoUrl = buildShipmozoUrl(pathEnvName, fallbackPath);
  const attempts = getAuthAttempts(credentials);
  const errors: string[] = [];

  for (const attempt of attempts) {
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      Number(process.env.SHIPMOZO_TIMEOUT_MS || DEFAULT_TIMEOUT_MS)
    );

    try {
      const response = await fetch(shipmozoUrl, {
        method: 'POST',
        headers: attempt.headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
        redirect: 'manual',
      });
      const responseText = await response.text();

      if (!response.ok) {
        const errorMessage =
          `Shipmozo request failed. Auth=${attempt.label} Method=POST URL=${shipmozoUrl} ` +
          `Status=${response.status} Body=${summarizeResponseBody(responseText)}`;
        errors.push(errorMessage);
        console.error(errorMessage, { headers: redactHeaders(attempt.headers), payload });

        if (attempts.length > 1 && isAuthFailure(response.status, responseText)) {
          continue;
        }

        throw new Error(errorMessage);
      }

      const json = responseText ? JSON.parse(responseText) : {};
      try {
        return assertShipmozoSuccess(json);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Shipmozo rejected the request.';
        errors.push(`Auth=${attempt.label} ${errorMessage}`);
        console.error('Shipmozo application-level rejection:', {
          auth: attempt.label,
          reason: errorMessage,
          headers: redactHeaders(attempt.headers),
          payload,
          response: json,
        });

        if (attempts.length > 1 && isAuthFailure(200, errorMessage)) {
          continue;
        }

        throw error;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown Shipmozo request failure.';
      const isAbort = error instanceof Error && error.name === 'AbortError';
      if (isAbort) {
        errors.push(`Shipmozo request timed out. Auth=${attempt.label} URL=${shipmozoUrl}`);
      }

      if (attempts.length > 1 && /auth|credential|token|unauthori[sz]ed|forbidden/i.test(message)) {
        continue;
      }

      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  throw new Error(`All Shipmozo authentication attempts failed: ${errors.join(' | ')}`);
}

export function buildShipmozoPayload(details: ShipmentDetails) {
  const pickupAddressId = getShipmozoPickupAddressId();
  const deliveryPincode = details.customer_address.pincode.trim();
  const paymentType = normalizePaymentType(details.payment_method);
  const subtotal = money(details.subtotal, details.items.reduce((sum, item) => sum + item.price * item.quantity, 0));
  const tax = money(details.tax);
  const totalAmount = money(details.total_amount ?? details.total, subtotal + tax);
  const collectableAmount = paymentType === 'COD' ? totalAmount : 0;
  const rawWeightKg = getRawCartWeightKg(details);
  const roundedWeightKg = roundUpToHalfKg(rawWeightKg);
  const roundedWeightGrams = Math.round(roundedWeightKg * 1000);
  const orderDate = todayForShipmozo();
  const productDetail = details.items.map((item) => ({
    name: item.name,
    sku_number: item.sku || '',
    quantity: item.quantity,
    discount: '0',
    hsn: '',
    unit_price: item.price,
    product_category: 'Clothing',
  }));

  return {
    order_id: details.order_id,
    order_date: orderDate,
    consignee_name: details.customer_name,
    consignee_phone: details.customer_phone,
    consignee_alternate_phone: '',
    consignee_email: details.customer_email,
    consignee_address_line_one: details.customer_address.line1,
    consignee_address_line_two: details.customer_address.line2 || '',
    consignee_pin_code: deliveryPincode,
    consignee_city: details.customer_address.city,
    consignee_state: details.customer_address.state,
    product_detail: productDetail,
    payment_type: paymentType,
    cod_amount: paymentType === 'COD' ? String(collectableAmount) : undefined,
    weight: roundedWeightGrams,
    length: PACKAGE_LENGTH_CM,
    width: PACKAGE_WIDTH_CM,
    height: PACKAGE_HEIGHT_CM,
    warehouse_id: pickupAddressId,
    gst_ewaybill_number: '',
    gstin_number: '',
    order_amount: totalAmount,
    shipment_type: 'FORWARD',
  };
}

export async function createShipment(details: ShipmentDetails) {
  const pickupAddressId = getShipmozoPickupAddressId();

  if (!pickupAddressId) {
    throw new Error('Shipmozo warehouse/pickup address ID is not configured. Set SHIPMOZO_WAREHOUSE_ID to the warehouse ID from Shipmozo.');
  }

  const shipmozoUrl = buildShipmozoUrl();
  if (/sandbox|staging|test/i.test(shipmozoUrl)) {
    throw new Error(`Shipmozo URL is not production: ${shipmozoUrl}`);
  }

  return await postToShipmozo('SHIPMOZO_CREATE_SHIPMENT_PATH', DEFAULT_CREATE_SHIPMENT_PATH, buildShipmozoPayload(details));
}

export async function cancelShipment(orderId: string, reason: string) {
  return await postToShipmozo('SHIPMOZO_CANCEL_SHIPMENT_PATH', DEFAULT_CANCEL_SHIPMENT_PATH, {
    order_id: orderId,
    order_number: orderId,
    reason,
  });
}

export async function createReturnShipment(orderId: string, reason: string) {
  return await postToShipmozo('SHIPMOZO_RETURN_SHIPMENT_PATH', DEFAULT_RETURN_SHIPMENT_PATH, {
    order_id: orderId,
    order_number: orderId,
    reason,
  });
}
