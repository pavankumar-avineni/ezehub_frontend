export const INSUFFICIENT_ROLE_MESSAGE = 'You do not have permission to make this change.';

export function getErrorBody(error) {
  return error?.response?.data || null;
}

export function isFeatureLockedError(error) {
  const e = error?.response?.data?.errors;
  return error?.response?.status === 403 && Array.isArray(e) && e.some((x) => x?.code === 'FEATURE_NOT_ENABLED');
}

export function isPasswordChangeRequired(error) {
  const e = error?.response?.data?.errors;
  return error?.response?.status === 403 && Array.isArray(e) && e.some((x) => x?.code === 'PASSWORD_CHANGE_REQUIRED');
}

export function lockedFeatureCode(error) {
  return error?.response?.data?.errors?.find((x) => x?.code === 'FEATURE_NOT_ENABLED')?.feature || null;
}

const FIELD_LABELS = {
  address: 'Street Address',
  code: 'Short Code',
  name: 'Name',
  pgName: 'PG / Building Name',
  firstName: 'First Name',
  lastName: 'Last Name',
  email: 'Email',
  phone: 'Phone Number',
  password: 'Password',
  currentPassword: 'Current Password',
  newPassword: 'New Password',
  rentAmount: 'Monthly Rent',
  depositAmount: 'Advance Deposit',
  advanceRent: 'Advance Rent',
  amount: 'Amount',
  bedId: 'Bed',
  roomId: 'Room',
  floorId: 'Floor',
  buildingId: 'Building',
  capacity: 'Sharing Capacity',
  number: 'Number',
  label: 'Label',
  upiId: 'UPI ID',
  upiNumber: 'UPI Number',
  title: 'Title',
  description: 'Description',
  category: 'Category',
  city: 'City',
  state: 'State',
  pincode: 'Pincode',
};

function cleanFieldName(rawField) {
  if (!rawField) return '';
  const stripped = String(rawField).replace(/^(body|params|query)\./i, '').trim();
  const key = stripped.split('.').pop();
  if (FIELD_LABELS[key]) return FIELD_LABELS[key];
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/[_-]+/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase())
    .trim();
}

function humanizeMessage(rawMsg, rawField) {
  let msg = String(rawMsg || '').trim();
  // Strip inline "body.field:" prefix if backend embedded it in message
  const prefixMatch = msg.match(/^(?:body|params|query)\.([a-zA-Z0-9_.]+)\s*:\s*(.+)$/i);
  if (prefixMatch) {
    rawField = rawField || prefixMatch[1];
    msg = prefixMatch[2].trim();
  }

  msg = msg
    .replace(/^building_id already exists$/i, 'A floor with this number already exists in your property.')
    .replace(/^email already exists$/i, 'An account with this email already exists.')
    .replace(/^phone already exists$/i, 'This phone number is already registered.')
    .replace(/^code already exists$/i, 'This short code is already in use.')
    .replace(/^([a-z_]+) already exists$/i, 'This entry already exists.')
    .replace(/^String must contain at least (\d+) character\(s\)$/i, 'must be at least $1 characters')
    .replace(/^String must contain at most (\d+) character\(s\)$/i, 'must be at most $1 characters')
    .replace(/^Number must be greater than or equal to (\d+)$/i, 'must be $1 or more')
    .replace(/^Number must be less than or equal to (\d+)$/i, 'must be $1 or less')
    .replace(/^Number must be greater than (\d+)$/i, 'must be greater than $1')
    .replace(/^Expected number, received .*$/i, 'must be a valid number')
    .replace(/^Invalid email$/i, 'must be a valid email address')
    .replace(/^Required$/i, 'is required');

  const label = cleanFieldName(rawField);
  if (!label) return msg;
  if (msg.toLowerCase().startsWith(label.toLowerCase())) return msg;
  return `${label} ${msg.charAt(0).toLowerCase()}${msg.slice(1)}`;
}

/** Human readable message for any axios error. */
export function errorMessage(error) {
  if (!error) return '';
  const data = error.response?.data;
  if (error.response?.status === 403 && data?.message === 'Insufficient role') return INSUFFICIENT_ROLE_MESSAGE;
  if (data?.errors?.length) {
    return data.errors
      .map((e) => humanizeMessage(e.message, e.field))
      .filter(Boolean)
      .join('. ') || humanizeMessage(data.message) || 'Please check your input and try again.';
  }
  return humanizeMessage(data?.message || error.message || 'Something went wrong');
}

/** 422 validation errors as { field: message } for inline form display. */
export function fieldErrors(error) {
  const out = {};
  if (error?.response?.status !== 422) return out;
  (error.response.data?.errors || []).forEach((e) => {
    const key = e.field ? String(e.field).replace(/^(body|params|query)\./i, '') : '';
    if (key && !out[key]) out[key] = humanizeMessage(e.message, key);
  });
  return out;
}
