// Database ids are positive integers (1, 2, 3 ...). Form fields, <select> values, route params
// and query strings are always strings, so convert at the edge with these helpers.

/** Positive integer id from a string/number, or null when it is empty, NaN or not a positive integer. */
export function toId(value) {
  if (value === '' || value === null || value === undefined || typeof value === 'boolean') return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** True when both values are the same valid id (works across "5" and 5). */
export const sameId = (a, b) => {
  const x = toId(a);
  return x !== null && x === toId(b);
};

/** Array of valid ids from any list of strings/numbers (invalid entries are dropped). */
export const toIdList = (values) => (Array.isArray(values) ? values.map(toId).filter((v) => v !== null) : []);

/** Body-ready value: a number, or undefined when empty/invalid so the key is omitted from JSON. */
export const idOrUndefined = (value) => toId(value) ?? undefined;

// Keys that end in "Id" but are NOT database ids (they stay strings).
const STRING_ID_KEYS = new Set([
  'deviceId', 'publicId', 'fileKey', 'categoryId', 'subCategoryId', 'entityId',
  'transactionId', 'orderId', 'razorpayOrderId', 'razorpayPaymentId', 'keyId',
]);

const isIdKey = (key) => (key === 'id' || /Ids?$/.test(key)) && !STRING_ID_KEYS.has(key);

const isPlainObject = (v) => v !== null && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype;

/**
 * Safety net for JSON request bodies: numeric strings under id keys (buildingId, roomId,
 * itemIds[] ...) are sent as numbers. Anything that is not a clean positive integer is left
 * untouched so validation errors still reach the user.
 */
export function numberifyIds(value, key = '') {
  if (Array.isArray(value)) {
    return value.map((v) => (isIdKey(key) && typeof v === 'string' && /^[1-9]\d*$/.test(v) ? Number(v) : numberifyIds(v, '')));
  }
  if (isPlainObject(value)) {
    const out = {};
    Object.keys(value).forEach((k) => { out[k] = numberifyIds(value[k], k); });
    return out;
  }
  if (isIdKey(key) && typeof value === 'string' && /^[1-9]\d*$/.test(value)) return Number(value);
  return value;
}
