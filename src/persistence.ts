import { CallRecord } from "./types";
import { Pool, QueryResult } from "pg";

export class CallRecordStorage {
  private pool: Pool;

  constructor() {
    this.pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false
    });
  }

  async initialize(): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query(`
        CREATE TABLE IF NOT EXISTS call_records (
          call_id VARCHAR(255) PRIMARY KEY,
          appointment_id VARCHAR(255) NOT NULL,
          phone_number VARCHAR(50) NOT NULL,
          outcome VARCHAR(50) NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_appointment_id ON call_records(appointment_id)
      `);
    } finally {
      client.release();
    }
  }

  async addRecord(record: CallRecord): Promise<void> {
    await this.pool.query(
      `INSERT INTO call_records (call_id, appointment_id, phone_number, outcome, created_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (call_id) DO UPDATE SET
         outcome = EXCLUDED.outcome,
         created_at = EXCLUDED.created_at`,
      [record.callId, record.appointmentId, record.phoneNumber, record.outcome, record.createdAt]
    );
  }

  async getRecordByCallId(callId: string): Promise<CallRecord | null> {
    const result = await this.pool.query(
      `SELECT call_id, appointment_id, phone_number, outcome, created_at
       FROM call_records WHERE call_id = $1`,
      [callId]
    );
    if (result.rows.length === 0) return null;
    const row = result.rows[0];
    return {
      callId: row.call_id,
      appointmentId: row.appointment_id,
      phoneNumber: row.phone_number,
      outcome: row.outcome,
      createdAt: new Date(row.created_at)
    };
  }

  async getRecordsByAppointmentId(appointmentId: string): Promise<CallRecord[]> {
    const result = await this.pool.query(
      `SELECT call_id, appointment_id, phone_number, outcome, created_at
       FROM call_records WHERE appointment_id = $1
       ORDER BY created_at DESC`,
      [appointmentId]
    );
    return result.rows.map(row => ({
      callId: row.call_id,
      appointmentId: row.appointment_id,
      phoneNumber: row.phone_number,
      outcome: row.outcome,
      createdAt: new Date(row.created_at)
    }));
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
