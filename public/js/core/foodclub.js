import { NEOFOOD_HOSTS } from '../config.js';

function parseUrl(value) {
  try {
    return new URL(String(value));
  } catch {
    return null;
  }
}

/** The normalised URL if `value` is an https address, otherwise null. */
export function safeHttps(value) {
  const url = parseUrl(value);
  return url && url.protocol === 'https:' ? url.href : null;
}

/** The normalised URL if `value` is an https neofood.club address, otherwise null. */
export function neofoodUrl(value) {
  const url = parseUrl(value);
  return url && url.protocol === 'https:' && NEOFOOD_HOSTS.includes(url.hostname) ? url.href : null;
}

/** The round number carried by a neofood.club share link (`#round=1234&b=…`), or null. */
export function linkRound(value) {
  const url = parseUrl(value);
  if (!url) return null;
  const match = url.hash.match(/(?:^|[&#])round=(\d+)/) || url.search.match(/(?:^|[?&])round=(\d+)/);
  return match ? Number(match[1]) : null;
}

/** Parse the body of current_round.txt. Throws if it is not a plausible round number. */
export function parseRoundBody(body) {
  const text = String(body).trim();
  if (!/^\d{4,8}$/.test(text)) throw new Error('Invalid round response');
  return Number(text);
}

/**
 * The key under which "bets placed / winnings collected" ticks are saved.
 * Falls back to the NST date while the live round number is unknown.
 */
export function roundKey(currentRound, todayKey) {
  return currentRound ? `round-${currentRound}` : `date-${todayKey}`;
}

/** A warning about a pasted betting link, or null if it looks right. */
export function linkWarning(candidate, currentRound) {
  if (!candidate) return null;
  if (!neofoodUrl(candidate)) return 'Please use a valid https://neofood.club/ link.';
  const round = linkRound(candidate);
  if (!round) {
    return 'This link does not include a round number. Double-check the betting table before placing bets.';
  }
  if (currentRound && round !== currentRound) {
    return `This link is for round #${round}, but the live source reports #${currentRound}. Check before placing bets.`;
  }
  return null;
}
