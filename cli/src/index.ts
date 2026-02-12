import * as api from './api.js';
import { preprodConfig } from './config.js';
import { Buffer } from 'buffer';
import * as crypto from 'crypto';
import readline from 'readline/promises';
import { stdin as input, stdout as output } from 'process';

const rl = readline.createInterface({ input, output });

async function main() {
  console.log('--- EsportWager Service ---');
  console.log('Decentralized Esports Betting on Midnight\n');

  while (true) {
    console.log('\nOptions:');
    console.log('1. Initialize Wallet');
    console.log('2. Create Game');
    console.log('3. Place Bet');
    console.log('4. Resolve Game');
    console.log('5. Claim Payout');
    console.log('6. Exit');

    const choice = await rl.question('Select an option: ');

    switch (choice) {
      case '1':
        console.log('Wallet initialization logic would go here...');
        console.log('In production: creates HD wallet, syncs with indexer, funds from faucet.');
        break;
      case '2': {
        const gameId = await rl.question('Enter Game ID (numeric): ');
        const teamA = await rl.question('Enter Team A name: ');
        const teamB = await rl.question('Enter Team B name: ');
        console.log(`\nCreating game #${gameId}: ${teamA} vs ${teamB}`);
        console.log('Would call api.createGame()...');
        break;
      }
      case '3': {
        const gameId = await rl.question('Enter Game ID to bet on: ');
        const teamChoice = await rl.question('Enter Team ID you are betting on: ');
        const amount = await rl.question('Enter bet amount: ');
        const salt = crypto.randomBytes(32);
        console.log(`\nPlacing bet on Game #${gameId}, Team ${teamChoice}, Amount: ${amount}`);
        console.log(`Salt (save this!): ${salt.toString('hex')}`);
        console.log('Would call api.placeBet()...');
        break;
      }
      case '4': {
        const gameId = await rl.question('Enter Game ID to resolve: ');
        const winner = await rl.question('Enter winning Team ID: ');
        console.log(`\nResolving Game #${gameId} — Winner: Team ${winner}`);
        console.log('Would call api.resolveGame()...');
        break;
      }
      case '5': {
        const gameId = await rl.question('Enter Game ID to claim payout: ');
        const teamChoice = await rl.question('Enter the Team ID you bet on: ');
        const amount = await rl.question('Enter your bet amount: ');
        const saltHex = await rl.question('Enter your salt (hex): ');
        console.log(`\nClaiming payout for Game #${gameId}`);
        console.log('Would call api.claimPayout()...');
        break;
      }
      case '6':
        rl.close();
        process.exit(0);
      default:
        console.log('Invalid option.');
    }
  }
}

main().catch(console.error);
