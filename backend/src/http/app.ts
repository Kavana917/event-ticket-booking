import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { pool } from "../infrastructure/db";
import { assertBookable, assertCancellable, assertSeatIncrease, quoteTotal } from "../domain/bookingRules";
import { normalizeEventCode } from "../domain/eventRules";
import { DomainError } from "../domain/errors";

declare global { namespace Express { interface Request { user?: { id: string; role: string } } } }
const app = express();
app.use(cors()); app.use(express.json());
const secret = () => process.env.JWT_SECRET ?? "dev-secret-change-me";
const asyncRoute = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => { void fn(req, res).catch(next); };
const tokenRequired = (req: Request, res: Response, next: NextFunction) => {
  const token = req.header("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: "Bearer token required." });
  try { req.user = jwt.verify(token, secret()) as { id: string; role: string }; next(); }
  catch { return res.status(401).json({ error: "Invalid or expired token." }); }
};
const adminRequired = (req: Request, res: Response, next: NextFunction) => req.user?.role === "admin" ? next() : res.status(403).json({ error: "Admin role required." });
const category = z.enum(["concert", "conference", "sports", "theatre"]);
const eventInput = z.object({ eventCode: z.string().trim().min(1), name: z.string().trim().min(1), venue: z.string().trim().min(1), category, startsAt: z.coerce.date(), ticketPrice: z.number().int().nonnegative(), seatsAvailable: z.number().int().nonnegative() });
const validate = <T,>(schema: z.ZodType<T>, input: unknown): T => { const result = schema.safeParse(input); if (!result.success) throw new DomainError(result.error.issues[0]?.message ?? "Invalid request."); return result.data; };

app.post("/api/auth/register", asyncRoute(async (req, res) => {
  const data = validate(z.object({ name: z.string().trim().min(1), email: z.string().email(), password: z.string().min(8) }), req.body);
  const hash = await bcrypt.hash(data.password, 12);
  try { const result = await pool.query("INSERT INTO users(name,email,password_hash,role) VALUES($1,lower($2),$3,'user') RETURNING id,name,email,role", [data.name, data.email, hash]); return res.status(201).json(result.rows[0]); }
  catch (e: any) { if (e.code === "23505") throw new DomainError("Email is already registered.", 409); throw e; }
}));
app.post("/api/auth/login", asyncRoute(async (req, res) => {
  const data = validate(z.object({ email: z.string().email(), password: z.string().min(1) }), req.body);
  const result = await pool.query("SELECT id,name,email,password_hash,role FROM users WHERE email=lower($1)", [data.email]);
  const user = result.rows[0];
  if (!user || !(await bcrypt.compare(data.password, user.password_hash))) throw new DomainError("Email or password is incorrect.", 401);
  const token = jwt.sign({ id: user.id, role: user.role }, secret(), { expiresIn: "12h" });
  return res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
}));

app.get("/api/events/search", tokenRequired, asyncRoute(async (req, res) => {
  const q = validate(z.object({ name: z.string().optional(), venue: z.string().optional(), category: category.optional(), from: z.coerce.date().optional(), to: z.coerce.date().optional(), minPrice: z.coerce.number().int().nonnegative().optional(), maxPrice: z.coerce.number().int().nonnegative().optional() }), req.query);
  const clauses: string[] = []; const values: unknown[] = [];
  const add = (sql: string, value: unknown) => { values.push(value); clauses.push(sql.replace("?", `$${values.length}`)); };
  if (q.name) add("name ILIKE '%' || ? || '%'", q.name); if (q.venue) add("venue ILIKE '%' || ? || '%'", q.venue);
  if (q.category) add("category = ?", q.category); if (q.from) add("starts_at >= ?", q.from); if (q.to) add("starts_at <= ?", q.to);
  if (q.minPrice !== undefined) add("ticket_price >= ?", q.minPrice); if (q.maxPrice !== undefined) add("ticket_price <= ?", q.maxPrice);
  if (!q.from && !q.to) clauses.push("starts_at > now()");
  const result = await pool.query(`SELECT * FROM events ${clauses.length ? `WHERE ${clauses.join(" AND ")}` : ""} ORDER BY starts_at ASC`, values);
  return res.json(result.rows);
}));
app.get("/api/events", tokenRequired, asyncRoute(async (_req, res) => res.json((await pool.query("SELECT * FROM events WHERE starts_at > now() ORDER BY starts_at ASC")).rows)));
app.post("/api/events", tokenRequired, adminRequired, asyncRoute(async (req, res) => {
  const e = validate(eventInput, req.body); e.eventCode = normalizeEventCode(e.eventCode);
  try { return res.status(201).json((await pool.query("INSERT INTO events(event_code,name,venue,category,starts_at,ticket_price,seats_available) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *", [e.eventCode,e.name,e.venue,e.category,e.startsAt,e.ticketPrice,e.seatsAvailable])).rows[0]); }
  catch (err: any) { if (err.code === "23505") throw new DomainError("Event code is already in use.",409); throw err; }
}));
app.put("/api/events/:id", tokenRequired, adminRequired, asyncRoute(async (req, res) => {
  const e = validate(eventInput.partial(), req.body);
  const old = await pool.query("SELECT * FROM events WHERE id=$1", [req.params.id]); if (!old.rowCount) throw new DomainError("Event not found.",404);
  const row = old.rows[0];
  const v = { eventCode: e.eventCode ? normalizeEventCode(e.eventCode) : row.event_code, name: e.name ?? row.name, venue: e.venue ?? row.venue, category: e.category ?? row.category, startsAt: e.startsAt ?? row.starts_at, ticketPrice: e.ticketPrice ?? row.ticket_price, seatsAvailable: e.seatsAvailable ?? row.seats_available };
  try { return res.json((await pool.query("UPDATE events SET event_code=$2,name=$3,venue=$4,category=$5,starts_at=$6,ticket_price=$7,seats_available=$8 WHERE id=$1 RETURNING *", [req.params.id,v.eventCode,v.name,v.venue,v.category,v.startsAt,v.ticketPrice,v.seatsAvailable])).rows[0]); }
  catch (err: any) { if (err.code === "23505") throw new DomainError("Event code is already in use.",409); throw err; }
}));
app.delete("/api/events/:id", tokenRequired, adminRequired, asyncRoute(async (req, res) => {
  const found = await pool.query("SELECT id FROM events WHERE id=$1", [req.params.id]); if (!found.rowCount) throw new DomainError("Event not found.",404);
  const bookings = await pool.query("SELECT 1 FROM bookings WHERE event_id=$1 AND status='confirmed' LIMIT 1", [req.params.id]); if (bookings.rowCount) throw new DomainError("Cannot delete an event with confirmed bookings.",409);
  await pool.query("DELETE FROM events WHERE id=$1", [req.params.id]); return res.status(204).end();
}));

app.post("/api/events/:id/book", tokenRequired, asyncRoute(async (req, res) => {
  const tickets = validate(z.object({ tickets: z.unknown() }), req.body).tickets;
  const client = await pool.connect();
  try {
    await client.query("BEGIN"); const found = await client.query("SELECT * FROM events WHERE id=$1 FOR UPDATE", [req.params.id]);
    if (!found.rowCount) throw new DomainError("Event not found.",404);
    const e = found.rows[0]; assertBookable({ startsAt: new Date(e.starts_at), seatsAvailable: e.seats_available }, tickets, new Date());
    const booking = await client.query("INSERT INTO bookings(user_id,event_id,tickets,total_price) VALUES($1,$2,$3,$4) RETURNING *", [req.user!.id,e.id,tickets,quoteTotal(e.ticket_price,tickets)]);
    await client.query("UPDATE events SET seats_available=seats_available-$2 WHERE id=$1", [e.id,tickets]); await client.query("COMMIT"); return res.status(201).json(booking.rows[0]);
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
}));
app.post("/api/events/:id/add-seats", tokenRequired, adminRequired, asyncRoute(async (req, res) => {
  const seats = validate(z.object({ seats: z.unknown() }), req.body).seats; assertSeatIncrease(seats);
  const result = await pool.query("UPDATE events SET seats_available=seats_available+$2 WHERE id=$1 RETURNING *", [req.params.id,seats]);
  if (!result.rowCount) throw new DomainError("Event not found.",404); return res.json(result.rows[0]);
}));
app.get("/api/bookings/me", tokenRequired, asyncRoute(async (req, res) => res.json((await pool.query("SELECT b.*,e.name AS event_name,e.venue,e.starts_at,e.event_code FROM bookings b JOIN events e ON e.id=b.event_id WHERE b.user_id=$1 ORDER BY b.booked_at DESC", [req.user!.id])).rows)));
app.post("/api/bookings/:id/cancel", tokenRequired, asyncRoute(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN"); const preliminary = await client.query("SELECT event_id FROM bookings WHERE id=$1", [req.params.id]); if (!preliminary.rowCount) throw new DomainError("Booking not found.",404);
    const e = await client.query("SELECT * FROM events WHERE id=$1 FOR UPDATE", [preliminary.rows[0].event_id]);
    const b = await client.query("SELECT * FROM bookings WHERE id=$1 FOR UPDATE", [req.params.id]); if (!b.rowCount) throw new DomainError("Booking not found.",404);
    assertCancellable({ userId:b.rows[0].user_id,status:b.rows[0].status,tickets:b.rows[0].tickets }, req.user!.id, new Date(e.rows[0].starts_at), new Date());
    const updated = await client.query("UPDATE bookings SET status='cancelled' WHERE id=$1 RETURNING *", [req.params.id]);
    await client.query("UPDATE events SET seats_available=seats_available+$2 WHERE id=$1", [e.rows[0].id,b.rows[0].tickets]);
    await client.query("COMMIT"); return res.json(updated.rows[0]);
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
}));

app.use((error: any, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof DomainError) return res.status(error.status).json({ error: error.message });
  if (error instanceof z.ZodError) return res.status(400).json({ error: error.issues[0]?.message ?? "Invalid request." });
  console.error(error); return res.status(500).json({ error: "Internal server error." });
});
export default app;
