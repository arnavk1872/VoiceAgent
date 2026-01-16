import { Appointment, CallOutcome } from "./types";
import { CallRecordStorage } from "./persistence";
import { initiateCall } from "./telephony";

const MAX_RETRY_ATTEMPTS = parseInt(process.env.MAX_RETRY_ATTEMPTS || "3", 10);

export async function shouldRetry(
  appointmentId: string,
  outcome: CallOutcome,
  storage: CallRecordStorage
): Promise<boolean> {
  if (outcome !== "NO_RESPONSE") {
    return false;
  }

  const records = await storage.getRecordsByAppointmentId(appointmentId);
  const noResponseCount = records.filter(r => r.outcome === "NO_RESPONSE").length;
  
  return noResponseCount < MAX_RETRY_ATTEMPTS;
}

export async function scheduleRetry(
  appointment: Appointment,
  storage: CallRecordStorage
): Promise<void> {
  const records = await storage.getRecordsByAppointmentId(appointment.appointmentId);
  const noResponseCount = records.filter(r => r.outcome === "NO_RESPONSE").length;
  
  if (noResponseCount >= MAX_RETRY_ATTEMPTS) {
    return;
  }

  await initiateCall(appointment, "");
}

