import "dotenv/config";
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://tickets:tickets@127.0.0.1:5432/event_tickets_test";
void import("./migrate");
