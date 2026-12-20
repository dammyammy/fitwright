// Small DOM helpers shared by the planner modules.
export const $ = (s) => document.querySelector(s);
export const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const cssVar = (n) =>
  getComputedStyle(document.documentElement).getPropertyValue(n).trim() || '#888888';
