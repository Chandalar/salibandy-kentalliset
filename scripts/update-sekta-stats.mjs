#!/usr/bin/env node
/**
 * SekTa Salibandy – Automaattinen staattisen sarjatilanne-, pistepörssi- ja historiatilastosivun generaattori
 *
 * 1. Hakee kuluvan kauden tuoreimmat viralliset tiedot Salibandyliiton Tulospalvelusta (team_id=2814).
 * 2. Yhdistää kuluvan kauden tiedot seuran vahvistettuun historialliseen arkistoon (data/sekta-historia.json, kaudet 2006–2026).
 * 3. Laskee kaikkien aikojen tilastot (ottelut, maalit, syötöt, pisteet, jäähyt, hattutemput, voittomaalit, maalivahdit, kausiennätykset).
 * 4. Tuottaa 100 % staattisen HTML-sivun (ei asiakaspuolen JS-latausta -> Grok & hakukoneet lukevat kaiken suoraan!).
 *
 * Käyttö:
 *   node scripts/update-sekta-stats.mjs [--out-dir .] [--history-json ./data/sekta-historia.json] [--league-js ../SekTa_WebPages/src/data/leagueStandings.js]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TEAM_ID = '2814';
const TEAM_NAME = 'SekTa';
const INFO_URL = `https://tulospalvelu.salibandy.fi/team/${TEAM_ID}/info`;
const PLAYERS_URL = `https://tulospalvelu.salibandy.fi/team/${TEAM_ID}/players`;

const NAME_ALIASES = {
  'kaj-kristian engblom': 'Kaj Engblom',
  'juha-pekka kiilunen': 'Juha Kiilunen',
  'jesse hyökinpuro': 'Jesse Höykinpuro',
  'jarno tikanmäki': 'Jarno Peltola',
  'henri': 'Henri Vilmunen',
  ', henri': 'Henri Vilmunen',
};

// Parse CLI args
const args = process.argv.slice(2);
function getArg(flag, fallback = null) {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
}
const outDir = path.resolve(getArg('--out-dir', process.cwd()));
const defaultHistoryPath = path.resolve(__dirname, '..', 'data', 'sekta-historia.json');
const historyJsonPath = path.resolve(getArg('--history-json', defaultHistoryPath));
const leagueJsPath = getArg('--league-js', null) ? path.resolve(getArg('--league-js')) : null;
const backHref = getArg('--back-href', './');
const backLabel = getArg('--back-label', '← Takaisin Kentällisiin');
const altSiteHref = getArg('--alt-href', 'https://chandalar.github.io/SekTa_WebPages/');
const altSiteLabel = getArg('--alt-label', 'SekTan kotisivut');

function normalizePlayerName(raw, fromTulospalvelu = false) {
  let s = String(raw || '').trim();
  s = s.replace(/^\((MV|C|A)\)\s*/i, '').replace(/\s*\((MV|C|A)\)\s*$/i, '').trim();
  if (!s) return '';
  if (s.includes(',')) {
    const parts = s.split(',').map((x) => x.trim());
    if (parts.length >= 2) s = `${parts[1]} ${parts[0]}`.trim();
  } else if (fromTulospalvelu) {
    const parts = s.split(/\s+/);
    if (parts.length >= 2) s = `${parts.slice(1).join(' ')} ${parts[0]}`.trim();
  }
  s = s.replace(/\s+/g, ' ').trim();
  return NAME_ALIASES[s.toLowerCase()] || s;
}

function findBrowserExecutable() {
  if (process.env.PUPPETEER_EXECUTABLE_PATH && fs.existsSync(process.env.PUPPETEER_EXECUTABLE_PATH)) {
    return process.env.PUPPETEER_EXECUTABLE_PATH;
  }
  const candidates = [
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

async function launchBrowser() {
  const execPath = findBrowserExecutable();
  for (const pkg of ['puppeteer-core', 'puppeteer']) {
    try {
      const pptr = require(pkg);
      const launchOpts = { headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'] };
      if (execPath) launchOpts.executablePath = execPath;
      const browser = await pptr.launch(launchOpts);
      return { kind: 'puppeteer', browser };
    } catch {}
  }
  try {
    const pw = require('playwright');
    const launchOpts = { headless: true, args: ['--no-sandbox'] };
    if (execPath) launchOpts.executablePath = execPath;
    const browser = await pw.chromium.launch(launchOpts);
    return { kind: 'playwright', browser };
  } catch {}
  throw new Error('Ei löytynyt puppeteer-core, puppeteer tai playwright -kirjastoa.');
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatFiDate(isoDate) {
  if (!isoDate) return '';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return isoDate;
  const d = new Date(`${isoDate}T12:00:00Z`);
  const days = ['Su', 'Ma', 'Ti', 'Ke', 'To', 'Pe', 'La'];
  const wd = Number.isNaN(d.getTime()) ? '' : days[d.getUTCDay()];
  return `${wd} ${Number(parts[2])}.${Number(parts[1])}.${parts[0]}`.trim();
}

function formatFiTime(timeStr) {
  if (!timeStr) return '';
  return String(timeStr).slice(0, 5);
}

function getHelsinkiNow() {
  const now = new Date();
  const datePart = new Intl.DateTimeFormat('fi-FI', {
    timeZone: 'Europe/Helsinki',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(now);
  const timePart = new Intl.DateTimeFormat('fi-FI', {
    timeZone: 'Europe/Helsinki',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  const isoDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Helsinki',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  return {
    iso: now.toISOString(),
    isoDate,
    display: `${datePart} klo ${timePart.replace('.', ':')}`,
  };
}

function computeFormForTeam(teamId, allGroupMatches) {
  const teamMatches = (allGroupMatches || [])
    .filter((m) => m.status === 'Played' && (String(m.team_A_id) === String(teamId) || String(m.team_B_id) === String(teamId)))
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    .slice(-5);

  return teamMatches.map((m) => {
    const isHome = String(m.team_A_id) === String(teamId);
    const gf = Number(isHome ? m.fs_A : m.fs_B);
    const ga = Number(isHome ? m.fs_B : m.fs_A);
    if (gf > ga) return 'V';
    if (gf < ga) return 'H';
    return 'T';
  });
}

async function fetchTulospalveluData() {
  const { kind, browser } = await launchBrowser();
  try {
    const page = await browser.newPage();
    if (kind === 'puppeteer') {
      await page.setViewport({ width: 1280, height: 900 });
    } else {
      await page.setViewportSize({ width: 1280, height: 900 });
    }

    let teamApi = null;
    let groupApi = null;
    let matchesApi = null;

    page.on('response', async (res) => {
      const u = res.url();
      if (!u.includes('salibandy-api.torneopal.net/taso/rest/')) return;
      const ep = u.split('/rest/')[1].split('?')[0];
      try {
        if (ep === 'getTeam' && !u.includes('competition_id=')) teamApi = await res.json();
        else if (ep === 'getTeam' && !teamApi) teamApi = await res.json();
        else if (ep === 'getGroup') groupApi = await res.json();
        else if (ep === 'getMatches') matchesApi = await res.json();
      } catch {}
    });

    console.log(`[1/2] Haetaan kuluvan kauden sarjataulukko ja ottelut: ${INFO_URL}`);
    await page.goto(INFO_URL, {
      waitUntil: kind === 'puppeteer' ? 'networkidle2' : 'networkidle',
      timeout: 35000,
    });
    await new Promise((r) => setTimeout(r, 1800));

    const domStandingsForm = await page.evaluate(() => {
      const map = {};
      document.querySelectorAll('table tbody tr').forEach((tr) => {
        const tds = Array.from(tr.querySelectorAll('td')).map((td) => td.innerText.trim());
        if (tds.length >= 10) {
          const teamName = tds[1];
          const formTokens = tds[tds.length - 1].split(/\s+/).filter((x) => /^[VTH]$/.test(x));
          if (teamName && formTokens.length) map[teamName] = formTokens;
        }
      });
      return map;
    });

    console.log(`[2/2] Haetaan kuluvan kauden pistepörssi ja maalivahdit: ${PLAYERS_URL}`);
    await page.goto(PLAYERS_URL, {
      waitUntil: kind === 'puppeteer' ? 'networkidle2' : 'networkidle',
      timeout: 35000,
    });
    await new Promise((r) => setTimeout(r, 2000));

    const scrapedPlayers = await page.evaluate(() => {
      const tables = Array.from(document.querySelectorAll('table'));
      const goalies = [];
      const skaters = [];

      for (const tbl of tables) {
        const headers = Array.from(tbl.querySelectorAll('thead th, tr:first-child th')).map((th) => th.innerText.trim());
        const rows = Array.from(tbl.querySelectorAll('tbody tr'));
        if (!rows.length) continue;

        const isGoalieTable = headers.includes('To') || headers.includes('Pm') || headers.includes('Po');
        const isSkaterTable = headers.includes('M') && headers.includes('P') && headers.includes('Jmin');

        for (const tr of rows) {
          const cells = Array.from(tr.querySelectorAll('td')).map((td) => td.innerText.trim());
          if (cells.length < 5) continue;

          if (isGoalieTable) {
            const number = cells[0];
            const rawName = cells[1];
            const o = Number(cells[2]) || 0;
            const po = Number(cells[3]) || 0;
            const to = Number(cells[4]) || 0;
            const tPerO = cells[5] && cells[5] !== 'NaN' ? cells[5] : '-';
            const pm = Number(cells[6]) || 0;
            const pmPerO = cells[7] && cells[7] !== 'NaN' ? cells[7] : '-';
            const s = Number(cells[8]) || 0;
            const r = Number(cells[9]) || 0;
            const totalShots = to + pm;
            const savePct = totalShots > 0 ? ((to / totalShots) * 100).toFixed(1) : '-';
            if (rawName) {
              goalies.push({
                number,
                rawName,
                games: o,
                played: po,
                playedWithStats: (to > 0 || pm > 0) ? po : 0,
                saves: to,
                savesPerGame: tPerO,
                goalsAgainst: pm,
                gaa: pmPerO,
                savePct,
                assists: s,
                penaltyMinutes: r,
              });
            }
          } else if (isSkaterTable) {
            const number = cells[0];
            const rawName = cells[1];
            const o = Number(cells[2]) || 0;
            const m = Number(cells[3]) || 0;
            const s = Number(cells[4]) || 0;
            const p = Number(cells[5]) || 0;
            const jmin = Number(cells[6]) || 0;
            const note = (cells[7] || '').trim();
            const ppm = o > 0 ? (p / o).toFixed(2) : '0.00';
            if (rawName) {
              skaters.push({
                number,
                rawName,
                games: o,
                goals: m,
                assists: s,
                points: p,
                pointsPerGame: ppm,
                penaltyMinutes: jmin,
                note,
              });
            }
          }
        }
      }
      return { goalies, skaters };
    });

    if (!groupApi || !groupApi.group) {
      throw new Error('Tulospalvelun sarjataulukkotieto (getGroup) ei latautunut.');
    }

    const group = groupApi.group;
    const team = teamApi?.team || {};
    const competitionId = group.competition_id;
    const categoryName = group.category_name || 'M3DIV LR';
    const groupName = group.group_name || 'M3D-B LR';
    const competitionName = group.competition_name || 'Länsirannikko';
    const season = (team.categories && team.categories[0]?.competition_season) || competitionName;

    const groupMatches = group.matches || [];
    const standings = (group.teams || [])
      .slice()
      .sort((a, b) => Number(a.current_standing) - Number(b.current_standing))
      .map((t) => {
        const gf = Number(t.goals_for) || 0;
        const ga = Number(t.goals_against) || 0;
        const diff = Number(t.goals_diff ?? (gf - ga));
        const form = domStandingsForm[t.team_name] || computeFormForTeam(t.team_id, groupMatches);
        return {
          rank: Number(t.current_standing),
          teamId: String(t.team_id),
          team: t.team_name,
          isSekta: String(t.team_id) === TEAM_ID || t.team_name.toLowerCase() === 'sekta',
          gamesPlayed: Number(t.matches_played) || 0,
          wins: Number(t.matches_won) || 0,
          draws: Number(t.matches_tied) || 0,
          losses: Number(t.matches_lost) || 0,
          goalsFor: gf,
          goalsAgainst: ga,
          goals: `${gf}–${ga}`,
          goalDiffNum: diff,
          goalDiff: diff > 0 ? `+${diff}` : `${diff}`,
          points: Number(t.points) || 0,
          pointsPerMatch: Number(t.points_per_match || 0).toFixed(2),
          ppGoals: Number(t.goals_for_powerplay) || 0,
          pkGoals: Number(t.goals_for_penaltykill) || 0,
          ppAgainst: Number(t.goals_against_penaltykill) || 0,
          form,
        };
      });

    const allTeamMatches = (matchesApi?.matches || [])
      .filter((m) => m.competition_id === competitionId)
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

    const mapMatch = (m) => {
      const isHome = String(m.team_A_id) === TEAM_ID;
      const played = m.status === 'Played';
      const fsA = played ? Number(m.fs_A) : null;
      const fsB = played ? Number(m.fs_B) : null;
      let outcome = '';
      if (played) {
        const sektaGoals = isHome ? fsA : fsB;
        const oppGoals = isHome ? fsB : fsA;
        outcome = sektaGoals > oppGoals ? 'V' : sektaGoals < oppGoals ? 'H' : 'T';
      }
      const periods = [];
      for (let i = 1; i <= 4; i++) {
        if (m[`p${i}s_A`] !== '' && m[`p${i}s_A`] !== undefined && m[`p${i}s_B`] !== '' && m[`p${i}s_B`] !== undefined) {
          periods.push(`${m[`p${i}s_A`]}–${m[`p${i}s_B`]}`);
        }
      }
      return {
        matchId: String(m.match_id),
        date: m.date || '',
        dateFi: formatFiDate(m.date),
        time: formatFiTime(m.time),
        homeTeam: m.team_A_name || '',
        awayTeam: m.team_B_name || '',
        isHome,
        opponent: isHome ? (m.team_B_name || '') : (m.team_A_name || ''),
        played,
        score: played ? `${fsA}–${fsB}` : '–',
        homeScore: fsA,
        awayScore: fsB,
        periods: periods.join(', '),
        outcome,
        venue: (m.venue_name || '').trim(),
        city: (m.venue_city_name || '').trim(),
        streamUrl: m.stream || '',
      };
    };

    const playedMatches = allTeamMatches.filter((m) => m.status === 'Played').map(mapMatch).reverse();
    const upcomingMatches = allTeamMatches.filter((m) => m.status !== 'Played').map(mapMatch);

    // Normalize live names to canonical "Etunimi Sukunimi" so current & historical seasons merge 100% cleanly!
    const skaters = scrapedPlayers.skaters
      .map((p) => ({
        number: p.number,
        name: normalizePlayerName(p.rawName, true),
        games: p.games,
        goals: p.goals,
        assists: p.assists,
        points: p.points,
        pointsPerGame: p.pointsPerGame,
        penaltyMinutes: p.penaltyMinutes,
        note: p.note,
      }))
      .sort((a, b) =>
        (b.points - a.points) ||
        (b.goals - a.goals) ||
        (b.assists - a.assists) ||
        (a.games - b.games) ||
        (Number(a.number) - Number(b.number))
      );

    const goalies = scrapedPlayers.goalies
      .map((g) => ({
        number: g.number,
        name: normalizePlayerName(g.rawName, true),
        games: g.games,
        played: g.played,
        playedWithStats: g.playedWithStats,
        saves: g.saves,
        savesPerGame: g.savesPerGame,
        goalsAgainst: g.goalsAgainst,
        gaa: g.gaa,
        savePct: g.savePct,
        assists: g.assists,
        penaltyMinutes: g.penaltyMinutes,
      }))
      .sort((a, b) => (b.played - a.played) || (b.saves - a.saves));

    return {
      updated: getHelsinkiNow(),
      team: {
        id: TEAM_ID,
        name: team.team_name || TEAM_NAME,
        club: team.club_name || 'Sekundäärinen Taito',
        city: (team.club_city_name || 'Turku').trim(),
      },
      league: {
        competitionId,
        competitionName,
        season,
        categoryName,
        groupName,
        groupUrl: `https://tulospalvelu.salibandy.fi/category/${group.category_id}!${competitionId}/group/${group.group_id}/`,
        teamUrl: INFO_URL,
        playersUrl: PLAYERS_URL,
      },
      standings,
      skaters,
      goalies,
      upcomingMatches,
      playedMatches,
    };
  } finally {
    await browser.close();
  }
}

function loadHistoricalArchive(currentSeason) {
  if (!fs.existsSync(historyJsonPath)) {
    console.warn(`[WARN] Historiatiedostoa ei löytynyt: ${historyJsonPath}`);
    return [];
  }
  const raw = JSON.parse(fs.readFileSync(historyJsonPath, 'utf8'));
  // Never double-count the current active season if it ever appears in archive
  return (raw.seasons || []).filter((s) => s.season !== currentSeason);
}

function shortSeason(season) {
  const m = String(season || '').match(/^(\d{4})-(\d{4})$/);
  return m ? `${m[1].slice(2)}–${m[2].slice(2)}` : season;
}

function computeSpan(seasonsList) {
  if (!seasonsList.length) return '–';
  const years = seasonsList
    .map((s) => {
      const m = String(s).match(/^(\d{4})-(\d{4})$/);
      return m ? [Number(m[1]), Number(m[2])] : null;
    })
    .filter(Boolean);
  if (!years.length) return seasonsList[0];
  const minY = Math.min(...years.map((y) => y[0]));
  const maxY = Math.max(...years.map((y) => y[1]));
  return `${minY}–${maxY}`;
}

function computeAllTimeData(currentData, historicalSeasons) {
  const sektaCurr = currentData.standings.find((s) => s.isSekta) || null;

  const currentSeasonEntry = {
    season: currentData.league.season,
    division: `${currentData.league.categoryName} (${currentData.league.groupName})`,
    source: 'Salibandyliitto Tulospalvelu (kuluva kausi)',
    isCurrent: true,
    rank: sektaCurr ? sektaCurr.rank : null,
    teamCount: currentData.standings.length || null,
    leaguePoints: sektaCurr ? sektaCurr.points : null,
    totalRecord: sektaCurr
      ? {
          gamesPlayed: sektaCurr.gamesPlayed,
          wins: sektaCurr.wins,
          draws: sektaCurr.draws,
          losses: sektaCurr.losses,
          goalsFor: sektaCurr.goalsFor,
          goalsAgainst: sektaCurr.goalsAgainst,
          goalDiff: sektaCurr.goalDiffNum,
        }
      : { gamesPlayed: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, goalDiff: 0 },
    note: 'Kuluva kausi (käynnissä).',
    groupUrl: currentData.league.groupUrl,
    standings: currentData.standings,
    skaters: currentData.skaters,
    goalies: currentData.goalies,
  };

  const allSeasons = [currentSeasonEntry, ...historicalSeasons];

  // 1. Club totals across all seasons
  let clubO = 0, clubV = 0, clubT = 0, clubH = 0, clubGF = 0, clubGA = 0;
  for (const s of allSeasons) {
    const r = s.totalRecord || {};
    clubO += r.gamesPlayed || 0;
    clubV += r.wins || 0;
    clubT += r.draws || 0;
    clubH += r.losses || 0;
    clubGF += r.goalsFor || 0;
    clubGA += r.goalsAgainst || 0;
  }

  // 2. Aggregate all-time skaters + single-season highs
  const skaterMap = new Map();
  const singleSeasonPerformances = [];

  for (const s of allSeasons) {
    for (const p of s.skaters || []) {
      const name = normalizePlayerName(p.name, false);
      if (!name) continue;
      const played = (p.games || 0) > 0 || (p.goals || 0) > 0 || (p.assists || 0) > 0;
      if (!played) continue;

      if (!skaterMap.has(name)) {
        skaterMap.set(name, {
          name,
          games: 0,
          goals: 0,
          assists: 0,
          points: 0,
          penaltyMinutes: 0,
          gwg: 0,
          hattricks: 0,
          seasons: [],
          bestSeasonPoints: -1,
          bestSeasonLabel: '',
        });
      }
      const t = skaterMap.get(name);
      t.games += p.games || 0;
      t.goals += p.goals || 0;
      t.assists += p.assists || 0;
      t.points += p.points || ((p.goals || 0) + (p.assists || 0));
      t.penaltyMinutes += p.penaltyMinutes || 0;
      t.gwg += p.gwg || 0;
      t.hattricks += p.hattricks || 0;
      if (!t.seasons.includes(s.season)) t.seasons.push(s.season);

      const pts = p.points || ((p.goals || 0) + (p.assists || 0));
      if (pts > t.bestSeasonPoints || (pts === t.bestSeasonPoints && (p.goals || 0) > 0)) {
        t.bestSeasonPoints = pts;
        t.bestSeasonLabel = pts > 0 ? `${shortSeason(s.season)}: ${p.goals}+${p.assists}=${pts}` : '';
      }

      if (pts > 0) {
        singleSeasonPerformances.push({
          name,
          season: s.season,
          games: p.games || 0,
          goals: p.goals || 0,
          assists: p.assists || 0,
          points: pts,
        });
      }
    }
  }

  const allTimeSkaters = Array.from(skaterMap.values())
    .map((p) => ({
      name: p.name,
      seasonsCount: p.seasons.length,
      activeSpan: computeSpan(p.seasons),
      games: p.games,
      goals: p.goals,
      assists: p.assists,
      points: p.points,
      pointsPerGame: p.games > 0 ? (p.points / p.games).toFixed(2) : '0.00',
      pointsPerGameNum: p.games > 0 ? p.points / p.games : 0,
      penaltyMinutes: p.penaltyMinutes,
      gwg: p.gwg,
      hattricks: p.hattricks,
      bestSeason: p.bestSeasonLabel || '–',
    }))
    .sort((a, b) => (b.points - a.points) || (b.goals - a.goals) || (b.assists - a.assists) || (b.games - a.games) || a.name.localeCompare(b.name, 'fi'))
    .map((p, idx) => ({ rank: idx + 1, ...p }));

  // 3. Aggregate all-time goalies
  const goalieMap = new Map();
  for (const s of allSeasons) {
    for (const g of s.goalies || []) {
      const name = normalizePlayerName(g.name, false);
      if (!name) continue;
      if ((g.played || 0) <= 0 && (g.saves || 0) <= 0 && (g.goalsAgainst || 0) <= 0) continue;

      if (!goalieMap.has(name)) {
        goalieMap.set(name, {
          name,
          played: 0,
          playedWithStats: 0,
          saves: 0,
          goalsAgainst: 0,
          shutouts: 0,
          assists: 0,
          penaltyMinutes: 0,
          seasons: [],
        });
      }
      const t = goalieMap.get(name);
      t.played += g.played || 0;
      const hasStats = (g.saves || 0) > 0 || (g.goalsAgainst || 0) > 0;
      t.playedWithStats += g.playedWithStats ?? (hasStats ? (g.played || 0) : 0);
      t.saves += g.saves || 0;
      t.goalsAgainst += g.goalsAgainst || 0;
      t.shutouts += g.shutouts || 0;
      t.assists += g.assists || 0;
      t.penaltyMinutes += g.penaltyMinutes || 0;
      if (!t.seasons.includes(s.season)) t.seasons.push(s.season);
    }
  }

  const allTimeGoalies = Array.from(goalieMap.values())
    .map((g) => {
      const shots = g.saves + g.goalsAgainst;
      const savePct = shots > 0 ? ((g.saves / shots) * 100).toFixed(1) : '-';
      const gaa = g.playedWithStats > 0 ? (g.goalsAgainst / g.playedWithStats).toFixed(2) : '-';
      return {
        name: g.name,
        seasonsCount: g.seasons.length,
        activeSpan: computeSpan(g.seasons),
        played: g.played,
        playedWithStats: g.playedWithStats,
        saves: g.saves,
        goalsAgainst: g.goalsAgainst,
        savePct,
        gaa,
        shutouts: g.shutouts,
        assists: g.assists,
        penaltyMinutes: g.penaltyMinutes,
      };
    })
    .sort((a, b) => (b.played - a.played) || (b.saves - a.saves))
    .map((g, idx) => ({ rank: idx + 1, ...g }));

  // 4. Leaderboards / Records (Top 5 each)
  const topBy = (arr, cmp, limit = 5) => [...arr].sort(cmp).slice(0, limit);
  const records = {
    mostGames: topBy(allTimeSkaters, (a, b) => (b.games - a.games) || (b.points - a.points)),
    mostPoints: topBy(allTimeSkaters, (a, b) => (b.points - a.points) || (b.goals - a.goals)),
    mostGoals: topBy(allTimeSkaters, (a, b) => (b.goals - a.goals) || (b.points - a.points)),
    mostAssists: topBy(allTimeSkaters, (a, b) => (b.assists - a.assists) || (b.points - a.points)),
    bestPPG: topBy(
      allTimeSkaters.filter((p) => p.games >= 20),
      (a, b) => (b.pointsPerGameNum - a.pointsPerGameNum) || (b.points - a.points)
    ),
    mostPenaltyMinutes: topBy(allTimeSkaters, (a, b) => (b.penaltyMinutes - a.penaltyMinutes) || (b.games - a.games)),
    mostHattricks: topBy(allTimeSkaters.filter((p) => p.hattricks > 0), (a, b) => (b.hattricks - a.hattricks) || (b.goals - a.goals)),
    mostGWG: topBy(allTimeSkaters.filter((p) => p.gwg > 0), (a, b) => (b.gwg - a.gwg) || (b.goals - a.goals)),
    bestSingleSeasonPoints: topBy(singleSeasonPerformances, (a, b) => (b.points - a.points) || (b.goals - a.goals)),
    bestSingleSeasonGoals: topBy(singleSeasonPerformances, (a, b) => (b.goals - a.goals) || (b.points - a.points)),
    mostGoalieGames: topBy(allTimeGoalies, (a, b) => (b.played - a.played) || (b.saves - a.saves)),
    mostSaves: topBy(allTimeGoalies.filter((g) => g.saves > 0), (a, b) => (b.saves - a.saves) || (b.played - a.played)),
    mostShutouts: topBy(allTimeGoalies.filter((g) => g.shutouts > 0), (a, b) => (b.shutouts - a.shutouts) || (b.played - a.played)),
    bestTeamSeasonGoals: topBy(allSeasons, (a, b) => (b.totalRecord.goalsFor - a.totalRecord.goalsFor), 3).map((s) => ({
      season: s.season,
      division: s.division,
      goalsFor: s.totalRecord.goalsFor,
      goalsAgainst: s.totalRecord.goalsAgainst,
      gamesPlayed: s.totalRecord.gamesPlayed,
      wins: s.totalRecord.wins,
    })),
  };

  // 5. Seasons summary table (all 21 seasons)
  const seasonsSummary = allSeasons.map((s) => {
    const r = s.totalRecord;
    const topScorer = (s.skaters || [])[0] || null;
    const topGoals = [...(s.skaters || [])].sort((a, b) => (b.goals - a.goals) || (b.points - a.points))[0] || null;
    return {
      season: s.season,
      isCurrent: Boolean(s.isCurrent),
      division: s.division,
      rankText: s.rank ? `${s.rank}. / ${s.teamCount}` : '–',
      gamesPlayed: r.gamesPlayed,
      wins: r.wins,
      draws: r.draws,
      losses: r.losses,
      goals: `${r.goalsFor}–${r.goalsAgainst}`,
      goalDiffNum: r.goalDiff,
      goalDiff: r.goalDiff > 0 ? `+${r.goalDiff}` : `${r.goalDiff}`,
      leaguePoints: s.leaguePoints,
      topScorer: topScorer && topScorer.points > 0 ? `${topScorer.name} (${topScorer.goals}+${topScorer.assists}=${topScorer.points})` : '–',
      topGoalScorer: topGoals && topGoals.goals > 0 ? `${topGoals.name} (${topGoals.goals} m)` : '–',
      note: s.note || '',
    };
  });

  const clubTotals = {
    seasonsCount: allSeasons.length,
    firstSeason: allSeasons[allSeasons.length - 1]?.season || '2006-2007',
    latestSeason: currentData.league.season,
    gamesPlayed: clubO,
    wins: clubV,
    draws: clubT,
    losses: clubH,
    winPct: clubO > 0 ? ((clubV / clubO) * 100).toFixed(1) : '0.0',
    goalsFor: clubGF,
    goalsAgainst: clubGA,
    goalDiff: clubGF - clubGA,
    uniqueSkaters: allTimeSkaters.length,
    uniqueGoalies: allTimeGoalies.length,
  };

  return { clubTotals, records, allTimeSkaters, allTimeGoalies, seasonsSummary };
}

function renderFormBadges(form) {
  if (!form || !form.length) return '<span class="muted">–</span>';
  return form
    .map((f) => {
      const cls = f === 'V' ? 'badge-win' : f === 'H' ? 'badge-loss' : 'badge-draw';
      return `<span class="form-badge ${cls}">${escapeHtml(f)}</span>`;
    })
    .join('');
}

function buildStaticHtml(data, historicalSeasons, allTime) {
  const sekta = data.standings.find((s) => s.isSekta) || null;
  const nextGame = data.upcomingMatches[0] || null;
  const topScorer = data.skaters[0] || null;
  const topGoalScorer = [...data.skaters].sort((a, b) => (b.goals - a.goals) || (b.points - a.points))[0] || null;
  const mainGoalie = data.goalies[0] || null;
  const ct = allTime.clubTotals;
  const rec = allTime.records;

  // Current season summary sentences
  const summarySentences = [];
  if (sekta) {
    summarySentences.push(
      `SekTa (Sekundäärinen Taito, Turku) on kaudella ${data.league.season} sarjassa ${data.league.categoryName} (${data.league.groupName}) sijalla ${sekta.rank}/${data.standings.length}: ${sekta.gamesPlayed} ottelua, ${sekta.wins} voittoa, ${sekta.draws} tasapeliä, ${sekta.losses} tappiota, maaliero ${sekta.goals} (${sekta.goalDiff}) ja ${sekta.points} pistettä (${sekta.pointsPerMatch} p/o).`
    );
  }
  if (topScorer) {
    const tiedTop = data.skaters.filter((p) => p.points === topScorer.points && topScorer.points > 0);
    const names = tiedTop.map((p) => `#${p.number} ${p.name} (${p.goals}+${p.assists}=${p.points})`).join(', ');
    summarySentences.push(`Kuluvan kauden pistepörssin kärjessä: ${names}.`);
  }
  if (topGoalScorer && topGoalScorer.goals > 0) {
    summarySentences.push(`Kuluvan kauden paras maalintekijä: #${topGoalScorer.number} ${topGoalScorer.name} (${topGoalScorer.goals} maalia).`);
  }
  if (mainGoalie && mainGoalie.played > 0) {
    summarySentences.push(`Ykkösmaalivahti kaudella ${data.league.season}: #${mainGoalie.number} ${mainGoalie.name} (${mainGoalie.played} pelattua ottelua, ${mainGoalie.saves} torjuntaa, torjuntaprosentti ${mainGoalie.savePct} %, PM/O ${mainGoalie.gaa}).`);
  }
  if (nextGame) {
    summarySentences.push(`Seuraava ottelu: ${nextGame.dateFi} klo ${nextGame.time} ${nextGame.homeTeam} – ${nextGame.awayTeam} (${nextGame.venue}${nextGame.city ? ', ' + nextGame.city : ''}).`);
  }

  // All-time plain-Finnish records summary (super easy for Grok to quote verbatim!)
  const fmtList = (arr, fn) => arr.map((x, i) => `${i + 1}. ${fn(x)}`).join(', ');
  const allTimeProse = [
    `SekTan ${ct.seasonsCount} kauden (${ct.firstSeason} – ${ct.latestSeason}) kokonaissaldo: ${ct.gamesPlayed} ottelua, ${ct.wins} voittoa (${ct.winPct} %), ${ct.draws} tasapeliä, ${ct.losses} tappiota, maalit ${ct.goalsFor}–${ct.goalsAgainst} (${ct.goalDiff >= 0 ? '+' : ''}${ct.goalDiff}). Seurassa on pelannut ${ct.uniqueSkaters} kenttäpelaajaa ja ${ct.uniqueGoalies} maalivahtia.`,
    `Eniten otteluita kautta aikain: ${fmtList(rec.mostGames, (p) => `${p.name} (${p.games} o, ${p.seasonsCount} kautta)`)}.`,
    `Eniten pisteitä kautta aikain: ${fmtList(rec.mostPoints, (p) => `${p.name} (${p.points} p: ${p.goals}+${p.assists}, ${p.games} o)`)}.`,
    `Eniten maaleja kautta aikain: ${fmtList(rec.mostGoals, (p) => `${p.name} (${p.goals} m, ${p.games} o)`)}.`,
    `Eniten syöttöjä kautta aikain: ${fmtList(rec.mostAssists, (p) => `${p.name} (${p.assists} s, ${p.games} o)`)}.`,
    `Paras pistekeskiarvo (väh. 20 ottelua): ${fmtList(rec.bestPPG, (p) => `${p.name} (${p.pointsPerGame} p/o, ${p.points} p / ${p.games} o)`)}.`,
    `Eniten jäähyminuutteja kautta aikain: ${fmtList(rec.mostPenaltyMinutes, (p) => `${p.name} (${p.penaltyMinutes} min)`)}.`,
    `Eniten hattutemppuja (tilastoidut kaudet 2006–2025): ${fmtList(rec.mostHattricks, (p) => `${p.name} (${p.hattricks} kpl)`)}.`,
    `Eniten voittomaaleja (tilastoidut kaudet 2006–2025): ${fmtList(rec.mostGWG, (p) => `${p.name} (${p.gwg} kpl)`)}.`,
    `Eniten pisteitä yhdellä kaudella: ${fmtList(rec.bestSingleSeasonPoints, (p) => `${p.name} ${p.season} (${p.points} p: ${p.goals}+${p.assists})`)}.`,
    `Eniten maaleja yhdellä kaudella: ${fmtList(rec.bestSingleSeasonGoals, (p) => `${p.name} ${p.season} (${p.goals} m)`)}.`,
    `Eniten maalivahtiotteluita: ${fmtList(rec.mostGoalieGames, (g) => `${g.name} (${g.played} o)`)}. Eniten tilastoituja torjuntoja (2019–2027): ${fmtList(rec.mostSaves, (g) => `${g.name} (${g.saves} to, T% ${g.savePct} %)`)}. Eniten nollapelejä: ${fmtList(rec.mostShutouts, (g) => `${g.name} (${g.shutouts} np)`)}.`,
    `Eniten tehtyjä maaleja yhdellä kaudella (joukkue): ${fmtList(rec.bestTeamSeasonGoals, (s) => `${s.season} (${s.goalsFor} maalia, ${s.wins} voittoa / ${s.gamesPlayed} o)`)}.`,
  ];

  // Current season rows
  const standingsRows = data.standings
    .map(
      (s) =>
        `<tr class="${s.isSekta ? 'row-sekta' : ''}"><td class="num">${s.rank}.</td><td class="team-cell"><strong>${escapeHtml(s.team)}</strong></td><td class="num">${s.gamesPlayed}</td><td class="num">${s.wins}</td><td class="num">${s.draws}</td><td class="num">${s.losses}</td><td class="num">${escapeHtml(s.goals)}</td><td class="num ${s.goalDiffNum > 0 ? 'pos' : s.goalDiffNum < 0 ? 'neg' : ''}">${escapeHtml(s.goalDiff)}</td><td class="num pts"><strong>${s.points}</strong></td><td class="num muted">${escapeHtml(s.pointsPerMatch)}</td><td class="num muted">${s.ppGoals}/${s.pkGoals}</td><td class="form-cell">${renderFormBadges(s.form)}</td></tr>`
    )
    .join('\n');

  const skaterRows = data.skaters
    .map(
      (p, idx) =>
        `<tr><td class="num muted">${idx + 1}.</td><td class="num">#${escapeHtml(p.number)}</td><td><strong>${escapeHtml(p.name)}</strong>${p.note ? ` <span class="tag-note">${escapeHtml(p.note)}</span>` : ''}</td><td class="num">${p.games}</td><td class="num">${p.goals}</td><td class="num">${p.assists}</td><td class="num pts"><strong>${p.points}</strong></td><td class="num muted">${escapeHtml(p.pointsPerGame)}</td><td class="num muted">${p.penaltyMinutes}</td></tr>`
    )
    .join('\n');

  const goalieRows = data.goalies
    .map(
      (g) =>
        `<tr><td class="num">#${escapeHtml(g.number)}</td><td><strong>${escapeHtml(g.name)}</strong></td><td class="num">${g.games}</td><td class="num">${g.played}</td><td class="num"><strong>${g.saves}</strong></td><td class="num muted">${escapeHtml(g.savesPerGame)}</td><td class="num">${g.goalsAgainst}</td><td class="num muted">${escapeHtml(g.gaa)}</td><td class="num pts"><strong>${g.savePct !== '-' ? g.savePct + ' %' : '–'}</strong></td><td class="num muted">${g.assists}</td><td class="num muted">${g.penaltyMinutes}</td></tr>`
    )
    .join('\n');

  const upcomingRows = data.upcomingMatches.length
    ? data.upcomingMatches
        .map(
          (m) =>
            `<tr><td><strong>${escapeHtml(m.dateFi)}</strong></td><td class="num">${escapeHtml(m.time)}</td><td>${m.isHome ? '<strong>SekTa</strong>' : escapeHtml(m.homeTeam)} – ${!m.isHome ? '<strong>SekTa</strong>' : escapeHtml(m.awayTeam)}</td><td>${escapeHtml(m.venue)}${m.city ? `, <span class="muted">${escapeHtml(m.city)}</span>` : ''}</td><td>${m.streamUrl ? `<a href="${escapeHtml(m.streamUrl)}" target="_blank" rel="noopener">SalibandyTV</a>` : '<span class="muted">–</span>'}</td></tr>`
        )
        .join('\n')
    : '<tr><td colspan="5" class="muted">Ei tulevia otteluita tälle kaudelle.</td></tr>';

  const playedRows = data.playedMatches.length
    ? data.playedMatches
        .map((m) => {
          const badgeCls = m.outcome === 'V' ? 'badge-win' : m.outcome === 'H' ? 'badge-loss' : 'badge-draw';
          return `<tr><td>${escapeHtml(m.dateFi)}</td><td>${m.isHome ? '<strong>SekTa</strong>' : escapeHtml(m.homeTeam)} – ${!m.isHome ? '<strong>SekTa</strong>' : escapeHtml(m.awayTeam)}</td><td class="num pts"><strong>${escapeHtml(m.score)}</strong></td><td class="num muted">${escapeHtml(m.periods || '–')}</td><td class="num"><span class="form-badge ${badgeCls}">${escapeHtml(m.outcome)}</span></td><td class="muted">${escapeHtml(m.venue)}</td></tr>`;
        })
        .join('\n')
    : '<tr><td colspan="6" class="muted">Ei pelattuja otteluita vielä.</td></tr>';

  // All-time skaters table rows
  const allTimeSkaterRows = allTime.allTimeSkaters
    .map(
      (p) =>
        `<tr><td class="num muted">${p.rank}.</td><td><strong>${escapeHtml(p.name)}</strong></td><td class="num muted">${p.seasonsCount}</td><td class="num muted">${escapeHtml(p.activeSpan)}</td><td class="num">${p.games}</td><td class="num">${p.goals}</td><td class="num">${p.assists}</td><td class="num pts"><strong>${p.points}</strong></td><td class="num muted">${escapeHtml(p.pointsPerGame)}</td><td class="num muted">${p.penaltyMinutes}</td><td class="num muted">${p.gwg || '–'}</td><td class="num muted">${p.hattricks || '–'}</td><td class="muted">${escapeHtml(p.bestSeason)}</td></tr>`
    )
    .join('\n');

  // All-time goalies table rows
  const allTimeGoalieRows = allTime.allTimeGoalies
    .map(
      (g) =>
        `<tr><td class="num muted">${g.rank}.</td><td><strong>${escapeHtml(g.name)}</strong></td><td class="num muted">${g.seasonsCount}</td><td class="num muted">${escapeHtml(g.activeSpan)}</td><td class="num"><strong>${g.played}</strong></td><td class="num">${g.saves || '–'}</td><td class="num">${g.goalsAgainst || '–'}</td><td class="num pts"><strong>${g.savePct !== '-' ? g.savePct + ' %' : '–'}</strong></td><td class="num muted">${escapeHtml(g.gaa)}</td><td class="num">${g.shutouts || '–'}</td><td class="num muted">${g.assists || '0'}</td><td class="num muted">${g.penaltyMinutes || '0'}</td></tr>`
    )
    .join('\n');

  // 21-season summary table rows
  const seasonsSummaryRows = allTime.seasonsSummary
    .map(
      (s) =>
        `<tr class="${s.isCurrent ? 'row-sekta' : ''}"><td><strong>${escapeHtml(s.season)}</strong>${s.isCurrent ? ' <span class="tag-note">LIVE</span>' : ''}</td><td>${escapeHtml(s.division)}</td><td class="num">${escapeHtml(s.rankText)}</td><td class="num">${s.gamesPlayed}</td><td class="num">${s.wins}</td><td class="num">${s.draws}</td><td class="num">${s.losses}</td><td class="num">${escapeHtml(s.goals)}</td><td class="num ${s.goalDiffNum > 0 ? 'pos' : s.goalDiffNum < 0 ? 'neg' : ''}">${escapeHtml(s.goalDiff)}</td><td class="num pts"><strong>${s.leaguePoints ?? '–'}</strong></td><td>${escapeHtml(s.topScorer)}</td><td>${escapeHtml(s.topGoalScorer)}</td></tr>`
    )
    .join('\n');

  // Per-season detailed static HTML <details> blocks (20 completed historical seasons!)
  const historicalSeasonBlocks = historicalSeasons
    .map((s, idx) => {
      const r = s.totalRecord;
      const top = (s.skaters || [])[0];
      const summaryMeta = [
        s.rank ? `Sija ${s.rank}/${s.teamCount}` : null,
        `${r.gamesPlayed} O (${r.wins}V–${r.draws}T–${r.losses}H)`,
        `Maalit ${r.goalsFor}–${r.goalsAgainst} (${r.goalDiff >= 0 ? '+' : ''}${r.goalDiff})`,
        top ? `Kärki: ${top.name} ${top.goals}+${top.assists}=${top.points}` : null,
      ].filter(Boolean).join(' · ');

      const standingsHtml = s.standings && s.standings.length
        ? `<div class="sub-block"><h3>Sarjataulukko (${escapeHtml(s.division)})</h3><div class="table-wrap"><table><thead><tr><th class="num">#</th><th>Joukkue</th><th class="num">O</th><th class="num">V</th><th class="num">T</th><th class="num">H</th><th class="num">Maalit</th><th class="num">ME</th><th class="num">P</th></tr></thead><tbody>${s.standings
            .map(
              (t) =>
                `<tr class="${t.isSekta ? 'row-sekta' : ''}"><td class="num">${t.rank}.</td><td><strong>${escapeHtml(t.team)}</strong></td><td class="num">${t.gamesPlayed}</td><td class="num">${t.wins}</td><td class="num">${t.draws}</td><td class="num">${t.losses}</td><td class="num">${t.goalsFor}–${t.goalsAgainst}</td><td class="num ${t.goalDiffNum > 0 ? 'pos' : t.goalDiffNum < 0 ? 'neg' : ''}">${escapeHtml(t.goalDiff)}</td><td class="num pts"><strong>${t.points}</strong></td></tr>`
            )
            .join('')}</tbody></table></div></div>`
        : '';

      const skatersHtml = s.skaters && s.skaters.length
        ? `<div class="sub-block"><h3>Pelaajatilastot ${escapeHtml(s.season)} (${s.skaters.length} pelaajaa)</h3><div class="table-wrap"><table><thead><tr><th class="num">#</th><th>Pelaaja</th><th class="num">O</th><th class="num">M</th><th class="num">S</th><th class="num">P</th><th class="num">P/O</th><th class="num">RM</th></tr></thead><tbody>${s.skaters
            .map(
              (p, i) =>
                `<tr><td class="num muted">${i + 1}.</td><td><strong>${escapeHtml(p.name)}</strong></td><td class="num">${p.games}</td><td class="num">${p.goals}</td><td class="num">${p.assists}</td><td class="num pts"><strong>${p.points}</strong></td><td class="num muted">${escapeHtml(p.pointsPerGame)}</td><td class="num muted">${p.penaltyMinutes}</td></tr>`
            )
            .join('')}</tbody></table></div></div>`
        : '';

      const goaliesHtml = s.goalies && s.goalies.length
        ? `<div class="sub-block"><h3>Maalivahdit ${escapeHtml(s.season)}</h3><div class="table-wrap"><table><thead><tr><th>Maalivahti</th><th class="num">PO</th><th class="num">To</th><th class="num">PM</th><th class="num">T%</th><th class="num">PM/O</th><th class="num">NP</th><th class="num">S</th></tr></thead><tbody>${s.goalies
            .map(
              (g) =>
                `<tr><td><strong>${escapeHtml(g.name)}</strong></td><td class="num">${g.played}</td><td class="num">${g.saves || '–'}</td><td class="num">${g.goalsAgainst || '–'}</td><td class="num pts"><strong>${g.savePct !== '-' ? g.savePct + ' %' : '–'}</strong></td><td class="num muted">${escapeHtml(g.gaa)}</td><td class="num">${g.shutouts || '–'}</td><td class="num muted">${g.assists || 0}</td></tr>`
            )
            .join('')}</tbody></table></div></div>`
        : '';

      const noteHtml = s.note ? `<p class="season-note">${escapeHtml(s.note)}${s.groupUrl ? ` <a href="${escapeHtml(s.groupUrl)}" target="_blank" rel="noopener">Tulospalvelu ↗</a>` : ''}</p>` : '';

      return `<details class="season-archive" id="kausi-${escapeHtml(s.season)}"${idx === 0 ? ' open' : ''}>
        <summary><span class="season-title">Kausi ${escapeHtml(s.season)} – ${escapeHtml(s.division)}</span><span class="season-meta">${escapeHtml(summaryMeta)}</span></summary>
        <div class="season-body">${noteHtml}${standingsHtml}${skatersHtml}${goaliesHtml}</div>
      </details>`;
    })
    .join('\n');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SportsTeam',
    name: 'SekTa (Sekundäärinen Taito)',
    sport: 'Floorball',
    location: { '@type': 'Place', name: 'Turku, Finland' },
    url: data.league.teamUrl,
    description: `${summarySentences.join(' ')} ${allTimeProse.slice(0, 5).join(' ')}`,
  };

  const leadGames = rec.mostGames[0];
  const leadPts = rec.mostPoints[0];
  const leadGoals = rec.mostGoals[0];
  const leadAssists = rec.mostAssists[0];
  const leadPim = rec.mostPenaltyMinutes[0];
  const leadSaves = rec.mostSaves[0];

  return `<!DOCTYPE html>
<html lang="fi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>SekTa Salibandy – Sarjatilanne, Pistepörssi &amp; Kaikkien aikojen tilastot (${escapeHtml(ct.firstSeason)}–${escapeHtml(ct.latestSeason)})</title>
  <meta name="description" content="${escapeHtml(summarySentences[0] || '')} ${escapeHtml(allTimeProse[0] || '')}">
  <meta name="robots" content="index,follow">
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
  <style>
    *{box-sizing:border-box}
    body{margin:0;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;background:#0b1120;color:#f1f5f9;line-height:1.5}
    a{color:#60a5fa;text-decoration:none}a:hover{text-decoration:underline}
    .topbar{background:#0f172a;border-bottom:1px solid #1e293b;padding:10px 16px;position:sticky;top:0;z-index:20}
    .topbar-inner{max-width:1160px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
    .brand{font-weight:800;font-size:1.02rem;color:#fff}
    .nav-links{display:flex;gap:8px;flex-wrap:wrap}
    .nav-btn{display:inline-flex;align-items:center;gap:5px;padding:6px 12px;border-radius:8px;font-size:.84rem;font-weight:700;border:1px solid #334155;background:#1e293b;color:#e2e8f0}
    .nav-btn:hover{background:#334155;text-decoration:none}
    .nav-btn.primary{background:#2563eb;border-color:#3b82f6;color:#fff}
    .container{max-width:1160px;margin:0 auto;padding:18px 16px 48px}
    .hero{background:linear-gradient(135deg,rgba(124,58,237,.22),rgba(37,99,235,.16));border:1px solid rgba(139,92,246,.35);border-radius:14px;padding:16px 18px;margin-bottom:16px}
    .hero h1{margin:0 0 6px;font-size:1.4rem;line-height:1.25;color:#fff}
    .hero-meta{font-size:.84rem;color:#cbd5e1;margin-bottom:8px}
    .summary-text{margin:0;font-size:.9rem;color:#e2e8f0}
    .kpi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:16px}
    @media (max-width:600px){.kpi-grid{grid-template-columns:repeat(2,1fr)}}
    .kpi-card{background:#0f172a;border:1px solid #1e293b;border-radius:12px;padding:11px 13px}
    .kpi-card.gold{border-color:rgba(251,191,36,.38);background:linear-gradient(180deg,rgba(251,191,36,.08),#0f172a)}
    .kpi-label{font-size:.72rem;text-transform:uppercase;letter-spacing:.04em;color:#94a3b8;font-weight:700}
    .kpi-val{font-size:1.12rem;font-weight:800;color:#fff;margin-top:2px}
    .kpi-sub{font-size:.76rem;color:#94a3b8;margin-top:2px}
    .jump-nav{display:flex;gap:7px;flex-wrap:wrap;margin-bottom:16px}
    .jump-nav a{padding:5px 10px;border-radius:999px;background:#1e293b;border:1px solid #334155;color:#cbd5e1;font-size:.8rem;font-weight:600}
    .jump-nav a:hover{background:#334155;color:#fff;text-decoration:none}
    .jump-nav a.accent{background:rgba(124,58,237,.25);border-color:rgba(167,139,250,.45);color:#ede9fe}
    section.card{background:#0f172a;border:1px solid #1e293b;border-radius:14px;padding:15px;margin-bottom:16px;scroll-margin-top:68px}
    section.card h2{margin:0 0 11px;font-size:1.1rem;color:#fff;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
    .records-prose{background:#0b1222;border:1px solid #1e293b;border-radius:10px;padding:12px 14px;margin:0 0 14px;font-size:.86rem;color:#cbd5e1}
    .records-prose p{margin:0 0 6px}.records-prose p:last-child{margin-bottom:0}
    .table-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch}
    table{width:100%;border-collapse:collapse;font-size:.85rem}
    th,td{padding:6px 9px;border-bottom:1px solid #1e293b;text-align:left;white-space:nowrap}
    th{color:#94a3b8;font-size:.74rem;text-transform:uppercase;letter-spacing:.04em;background:#0b1222}
    tbody tr:hover{background:rgba(148,163,184,.06)}
    tr.row-sekta{background:rgba(168,85,247,.18)!important;outline:1px solid rgba(192,132,252,.45)}
    tr.row-sekta td{color:#fff}
    .num{text-align:right;font-variant-numeric:tabular-nums}
    .pts{color:#fbbf24}.pos{color:#34d399}.neg{color:#f87171}.muted{color:#94a3b8}
    .form-cell{display:flex;gap:3px;align-items:center}
    .form-badge{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:5px;font-size:.72rem;font-weight:800}
    .badge-win{background:rgba(16,185,129,.22);color:#34d399;border:1px solid rgba(16,185,129,.4)}
    .badge-loss{background:rgba(239,68,68,.22);color:#f87171;border:1px solid rgba(239,68,68,.4)}
    .badge-draw{background:rgba(245,158,11,.22);color:#fbbf24;border:1px solid rgba(245,158,11,.4)}
    .tag-note{display:inline-block;margin-left:4px;padding:1px 5px;border-radius:4px;font-size:.7rem;background:#1e293b;color:#93c5fd;border:1px solid #334155}
    details.season-archive{background:#0b1222;border:1px solid #1e293b;border-radius:10px;margin-bottom:9px;overflow:hidden;scroll-margin-top:68px}
    details.season-archive[open]{border-color:#334155}
    details.season-archive summary{cursor:pointer;padding:10px 13px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-size:.88rem;list-style:none}
    details.season-archive summary::-webkit-details-marker{display:none}
    details.season-archive summary:hover{background:rgba(148,163,184,.07)}
    .season-title{font-weight:800;color:#fff}
    .season-meta{font-size:.8rem;color:#94a3b8}
    .season-body{padding:0 13px 13px;border-top:1px solid #1e293b}
    .season-note{font-size:.83rem;color:#cbd5e1;margin:10px 0}
    .sub-block{margin-top:12px}
    .sub-block h3{margin:0 0 6px;font-size:.9rem;color:#e2e8f0}
    footer{margin-top:22px;padding-top:14px;border-top:1px solid #1e293b;font-size:.8rem;color:#94a3b8;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px}
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <div class="brand">🏆 SekTa – Sarjatilanne &amp; ${ct.seasonsCount} kauden tilastoarkisto (${escapeHtml(ct.firstSeason.slice(0, 4))}–${escapeHtml(ct.latestSeason.slice(-4))})</div>
      <nav class="nav-links" aria-label="Päänavigaatio">
        <a class="nav-btn primary" href="${escapeHtml(backHref)}">${escapeHtml(backLabel)}</a>
        <a class="nav-btn" href="${escapeHtml(altSiteHref)}">${escapeHtml(altSiteLabel)}</a>
        <a class="nav-btn" href="${escapeHtml(data.league.teamUrl)}" target="_blank" rel="noopener">Tulospalvelu ↗</a>
      </nav>
    </div>
  </header>

  <main class="container">
    <article class="hero">
      <h1>SekTa Salibandy – Kausi ${escapeHtml(data.league.season)} &amp; Seurahistoria 2006–2027</h1>
      <div class="hero-meta">
        Kuluva kausi: <strong>${escapeHtml(data.league.categoryName)} (${escapeHtml(data.league.groupName)})</strong> ·
        Arkistossa: <strong>${ct.seasonsCount} kautta (${ct.gamesPlayed} ottelua, ${ct.goalsFor} maalia)</strong> ·
        Päivitetty: <time datetime="${escapeHtml(data.updated.iso)}"><strong>${escapeHtml(data.updated.display)}</strong></time>
        (automaattinen viikkopäivitys, 100 % staattinen HTML)
      </div>
      <p class="summary-text">${escapeHtml(summarySentences.join(' '))}</p>
    </article>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Sarjasijoitus (${escapeHtml(data.league.season)})</div>
        <div class="kpi-val">${sekta ? `${sekta.rank}. / ${data.standings.length}` : '–'}</div>
        <div class="kpi-sub">${sekta ? `${sekta.points} pistettä (${sekta.pointsPerMatch} p/o)` : ''}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Kauden saldo &amp; Maaliero</div>
        <div class="kpi-val">${sekta ? `${sekta.wins}V – ${sekta.draws}T – ${sekta.losses}H` : '–'}</div>
        <div class="kpi-sub">${sekta ? `Maalit ${sekta.goals} (${sekta.goalDiff})` : ''}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Kauden pistepörssin kärki</div>
        <div class="kpi-val">${topScorer ? `#${escapeHtml(topScorer.number)} ${escapeHtml(topScorer.name)}` : '–'}</div>
        <div class="kpi-sub">${topScorer ? `${topScorer.goals}+${topScorer.assists} = ${topScorer.points} p (${topScorer.games} o)` : ''}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Seuraava ottelu</div>
        <div class="kpi-val">${nextGame ? escapeHtml(nextGame.opponent) : 'Kausi päättynyt'}</div>
        <div class="kpi-sub">${nextGame ? `${escapeHtml(nextGame.dateFi)} klo ${escapeHtml(nextGame.time)} · ${escapeHtml(nextGame.venue)}` : ''}</div>
      </div>
    </div>

    <nav class="jump-nav" aria-label="Sivun osiot">
      <a href="#sarjataulukko">📊 Sarjataulukko</a>
      <a href="#tulevat-pelit">📅 Tulevat pelit (${data.upcomingMatches.length})</a>
      <a href="#pisteporssi">🏒 Kauden pistepörssi (${data.skaters.length})</a>
      <a href="#maalivahdit">🧤 Kauden maalivahdit (${data.goalies.length})</a>
      <a href="#pelatut-pelit">✅ Pelatut ottelut (${data.playedMatches.length})</a>
      <a class="accent" href="#kaikkien-aikojen">🏅 Kaikkien aikojen ennätykset</a>
      <a class="accent" href="#maraton-pelaajat">👑 Maratontaulukko (${allTime.allTimeSkaters.length})</a>
      <a class="accent" href="#maraton-maalivahdit">🛡️ MV kautta aikain (${allTime.allTimeGoalies.length})</a>
      <a class="accent" href="#kausihistoria">📜 Kaikki ${ct.seasonsCount} kautta</a>
      <a class="accent" href="#kaudet-arkisto">📂 Kausikohtaiset tilastot</a>
    </nav>

    <section class="card" id="sarjataulukko">
      <h2>
        <span>📊 Sarjataulukko – ${escapeHtml(data.league.groupName)} (${escapeHtml(data.league.season)})</span>
        <a href="${escapeHtml(data.league.groupUrl)}" target="_blank" rel="noopener" style="font-size:.82rem;font-weight:600">Virallinen lohkosivu ↗</a>
      </h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th class="num">#</th><th>Joukkue</th><th class="num">O</th><th class="num">V</th><th class="num">T</th><th class="num">H</th><th class="num">Maalit</th><th class="num">ME</th><th class="num">P</th><th class="num">P/O</th><th class="num">YV/AV</th><th>Kunto</th></tr></thead>
          <tbody>${standingsRows}</tbody>
        </table>
      </div>
    </section>

    <section class="card" id="tulevat-pelit">
      <h2>📅 Tulevat ottelut (${data.upcomingMatches.length} kpl)</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Päivämäärä</th><th class="num">Klo</th><th>Ottelu</th><th>Halli / Paikkakunta</th><th>Lähetys</th></tr></thead>
          <tbody>${upcomingRows}</tbody>
        </table>
      </div>
    </section>

    <section class="card" id="pisteporssi">
      <h2>🏒 SekTan kenttäpelaajien pistepörssi (${escapeHtml(data.league.season)})</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th class="num">#</th><th class="num">Nro</th><th>Pelaaja</th><th class="num">O</th><th class="num">M</th><th class="num">S</th><th class="num">P</th><th class="num">P/O</th><th class="num">RM</th></tr></thead>
          <tbody>${skaterRows}</tbody>
        </table>
      </div>
    </section>

    <section class="card" id="maalivahdit">
      <h2>🧤 Maalivahdit (${escapeHtml(data.league.season)})</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th class="num">Nro</th><th>Maalivahti</th><th class="num">O</th><th class="num">PO</th><th class="num">To</th><th class="num">T/O</th><th class="num">PM</th><th class="num">PM/O</th><th class="num">T%</th><th class="num">S</th><th class="num">RM</th></tr></thead>
          <tbody>${goalieRows}</tbody>
        </table>
      </div>
    </section>

    <section class="card" id="pelatut-pelit">
      <h2>✅ Pelatut ottelut (${escapeHtml(data.league.season)}, ${data.playedMatches.length} kpl, uusin ensin)</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Päivämäärä</th><th>Ottelu</th><th class="num">Tulos</th><th class="num">Erät</th><th class="num">SekTa</th><th>Halli</th></tr></thead>
          <tbody>${playedRows}</tbody>
        </table>
      </div>
    </section>

    <section class="card" id="kaikkien-aikojen">
      <h2>🏅 SekTan kaikkien aikojen ennätykset &amp; kärkitulokset (${escapeHtml(ct.firstSeason)} – ${escapeHtml(ct.latestSeason)}, ${ct.seasonsCount} kautta)</h2>
      <div class="kpi-grid">
        <div class="kpi-card gold">
          <div class="kpi-label">Eniten otteluita</div>
          <div class="kpi-val">${leadGames ? escapeHtml(leadGames.name) : '–'}</div>
          <div class="kpi-sub">${leadGames ? `${leadGames.games} ottelua (${leadGames.seasonsCount} kautta)` : ''}</div>
        </div>
        <div class="kpi-card gold">
          <div class="kpi-label">Eniten pisteitä</div>
          <div class="kpi-val">${leadPts ? escapeHtml(leadPts.name) : '–'}</div>
          <div class="kpi-sub">${leadPts ? `${leadPts.points} p (${leadPts.goals}+${leadPts.assists}, ${leadPts.games} o)` : ''}</div>
        </div>
        <div class="kpi-card gold">
          <div class="kpi-label">Eniten maaleja</div>
          <div class="kpi-val">${leadGoals ? escapeHtml(leadGoals.name) : '–'}</div>
          <div class="kpi-sub">${leadGoals ? `${leadGoals.goals} maalia (${leadGoals.games} o)` : ''}</div>
        </div>
        <div class="kpi-card gold">
          <div class="kpi-label">Eniten syöttöjä</div>
          <div class="kpi-val">${leadAssists ? escapeHtml(leadAssists.name) : '–'}</div>
          <div class="kpi-sub">${leadAssists ? `${leadAssists.assists} syöttöä (${leadAssists.games} o)` : ''}</div>
        </div>
        <div class="kpi-card gold">
          <div class="kpi-label">Eniten jäähyminuutteja</div>
          <div class="kpi-val">${leadPim ? escapeHtml(leadPim.name) : '–'}</div>
          <div class="kpi-sub">${leadPim ? `${leadPim.penaltyMinutes} min (${leadPim.games} o)` : ''}</div>
        </div>
        <div class="kpi-card gold">
          <div class="kpi-label">Eniten torjuntoja (2019–27)</div>
          <div class="kpi-val">${leadSaves ? escapeHtml(leadSaves.name) : '–'}</div>
          <div class="kpi-sub">${leadSaves ? `${leadSaves.saves} torjuntaa (T% ${leadSaves.savePct} %)` : ''}</div>
        </div>
      </div>
      <div class="records-prose">
        ${allTimeProse.map((s) => `<p>${escapeHtml(s)}</p>`).join('\n        ')}
      </div>
    </section>

    <section class="card" id="maraton-pelaajat">
      <h2>👑 Kaikkien aikojen kenttäpelaajat – Maratontaulukko (${escapeHtml(ct.firstSeason)}–${escapeHtml(ct.latestSeason)}, ${allTime.allTimeSkaters.length} pelaajaa)</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th class="num">#</th><th>Pelaaja</th><th class="num" title="Kaudet">K</th><th class="num">Vuodet</th><th class="num" title="Ottelut">O</th><th class="num" title="Maalit">M</th><th class="num" title="Syötöt">S</th><th class="num" title="Pisteet">P</th><th class="num" title="Pisteet per ottelu">P/O</th><th class="num" title="Jäähyminuutit">RM</th><th class="num" title="Voittomaalit (2006–2025)">VM</th><th class="num" title="Hattutemput (2006–2025)">H</th><th>Paras kausi</th></tr></thead>
          <tbody>${allTimeSkaterRows}</tbody>
        </table>
      </div>
    </section>

    <section class="card" id="maraton-maalivahdit">
      <h2>🛡️ Kaikkien aikojen maalivahdit (${escapeHtml(ct.firstSeason)}–${escapeHtml(ct.latestSeason)}, ${allTime.allTimeGoalies.length} maalivahtia)</h2>
      <p class="season-note" style="margin-top:0">Huom: Salibandyliitto alkoi tilastoida IV/III-divisioonan maalivahtien torjunnat ja päästetyt maalit kaudesta 2019–2020 alkaen. Torjuntaprosentti (T%) ja PM/O on laskettu ainoastaan tilastoiduilta otteluilta.</p>
      <div class="table-wrap">
        <table>
          <thead><tr><th class="num">#</th><th>Maalivahti</th><th class="num">K</th><th class="num">Vuodet</th><th class="num" title="Pelatut MV-ottelut">PO</th><th class="num" title="Tilastoidut torjunnat">To</th><th class="num" title="Tilastoidut päästetyt maalit">PM</th><th class="num" title="Torjuntaprosentti">T%</th><th class="num" title="Päästetyt maalit per ottelu">PM/O</th><th class="num" title="Nollapelit">NP</th><th class="num" title="Syötöt">S</th><th class="num" title="Jäähyminuutit">RM</th></tr></thead>
          <tbody>${allTimeGoalieRows}</tbody>
        </table>
      </div>
    </section>

    <section class="card" id="kausihistoria">
      <h2>📜 SekTan kausihistoria – Kaikki ${ct.seasonsCount} kautta (${escapeHtml(ct.firstSeason)}–${escapeHtml(ct.latestSeason)})</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Kausi</th><th>Sarja / Lohko</th><th class="num">Sija</th><th class="num">O</th><th class="num">V</th><th class="num">T</th><th class="num">H</th><th class="num">Maalit</th><th class="num">ME</th><th class="num">P</th><th>Paras pistemies</th><th>Paras maalintekijä</th></tr></thead>
          <tbody>${seasonsSummaryRows}</tbody>
        </table>
      </div>
    </section>

    <section class="card" id="kaudet-arkisto">
      <h2>📂 Kausikohtaiset sarjataulukot &amp; pelaajatilastot (${historicalSeasons.length} päättynyttä kautta)</h2>
      <p class="season-note" style="margin-top:0">Klikkaa kautta avataksesi sarjataulukon ja täydellisen pistepörssin. Kaikki kausitaulukot ovat suoraan staattisessa HTML:ssä myös tekoälyhakujen (mm. Grok) luettavissa.</p>
      ${historicalSeasonBlocks}
    </section>

    <footer>
      <div>Lähteet: <a href="${escapeHtml(data.league.teamUrl)}" target="_blank" rel="noopener">Suomen Salibandyliitto – Tulospalvelu (2015–2027)</a> &amp; SekTan tilastoarkisto (2006–2025)</div>
      <div>Staattinen JSON: <a href="sekta-sarja.json">sekta-sarja.json</a> · Päivitetty ${escapeHtml(data.updated.display)}</div>
    </footer>
  </main>
</body>
</html>
`;
}

function buildLeagueStandingsJs(data) {
  const nextGame = data.upcomingMatches[0] || null;
  const nextMatchObj = nextGame
    ? {
        opponent: nextGame.opponent,
        date: `${nextGame.date}T${nextGame.time || '12:00'}:00+02:00`,
        venue: nextGame.venue + (nextGame.city ? `, ${nextGame.city}` : ''),
        isHome: nextGame.isHome,
        competition: `${data.league.categoryName} (${data.league.groupName})`,
      }
    : null;

  const standingsArray = data.standings.map((s) => ({
    rank: s.rank,
    team: s.team,
    gamesPlayed: s.gamesPlayed,
    wins: s.wins,
    draws: s.draws,
    losses: s.losses,
    goals: s.goals,
    goalDiff: s.goalDiff,
    points: s.points,
    ...(s.isSekta ? { isSekta: true } : {}),
  }));

  return `// Automaattisesti päivitetty Tulospalvelusta (${data.updated.display})
export const KausiTitle = ${JSON.stringify(`Miesten 3. divisioona (${data.league.competitionName} - ${data.league.groupName})`)};
export const StandingsSource = ${JSON.stringify(data.league.teamUrl)};
export const StandingsUpdated = ${JSON.stringify(data.updated.isoDate)};

export const nextMatch = ${JSON.stringify(nextMatchObj, null, 2)};

export const leagueStandings = ${JSON.stringify(standingsArray, null, 2)};

export const sektaStanding = leagueStandings.find((t) => t.isSekta) || null;
`;
}

async function main() {
  const data = await fetchTulospalveluData();
  const historicalSeasons = loadHistoricalArchive(data.league.season);
  const allTime = computeAllTimeData(data, historicalSeasons);

  fs.mkdirSync(outDir, { recursive: true });
  const htmlPath = path.join(outDir, 'sekta-sarja.html');
  const jsonPath = path.join(outDir, 'sekta-sarja.json');

  const html = buildStaticHtml(data, historicalSeasons, allTime);
  const fullJson = {
    ...data,
    allTime: {
      clubTotals: allTime.clubTotals,
      records: allTime.records,
      skaters: allTime.allTimeSkaters,
      goalies: allTime.allTimeGoalies,
      seasonsSummary: allTime.seasonsSummary,
    },
    historicalSeasons,
  };

  fs.writeFileSync(htmlPath, html, 'utf8');
  fs.writeFileSync(jsonPath, JSON.stringify(fullJson, null, 2), 'utf8');

  console.log(`[OK] Kirjoitettu staattinen HTML: ${htmlPath} (${(Buffer.byteLength(html) / 1024).toFixed(1)} kt)`);
  console.log(`[OK] Kirjoitettu JSON: ${jsonPath} (${(fs.statSync(jsonPath).size / 1024).toFixed(1)} kt)`);
  console.log(`     Kuluva kausi (${data.league.season}): ${data.standings.length} joukkuetta | ${data.skaters.length} pelaajaa | ${data.goalies.length} MV`);
  console.log(`     Kaikkien aikojen tilasto (${allTime.clubTotals.seasonsCount} kautta, ${allTime.clubTotals.firstSeason}–${allTime.clubTotals.latestSeason}): ${allTime.clubTotals.gamesPlayed} O | ${allTime.allTimeSkaters.length} kenttäpelaajaa | ${allTime.allTimeGoalies.length} maalivahtia`);

  if (leagueJsPath) {
    fs.writeFileSync(leagueJsPath, buildLeagueStandingsJs(data), 'utf8');
    console.log(`[OK] Päivitetty React-sarjataulukkodata: ${leagueJsPath}`);
  }
}

main().catch((err) => {
  console.error('[ERROR] SekTa-tilastojen päivitys epäonnistui:', err);
  process.exit(1);
});
