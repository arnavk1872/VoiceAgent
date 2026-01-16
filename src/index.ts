import "dotenv/config";
import express from "express";
import { CallRecordStorage } from "./persistence";
import { VoiceAgent } from "./voiceAgent";
import { CallSession } from "./types";
import { getAppointmentById } from "./appointments";
import { initiateCall, generateTwiMLForPrompt, generateTwiMLForInput, generateTwiMLForHangup, generateTwiMLForForward } from "./telephony";
import { shouldRetry, scheduleRetry } from "./retry";

const app = express();
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

const storage = new CallRecordStorage();
const activeCalls = new Map<string, VoiceAgent>();

app.post("/webhook/call/status", async (req, res) => {
  console.log("📊 Call status webhook:", req.body.CallSid, req.body.CallStatus);
  const callSid = req.body.CallSid;
  const callStatus = req.body.CallStatus;
  const appointmentId = req.body.appointmentId || req.query.appointmentId as string;
  const agent = activeCalls.get(callSid);

  if (callStatus === "no-answer" || callStatus === "failed" || callStatus === "busy") {
    if (agent) {
      const outcome = await agent.handleNoResponse();
      activeCalls.delete(callSid);
      
      const session = agent.getSession();
      const appointment = await getAppointmentById(session.appointmentId);
      if (appointment && await shouldRetry(session.appointmentId, outcome, storage)) {
        await scheduleRetry(appointment, storage);
      }
    } else if (appointmentId) {
      const appointment = await getAppointmentById(appointmentId);
      if (appointment) {
        const session: CallSession = {
          callId: callSid,
          appointmentId: appointment.appointmentId,
          phoneNumber: appointment.phoneNumber,
          state: "INITIATED",
          appointment: appointment,
          attemptNumber: 1
        };
        const tempAgent = new VoiceAgent(session, storage);
        const outcome = await tempAgent.handleNoResponse();
        
        if (await shouldRetry(appointment.appointmentId, outcome, storage)) {
          await scheduleRetry(appointment, storage);
        }
      }
    }
  } else if (callStatus === "completed") {
    activeCalls.delete(callSid);
  }

  res.status(200).send("OK");
});

app.post("/webhook/call/connected", async (req, res) => {
  console.log("📞 Call connected webhook received:", req.body);
  const callSid = req.body.CallSid;
  const appointmentId = req.body.appointmentId || req.query.appointmentId as string;
  
  console.log("Call SID:", callSid, "Appointment ID:", appointmentId);
  
  if (!appointmentId) {
    console.error("Missing appointmentId in webhook");
    return res.status(400).send("Missing appointmentId");
  }

  const appointment = await getAppointmentById(appointmentId);
  if (!appointment) {
    console.error("Appointment not found:", appointmentId);
    return res.status(404).send("Appointment not found");
  }
  
  console.log("Processing call for appointment:", appointment.appointmentId);

  const existingRecords = await storage.getRecordsByAppointmentId(appointment.appointmentId);
  const attemptNumber = existingRecords.filter(r => r.outcome === "NO_RESPONSE").length + 1;

  const session: CallSession = {
    callId: callSid,
    appointmentId: appointment.appointmentId,
    phoneNumber: appointment.phoneNumber,
    state: "INITIATED",
    appointment: appointment,
    attemptNumber: attemptNumber
  };

  const agent = new VoiceAgent(session, storage);
  activeCalls.set(callSid, agent);
  await agent.handleConnected();

  const twiml = generateTwiMLForPrompt(appointment.appointmentTime, callSid);
  res.type("text/xml");
  res.send(twiml);
});

app.post("/webhook/call/input", async (req, res) => {
  const callSid = req.body.CallSid || req.query.callSid as string;
  const dtmf = req.body.Digits;
  const agent = activeCalls.get(callSid);

  if (!agent) {
    return res.status(200).send(generateTwiMLForHangup());
  }

  const outcome = await agent.processDtmfInput(dtmf);
  
  if (outcome) {
    activeCalls.delete(callSid);
    const twiml = generateTwiMLForInput(dtmf);
    res.type("text/xml");
    res.send(twiml);
  } else {
    res.type("text/xml");
    res.send(generateTwiMLForInput(""));
  }
});

app.get("/webhook/call/timeout", async (req, res) => {
  const callSid = req.query.callSid as string;
  const agent = activeCalls.get(callSid);

  if (agent) {
    const outcome = await agent.handleNoResponse();
    activeCalls.delete(callSid);
    
    const session = agent.getSession();
    const appointment = await getAppointmentById(session.appointmentId);
    if (appointment && await shouldRetry(session.appointmentId, outcome, storage)) {
      await scheduleRetry(appointment, storage);
    }
  }

  res.type("text/xml");
  res.send(generateTwiMLForHangup());
});

app.post("/api/call/initiate", async (req, res) => {
  const { appointmentId } = req.body;

  if (!appointmentId) {
    return res.status(400).json({ error: "Missing appointmentId" });
  }

  const appointment = await getAppointmentById(appointmentId);
  if (!appointment) {
    return res.status(404).json({ error: "Appointment not found" });
  }

  const callSid = await initiateCall(appointment, "");

  res.json({ callId: callSid, appointmentId, status: "initiated" });
});

app.post("/webhook/incoming-call", (req, res) => {
  const forwardToNumber = process.env.FORWARD_TO_NUMBER || process.env.TEST_PHONE_NUMBER;
  
  if (!forwardToNumber) {
    res.type("text/xml");
    res.send(`<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">No forwarding number configured.</Say>
  <Hangup/>
</Response>`);
    return;
  }
  
  const twiml = generateTwiMLForForward(forwardToNumber);
  res.type("text/xml");
  res.send(twiml);
});

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.post("/webhook/test", (req, res) => {
  console.log("✅ Test webhook received!", req.body);
  res.type("text/xml");
  res.send(`<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">Test webhook is working!</Say>
  <Hangup/>
</Response>`);
});

app.get("/webhook/test", (req, res) => {
  console.log("✅ Test webhook GET received!", req.query);
  res.type("text/xml");
  res.send(`<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">Test webhook GET is working!</Say>
  <Hangup/>
</Response>`);
});

const PORT = process.env.PORT || 3000;

async function start() {
  await storage.initialize();
  app.listen(PORT, () => {
    console.log(`Voice Agent server running on port ${PORT}`);
    console.log(`Webhook base URL: ${process.env.WEBHOOK_BASE_URL || "http://localhost:3000"}`);
  });
}

start().catch(error => {
  console.error("Fatal error:", error);
  process.exit(1);
});
