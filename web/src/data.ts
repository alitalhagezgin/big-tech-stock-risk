// All data is static JSON produced by `python -m src.export`.
const base = `${import.meta.env.BASE_URL}data/`;

export async function loadJson<T>(path: string): Promise<T> {
  const res = await fetch(base + path);
  if (!res.ok) throw new Error(`Could not load ${path} (HTTP ${res.status})`);
  return (await res.json()) as T;
}
