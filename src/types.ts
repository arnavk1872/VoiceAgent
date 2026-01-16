export type CallOutcome = "CONFIRMED" | "RESCHEDULE_REQUESTED" | "NO_RESPONSE";

export type Appointment = {
  appointmentId: string;
  patientName: string;
  phoneNumber: string;
  appointmentTime: string;
};

export type CallRecord = {
  callId: string;
  appointmentId: string;
  phoneNumber: string;
  outcome: CallOutcome;
  createdAt: Date;
};

export type CallState = 
  | "INITIATED"
  | "CONNECTED"
  | "WAITING_FOR_INPUT"
  | "COMPLETED";

export type CallSession = {
  callId: string;
  appointmentId: string;
  phoneNumber: string;
  state: CallState;
  appointment: Appointment;
  outcome?: CallOutcome;
  attemptNumber: number;
};

