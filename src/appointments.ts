import "dotenv/config";
import { Appointment } from "./types";

export async function getAppointmentById(appointmentId: string): Promise<Appointment | null> {
  const appointments = getMockAppointments();
  return appointments.find(a => a.appointmentId === appointmentId) || null;
}

export function getMockAppointments(): Appointment[] {
  const testPhone = process.env.TEST_PHONE_NUMBER;
  console.log("testPhone", testPhone);
  if (!testPhone) {
    throw new Error("TEST_PHONE_NUMBER environment variable is required. Set it to a valid phone number (E.164 format, e.g., +12345678901)");
  }
  
  return [
    {
      appointmentId: "APT-001",
      patientName: "John Doe",
      phoneNumber: testPhone,
      appointmentTime: "January 20th at 3 PM"
    },
    {
      appointmentId: "APT-002",
      patientName: "Jane Smith",
      phoneNumber: testPhone,
      appointmentTime: "January 21st at 10 AM"
    },
    {
      appointmentId: "APT-003",
      patientName: "Bob Johnson",
      phoneNumber: testPhone,
      appointmentTime: "January 22nd at 2 PM"
    }
  ];
}

