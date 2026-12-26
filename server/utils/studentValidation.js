const DEFAULT_USN_CONFIG = {
  collegeCodes: (process.env.USN_COLLEGE_CODES || 'BR')
    .split(',')
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean),
  // Empty list allows any 2-6 uppercase department letters (e.g. CD, CS, AI, EC, ME)
  allowedDepartmentCodes: (process.env.USN_ALLOWED_DEPT_CODES || '')
    .split(',')
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean),
  minDeptLength: Number(process.env.USN_MIN_DEPT_LENGTH || 2),
  maxDeptLength: Number(process.env.USN_MAX_DEPT_LENGTH || 6),
  minRollDigits: Number(process.env.USN_MIN_ROLL_DIGITS || 2),
  maxRollDigits: Number(process.env.USN_MAX_ROLL_DIGITS || 4),
};

function validateUSN(rawUsn, customConfig = {}) {
  const cfg = { ...DEFAULT_USN_CONFIG, ...customConfig };
  const normalized = String(rawUsn || '').trim().toUpperCase();

  if (!normalized) {
    return { valid: false, normalized: '', error: 'USN / Student ID is required.' };
  }

  if (/\s/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'USN cannot contain spaces (example format: 3BR24CD102).',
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
      error: `Invalid USN format. Use <digit><${cfg.collegeCodes.join('/') || 'COLLEGE'}><2-digit year><dept code><roll no>, e.g., 3BR24CD102 or 3BR25CS101.`,
    };
  }

  const [, regionDigit, collegeCode, admissionYear, departmentCode, rollNumber] = match;

  if (cfg.allowedDepartmentCodes.length > 0 && !cfg.allowedDepartmentCodes.includes(departmentCode)) {
    return {
      valid: false,
      normalized,
      error: `Department code "${departmentCode}" is not in the configured department list (${cfg.allowedDepartmentCodes.join(', ')}).`,
    };
  }

  if (/^0+$/.test(rollNumber)) {
    return {
      valid: false,
      normalized,
      error: 'USN numerical student identifier at the end cannot be all zeros.',
    };
  }

  return {
    valid: true,
    normalized,
    error: '',
    parsed: {
      regionDigit,
      collegeCode,
      admissionYear,
      departmentCode,
      rollNumber,
    },
  };
}

function validateStudentName(rawName) {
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
      error: 'Student name may contain only alphabetic letters and spaces (no numbers or symbols).',
    };
  }

  if (normalized.length < 2 || normalized.length > 100) {
    return {
      valid: false,
      normalized,
      error: 'Full name must be between 2 and 100 characters.',
    };
  }

  return { valid: true, normalized, error: '' };
}

function validateEmailAddress(rawEmail) {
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

module.exports = {
  DEFAULT_USN_CONFIG,
  validateUSN,
  validateStudentName,
  validateEmailAddress,
};
