import { CallSimulator } from "./simulator";
import { MOCK_APPOINTMENTS } from "./mockData";
import { SimulatedInput } from "./types";

function getRandomInput(): SimulatedInput {
  const inputs: SimulatedInput[] = ["1", "2", "0", "NO_RESPONSE", "VOICEMAIL"];
  const weights = [0.4, 0.2, 0.1, 0.2, 0.1];
  
  const random = Math.random();
  let cumulative = 0;
  
  for (let i = 0; i < inputs.length; i++) {
    cumulative += weights[i];
    if (random <= cumulative) {
      return inputs[i];
    }
  }
  
  return inputs[0];
}

async function main() {
  console.log("=".repeat(60));
  console.log("Voice Agent MVP - Appointment Risk Mitigation");
  console.log("=".repeat(60));

  const simulator = new CallSimulator();
  const useRandomInputs = process.env.RANDOM === "true";

  const scenarios: Array<{ appointmentIndex: number; input: SimulatedInput }> = useRandomInputs
    ? MOCK_APPOINTMENTS.map((_, index) => ({
        appointmentIndex: index,
        input: getRandomInput()
      }))
    : [
        { appointmentIndex: 0, input: "1" },
        { appointmentIndex: 1, input: "2" },
        { appointmentIndex: 2, input: "0" },
        { appointmentIndex: 0, input: "NO_RESPONSE" },
        { appointmentIndex: 1, input: "VOICEMAIL" }
      ];

  for (const scenario of scenarios) {
    const appointment = MOCK_APPOINTMENTS[scenario.appointmentIndex];
    
    if (!appointment) {
      console.error(`Appointment index ${scenario.appointmentIndex} not found`);
      continue;
    }

    const shouldRetry = scenario.input === "NO_RESPONSE" || scenario.input === "VOICEMAIL";
    
    if (shouldRetry) {
      await simulator.simulateCallWithRetry(appointment, scenario.input);
    } else {
      await simulator.simulateCall(appointment, scenario.input);
    }
    
    if (scenarios.indexOf(scenario) < scenarios.length - 1) {
      console.log("\n" + "-".repeat(60) + "\n");
    }
  }

  console.log("\n" + "=".repeat(60));
  console.log("Call Records Summary");
  console.log("=".repeat(60));
  const records = simulator.getCallRecords();
  console.log(JSON.stringify(records, null, 2));
  console.log(`\nTotal calls processed: ${records.length}`);
  
  const outcomes = records.reduce((acc, r) => {
    acc[r.outcome] = (acc[r.outcome] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  
  console.log("\nOutcome Summary:");
  Object.entries(outcomes).forEach(([outcome, count]) => {
    console.log(`  ${outcome}: ${count}`);
  });
}

// Run the simulation
main().catch(error => {
  console.error("Fatal error:", error);
  process.exit(1);
});

