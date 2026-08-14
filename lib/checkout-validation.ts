export interface CheckoutAddressInput {
  line1?: unknown;
  line2?: unknown;
  city?: unknown;
  state?: unknown;
  pincode?: unknown;
  country?: unknown;
}

export interface CheckoutCustomerInput {
  customerName?: unknown;
  customerEmail?: unknown;
  customerPhone?: unknown;
  shippingAddress?: CheckoutAddressInput;
}

const GMAIL_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9._%+-]{0,62}[a-zA-Z0-9])?@gmail\.com$/i;
const PHONE_RE = /^[6-9]\d{9}$/;
const PINCODE_RE = /^[1-9]\d{5}$/;
const ADDRESS_WORD_RE = /[a-zA-Z]{3,}/g;
const HOUSE_OR_STREET_RE = /\d|house|flat|door|no\.?|road|rd\.?|street|st\.?|lane|layout|cross|main|block|sector|apartment|apt|building|bldg|colony|circle|near/i;
const ADDRESS_JUNK_RE = /^(?:test|testing|asdf|qwerty|abcd|abc|xyz|na|n\/a|none|null|dummy|fake|same|address)$/i;
const REPEATED_CHAR_RE = /(.)\1{4,}/i;

export function cleanCheckoutString(value: unknown) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
}

export function isValidGmail(value: unknown) {
  const email = cleanCheckoutString(value).toLowerCase();
  return GMAIL_RE.test(email) && !email.includes('..');
}

export function isValidIndianPhone(value: unknown) {
  return PHONE_RE.test(cleanCheckoutString(value));
}

export function isValidIndianPincode(value: unknown) {
  return PINCODE_RE.test(cleanCheckoutString(value));
}

function hasEnoughRealWords(value: string, minimumWords: number) {
  return (value.match(ADDRESS_WORD_RE) || []).length >= minimumWords;
}

function looksLikeJunk(value: string) {
  const cleaned = value.toLowerCase().replace(/[^a-z0-9/]+/g, ' ').trim();
  return (
    !cleaned ||
    ADDRESS_JUNK_RE.test(cleaned) ||
    REPEATED_CHAR_RE.test(cleaned) ||
    new Set(cleaned.replace(/[^a-z0-9]/g, '')).size < 4
  );
}

export function validateCheckoutContactAndAddress(input: CheckoutCustomerInput) {
  const customerName = cleanCheckoutString(input.customerName);
  const customerEmail = cleanCheckoutString(input.customerEmail).toLowerCase();
  const customerPhone = cleanCheckoutString(input.customerPhone);
  const shippingAddress = input.shippingAddress || {};
  const line1 = cleanCheckoutString(shippingAddress.line1);
  const line2 = cleanCheckoutString(shippingAddress.line2);
  const city = cleanCheckoutString(shippingAddress.city);
  const state = cleanCheckoutString(shippingAddress.state);
  const pincode = cleanCheckoutString(shippingAddress.pincode);
  const country = cleanCheckoutString(shippingAddress.country) || 'India';

  if (!customerName || !customerEmail || !customerPhone || !line1 || !city || !state || !pincode) {
    return { valid: false as const, message: 'Please fill in all required checkout fields.' };
  }

  if (customerName.length < 3 || !hasEnoughRealWords(customerName, 1) || looksLikeJunk(customerName)) {
    return { valid: false as const, message: 'Please enter your real full name.' };
  }

  if (!isValidGmail(customerEmail)) {
    return { valid: false as const, message: 'Please enter a valid Gmail address for checkout.' };
  }

  if (!isValidIndianPhone(customerPhone)) {
    return { valid: false as const, message: 'Please enter a valid 10 digit Indian mobile number.' };
  }

  if (!isValidIndianPincode(pincode)) {
    return { valid: false as const, message: 'Please enter a valid 6 digit Indian pincode.' };
  }

  if (line1.length < 12 || !hasEnoughRealWords(line1, 2) || !HOUSE_OR_STREET_RE.test(line1) || looksLikeJunk(line1)) {
    return {
      valid: false as const,
      message: 'Please enter a complete house/flat number and street address.',
    };
  }

  if (line2 && (line2.length < 4 || looksLikeJunk(line2))) {
    return { valid: false as const, message: 'Please enter a valid landmark or leave it blank.' };
  }

  if (city.length < 3 || !/^[a-zA-Z ]+$/.test(city) || looksLikeJunk(city)) {
    return { valid: false as const, message: 'Please enter a valid city name.' };
  }

  if (state.length < 3 || !/^[a-zA-Z ]+$/.test(state) || looksLikeJunk(state)) {
    return { valid: false as const, message: 'Please enter a valid state name.' };
  }

  if (line1.toLowerCase() === city.toLowerCase() || line1.toLowerCase() === state.toLowerCase()) {
    return { valid: false as const, message: 'Please enter the full delivery address, not only city or state.' };
  }

  return {
    valid: true as const,
    normalized: {
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress: {
        line1,
        line2,
        city,
        state,
        pincode,
        country,
      },
      address: [line1, line2, city, state, pincode, country].filter(Boolean).join(', '),
    },
  };
}
