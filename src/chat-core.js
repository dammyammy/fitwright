export const ATTACH_MAX_SIDE = 1568;
export const ATTACH_MAX_CHARS = 4_500_000;
export const ATTACH_MAX_FILE_BYTES = 25 * 1024 * 1024;
export const ATTACH_ATTEMPTS = 4;
export const ATTACH_BASE_QUALITY = 0.86;

export function checkImageFile(file) {
  if (!file || !/^image\//.test(file.type || ''))
    throw new Error('Choose an image file (PNG, JPEG, WebP or GIF).');
  if (file.size > ATTACH_MAX_FILE_BYTES) throw new Error('That image is over 25 MB. Use a smaller one.');
}

export function fitScale(width, height, maxSide = ATTACH_MAX_SIDE) {
  if (!width || !height) throw new Error('That image could not be read.');
  return Math.min(1, maxSide / Math.max(width, height));
}

export function encodeStep(width, height, attempt, scale = fitScale(width, height)) {
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    quality: ATTACH_BASE_QUALITY - attempt * 0.1,
    nextScale: scale * 0.7,
  };
}

export function verdictCopy(issues) {
  const errors = issues.filter((i) => i.level === 'error');
  const warnings = issues.filter((i) => i.level === 'warning');
  if (errors.length)
    return {
      cls: 'v-no',
      badge: 'Doesn’t fit',
      text: `${errors.length} problem${errors.length === 1 ? '' : 's'} blocks this layout.`,
    };
  if (warnings.length)
    return {
      cls: 'v-trade',
      badge: 'Fits, with trade-offs',
      text: `${warnings.length} thing${warnings.length === 1 ? '' : 's'} to watch.`,
    };
  return { cls: 'v-fits', badge: 'All clear', text: 'No overlaps, blocked doors or tight walkways.' };
}
