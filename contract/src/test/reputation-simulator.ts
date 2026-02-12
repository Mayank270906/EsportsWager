import { Reputation, type ReputationPrivateState } from '@reputation-shield/contract';
import { Simulator, type CircuitContext, type Contract } from '@midnight-ntwrk/compact-runtime';

export class ReputationSimulator {
  readonly contract: Contract<ReputationPrivateState>;
  circuitContext: CircuitContext<ReputationPrivateState>;

  constructor() {
    this.contract = Reputation.Contract.make();
    this.circuitContext = Simulator.createContext(this.contract, { reputationSecret: new Uint8Array(32) });
  }

  register(commitment: Uint8Array): void {
    const walletAddress = new Uint8Array(32);
    const result = Simulator.run(this.contract.circuits.register, this.circuitContext, [commitment, walletAddress]);
    this.circuitContext = result.context;
  }

  proveOwnership(secret: Uint8Array): void {
    const walletAddress = new Uint8Array(32);
    const result = Simulator.run(this.contract.circuits.prove_ownership, this.circuitContext, [secret, walletAddress]);
    this.circuitContext = result.context;
  }

  proveExperience(minYears: bigint, actualYears: bigint, secret: Uint8Array): void {
    const walletAddress = new Uint8Array(32);
    const result = Simulator.run(this.contract.circuits.prove_experience, this.circuitContext, [minYears, actualYears, secret, walletAddress]);
    this.circuitContext = result.context;
  }

  proveEndorsements(minCount: bigint, actualCount: bigint, secret: Uint8Array): void {
    const walletAddress = new Uint8Array(32);
    const result = Simulator.run(this.contract.circuits.prove_endorsements, this.circuitContext, [minCount, actualCount, secret, walletAddress]);
    this.circuitContext = result.context;
  }

  proveSkillLevel(requiredLevel: bigint, actualLevel: bigint, secret: Uint8Array): void {
    const walletAddress = new Uint8Array(32);
    const result = Simulator.run(this.contract.circuits.prove_skill_level, this.circuitContext, [requiredLevel, actualLevel, secret, walletAddress]);
    this.circuitContext = result.context;
  }
}
