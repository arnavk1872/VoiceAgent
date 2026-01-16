import { Appointment } from "./types";

export const MOCK_APPOINTMENTS: Appointment[] = [
  {
    appointmentId: "APT-001",
    patientName: "John Doe",
    appointmentTime: "January 20th at 3 PM"
  },
  {
    appointmentId: "APT-002",
    patientName: "Jane Smith",
    appointmentTime: "January 21st at 10 AM"
  },
  {
    appointmentId: "APT-003",
    patientName: "Bob Johnson",
    appointmentTime: "January 22nd at 2 PM"
  }
];

export const AGENT_SCRIPT = `Hello, this is an automated call from ThinkDTM regarding your upcoming appointment.
You have an appointment scheduled on {appointmentTime}.
If you would like to confirm this appointment, press 1.
If you would like to reschedule, press 2.
To speak with a representative, press 0.`;

