# Voice Agent MVP - Appointment Risk Mitigation

A minimal viable product (MVP) for an outbound voice agent system that simulates appointment confirmation calls. This system uses **mock data and pre-generated voice audio** with **no real telephony integration**.

## Overview

This MVP demonstrates the core conversation flow, state management, and system design for an appointment risk mitigation system. It simulates outbound calls to patients with upcoming appointments, asks whether they want to keep or reschedule, and records the outcome.

## Why Telephony is Mocked

This MVP intentionally avoids real telephony infrastructure to:

1. **Focus on Core Logic**: Prioritize conversation flow, state management, and business logic over telephony complexity
2. **Deterministic Testing**: Enable predictable, repeatable simulations without external dependencies
3. **Rapid Development**: Build and test the system without API keys, phone numbers, or telephony setup
4. **Cost Efficiency**: Avoid telephony costs during development and testing phases

## Architecture

### Core Components

1. **State Machine** (`src/stateMachine.ts`)
   - Manages call flow states and transitions
   - Ensures valid state transitions
   - Resolves outcomes from patient input

2. **Voice Agent** (`src/voiceAgent.ts`)
   - Orchestrates the call flow
   - Handles agent message playback (simulated)
   - Processes patient responses
   - Manages call session lifecycle

3. **Call Simulator** (`src/simulator.ts`)
   - Simulates complete call scenarios
   - Manages mock appointment data
   - Coordinates agent interactions

4. **Persistence Layer** (`src/persistence.ts`)
   - Stores call records in JSON format
   - Provides simple file-based storage
   - Loads existing records on startup

## Design Decisions

### State Machine Pattern
**Decision**: Use a state machine to manage call flow states.

**Rationale**: 
- Ensures valid state transitions and prevents invalid operations
- Makes the call flow explicit and testable
- Easy to extend with new states (e.g., voicemail, human handoff)
- Centralizes state transition logic in one place

**Trade-offs**: 
- Adds some complexity for simple flows, but pays off as features grow
- State transitions are synchronous; async state management would be needed for production

### File-Based Persistence
**Decision**: Store call records in a JSON file instead of a database.

**Rationale**:
- Zero dependencies for MVP
- Easy to inspect and debug
- Sufficient for single-instance, low-volume scenarios
- Can be easily migrated to a database later

**Trade-offs**:
- Not suitable for concurrent writes or high volume
- No querying capabilities
- File I/O is blocking (acceptable for MVP)

### Simulated Input with Retry Logic
**Decision**: Support retry logic for `NO_RESPONSE` and `VOICEMAIL` outcomes with configurable max attempts.

**Rationale**:
- Models real-world behavior where calls may need retries
- Demonstrates how to handle transient failures
- Attempt numbers help track retry history
- Configurable max attempts allows testing different strategies

**Trade-offs**:
- Retries are automatic; production might need exponential backoff or scheduling
- No distinction between different retry reasons (busy, no answer, voicemail)

### Human Handoff as First-Class Outcome
**Decision**: Treat human handoff (`"0"`) as a distinct outcome, not just another input.

**Rationale**:
- Important business metric to track
- May require different handling (e.g., routing to CRM)
- Clear separation of automated vs. human-assisted interactions
- Easy to extend with handoff metadata (agent ID, wait time, etc.)

**Trade-offs**:
- Adds complexity to outcome types
- In production, might need more granular handoff reasons

### Voicemail Detection Before Call
**Decision**: Detect voicemail before playing agent message, not after.

**Rationale**:
- More realistic (voicemail is detected when call connects)
- Avoids wasting audio playback
- Allows different voicemail-specific messaging
- Simpler state flow (no need to handle mid-call voicemail)

**Trade-offs**:
- In reality, voicemail might be detected during the call
- Doesn't handle cases where patient picks up then hangs up

### Weighted Random Input Generation
**Decision**: Use weighted random selection for inputs when `RANDOM=true` mode is enabled.

**Rationale**:
- More realistic testing with varied scenarios
- Weights reflect expected real-world distribution (40% confirm, 20% reschedule, etc.)
- Helps test edge cases and retry logic
- Still deterministic when not using random mode

**Trade-offs**:
- Weights are hardcoded; production might need dynamic adjustment
- Random mode makes debugging harder (can use fixed scenarios instead)

### Separation of Simulator and Agent
**Decision**: Separate `CallSimulator` (orchestration) from `VoiceAgent` (call logic).

**Rationale**:
- Simulator handles retries, attempt tracking, and scenario management
- Agent focuses on single call execution
- Clear separation of concerns
- Easy to swap simulator for production scheduler

**Trade-offs**:
- Some duplication (both have delay methods)
- Simulator knows about retry logic, which could be in agent

### Data Models

```typescript
type Appointment = {
  appointmentId: string;
  patientName: string;
  appointmentTime: string;
}

type CallOutcome = "CONFIRMED" | "RESCHEDULE_REQUESTED" | "NO_RESPONSE" | "HUMAN_HANDOFF" | "VOICEMAIL"

type CallRecord = {
  appointmentId: string;
  outcome: CallOutcome;
  timestamp: string;
  attemptNumber?: number;
}
```

## Call Flow Logic

### State Machine

The system uses a deterministic state machine with the following states:

```
INITIATED → PLAYING_AGENT_MESSAGE → WAITING_FOR_RESPONSE → COMPLETED
         └─────────────────────────────────────────────────┘
                    (for voicemail - early termination)
```

#### State Transitions

1. **INITIATED**
   - Initial state when call is created
   - Transitions to: `PLAYING_AGENT_MESSAGE` (normal flow)
   - Transitions to: `COMPLETED` (voicemail detected early)

2. **PLAYING_AGENT_MESSAGE**
   - Agent audio is played (or simulated)
   - Transitions to: `WAITING_FOR_RESPONSE`

3. **WAITING_FOR_RESPONSE**
   - System waits for patient input
   - Accepts: `"1"`, `"2"`, `"0"`, `"NO_RESPONSE"`, or `"VOICEMAIL"`
   - Transitions to: `COMPLETED`

4. **COMPLETED**
   - Final state after outcome is resolved
   - Call record is persisted
   - No further transitions

**Valid Transitions:**
- `INITIATED` → `PLAYING_AGENT_MESSAGE` (normal flow)
- `INITIATED` → `COMPLETED` (voicemail detected early)
- `PLAYING_AGENT_MESSAGE` → `WAITING_FOR_RESPONSE`
- `WAITING_FOR_RESPONSE` → `COMPLETED`

Invalid transitions will throw an error:
```typescript
// This will throw: "Invalid transition from WAITING_FOR_RESPONSE to INITIATED"
stateMachine.transitionTo("INITIATED"); // ❌ Invalid
```

### Outcome Resolution

Patient input maps to outcomes as follows:

| Input | Outcome | Retryable | Description |
|-------|---------|-----------|-------------|
| `"1"` | `CONFIRMED` | No | Patient confirms appointment |
| `"2"` | `RESCHEDULE_REQUESTED` | No | Patient wants to reschedule |
| `"0"` | `HUMAN_HANDOFF` | No | Patient requests human agent |
| `"NO_RESPONSE"` | `NO_RESPONSE` | Yes | Patient didn't respond |
| `"VOICEMAIL"` | `VOICEMAIL` | Yes | Call went to voicemail |

### Retry Logic

The system automatically retries calls that result in `NO_RESPONSE` or `VOICEMAIL` outcomes:
- Maximum retry attempts: 3 (configurable)
- Each retry is tracked with an `attemptNumber` in the call record
- Retries happen automatically when using `simulateCallWithRetry()`
- Final outcome is recorded after max attempts are reached

### Agent Script

The agent uses a predefined script:

> "Hello, this is an automated call from ThinkDTM regarding your upcoming appointment.
> You have an appointment scheduled on {appointmentTime}.
> If you would like to confirm this appointment, press 1.
> If you would like to reschedule, press 2.
> To speak with a representative, press 0."

The `{appointmentTime}` placeholder is replaced with the actual appointment time for each call.

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn

### Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Generate audio file (optional):**
   ```bash
   npm run generate-audio
   ```
   Note: The system works without the audio file, using text logs instead.

3. **Run the simulation:**
   ```bash
   npm run dev
   ```
   or
   ```bash
   npm run build && npm start
   ```

4. **Run with random inputs (optional):**
   ```bash
   RANDOM=true npm run dev
   ```
   This uses weighted random inputs (40% confirm, 20% reschedule, 10% handoff, 20% no response, 10% voicemail)

### Running the Default Simulation

The default simulation (`npm run dev`) runs 5 scenarios:
1. Appointment 1: Patient confirms (input: "1")
2. Appointment 2: Patient reschedules (input: "2")
3. Appointment 3: Human handoff (input: "0")
4. Appointment 1: No response with retries (input: "NO_RESPONSE")
5. Appointment 2: Voicemail with retries (input: "VOICEMAIL")

The simulation displays:
- Call flow logs for each scenario
- Call records summary (all saved records)
- Total calls processed
- Outcome distribution statistics

## Programmatic Usage

### Simulate a Single Call

```typescript
import { CallSimulator } from "./simulator";
import { Appointment, SimulatedInput } from "./types";

const simulator = new CallSimulator();

const appointment: Appointment = {
  appointmentId: "APT-001",
  patientName: "John Doe",
  appointmentTime: "January 20th at 3 PM"
};

// Simulate patient pressing "1" to confirm
await simulator.simulateCall(appointment, "1");

// Get all call records
const records = simulator.getCallRecords();
console.log(records);
```

### Custom Scenarios

```typescript
// Patient confirms appointment
await simulator.simulateCall(appointment, "1");
// Outcome: CONFIRMED

// Patient wants to reschedule
await simulator.simulateCall(appointment, "2");
// Outcome: RESCHEDULE_REQUESTED

// Patient requests human agent
await simulator.simulateCall(appointment, "0");
// Outcome: HUMAN_HANDOFF

// Patient doesn't respond (retryable)
await simulator.simulateCall(appointment, "NO_RESPONSE");
// Outcome: NO_RESPONSE

// Call goes to voicemail (retryable)
await simulator.simulateCall(appointment, "VOICEMAIL");
// Outcome: VOICEMAIL
```

### Retry Logic

For retryable outcomes (`NO_RESPONSE` and `VOICEMAIL`), use `simulateCallWithRetry()`:

```typescript
// Automatically retries up to 3 times (default)
await simulator.simulateCallWithRetry(appointment, "NO_RESPONSE");

// Custom max attempts
await simulator.simulateCallWithRetry(appointment, "VOICEMAIL", 5);
```

Each retry attempt is tracked with an `attemptNumber` in the call record.

### Using the Voice Agent Directly

```typescript
import { VoiceAgent } from "./voiceAgent";
import { CallRecordStorage } from "./persistence";
import { Appointment } from "./types";

const storage = new CallRecordStorage();
const session = {
  appointmentId: "APT-001",
  state: "INITIATED" as const,
  appointment: {
    appointmentId: "APT-001",
    patientName: "John Doe",
    appointmentTime: "January 20th at 3 PM"
  }
};

const agent = new VoiceAgent(session, storage);

// Initiate call
await agent.initiateCall();

// Process response
await agent.processResponse("1");

// Handle voicemail (detected before call connects)
await agent.handleVoicemail();

// Check if completed
if (agent.isCompleted()) {
  console.log("Call completed!");
}
```

## Project Structure

```
.
├── src/
│   ├── types.ts              # TypeScript type definitions
│   ├── mockData.ts           # Mock appointments and agent script
│   ├── stateMachine.ts       # Call flow state machine
│   ├── persistence.ts        # Call record storage
│   ├── voiceAgent.ts         # Main agent orchestration
│   ├── simulator.ts          # Call simulation logic
│   └── index.ts              # Entry point
├── scripts/
│   └── generate-audio.js     # Audio generation script
├── audio/
│   └── agent_call.mp3        # Pre-generated agent voice (generated)
├── call-records.json         # Persisted call records (generated)
├── package.json
├── tsconfig.json
└── README.md
```

## Call Records

Call records are automatically saved to `call-records.json`:

```json
[
  {
    "appointmentId": "APT-001",
    "outcome": "CONFIRMED",
    "timestamp": "2024-01-15T10:30:00.000Z",
    "attemptNumber": 1
  },
  {
    "appointmentId": "APT-001",
    "outcome": "NO_RESPONSE",
    "timestamp": "2024-01-15T10:31:00.000Z",
    "attemptNumber": 2
  }
]
```

**Fields:**
- `appointmentId`: Unique appointment identifier
- `outcome`: One of `CONFIRMED`, `RESCHEDULE_REQUESTED`, `HUMAN_HANDOFF`, `NO_RESPONSE`, or `VOICEMAIL`
- `timestamp`: ISO 8601 timestamp
- `attemptNumber`: Retry attempt number (1 for first attempt, 2+ for retries)

## Mock Data

Edit `src/mockData.ts` to add or modify mock appointments:

```typescript
export const MOCK_APPOINTMENTS: Appointment[] = [
  {
    appointmentId: "APT-001",
    patientName: "John Doe",
    appointmentTime: "January 20th at 3 PM"
  },
  // Add more appointments...
];
```

## Audio Generation

### macOS (using built-in 'say' command)

```bash
npm run generate-audio
```

### Manual Generation

1. Use any TTS service (Google Cloud TTS, Amazon Polly, Azure, etc.)
2. Convert the agent script to speech
3. Save as `audio/agent_call.mp3`

The agent script template is in `src/mockData.ts`:
```
Hello, this is an automated call from ThinkDTM regarding your upcoming appointment.
You have an appointment scheduled on {appointmentTime}.
If you would like to confirm this appointment, press 1.
If you would like to reschedule, press 2.
To speak with a representative, press 0.
```

Replace `{appointmentTime}` with the actual appointment time when generating audio, or use dynamic TTS in production.

**Note**: The script now includes the human handoff option (press 0). The audio file is optional—the system will work without it, using text logs to simulate playback.

## Example Output

```
============================================================
Voice Agent MVP - Appointment Risk Mitigation
============================================================

📞 Outbound call initiated for appointment APT-001
   Patient: John Doe
   Appointment: January 20th at 3 PM

🔊 Playing agent message...
   "Hello, this is an automated call from ThinkDTM..."

⏳ Waiting for patient response...

📥 Patient input received: 1
   Outcome: CONFIRMED

💾 Call record saved:
   {
     "appointmentId": "APT-001",
     "outcome": "CONFIRMED",
     "timestamp": "2024-01-15T10:30:00.000Z",
     "attemptNumber": 1
   }

✅ Call flow completed successfully
```

## How This Would Swap to Real Telephony in Production

To transition from this MVP to a production system with real telephony:

### 1. Replace Audio Playback

**Current (MVP)**:
- Pre-generated audio file
- Simulated playback via logs

**Production**:
- Integrate with Twilio Voice API, Amazon Connect, or similar
- Use real-time TTS (e.g., Twilio's `<Say>` verb or AWS Polly)
- Stream audio to phone connection

### 2. Replace Simulated Input

**Current (MVP)**:
- Predefined input values (`"1"`, `"2"`, `"NO_RESPONSE"`)

**Production**:
- Use DTMF (Dual-Tone Multi-Frequency) detection for keypad input
- Integrate speech recognition (e.g., Twilio Speech Recognition, AWS Transcribe)
- Handle voice responses with NLP for natural language understanding

### 3. Add Telephony Integration

**Current (MVP)**:
- No actual phone calls

**Production**:
- Use Twilio Voice API to make outbound calls:
  ```typescript
  const call = await twilioClient.calls.create({
    to: patientPhoneNumber,
    from: twilioPhoneNumber,
    url: 'https://your-server.com/call-handler'
  });
  ```
- Implement webhook handlers for call events (answered, completed, etc.)
- Handle call status updates and error scenarios

### 4. Enhance State Management

**Current (MVP)**:
- In-memory state machine
- Single call at a time

**Production**:
- Use Redis or database for distributed state management
- Handle concurrent calls
- Implement call queuing and retry logic
- Add timeout handling for real-world scenarios

### 5. Add Real-Time Processing

**Current (MVP)**:
- Synchronous, deterministic flow

**Production**:
- Asynchronous event-driven architecture
- WebSocket connections for real-time updates
- Queue-based processing (e.g., RabbitMQ, AWS SQS)
- Handle network latency and connection issues

### 6. Integrate with Scheduling System

**Current (MVP)**:
- Mock appointment data

**Production**:
- Connect to real appointment/calendar system (e.g., Epic, Cerner)
- Pull actual appointment data
- Update appointment status based on outcomes
- Trigger rescheduling workflows

### Example Production Integration (Twilio)

```typescript
// Production voice agent with Twilio
import twilio from 'twilio';

class ProductionVoiceAgent {
  async initiateCall(appointment: Appointment) {
    const call = await twilioClient.calls.create({
      to: appointment.patientPhone,
      from: '+1234567890',
      url: 'https://api.example.com/call-handler',
      statusCallback: 'https://api.example.com/call-status'
    });
    
    // Store call SID for tracking
    await this.storeCallSession(appointment.appointmentId, call.sid);
  }
  
  // Webhook handler for Twilio
  async handleCallEvent(event: TwilioCallEvent) {
    const session = await this.getCallSession(event.callSid);
    const stateMachine = new CallStateMachine(session);
    
    if (event.digits === '1') {
      await stateMachine.processResponse('1');
    } else if (event.digits === '2') {
      await stateMachine.processResponse('2');
    }
  }
}
```

## Limitations & Non-Goals

This MVP intentionally does **not** include:

- ❌ Live phone calls or telephony integration
- ❌ Real-time speech recognition
- ❌ Actual scheduling system integration
- ❌ UI or frontend dashboard
- ❌ Compliance, security, or HIPAA considerations
- ❌ Retry logic or error recovery
- ❌ Multi-language support
- ❌ Call analytics or reporting

## Features

### ✅ Implemented

- **State Machine**: Deterministic call flow with valid state transitions
- **Multiple Outcomes**: CONFIRMED, RESCHEDULE_REQUESTED, NO_RESPONSE, HUMAN_HANDOFF, VOICEMAIL
- **Retry Logic**: Automatic retries for NO_RESPONSE and VOICEMAIL (max 3 attempts)
- **Human Handoff**: Support for transferring to human agent (input `"0"`)
- **Voicemail Detection**: Early detection and handling of voicemail scenarios
- **Attempt Tracking**: Each call record includes attempt number for retry tracking
- **Variable Inputs**: Support for random weighted inputs or fixed scenarios
- **Persistence**: JSON-based storage with automatic loading and saving

## Future Enhancements

Potential extensions (clearly separated from core MVP):

1. **Exponential Backoff**: Add delay between retry attempts
2. **Scheduled Retries**: Retry at different times of day
3. **Multiple Mock Patients**: Process larger batches of appointments
4. **HTTP API**: Expose REST endpoints for programmatic call initiation
5. **Call Analytics**: Track success rates, response times, retry patterns
6. **Voicemail Transcription**: Simulate transcription of voicemail messages
7. **Handoff Metadata**: Track agent ID, wait time, resolution for human handoffs

## License

MIT

