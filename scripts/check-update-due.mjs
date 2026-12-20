#!/usr/bin/env node
/**
 * Smart DST-proof update gatekeeper for Salibandy static stats pages (SekTa & FBC 10 Akatemia).
 *
 * Determines for each configured team whether a Tulospalvelu refresh is due right now:
 *   1. Sunday weekly refresh at 19:00 Finnish time (Europe/Helsinki, DST-aware EET/EEST).
 *      Triggers once during 19:00–20:59 Helsinki if not already updated since 18:55 that Sunday.
 *   2. Post-match refresh ~2 hours after every match's scheduled start time:
 *      - Primary trigger: now >= start + 2h (and not updated since start + 2h)
 *      - Smart retries if the match is STILL listed in upcomingMatches (score not published yet):
 *        +3h, +4.5h, and +7h after start time (max window +10h after start).
 *      - Naturally supports double-header tournament days (2+ matches on the same day).
 *   3. Manual override via --force (or --force-team all|sekta|fbc-10-akatemia).
 *
 * Usage:
 *   node scripts/check-update-due.mjs --teams sekta,fbc-10-akatemia --dir .
 *   node scripts/check-update-due.mjs --teams sekta --dir public
 *   node scripts/check-update-due.mjs --teams sekta,fbc-10-akatemia --dir . --force
 *   node scripts/check-update-due.mjs --teams sekta,fbc-10-akatemia --dir . --now 2027-01-17T10:05:00Z
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TIMEZONE = 'Europe/Helsinki';
const HOUR_MS = 3600_000;
const MIN_MS = 60_000;

const TEAM_JSON_FILES = {
  sekta: { file: 'sekta-sarja.json', label: 'SekTa', outKey: 'update_sekta' },
  'fbc-10-akatemia': { file: 'fbc-10-akatemia.json', label: 'FBC 10 Akatemia', outKey: 'update_fbc' }
};

function parseArgs(argv) {
  const args = {
    teams: ['sekta', 'fbc-10-akatemia'],
    dir: '.',
    force: false,
    forceTeam: '',
    now: null,
    githubOutput: process.env.GITHUB_OUTPUT || ''
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--teams' && argv[i + 1]) {
      args.teams = argv[++i].split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    } else if (a === '--dir' && argv[i + 1]) {
      args.dir = argv[++i];
    } else if (a === '--force') {
      args.force = true;
    } else if (a === '--force-team' && argv[i + 1]) {
      args.forceTeam = argv[++i].trim().toLowerCase();
    } else if (a === '--now' && argv[i + 1]) {
      args.now = argv[++i];
    } else if (a === '--github-output' && argv[i + 1]) {
      args.githubOutput = argv[++i];
    }
  }
  return args;
}

/**
 * Extract wall-clock date/time parts in Europe/Helsinki for a UTC timestamp (ms).
 */
export function getHelsinkiParts(utcMs) {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  const parts = {};
  for (const p of fmt.formatToParts(new Date(utcMs))) {
    parts[p.type] = p.value;
  }
  const hour = Number(parts.hour) === 24 ? 0 : Number(parts.hour);
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    weekday: parts.weekday, // 'Sun', 'Mon', ...
    hour,
    minute: Number(parts.minute),
    second: Number(parts.second)
  };
}

/**
 * Convert a Europe/Helsinki wall-clock time (Y, M, D, h, m) to exact UTC epoch ms,
 * handling both winter (UTC+2) and summer DST (UTC+3) automatically.
 */
export function helsinkiWallClockToUtcMs(year, month, day, hour, minute) {
  const targetAsUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  // Start with a winter/summer midpoint guess (UTC+2.5h -> subtract 2h) and refine twice.
  let guess = targetAsUtc - 2 * HOUR_MS;
  for (let iter = 0; iter < 3; iter++) {
    const p = getHelsinkiParts(guess);
    const guessWallAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second, 0);
    const diff = guessWallAsUtc - targetAsUtc;
    if (diff === 0) break;
    guess -= diff;
  }
  return guess;
}

function parseMatchStartMs(match) {
  const dateStr = String(match?.date || '').trim();
  const timeStr = String(match?.time || '').trim();
  const dm = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dm) return null;
  const tm = timeStr.match(/^(\d{1,2}):(\d{2})/);
  // Default to 12:00 if a scheduled date somehow lacks kick-off time
  const hour = tm ? Number(tm[1]) : 12;
  const minute = tm ? Number(tm[2]) : 0;
  return helsinkiWallClockToUtcMs(Number(dm[1]), Number(dm[2]), Number(dm[3]), hour, minute);
}

/**
 * Evaluate whether a single team needs an update at nowMs.
 */
export function evaluateTeamDue(teamSlug, jsonPath, nowMs, { force = false } = {}) {
  const meta = TEAM_JSON_FILES[teamSlug] || { file: `${teamSlug}.json`, label: teamSlug, outKey: `update_${teamSlug.replace(/[^a-z0-9]/g, '_')}` };
  if (force) {
    return { team: teamSlug, label: meta.label, outKey: meta.outKey, due: true, reason: 'Manuaalinen pakotettu päivitys' };
  }

  if (!fs.existsSync(jsonPath)) {
    return { team: teamSlug, label: meta.label, outKey: meta.outKey, due: true, reason: `JSON puuttuu (${path.basename(jsonPath)}) — alkupäivitys` };
  }

  let data;
  try {
    data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  } catch (err) {
    return { team: teamSlug, label: meta.label, outKey: meta.outKey, due: true, reason: `JSON lukuvirhe — uusintapäivitys (${err.message})` };
  }

  const lastUpdatedMs = data?.updated?.iso ? Date.parse(data.updated.iso) : 0;
  const hNow = getHelsinkiParts(nowMs);

  // Rule 1: Every Sunday at 19:00 Finnish time (window 18:58–20:59 to absorb GitHub cron jitter)
  if (hNow.weekday === 'Sun' && ((hNow.hour === 18 && hNow.minute >= 58) || (hNow.hour >= 19 && hNow.hour < 21))) {
    const sunday19Ms = helsinkiWallClockToUtcMs(hNow.year, hNow.month, hNow.day, 19, 0);
    if (!Number.isFinite(lastUpdatedMs) || lastUpdatedMs < sunday19Ms - 5 * MIN_MS) {
      return {
        team: teamSlug,
        label: meta.label,
        outKey: meta.outKey,
        due: true,
        reason: `Sunnuntain klo 19 viikkopäivitys (Su ${hNow.day}.${hNow.month}.${hNow.year})`
      };
    }
  }

  // Rule 2: Post-match update (+2h after match start) + smart retries (+3h, +4.5h, +7h) if still upcoming
  // Check upcomingMatches (not yet recorded with final score)
  const upcoming = Array.isArray(data?.upcomingMatches) ? data.upcomingMatches : [];
  const retryOffsetsHours = [2.0, 3.0, 4.5, 7.0];
  const maxWindowMs = 10 * HOUR_MS;
  const earlyTolMs = 2 * MIN_MS;

  for (const m of upcoming) {
    const startMs = parseMatchStartMs(m);
    if (!startMs) continue;
    const elapsedMs = nowMs - startMs;
    if (elapsedMs < 2 * HOUR_MS - earlyTolMs || elapsedMs > maxWindowMs) continue;

    // Find the highest milestone checkpoint (2h / 3h / 4.5h / 7h) that has been passed
    let highestCheckpointMs = null;
    let highestLabel = '';
    for (const h of retryOffsetsHours) {
      const cp = startMs + h * HOUR_MS;
      if (nowMs >= cp - earlyTolMs) {
        highestCheckpointMs = cp;
        highestLabel = `+${h}h`;
      }
    }
    if (highestCheckpointMs !== null && (!Number.isFinite(lastUpdatedMs) || lastUpdatedMs < highestCheckpointMs - 5 * MIN_MS)) {
      const opp = m.opponent || `${m.homeTeam || ''}–${m.awayTeam || ''}`;
      return {
        team: teamSlug,
        label: meta.label,
        outKey: meta.outKey,
        due: true,
        reason: `Pelinjälkeinen päivitys (${highestLabel}): ${m.date} klo ${m.time || '?'} vs ${opp}`
      };
    }
  }

  // Also check playedMatches from the last 6 hours: if a score was fetched < 2h after start
  // (e.g. a manual run mid-game or live score), do one clean refresh at >= +2h after start.
  const played = Array.isArray(data?.playedMatches) ? data.playedMatches : [];
  for (const m of played) {
    const startMs = parseMatchStartMs(m);
    if (!startMs) continue;
    const elapsedMs = nowMs - startMs;
    if (elapsedMs < 2 * HOUR_MS - earlyTolMs || elapsedMs > 6 * HOUR_MS) continue;
    const checkpoint2h = startMs + 2 * HOUR_MS;
    if (!Number.isFinite(lastUpdatedMs) || lastUpdatedMs < checkpoint2h - 5 * MIN_MS) {
      const opp = m.opponent || `${m.homeTeam || ''}–${m.awayTeam || ''}`;
      return {
        team: teamSlug,
        label: meta.label,
        outKey: meta.outKey,
        due: true,
        reason: `Pelinjälkeinen vahvistuspäivitys (+2h): ${m.date} klo ${m.time || '?'} vs ${opp}`
      };
    }
  }

  // Compute next upcoming match info for clean diagnostic logging
  let nextMatchNote = 'ei tulevia otteluita';
  const futureStarts = upcoming
    .map((m) => ({ m, ms: parseMatchStartMs(m) }))
    .filter((x) => x.ms && x.ms + 2 * HOUR_MS > nowMs)
    .sort((a, b) => a.ms - b.ms);
  if (futureStarts.length > 0) {
    const nxt = futureStarts[0].m;
    nextMatchNote = `seuraava ottelu ${nxt.date} klo ${nxt.time || '?'} vs ${nxt.opponent || '?'} (päivitys +2h)`;
  }

  return {
    team: teamSlug,
    label: meta.label,
    outKey: meta.outKey,
    due: false,
    reason: `Ei päivitystarvetta (${nextMatchNote})`
  };
}

function main() {
  const args = parseArgs(process.argv);
  const nowMs = args.now ? Date.parse(args.now) : Date.now();
  if (!Number.isFinite(nowMs)) {
    throw new Error(`Invalid --now timestamp: ${args.now}`);
  }

  const hNow = getHelsinkiParts(nowMs);
  const pad2 = (n) => String(n).padStart(2, '0');
  const helsinkiStr = `${hNow.weekday} ${pad2(hNow.day)}.${pad2(hNow.month)}.${hNow.year} ${pad2(hNow.hour)}:${pad2(hNow.minute)} Europe/Helsinki`;
  console.log(`[check-update-due] Aika nyt: ${helsinkiStr} (UTC: ${new Date(nowMs).toISOString()})`);

  const results = [];
  for (const teamSlug of args.teams) {
    const meta = TEAM_JSON_FILES[teamSlug];
    if (!meta) {
      throw new Error(`Tuntematon joukkue: ${teamSlug}. Tuetut: ${Object.keys(TEAM_JSON_FILES).join(', ')}`);
    }
    const forceThis =
      args.force ||
      args.forceTeam === 'all' ||
      args.forceTeam === teamSlug;
    // If --force-team is explicitly set to a SPECIFIC other team (e.g. 'sekta'), skip non-matching teams
    let res;
    if (args.forceTeam && args.forceTeam !== 'all' && args.forceTeam !== teamSlug) {
      res = {
        team: teamSlug,
        label: meta.label,
        outKey: meta.outKey,
        due: false,
        reason: `Ohitettu (manuaalinen ajo valittu vain joukkueelle: ${args.forceTeam})`
      };
    } else {
      const jsonPath = path.resolve(args.dir, meta.file);
      res = evaluateTeamDue(teamSlug, jsonPath, nowMs, { force: forceThis });
    }
    results.push(res);
    console.log(`  - ${res.label} (${res.team}): ${res.due ? 'PÄIVITETÄÄN' : 'ei tarvetta'} — ${res.reason}`);
  }

  const anyDue = results.some((r) => r.due);
  const dueReasons = results.filter((r) => r.due).map((r) => `${r.label}: ${r.reason}`).join(' | ');
  const summary = anyDue ? dueReasons : 'Ei päivitystarvetta yhdellekään joukkueelle';

  console.log(`[check-update-due] any_due=${anyDue} | ${summary}`);

  if (args.githubOutput) {
    const lines = [];
    for (const r of results) {
      lines.push(`${r.outKey}=${r.due ? 'true' : 'false'}`);
    }
    lines.push(`any_due=${anyDue ? 'true' : 'false'}`);
    lines.push(`summary=${summary.replace(/[\r\n]+/g, ' ')}`);
    fs.appendFileSync(args.githubOutput, lines.join('\n') + '\n', 'utf8');
  }
}

// Run CLI only when invoked directly
const isDirect = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isDirect) {
  main();
}
