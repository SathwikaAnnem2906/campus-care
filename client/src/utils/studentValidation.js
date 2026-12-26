export const USN_VALIDATION_CONFIG = {
  collegeCodes: ['BR'],
  // Leave empty to accept any 2-6 uppercase department code (e.g., CD, CS, AI, EC, ME)
  allowedDepartmentCodes: [],
  minDeptLength: 2,
  maxDeptLength: 6,
  minRollDigits: 2,
  maxRollDigits: 4,
};

export function validateUSN(rawUsn, customConfig = {}) {
  const cfg = { ...USN_VALIDATION_CONFIG, ...customConfig };
  const normalized = String(rawUsn || '').trim().toUpperCase();

  if (!normalized) {
    return { valid: false, normalized: '', error: 'USN / Student ID is required.' };
  }

  if (/\s/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'USN cannot contain spaces (example: 3BR24CD102).',
    };
  }

  const codesPattern = cfg.collegeCodes.length ? cfg.collegeCodes.join('|') : '[A-Z]{2,4}';
  const pattern = new RegExp(
    `^(\\d)(${codesPattern})(\\d{2})([A-Z]{${cfg.minDeptLength},${cfg.maxDeptLength}})(\\d{${cfg.minRollDigits},${cfg.maxRollDigits}})$`
  );

  const match = normalized.match(pattern);
  if (!match) {
    return {
      valid: false,
      normalized,
      error: `Enter a valid USN (e.g., 3BR24CD102, 3BR25CS101, 3BR26AI105). Must use ${cfg.collegeCodes.join('/')} + 2-digit year + dept code + roll number.`,
    };
  }

  const [, , , , departmentCode, rollNumber] = match;

  if (cfg.allowedDepartmentCodes.length > 0 && !cfg.allowedDepartmentCodes.includes(departmentCode)) {
    return {
      valid: false,
      normalized,
      error: `Unsupported department code "${departmentCode}".`,
    };
  }

  if (/^0+$/.test(rollNumber)) {
    return {
      valid: false,
      normalized,
      error: 'USN ending number cannot be all zeros.',
    };
  }

  return { valid: true, normalized, error: '' };
}

export function validateStudentName(rawName) {
  const normalized = String(rawName || '')
    .trim()
    .replace(/\s+/g, ' ');

  if (!normalized) {
    return { valid: false, normalized: '', error: 'Full name is required.' };
  }

  if (!/^[A-Za-z]+(?: [A-Za-z]+)*$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Name must contain only alphabetic letters and spaces (no numbers or special characters).',
    };
  }

  if (normalized.length < 2 || normalized.length > 100) {
    return {
      valid: false,
      normalized,
      error: 'Name must be between 2 and 100 characters.',
    };
  }

  return { valid: true, normalized, error: '' };
}

export function validateEmailAddress(rawEmail) {
  const normalized = String(rawEmail || '').trim().toLowerCase();

  if (!normalized) {
    return { valid: false, normalized: '', error: 'Email address is required.' };
  }

  if (normalized.includes('..')) {
    return { valid: false, normalized, error: 'Please enter a valid email address.' };
  }

  const emailRegex =
    /^[a-z0-9](?:[a-z0-9._%+-]*[a-z0-9])?@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;

  if (!emailRegex.test(normalized)) {
    return { valid: false, normalized, error: 'Please enter a valid email address.' };
  }

  const parts = normalized.split('@');
  const domainParts = parts[1].split('.');
  const tld = domainParts[domainParts.length - 1];
  if (!tld || tld.length < 2 || /^\d+$/.test(tld)) {
    return { valid: false, normalized, error: 'Please enter a valid email domain.' };
  }

  return { valid: true, normalized, error: '' };
}
