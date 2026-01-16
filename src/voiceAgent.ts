import { CallSession, CallOutcome, Appointment } from "./types";
import { CallStateMachine } from "./stateMachine";
import { CallRecordStorage } from "./persistence";

export class VoiceAgent {
  private stateMachine: CallStateMachine;
  private storage: CallRecordStorage;

  constructor(session: CallSession, storage: CallRecordStorage) {
    this.stateMachine = new CallStateMachine(session);
    this.storage = storage;
  }

  async handleConnected(): Promise<void> {
    this.stateMachine.transitionTo("CONNECTED");
    this.stateMachine.transitionTo("WAITING_FOR_INPUT");
  }

  async processDtmfInput(dtmf: string): Promise<CallOutcome | null> {
    const currentState = this.stateMachine.getState();
    
    if (currentState !== "WAITING_FOR_INPUT") {
      return null;
    }

    const outcome = this.stateMachine.resolveOutcome(dtmf);
    
    if (outcome) {
      this.stateMachine.transitionTo("COMPLETED");
      await this.saveCallRecord(outcome);
    }

    return outcome;
  }

  async handleNoResponse(): Promise<CallOutcome> {
    this.stateMachine.setNoResponse();
    this.stateMachine.transitionTo("COMPLETED");
    const outcome = "NO_RESPONSE";
    await this.saveCallRecord(outcome);
    return outcome;
  }

  private async saveCallRecord(outcome: CallOutcome): Promise<void> {
    const session = this.stateMachine.getSession();
    const record = {
      callId: session.callId,
      appointmentId: session.appointmentId,
      phoneNumber: session.phoneNumber,
      outcome: outcome,
      createdAt: new Date()
    };

    await this.storage.addRecord(record);
  }

  getSession(): CallSession {
    return this.stateMachine.getSession();
  }

  isCompleted(): boolean {
    return this.stateMachine.isCompleted();
  }
}
