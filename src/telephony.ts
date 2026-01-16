import "dotenv/config";
import twilio from "twilio";
import { Appointment } from "./types";

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const twilioPhoneNumber = process.env.TWILIO_PHONE_NUMBER;
const webhookBaseUrl = process.env.WEBHOOK_BASE_URL;

if (!accountSid || !authToken || !twilioPhoneNumber || !webhookBaseUrl) {
  throw new Error("Missing required Twilio environment variables");
}

const client = twilio(accountSid, authToken);
const twilioPhoneNumberStr: string = twilioPhoneNumber;
const webhookBaseUrlStr: string = webhookBaseUrl;

export async function initiateCall(
  appointment: Appointment,
  callId: string
): Promise<string> {
  const call = await client.calls.create({
    to: appointment.phoneNumber,
    from: twilioPhoneNumberStr,
    url: `${webhookBaseUrlStr}/webhook/call/connected?appointmentId=${encodeURIComponent(appointment.appointmentId)}`,
    statusCallback: `${webhookBaseUrlStr}/webhook/call/status?appointmentId=${encodeURIComponent(appointment.appointmentId)}`,
    statusCallbackEvent: ["initiated", "ringing", "answered", "completed", "no-answer", "busy", "failed"],
    statusCallbackMethod: "POST",
    record: false
  });

  return call.sid;
}

export function generateTwiMLForPrompt(appointmentTime: string, callSid: string): string {
  const message = `Hello, this is an automated call regarding your upcoming appointment. You have an appointment scheduled on ${appointmentTime}. If you would like to confirm this appointment, press 1. If you would like to reschedule, press 2.`;
  
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">${message}</Say>
  <Gather input="dtmf" timeout="10" numDigits="1" action="${webhookBaseUrlStr}/webhook/call/input?callSid=${callSid}" method="POST">
    <Say voice="alice">Please press 1 to confirm, or 2 to reschedule.</Say>
  </Gather>
  <Redirect>${webhookBaseUrlStr}/webhook/call/timeout?callSid=${callSid}</Redirect>
</Response>`;
}

export function generateTwiMLForInput(dtmf: string): string {
  if (dtmf === "1") {
    return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">Thank you for confirming your appointment. We will see you then. Goodbye.</Say>
  <Hangup/>
</Response>`;
  }
  
  if (dtmf === "2") {
    return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">Thank you. We will contact you shortly to reschedule your appointment. Goodbye.</Say>
  <Hangup/>
</Response>`;
  }
  
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">Invalid selection. Goodbye.</Say>
  <Hangup/>
</Response>`;
}

export function generateTwiMLForHangup(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Hangup/>
</Response>`;
}

export function generateTwiMLForForward(forwardToNumber: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Dial>
    <Number>${forwardToNumber}</Number>
  </Dial>
</Response>`;
}

