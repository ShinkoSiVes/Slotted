// Every API call carries a random id this browser keeps, so rate limits count people, not shared
// internet addresses (a whole campus can share one). It identifies nothing about the person.
const KEY = 'slotted_client_id';

function clientId(): string {
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return '';
  }
}

export function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const id = clientId();
  if (id) headers.set('X-Client-Id', id);
  return fetch(path, { ...init, headers });
}
