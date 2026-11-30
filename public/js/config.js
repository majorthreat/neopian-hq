// Every tunable value lives here. Nothing in this file touches the DOM.

/** localStorage key. Changing it orphans every visitor's saved data. */
export const STORAGE_KEY = 'neopian-hq-v1';

/** Built-in dailies. A task's saved id is `s<index>`, so only append to this list. */
export const STANDARD_DAILIES = [
  ['Trudy’s Surprise', 'https://www.neopets.com/trudys_surprise.phtml'],
  ['Bank interest', 'https://www.neopets.com/bank.phtml'],
  ['Quest Log', 'https://www.neopets.com/questlog/'],
  ['Giant Omelette', 'https://www.neopets.com/prehistoric/omelette.phtml'],
  ['Giant Jelly', 'https://www.neopets.com/jelly/jelly.phtml'],
  ['Fruit Machine', 'https://www.neopets.com/desert/fruit/index.phtml'],
  ['Tombola', 'https://www.neopets.com/island/tombola.phtml'],
  ['Coltzan’s Shrine', 'https://www.neopets.com/desert/shrine.phtml'],
  ['Anchor Management', 'https://www.neopets.com/pirates/anchormanagement.phtml'],
  ['Forgotten Shore', 'https://www.neopets.com/pirates/forgottenshore.phtml'],
  ['Daily Puzzle', 'https://www.neopets.com/community/index.phtml'],
  ['Discarded Grundo Plushie', 'https://www.neopets.com/faerieland/tdmbgpop.phtml'],
];

/** Hidden until the visitor ticks "I unlocked the Forgotten Shore". */
export const SHORE_TASK_NAME = 'Forgotten Shore';

export const CUSTOM_TASK_MAX_LENGTH = 55;

/** The Snowager sleeps for one hour starting at each of these NST hours. */
export const SNOW_WINDOWS = [
  { hour: 6, label: '6–7 AM' },
  { hour: 14, label: '2–3 PM' },
  { hour: 22, label: '10–11 PM' },
];

const hm = (h, m) => h * 3600 + m * 60;

/** Blocks (seconds after NST midnight) in which Tarla may start a visit. */
export const TARLA_BLOCKS = [
  { from: hm(1, 10), to: hm(5, 45), label: '1:10–5:45 AM' },
  { from: hm(7, 10), to: hm(11, 45), label: '7:10–11:45 AM' },
  { from: hm(13, 10), to: hm(17, 45), label: '1:10–5:45 PM' },
  { from: hm(19, 10), to: hm(23, 45), label: '7:10–11:45 PM' },
];

/** A visit lasts this long, so one starting at the end of a block runs past it. */
export const TARLA_VISIT_SECONDS = 15 * 60;

export const TARLA_STATUSES = ['unknown', 'warehouse', 'chores', 'won'];

/** Only prize links of exactly this shape are ever rendered as links. */
export const JELLYNEO_ITEM_URL = /^https:\/\/items\.jellyneo\.net\/item\/\d+\/$/;

/** The live feed includes the six-letter NEODAQ. */
export const TICKER_PATTERN = /^[A-Z]{2,6}$/;

/** Neopets will not sell a stock below this price (10 with the right boon). */
export const DEFAULT_BUY_MIN = 15;
export const DEFAULT_BUY_MAX = 15;
export const DEFAULT_SELL_TARGET = 60;

/** A saved price older than this is flagged as stale. */
export const QUOTE_STALE_HOURS = 24;

export const DEFAULT_FC_SOURCES = [
  { name: 'nsheng', url: 'https://www.neopets.com/~Shrmsh#standard' },
  {
    name: 'Reddit Food Club',
    url: 'https://www.reddit.com/r/neopets/search/?q=Food%20Club%20Bets&restrict_sr=1&sort=new',
  },
];
export const FC_SOURCE_NAME_MAX_LENGTH = 32;

/** How many past rounds of "bets placed / winnings collected" ticks to keep. */
export const FC_ROUNDS_KEPT = 14;

export const FC_ROUND_URL = 'https://cdn.neofood.club/current_round.txt';
export const NEOFOOD_HOSTS = ['neofood.club', 'www.neofood.club'];
export const STOCKS_ENDPOINT = '/.netlify/functions/stocks';

/** Live data is re-fetched this often while the tab is visible. */
export const POLL_MS = 5 * 60 * 1000;
