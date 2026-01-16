import { CallState, CallSession, SimulatedInput, CallOutcome } from "./types";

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
      INITIATED: ["PLAYING_AGENT_MESSAGE", "COMPLETED"],
      PLAYING_AGENT_MESSAGE: ["WAITING_FOR_RESPONSE"],
      WAITING_FOR_RESPONSE: ["COMPLETED"],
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

  resolveOutcome(input: SimulatedInput): CallOutcome {
    const outcomeMap: Record<SimulatedInput, CallOutcome> = {
      "1": "CONFIRMED",
      "2": "RESCHEDULE_REQUESTED",
      "0": "HUMAN_HANDOFF",
      "NO_RESPONSE": "NO_RESPONSE",
      "VOICEMAIL": "VOICEMAIL"
    };

    const outcome = outcomeMap[input];
    this.session.outcome = outcome;
    return outcome;
  }

  isCompleted(): boolean {
    return this.session.state === "COMPLETED";
  }
}

