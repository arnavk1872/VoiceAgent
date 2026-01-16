import { Appointment, SimulatedInput, CallOutcome } from "./types";
import { VoiceAgent } from "./voiceAgent";
import { CallRecordStorage } from "./persistence";

const MAX_RETRY_ATTEMPTS = 3;
const RETRYABLE_OUTCOMES: CallOutcome[] = ["NO_RESPONSE", "VOICEMAIL"];

export class CallSimulator {
  private storage: CallRecordStorage;

  constructor() {
    this.storage = new CallRecordStorage();
  }

  async simulateCall(
    appointment: Appointment,
    simulatedInput: SimulatedInput,
    attemptNumber: number = 1
  ): Promise<CallOutcome> {
    const session = {
      appointmentId: appointment.appointmentId,
      state: "INITIATED" as const,
      appointment: appointment,
      attemptNumber: attemptNumber
    };

    const agent = new VoiceAgent(session, this.storage);

    try {
      if (simulatedInput === "VOICEMAIL") {
        console.log(`\n📞 Outbound call initiated for appointment ${appointment.appointmentId}`);
        console.log(`   Patient: ${appointment.patientName}`);
        console.log(`   Appointment: ${appointment.appointmentTime}`);
        console.log(`\n📱 Voicemail detected`);
        console.log(`   Leaving voicemail message...`);
        await this.delay(1000);
        
        const outcome = await agent.handleVoicemail();
        console.log(`\n✅ Voicemail left successfully`);
        return outcome;
      }

      await agent.initiateCall();

      await this.delay(2000);

      const outcome = await agent.processResponse(simulatedInput);

      if (RETRYABLE_OUTCOMES.includes(outcome) && attemptNumber < MAX_RETRY_ATTEMPTS) {
        console.log(`\n🔄 Retryable outcome detected. Will retry (attempt ${attemptNumber}/${MAX_RETRY_ATTEMPTS})`);
        return outcome;
      }

      console.log(`\n✅ Call flow completed successfully`);
      return outcome;
    } catch (error) {
      console.error(`\n❌ Error during call simulation:`, error);
      throw error;
    }
  }

  async simulateCallWithRetry(
    appointment: Appointment,
    simulatedInput: SimulatedInput,
    maxAttempts: number = MAX_RETRY_ATTEMPTS
  ): Promise<CallOutcome> {
    let attemptNumber = 1;
    let lastOutcome: CallOutcome;

    while (attemptNumber <= maxAttempts) {
      if (attemptNumber > 1) {
        console.log(`\n🔄 Retrying call (Attempt ${attemptNumber}/${maxAttempts})...`);
        await this.delay(1000);
      }

      lastOutcome = await this.simulateCall(appointment, simulatedInput, attemptNumber);

      if (!RETRYABLE_OUTCOMES.includes(lastOutcome)) {
        return lastOutcome;
      }

      attemptNumber++;
    }

    console.log(`\n⚠️ Maximum retry attempts (${maxAttempts}) reached. Final outcome: ${lastOutcome!}`);
    return lastOutcome!;
  }

  getCallRecords() {
    return this.storage.getRecords();
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

