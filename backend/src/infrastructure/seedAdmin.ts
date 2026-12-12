import bcrypt from "bcrypt";
import { pool } from "./db";

async function seedAdmin() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD are required.");
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
  await pool.query(`INSERT INTO users(name,email,password_hash,role) VALUES ('Administrator',lower($1),$2,'admin')
    ON CONFLICT (email) DO UPDATE SET password_hash=EXCLUDED.password_hash, role='admin'`, [ADMIN_EMAIL, passwordHash]);
  await pool.end();
}
seedAdmin().catch((error) => { console.error(error); process.exit(1); });
