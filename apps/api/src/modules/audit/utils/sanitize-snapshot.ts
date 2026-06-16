const SENSITIVE_KEYS = new Set([
  'password',
  'passwordHash',
  'token',
  'refreshToken',
  'tokenHash',
  'cardNumber',
  'cvv',
  'secret'
]);

export function sanitizeSnapshot(data: any): any {
  if (!data) return data;
  if (Array.isArray(data)) {
    return data.map(item => sanitizeSnapshot(item));
  }
  if (typeof data !== 'object') {
    return data;
  }
  
  const cloned = { ...data };
  for (const key of Object.keys(cloned)) {
    if (SENSITIVE_KEYS.has(key)) {
      cloned[key] = '[REDACTED]';
    } else if (typeof cloned[key] === 'object') {
      cloned[key] = sanitizeSnapshot(cloned[key]);
    }
  }
  return cloned;
}
