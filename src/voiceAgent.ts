import { CallSession, SimulatedInput, CallOutcome, Appointment } from "./types";
import { CallStateMachine } from "./stateMachine";
import { CallRecordStorage } from "./persistence";
import { AGENT_SCRIPT } from "./mockData";
import * as fs from "fs";
import * as path from "path";

export class VoiceAgent {
  private stateMachine: CallStateMachine;
  private storage: CallRecordStorage;
  private audioFilePath: string;

  constructor(session: CallSession, storage: CallRecordStorage) {
    this.stateMachine = new CallStateMachine(session);
    this.storage = storage;
    // Resolve audio path relative to project root (works from both src/ and dist/)
    const projectRoot = path.resolve(__dirname, "..");
    this.audioFilePath = path.join(projectRoot, "audio", "agent_call.mp3");
  }

  async initiateCall(): Promise<void> {
    const appointment = this.stateMachine.getSession().appointment;
    console.log(`\n📞 Outbound call initiated for appointment ${appointment.appointmentId}`);
    console.log(`   Patient: ${appointment.patientName}`);
    console.log(`   Appointment: ${appointment.appointmentTime}`);
    
    this.stateMachine.transitionTo("PLAYING_AGENT_MESSAGE");
    await this.playAgentMessage();
  }

  private async playAgentMessage(): Promise<void> {
    const appointment = this.stateMachine.getSession().appointment;
    const script = AGENT_SCRIPT.replace("{appointmentTime}", appointment.appointmentTime);
    
    console.log(`\n🔊 Playing agent message...`);
    console.log(`   "${script}"`);
    
    // Check if audio file exists
    if (fs.existsSync(this.audioFilePath)) {
      console.log(`   ✓ Audio file found at ${this.audioFilePath}`);
      console.log(`   (In a real system, this would play the audio file)`);
    } else {
      console.log(`   ⚠ Audio file not found at ${this.audioFilePath}`);
      console.log(`   (Using text representation for simulation)`);
    }

    // Simulate audio playback delay
    await this.delay(1000);

    this.stateMachine.transitionTo("WAITING_FOR_RESPONSE");
    console.log(`\n⏳ Waiting for patient response...`);
  }

  async handleVoicemail(): Promise<CallOutcome> {
    const outcome = this.stateMachine.resolveOutcome("VOICEMAIL");
    this.stateMachine.transitionTo("COMPLETED");
    await this.saveCallRecord(outcome);
    return outcome;
  }

  async processResponse(input: SimulatedInput): Promise<CallOutcome> {
    const currentState = this.stateMachine.getState();
    
    if (currentState !== "WAITING_FOR_RESPONSE") {
      throw new Error(`Cannot process response in state: ${currentState}`);
    }

    const outcome = this.stateMachine.resolveOutcome(input);
    
    console.log(`\n📥 Patient input received: ${input}`);
    console.log(`   Outcome: ${outcome}`);

    if (outcome === "HUMAN_HANDOFF") {
      console.log(`   🔄 Transferring to human agent...`);
      await this.delay(500);
      console.log(`   ✓ Connected to human agent`);
    }

    this.stateMachine.transitionTo("COMPLETED");
    await this.saveCallRecord(outcome);

    return outcome;
  }

  private async saveCallRecord(outcome: CallOutcome): Promise<void> {
    const session = this.stateMachine.getSession();
    const record = {
      appointmentId: session.appointmentId,
      outcome: outcome,
      timestamp: new Date().toISOString(),
      attemptNumber: session.attemptNumber || 1
    };

    this.storage.addRecord(record);
    console.log(`\n💾 Call record saved:`);
    console.log(`   ${JSON.stringify(record, null, 2)}`);
  }

  getSession(): CallSession {
    return this.stateMachine.getSession();
  }

  isCompleted(): boolean {
    return this.stateMachine.isCompleted();
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

