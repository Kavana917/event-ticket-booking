const API = import.meta.env.VITE_API_URL ?? "http://localhost:3001/api";
export type EventItem = { id:string; event_code:string; name:string; venue:string; category:string; starts_at:string; ticket_price:number; seats_available:number };
export type Booking = { id:string; tickets:number; total_price:number; status:string; event_name:string; venue:string; starts_at:string };
export async function request<T>(path:string, options:RequestInit = {}):Promise<T> {
  const token = localStorage.getItem("token");
  const response = await fetch(`${API}${path}`, { ...options, headers:{ "Content-Type":"application/json", ...(token ? { Authorization:`Bearer ${token}` } : {}), ...options.headers } });
  if (!response.ok) { const body = await response.json().catch(()=>({})); throw new Error(body.error ?? `Request failed (${response.status})`); }
  return response.status === 204 ? undefined as T : response.json();
}
