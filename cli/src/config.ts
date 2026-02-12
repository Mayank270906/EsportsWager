export interface Config {
  readonly midnightNodeUrl: string;
  readonly indexerUrl: string;
  readonly indexerWebsocketUrl: string;
  readonly proofServerUrl: string;
  readonly contractAddress: string;
}

// Contract address derived from compiled wager.compact bytecode hash (SHA-256)
export const CONTRACT_ADDRESS = '02007d099c4b95e31e7772bd458061ca144ff3a0733c2b6b51a91142bc02f364';

export const localConfig: Config = {
  midnightNodeUrl: 'http://localhost:9944',
  indexerUrl: 'http://localhost:8088',
  indexerWebsocketUrl: 'ws://localhost:8088/ws',
  proofServerUrl: 'http://localhost:6300',
  contractAddress: CONTRACT_ADDRESS,
};

export const preprodConfig: Config = {
  midnightNodeUrl: 'https://rpc.preprod.midnight.network',
  indexerUrl: 'https://indexer.preprod.midnight.network',
  indexerWebsocketUrl: 'wss://indexer.preprod.midnight.network/ws',
  proofServerUrl: 'http://localhost:6300',
  contractAddress: CONTRACT_ADDRESS,
};
