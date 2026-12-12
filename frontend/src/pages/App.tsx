import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, NavLink, Route, Routes, useNavigate } from "react-router-dom";
import { request } from "../api/client";
import type { Booking, EventItem } from "../api/client";

type User = { id: string; name: string; email: string; role: string };

const money = (paise: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
}).format(paise / 100);
const prettyDate = (date: string) => new Date(date).toLocaleDateString("en-IN", {
  weekday: "short", day: "numeric", month: "short", year: "numeric",
});

export default function App() {
  const [user, setUser] = useState<User | null>(() => {
    try { return JSON.parse(localStorage.getItem("user") || "null"); } catch { return null; }
  });
  const [toast, setToast] = useState("");
  const [showAnnouncement, setShowAnnouncement] = useState(true);
  const navigate = useNavigate();
  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    navigate("/");
  };

  return <div className="site-shell">
    {showAnnouncement && <div className="announcement">
      <span>Good plans are closer than you think. Find your next night out <a href="#lineup">→</a></span>
      <button aria-label="Dismiss announcement" onClick={() => setShowAnnouncement(false)}>×</button>
    </div>}
    <header className="masthead">
      <Link to="/" className="brand" aria-label="Encore home"><span>[</span>encore<span>]</span></Link>
      <nav aria-label="Main navigation">
        <NavLink to="/">Discover</NavLink>
        {user && <NavLink to="/bookings">My tickets</NavLink>}
        {user?.role === "admin" && <NavLink to="/admin">Box office</NavLink>}
      </nav>
      <div className="account">
        {user ? <><span className="welcome">Hi, {user.name.split(" ")[0]}</span><button className="text-button" onClick={logout}>Sign out</button></> : <Link className="nav-cta" to="/login"><span>Sign in</span><b>↗</b></Link>}
      </div>
    </header>
    {toast && <div className="toast" role="status" onClick={() => setToast("")}>{toast}<button aria-label="Dismiss">×</button></div>}
    <Routes>
      <Route path="/" element={<Events user={user} notify={setToast} />} />
      <Route path="/login" element={<Auth mode="login" onAuth={setUser} />} />
      <Route path="/register" element={<Auth mode="register" onAuth={setUser} />} />
      <Route path="/bookings" element={user ? <MyBookings notify={setToast} /> : <Auth mode="login" onAuth={setUser} />} />
      <Route path="/admin" element={user?.role === "admin" ? <Admin notify={setToast} /> : <Events user={user} notify={setToast} />} />
    </Routes>
    <footer className="site-footer"><Link to="/" className="brand"><span>[</span>encore<span>]</span></Link><span>Good nights start here.</span><span>© Encore 2026</span></footer>
  </div>;
}

function Events({ user, notify }: { user: User | null; notify: (message: string) => void }) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState({ name: "", venue: "", category: "", from: "", to: "", minPrice: "", maxPrice: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async (search = false) => {
    if (!user) { setEvents([]); return; }
    setBusy(true); setError("");
    try {
      const query = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (!value) return;
        const apiValue = key === "minPrice" || key === "maxPrice" ? String(Math.round(Number(value) * 100)) : value;
        query.set(key, apiValue);
      });
      setEvents(await request<EventItem[]>(search && query.size ? `/events/search?${query}` : "/events"));
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }, [user, filters]);
  useEffect(() => { void load(); }, [user]);
  const search = (event: FormEvent) => { event.preventDefault(); void load(true); };

  return <main>
    <section className="hero">
      <div className="hero-copy">
        <div className="eyebrow"><span className="mini-mark">[e]</span> YOUR CITY, AFTER HOURS</div>
        <h1>Your next great<br /><em>night out</em> starts now.</h1>
        <div className="hero-rule" />
        <p>Live music, good stories, and the kind of plans you’ll still be talking about on Monday.</p>
        <a href="#lineup" className="hero-link">Explore the lineup <span>↓</span></a>
      </div>
      <div className="hero-aside">
        <div className="aside-kicker">[ A NOTE FROM THE BOX OFFICE ]</div>
        <p>Find something worth leaving the house for. Save your seat in a few easy clicks, then let the night take it from there.</p>
        <Link to={user ? "/#lineup" : "/register"} className="button"><span>{user ? "See what’s on" : "Find your people"}</span><b>↗</b></Link>
        <div className="aside-foot"><span>MADE FOR REAL LIFE</span><span>01 — 03</span></div>
      </div>
      <div className="hero-stamp" aria-hidden="true">E<br /><i>·</i><br />26</div>
    </section>

    <section className="lineup-section" id="lineup">
      <div className="lineup-intro">
        <div><span className="eyebrow">[ THE LINEUP ]</span><h2>Make a little <em>room.</em></h2></div>
        <p>Small rooms, big stages, new favorites.<br />There’s always something happening.</p>
      </div>
      <div className="lineup-bar"><span>UPCOMING EVENTS</span><span className="bar-count">{events.length.toString().padStart(2, "0")} ON SALE</span></div>
      {user ? <form className="filters" onSubmit={search}>
        <input aria-label="Search by event name" placeholder="What are you in the mood for?" value={filters.name} onChange={e => setFilters({ ...filters, name: e.target.value })} />
        <input aria-label="Venue" placeholder="Venue" value={filters.venue} onChange={e => setFilters({ ...filters, venue: e.target.value })} />
        <select aria-label="Category" value={filters.category} onChange={e => setFilters({ ...filters, category: e.target.value })}><option value="">Every kind of night</option>{["concert", "conference", "sports", "theatre"].map(category => <option key={category}>{category}</option>)}</select>
        <input type="date" aria-label="From" value={filters.from} onChange={e => setFilters({ ...filters, from: e.target.value })} />
        <input type="date" aria-label="To" value={filters.to} onChange={e => setFilters({ ...filters, to: e.target.value })} />
        <input type="number" min="0" aria-label="Minimum price in rupees" placeholder="Min ₹" value={filters.minPrice} onChange={e => setFilters({ ...filters, minPrice: e.target.value })} />
        <input type="number" min="0" aria-label="Maximum price in rupees" placeholder="Max ₹" value={filters.maxPrice} onChange={e => setFilters({ ...filters, maxPrice: e.target.value })} />
        <button className="button search-button"><span>Search events</span><b>↗</b></button>
      </form> : <div className="signin-banner"><span>Sign in to browse the lineup and reserve your tickets.</span><Link to="/login">Sign in <b>↗</b></Link></div>}
      {error && <p className="error" role="alert">{error}</p>}
      {busy && <p className="muted">Finding the good stuff…</p>}
      <div className="event-grid">{events.map((event, index) => <EventCard key={event.id} event={event} user={user} notify={notify} index={index} />)}
        {user && !busy && !events.length && !error && <div className="empty">Nothing on sale matches those filters. Try another search.</div>}
      </div>
    </section>
    <section className="closing-note"><span>[ MAKE IT A NIGHT ]</span><p>Good things happen<br />when you <em>show up.</em></p><Link to={user ? "/bookings" : "/register"} className="text-link">{user ? "See your tickets" : "Join the guest list"} ↗</Link></section>
  </main>;
}

export function EventCard({ event, user, notify, index }: { event: EventItem; user: User | null; notify: (message: string) => void; index: number }) {
  const [tickets, setTickets] = useState(1);
  const [loading, setLoading] = useState(false);
  const started = new Date(event.starts_at) <= new Date();
  const soldOut = event.seats_available < 1;
  async function book() {
    if (!user) { notify("Sign in to book tickets."); return; }
    setLoading(true);
    try {
      const booking = await request<Booking>(`/events/${event.id}/book`, { method: "POST", body: JSON.stringify({ tickets }) });
      notify(`Booked ${booking.tickets} ticket${booking.tickets === 1 ? "" : "s"} for ${event.name}.`);
    } catch (cause) { notify((cause as Error).message); }
    finally { setLoading(false); }
  }
  return <article className={`event-card tone-${index % 4}`}>
    <div className="event-number">0{index + 1}</div>
    <div className="event-main"><div className="card-top"><span className="category">{event.category}</span><span className="event-date">{prettyDate(event.starts_at)}</span></div>
      <span className="card-code">{event.event_code}</span><h3>{event.name}</h3><p className="venue"><span>⌖</span>{event.venue}</p></div>
    <div className="event-price"><strong>{money(event.ticket_price)}</strong><small>PER TICKET</small></div>
    <div className="event-capacity"><span className="seat-dot" />{event.seats_available} seats left</div>
    <div className="book-controls"><input aria-label="Tickets" type="number" min="1" max={event.seats_available} value={tickets} onChange={e => setTickets(Number(e.target.value))} /><button disabled={!user || soldOut || started || loading} onClick={() => void book()}>{soldOut ? "Sold out" : started ? "Started" : loading ? "Booking…" : "Book ↗"}</button></div>
  </article>;
}

function Auth({ mode, onAuth }: { mode: "login" | "register"; onAuth: (user: User) => void }) {
  const [error, setError] = useState("");
  const navigate = useNavigate();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      if (mode === "register") await request("/auth/register", { method: "POST", body: JSON.stringify({ name: form.get("name"), email: form.get("email"), password: form.get("password") }) });
      const result = await request<{ token: string; user: User }>("/auth/login", { method: "POST", body: JSON.stringify({ email: form.get("email"), password: form.get("password") }) });
      localStorage.setItem("token", result.token); localStorage.setItem("user", JSON.stringify(result.user));
      onAuth(result.user); navigate("/");
    } catch (cause) { setError((cause as Error).message); }
  }
  return <main className="auth-page">
    <section className="auth-story"><span className="eyebrow">[ YOUR CITY IS CALLING ]</span><h1>{mode === "login" ? <>Come on<br /><em>back in.</em></> : <>There’s a place<br /><em>for you.</em></>}</h1><p>{mode === "login" ? "Your saved plans and favorite nights are right where you left them." : "Get on the list. Find your next favorite thing, and bring a friend."}</p><div className="auth-ornament"><span>✳</span><span>GOOD PEOPLE · GREAT SHOWS · NO ORDINARY NIGHTS</span></div></section>
    <section className="auth-card"><span className="eyebrow">{mode === "login" ? "MEMBER ACCESS" : "JOIN THE GUEST LIST"}</span><h2>{mode === "login" ? "Sign in" : "Create your account"}</h2><p>{mode === "login" ? "Pick up where the good times left off." : "A few details and you’re in."}</p>
      <form onSubmit={submit}>{mode === "register" && <label>Your name<input required name="name" autoComplete="name" placeholder="How should we call you?" /></label>}<label>Email address<input required name="email" type="email" autoComplete="email" placeholder="you@example.com" /></label><label>Password<input required name="password" type="password" minLength={mode === "register" ? 8 : 1} autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder={mode === "register" ? "At least 8 characters" : "Your password"} /></label>{error && <p className="error" role="alert">{error}</p>}<button className="button auth-submit"><span>{mode === "login" ? "Sign in" : "Create account"}</span><b>↗</b></button></form>
      <p className="auth-switch">{mode === "login" ? <>New around here? <Link to="/register">Create an account ↗</Link></> : <>Already a member? <Link to="/login">Sign in ↗</Link></>}</p>
    </section>
  </main>;
}

function MyBookings({ notify }: { notify: (message: string) => void }) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [error, setError] = useState("");
  const load = () => request<Booking[]>("/bookings/me").then(setBookings).catch(cause => setError((cause as Error).message));
  useEffect(() => { void load(); }, []);
  async function cancel(id: string) {
    try { await request(`/bookings/${id}/cancel`, { method: "POST" }); notify("Booking cancelled. Your seats are back."); await load(); }
    catch (cause) { notify((cause as Error).message); }
  }
  return <main className="workspace-page"><div className="workspace-heading"><span className="eyebrow">[ YOUR PLANS ]</span><h1>Good nights,<br /><em>kept close.</em></h1><p>Everything you’ve booked, all in one place.</p></div><section className="workspace-panel"><div className="panel-heading"><div><span className="eyebrow">THE TICKET WALLET</span><h2>My tickets</h2></div><span className="bar-count">{bookings.length.toString().padStart(2, "0")} BOOKINGS</span></div>
    {error && <p className="error" role="alert">{error}</p>}<div className="booking-list">{bookings.map(booking => <article className="booking-row" key={booking.id}><span className="booking-index">[ E ]</span><div className="booking-description"><span className={`category status-${booking.status}`}>{booking.status}</span><h3>{booking.event_name}</h3><p>{booking.venue} <span>·</span> {prettyDate(booking.starts_at)}</p></div><div className="booking-meta"><b>{booking.tickets} ticket{booking.tickets === 1 ? "" : "s"}</b><span>{money(booking.total_price)}</span>{booking.status === "confirmed" && new Date(booking.starts_at) > new Date() && <button className="text-button danger" onClick={() => void cancel(booking.id)}>Cancel booking</button>}</div></article>)}
      {!bookings.length && !error && <p className="empty">Your ticket wallet is waiting for its first adventure. <Link to="/">Find an event ↗</Link></p>}</div>
  </section></main>;
}

function Admin({ notify }: { notify: (message: string) => void }) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const emptyForm = { eventCode: "", name: "", venue: "", category: "concert", startsAt: "", ticketPrice: "", seatsAvailable: "" };
  const [form, setForm] = useState(emptyForm);
  const refresh = () => request<EventItem[]>("/events").then(setEvents).catch(cause => notify((cause as Error).message));
  useEffect(() => { void refresh(); }, []);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await request("/events", { method: "POST", body: JSON.stringify({ ...form, startsAt: new Date(form.startsAt).toISOString(), ticketPrice: Number(form.ticketPrice), seatsAvailable: Number(form.seatsAvailable) }) });
      notify("Event created."); setForm(emptyForm); await refresh();
    } catch (cause) { notify((cause as Error).message); }
  }
  async function edit(event: EventItem) {
    const name = prompt("Event name", event.name); if (name === null) return;
    const venue = prompt("Venue", event.venue); if (venue === null) return;
    const eventCode = prompt("Event code", event.event_code); if (eventCode === null) return;
    const ticketPrice = Number(prompt("Ticket price in paise", String(event.ticket_price)));
    if (!Number.isInteger(ticketPrice) || ticketPrice < 0) return;
    try { await request(`/events/${event.id}`, { method: "PUT", body: JSON.stringify({ name, venue, eventCode, ticketPrice }) }); notify("Event updated."); await refresh(); }
    catch (cause) { notify((cause as Error).message); }
  }
  async function action(id: string, operation: "delete" | "add") {
    try {
      if (operation === "delete") await request(`/events/${id}`, { method: "DELETE" });
      else {
        const seats = Number(prompt("How many seats to add?"));
        if (!Number.isInteger(seats) || seats < 1) return;
        await request(`/events/${id}/add-seats`, { method: "POST", body: JSON.stringify({ seats }) });
      }
      notify(operation === "delete" ? "Event deleted." : "Seats added."); await refresh();
    } catch (cause) { notify((cause as Error).message); }
  }
  return <main className="workspace-page admin-page"><div className="workspace-heading"><span className="eyebrow">[ FOR THE HOSTS ]</span><h1>Set the stage.<br /><em>We’ll fill it.</em></h1><p>Keep the lineup fresh and the seats ready.</p></div>
    <section className="workspace-panel admin-create"><div className="panel-heading"><div><span className="eyebrow">01 — NEW LISTING</span><h2>Add an event</h2></div><span className="mini-mark">[ + ]</span></div>
      <form className="admin-form" onSubmit={create}><label>Event code<input required placeholder="e.g. SUMMER-27" value={form.eventCode} onChange={e => setForm({ ...form, eventCode: e.target.value })} /></label><label>Event name<input required placeholder="Name the night" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label><label>Venue<input required placeholder="Where it happens" value={form.venue} onChange={e => setForm({ ...form, venue: e.target.value })} /></label><label>Category<select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>{["concert", "conference", "sports", "theatre"].map(category => <option key={category}>{category}</option>)}</select></label><label>Date and time<input required type="datetime-local" value={form.startsAt} onChange={e => setForm({ ...form, startsAt: e.target.value })} /></label><label>Ticket price (paise)<input required type="number" min="0" placeholder="350000 = ₹3,500" value={form.ticketPrice} onChange={e => setForm({ ...form, ticketPrice: e.target.value })} /></label><label>Seats available<input required type="number" min="0" placeholder="Number of guests" value={form.seatsAvailable} onChange={e => setForm({ ...form, seatsAvailable: e.target.value })} /></label><button className="button admin-submit"><span>Publish event</span><b>↗</b></button></form>
    </section>
    <section className="workspace-panel admin-manage"><div className="panel-heading"><div><span className="eyebrow">02 — YOUR LINEUP</span><h2>Manage events</h2></div><span className="bar-count">{events.length.toString().padStart(2, "0")} LISTED</span></div><div className="admin-list">{events.map((event, index) => <div className="admin-row" key={event.id}><span className="booking-index">0{index + 1}</span><span className="admin-event-name">{event.name}<small>{event.event_code} · {event.seats_available} seats</small></span><span className="admin-actions"><button className="text-button" onClick={() => void edit(event)}>Edit</button><button className="text-button" onClick={() => void action(event.id, "add")}>+ Seats</button><button className="text-button danger" onClick={() => void action(event.id, "delete")}>Delete</button></span></div>)}</div></section>
  </main>;
}
