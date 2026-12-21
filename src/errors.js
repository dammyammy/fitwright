export class AgentError extends Error {
  constructor(message, status = 502, extra = {}) {
    super(message);
    this.status = status;
    if (extra && typeof extra === 'object') {
      if (typeof extra.code === 'string') this.code = extra.code;
      if (Number.isFinite(extra.retryAfter) && extra.retryAfter > 0)
        this.retryAfter = Math.ceil(extra.retryAfter);
    }
  }
}
