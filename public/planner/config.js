let pending = null;

export function loadConfig() {
  if (!pending)
    pending = fetch('/api/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => ({
        configured: !!(data && data.provider && data.provider !== 'none'),
        provider: (data && data.provider) || 'none',
        model: (data && data.model) || '',
      }))
      .catch(() => ({ configured: false, provider: 'none', model: '' }));
  return pending;
}
