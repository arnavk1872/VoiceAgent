import { CallRecord } from "./types";
import * as fs from "fs";
import * as path from "path";

// Resolve path relative to project root (works from both src/ and dist/)
const projectRoot = path.resolve(__dirname, "..");
const CALL_RECORDS_FILE = path.join(projectRoot, "call-records.json");

export class CallRecordStorage {
  private records: CallRecord[] = [];

  constructor() {
    this.loadRecords();
  }

  private loadRecords(): void {
    try {
      if (fs.existsSync(CALL_RECORDS_FILE)) {
        const data = fs.readFileSync(CALL_RECORDS_FILE, "utf-8");
        this.records = JSON.parse(data);
      }
    } catch (error) {
      console.warn("Could not load existing call records, starting fresh:", error);
      this.records = [];
    }
  }

  private saveRecords(): void {
    try {
      fs.writeFileSync(
        CALL_RECORDS_FILE,
        JSON.stringify(this.records, null, 2),
        "utf-8"
      );
    } catch (error) {
      console.error("Failed to save call records:", error);
      throw error;
    }
  }

  addRecord(record: CallRecord): void {
    this.records.push(record);
    this.saveRecords();
  }

  getRecords(): CallRecord[] {
    return [...this.records];
  }

  getRecordByAppointmentId(appointmentId: string): CallRecord | undefined {
    return this.records.find(r => r.appointmentId === appointmentId);
  }
}

