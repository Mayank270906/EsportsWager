import * as crypto from 'crypto';
import { Buffer } from 'buffer';
import { WalletFacade } from '@midnight-ntwrk/wallet-sdk-facade';
import { DustWallet } from '@midnight-ntwrk/wallet-sdk-dust-wallet';
import { HDWallet, Roles, generateRandomSeed } from '@midnight-ntwrk/wallet-sdk-hd';
import { ShieldedWallet } from '@midnight-ntwrk/wallet-sdk-shielded';
import {
    createKeystore,
    InMemoryTransactionHistoryStorage,
    PublicKey,
    UnshieldedWallet,
} from '@midnight-ntwrk/wallet-sdk-unshielded-wallet';
import { levelPrivateStateProvider } from '@midnight-ntwrk/midnight-js-level-private-state-provider';
import { httpClientProofProvider } from '@midnight-ntwrk/midnight-js-http-client-proof-provider';
import { indexerPublicDataProvider } from '@midnight-ntwrk/midnight-js-indexer-public-data-provider';
import { NodeZkConfigProvider } from '@midnight-ntwrk/midnight-js-node-zk-config-provider';
import { deployContract } from '@midnight-ntwrk/midnight-js-contracts';
import { CompiledContract } from '@midnight-ntwrk/compact-js';
import { toHex } from '@midnight-ntwrk/midnight-js-utils';
import { EsportsWager } from '@esport-wager/contract';
import * as ledger from '@midnight-ntwrk/ledger-v7';
import * as Rx from 'rxjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const NODE_URL = 'http://localhost:9944';
const INDEXER_URL = 'http://localhost:8088';
const INDEXER_WS_URL = 'ws://localhost:8088/ws';
const PROOF_SERVER_URL = 'http://localhost:6300';

const signTransactionIntents = (
    tx: { intents?: Map<number, any> },
    signFn: (payload: Uint8Array) => ledger.Signature,
    proofMarker: 'proof' | 'pre-proof',
): void => {
    if (!tx.intents || tx.intents.size === 0) return;
    for (const segment of tx.intents.keys()) {
        const intent = tx.intents.get(segment);
        if (!intent) continue;
        const cloned = ledger.Intent.deserialize<ledger.SignatureEnabled, ledger.Proofish, ledger.PreBinding>(
            'signature', proofMarker, 'pre-binding', intent.serialize(),
        );
        const sigData = cloned.signatureData(segment);
        const signature = signFn(sigData);
        if (cloned.fallibleUnshieldedOffer) {
            const sigs = cloned.fallibleUnshieldedOffer.inputs.map(
                (_: ledger.UtxoSpend, i: number) => cloned.fallibleUnshieldedOffer!.signatures.at(i) ?? signature,
            );
            cloned.fallibleUnshieldedOffer = cloned.fallibleUnshieldedOffer.addSignatures(sigs);
        }
        if (cloned.guaranteedUnshieldedOffer) {
            const sigs = cloned.guaranteedUnshieldedOffer.inputs.map(
                (_: ledger.UtxoSpend, i: number) => cloned.guaranteedUnshieldedOffer!.signatures.at(i) ?? signature,
            );
            cloned.guaranteedUnshieldedOffer = cloned.guaranteedUnshieldedOffer.addSignatures(sigs);
        }
        tx.intents.set(segment, cloned);
    }
};

async function main() {
    console.log('=== EsportWager Contract Deployment ===\n');

    // 1. Create HD Wallet
    console.log('Step 1: Creating HD wallet...');
    const seed = generateRandomSeed();
    const hdWallet = new HDWallet(seed);
    const coinSeed = hdWallet.deriveChild(Roles.coin);
    const coinPublicKey = coinSeed.neuter();
    const encSeed = hdWallet.deriveChild(Roles.encryption);
    const encPublicKey = encSeed.neuter();
    const viewingSeed = hdWallet.deriveChild(Roles.viewing);

    // 2. Create wallet components
    console.log('Step 2: Creating wallet components...');
    const unshieldedKeystore = createKeystore(hdWallet);
    const publicKey = new PublicKey(unshieldedKeystore.publicKey);
    const unshieldedWallet = new UnshieldedWallet(
        NODE_URL,
        INDEXER_URL,
        INDEXER_WS_URL,
        unshieldedKeystore,
        new InMemoryTransactionHistoryStorage(),
    );

    const shieldedWallet = new ShieldedWallet(
        NODE_URL,
        INDEXER_WS_URL,
        coinSeed,
        encSeed,
        viewingSeed,
    );

    const dustWallet = new DustWallet(
        NODE_URL,
        INDEXER_WS_URL,
        coinSeed,
    );

    // 3. Create WalletFacade
    console.log('Step 3: Creating WalletFacade...');
    const wallet = new WalletFacade(unshieldedWallet, shieldedWallet, dustWallet);
    wallet.start();

    console.log('Step 4: Waiting for wallet sync...');
    const state = await Rx.firstValueFrom(
        wallet.state().pipe(Rx.filter((s) => s.isSynced)),
    );
    console.log(`Wallet synced. Coin PK: ${state.shielded.coinPublicKey.toHexString().substring(0, 20)}...`);

    // 4. Create providers
    console.log('Step 5: Setting up providers...');
    const zkConfigPath = path.resolve(__dirname, '../../contract/src/managed/wager');
    console.log(`ZK config path: ${zkConfigPath}`);

    const wagerCompiledContract = CompiledContract.make('wager', EsportsWager.Contract).pipe(
        CompiledContract.withVacantWitnesses,
        CompiledContract.withCompiledFileAssets(zkConfigPath),
    );

    const shieldedSecretKeys = {
        coinSecretKey: coinSeed.secretKey(),
        encryptionSecretKey: encSeed.secretKey(),
    } as ledger.ZswapSecretKeys;

    const dustSecretKey = coinSeed.secretKey() as ledger.DustSecretKey;

    const walletAndMidnightProvider = {
        getCoinPublicKey() {
            return state.shielded.coinPublicKey.toHexString();
        },
        getEncryptionPublicKey() {
            return state.shielded.encryptionPublicKey.toHexString();
        },
        async balanceTx(tx: any, ttl?: any) {
            const recipe = await wallet.balanceUnboundTransaction(
                tx,
                { shieldedSecretKeys, dustSecretKey },
                { ttl: ttl ?? new Date(Date.now() + 30 * 60 * 1000) },
            );
            const signFn = (payload: Uint8Array) => unshieldedKeystore.signData(payload);
            signTransactionIntents(recipe.baseTransaction, signFn, 'proof');
            if (recipe.balancingTransaction) {
                signTransactionIntents(recipe.balancingTransaction, signFn, 'pre-proof');
            }
            return wallet.finalizeRecipe(recipe);
        },
        submitTx(tx: any) {
            return wallet.submitTransaction(tx) as any;
        },
    };

    const providers = {
        privateStateProvider: levelPrivateStateProvider({ dir: path.resolve(__dirname, '.private-state') }),
        publicDataProvider: indexerPublicDataProvider(INDEXER_URL, INDEXER_WS_URL),
        zkConfigProvider: new NodeZkConfigProvider(PROOF_SERVER_URL),
        proofProvider: httpClientProofProvider(PROOF_SERVER_URL),
        walletProvider: walletAndMidnightProvider,
        midnightProvider: walletAndMidnightProvider,
    };

    // 5. Deploy
    console.log('Step 6: Deploying EsportsWager contract...');
    console.log('(This may take a few minutes while ZK proofs are generated)\n');

    try {
        const deployedContract = await deployContract(providers, {
            compiledContract: wagerCompiledContract,
            privateStateId: 'wagerPrivateState',
            initialPrivateState: {},
        });

        const contractAddress = deployedContract.deployTxData.public.contractAddress;
        console.log('\n========================================');
        console.log('✅ CONTRACT DEPLOYED SUCCESSFULLY!');
        console.log('========================================');
        console.log(`Contract Address: ${contractAddress}`);
        console.log(`Tx Hash: ${toHex(deployedContract.deployTxData.public.txHash)}`);
        console.log('========================================\n');

        wallet.stop();
        process.exit(0);
    } catch (err: any) {
        console.error('\n❌ Deployment failed:', err.message || err);
        console.error('\nFull error:', err);
        wallet.stop();
        process.exit(1);
    }
}

main().catch((err) => {
    console.error('Fatal error:', err);
    process.exit(1);
});
