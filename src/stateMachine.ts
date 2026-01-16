import { CallState, CallSession, CallOutcome } from "./types";

export class CallStateMachine {
  private session: CallSession;

  constructor(session: CallSession) {
    this.session = session;
  }

  getState(): CallState {
    return this.session.state;
  }

  getSession(): CallSession {
    return this.session;
  }

  transitionTo(state: CallState): void {
    const validTransitions: Record<CallState, CallState[]> = {
      INITIATED: ["CONNECTED", "COMPLETED"],
      CONNECTED: ["WAITING_FOR_INPUT", "COMPLETED"],
      WAITING_FOR_INPUT: ["COMPLETED"],
      COMPLETED: []
    };

    const allowedStates = validTransitions[this.session.state];
    if (!allowedStates.includes(state)) {
      throw new Error(
        `Invalid transition from ${this.session.state} to ${state}`
      );
    }

    this.session.state = state;
  }

  resolveOutcome(dtmf: string): CallOutcome | null {
    if (dtmf === "1") {
      this.session.outcome = "CONFIRMED";
      return "CONFIRMED";
    }
    if (dtmf === "2") {
      this.session.outcome = "RESCHEDULE_REQUESTED";
      return "RESCHEDULE_REQUESTED";
    }
    return null;
  }

  setNoResponse(): void {
    this.session.outcome = "NO_RESPONSE";
  }

  isCompleted(): boolean {
    return this.session.state === "COMPLETED";
  }
}

