import { EsportsWager, type WagerPrivateState } from '@esport-wager/contract';
import type { MidnightProviders } from '@midnight-ntwrk/midnight-js-types';
import type { DeployedContract, FoundContract } from '@midnight-ntwrk/midnight-js-contracts';
import type { ImpureCircuitId } from '@midnight-ntwrk/compact-js';

export type WagerCircuits = ImpureCircuitId<EsportsWager.Contract<WagerPrivateState>>;

export const WagerPrivateStateId = 'wagerPrivateState';

export type WagerProviders = MidnightProviders<WagerCircuits, typeof WagerPrivateStateId, WagerPrivateState>;

export type WagerContract = EsportsWager.Contract<WagerPrivateState>;

export type DeployedWagerContract = DeployedContract<WagerContract> | FoundContract<WagerContract>;
