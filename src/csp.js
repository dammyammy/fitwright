const CSP_BASE = [
  "default-src 'self'",
  "script-src 'self' https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com',
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
];

export const CSP = CSP_BASE.join('; ');

export function cspWithNonce(nonce) {
  return CSP_BASE.map((part) =>
    part.startsWith('script-src ') ? `${part} 'nonce-${nonce}'` : part,
  ).join('; ');
}
