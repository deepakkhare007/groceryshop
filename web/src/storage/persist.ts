export async function requestPersistentStorage(): Promise<boolean> {
  if (!("storage" in navigator) || !navigator.storage.persist) return false;
  const already = await navigator.storage.persisted();
  if (already) return true;
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
