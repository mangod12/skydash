const USER_KEY = 'skydash_user';

/**
 * Username of the signed-in account, or null when auth is off, nobody is
 * signed in, or the stored session is unusable.
 */
export function currentUsername() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    const user = JSON.parse(raw);
    const name = user && typeof user === 'object' && typeof user.username === 'string' ? user.username.trim() : '';
    return name || null;
  } catch {
    return null;
  }
}

/**
 * Key for device-local data that belongs to one account. Two people sharing a
 * browser then keep their own saved views instead of reading each other's.
 * With auth off (or nobody signed in) the key is left as it was.
 */
export function scopedStorageKey(base) {
  const user = currentUsername();
  return user ? `${base}::${user}` : base;
}

export default scopedStorageKey;
