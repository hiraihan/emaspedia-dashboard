export function publicAssetUrl(path: string): string {
  if (!path || /^(https?:|data:|blob:)/i.test(path)) {
    return path;
  }
  const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
  const cleanPath = path.replace(/^\/+/, '');
  return `${base}${cleanPath}`;
}
