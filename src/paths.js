
const BASE_URL = import.meta.env?.BASE_URL || '/';
const BASE_PATH = BASE_URL === '/' ? '' : BASE_URL.replace(/\/+$/, '');

export function stripBase(path) {
  if (BASE_PATH && (path === BASE_PATH || path.startsWith(`${BASE_PATH}/`))) {
    return path.slice(BASE_PATH.length) || '/';
  }
  return path;
}

export function appUrl(to = '/') {
  const match = String(to).match(/^([^?#]*)(.*)$/);
  const path = stripBase(match[1] || '/');

  return `${BASE_PATH}${path.startsWith('/') ? path : `/${path}`}${match[2]}`;
}
