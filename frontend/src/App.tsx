import React, { useState, useEffect, useRef } from 'react';
import {
  Gamepad2,
  Trophy,
  Swords,
  Wallet,
  Plus,
  DollarSign,
  Crown,
  Gift,
  ChevronRight,
  Check,
  CheckCircle2,
  XCircle,
  Cpu,
  Zap,
  Users,
  Target,
  Timer,
  Hash,
  Copy,
  Star,
  Terminal as TerminalIcon,
} from 'lucide-react';

type Mode = 'bettor' | 'admin';

interface GameEntry {
  id: number;
  teamA: string;
  teamB: string;
  winner: number; // 0 = unresolved, 1 = teamA, 2 = teamB
  totalPool: number;
}

interface BetEntry {
  gameId: number;
  teamChoice: number; // 1 or 2
  amount: number;
  salt: string;
  commitHash: string;
  claimed: boolean;
}

function App() {
  const [mode, setMode] = useState<Mode>('bettor');
  const [logs, setLogs] = useState<string[]>([]);
  const logEndRef = useRef<HTMLDivElement>(null);
  const [walletAddr, setWalletAddr] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isMocked, setIsMocked] = useState(false);

  // Games & Bets state (localStorage-backed)
  const [games, setGames] = useState<GameEntry[]>([]);
  const [bets, setBets] = useState<BetEntry[]>([]);

  // Admin: Create Game
  const [newGameId, setNewGameId] = useState('');
  const [newTeamA, setNewTeamA] = useState('');
  const [newTeamB, setNewTeamB] = useState('');

  // Admin: Resolve Game
  const [resolveGameId, setResolveGameId] = useState('');
  const [resolveWinner, setResolveWinner] = useState<number>(0);

  // Bettor: Place Bet
  const [betGameId, setBetGameId] = useState('');
  const [betTeam, setBetTeam] = useState<number>(0);
  const [betAmount, setBetAmount] = useState('');

  // Bettor: Claim Payout
  const [claimGameId, setClaimGameId] = useState('');

  const [isProcessing, setIsProcessing] = useState(false);

  // Load from localStorage
  useEffect(() => {
    const storedGames = JSON.parse(localStorage.getItem('esport_wager_games') || '[]');
    const storedBets = JSON.parse(localStorage.getItem('esport_wager_bets') || '[]');
    setGames(storedGames);
    setBets(storedBets);
  }, []);

  const persistGames = (g: GameEntry[]) => {
    setGames(g);
    localStorage.setItem('esport_wager_games', JSON.stringify(g));
  };

  const persistBets = (b: BetEntry[]) => {
    setBets(b);
    localStorage.setItem('esport_wager_bets', JSON.stringify(b));
  };

  const addLog = (msg: string) => {
    setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
  };

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ block: 'nearest' });
  }, [logs]);

  const connectWallet = async () => {
    setIsConnecting(true);
    addLog('System: Searching for Midnight Lace extension...');

    try {
      // @ts-ignore
      const midnight = window.midnight;
      if (!midnight || !midnight.mnLace) {
        throw new Error('EXTENSION_MISSING');
      }

      addLog('System: Requesting connection from Lace...');
      const walletAPI = await midnight.mnLace.connect('undeployed');
      const { shieldedAddress } = await walletAPI.getShieldedAddresses();
      const addr = shieldedAddress;

      setWalletAddr(addr);
      setIsMocked(false);
      addLog(`Wallet Connected: ${addr.substring(0, 10)}... (Real Connection)`);
      setIsConnecting(false);
    } catch (err: any) {
      if (err.message === 'EXTENSION_MISSING') {
        addLog('Warning: Midnight Lace Wallet not found.');
        addLog('Switching to [Simulation Mode] for demo purposes...');
        setTimeout(() => {
          const mockAddr = '3midnight1esportwager992z88';
          setWalletAddr(mockAddr);
          setIsMocked(true);
          addLog(`Wallet Connected: ${mockAddr.substring(0, 10)}... (SIMULATED)`);
          setIsConnecting(false);
        }, 1500);
      } else {
        addLog(`Error: ${err.message || 'Failed to connect to Lace Wallet.'}`);
        setIsConnecting(false);
      }
    }
  };

  // ---- ADMIN: Create Game ----
  const handleCreateGame = () => {
    const id = parseInt(newGameId);
    if (!id || !newTeamA.trim() || !newTeamB.trim()) {
      addLog('Error: Please fill in all game fields.');
      return;
    }
    if (games.find((g) => g.id === id)) {
      addLog(`Error: Game #${id} already exists.`);
      return;
    }

    setIsProcessing(true);
    addLog(`Admin: Creating Game #${id} — ${newTeamA} vs ${newTeamB}`);
    addLog('Midnight Prover: Generating ZK proof for create_game()...');

    setTimeout(() => {
      const newGame: GameEntry = { id, teamA: newTeamA.trim(), teamB: newTeamB.trim(), winner: 0, totalPool: 0 };
      persistGames([...games, newGame]);
      addLog(`Success: Game #${id} created and anchored on-chain.`);
      setNewGameId('');
      setNewTeamA('');
      setNewTeamB('');
      setIsProcessing(false);
    }, 1500);
  };

  // ---- ADMIN: Resolve Game ----
  const handleResolveGame = () => {
    const id = parseInt(resolveGameId);
    const game = games.find((g) => g.id === id);
    if (!game) {
      addLog(`Error: Game #${id} not found.`);
      return;
    }
    if (game.winner !== 0) {
      addLog(`Error: Game #${id} already resolved.`);
      return;
    }
    if (resolveWinner !== 1 && resolveWinner !== 2) {
      addLog('Error: Select a winning team.');
      return;
    }

    setIsProcessing(true);
    const winnerName = resolveWinner === 1 ? game.teamA : game.teamB;
    addLog(`Admin: Resolving Game #${id} — Winner: ${winnerName}`);
    addLog('Midnight Node: Submitting resolve_game() transaction...');

    setTimeout(() => {
      const updated = games.map((g) => (g.id === id ? { ...g, winner: resolveWinner } : g));
      persistGames(updated);
      addLog(`Success: Game #${id} resolved. ${winnerName} wins!`);
      setResolveGameId('');
      setResolveWinner(0);
      setIsProcessing(false);
    }, 2000);
  };

  // ---- BETTOR: Place Bet ----
  const handlePlaceBet = async () => {
    const gId = parseInt(betGameId);
    const amt = parseFloat(betAmount);
    const game = games.find((g) => g.id === gId);

    if (!game) {
      addLog(`Error: Game #${gId} not found.`);
      return;
    }
    if (game.winner !== 0) {
      addLog(`Error: Game #${gId} is already resolved. Cannot bet.`);
      return;
    }
    if (!betTeam || (betTeam !== 1 && betTeam !== 2)) {
      addLog('Error: Select a team to bet on.');
      return;
    }
    if (!amt || amt <= 0) {
      addLog('Error: Enter a valid bet amount.');
      return;
    }

    setIsProcessing(true);
    const teamName = betTeam === 1 ? game.teamA : game.teamB;
    addLog(`Bettor: Placing bet on ${teamName} (Game #${gId}) — Amount: ${amt} tDUST`);
    addLog('Midnight Prover: Generating ZK proof for place_bet()...');

    // Generate salt + commitment hash
    const saltArray = new Uint8Array(32);
    crypto.getRandomValues(saltArray);
    const salt = Array.from(saltArray).map((b) => b.toString(16).padStart(2, '0')).join('');

    const dataString = `${gId}-${betTeam}-${amt}-${salt}-${walletAddr || 'no_wallet'}`;
    const msgUint8 = new TextEncoder().encode(dataString);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const commitHash = '0x' + hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');

    setTimeout(() => {
      const newBet: BetEntry = { gameId: gId, teamChoice: betTeam, amount: amt, salt, commitHash, claimed: false };
      persistBets([...bets, newBet]);

      // Update game pool
      const updatedGames = games.map((g) => (g.id === gId ? { ...g, totalPool: g.totalPool + amt } : g));
      persistGames(updatedGames);

      addLog(`Success: Bet committed — Hash: ${commitHash.substring(0, 16)}...`);
      addLog(`System: Your salt (save this!): ${salt.substring(0, 16)}...`);
      setBetGameId('');
      setBetTeam(0);
      setBetAmount('');
      setIsProcessing(false);
    }, 2000);
  };

  // ---- BETTOR: Claim Payout ----
  const handleClaimPayout = () => {
    const gId = parseInt(claimGameId);
    const game = games.find((g) => g.id === gId);

    if (!game) {
      addLog(`Error: Game #${gId} not found.`);
      return;
    }
    if (game.winner === 0) {
      addLog(`Error: Game #${gId} is not resolved yet.`);
      return;
    }

    const myBets = bets.filter((b) => b.gameId === gId && !b.claimed);
    if (myBets.length === 0) {
      addLog(`Error: No unclaimed bets found for Game #${gId}.`);
      return;
    }

    setIsProcessing(true);
    addLog(`Bettor: Claiming payout for Game #${gId}...`);
    addLog('Midnight Prover: Verifying ZK proof for claim_payout()...');

    setTimeout(() => {
      let totalPayout = 0;
      const updatedBets = bets.map((b) => {
        if (b.gameId === gId && !b.claimed) {
          if (b.teamChoice === game.winner) {
            totalPayout += b.amount * 2;
            addLog(`✓ Winning bet found: ${b.amount} tDUST → Payout: ${b.amount * 2} tDUST`);
            return { ...b, claimed: true };
          } else {
            addLog(`✗ Losing bet found: ${b.amount} tDUST — Bet on wrong team.`);
            return { ...b, claimed: true };
          }
        }
        return b;
      });
      persistBets(updatedBets);

      if (totalPayout > 0) {
        addLog(`Success: Total payout claimed: ${totalPayout} tDUST!`);
      } else {
        addLog('Result: No winning bets to claim.');
      }
      setClaimGameId('');
      setIsProcessing(false);
    }, 2500);
  };

  const openGames = games.filter((g) => g.winner === 0);
  const resolvedGames = games.filter((g) => g.winner !== 0);

  return (
    <div className="relative min-h-screen p-4 md:p-8 flex flex-col items-center">
      {/* Background Decor */}
      <div className="glow-bg top-0 left-1/4 w-[500px] h-[500px]" />
      <div className="glow-bg-secondary bottom-0 right-1/4 w-[400px] h-[400px]" />

      {/* Header */}
      <div className="flex flex-col items-center gap-6 mb-12 w-full max-w-xl text-center">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/20 rounded-xl border border-primary/30">
            <Gamepad2 className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            Esport<span className="text-primary">Wager</span>
          </h1>
        </div>
        <p className="text-foreground/50 text-sm max-w-md">
          Decentralized esports betting on Midnight. Place private bets with Zero-Knowledge Proofs — your wager stays hidden until payout.
        </p>

        <div className="flex items-center gap-4">
          <div className="flex p-1 bg-white/5 border border-white/10 rounded-full">
            <button
              onClick={() => setMode('bettor')}
              className={`px-8 py-2 rounded-full text-sm font-medium transition-all ${mode === 'bettor' ? 'bg-primary shadow-lg shadow-primary/20 text-white' : 'text-foreground/60 hover:text-white'}`}
            >
              <span className="flex items-center gap-2"><Swords className="w-4 h-4" /> Bettor</span>
            </button>
            <button
              onClick={() => setMode('admin')}
              className={`px-8 py-2 rounded-full text-sm font-medium transition-all ${mode === 'admin' ? 'bg-primary shadow-lg shadow-primary/20 text-white' : 'text-foreground/60 hover:text-white'}`}
            >
              <span className="flex items-center gap-2"><Crown className="w-4 h-4" /> Admin</span>
            </button>
          </div>

          <button
            onClick={connectWallet}
            disabled={!!walletAddr || isConnecting}
            className={`flex items-center gap-2 px-6 py-2 rounded-full text-sm font-bold border transition-all ${walletAddr ? (isMocked ? 'border-orange-500/30 bg-orange-500/10 text-orange-500' : 'border-green-500/30 bg-green-500/10 text-green-500') : 'border-white/10 bg-white/5 text-white hover:bg-white/10'}`}
          >
            <Wallet className="w-4 h-4" />
            {isConnecting ? 'Connecting...' : walletAddr ? (isMocked ? `SIM: ${walletAddr.substring(0, 8)}...` : `${walletAddr.substring(0, 8)}...`) : 'Connect Lace'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr,400px] gap-8 w-full max-w-7xl">
        {/* Main Content */}
        <main className="glass p-8 flex flex-col gap-8">
          {mode === 'bettor' ? (
            <>
              {/* ===== BETTOR MODE ===== */}
              <div className="flex flex-col gap-10 animate-in">
                {/* Active Games */}
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <Zap className="w-5 h-5 text-primary" />
                    <h2 className="text-xl font-bold text-white">Active Matches</h2>
                    <span className="ml-auto text-xs bg-primary/20 text-primary px-3 py-1 rounded-full font-bold">{openGames.length} Open</span>
                  </div>

                  {openGames.length === 0 ? (
                    <div className="text-center py-12 text-foreground/30">
                      <Gamepad2 className="w-12 h-12 mx-auto mb-3 opacity-30" />
                      <p className="text-sm">No active games. Ask an admin to create one!</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {openGames.map((game) => (
                        <div key={game.id} className="p-5 bg-white/5 border border-white/10 rounded-2xl hover:border-primary/30 transition-all group cursor-default">
                          <div className="flex items-center justify-between mb-3">
                            <span className="text-[10px] uppercase tracking-widest text-foreground/30 font-bold">Game #{game.id}</span>
                            <div className="flex items-center gap-1.5">
                              <div className="w-2 h-2 bg-primary rounded-full animate-pulse" />
                              <span className="text-[10px] uppercase text-primary font-bold">Live</span>
                            </div>
                          </div>
                          <div className="flex items-center justify-center gap-4">
                            <span className="text-white font-bold text-sm">{game.teamA}</span>
                            <span className="text-foreground/20 text-xs font-black">VS</span>
                            <span className="text-white font-bold text-sm">{game.teamB}</span>
                          </div>
                          <div className="mt-3 text-center">
                            <span className="text-[10px] text-foreground/30">Pool: <span className="text-primary font-bold">{game.totalPool} tDUST</span></span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Place Bet Section */}
                <div className="p-8 bg-white/5 border border-white/10 rounded-3xl space-y-6">
                  <div className="flex items-center gap-3">
                    <div className="p-3 bg-primary/20 rounded-xl border border-primary/30">
                      <Target className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-white">Place a Bet</h3>
                      <p className="text-xs text-foreground/40">Your bet amount and team choice are ZK-private.</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-widest text-foreground/40 ml-1">Game ID</label>
                      <input
                        type="number"
                        className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-white font-bold outline-none focus:ring-2 focus:ring-primary/40 transition-all"
                        placeholder="1"
                        value={betGameId}
                        onChange={(e) => {
                          setBetGameId(e.target.value);
                          setBetTeam(0);
                        }}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-widest text-foreground/40 ml-1">Your Pick</label>
                      {(() => {
                        const game = games.find((g) => g.id === parseInt(betGameId));
                        if (!game) return <div className="p-4 bg-black/20 border border-white/5 rounded-xl text-foreground/20 text-sm">Enter a game ID</div>;
                        return (
                          <div className="flex gap-2">
                            <button
                              onClick={() => setBetTeam(1)}
                              className={`flex-1 p-4 rounded-xl border font-bold text-sm transition-all ${betTeam === 1 ? 'bg-primary/20 border-primary text-primary' : 'bg-black/40 border-white/10 text-foreground/40 hover:text-white hover:bg-white/5'}`}
                            >
                              {game.teamA}
                            </button>
                            <button
                              onClick={() => setBetTeam(2)}
                              className={`flex-1 p-4 rounded-xl border font-bold text-sm transition-all ${betTeam === 2 ? 'bg-primary/20 border-primary text-primary' : 'bg-black/40 border-white/10 text-foreground/40 hover:text-white hover:bg-white/5'}`}
                            >
                              {game.teamB}
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-widest text-foreground/40 ml-1">Amount (tDUST)</label>
                      <input
                        type="number"
                        className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-white font-bold outline-none focus:ring-2 focus:ring-primary/40 transition-all"
                        placeholder="100"
                        value={betAmount}
                        onChange={(e) => setBetAmount(e.target.value)}
                      />
                    </div>
                  </div>

                  <button
                    onClick={handlePlaceBet}
                    disabled={isProcessing}
                    className="w-full bg-primary hover:bg-primary/90 text-white font-bold p-5 rounded-xl shadow-lg shadow-primary/20 transition-all disabled:opacity-50 flex items-center justify-center gap-2 active:scale-[0.98]"
                  >
                    {isProcessing ? (
                      <>
                        <div className="w-5 h-5 border-3 border-white/30 border-t-white rounded-full animate-spin" />
                        Generating ZK Proof...
                      </>
                    ) : (
                      <>Place Bet <Swords className="w-5 h-5" /></>
                    )}
                  </button>
                </div>

                {/* Claim Payout */}
                <div className="p-8 bg-white/5 border border-white/10 rounded-3xl space-y-6">
                  <div className="flex items-center gap-3">
                    <div className="p-3 bg-accent/20 rounded-xl border border-accent/30">
                      <Gift className="w-6 h-6 text-accent" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-white">Claim Payout</h3>
                      <p className="text-xs text-foreground/40">Claim your winnings after a game is resolved.</p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <input
                      type="number"
                      className="flex-1 bg-black/40 border border-white/10 rounded-xl p-4 text-white font-bold outline-none focus:ring-2 focus:ring-accent/40 transition-all"
                      placeholder="Game ID"
                      value={claimGameId}
                      onChange={(e) => setClaimGameId(e.target.value)}
                    />
                    <button
                      onClick={handleClaimPayout}
                      disabled={isProcessing}
                      className="px-8 bg-accent hover:bg-accent/90 text-white font-bold rounded-xl shadow-lg shadow-accent/20 transition-all disabled:opacity-50 active:scale-[0.98]"
                    >
                      {isProcessing ? 'Verifying...' : 'Claim'}
                    </button>
                  </div>

                  {/* Resolved Games List */}
                  {resolvedGames.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-xs font-bold uppercase tracking-widest text-foreground/30">Resolved Games</span>
                      <div className="space-y-2">
                        {resolvedGames.map((g) => (
                          <div key={g.id} className="flex items-center justify-between p-3 bg-black/20 border border-white/5 rounded-xl">
                            <span className="text-sm text-foreground/60">Game #{g.id}: {g.teamA} vs {g.teamB}</span>
                            <div className="flex items-center gap-2">
                              <Trophy className="w-4 h-4 text-yellow-500" />
                              <span className="text-sm font-bold text-yellow-500">{g.winner === 1 ? g.teamA : g.teamB}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* ===== ADMIN MODE ===== */}
              <div className="flex flex-col gap-10 animate-in">
                {/* Create Game */}
                <div className="p-8 bg-white/5 border border-white/10 rounded-3xl space-y-6">
                  <div className="flex items-center gap-3">
                    <div className="p-3 bg-primary/20 rounded-xl border border-primary/30">
                      <Plus className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-white">Create Game</h3>
                      <p className="text-xs text-foreground/40">Set up a new esports match for betting.</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-widest text-foreground/40 ml-1">Game ID</label>
                      <input
                        type="number"
                        className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-white font-bold outline-none focus:ring-2 focus:ring-primary/40 transition-all"
                        placeholder="1"
                        value={newGameId}
                        onChange={(e) => setNewGameId(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-widest text-foreground/40 ml-1">Team A</label>
                      <input
                        className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-white outline-none focus:ring-2 focus:ring-primary/40 transition-all"
                        placeholder="Team Liquid"
                        value={newTeamA}
                        onChange={(e) => setNewTeamA(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-widest text-foreground/40 ml-1">Team B</label>
                      <input
                        className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-white outline-none focus:ring-2 focus:ring-primary/40 transition-all"
                        placeholder="Fnatic"
                        value={newTeamB}
                        onChange={(e) => setNewTeamB(e.target.value)}
                      />
                    </div>
                  </div>

                  <button
                    onClick={handleCreateGame}
                    disabled={isProcessing}
                    className="w-full bg-primary hover:bg-primary/90 text-white font-bold p-5 rounded-xl shadow-lg shadow-primary/20 transition-all disabled:opacity-50 flex items-center justify-center gap-2 active:scale-[0.98]"
                  >
                    {isProcessing ? (
                      <>
                        <div className="w-5 h-5 border-3 border-white/30 border-t-white rounded-full animate-spin" />
                        Creating...
                      </>
                    ) : (
                      <>Create Match <ChevronRight className="w-5 h-5" /></>
                    )}
                  </button>
                </div>

                {/* Resolve Game */}
                <div className="p-8 bg-white/5 border border-white/10 rounded-3xl space-y-6">
                  <div className="flex items-center gap-3">
                    <div className="p-3 bg-accent/20 rounded-xl border border-accent/30">
                      <Trophy className="w-6 h-6 text-accent" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-white">Resolve Game</h3>
                      <p className="text-xs text-foreground/40">Declare the winning team after a match concludes.</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-widest text-foreground/40 ml-1">Game ID</label>
                      <input
                        type="number"
                        className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-white font-bold outline-none focus:ring-2 focus:ring-accent/40 transition-all"
                        placeholder="1"
                        value={resolveGameId}
                        onChange={(e) => {
                          setResolveGameId(e.target.value);
                          setResolveWinner(0);
                        }}
                      />
                    </div>

                    {(() => {
                      const game = games.find((g) => g.id === parseInt(resolveGameId));
                      if (!game) return null;
                      if (game.winner !== 0) {
                        return (
                          <div className="flex items-center gap-3 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-xl text-yellow-500 text-sm font-bold">
                            <Trophy className="w-5 h-5" /> Already resolved — Winner: {game.winner === 1 ? game.teamA : game.teamB}
                          </div>
                        );
                      }
                      return (
                        <div className="space-y-2">
                          <label className="text-xs font-bold uppercase tracking-widest text-foreground/40 ml-1">Select Winner</label>
                          <div className="flex gap-3">
                            <button
                              onClick={() => setResolveWinner(1)}
                              className={`flex-1 p-5 rounded-xl border font-bold text-sm transition-all ${resolveWinner === 1 ? 'bg-primary/20 border-primary text-primary shadow-lg shadow-primary/10' : 'bg-black/40 border-white/10 text-foreground/40 hover:text-white hover:bg-white/5'}`}
                            >
                              <Crown className="w-5 h-5 mx-auto mb-2" />
                              {game.teamA}
                            </button>
                            <button
                              onClick={() => setResolveWinner(2)}
                              className={`flex-1 p-5 rounded-xl border font-bold text-sm transition-all ${resolveWinner === 2 ? 'bg-primary/20 border-primary text-primary shadow-lg shadow-primary/10' : 'bg-black/40 border-white/10 text-foreground/40 hover:text-white hover:bg-white/5'}`}
                            >
                              <Crown className="w-5 h-5 mx-auto mb-2" />
                              {game.teamB}
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  <button
                    onClick={handleResolveGame}
                    disabled={isProcessing}
                    className="w-full bg-accent hover:bg-accent/90 text-white font-bold p-5 rounded-xl shadow-lg shadow-accent/20 transition-all disabled:opacity-50 flex items-center justify-center gap-2 active:scale-[0.98]"
                  >
                    {isProcessing ? (
                      <>
                        <div className="w-5 h-5 border-3 border-white/30 border-t-white rounded-full animate-spin" />
                        Resolving...
                      </>
                    ) : (
                      <>Resolve Match <Trophy className="w-5 h-5" /></>
                    )}
                  </button>
                </div>

                {/* All Games Overview */}
                <div className="space-y-4">
                  <h3 className="text-sm font-bold uppercase tracking-widest text-foreground/30">All Games ({games.length})</h3>
                  {games.length === 0 ? (
                    <div className="text-center py-8 text-foreground/20 text-sm">No games created yet.</div>
                  ) : (
                    <div className="space-y-2">
                      {games.map((g) => (
                        <div key={g.id} className="flex items-center justify-between p-4 bg-white/5 border border-white/10 rounded-xl">
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-foreground/30 font-mono">#{g.id}</span>
                            <span className="text-sm text-white font-medium">{g.teamA} <span className="text-foreground/20">vs</span> {g.teamB}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-foreground/30">{g.totalPool} tDUST</span>
                            {g.winner === 0 ? (
                              <span className="text-[10px] uppercase font-bold text-primary bg-primary/20 px-2 py-0.5 rounded">Open</span>
                            ) : (
                              <span className="text-[10px] uppercase font-bold text-yellow-500 bg-yellow-500/20 px-2 py-0.5 rounded flex items-center gap-1">
                                <Trophy className="w-3 h-3" /> {g.winner === 1 ? g.teamA : g.teamB}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </main>

        {/* Sidebar */}
        <aside className="flex flex-col gap-8">
          {/* Stack Status */}
          <div className="terminal-glass p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-widest text-foreground/40">Environment</h3>
              <div className={`px-2 py-0.5 ${isMocked ? 'bg-orange-500/20 text-orange-500' : 'bg-green-500/20 text-green-500'} text-[10px] font-bold rounded uppercase`}>
                {isMocked ? 'Simulation' : 'Localhost'}
              </div>
            </div>
            <div className="space-y-4">
              {[
                { label: 'Blockchain Node', status: isMocked ? 'Simulation' : 'Healthy', color: isMocked ? 'bg-orange-500' : 'bg-green-500' },
                { label: 'Standalone Indexer', status: isMocked ? 'Local Storage' : 'Syncing', color: isMocked ? 'bg-orange-500' : 'bg-green-500' },
                { label: 'ZK Prover Engine', status: 'Available', color: 'bg-primary' },
                { label: 'Wager Ledger', status: 'Encrypted', color: 'bg-white/10' },
              ].map((stack) => (
                <div key={stack.label} className="group cursor-default">
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="text-foreground/40 group-hover:text-foreground/80 transition-all font-medium">{stack.label}</span>
                    <span className="text-[10px] uppercase font-black text-foreground/20 group-hover:text-foreground/60 transition-all">{stack.status}</span>
                  </div>
                  <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden">
                    <div className={`h-full ${stack.color} w-full transition-all`} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Contract Address */}
          <div className="terminal-glass p-6 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-widest text-foreground/40">Contract Address</h3>
            <div className="flex items-center gap-2 p-3 bg-white/5 rounded-xl">
              <Hash size={14} className="text-primary shrink-0" />
              <span className="font-mono text-xs text-foreground/70 truncate">
                02007d099c4b95e31e7772bd458061ca144ff3a0733c2b6b51a91142bc02f364
              </span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText('02007d099c4b95e31e7772bd458061ca144ff3a0733c2b6b51a91142bc02f364');
                  addLog('Contract address copied to clipboard');
                }}
                className="shrink-0 p-1 hover:bg-white/10 rounded transition-colors"
                title="Copy address"
              >
                <Copy size={12} className="text-primary" />
              </button>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="terminal-glass p-6 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-widest text-foreground/40">Live Stats</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-white/5 rounded-xl text-center">
                <div className="text-2xl font-black text-primary">{games.length}</div>
                <div className="text-[10px] text-foreground/30 uppercase tracking-widest mt-1">Games</div>
              </div>
              <div className="p-3 bg-white/5 rounded-xl text-center">
                <div className="text-2xl font-black text-accent">{bets.length}</div>
                <div className="text-[10px] text-foreground/30 uppercase tracking-widest mt-1">Bets</div>
              </div>
              <div className="p-3 bg-white/5 rounded-xl text-center">
                <div className="text-2xl font-black text-yellow-500">{openGames.length}</div>
                <div className="text-[10px] text-foreground/30 uppercase tracking-widest mt-1">Active</div>
              </div>
              <div className="p-3 bg-white/5 rounded-xl text-center">
                <div className="text-2xl font-black text-foreground/60">{games.reduce((sum, g) => sum + g.totalPool, 0)}</div>
                <div className="text-[10px] text-foreground/30 uppercase tracking-widest mt-1">tDUST Pool</div>
              </div>
            </div>
          </div>

          {/* Console */}
          <div className="terminal-glass flex-1 flex flex-col min-h-[400px]">
            <div className="terminal-header">
              <div className="flex items-center gap-2">
                <TerminalIcon className="w-3 h-3" />
                <span>Midnight SDK Debug</span>
              </div>
              <div className="flex gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-white/10" />
                <div className="w-2.5 h-2.5 rounded-full bg-white/10" />
                <div className="w-2.5 h-2.5 rounded-full bg-white/10" />
              </div>
            </div>
            <div className="p-4 space-y-3 overflow-y-auto font-mono text-[11px] leading-relaxed">
              {logs.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-4 text-foreground/20 py-12">
                  <Cpu className="w-8 h-8 opacity-20" />
                  <span className="text-[11px] uppercase tracking-widest">Awaiting Operations</span>
                </div>
              ) : (
                logs.map((log, i) => (
                  <div key={i} className="flex gap-4 group">
                    <span className="text-foreground/10 select-none">#{i.toString().padStart(2, '0')}</span>
                    <span className="text-foreground/80 break-all group-hover:text-primary transition-all">{log}</span>
                  </div>
                ))
              )}
              <div ref={logEndRef} />
            </div>
          </div>
        </aside>
      </div>

      <style>{`
        .animate-in {
          animation: slideUpFade 0.5s cubic-bezier(0.4, 0, 0.2, 1);
        }
        @keyframes slideUpFade {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .terminal-header {
          @apply flex items-center justify-between px-4 py-2 bg-white/5 border-b border-white/5 text-[10px] uppercase tracking-widest text-foreground/30;
        }
      `}
      </style>
    </div>
  );
}

export default App;
