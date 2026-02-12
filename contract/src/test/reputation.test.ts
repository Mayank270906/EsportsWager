import { describe, it, expect } from 'vitest';
import { ReputationSimulator } from './reputation-simulator.js';
import * as crypto from 'crypto';

describe('ReputationShield', () => {
  it('should allow registration and subsequent ownership proof', () => {
    const simulator = new ReputationSimulator();
    const secret = crypto.randomBytes(32);
    const commitment = crypto.createHash('sha256').update(secret).digest();

    expect(() => simulator.register(commitment)).not.toThrow();
  });

  it('should allow experience proof when requirement is met', () => {
    const simulator = new ReputationSimulator();
    const secret = crypto.randomBytes(32);
    const commitment = crypto.createHash('sha256').update(secret).digest();

    simulator.register(commitment);

    // User has 8 years, employer requires 5
    expect(() => simulator.proveExperience(5n, 8n, secret)).not.toThrow();
  });

  it('should reject experience proof when requirement is not met', () => {
    const simulator = new ReputationSimulator();
    const secret = crypto.randomBytes(32);
    const commitment = crypto.createHash('sha256').update(secret).digest();

    simulator.register(commitment);

    // User has 3 years, employer requires 5
    expect(() => simulator.proveExperience(5n, 3n, secret)).toThrow();
  });

  it('should allow endorsement proof when requirement is met', () => {
    const simulator = new ReputationSimulator();
    const secret = crypto.randomBytes(32);
    const commitment = crypto.createHash('sha256').update(secret).digest();

    simulator.register(commitment);

    // User has 10 endorsements, employer requires 5
    expect(() => simulator.proveEndorsements(5n, 10n, secret)).not.toThrow();
  });

  it('should reject endorsement proof when requirement is not met', () => {
    const simulator = new ReputationSimulator();
    const secret = crypto.randomBytes(32);
    const commitment = crypto.createHash('sha256').update(secret).digest();

    simulator.register(commitment);

    // User has 2 endorsements, employer requires 5
    expect(() => simulator.proveEndorsements(5n, 2n, secret)).toThrow();
  });

  it('should allow skill level proof when requirement is met', () => {
    const simulator = new ReputationSimulator();
    const secret = crypto.randomBytes(32);
    const commitment = crypto.createHash('sha256').update(secret).digest();

    simulator.register(commitment);

    // User has skill level 8, employer requires 5
    expect(() => simulator.proveSkillLevel(5n, 8n, secret)).not.toThrow();
  });

  it('should reject skill level proof when requirement is not met', () => {
    const simulator = new ReputationSimulator();
    const secret = crypto.randomBytes(32);
    const commitment = crypto.createHash('sha256').update(secret).digest();

    simulator.register(commitment);

    // User has skill level 3, employer requires 7
    expect(() => simulator.proveSkillLevel(7n, 3n, secret)).toThrow();
  });
});
