import request from "supertest";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import app from "../../src/http/app";
import { pool } from "../../src/infrastructure/db";

const adminId = "10000000-0000-4000-8000-000000000001";
const userId = "10000000-0000-4000-8000-000000000002";
const otherId = "10000000-0000-4000-8000-000000000003";
const adminToken = jwt.sign({ id:adminId, role:"admin" }, "test-secret");
const userToken = jwt.sign({ id:userId, role:"user" }, "test-secret");
const otherToken = jwt.sign({ id:otherId, role:"user" }, "test-secret");
const future = "2099-08-01T18:00:00.000Z";

beforeAll(async () => {
  await pool.query("TRUNCATE bookings,events,users CASCADE");
  const hash = await bcrypt.hash("password-123", 4);
  await pool.query("INSERT INTO users(id,name,email,password_hash,role) VALUES ($1,'Admin','admin@example.com',$2,'admin'),($3,'User','user@example.com',$2,'user'),($4,'Other','other@example.com',$2,'user')", [adminId,hash,userId,otherId]);
});
afterAll(async () => { await pool.end(); });

async function createEvent(code="NIGHT-1", seats=10) {
  return request(app).post("/api/events").set("Authorization",`Bearer ${adminToken}`).send({ eventCode:code,name:"Summer Sounds",venue:"Riverside Hall",category:"concert",startsAt:future,ticketPrice:150000,seatsAvailable:seats });
}

describe("authentication and event access", () => {
  it("registers a user without exposing a password and rejects duplicate email", async () => {
    const payload = { name:"New User",email:"new@example.com",password:"password-123" };
    const created = await request(app).post("/api/auth/register").send(payload).expect(201);
    expect(created.body).not.toHaveProperty("password_hash");
    expect(await request(app).post("/api/auth/register").send(payload).expect(409)).toHaveProperty("body.error");
    expect((await request(app).post("/api/auth/login").send({email:payload.email,password:payload.password}).expect(200)).body.token).toBeTruthy();
  });

  it("protects routes and allows event creation to admins only", async () => {
    await request(app).get("/api/events").expect(401);
    const event = { eventCode:"NIGHT-1",name:"Summer Sounds",venue:"Riverside Hall",category:"concert",startsAt:future,ticketPrice:150000,seatsAvailable:10 };
    await request(app).post("/api/events").set("Authorization",`Bearer ${userToken}`).send(event).expect(403);
    await createEvent();
    await request(app).post("/api/events").set("Authorization",`Bearer ${adminToken}`).send({...event,eventCode:" night-1 "}).expect(409);
    expect((await request(app).get("/api/events").set("Authorization",`Bearer ${userToken}`).expect(200)).body).toHaveLength(1);
  });
});

describe("booking transaction", () => {
  it("stores the quoted total, decreases seats, and restores seats on owner cancellation", async () => {
    const event = await createEvent("BOOK-1", 5);
    const booking = await request(app).post(`/api/events/${event.body.id}/book`).set("Authorization",`Bearer ${userToken}`).send({tickets:2}).expect(201);
    expect(booking.body.total_price).toBe(300000);
    expect((await pool.query("SELECT seats_available FROM events WHERE id=$1",[event.body.id])).rows[0].seats_available).toBe(3);
    await request(app).post(`/api/bookings/${booking.body.id}/cancel`).set("Authorization",`Bearer ${otherToken}`).expect(403);
    await request(app).post(`/api/bookings/${booking.body.id}/cancel`).set("Authorization",`Bearer ${userToken}`).expect(200);
    await request(app).post(`/api/bookings/${booking.body.id}/cancel`).set("Authorization",`Bearer ${userToken}`).expect(400);
    expect((await pool.query("SELECT seats_available FROM events WHERE id=$1",[event.body.id])).rows[0].seats_available).toBe(5);
  });

  it("serializes overlapping requests so bookings cannot oversell", async () => {
    const event = await createEvent("RACE-1", 5);
    const results = await Promise.all([1,2].map(()=>request(app).post(`/api/events/${event.body.id}/book`).set("Authorization",`Bearer ${userToken}`).send({tickets:4})));
    expect(results.map(r=>r.status).sort()).toEqual([201,400]);
    expect((await pool.query("SELECT seats_available FROM events WHERE id=$1",[event.body.id])).rows[0].seats_available).toBe(1);
  });
});
