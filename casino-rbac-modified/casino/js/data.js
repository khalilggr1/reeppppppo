// ===== SHARED DATA =====

const SLOTS = [
  { name: 'Sweet Bonanza', prov: 'Pragmatic Play', rtp: '96.5%', icon: '🍭', color: '#2a0a3a', cat: 'Pragmatic' },
  { name: 'Gates of Olympus', prov: 'Pragmatic Play', rtp: '96.5%', icon: '⚡', color: '#0a1a3a', cat: 'Pragmatic' },
  { name: 'Big Bass Bonanza', prov: 'Pragmatic Play', rtp: '96.7%', icon: '🎣', color: '#0a2a2a', cat: 'Pragmatic' },
  { name: 'Wolf Gold', prov: 'Pragmatic Play', rtp: '96.0%', icon: '🐺', color: '#1a2a0a', cat: 'Pragmatic' },
  { name: 'Book of Ra', prov: 'Novomatic', rtp: '95.1%', icon: '📖', color: '#2a1a0a', cat: 'Novomatic' },
  { name: 'Sizzling Hot', prov: 'Novomatic', rtp: '95.7%', icon: '🔥', color: '#3a1a0a', cat: 'Novomatic' },
  { name: 'Lucky Lady', prov: 'Novomatic', rtp: '95.1%', icon: '🍀', color: '#0a2a0a', cat: 'Novomatic' },
  { name: 'Book of Dead', prov: "Play'n GO", rtp: '96.2%', icon: '💀', color: '#1a0a0a', cat: 'NetEnt' },
  { name: 'Starburst', prov: 'NetEnt', rtp: '96.1%', icon: '⭐', color: '#1a0a2a', cat: 'NetEnt' },
  { name: 'Gonzo\'s Quest', prov: 'NetEnt', rtp: '95.9%', icon: '🗿', color: '#0a1a2a', cat: 'NetEnt' },
  { name: 'Wild Blood', prov: 'Amatic', rtp: '95.5%', icon: '🩸', color: '#2a0a0a', cat: 'Amatic' },
  { name: 'Hot Fruits', prov: 'Amatic', rtp: '95.2%', icon: '🍒', color: '#2a0a0a', cat: 'Amatic' },
  { name: 'Mega Moolah', prov: 'Microgaming', rtp: '88.1%', icon: '🦁', color: '#1a2a0a', cat: 'Microgaming' },
  { name: 'Immortal Romance', prov: 'Microgaming', rtp: '96.9%', icon: '🧛', color: '#2a0a1a', cat: 'Microgaming' },
  { name: 'Aztec Gems', prov: 'Pragmatic Play', rtp: '96.5%', icon: '💎', color: '#0a2a1a', cat: 'Pragmatic' },
  { name: 'Dog House', prov: 'Pragmatic Play', rtp: '96.5%', icon: '🐕', color: '#1a1a2a', cat: 'Pragmatic' },
];

const LIVE_TABLES = [
  { name: 'Lightning Roulette', prov: 'Evolution', players: 342, limits: '$1 – $10,000', icon: '⚡', bg: '#0a1a0a', cat: 'Roulette' },
  { name: 'Crazy Time', prov: 'Evolution', players: 890, limits: '$0.10 – $5,000', icon: '🎡', bg: '#1a0a2a', cat: 'Game Shows' },
  { name: 'Blackjack VIP A', prov: 'Evolution', players: 45, limits: '$50 – $50,000', icon: '🃏', bg: '#0a0a2a', cat: 'Blackjack' },
  { name: 'Mega Ball', prov: 'Evolution', players: 1200, limits: '$0.10 – $1,000', icon: '🎱', bg: '#0a1a1a', cat: 'Game Shows' },
  { name: 'Baccarat Live', prov: 'Pragmatic Live', players: 220, limits: '$1 – $5,000', icon: '🎴', bg: '#1a0a0a', cat: 'Baccarat' },
  { name: 'Speed Roulette', prov: 'Pragmatic Live', players: 180, limits: '$0.50 – $2,000', icon: '🎰', bg: '#0a0a1a', cat: 'Roulette' },
  { name: 'Dragon Tiger', prov: 'Evolution', players: 310, limits: '$1 – $5,000', icon: '🐉', bg: '#1a0a0a', cat: 'Baccarat' },
  { name: 'Live Roulette VIP', prov: 'Pragmatic Live', players: 88, limits: '$10 – $20,000', icon: '🎯', bg: '#0a1a2a', cat: 'Roulette' },
];

const MATCHES = [
  { league: 'UEFA Champions League', t1: 'Real Madrid', t2: 'PSG', time: 'Today 21:00', odds: ['1.85', '3.40', '4.20'] },
  { league: 'Premier League', t1: 'Man City', t2: 'Arsenal', time: 'Today 19:45', odds: ['2.10', '3.25', '3.50'] },
  { league: 'La Liga', t1: 'Barcelona', t2: 'Atletico Madrid', time: 'Tomorrow 20:00', odds: ['1.70', '3.60', '4.80'] },
  { league: 'Serie A', t1: 'Juventus', t2: 'Inter Milan', time: 'Tomorrow 21:45', odds: ['2.40', '3.10', '2.90'] },
  { league: 'NBA', t1: 'LA Lakers', t2: 'Boston Celtics', time: 'Today 02:30', odds: ['1.95', '1.85', '—'] },
  { league: 'Ligue 1', t1: 'PSG', t2: 'Lyon', time: 'Sunday 20:45', odds: ['1.55', '3.80', '5.50'] },
  { league: 'Bundesliga', t1: 'Bayern Munich', t2: 'Dortmund', time: 'Saturday 18:30', odds: ['1.65', '3.90', '5.00'] },
];

const SPORTS_LIST = ['Football', 'Basketball', 'Tennis', 'Baseball', 'Hockey', 'Volleyball', 'Esports'];

const PROVIDERS = [
  { name: 'Pragmatic Play', cat: 'Slots + Live', games: 120, api: 'API v3', status: 'Active' },
  { name: 'Evolution Gaming', cat: 'Live Casino', games: 45, api: 'API v2', status: 'Active' },
  { name: 'Amatic', cat: 'Slots', games: 82, api: 'API v1', status: 'Active' },
  { name: 'Novomatic', cat: 'Slots', games: 60, api: '—', status: 'Pending' },
  { name: 'NetEnt', cat: 'Slots', games: 70, api: 'API v2', status: 'Active' },
  { name: 'Microgaming', cat: 'Slots + Jackpots', games: 90, api: 'API v2', status: 'Active' },
];

const USERS = [
  { username: 'player_karim', email: 'karim@mail.com', balance: '$1,240', agent: 'Agent Ali', status: 'Active', joined: 'Jan 2025' },
  { username: 'sara_wins', email: 'sara@mail.com', balance: '$340', agent: 'Agent Sara', status: 'Active', joined: 'Feb 2025' },
  { username: 'lucky_ahmed', email: 'ahmed@mail.com', balance: '$0', agent: 'Agent Ali', status: 'KYC Pending', joined: 'Mar 2025' },
  { username: 'youssef99', email: 'youssef@mail.com', balance: '$88', agent: 'Agent Sara', status: 'Suspended', joined: 'Mar 2025' },
  { username: 'nadia_b', email: 'nadia@mail.com', balance: '$520', agent: 'Agent Omar', status: 'Active', joined: 'Apr 2025' },
  { username: 'khalil_pro', email: 'khalil@mail.com', balance: '$2,100', agent: 'Agent Ali', status: 'Active', joined: 'Jan 2025' },
];

const AGENTS = [
  { name: 'Ali Hassan', role: 'Super Agent', players: 142, revenue: '$42,300', comm: '5%', status: 'Active' },
  { name: 'Sara Mansour', role: 'Agent', players: 68, revenue: '$18,900', comm: '3%', status: 'Active' },
  { name: 'Omar Kaidi', role: 'Agent', players: 31, revenue: '$7,200', comm: '3%', status: 'Pending' },
  { name: 'Nadia Slim', role: 'Cashier', players: '—', revenue: '—', comm: '—', status: 'Active' },
];

const TRANSACTIONS = [
  { id: '#8821', player: 'karim_b', type: 'Deposit', amount: '+$500', method: 'Card', status: 'Completed', date: 'Today 14:32' },
  { id: '#8820', player: 'sara_wins', type: 'Withdrawal', amount: '-$1,200', method: 'Bank', status: 'Pending', date: 'Today 14:18' },
  { id: '#8819', player: 'lucky_ahmed', type: 'Deposit', amount: '+$250', method: 'Crypto', status: 'Completed', date: 'Today 14:05' },
  { id: '#8818', player: 'youssef99', type: 'Withdrawal', amount: '-$800', method: 'Card', status: 'Rejected', date: 'Today 13:50' },
  { id: '#8817', player: 'nadia_b', type: 'Deposit', amount: '+$150', method: 'Card', status: 'Completed', date: 'Today 13:30' },
  { id: '#8816', player: 'khalil_pro', type: 'Withdrawal', amount: '-$2,000', method: 'Bank', status: 'Pending', date: 'Today 12:55' },
];

const REPORTS = [
  { prov: 'Pragmatic Play', cat: 'Slots / Live', bets: '38,400', ggr: '$98,200', rtp: '96.5%', games: 120 },
  { prov: 'Evolution Gaming', cat: 'Live Casino', bets: '22,100', ggr: '$74,300', rtp: '97.1%', games: 45 },
  { prov: 'Amatic', cat: 'Slots', bets: '14,800', ggr: '$41,600', rtp: '95.8%', games: 82 },
  { prov: 'Sportsbook', cat: 'Sports Betting', bets: '18,910', ggr: '$34,440', rtp: '94.2%', games: '—' },
];

const BONUSES = [
  { name: 'Welcome Bonus', type: 'Deposit Match', val: '100% up to $500', wager: '30x', claims: 1240, status: 'Active' },
  { name: 'Free Spins Friday', type: 'Free Spins', val: '50 spins', wager: '20x', claims: 880, status: 'Active' },
  { name: 'VIP Cashback', type: 'Cashback', val: '10% weekly', wager: '5x', claims: 142, status: 'Pending' },
  { name: 'Reload Monday', type: 'Deposit Match', val: '50% up to $200', wager: '25x', claims: 310, status: 'Active' },
];

const PROMOS = [
  { tag: 'Welcome', title: '100% First Deposit Bonus', val: 'Up to $500 — 30x wagering' },
  { tag: 'Weekly', title: 'Free Spins Friday', val: '50 free spins every Friday' },
  { tag: 'VIP', title: '10% Weekly Cashback', val: 'On all net losses — no cap' },
  { tag: 'Sports', title: 'Bet & Get', val: 'Bet $50, get $10 free bet' },
  { tag: 'Live', title: 'Live Casino Weekend', val: 'Double loyalty points Sat–Sun' },
  { tag: 'Reload', title: '50% Reload Bonus', val: 'Every Monday — up to $200' },
];

const ROLE_CONFIG = {
  owner:   { label: 'Owner',       abbr: 'OW', pill: '#EEEDFE', pillText: '#3C3489', pages: ['dashboard','users','agents','transactions','reports','games','bonuses','settings'] },
  super:   { label: 'Super Agent', abbr: 'SA', pill: '#E6F1FB', pillText: '#0C447C', pages: ['dashboard','users','agents','transactions','reports','bonuses'] },
  agent:   { label: 'Agent',       abbr: 'AG', pill: '#EAF3DE', pillText: '#27500A', pages: ['dashboard','users','transactions'] },
  cashier: { label: 'Cashier',     abbr: 'CA', pill: '#FAEEDA', pillText: '#633806', pages: ['dashboard','transactions'] },
};
