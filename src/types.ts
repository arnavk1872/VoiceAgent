export type CallOutcome = "CONFIRMED" | "RESCHEDULE_REQUESTED" | "NO_RESPONSE" | "HUMAN_HANDOFF" | "VOICEMAIL";

export type Appointment = {
  appointmentId: string;
  patientName: string;
  appointmentTime: string;
};

export type CallRecord = {
  appointmentId: string;
  outcome: CallOutcome;
  timestamp: string;
  attemptNumber?: number;
};

export type SimulatedInput = "1" | "2" | "0" | "NO_RESPONSE" | "VOICEMAIL";

export type CallState = 
  | "INITIATED"
  | "PLAYING_AGENT_MESSAGE"
  | "WAITING_FOR_RESPONSE"
  | "COMPLETED";

export type CallSession = {
  appointmentId: string;
  state: CallState;
  appointment: Appointment;
  outcome?: CallOutcome;
  attemptNumber?: number;
};

