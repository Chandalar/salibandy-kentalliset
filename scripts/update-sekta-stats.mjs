#!/usr/bin/env node
/**
 * Salibandy Tilastogeneraattori (SekTa & FBC 10 Akatemia)
 *
 * - Viikkopäivitys / pelinjälkeinen päivitys hakee VAIN kuluvan kauden tiedot Salibandyliiton Tulospalvelusta (~9–12 s).
 * - Tukee sekä yksittäisen sarjan joukkueita (SekTa) että monen sarjan/jatkosarjan joukkueita (FBC 10 Akatemia).
 * - Yhdistää kuluvan kauden pysyvään historialliseen arkistoon (data/<slug>-historia.json).
 * - Laskee automaattisesti kaikkien aikojen tilastot, ennätykset, erikoistilastot, kunniakerhot,
 *   vastustajatilastot (Head-to-Head), hallitilastot, putket, erätilastot ja kausikohtaiset ottelut.
 * - Tuottaa 100 % staattisen HTML-sivun (0 suoritettavaa <script>-tagia -> Grok & hakukoneet lukevat kaiken suoraan!).
 *
 * Käyttö:
 *   node scripts/update-sekta-stats.mjs [--team sekta|fbc-10-akatemia] [--out-dir .]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TEAM_PRESETS = {
  sekta: {
    slug: 'sekta',
    teamId: '2814',
    displayName: 'SekTa',
    officialName: 'SekTa',
    clubFull: 'SekTa (Sekundäärinen Taito)',
    city: 'Turku',
    htmlFile: 'sekta-sarja.html',
    jsonFile: 'sekta-sarja.json',
    historyFile: 'sekta-historia.json',
    historySourceNote: 'Suomen Salibandyliitto – Tulospalvelu (2015–2027) & SekTan tilastoarkisto (2006–2025)',
    defaultSiblingHref: 'fbc-10-akatemia.html',
    defaultSiblingLabel: 'FBC 10 Akatemia',
    defaultAltHref: 'https://chandalar.github.io/SekTa_WebPages/',
    defaultAltLabel: 'SekTan kotisivut',
  },
  'fbc-10-akatemia': {
    slug: 'fbc-10-akatemia',
    teamId: '27934',
    displayName: 'FBC 10 Akatemia',
    officialName: 'FBC Turku Akatemia',
    clubFull: 'FBC 10 Akatemia (FBC Turku)',
    city: 'Turku',
    htmlFile: 'fbc-10-akatemia.html',
    jsonFile: 'fbc-10-akatemia.json',
    historyFile: 'fbc-10-akatemia-historia.json',
    historySourceNote: 'Suomen Salibandyliitto – Tulospalvelu (FBC Turku 2010-ikäluokka / Akatemia, 2020–2027, valmennus Mika Aaltonen / Vesa Lankila / Vesa Halme)',
    defaultSiblingHref: 'sekta-sarja.html',
    defaultSiblingLabel: 'SekTa-tilastot',
    defaultAltHref: '',
    defaultAltLabel: '',
  },
};

const NAME_ALIASES = {
  'kaj-kristian engblom': 'Kaj Engblom',
  'juha-pekka kiilunen': 'Juha Kiilunen',
  'jesse hyökinpuro': 'Jesse Höykinpuro',
  'jarno tikanmäki': 'Jarno Peltola',
  'henri': 'Henri Vilmunen',
  ', henri': 'Henri Vilmunen',
};

const args = process.argv.slice(2);
function getArg(flag, fallback = null) {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] !== undefined ? args[idx + 1] : fallback;
}

const teamKey = String(getArg('--team', 'sekta')).toLowerCase();
const preset = TEAM_PRESETS[teamKey];
if (!preset) {
  console.error(`[ERROR] Tuntematon joukkue --team ${teamKey}. Sallitut: ${Object.keys(TEAM_PRESETS).join(', ')}`);
  process.exit(1);
}

const TEAM_ID = preset.teamId;
const TEAM_DISPLAY = preset.displayName;
const INFO_URL = `https://tulospalvelu.salibandy.fi/team/${TEAM_ID}/info`;
const PLAYERS_URL = `https://tulospalvelu.salibandy.fi/team/${TEAM_ID}/players`;

const outDir = path.resolve(getArg('--out-dir', process.cwd()));
const defaultHistoryPath = path.resolve(__dirname, '..', 'data', preset.historyFile);
const historyJsonPath = path.resolve(getArg('--history-json', defaultHistoryPath));
const leagueJsPath = getArg('--league-js', null) ? path.resolve(getArg('--league-js')) : null;
const backHref = getArg('--back-href', './');
const backLabel = getArg('--back-label', '← Takaisin Kentällisiin');
const siblingHref = getArg('--sibling-href', preset.defaultSiblingHref);
const siblingLabel = getArg('--sibling-label', preset.defaultSiblingLabel);
const altSiteHref = getArg('--alt-href', preset.defaultAltHref);
const altSiteLabel = getArg('--alt-label', preset.defaultAltLabel);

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

function normalizeVenue(rawVenue, rawCity = '') {
  let s = String(rawVenue || '').replace(/\s+/g, ' ').trim();
  const city = String(rawCity || '').replace(/\s+/g, ' ').trim();
  if (!s) return city || 'Tuntematon halli';
  s = s.replace(/\s+kentt[äa]\s*\d+/gi, '').trim();
  const low = s.toLowerCase();
  if (low.includes('leaf')) return 'Leaf-Areena, Turku';
  if (low.includes('sb-areena') || low.includes('sb areena')) return 'SB-Areena, Turku';
  if (low.includes('räntämä')) return 'Räntämäen Liikuntakeskus, Turku';
  if (low.includes('sport garden')) return 'Sport Garden, Turku';
  if (low.includes('esport areena')) return 'Esport Areena, Espoo';
  if (low.includes('punt')) return 'PUNT, Parainen';
  if (low.includes('maijamä')) return 'Maijamäen liikuntahalli, Naantali';
  if (low.includes('taivassalo')) return 'Taivassalon liikuntahalli';
  if (low.includes('hani')) return 'HaNi-Halli, Mynämäki';
  if (low.includes('pohitulli')) return 'Pohitullin koulu, Uusikaupunki';
  if (low.includes('nouste')) return 'Nouste-Areena, Nousiainen';
  if (low.includes('oripää')) return 'Oripään liikuntahalli, Oripää';
  if (low.includes('hemmingin')) return 'Hemmingin liikuntahalli, Masku';
  if (low.includes('jokioisten')) return 'Jokioisten Leipä Areena, Forssa';
  if (low.includes('kisariihi')) return 'Kisariihi, Pöytyä';
  if (low.includes('lietohalli')) return 'Lietohalli, Lieto';
  if (low.includes('laurin koulu')) return 'Laurin koulu, Mynämäki';
  if (low.includes('salohalli')) return 'Salohalli, Salo';
  if (low.includes('halikon')) return 'Halikon liikuntahalli, Salo';
  if (low.includes('taalintehtaa')) return 'Taalintehtaan liikuntahalli, Kemiö';
  if (low.includes('momentum')) return 'Momentum-halli, Pori';
  if (low.includes('påminne')) return 'Påminne-halli, Raasepori';
  if (low.includes('somero')) return 'Someron monitoimihalli, Somero';
  if (low.includes('tahto')) return 'Tahto Areena, Huittinen';
  if (low.includes('kilosport')) {
    return (low.includes('paimio') || city.toLowerCase() === 'paimio') ? 'Kilosport, Paimio' : 'Kilosport, Turku';
  }
  if (city && !low.includes(city.toLowerCase())) return `${s}, ${city}`;
  return s;
}

function normalizeOpponent(raw) {
  let s = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  s = s.replace(/\s+III$/i, ' 3').replace(/\s+II$/i, ' 2').replace(/\s+IV$/i, ' 4');
  const aliases = {
    'fbc blueriver': 'FBC Blue River',
    'tuwe 3': 'TuWe 3',
    'afc 6': 'AFC Campus 6',
    'afc campus2': 'AFC Campus 2',
    'pif1': 'PIF 1',
    'sb naantali 2': 'SB Naantali 2',
    'sb naantali 3': 'SB Naantali 3',
    'sbs masku 2': 'SBS Masku 2',
    'sbs lieto 2': 'SBS Lieto 2',
    'sbs wirmo 2': 'SBS Wirmo 2',
    'fbc turku 3': 'FBC Turku 3',
    'fosu akatemia': 'FoSu Akatemia',
    'fosu united': 'FoSu United',
    'team lsm': 'Team LSM',
  };
  return aliases[s.toLowerCase()] || s;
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

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatFiDate(isoDate, withWeekday = true) {
  if (!isoDate) return '';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return isoDate;
  const d = new Date(`${isoDate}T12:00:00Z`);
  const days = ['Su', 'Ma', 'Ti', 'Ke', 'To', 'Pe', 'La'];
  const wd = withWeekday && !Number.isNaN(d.getTime()) ? days[d.getUTCDay()] + ' ' : '';
  return `${wd}${Number(parts[2])}.${Number(parts[1])}.${parts[0]}`.trim();
}

function formatFiTime(timeStr) {
  return timeStr ? String(timeStr).slice(0, 5) : '';
}

function getHelsinkiNow() {
  const now = new Date();
  const datePart = new Intl.DateTimeFormat('fi-FI', {
    timeZone: 'Europe/Helsinki', day: '2-digit', month: '2-digit', year: 'numeric',
  }).format(now);
  const timePart = new Intl.DateTimeFormat('fi-FI', {
    timeZone: 'Europe/Helsinki', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(now);
  const isoDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Helsinki', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
  return { iso: now.toISOString(), isoDate, display: `${datePart} klo ${timePart.replace('.', ':')}` };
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
    return gf > ga ? 'V' : gf < ga ? 'H' : 'T';
  });
}

function compIdToSeason(compId) {
  const m = String(compId || '').match(/^sb(\d{4})/);
  return m ? `${Number(m[1])}-${Number(m[1]) + 1}` : null;
}

async function fetchTulospalveluData() {
  const { kind, browser } = await launchBrowser();
  try {
    const page = await browser.newPage();
    if (kind === 'puppeteer') await page.setViewport({ width: 1280, height: 900 });
    else await page.setViewportSize({ width: 1280, height: 900 });

    let rootTeamApi = null;
    const groupsMap = new Map();
    const catTeamApis = new Map();
    let matchesApi = null;

    page.on('response', async (res) => {
      const u = res.url();
      if (!u.includes('salibandy-api.torneopal.net/taso/rest/')) return;
      const ep = u.split('/rest/')[1].split('?')[0];
      try {
        const j = await res.json();
        if (ep === 'getTeam') {
          if (!u.includes('competition_id=')) {
            rootTeamApi = j.team;
          } else if (j.team) {
            const qs = new URL(u).searchParams;
            catTeamApis.set(`${qs.get('competition_id')}|${qs.get('category_id')}`, j.team);
          }
        } else if (ep === 'getGroup' && j.group) {
          const g = j.group;
          groupsMap.set(`${g.competition_id}|${g.category_id}|${g.group_id}`, g);
        } else if (ep === 'getMatches' && u.includes(`team_id=${TEAM_ID}`)) {
          matchesApi = j;
        }
      } catch {}
    });

    console.log(`[1/2] Haetaan (${TEAM_DISPLAY}) kuluvan kauden sarjataulukot ja ottelut: ${INFO_URL}`);
    await page.goto(INFO_URL, { waitUntil: kind === 'puppeteer' ? 'networkidle2' : 'load', timeout: 45000 });
    await new Promise((r) => setTimeout(r, kind === 'puppeteer' ? 2000 : 3500));

    // Dismiss cookies if shown
    await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('button')).find((b) => /hyväksy/i.test(b.innerText));
      if (btn) btn.click();
    });
    await new Promise((r) => setTimeout(r, 300));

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

    console.log(`[2/2] Haetaan (${TEAM_DISPLAY}) kuluvan kauden pistepörssi ja maalivahdit: ${PLAYERS_URL}`);
    await page.goto(PLAYERS_URL, { waitUntil: kind === 'puppeteer' ? 'networkidle2' : 'load', timeout: 45000 });
    await new Promise((r) => setTimeout(r, kind === 'puppeteer' ? 2000 : 3500));

    // Check if the current season has multiple categories in the 2nd .seasonselect (SARJA) dropdown!
    const selectCount = await page.$$eval('.seasonselect .v-field', (els) => els.length);
    if (selectCount >= 2) {
      const pos = await page.$$eval('.seasonselect .v-field', (els) => {
        const el = els[1];
        if (!el) return null;
        el.scrollIntoView({ block: 'center' });
        const r = el.getBoundingClientRect();
        return { x: r.x + r.width - 16, y: r.y + r.height / 2 };
      });
      if (pos) {
        await page.mouse.click(pos.x, pos.y);
        await new Promise((r) => setTimeout(r, 700));
        const catOptions = await page.evaluate(() =>
          Array.from(document.querySelectorAll('.v-overlay-container .v-list-item'))
            .filter((el) => el.offsetParent !== null)
            .map((el) => el.innerText.trim())
            .filter(Boolean)
        );
        await page.keyboard.press('Escape');
        await new Promise((r) => setTimeout(r, 250));

        if (catOptions.length > 1) {
          console.log(`      Löytyi ${catOptions.length} sarjaa kuluvalta kaudelta: ${catOptions.join(' + ')}`);
          for (let ci = 1; ci < catOptions.length; ci++) {
            await page.mouse.click(pos.x, pos.y);
            await new Promise((r) => setTimeout(r, 600));
            await page.evaluate((target) => {
              const els = Array.from(document.querySelectorAll('.v-overlay-container .v-list-item')).filter((e) => e.offsetParent !== null);
              const hit = els.find((e) => e.innerText.trim() === target);
              if (hit) hit.click();
            }, catOptions[ci]);
            await new Promise((r) => setTimeout(r, 1800));
          }
        }
      }
    }

    if (groupsMap.size === 0) {
      throw new Error(`Tulospalvelun sarjataulukkotieto (getGroup) ei latautunut joukkueelle ${TEAM_ID}.`);
    }

    const team = rootTeamApi || {};
    const rawGroups = Array.from(groupsMap.values());
    // Determine current season from rootTeam categories or first group competition_id
    const season = (team.categories && team.categories[0]?.competition_season)
      || compIdToSeason(rawGroups[0].competition_id)
      || '2026-2027';

    // Filter to current-season groups & matches (e.g. sb2026lr AND sb2026es both belong to 2026-2027!)
    const currentGroupsRaw = rawGroups.filter((g) => compIdToSeason(g.competition_id) === season);
    const activeGroupsRaw = currentGroupsRaw.length ? currentGroupsRaw : rawGroups;

    const allTeamMatches = (matchesApi?.matches || [])
      .filter((m) => compIdToSeason(m.competition_id) === season)
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

    const mapGroup = (group) => {
      const groupMatches = group.matches || [];
      const upcomingInGroup = allTeamMatches.filter(
        (m) => m.status !== 'Played' && String(m.competition_id) === String(group.competition_id) && String(m.group_id) === String(group.group_id)
      ).length;
      const standings = (group.teams || [])
        .slice()
        .sort((a, b) => Number(a.current_standing) - Number(b.current_standing))
        .map((t) => {
          const gf = Number(t.goals_for) || 0;
          const ga = Number(t.goals_against) || 0;
          const diff = Number(t.goals_diff ?? (gf - ga));
          const isTarget = String(t.team_id) === TEAM_ID;
          const form = domStandingsForm[t.team_name] || computeFormForTeam(t.team_id, groupMatches);
          return {
            rank: Number(t.current_standing),
            teamId: String(t.team_id),
            team: t.team_name,
            isTarget,
            isSekta: isTarget, // kept for backward JSON compatibility
            gamesPlayed: Number(t.matches_played) || 0,
            wins: Number(t.matches_won) || 0,
            draws: Number(t.matches_tied) || 0,
            losses: Number(t.matches_lost) || 0,
            goalsFor: gf, goalsAgainst: ga, goals: `${gf}–${ga}`,
            goalDiffNum: diff, goalDiff: diff > 0 ? `+${diff}` : `${diff}`,
            points: Number(t.points) || 0,
            pointsPerMatch: Number(t.points_per_match || 0).toFixed(2),
            ppGoals: Number(t.goals_for_powerplay) || 0,
            pkGoals: Number(t.goals_for_penaltykill) || 0,
            ppAgainst: Number(t.goals_against_penaltykill) || 0,
            form,
          };
        });
      return {
        competitionId: group.competition_id,
        competitionName: group.competition_name || '',
        categoryId: String(group.category_id),
        categoryName: group.category_name || '',
        groupId: String(group.group_id),
        groupName: (group.group_name || '').trim(),
        groupUrl: `https://tulospalvelu.salibandy.fi/category/${group.category_id}!${group.competition_id}/group/${group.group_id}/`,
        upcomingCount: upcomingInGroup,
        standings,
      };
    };

    // Sort groups: group with upcoming fixtures first (currently active phase!), then completed alkusarja
    const currentGroups = activeGroupsRaw
      .map(mapGroup)
      .sort((a, b) => (b.upcomingCount - a.upcomingCount) || b.competitionId.localeCompare(a.competitionId));

    const primaryGroup = currentGroups[0];

    const mapMatch = (m) => {
      const isHome = String(m.team_A_id) === TEAM_ID;
      const played = m.status === 'Played';
      const fsA = played ? Number(m.fs_A) : null;
      const fsB = played ? Number(m.fs_B) : null;
      const gf = played ? (isHome ? fsA : fsB) : null;
      const ga = played ? (isHome ? fsB : fsA) : null;
      let outcome = '';
      if (played) outcome = gf > ga ? 'V' : gf < ga ? 'H' : 'T';
      const periods = [];
      const periodsTeamFirst = [];
      for (let i = 1; i <= 4; i++) {
        if (m[`p${i}s_A`] !== '' && m[`p${i}s_A`] !== undefined && m[`p${i}s_B`] !== '' && m[`p${i}s_B`] !== undefined) {
          periods.push(`${m[`p${i}s_A`]}–${m[`p${i}s_B`]}`);
          periodsTeamFirst.push(isHome ? [Number(m[`p${i}s_A`]), Number(m[`p${i}s_B`])] : [Number(m[`p${i}s_B`]), Number(m[`p${i}s_A`])]);
        }
      }
      const cName = (m.category_name || '').trim();
      const gName = (m.group_name || '').trim();
      const level = cName.includes('M3DIV') ? 'III-Divisioona'
        : cName.includes('M4DIV') ? 'IV-Divisioona'
        : `${cName}${gName && gName.toLowerCase() !== cName.toLowerCase() ? ` (${gName})` : ''}`.trim();

      return {
        matchId: String(m.match_id),
        date: m.date || '',
        dateFi: formatFiDate(m.date, true),
        dateShort: formatFiDate(m.date, false),
        time: formatFiTime(m.time),
        level,
        homeTeam: m.team_A_name || '',
        awayTeam: m.team_B_name || '',
        isHome,
        opponent: normalizeOpponent(isHome ? (m.team_B_name || '') : (m.team_A_name || '')),
        played,
        gf, ga,
        score: played ? `${fsA}–${fsB}` : '–',
        scoreTeamFirst: played ? `${gf}–${ga}` : '–',
        homeScore: fsA, awayScore: fsB,
        periods: periods.join(', '),
        periodsArr: periodsTeamFirst,
        outcome,
        venue: (m.venue_name || '').trim(),
        city: (m.venue_city_name || '').trim(),
        venueNorm: normalizeVenue(m.venue_name, m.venue_city_name),
        streamUrl: m.stream || '',
      };
    };

    const playedMatches = allTeamMatches.filter((m) => m.status === 'Played').map(mapMatch).reverse();
    const upcomingMatches = allTeamMatches.filter((m) => m.status !== 'Played').map(mapMatch);

    // Merge players & goalies cleanly from getTeam API JSON across ALL current-season categories!
    const skatersMap = new Map();
    const goaliesMap = new Map();

    const currentCatTeams = Array.from(catTeamApis.entries())
      .filter(([key]) => compIdToSeason(key.split('|')[0]) === season)
      .map(([, t]) => t);

    for (const ct of currentCatTeams) {
      for (const p of ct.players || []) {
        const name = normalizePlayerName(`${p.first_name || ''} ${p.last_name || ''}`, false);
        if (!name) continue;
        const num = String(p.shirt_number || '').trim();
        const o = Number(p.matches) || 0;
        const po = Number(p.matches_played) || 0;
        const m = Number(p.goals) || 0;
        const s = Number(p.assists) || 0;
        const pts = Number(p.points) || (m + s);
        const pim = Number(p.penaltyminutes) || 0;
        const saves = Number(p.shots_saved) || 0;
        const ga = Number(p.goals_against) || 0;
        const isGoalie = String(p.position || '').toUpperCase() === 'MV' || saves > 0 || ga > 0;
        const note = p.captain ? String(p.captain) : (p.overage === '1' ? 'Y' : (p.dual_representation === '1' || p.parallel_representation ? 'R' : ''));

        if (isGoalie) {
          if (!goaliesMap.has(name)) {
            goaliesMap.set(name, { number: num, name, games: 0, played: 0, playedWithStats: 0, saves: 0, goalsAgainst: 0, assists: 0, penaltyMinutes: 0 });
          }
          const g = goaliesMap.get(name);
          if (num && !g.number) g.number = num;
          g.games += o;
          g.played += po;
          if (saves > 0 || ga > 0) g.playedWithStats += po;
          g.saves += saves;
          g.goalsAgainst += ga;
          g.assists += s;
          g.penaltyMinutes += pim;
        } else {
          if (!skatersMap.has(name)) {
            skatersMap.set(name, { number: num, name, games: 0, goals: 0, assists: 0, points: 0, penaltyMinutes: 0, note: '' });
          }
          const sk = skatersMap.get(name);
          if (num && !sk.number) sk.number = num;
          if (note && !sk.note) sk.note = note;
          sk.games += o;
          sk.goals += m;
          sk.assists += s;
          sk.points += pts;
          sk.penaltyMinutes += pim;
        }
      }
    }

    const skaters = Array.from(skatersMap.values())
      .map((p) => ({ ...p, pointsPerGame: p.games > 0 ? (p.points / p.games).toFixed(2) : '0.00' }))
      .sort((a, b) => (b.points - a.points) || (b.goals - a.goals) || (b.assists - a.assists) || (a.games - b.games) || (Number(a.number) - Number(b.number)));

    const goalies = Array.from(goaliesMap.values())
      .map((g) => {
        const shots = g.saves + g.goalsAgainst;
        return {
          ...g,
          savesPerGame: g.playedWithStats > 0 ? (g.saves / g.playedWithStats).toFixed(2) : '-',
          gaa: g.playedWithStats > 0 ? (g.goalsAgainst / g.playedWithStats).toFixed(2) : '-',
          savePct: shots > 0 ? ((g.saves / shots) * 100).toFixed(1) : '-',
        };
      })
      .sort((a, b) => (b.played - a.played) || (b.saves - a.saves));

    const combinedDivisionLabel = currentGroups.length > 1
      ? currentGroups.map((g) => g.groupName).join(' + ')
      : `${primaryGroup.categoryName} (${primaryGroup.groupName})`;

    return {
      updated: getHelsinkiNow(),
      team: {
        id: TEAM_ID,
        slug: preset.slug,
        name: TEAM_DISPLAY,
        officialName: team.team_name || preset.officialName,
        club: team.club_name || preset.clubFull,
        city: (team.club_city_name || preset.city).trim(),
      },
      league: {
        competitionId: primaryGroup.competitionId,
        competitionName: primaryGroup.competitionName,
        season,
        categoryName: primaryGroup.categoryName,
        groupName: primaryGroup.groupName,
        combinedDivisionLabel,
        groupUrl: primaryGroup.groupUrl,
        teamUrl: INFO_URL,
        playersUrl: PLAYERS_URL,
      },
      currentGroups,
      standings: primaryGroup.standings,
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
    console.warn(`[WARN] Historiatiedostoa ei löytynyt: ${historyJsonPath} (käytetään vain kuluvaa kautta)`);
    return { seasons: [], goalMilestones: [] };
  }
  const raw = JSON.parse(fs.readFileSync(historyJsonPath, 'utf8'));
  return {
    seasons: (raw.seasons || []).filter((s) => s.season !== currentSeason),
    goalMilestones: raw.goalMilestones || [],
  };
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
  return `${Math.min(...years.map((y) => y[0]))}–${Math.max(...years.map((y) => y[1]))}`;
}

function classifyLevel(levelStr) {
  const s = String(levelStr || '').trim().toLowerCase();
  if (s.includes('cup')) return 'Suomen Cup';
  if (s.includes('kars')) return 'Karsinnat';
  if (s.includes('lopputurnau') || s.includes('lopputapahtum') || /\blt\b/.test(s)) return 'Valtakunnalliset lopputurnaukset';
  if (/u17|u18/.test(s)) return s.includes('jatkosarja') || s.includes('es+lr') ? 'U17–18 Jatkosarja (ES+LR)' : 'U17–18 Aluesarja (LR)';
  if (/p17-18|\bp17\b/.test(s)) return 'P17–18 Aluesarja (LR)';
  if (/\bp16\b/.test(s)) return s.includes('kilpa') ? 'P16 Kilpasarja (SS+LR)' : 'P16 Aluesarja';
  if (/\bp15\b/.test(s)) return 'P15 Aluesarja';
  if (/\bp14\b/.test(s)) return 'P14 Aluesarja';
  if (/\bp13\b/.test(s)) return 'P13 Aluesarja';
  if (/\bp12\b/.test(s)) return 'P12 Aluesarja';
  if (/\be2\b|e2-pojat/.test(s)) return 'E2-pojat Aluesarja';
  if (/^iii[\s-]|3[\s-]div|m3d/.test(s)) return 'III-divisioona';
  if (/^iv[\s-]|4[\s-]div|m4d/.test(s)) return 'IV-divisioona';
  if (/^v[\s-]|5[\s-]div|m5d/.test(s)) return 'V-divisioona';
  return levelStr || 'Muu sarja';
}

function computePeriodStats(matches) {
  const p = [
    { name: '1. erä', gf: 0, ga: 0, w: 0, d: 0, l: 0, count: 0 },
    { name: '2. erä', gf: 0, ga: 0, w: 0, d: 0, l: 0, count: 0 },
    { name: '3. erä', gf: 0, ga: 0, w: 0, d: 0, l: 0, count: 0 },
  ];
  for (const m of matches) {
    const arr = m.periods || m.periodsArr || [];
    for (let i = 0; i < 3; i++) {
      if (!arr[i] || arr[i].length < 2) continue;
      const [a, b] = arr[i];
      p[i].gf += a; p[i].ga += b; p[i].count++;
      if (a > b) p[i].w++; else if (a < b) p[i].l++; else p[i].d++;
    }
  }
  return p.map((x) => ({ ...x, diff: x.gf - x.ga, winPct: x.count > 0 ? ((x.w / x.count) * 100).toFixed(1) : '0.0' }));
}

function computeAllTimeData(currentData, archive) {
  const historicalSeasons = archive.seasons;
  const goalMilestones = archive.goalMilestones;
  const primaryStanding = currentData.standings.find((s) => s.isTarget || s.isSekta) || null;
  const currTotalPim = currentData.skaters.reduce((sum, p) => sum + (p.penaltyMinutes || 0), 0);
  const currTotalYV = (currentData.currentGroups || []).reduce((sum, g) => sum + (g.standings.find((t) => t.isTarget)?.ppGoals || 0), 0);
  const currTotalAV = (currentData.currentGroups || []).reduce((sum, g) => sum + (g.standings.find((t) => t.isTarget)?.pkGoals || 0), 0);

  // Sum current season's ALL played matches (handles multi-group seasons cleanly!)
  const currMatchesChron = [...currentData.playedMatches].reverse().map((m) => ({
    date: m.date,
    dateFi: m.dateShort,
    level: m.level,
    isHome: m.isHome,
    opponent: m.opponent,
    gf: m.gf,
    ga: m.ga,
    score: m.scoreTeamFirst,
    outcome: m.outcome,
    periods: m.periodsArr,
    periodsText: m.periodsArr.map((p) => `${p[0]}–${p[1]}`).join(', '),
    venue: m.venueNorm,
  }));

  const currTotalRecord = currMatchesChron.length
    ? currMatchesChron.reduce(
        (acc, m) => {
          acc.gamesPlayed++;
          if (m.outcome === 'V') acc.wins++; else if (m.outcome === 'H') acc.losses++; else acc.draws++;
          acc.goalsFor += m.gf; acc.goalsAgainst += m.ga; acc.goalDiff = acc.goalsFor - acc.goalsAgainst;
          return acc;
        },
        { gamesPlayed: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, goalDiff: 0 }
      )
    : (primaryStanding
        ? {
            gamesPlayed: primaryStanding.gamesPlayed, wins: primaryStanding.wins, draws: primaryStanding.draws, losses: primaryStanding.losses,
            goalsFor: primaryStanding.goalsFor, goalsAgainst: primaryStanding.goalsAgainst, goalDiff: primaryStanding.goalDiffNum,
          }
        : { gamesPlayed: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, goalDiff: 0 });

  const currentSeasonEntry = {
    season: currentData.league.season,
    division: currentData.league.combinedDivisionLabel,
    source: 'Salibandyliitto Tulospalvelu (kuluva kausi)',
    isCurrent: true,
    rank: primaryStanding ? primaryStanding.rank : null,
    teamCount: currentData.standings.length || null,
    leaguePoints: primaryStanding ? primaryStanding.points : null,
    totalRecord: currTotalRecord,
    teamStats: { penaltiesMin: currTotalPim, yvGoals: currTotalYV, avGoals: currTotalAV },
    coaches: teamKey === 'fbc-10-akatemia' ? 'Mika Aaltonen & Vesa Lankila' : '',
    note: teamKey === 'fbc-10-akatemia' ? 'Valmennus: Mika Aaltonen & Vesa Lankila. Kuluva kausi (käynnissä).' : 'Kuluva kausi (käynnissä).',
    groupUrl: currentData.league.groupUrl,
    standings: currentData.standings,
    skaters: currentData.skaters,
    goalies: currentData.goalies,
    matches: currMatchesChron,
  };

  const allSeasonsDesc = [currentSeasonEntry, ...historicalSeasons];
  const allSeasonsAsc = [...allSeasonsDesc].reverse();

  // 1. Club totals & roster / debutant analytics
  let clubO = 0, clubV = 0, clubT = 0, clubH = 0, clubGF = 0, clubGA = 0;
  const seenEver = new Set();
  const debutantsBySeason = {};
  const rosterSizeBySeason = {};
  const seasonPointsChampions = {};
  const seasonGoalChampions = {};

  for (const s of allSeasonsAsc) {
    const r = s.totalRecord || {};
    clubO += r.gamesPlayed || 0; clubV += r.wins || 0; clubT += r.draws || 0; clubH += r.losses || 0;
    clubGF += r.goalsFor || 0; clubGA += r.goalsAgainst || 0;

    const seasonNames = new Set();
    for (const p of s.skaters || []) {
      if ((p.games || 0) > 0 || (p.goals || 0) > 0 || (p.assists || 0) > 0) seasonNames.add(normalizePlayerName(p.name, false));
    }
    for (const g of s.goalies || []) {
      if ((g.played || 0) > 0 || (g.saves || 0) > 0 || (g.goalsAgainst || 0) > 0) seasonNames.add(normalizePlayerName(g.name, false));
    }
    const debuts = [];
    for (const n of seasonNames) {
      if (!seenEver.has(n)) { seenEver.add(n); debuts.push(n); }
    }
    debutantsBySeason[s.season] = debuts;
    rosterSizeBySeason[s.season] = seasonNames.size;

    if (!s.isCurrent && (s.skaters || []).length) {
      const topP = s.skaters[0];
      if (topP && topP.points > 0) {
        for (const p of s.skaters.filter((x) => x.points === topP.points)) {
          const nm = normalizePlayerName(p.name, false);
          seasonPointsChampions[nm] = (seasonPointsChampions[nm] || 0) + 1;
        }
      }
      const maxG = Math.max(...s.skaters.map((x) => x.goals || 0));
      if (maxG > 0) {
        for (const p of s.skaters.filter((x) => x.goals === maxG)) {
          const nm = normalizePlayerName(p.name, false);
          seasonGoalChampions[nm] = (seasonGoalChampions[nm] || 0) + 1;
        }
      }
    }
  }

  // 2. All-time skaters + single-season highs
  const skaterMap = new Map();
  const singleSeasonPerformances = [];
  for (const s of allSeasonsDesc) {
    const seasonHasPoints = !s.pointsHidden && (s.skaters || []).some((x) => (x.points || 0) > 0 || (x.goals || 0) > 0);
    for (const p of s.skaters || []) {
      const name = normalizePlayerName(p.name, false);
      if (!name || !((p.games || 0) > 0 || (p.goals || 0) > 0 || (p.assists || 0) > 0)) continue;
      if (!skaterMap.has(name)) {
        skaterMap.set(name, {
          name, games: 0, gamesWithPoints: 0, goals: 0, assists: 0, points: 0, penaltyMinutes: 0,
          gwg: 0, yv: 0, av: 0, hattricks: 0, tm: 0, im: 0, seasons: [], bestSeasonPoints: -1, bestSeasonLabel: '',
        });
      }
      const t = skaterMap.get(name);
      t.games += p.games || 0;
      t.gamesWithPoints += p.gamesWithPoints ?? (seasonHasPoints ? (p.games || 0) : 0);
      t.goals += p.goals || 0; t.assists += p.assists || 0;
      const pts = p.points || ((p.goals || 0) + (p.assists || 0));
      t.points += pts; t.penaltyMinutes += p.penaltyMinutes || 0;
      t.gwg += p.gwg || 0; t.yv += p.yv || 0; t.av += p.av || 0; t.hattricks += p.hattricks || 0; t.tm += p.tm || 0; t.im += p.im || 0;
      if (!t.seasons.includes(s.season)) t.seasons.push(s.season);
      if (pts > t.bestSeasonPoints || (pts === t.bestSeasonPoints && (p.goals || 0) > 0)) {
        t.bestSeasonPoints = pts;
        t.bestSeasonLabel = pts > 0 ? `${shortSeason(s.season)}: ${p.goals}+${p.assists}=${pts}` : '';
      }
      if (pts > 0) singleSeasonPerformances.push({ name, season: s.season, games: p.gamesWithPoints ?? (p.games || 0), goals: p.goals || 0, assists: p.assists || 0, points: pts });
    }
  }

  const allTimeSkaters = Array.from(skaterMap.values())
    .map((p) => {
      const gDenom = p.gamesWithPoints;
      return {
        name: p.name, seasonsCount: p.seasons.length, activeSpan: computeSpan(p.seasons),
        games: p.games, gamesWithPoints: gDenom, goals: p.goals, assists: p.assists, points: p.points,
        pointsPerGame: gDenom > 0 ? (p.points / gDenom).toFixed(2) : '–',
        pointsPerGameNum: gDenom > 0 ? p.points / gDenom : 0,
        goalsPerGameNum: gDenom > 0 ? p.goals / gDenom : 0,
        assistsPerGameNum: gDenom > 0 ? p.assists / gDenom : 0,
        goalSharePct: p.points > 0 ? (p.goals / p.points) * 100 : 0,
        assistSharePct: p.points > 0 ? (p.assists / p.points) * 100 : 0,
        pimPerGameNum: gDenom > 0 ? p.penaltyMinutes / gDenom : 0,
        penaltyMinutes: p.penaltyMinutes, gwg: p.gwg, yv: p.yv, av: p.av, hattricks: p.hattricks, tm: p.tm, im: p.im,
        bestSeason: p.bestSeasonLabel || '–',
      };
    })
    .sort((a, b) => (b.points - a.points) || (b.goals - a.goals) || (b.assists - a.assists) || (b.games - a.games) || a.name.localeCompare(b.name, 'fi'))
    .map((p, idx) => ({ rank: idx + 1, ...p }));

  // 3. All-time goalies
  const goalieMap = new Map();
  for (const s of allSeasonsDesc) {
    for (const g of s.goalies || []) {
      const name = normalizePlayerName(g.name, false);
      if (!name || ((g.played || 0) <= 0 && (g.saves || 0) <= 0 && (g.goalsAgainst || 0) <= 0)) continue;
      if (!goalieMap.has(name)) {
        goalieMap.set(name, { name, played: 0, playedWithStats: 0, saves: 0, goalsAgainst: 0, savesWithGa: 0, gaWithSaves: 0, shutouts: 0, assists: 0, penaltyMinutes: 0, seasons: [] });
      }
      const t = goalieMap.get(name);
      t.played += g.played || 0;
      const hasComplete = (g.savesWithGa !== undefined) ? (g.savesWithGa > 0 && g.gaWithSaves > 0) : ((g.saves || 0) > 0 && (g.goalsAgainst || 0) > 0);
      const sWithGa = g.savesWithGa ?? (hasComplete ? (g.saves || 0) : 0);
      const gaWithS = g.gaWithSaves ?? (hasComplete ? (g.goalsAgainst || 0) : 0);
      t.playedWithStats += g.playedWithStats ?? (hasComplete ? (g.played || 0) : 0);
      t.saves += g.saves || 0; t.goalsAgainst += g.goalsAgainst || 0;
      t.savesWithGa += sWithGa; t.gaWithSaves += gaWithS;
      t.shutouts += g.shutouts || 0; t.assists += g.assists || 0; t.penaltyMinutes += g.penaltyMinutes || 0;
      if (!t.seasons.includes(s.season)) t.seasons.push(s.season);
    }
  }

  const allTimeGoalies = Array.from(goalieMap.values())
    .map((g) => {
      const shots = g.savesWithGa + g.gaWithSaves;
      return {
        name: g.name, seasonsCount: g.seasons.length, activeSpan: computeSpan(g.seasons),
        played: g.played, playedWithStats: g.playedWithStats, saves: g.saves, goalsAgainst: g.goalsAgainst,
        savePct: shots > 0 ? ((g.savesWithGa / shots) * 100).toFixed(1) : '-',
        gaa: g.playedWithStats > 0 ? (g.gaWithSaves / g.playedWithStats).toFixed(2) : '-',
        shutouts: g.shutouts, assists: g.assists, penaltyMinutes: g.penaltyMinutes,
      };
    })
    .sort((a, b) => (b.played - a.played) || (b.saves - a.saves))
    .map((g, idx) => ({ rank: idx + 1, ...g }));

  // 4. Deep match analytics
  const allMatchesChron = [];
  for (const s of allSeasonsAsc) {
    for (const m of s.matches || []) allMatchesChron.push({ ...m, season: s.season });
  }

  const opponentsMap = new Map(), venuesMap = new Map(), levelsMap = new Map(), monthsMap = new Map(), weekdaysMap = new Map();
  const homeRec = { o: 0, v: 0, t: 0, h: 0, gf: 0, ga: 0 };
  const awayRec = { o: 0, v: 0, t: 0, h: 0, gf: 0, ga: 0 };
  let oneGoalWins = 0, oneGoalLosses = 0, blowoutWins = 0, blowoutLosses = 0, tenPlusGames = 0, shutoutWins = 0, shutoutLosses = 0;
  let curWin = 0, maxWin = 0, winStart = null, bestWinRange = null;
  let curUnbeaten = 0, maxUnbeaten = 0, unbStart = null, bestUnbRange = null;
  let curLoss = 0, maxLoss = 0, lossStart = null, bestLossRange = null;

  const MONTHS_FI = ['', 'Tammikuu', 'Helmikuu', 'Maaliskuu', 'Huhtikuu', 'Toukokuu', 'Kesäkuu', 'Heinäkuu', 'Elokuu', 'Syyskuu', 'Lokakuu', 'Marraskuu', 'Joulukuu'];
  const WDAYS_FI = ['Sunnuntai', 'Maanantai', 'Tiistai', 'Keskiviikko', 'Torstai', 'Perjantai', 'Lauantai'];

  function accRec(rec, m) {
    rec.o++;
    if (m.outcome === 'V') rec.v++; else if (m.outcome === 'H') rec.h++; else rec.t++;
    rec.gf += m.gf; rec.ga += m.ga; rec.lastSeason = m.season;
  }

  for (const m of allMatchesChron) {
    accRec(m.isHome ? homeRec : awayRec, m);
    if (!opponentsMap.has(m.opponent)) opponentsMap.set(m.opponent, { name: m.opponent, o: 0, v: 0, t: 0, h: 0, gf: 0, ga: 0, lastSeason: '' });
    accRec(opponentsMap.get(m.opponent), m);

    const vName = m.venue || 'Tuntematon halli';
    if (!venuesMap.has(vName)) venuesMap.set(vName, { name: vName, o: 0, v: 0, t: 0, h: 0, gf: 0, ga: 0, lastSeason: '' });
    accRec(venuesMap.get(vName), m);

    const lvl = classifyLevel(m.level);
    if (!levelsMap.has(lvl)) levelsMap.set(lvl, { name: lvl, o: 0, v: 0, t: 0, h: 0, gf: 0, ga: 0 });
    accRec(levelsMap.get(lvl), m);

    if (m.date && /^\d{4}-\d{2}-\d{2}$/.test(m.date)) {
      const mo = Number(m.date.slice(5, 7));
      if (!monthsMap.has(mo)) monthsMap.set(mo, { mo, name: MONTHS_FI[mo] || String(mo), o: 0, v: 0, t: 0, h: 0, gf: 0, ga: 0 });
      accRec(monthsMap.get(mo), m);
      const dObj = new Date(`${m.date}T12:00:00Z`);
      if (!Number.isNaN(dObj.getTime())) {
        const wd = dObj.getUTCDay();
        if (!weekdaysMap.has(wd)) weekdaysMap.set(wd, { wd, name: WDAYS_FI[wd], o: 0, v: 0, t: 0, h: 0, gf: 0, ga: 0 });
        accRec(weekdaysMap.get(wd), m);
      }
    }

    const diff = m.gf - m.ga;
    if (diff === 1) oneGoalWins++;
    if (diff === -1) oneGoalLosses++;
    if (diff >= 5) blowoutWins++;
    if (diff <= -5) blowoutLosses++;
    if (m.gf >= 10) tenPlusGames++;
    if (m.ga === 0 && m.gf > 0) shutoutWins++;
    if (m.gf === 0 && m.ga > 0) shutoutLosses++;

    if (m.outcome === 'V') {
      if (curWin === 0) winStart = m;
      curWin++;
      if (curWin > maxWin) { maxWin = curWin; bestWinRange = `${winStart.dateFi} – ${m.dateFi} (${winStart.season}${winStart.season !== m.season ? '–' + m.season : ''})`; }
    } else curWin = 0;

    if (m.outcome === 'V' || m.outcome === 'T') {
      if (curUnbeaten === 0) unbStart = m;
      curUnbeaten++;
      if (curUnbeaten > maxUnbeaten) { maxUnbeaten = curUnbeaten; bestUnbRange = `${unbStart.dateFi} – ${m.dateFi} (${unbStart.season}${unbStart.season !== m.season ? '–' + m.season : ''})`; }
    } else curUnbeaten = 0;

    if (m.outcome === 'H') {
      if (curLoss === 0) lossStart = m;
      curLoss++;
      if (curLoss > maxLoss) { maxLoss = curLoss; bestLossRange = `${lossStart.dateFi} – ${m.dateFi} (${lossStart.season}${lossStart.season !== m.season ? '–' + m.season : ''})`; }
    } else curLoss = 0;
  }

  const finalizeRec = (r) => ({
    ...r,
    diff: r.gf - r.ga,
    winPct: r.o > 0 ? ((r.v / r.o) * 100).toFixed(1) : '0.0',
    gfAvg: r.o > 0 ? (r.gf / r.o).toFixed(2) : '0.00',
    gaAvg: r.o > 0 ? (r.ga / r.o).toFixed(2) : '0.00',
  });

  const opponentsAll = Array.from(opponentsMap.values()).map(finalizeRec).sort((a, b) => (b.o - a.o) || (b.v - a.v) || (b.diff - a.diff) || a.name.localeCompare(b.name, 'fi'));
  const venuesAll = Array.from(venuesMap.values()).filter((v) => v.name !== 'Tuntematon halli').map(finalizeRec).sort((a, b) => (b.o - a.o) || (b.v - a.v));
  const levelsSummary = Array.from(levelsMap.values()).map(finalizeRec).sort((a, b) => b.o - a.o);
  const monthOrder = [8, 9, 10, 11, 12, 1, 2, 3, 4, 5];
  const monthsSummary = Array.from(monthsMap.values()).map(finalizeRec).sort((a, b) => monthOrder.indexOf(a.mo) - monthOrder.indexOf(b.mo));
  const wdayOrder = [1, 2, 3, 4, 5, 6, 0];
  const weekdaysSummary = Array.from(weekdaysMap.values()).map(finalizeRec).sort((a, b) => wdayOrder.indexOf(a.wd) - wdayOrder.indexOf(b.wd));
  const allPeriods = computePeriodStats(allMatchesChron);

  const biggestWins = [...allMatchesChron].filter((m) => m.gf > m.ga).sort((a, b) => ((b.gf - b.ga) - (a.gf - a.ga)) || (b.gf - a.gf)).slice(0, 6);
  const biggestLosses = [...allMatchesChron].filter((m) => m.ga > m.gf).sort((a, b) => ((b.ga - b.gf) - (a.ga - a.gf)) || (b.ga - a.ga)).slice(0, 6);
  const highestScoring = [...allMatchesChron].sort((a, b) => ((b.gf + b.ga) - (a.gf + a.ga)) || (b.gf - a.gf)).slice(0, 6);

  const specialTotals = {
    penaltiesMin: 0, oppPenaltiesMin: 0, yvGoals: 0, avGoals: 0, srGoals: 0, tvGoals: 0, imGoals: 0, tmGoals: 0,
    yvAgainst: 0, avAgainst: 0, tmAgainst: 0, shutoutsFor: 0, shutoutsAgainst: 0,
    zeroPenaltyGames: 0, sektaZeroPenaltyGames: 0, penShotMade: 0, penShotAtt: 0, oppPenShotMade: 0, oppPenShotAtt: 0,
  };
  for (const s of allSeasonsDesc) {
    const ts = s.teamStats;
    if (!ts) continue;
    for (const k of ['penaltiesMin', 'oppPenaltiesMin', 'yvGoals', 'avGoals', 'srGoals', 'tvGoals', 'imGoals', 'tmGoals', 'yvAgainst', 'avAgainst', 'tmAgainst', 'shutoutsFor', 'shutoutsAgainst', 'zeroPenaltyGames', 'sektaZeroPenaltyGames']) {
      specialTotals[k] += ts[k] || 0;
    }
    if (ts.penShotFor) { specialTotals.penShotMade += ts.penShotFor.made || 0; specialTotals.penShotAtt += ts.penShotFor.attempts || 0; }
    if (ts.penShotAgainst) { specialTotals.oppPenShotMade += ts.penShotAgainst.made || 0; specialTotals.oppPenShotAtt += ts.penShotAgainst.attempts || 0; }
  }

  // Dynamic qualification thresholds so both 21-season SekTa and 4-season FBC 10 Akatemia get rich rankings!
  const minGamesRate = clubO >= 150 ? 20 : 10;
  const minGamesClean = clubO >= 150 ? 30 : 12;
  const minPtsProfile = clubO >= 150 ? 20 : 10;

  const topBy = (arr, cmp, limit = 5) => [...arr].sort(cmp).slice(0, limit);

  const surnameMap = new Map();
  for (const p of allTimeSkaters) {
    const parts = p.name.split(' ');
    const surname = parts[parts.length - 1];
    if (!surnameMap.has(surname)) surnameMap.set(surname, { surname, players: [], games: 0, goals: 0, assists: 0, points: 0 });
    const f = surnameMap.get(surname);
    f.players.push(p.name); f.games += p.games; f.goals += p.goals; f.assists += p.assists; f.points += p.points;
  }
  const familyClans = Array.from(surnameMap.values()).filter((f) => f.players.length >= 2).sort((a, b) => (b.points - a.points) || (b.games - a.games));

  const oneSeasonSkaters = allTimeSkaters.filter((p) => p.seasonsCount === 1);
  const rosterSizesArr = allSeasonsDesc.map((s) => ({ season: s.season, count: rosterSizeBySeason[s.season] || 0, debuts: debutantsBySeason[s.season] || [] }));
  const avgRosterSize = rosterSizesArr.length ? (rosterSizesArr.reduce((sum, x) => sum + x.count, 0) / rosterSizesArr.length).toFixed(1) : '0';
  const largestRoster = [...rosterSizesArr].sort((a, b) => b.count - a.count)[0];
  const smallestRoster = [...rosterSizesArr].filter((x) => x.season !== '2020-2021').sort((a, b) => a.count - b.count)[0];

  const records = {
    minGamesRate, minGamesClean, minPtsProfile,
    mostGames: topBy(allTimeSkaters, (a, b) => (b.games - a.games) || (b.points - a.points)),
    mostSeasons: topBy(allTimeSkaters, (a, b) => (b.seasonsCount - a.seasonsCount) || (b.games - a.games)),
    mostPoints: topBy(allTimeSkaters, (a, b) => (b.points - a.points) || (b.goals - a.goals)),
    mostGoals: topBy(allTimeSkaters, (a, b) => (b.goals - a.goals) || (b.points - a.points)),
    mostAssists: topBy(allTimeSkaters, (a, b) => (b.assists - a.assists) || (b.points - a.points)),
    bestPPG: topBy(allTimeSkaters.filter((p) => p.gamesWithPoints >= minGamesRate), (a, b) => (b.pointsPerGameNum - a.pointsPerGameNum) || (b.points - a.points)),
    bestGPG: topBy(allTimeSkaters.filter((p) => p.gamesWithPoints >= minGamesRate), (a, b) => (b.goalsPerGameNum - a.goalsPerGameNum) || (b.goals - a.goals)),
    bestAPG: topBy(allTimeSkaters.filter((p) => p.gamesWithPoints >= minGamesRate), (a, b) => (b.assistsPerGameNum - a.assistsPerGameNum) || (b.assists - a.assists)),
    purestSnipers: topBy(allTimeSkaters.filter((p) => p.points >= minPtsProfile), (a, b) => (b.goalSharePct - a.goalSharePct) || (b.goals - a.goals)),
    purestPlaymakers: topBy(allTimeSkaters.filter((p) => p.points >= minPtsProfile), (a, b) => (b.assistSharePct - a.assistSharePct) || (b.assists - a.assists)),
    cleanestPlayers: topBy(allTimeSkaters.filter((p) => p.gamesWithPoints >= minGamesClean), (a, b) => (a.pimPerGameNum - b.pimPerGameNum) || (b.gamesWithPoints - a.gamesWithPoints)),
    zeroPimMostGames: topBy(allTimeSkaters.filter((p) => p.penaltyMinutes === 0 && p.gamesWithPoints > 0), (a, b) => b.gamesWithPoints - a.gamesWithPoints),
    mostPenaltyMinutes: topBy(allTimeSkaters, (a, b) => (b.penaltyMinutes - a.penaltyMinutes) || (b.games - a.games)),
    highestPimRate: topBy(allTimeSkaters.filter((p) => p.gamesWithPoints >= minGamesRate && p.penaltyMinutes > 0), (a, b) => (b.pimPerGameNum - a.pimPerGameNum)),
    mostHattricks: topBy(allTimeSkaters.filter((p) => p.hattricks > 0), (a, b) => (b.hattricks - a.hattricks) || (b.goals - a.goals)),
    mostGWG: topBy(allTimeSkaters.filter((p) => p.gwg > 0), (a, b) => (b.gwg - a.gwg) || (b.goals - a.goals)),
    mostYVGoals: topBy(allTimeSkaters.filter((p) => p.yv > 0), (a, b) => (b.yv - a.yv) || (b.goals - a.goals)),
    bestSingleSeasonPoints: topBy(singleSeasonPerformances, (a, b) => (b.points - a.points) || (b.goals - a.goals)),
    bestSingleSeasonGoals: topBy(singleSeasonPerformances, (a, b) => (b.goals - a.goals) || (b.points - a.points)),
    bestOneSeasonWonders: topBy(oneSeasonSkaters.filter((p) => p.points > 0), (a, b) => (b.points - a.points) || (b.goals - a.goals)),
    pointsChampions: Object.entries(seasonPointsChampions).map(([name, titles]) => ({ name, titles })).sort((a, b) => b.titles - a.titles || a.name.localeCompare(b.name, 'fi')),
    goalChampions: Object.entries(seasonGoalChampions).map(([name, titles]) => ({ name, titles })).sort((a, b) => b.titles - a.titles || a.name.localeCompare(b.name, 'fi')),
    mostGoalieGames: topBy(allTimeGoalies, (a, b) => (b.played - a.played) || (b.saves - a.saves)),
    mostSaves: topBy(allTimeGoalies.filter((g) => g.saves > 0), (a, b) => (b.saves - a.saves) || (b.played - a.played)),
    mostShutouts: topBy(allTimeGoalies.filter((g) => g.shutouts > 0), (a, b) => (b.shutouts - a.shutouts) || (b.played - a.played)),
    bestTeamSeasonGoals: topBy(allSeasonsDesc, (a, b) => (b.totalRecord.goalsFor - a.totalRecord.goalsFor), 3).map((s) => ({
      season: s.season, division: s.division, goalsFor: s.totalRecord.goalsFor, goalsAgainst: s.totalRecord.goalsAgainst,
      gamesPlayed: s.totalRecord.gamesPlayed, wins: s.totalRecord.wins,
    })),
  };

  const clubs = {
    games300: [...allTimeSkaters].filter((p) => p.games >= 300).sort((a, b) => b.games - a.games),
    games200: [...allTimeSkaters].filter((p) => p.games >= 200).sort((a, b) => b.games - a.games),
    games100: [...allTimeSkaters].filter((p) => p.games >= 100).sort((a, b) => b.games - a.games),
    games50: [...allTimeSkaters].filter((p) => p.games >= 50).sort((a, b) => b.games - a.games),
    points100: [...allTimeSkaters].filter((p) => p.points >= 100).sort((a, b) => b.points - a.points),
    points50: [...allTimeSkaters].filter((p) => p.points >= 50).sort((a, b) => b.points - a.points),
    goals50: [...allTimeSkaters].filter((p) => p.goals >= 50).sort((a, b) => b.goals - a.goals),
    goals25: [...allTimeSkaters].filter((p) => p.goals >= 25).sort((a, b) => b.goals - a.goals),
    assists50: [...allTimeSkaters].filter((p) => p.assists >= 50).sort((a, b) => b.assists - a.assists),
    assists25: [...allTimeSkaters].filter((p) => p.assists >= 25).sort((a, b) => b.assists - a.assists),
    nearPoints100: [...allTimeSkaters].filter((p) => p.points >= 80 && p.points < 100).sort((a, b) => b.points - a.points),
  };

  const seasonsSummary = allSeasonsDesc.map((s) => {
    const r = s.totalRecord;
    const topScorer = (s.skaters || [])[0] || null;
    const topGoals = [...(s.skaters || [])].sort((a, b) => (b.goals - a.goals) || (b.points - a.points))[0] || null;
    const winPct = r.gamesPlayed > 0 ? ((r.wins / r.gamesPlayed) * 100).toFixed(0) + ' %' : '–';
    return {
      season: s.season, isCurrent: Boolean(s.isCurrent), division: s.division,
      rankText: s.rank ? `${s.rank}. / ${s.teamCount}` : '–',
      rosterCount: rosterSizeBySeason[s.season] || 0,
      debutCount: (debutantsBySeason[s.season] || []).length,
      debutants: debutantsBySeason[s.season] || [],
      gamesPlayed: r.gamesPlayed, wins: r.wins, draws: r.draws, losses: r.losses, winPct,
      goals: `${r.goalsFor}–${r.goalsAgainst}`,
      goalDiffNum: r.goalDiff, goalDiff: r.goalDiff > 0 ? `+${r.goalDiff}` : `${r.goalDiff}`,
      leaguePoints: s.leaguePoints,
      penaltiesMin: s.teamStats?.penaltiesMin ?? null,
      topScorer: topScorer && topScorer.points > 0 ? `${topScorer.name} (${topScorer.goals}+${topScorer.assists}=${topScorer.points})` : '–',
      topGoalScorer: topGoals && topGoals.goals > 0 ? `${topGoals.name} (${topGoals.goals} m)` : '–',
      note: s.note || '',
    };
  });

  const clubTotals = {
    seasonsCount: allSeasonsDesc.length,
    firstSeason: allSeasonsDesc[allSeasonsDesc.length - 1]?.season || currentData.league.season,
    latestSeason: currentData.league.season,
    gamesPlayed: clubO, wins: clubV, draws: clubT, losses: clubH,
    winPct: clubO > 0 ? ((clubV / clubO) * 100).toFixed(1) : '0.0',
    goalsFor: clubGF, goalsAgainst: clubGA, goalDiff: clubGF - clubGA,
    gfPerGame: clubO > 0 ? (clubGF / clubO).toFixed(2) : '0.00',
    gaPerGame: clubO > 0 ? (clubGA / clubO).toFixed(2) : '0.00',
    totalUniquePeople: seenEver.size,
    uniqueSkaters: allTimeSkaters.length,
    uniqueGoalies: allTimeGoalies.length,
    oneSeasonSkatersCount: oneSeasonSkaters.length,
    avgRosterSize, largestRoster, smallestRoster,
    totalMatchesArchived: allMatchesChron.length,
    uniqueOpponents: opponentsAll.length,
    uniqueVenues: venuesAll.length,
  };

  return {
    clubTotals, records, clubs, familyClans, allTimeSkaters, allTimeGoalies, seasonsSummary,
    debutantsBySeason, rosterSizeBySeason,
    analytics: {
      homeRecord: finalizeRec(homeRec), awayRecord: finalizeRec(awayRec),
      periods: allPeriods, levels: levelsSummary, months: monthsSummary, weekdays: weekdaysSummary,
      streaks: {
        longestWin: { count: maxWin, range: bestWinRange },
        longestUnbeaten: { count: maxUnbeaten, range: bestUnbRange },
        longestLoss: { count: maxLoss, range: bestLossRange },
      },
      matchTypes: { oneGoalWins, oneGoalLosses, blowoutWins, blowoutLosses, tenPlusGames, shutoutWins, shutoutLosses },
      biggestWins, biggestLosses, highestScoring, specialTotals,
      opponents: opponentsAll, venues: venuesAll, goalMilestones,
    },
  };
}

function renderFormBadges(form) {
  if (!form || !form.length) return '<span class="m">–</span>';
  return form.map((f) => `<span class="fb ${f === 'V' ? 'w' : f === 'H' ? 'l' : 'd'}">${esc(f)}</span>`).join('');
}

function buildStaticHtml(data, historicalSeasons, allTime) {
  const TN = TEAM_DISPLAY;
  const ourStanding = data.standings.find((s) => s.isTarget || s.isSekta) || null;
  const nextGame = data.upcomingMatches[0] || null;
  const topScorer = data.skaters[0] || null;
  const topGoalScorer = [...data.skaters].sort((a, b) => (b.goals - a.goals) || (b.points - a.points))[0] || null;
  const mainGoalie = data.goalies[0] || null;
  const ct = allTime.clubTotals;
  const rec = allTime.records;
  const an = allTime.analytics;

  const summarySentences = [];
  if (ourStanding) {
    summarySentences.push(
      `${preset.clubFull} on kaudella ${data.league.season} sarjassa ${data.league.categoryName} (${data.league.groupName}) sijalla ${ourStanding.rank}/${data.standings.length}: ${ourStanding.gamesPlayed} ottelua, ${ourStanding.wins} voittoa, ${ourStanding.draws} tasapeliä, ${ourStanding.losses} tappiota, maaliero ${ourStanding.goals} (${ourStanding.goalDiff}) ja ${ourStanding.points} pistettä (${ourStanding.pointsPerMatch} p/o).`
    );
  }
  if (data.currentGroups.length > 1) {
    const extraG = data.currentGroups.slice(1).map((g) => {
      const o = g.standings.find((t) => t.isTarget);
      return o ? `${g.groupName}: sija ${o.rank}/${g.standings.length} (${o.gamesPlayed} o, ${o.wins}V-${o.draws}T-${o.losses}H, ${o.points} p)` : g.groupName;
    }).join('; ');
    summarySentences.push(`Kauden aiempi sarjavaihe: ${extraG}.`);
  }
  if (topScorer) {
    const tiedTop = data.skaters.filter((p) => p.points === topScorer.points && topScorer.points > 0);
    summarySentences.push(`Kuluvan kauden pistepörssin kärjessä: ${tiedTop.map((p) => `#${p.number} ${p.name} (${p.goals}+${p.assists}=${p.points})`).join(', ')}.`);
  }
  if (topGoalScorer && topGoalScorer.goals > 0) summarySentences.push(`Paras maalintekijä (${data.league.season}): #${topGoalScorer.number} ${topGoalScorer.name} (${topGoalScorer.goals} m).`);
  if (mainGoalie && mainGoalie.played > 0) summarySentences.push(`Ykkösmaalivahti (${data.league.season}): #${mainGoalie.number} ${mainGoalie.name} (${mainGoalie.played} po, ${mainGoalie.saves} to, T% ${mainGoalie.savePct} %, PM/O ${mainGoalie.gaa}).`);
  if (nextGame) summarySentences.push(`Seuraava ottelu: ${nextGame.dateFi} klo ${nextGame.time} ${nextGame.homeTeam} – ${nextGame.awayTeam} (${nextGame.venue}${nextGame.city ? ', ' + nextGame.city : ''}).`);

  const fmtList = (arr, fn) => arr.map((x, i) => `${i + 1}. ${fn(x)}`).join(', ');
  const bestPeriod = [...an.periods].sort((a, b) => b.diff - a.diff)[0];
  const topVenue = an.venues[0];
  const topOpp = an.opponents[0];
  const bigWin = an.biggestWins[0];
  const bigLoss = an.biggestLosses[0];
  const highScore = an.highestScoring[0];

  const allTimeProse = [
    `Joukkueen ${TN} ${ct.seasonsCount} kauden (${ct.firstSeason}–${ct.latestSeason}) kokonaissaldo: ${ct.gamesPlayed} ottelua, ${ct.wins} voittoa (${ct.winPct} %), ${ct.draws} tasapeliä, ${ct.losses} tappiota, maalit ${ct.goalsFor}–${ct.goalsAgainst} (${ct.goalDiff >= 0 ? '+' : ''}${ct.goalDiff}, keskimäärin ${ct.gfPerGame}–${ct.gaPerGame} / ottelu).`,
    `Pelaajamäärä historiassa: Yhteensä ${ct.totalUniquePeople} yksilöllistä pelaajaa (${ct.uniqueSkaters} kenttäpelaajaa ja ${ct.uniqueGoalies} maalivahtia; keskimäärin ${ct.avgRosterSize} pelaajaa/kausi, suurin rinki ${ct.largestRoster.season}: ${ct.largestRoster.count} pelaajaa, tiivein täysi kausi ${ct.smallestRoster.season}: ${ct.smallestRoster.count} pelaajaa). Yhden kauden joukkueessa pelanneita on ${ct.oneSeasonSkatersCount}. Vastustajia yhteensä ${ct.uniqueOpponents} ja pelihalleja ${ct.uniqueVenues}.`,
    `Eniten otteluita kautta aikain: ${fmtList(rec.mostGames, (p) => `${p.name} (${p.games} o, ${p.seasonsCount} k)`)}. Eniten kausia: ${fmtList(rec.mostSeasons, (p) => `${p.name} (${p.seasonsCount} k)`)}.`,
    `Eniten pisteitä kautta aikain: ${fmtList(rec.mostPoints, (p) => `${p.name} (${p.points} p: ${p.goals}+${p.assists}, ${p.games} o)`)}.`,
    `Eniten maaleja kautta aikain: ${fmtList(rec.mostGoals, (p) => `${p.name} (${p.goals} m, ${p.games} o)`)}.`,
    `Eniten syöttöjä kautta aikain: ${fmtList(rec.mostAssists, (p) => `${p.name} (${p.assists} s, ${p.games} o)`)}.`,
    `Paras pistekeskiarvo (väh. ${rec.minGamesRate} o): ${fmtList(rec.bestPPG, (p) => `${p.name} (${p.pointsPerGame} p/o)`)}. Kovin maalitahti: ${fmtList(rec.bestGPG.slice(0, 3), (p) => `${p.name} (${p.goalsPerGameNum.toFixed(2)} m/o)`)}.`,
    `Eniten jäähyminuutteja: ${fmtList(rec.mostPenaltyMinutes, (p) => `${p.name} (${p.penaltyMinutes} min)`)}. Herrasmiespelaajat (väh. ${rec.minGamesClean} o, pienin RM/o): ${fmtList(rec.cleanestPlayers.slice(0, 3), (p) => `${p.name} (${p.penaltyMinutes} min / ${p.games} o)`)}.`,
    rec.mostHattricks.length ? `Eniten hattutemppuja: ${fmtList(rec.mostHattricks, (p) => `${p.name} (${p.hattricks})`)}. Eniten voittomaaleja: ${fmtList(rec.mostGWG, (p) => `${p.name} (${p.gwg})`)}.` : null,
    `Yhden kauden ennätykset: Pisteet ${fmtList(rec.bestSingleSeasonPoints.slice(0, 3), (p) => `${p.name} ${p.season} (${p.points} p: ${p.goals}+${p.assists})`)}. Maalit ${fmtList(rec.bestSingleSeasonGoals.slice(0, 3), (p) => `${p.name} ${p.season} (${p.goals} m)`)}.`,
    `Maalivahdit kautta aikain: Eniten otteluita ${fmtList(rec.mostGoalieGames.slice(0, 4), (g) => `${g.name} (${g.played} o)`)}. Eniten torjuntoja: ${fmtList(rec.mostSaves.slice(0, 3), (g) => `${g.name} (${g.saves} to, ${g.savePct} %)`)}.${rec.mostShutouts.length ? ` Eniten nollapelejä: ${fmtList(rec.mostShutouts, (g) => `${g.name} (${g.shutouts} np)`)}.` : ''}`,
    `Putket & otteluennätykset: Pisin voittoputki ${an.streaks.longestWin.count} ottelua (${an.streaks.longestWin.range}), pisin tappioton putki ${an.streaks.longestUnbeaten.count} ottelua (${an.streaks.longestUnbeaten.range}), pisin tappioputki ${an.streaks.longestLoss.count} ottelua (${an.streaks.longestLoss.range}). Suurin voitto: ${bigWin ? `${TN} – ${bigWin.opponent} ${bigWin.score} (${bigWin.dateFi}, ${bigWin.season})` : '–'}. Suurin tappio: ${bigLoss ? `${TN} – ${bigLoss.opponent} ${bigLoss.score} (${bigLoss.dateFi}, ${bigLoss.season})` : '–'}. Runsasmaalisin peli: ${highScore ? `${TN} – ${highScore.opponent} ${highScore.score} (${highScore.gf + highScore.ga} maalia, ${highScore.dateFi})` : '–'}.`,
    historicalSeasons.some((s) => s.coaches) ? `Valmennushistoria: ${[...allTime.seasonsSummary].filter((x) => x.note && x.note.includes('Valmennus:')).map((x) => `${x.season}: ${(x.note.match(/Valmennus:\s*([^.]+)/) || [])[1] || ''}`).join(' | ')}.` : null,
    `Pelilliset tunnusluvut: Vahvin erä on ${bestPeriod.name} (maalit ${bestPeriod.gf}–${bestPeriod.ga}, ${bestPeriod.diff >= 0 ? '+' : ''}${bestPeriod.diff}, erävoitto% ${bestPeriod.winPct} %). Kotisaldo ${an.homeRecord.v}V–${an.homeRecord.t}T–${an.homeRecord.h}H (${an.homeRecord.winPct} %), vierassaldo ${an.awayRecord.v}V–${an.awayRecord.t}T–${an.awayRecord.h}H (${an.awayRecord.winPct} %). Yleisin pelihalli: ${topVenue ? `${topVenue.name} (${topVenue.o} o, ${topVenue.v}V–${topVenue.t}T–${topVenue.h}H, ${topVenue.winPct} %)` : '–'}. Yleisin vastustaja: ${topOpp ? `${topOpp.name} (${topOpp.o} o, ${topOpp.v}V–${topOpp.t}T–${topOpp.h}H)` : '–'}. Maalin pelejä (±1): ${an.matchTypes.oneGoalWins} voittoa, ${an.matchTypes.oneGoalLosses} tappiota. 10+ tehdyn maalin otteluita: ${an.matchTypes.tenPlusGames} kpl.`,
  ].filter(Boolean);

  // Render ALL current-season standings tables (1 for SekTa, 2 for FBC 10 Akatemia!)
  const currentStandingsHtml = data.currentGroups.map((g, gi) => {
    const rows = g.standings
      .map((s) => `<tr${s.isTarget ? ' class="sekta"' : ''}><td>${s.rank}.</td><td><b>${esc(s.team)}</b></td><td>${s.gamesPlayed}</td><td>${s.wins}</td><td>${s.draws}</td><td>${s.losses}</td><td>${esc(s.goals)}</td><td class="${s.goalDiffNum > 0 ? 'pos' : s.goalDiffNum < 0 ? 'neg' : ''}">${esc(s.goalDiff)}</td><td class="pts"><b>${s.points}</b></td><td>${esc(s.pointsPerMatch)}</td><td>${s.ppGoals}/${s.pkGoals}</td><td class="fc">${renderFormBadges(s.form)}</td></tr>`)
      .join('\n');
    return `${gi > 0 ? '<div class="sb">' : ''}
      ${gi === 0
        ? `<h2><span>📊 Sarjataulukko – ${esc(g.groupName)} (${esc(data.league.season)})</span><a href="${esc(g.groupUrl)}" target="_blank" rel="noopener" style="font-size:.8rem;font-weight:600">Virallinen lohkosivu ↗</a></h2>`
        : `<h3><span>📊 ${esc(g.categoryName)} – ${esc(g.groupName)} (${esc(data.league.season)})</span> · <a href="${esc(g.groupUrl)}" target="_blank" rel="noopener" style="font-size:.78rem">Lohkosivu ↗</a></h3>`}
      <div class="tw"><table class="t-st"><thead><tr><th>#</th><th>Joukkue</th><th>O</th><th>V</th><th>T</th><th>H</th><th>Maalit</th><th>ME</th><th>P</th><th>P/O</th><th>YV/AV</th><th>Kunto</th></tr></thead><tbody>${rows}</tbody></table></div>
    ${gi > 0 ? '</div>' : ''}`;
  }).join('\n');

  const skaterRows = data.skaters
    .map((p, i) => `<tr><td>${i + 1}.</td><td>#${esc(p.number)}</td><td><b>${esc(p.name)}</b>${p.note ? ` <span class="tag">${esc(p.note)}</span>` : ''}</td><td>${p.games}</td><td>${p.goals}</td><td>${p.assists}</td><td class="pts"><b>${p.points}</b></td><td>${esc(p.pointsPerGame)}</td><td>${p.penaltyMinutes}</td></tr>`)
    .join('\n');

  const goalieRows = data.goalies
    .map((g) => `<tr><td>#${esc(g.number)}</td><td><b>${esc(g.name)}</b></td><td>${g.games}</td><td>${g.played}</td><td><b>${g.saves}</b></td><td>${esc(g.savesPerGame)}</td><td>${g.goalsAgainst}</td><td>${esc(g.gaa)}</td><td class="pts"><b>${g.savePct !== '-' ? g.savePct + ' %' : '–'}</b></td><td>${g.assists}</td><td>${g.penaltyMinutes}</td></tr>`)
    .join('\n');

  const upcomingRows = data.upcomingMatches.length
    ? data.upcomingMatches.map((m) => `<tr><td><b>${esc(m.dateFi)}</b></td><td>${esc(m.time)}</td><td>${m.isHome ? `<b>${esc(m.homeTeam)}</b>` : esc(m.homeTeam)} – ${!m.isHome ? `<b>${esc(m.awayTeam)}</b>` : esc(m.awayTeam)}</td><td>${esc(m.venue)}${m.city ? `, <span class="m">${esc(m.city)}</span>` : ''}</td><td>${m.streamUrl ? `<a href="${esc(m.streamUrl)}" target="_blank" rel="noopener">SalibandyTV</a>` : '–'}</td></tr>`).join('\n')
    : '<tr><td colspan="5" class="m">Ei tulevia otteluita tälle kaudelle.</td></tr>';

  const playedRows = data.playedMatches.length
    ? data.playedMatches.map((m) => `<tr><td>${esc(m.dateFi)}</td><td>${m.isHome ? `<b>${esc(m.homeTeam)}</b>` : esc(m.homeTeam)} – ${!m.isHome ? `<b>${esc(m.awayTeam)}</b>` : esc(m.awayTeam)}</td><td class="pts"><b>${esc(m.score)}</b></td><td>${esc(m.periods || '–')}</td><td><span class="fb ${m.outcome === 'V' ? 'w' : m.outcome === 'H' ? 'l' : 'd'}">${esc(m.outcome)}</span></td><td class="m">${esc(m.venue)}</td></tr>`).join('\n')
    : '<tr><td colspan="6" class="m">Ei pelattuja otteluita vielä.</td></tr>';

  const hasExtras = allTime.allTimeSkaters.some((p) => p.gwg > 0 || p.yv > 0 || p.hattricks > 0);
  const allTimeSkaterRows = allTime.allTimeSkaters
    .map((p) => `<tr><td>${p.rank}.</td><td><b>${esc(p.name)}</b></td><td>${p.seasonsCount}</td><td>${esc(p.activeSpan)}</td><td>${p.games}</td><td>${p.goals}</td><td>${p.assists}</td><td class="pts"><b>${p.points}</b></td><td>${esc(p.pointsPerGame)}</td><td>${p.penaltyMinutes}</td>${hasExtras ? `<td>${p.gwg || '–'}</td><td>${p.yv || '–'}</td><td>${p.hattricks || '–'}</td>` : ''}<td>${esc(p.bestSeason)}</td></tr>`)
    .join('\n');

  const allTimeGoalieRows = allTime.allTimeGoalies
    .map((g) => `<tr><td>${g.rank}.</td><td><b>${esc(g.name)}</b></td><td>${g.seasonsCount}</td><td>${esc(g.activeSpan)}</td><td><b>${g.played}</b></td><td>${g.saves || '–'}</td><td>${g.goalsAgainst || '–'}</td><td class="pts"><b>${g.savePct !== '-' ? g.savePct + ' %' : '–'}</b></td><td>${esc(g.gaa)}</td><td>${g.shutouts || '–'}</td><td>${g.assists || '0'}</td><td>${g.penaltyMinutes || '0'}</td></tr>`)
    .join('\n');

  const seasonsSummaryRows = allTime.seasonsSummary
    .map((s) => `<tr${s.isCurrent ? ' class="sekta"' : ''}><td><b>${esc(s.season)}</b>${s.isCurrent ? ' <span class="tag">LIVE</span>' : ''}</td><td>${esc(s.division)}</td><td>${esc(s.rankText)}</td><td>${s.rosterCount}${s.debutCount ? ` <span class="m">(+${s.debutCount})</span>` : ''}</td><td>${s.gamesPlayed}</td><td>${s.wins}</td><td>${s.draws}</td><td>${s.losses}</td><td>${esc(s.winPct)}</td><td>${esc(s.goals)}</td><td class="${s.goalDiffNum > 0 ? 'pos' : s.goalDiffNum < 0 ? 'neg' : ''}">${esc(s.goalDiff)}</td><td class="pts"><b>${s.leaguePoints ?? '–'}</b></td><td>${s.penaltiesMin ?? '–'}</td><td>${esc(s.topScorer)}</td></tr>`)
    .join('\n');

  const levelRows = an.levels.map((l) => `<tr><td><b>${esc(l.name)}</b></td><td>${l.o}</td><td>${l.v}</td><td>${l.t}</td><td>${l.h}</td><td class="pts"><b>${l.winPct} %</b></td><td>${l.gf}–${l.ga}</td><td class="${l.diff > 0 ? 'pos' : l.diff < 0 ? 'neg' : ''}">${l.diff > 0 ? '+' + l.diff : l.diff}</td><td>${l.gfAvg}</td><td>${l.gaAvg}</td></tr>`).join('');
  const periodRows = an.periods.map((p) => `<tr><td><b>${esc(p.name)}</b></td><td>${p.count}</td><td>${p.gf}–${p.ga}</td><td class="${p.diff > 0 ? 'pos' : p.diff < 0 ? 'neg' : ''}"><b>${p.diff > 0 ? '+' + p.diff : p.diff}</b></td><td>${p.w}</td><td>${p.d}</td><td>${p.l}</td><td class="pts"><b>${p.winPct} %</b></td></tr>`).join('');
  const homeAwayRows = [{ label: 'Kotipelit (K)', ...an.homeRecord }, { label: 'Vieraspelit (V)', ...an.awayRecord }]
    .map((r) => `<tr><td><b>${r.label}</b></td><td>${r.o}</td><td>${r.v}</td><td>${r.t}</td><td>${r.h}</td><td class="pts"><b>${r.winPct} %</b></td><td>${r.gf}–${r.ga}</td><td class="${r.diff > 0 ? 'pos' : r.diff < 0 ? 'neg' : ''}">${r.diff > 0 ? '+' + r.diff : r.diff}</td></tr>`).join('');
  const monthRows = an.months.map((m) => `<tr><td><b>${esc(m.name)}</b></td><td>${m.o}</td><td>${m.v}</td><td>${m.t}</td><td>${m.h}</td><td class="pts"><b>${m.winPct} %</b></td><td>${m.gf}–${m.ga}</td><td>${m.gfAvg}</td></tr>`).join('');
  const wdayRows = an.weekdays.map((w) => `<tr><td><b>${esc(w.name)}</b></td><td>${w.o}</td><td>${w.v}</td><td>${w.t}</td><td>${w.h}</td><td class="pts"><b>${w.winPct} %</b></td><td>${w.gf}–${w.ga}</td></tr>`).join('');
  const matchRecordRows = (arr) => arr.map((m) => `<tr><td>${esc(m.dateFi)}</td><td>${esc(m.season)}</td><td><b>${esc(TN)} – ${esc(m.opponent)}</b></td><td class="pts"><b>${esc(m.score)}</b></td><td>${m.gf - m.ga > 0 ? '+' + (m.gf - m.ga) : m.gf - m.ga}</td><td class="m">${esc(m.venue)}</td></tr>`).join('');
  const oppRows = an.opponents.map((o, i) => `<tr><td>${i + 1}.</td><td><b>${esc(o.name)}</b></td><td>${o.o}</td><td>${o.v}</td><td>${o.t}</td><td>${o.h}</td><td class="pts"><b>${o.winPct} %</b></td><td>${o.gf}–${o.ga}</td><td class="${o.diff > 0 ? 'pos' : o.diff < 0 ? 'neg' : ''}">${o.diff > 0 ? '+' + o.diff : o.diff}</td><td>${esc(o.lastSeason)}</td></tr>`).join('\n');
  const venueRows = an.venues.map((v, i) => `<tr><td>${i + 1}.</td><td><b>${esc(v.name)}</b></td><td>${v.o}</td><td>${v.v}</td><td>${v.t}</td><td>${v.h}</td><td class="pts"><b>${v.winPct} %</b></td><td>${v.gf}–${v.ga}</td><td class="${v.diff > 0 ? 'pos' : v.diff < 0 ? 'neg' : ''}">${v.diff > 0 ? '+' + v.diff : v.diff}</td></tr>`).join('\n');
  const familyRows = allTime.familyClans.length
    ? allTime.familyClans.map((f) => `<tr><td><b>${esc(f.surname)}</b></td><td>${f.players.length}</td><td>${esc(f.players.join(', '))}</td><td>${f.games}</td><td>${f.goals}</td><td>${f.assists}</td><td class="pts"><b>${f.points}</b></td></tr>`).join('')
    : '<tr><td colspan="7" class="m">Ei vielä vähintään kahden pelaajan sukunimipareja arkistossa.</td></tr>';

  // Adaptive milestones club bullets
  const clubBullets = [];
  if (allTime.clubs.games300.length) clubBullets.push(`<li><b>300+ ottelua (${allTime.clubs.games300.length}):</b> ${esc(allTime.clubs.games300.map((p) => `${p.name} (${p.games})`).join(', '))}</li>`);
  if (allTime.clubs.games200.length) clubBullets.push(`<li><b>200+ ottelua (${allTime.clubs.games200.length}):</b> ${esc(allTime.clubs.games200.map((p) => `${p.name} (${p.games})`).join(', '))}</li>`);
  if (allTime.clubs.games100.length) clubBullets.push(`<li><b>100+ ottelua (${allTime.clubs.games100.length} kenttäpel.):</b> ${esc(allTime.clubs.games100.map((p) => `${p.name} (${p.games})`).join(', '))}</li>`);
  else if (allTime.clubs.games50.length) clubBullets.push(`<li><b>50+ ottelua (${allTime.clubs.games50.length}):</b> ${esc(allTime.clubs.games50.map((p) => `${p.name} (${p.games})`).join(', '))}</li>`);
  if (allTime.clubs.points100.length) clubBullets.push(`<li><b>100+ pistettä (${allTime.clubs.points100.length}):</b> ${esc(allTime.clubs.points100.map((p) => `${p.name} (${p.points})`).join(', '))}</li>`);
  else if (allTime.clubs.points50.length) clubBullets.push(`<li><b>50+ pistettä (${allTime.clubs.points50.length}):</b> ${esc(allTime.clubs.points50.map((p) => `${p.name} (${p.points})`).join(', '))}</li>`);
  if (allTime.clubs.nearPoints100.length) clubBullets.push(`<li><b>100 pisteen ovella (80–99 p):</b> ${esc(allTime.clubs.nearPoints100.map((p) => `${p.name} (${p.points} p)`).join(', '))}</li>`);
  if (allTime.clubs.goals50.length) clubBullets.push(`<li><b>50+ maalia (${allTime.clubs.goals50.length}):</b> ${esc(allTime.clubs.goals50.map((p) => `${p.name} (${p.goals})`).join(', '))}</li>`);
  else if (allTime.clubs.goals25.length) clubBullets.push(`<li><b>25+ maalia (${allTime.clubs.goals25.length}):</b> ${esc(allTime.clubs.goals25.map((p) => `${p.name} (${p.goals})`).join(', '))}</li>`);
  if (allTime.clubs.assists50.length) clubBullets.push(`<li><b>50+ syöttöä (${allTime.clubs.assists50.length}):</b> ${esc(allTime.clubs.assists50.map((p) => `${p.name} (${p.assists})`).join(', '))}</li>`);
  else if (allTime.clubs.assists25.length) clubBullets.push(`<li><b>25+ syöttöä (${allTime.clubs.assists25.length}):</b> ${esc(allTime.clubs.assists25.map((p) => `${p.name} (${p.assists})`).join(', '))}</li>`);

  const milestonesSection = an.goalMilestones.length
    ? `<section class="card" id="merkkipaalut">
    <h2>🎯 Seuran merkkipaalumaalit (1. – ${an.goalMilestones[an.goalMilestones.length - 1].goalNumber}. maali)</h2>
    <div class="tw"><table><thead><tr><th>Maali</th><th>Kausi</th><th>Pvm</th><th>Ottelu</th><th>Tulos</th><th>Tekijä (syöttäjä)</th><th>Halli</th></tr></thead><tbody>${an.goalMilestones.map((g) => `<tr><td class="pts"><b>${g.goalNumber}.</b></td><td>${esc(g.season)}</td><td>${esc(g.dateFi)}</td><td>${esc(g.match)}</td><td><b>${esc(g.score)}</b></td><td><b>${esc(g.scorer)}</b></td><td class="m">${esc(g.venue)}</td></tr>`).join('\n')}</tbody></table></div>
  </section>`
    : '';

  const historicalSeasonBlocks = historicalSeasons
    .map((s, idx) => {
      const r = s.totalRecord;
      const top = (s.skaters || [])[0];
      const matches = s.matches || [];
      const winPct = r.gamesPlayed > 0 ? ((r.wins / r.gamesPlayed) * 100).toFixed(1) : '0.0';
      const gfAvg = r.gamesPlayed > 0 ? (r.goalsFor / r.gamesPlayed).toFixed(2) : '0.00';
      const gaAvg = r.gamesPlayed > 0 ? (r.goalsAgainst / r.gamesPlayed).toFixed(2) : '0.00';
      const sPeriods = computePeriodStats(matches);
      const sHome = { o: 0, v: 0, t: 0, h: 0 }, sAway = { o: 0, v: 0, t: 0, h: 0 };
      for (const m of matches) {
        const tgt = m.isHome ? sHome : sAway;
        tgt.o++;
        if (m.outcome === 'V') tgt.v++; else if (m.outcome === 'H') tgt.h++; else tgt.t++;
      }
      const bestWin = [...matches].filter((m) => m.gf > m.ga).sort((a, b) => (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf)[0];
      const worstLoss = [...matches].filter((m) => m.ga > m.gf).sort((a, b) => (b.ga - b.gf) - (a.ga - a.gf) || b.ga - a.ga)[0];
      const debuts = allTime.debutantsBySeason[s.season] || [];
      const rosterN = allTime.rosterSizeBySeason[s.season] || 0;
      const ts = s.teamStats || {};
      const seasonHasExtras = (s.skaters || []).some((p) => p.gwg || p.yv || p.av || p.hattricks);

      const summaryMeta = [
        s.rank ? `Sija ${s.rank}/${s.teamCount}` : null,
        `${r.gamesPlayed} O (${r.wins}V–${r.draws}T–${r.losses}H, ${winPct}%)`,
        `${r.goalsFor}–${r.goalsAgainst}`,
        `${rosterN} pel.`,
        top && top.points > 0 ? `Kärki: ${top.name} ${top.goals}+${top.assists}=${top.points}` : (s.pointsHidden ? 'Pisteet piilotettu (juniorisarja)' : null),
      ].filter(Boolean).join(' · ');

      const statsStrip = [
        `<b>Ottelut:</b> ${r.gamesPlayed} (${r.wins}V–${r.draws}T–${r.losses}H, voitto% ${winPct} %)`,
        `<b>Maalit:</b> ${r.goalsFor}–${r.goalsAgainst} (${r.goalDiff >= 0 ? '+' : ''}${r.goalDiff}, ${gfAvg}–${gaAvg} / o)`,
        `<b>Koti / Vieras:</b> ${sHome.v}V-${sHome.t}T-${sHome.h}H / ${sAway.v}V-${sAway.t}T-${sAway.h}H`,
        sPeriods[0].count ? `<b>Erät (1./2./3.):</b> ${sPeriods[0].gf}–${sPeriods[0].ga} / ${sPeriods[1].gf}–${sPeriods[1].ga} / ${sPeriods[2].gf}–${sPeriods[2].ga}` : null,
        ts.yvGoals !== null && ts.yvGoals !== undefined ? `<b>Erikoistilanteet:</b> YV ${ts.yvGoals}${ts.yvAgainst !== undefined ? ` (pääst. ${ts.yvAgainst})` : ''}, AV ${ts.avGoals || 0}${ts.penShotFor?.attempts ? `, RL ${ts.penShotFor.made}/${ts.penShotFor.attempts}` : ''}` : null,
        ts.penaltiesMin !== undefined ? `<b>Jäähyt:</b> ${ts.penaltiesMin} min${ts.oppPenaltiesMin ? ` (vst ${ts.oppPenaltiesMin} min)` : ''}${ts.zeroPenaltyGames ? `, jäähyttömiä pelejä ${ts.zeroPenaltyGames}` : ''}` : null,
        `<b>Rinki:</b> ${rosterN} pelaajaa${debuts.length ? ` · <b>Debytantit (${debuts.length}):</b> ${esc(debuts.join(', '))}` : ''}`,
        bestWin ? `<b>Suurin voitto:</b> vs ${esc(bestWin.opponent)} ${bestWin.score}` : null,
        worstLoss ? `<b>Suurin tappio:</b> vs ${esc(worstLoss.opponent)} ${worstLoss.score}` : null,
      ].filter(Boolean).join(' · ');

      const renderStandTable = (title, teams) => `<div class="sb"><h3>${esc(title)}</h3><div class="tw"><table class="t-st2"><thead><tr><th>#</th><th>Joukkue</th><th>O</th><th>V</th><th>T</th><th>H</th><th>Maalit</th><th>ME</th><th>P</th></tr></thead><tbody>${teams.map((t) => `<tr${t.isTarget || t.isSekta ? ' class="sekta"' : ''}><td>${t.rank}.</td><td><b>${esc(t.team)}</b></td><td>${t.gamesPlayed}</td><td>${t.wins}</td><td>${t.draws}</td><td>${t.losses}</td><td>${t.goalsFor}–${t.goalsAgainst}</td><td class="${t.goalDiffNum > 0 ? 'pos' : t.goalDiffNum < 0 ? 'neg' : ''}">${esc(t.goalDiff)}</td><td class="pts"><b>${t.points}</b></td></tr>`).join('')}</tbody></table></div></div>`;

      const standingsHtml = [
        s.standings && s.standings.length ? renderStandTable(`Sarjataulukko (${s.division})`, s.standings) : '',
        ...(s.extraStandings || []).map((es) => renderStandTable(`Sarjataulukko (${es.title})`, es.teams)),
      ].join('');

      const skatersHtml = s.skaters && s.skaters.length
        ? `<div class="sb"><h3>Pelaajatilastot ${esc(s.season)} (${s.skaters.length} kenttäpelaajaa${s.pointsHidden ? ' – Salibandyliitto ei julkaise juniorien pistepörssiä' : ''})</h3><div class="tw"><table class="t-sk2"><thead><tr><th>#</th><th>Pelaaja</th><th>O</th><th>M</th><th>S</th><th>P</th><th>P/O</th><th>RM</th>${seasonHasExtras ? '<th>VM</th><th>YV</th><th>AV</th><th>H</th>' : ''}</tr></thead><tbody>${s.skaters.map((p, i) => `<tr><td>${i + 1}.</td><td><b>${esc(p.name)}</b></td><td>${p.games}</td><td>${s.pointsHidden ? '–' : p.goals}</td><td>${s.pointsHidden ? '–' : p.assists}</td><td class="pts"><b>${s.pointsHidden ? '–' : p.points}</b></td><td>${s.pointsHidden ? '–' : esc(p.pointsPerGame)}</td><td>${s.pointsHidden ? '–' : p.penaltyMinutes}</td>${seasonHasExtras ? `<td>${p.gwg || '–'}</td><td>${p.yv || '–'}</td><td>${p.av || '–'}</td><td>${p.hattricks || '–'}</td>` : ''}</tr>`).join('')}</tbody></table></div></div>`
        : '';

      const goaliesHtml = s.goalies && s.goalies.length
        ? `<div class="sb"><h3>Maalivahdit ${esc(s.season)}</h3><div class="tw"><table class="t-gv2"><thead><tr><th>Maalivahti</th><th>PO</th><th>To</th><th>PM</th><th>T%</th><th>PM/O</th><th>NP</th><th>S</th></tr></thead><tbody>${s.goalies.map((g) => `<tr><td><b>${esc(g.name)}</b></td><td>${g.played}</td><td>${g.saves || '–'}</td><td>${g.goalsAgainst || '–'}</td><td class="pts"><b>${g.savePct !== '-' ? g.savePct + ' %' : '–'}</b></td><td>${esc(g.gaa)}</td><td>${g.shutouts || '–'}</td><td>${g.assists || 0}</td></tr>`).join('')}</tbody></table></div></div>`
        : '';

      const matchesHtml = matches.length
        ? `<div class="sb"><h3>Kauden ottelut ${esc(s.season)} (${matches.length} kpl)</h3><div class="tw"><table class="t-mh"><thead><tr><th>Pvm</th><th>Sarja</th><th>K/V</th><th>Vastustaja</th><th>Tulos</th><th>Erät</th><th>V/T/H</th><th>Halli</th></tr></thead><tbody>${matches.map((m) => `<tr><td>${esc(m.dateFi)}</td><td>${esc(m.level)}</td><td>${m.isHome ? 'K' : 'V'}</td><td><b>${esc(m.opponent)}</b></td><td class="pts"><b>${esc(m.score)}</b></td><td>${esc(m.periodsText || '–')}</td><td><span class="fb ${m.outcome === 'V' ? 'w' : m.outcome === 'H' ? 'l' : 'd'}">${m.outcome}</span></td><td>${esc(m.venue)}</td></tr>`).join('')}</tbody></table></div></div>`
        : '';

      const noteHtml = s.note ? `<p class="sn">${esc(s.note)}${s.groupUrl ? ` <a href="${esc(s.groupUrl)}" target="_blank" rel="noopener">Tulospalvelu ↗</a>` : ''}</p>` : '';

      return `<details class="sa" id="kausi-${esc(s.season)}"${idx === 0 ? ' open' : ''}>
<summary><span class="st">Kausi ${esc(s.season)} – ${esc(s.division)}</span><span class="sm">${esc(summaryMeta)}</span></summary>
<div class="sbody">${noteHtml}<div class="sstrip">${statsStrip}</div>${standingsHtml}${skatersHtml}${goaliesHtml}${matchesHtml}</div>
</details>`;
    })
    .join('\n');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SportsTeam',
    name: preset.clubFull,
    sport: 'Floorball',
    location: { '@type': 'Place', name: `${data.team.city}, Finland` },
    url: data.league.teamUrl,
    description: `${summarySentences.join(' ')} ${allTimeProse.slice(0, 5).join(' ')}`,
  };

  const leadGames = rec.mostGames[0], leadPts = rec.mostPoints[0], leadGoals = rec.mostGoals[0];
  const leadAssists = rec.mostAssists[0], leadPim = rec.mostPenaltyMinutes[0], leadSaves = rec.mostSaves[0];
  const sp = an.specialTotals;
  const spanYears = `${ct.firstSeason.slice(0, 4)}–${ct.latestSeason.slice(-4)}`;

  return `<!DOCTYPE html>
<html lang="fi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(TN)} – Sarjatilanne, Pistepörssi &amp; ${ct.seasonsCount} kauden tilastoarkisto (${esc(spanYears)})</title>
<meta name="description" content="${esc(summarySentences[0] || '')} ${esc(allTimeProse[0] || '')}">
<meta name="robots" content="index,follow">
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
<style>
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;background:#0b1120;color:#f1f5f9;line-height:1.48}
a{color:#60a5fa;text-decoration:none}a:hover{text-decoration:underline}
.topbar{background:#0f172a;border-bottom:1px solid #1e293b;padding:10px 16px;position:sticky;top:0;z-index:20}
.topbar-inner{max-width:1180px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.brand{font-weight:800;font-size:1rem;color:#fff}
.nav-links{display:flex;gap:8px;flex-wrap:wrap}
.nav-btn{display:inline-flex;align-items:center;gap:5px;padding:6px 12px;border-radius:8px;font-size:.83rem;font-weight:700;border:1px solid #334155;background:#1e293b;color:#e2e8f0}
.nav-btn:hover{background:#334155;text-decoration:none}
.nav-btn.primary{background:#2563eb;border-color:#3b82f6;color:#fff}
.container{max-width:1180px;margin:0 auto;padding:16px 14px 48px}
.hero{background:linear-gradient(135deg,rgba(124,58,237,.22),rgba(37,99,235,.16));border:1px solid rgba(139,92,246,.35);border-radius:14px;padding:15px 18px;margin-bottom:14px}
.hero h1{margin:0 0 6px;font-size:1.36rem;line-height:1.25;color:#fff}
.hero-meta{font-size:.83rem;color:#cbd5e1;margin-bottom:8px}
.summary-text{margin:0;font-size:.89rem;color:#e2e8f0}
.kpi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:9px;margin-bottom:14px}
@media(max-width:600px){.kpi-grid{grid-template-columns:repeat(2,1fr)}}
.kpi-card{background:#0f172a;border:1px solid #1e293b;border-radius:11px;padding:10px 12px}
.kpi-card.gold{border-color:rgba(251,191,36,.38);background:linear-gradient(180deg,rgba(251,191,36,.08),#0f172a)}
.kpi-label{font-size:.7rem;text-transform:uppercase;letter-spacing:.04em;color:#94a3b8;font-weight:700}
.kpi-val{font-size:1.1rem;font-weight:800;color:#fff;margin-top:2px}
.kpi-sub{font-size:.75rem;color:#94a3b8;margin-top:2px}
.jump-nav{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}
.jump-nav a{padding:5px 10px;border-radius:999px;background:#1e293b;border:1px solid #334155;color:#cbd5e1;font-size:.79rem;font-weight:600}
.jump-nav a:hover{background:#334155;color:#fff;text-decoration:none}
.jump-nav a.ac{background:rgba(124,58,237,.25);border-color:rgba(167,139,250,.45);color:#ede9fe}
section.card{background:#0f172a;border:1px solid #1e293b;border-radius:14px;padding:14px;margin-bottom:15px;scroll-margin-top:68px}
section.card h2{margin:0 0 10px;font-size:1.08rem;color:#fff;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.prose{background:#0b1222;border:1px solid #1e293b;border-radius:10px;padding:11px 13px;margin:0 0 12px;font-size:.84rem;color:#cbd5e1}
.prose p{margin:0 0 5px}.prose p:last-child{margin-bottom:0}
.grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:10px}
@media(max-width:760px){.grid2{grid-template-columns:minmax(0,1fr)}}
.box{background:#0b1222;border:1px solid #1e293b;border-radius:10px;padding:11px 13px;min-width:0}
.box h3{margin:0 0 8px;font-size:.9rem;color:#e2e8f0}
.box ul{margin:0;padding-left:18px;font-size:.83rem;color:#cbd5e1}
.box li{margin-bottom:4px}
.tw{overflow-x:auto;-webkit-overflow-scrolling:touch}
table{width:100%;border-collapse:collapse;font-size:.83rem}
th,td{padding:5px 8px;border-bottom:1px solid #1e293b;text-align:left;white-space:nowrap;font-variant-numeric:tabular-nums}
th{color:#94a3b8;font-size:.72rem;text-transform:uppercase;letter-spacing:.03em;background:#0b1222}
tbody tr:hover{background:rgba(148,163,184,.06)}
tr.sekta{background:rgba(168,85,247,.18)!important;outline:1px solid rgba(192,132,252,.45)}
tr.sekta td{color:#fff}
.pts{color:#fbbf24}.pos{color:#34d399}.neg{color:#f87171}.m{color:#94a3b8}
.t-st th:nth-child(1),.t-st td:nth-child(1),.t-st th:nth-child(n+3):nth-child(-n+11),.t-st td:nth-child(n+3):nth-child(-n+11),
.t-st2 th:nth-child(1),.t-st2 td:nth-child(1),.t-st2 th:nth-child(n+3),.t-st2 td:nth-child(n+3),
.t-sk th:nth-child(1),.t-sk td:nth-child(1),.t-sk th:nth-child(2),.t-sk td:nth-child(2),.t-sk th:nth-child(n+4),.t-sk td:nth-child(n+4),
.t-sk2 th:nth-child(1),.t-sk2 td:nth-child(1),.t-sk2 th:nth-child(n+3),.t-sk2 td:nth-child(n+3),
.t-gv th:nth-child(1),.t-gv td:nth-child(1),.t-gv th:nth-child(n+3),.t-gv td:nth-child(n+3),
.t-gv2 th:nth-child(n+2),.t-gv2 td:nth-child(n+2),
.t-mar th:nth-child(1),.t-mar td:nth-child(1),.t-mar th:nth-child(n+3):nth-child(-n+${hasExtras ? 13 : 10}),.t-mar td:nth-child(n+3):nth-child(-n+${hasExtras ? 13 : 10}),
.t-sea th:nth-child(n+3):nth-child(-n+13),.t-sea td:nth-child(n+3):nth-child(-n+13),
.t-num th:nth-child(n+2),.t-num td:nth-child(n+2),
.t-h2h th:nth-child(1),.t-h2h td:nth-child(1),.t-h2h th:nth-child(n+3),.t-h2h td:nth-child(n+3){text-align:right}
.fc{display:flex;gap:3px;align-items:center}
.fb{display:inline-flex;align-items:center;justify-content:center;width:19px;height:19px;border-radius:4px;font-size:.71rem;font-weight:800}
.fb.w{background:rgba(16,185,129,.22);color:#34d399;border:1px solid rgba(16,185,129,.4)}
.fb.l{background:rgba(239,68,68,.22);color:#f87171;border:1px solid rgba(239,68,68,.4)}
.fb.d{background:rgba(245,158,11,.22);color:#fbbf24;border:1px solid rgba(245,158,11,.4)}
.tag{display:inline-block;margin-left:4px;padding:1px 5px;border-radius:4px;font-size:.69rem;background:#1e293b;color:#93c5fd;border:1px solid #334155}
details.sa{background:#0b1222;border:1px solid #1e293b;border-radius:10px;margin-bottom:8px;overflow:hidden;scroll-margin-top:68px}
details.sa[open]{border-color:#334155}
details.sa summary{cursor:pointer;padding:9px 12px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:.86rem;list-style:none}
details.sa summary::-webkit-details-marker{display:none}
details.sa summary:hover{background:rgba(148,163,184,.07)}
.st{font-weight:800;color:#fff}.sm{font-size:.79rem;color:#94a3b8}
.sbody{padding:0 12px 12px;border-top:1px solid #1e293b}
.sn{font-size:.82rem;color:#cbd5e1;margin:8px 0}
.sstrip{background:#0f172a;border:1px solid #1e293b;border-radius:8px;padding:9px 11px;margin:8px 0 4px;font-size:.8rem;color:#cbd5e1;line-height:1.55}
.sb{margin-top:10px}.sb h3{margin:0 0 5px;font-size:.88rem;color:#e2e8f0}
footer{margin-top:20px;padding-top:12px;border-top:1px solid #1e293b;font-size:.79rem;color:#94a3b8;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px}
</style>
</head>
<body>
<header class="topbar">
  <div class="topbar-inner">
    <div class="brand">🏆 ${esc(TN)} – Sarjatilanne &amp; ${ct.seasonsCount} kauden tilastoarkisto (${esc(spanYears)})</div>
    <nav class="nav-links" aria-label="Päänavigaatio">
      <a class="nav-btn primary" href="${esc(backHref)}">${esc(backLabel)}</a>
      ${siblingHref && siblingLabel ? `<a class="nav-btn" href="${esc(siblingHref)}">🏒 ${esc(siblingLabel)}</a>` : ''}
      ${altSiteHref && altSiteLabel ? `<a class="nav-btn" href="${esc(altSiteHref)}">${esc(altSiteLabel)}</a>` : ''}
      <a class="nav-btn" href="${esc(data.league.teamUrl)}" target="_blank" rel="noopener">Tulospalvelu ↗</a>
    </nav>
  </div>
</header>

<main class="container">
  <article class="hero">
    <h1>${esc(TN)} – Kausi ${esc(data.league.season)} &amp; Tilastohistoria (${esc(spanYears)})</h1>
    <div class="hero-meta">
      Kuluva kausi: <b>${esc(data.league.combinedDivisionLabel)}</b> ·
      Arkisto: <b>${ct.seasonsCount} kautta · ${ct.gamesPlayed} ottelua · ${ct.goalsFor} maalia · ${ct.totalUniquePeople} pelaajaa</b> ·
      Päivitetty: <time datetime="${esc(data.updated.iso)}"><b>${esc(data.updated.display)}</b></time>
      (päivittyy automaattisesti 2 h pelien jälkeen &amp; su klo 19, 100 % staattinen HTML)
    </div>
    <p class="summary-text">${esc(summarySentences.join(' '))}</p>
  </article>

  <div class="kpi-grid">
    <div class="kpi-card"><div class="kpi-label">Sarjasijoitus (${esc(data.league.groupName)})</div><div class="kpi-val">${ourStanding ? `${ourStanding.rank}. / ${data.standings.length}` : '–'}</div><div class="kpi-sub">${ourStanding ? `${ourStanding.points} pistettä (${ourStanding.pointsPerMatch} p/o)` : ''}</div></div>
    <div class="kpi-card"><div class="kpi-label">Kauden kokonaissaldo</div><div class="kpi-val">${allTime.seasonsSummary[0].wins}V – ${allTime.seasonsSummary[0].draws}T – ${allTime.seasonsSummary[0].losses}H</div><div class="kpi-sub">Maalit ${allTime.seasonsSummary[0].goals} (${allTime.seasonsSummary[0].goalDiff})</div></div>
    <div class="kpi-card"><div class="kpi-label">Kauden pistepörssin kärki</div><div class="kpi-val">${topScorer ? `#${esc(topScorer.number)} ${esc(topScorer.name)}` : '–'}</div><div class="kpi-sub">${topScorer ? `${topScorer.goals}+${topScorer.assists} = ${topScorer.points} p (${topScorer.games} o)` : ''}</div></div>
    <div class="kpi-card"><div class="kpi-label">Seuraava ottelu</div><div class="kpi-val">${nextGame ? esc(nextGame.opponent) : 'Kausi päättynyt'}</div><div class="kpi-sub">${nextGame ? `${esc(nextGame.dateFi)} klo ${esc(nextGame.time)} · ${esc(nextGame.venue)}` : ''}</div></div>
  </div>

  <nav class="jump-nav" aria-label="Sivun osiot">
    <a href="#sarjataulukko">📊 Sarjataulukko</a>
    <a href="#tulevat-pelit">📅 Tulevat (${data.upcomingMatches.length})</a>
    <a href="#pisteporssi">🏒 Kauden pistepörssi</a>
    <a href="#maalivahdit">🧤 Maalivahdit</a>
    <a href="#pelatut-pelit">✅ Pelatut (${data.playedMatches.length})</a>
    <a class="ac" href="#kaikkien-aikojen">🏅 Ennätykset</a>
    <a class="ac" href="#erikoistilastot">💡 Erikoistilastot &amp; Kerhot</a>
    <a class="ac" href="#maraton-pelaajat">👑 Maraton (${allTime.allTimeSkaters.length})</a>
    <a class="ac" href="#maraton-maalivahdit">🛡️ MV kautta aikain</a>
    <a class="ac" href="#vastustajat">⚔️ Vastustajat (${an.opponents.length})</a>
    <a class="ac" href="#hallit">🏟️ Hallit (${an.venues.length})</a>
    ${an.goalMilestones.length ? '<a class="ac" href="#merkkipaalut">🎯 Merkkipaalut</a>' : ''}
    <a class="ac" href="#kausihistoria">📜 ${ct.seasonsCount} kautta</a>
    ${historicalSeasons.length ? '<a class="ac" href="#kaudet-arkisto">📂 Kaudet &amp; ottelut</a>' : ''}
  </nav>

  <section class="card" id="sarjataulukko">
    ${currentStandingsHtml}
  </section>

  <section class="card" id="tulevat-pelit">
    <h2>📅 Tulevat ottelut (${data.upcomingMatches.length} kpl)</h2>
    <div class="tw"><table><thead><tr><th>Päivämäärä</th><th>Klo</th><th>Ottelu</th><th>Halli / Paikkakunta</th><th>Lähetys</th></tr></thead><tbody>${upcomingRows}</tbody></table></div>
  </section>

  <section class="card" id="pisteporssi">
    <h2>🏒 ${esc(TN)} – kenttäpelaajien pistepörssi (${esc(data.league.season)}${data.currentGroups.length > 1 ? ', kaikki kauden sarjat yht.' : ''})</h2>
    <div class="tw"><table class="t-sk"><thead><tr><th>#</th><th>Nro</th><th>Pelaaja</th><th>O</th><th>M</th><th>S</th><th>P</th><th>P/O</th><th>RM</th></tr></thead><tbody>${skaterRows}</tbody></table></div>
  </section>

  <section class="card" id="maalivahdit">
    <h2>🧤 Maalivahdit (${esc(data.league.season)})</h2>
    <div class="tw"><table class="t-gv"><thead><tr><th>Nro</th><th>Maalivahti</th><th>O</th><th>PO</th><th>To</th><th>T/O</th><th>PM</th><th>PM/O</th><th>T%</th><th>S</th><th>RM</th></tr></thead><tbody>${goalieRows}</tbody></table></div>
  </section>

  <section class="card" id="pelatut-pelit">
    <h2>✅ Pelatut ottelut (${esc(data.league.season)}, ${data.playedMatches.length} kpl, uusin ensin)</h2>
    <div class="tw"><table><thead><tr><th>Päivämäärä</th><th>Ottelu</th><th>Tulos</th><th>Erät</th><th>Tulos</th><th>Halli</th></tr></thead><tbody>${playedRows}</tbody></table></div>
  </section>

  <section class="card" id="kaikkien-aikojen">
    <h2>🏅 ${esc(TN)} – kaikkien aikojen ennätykset (${esc(ct.firstSeason)}–${esc(ct.latestSeason)}, ${ct.seasonsCount} kautta)</h2>
    <div class="kpi-grid">
      <div class="kpi-card gold"><div class="kpi-label">Eniten otteluita</div><div class="kpi-val">${leadGames ? esc(leadGames.name) : '–'}</div><div class="kpi-sub">${leadGames ? `${leadGames.games} o (${leadGames.seasonsCount} k)` : ''}</div></div>
      <div class="kpi-card gold"><div class="kpi-label">Eniten pisteitä</div><div class="kpi-val">${leadPts ? esc(leadPts.name) : '–'}</div><div class="kpi-sub">${leadPts ? `${leadPts.points} p (${leadPts.goals}+${leadPts.assists})` : ''}</div></div>
      <div class="kpi-card gold"><div class="kpi-label">Eniten maaleja</div><div class="kpi-val">${leadGoals ? esc(leadGoals.name) : '–'}</div><div class="kpi-sub">${leadGoals ? `${leadGoals.goals} maalia (${leadGoals.games} o)` : ''}</div></div>
      <div class="kpi-card gold"><div class="kpi-label">Eniten syöttöjä</div><div class="kpi-val">${leadAssists ? esc(leadAssists.name) : '–'}</div><div class="kpi-sub">${leadAssists ? `${leadAssists.assists} syöttöä (${leadAssists.games} o)` : ''}</div></div>
      <div class="kpi-card gold"><div class="kpi-label">Eniten jäähyminuutteja</div><div class="kpi-val">${leadPim ? esc(leadPim.name) : '–'}</div><div class="kpi-sub">${leadPim ? `${leadPim.penaltyMinutes} min (${leadPim.games} o)` : ''}</div></div>
      <div class="kpi-card gold"><div class="kpi-label">Eniten torjuntoja</div><div class="kpi-val">${leadSaves ? esc(leadSaves.name) : '–'}</div><div class="kpi-sub">${leadSaves ? `${leadSaves.saves} to (T% ${leadSaves.savePct} %)` : ''}</div></div>
    </div>
    <div class="prose">${allTimeProse.map((s) => `<p>${esc(s)}</p>`).join('\n')}</div>
  </section>

  <section class="card" id="erikoistilastot">
    <h2>💡 Erikoistilastot, Kunniakerhot &amp; Joukkueanalytiikka (${esc(spanYears)})</h2>
    <div class="kpi-grid">
      <div class="kpi-card"><div class="kpi-label">Pelaajia historiassa</div><div class="kpi-val">${ct.totalUniquePeople} hlö</div><div class="kpi-sub">${ct.uniqueSkaters} kenttäpel. · ${ct.uniqueGoalies} MV · ka. ${ct.avgRosterSize}/kausi</div></div>
      <div class="kpi-card"><div class="kpi-label">Vastustajia &amp; Halleja</div><div class="kpi-val">${ct.uniqueOpponents} / ${ct.uniqueVenues}</div><div class="kpi-sub">${ct.totalMatchesArchived} arkistoitua ottelua</div></div>
      <div class="kpi-card"><div class="kpi-label">Pisin voittoputki</div><div class="kpi-val">${an.streaks.longestWin.count} ottelua</div><div class="kpi-sub">${esc(an.streaks.longestWin.range || '–')}</div></div>
      <div class="kpi-card"><div class="kpi-label">Pisin tappioton putki</div><div class="kpi-val">${an.streaks.longestUnbeaten.count} ottelua</div><div class="kpi-sub">${esc(an.streaks.longestUnbeaten.range || '–')}</div></div>
      <div class="kpi-card"><div class="kpi-label">Maalin pelit (±1)</div><div class="kpi-val">${an.matchTypes.oneGoalWins}V – ${an.matchTypes.oneGoalLosses}H</div><div class="kpi-sub">Murskavoitot (≥+5): ${an.matchTypes.blowoutWins} · 10+ m: ${an.matchTypes.tenPlusGames}</div></div>
      <div class="kpi-card"><div class="kpi-label">Erikoistilanteet</div><div class="kpi-val">YV ${sp.yvGoals} · AV ${sp.avGoals}</div><div class="kpi-sub">${sp.penShotAtt ? `RL ${sp.penShotMade}/${sp.penShotAtt} · ` : ''}Jäähyt ${sp.penaltiesMin} min${sp.oppPenaltiesMin ? ` (vst ${sp.oppPenaltiesMin})` : ''}</div></div>
    </div>

    <div class="grid2">
      <div class="box">
        <h3>🏛️ Kunniakerhot &amp; Rajapyykit</h3>
        <ul>${clubBullets.join('\n') || '<li>Rajapyykkitilastot kertyvät kausien edetessä.</li>'}</ul>
      </div>

      <div class="box">
        <h3>👑 Sisäisten pörssien voittajat &amp; Uskollisimmat</h3>
        <ul>
          ${rec.pointsChampions.length ? `<li><b>Pistepörssin voitot (${historicalSeasons.length} päättynyttä kautta):</b> ${esc(rec.pointsChampions.map((x) => `${x.name} (${x.titles}×)`).join(', '))}</li>` : ''}
          ${rec.goalChampions.length ? `<li><b>Maalipörssin voitot (${historicalSeasons.length} päättynyttä kautta):</b> ${esc(rec.goalChampions.map((x) => `${x.name} (${x.titles}×)`).join(', '))}</li>` : ''}
          <li><b>Uskollisimmat (eniten kausia):</b> ${esc(rec.mostSeasons.map((p) => `${p.name} (${p.seasonsCount}/${ct.seasonsCount})`).join(', '))}</li>
          <li><b>Kauden ${esc(data.league.season)} debytantit (${(allTime.debutantsBySeason[data.league.season] || []).length}):</b> ${esc((allTime.debutantsBySeason[data.league.season] || []).join(', ') || '–')}</li>
          ${rec.bestOneSeasonWonders.length ? `<li><b>Yhden kauden tähdenlennot (${ct.oneSeasonSkatersCount} pel., top 4):</b> ${esc(rec.bestOneSeasonWonders.slice(0, 4).map((p) => `${p.name} (${p.points} p, ${p.activeSpan})`).join(', '))}</li>` : ''}
        </ul>
      </div>

      <div class="box">
        <h3>🎯 Sniperit vs. 🪄 Pelintekijät (väh. ${rec.minPtsProfile} pistettä)</h3>
        <ul>
          <li><b>Puhtaimmat maalintekijät (M/P %):</b> ${esc(rec.purestSnipers.map((p) => `${p.name} (${p.goalSharePct.toFixed(0)} % · ${p.goals}/${p.points})`).join(', ') || '–')}</li>
          <li><b>Puhtaimmat pelintekijät (S/P %):</b> ${esc(rec.purestPlaymakers.map((p) => `${p.name} (${p.assistSharePct.toFixed(0)} % · ${p.assists}/${p.points})`).join(', ') || '–')}</li>
          <li><b>Kovin maalitahti (M/O, väh. ${rec.minGamesRate} o):</b> ${esc(rec.bestGPG.map((p) => `${p.name} (${p.goalsPerGameNum.toFixed(2)})`).join(', ') || '–')}</li>
          <li><b>Kovin syöttötahti (S/O, väh. ${rec.minGamesRate} o):</b> ${esc(rec.bestAPG.map((p) => `${p.name} (${p.assistsPerGameNum.toFixed(2)})`).join(', ') || '–')}</li>
        </ul>
      </div>

      <div class="box">
        <h3>🤝 Herrasmiehet &amp; 🔥 Jäähykuninkaat</h3>
        <ul>
          <li><b>Vähiten jäähyjä/ottelu (väh. ${rec.minGamesClean} o):</b> ${esc(rec.cleanestPlayers.map((p) => `${p.name} (${p.pimPerGameNum.toFixed(2)} min/o · ${p.penaltyMinutes}m/${p.games}o)`).join(', ') || '–')}</li>
          <li><b>Eniten pelejä 0 jäähyminuutilla:</b> ${esc(rec.zeroPimMostGames.map((p) => `${p.name} (${p.games} o)`).join(', ') || '–')}</li>
          <li><b>Jäähyherkimmät (RM/O, väh. ${rec.minGamesRate} o):</b> ${esc(rec.highestPimRate.map((p) => `${p.name} (${p.pimPerGameNum.toFixed(2)} min/o · ${p.penaltyMinutes}m)`).join(', ') || '–')}</li>
          ${sp.zeroPenaltyGames ? `<li><b>Jäähyttömät ottelut:</b> ${sp.zeroPenaltyGames} ottelua täysin ilman jäähyjä (${sp.sektaZeroPenaltyGames} peliä ${esc(TN)} ilman jäähyjä)</li>` : ''}
        </ul>
      </div>
    </div>

    <div class="grid2">
      <div class="box">
        <h3>📊 Sarjatasojakauma (${esc(spanYears)})</h3>
        <div class="tw"><table class="t-num"><thead><tr><th>Sarjataso</th><th>O</th><th>V</th><th>T</th><th>H</th><th>V%</th><th>Maalit</th><th>ME</th><th>M+/O</th><th>M-/O</th></tr></thead><tbody>${levelRows}</tbody></table></div>
      </div>

      <div class="box">
        <h3>⏱️ Eräkohtainen tilasto &amp; Koti/Vieras</h3>
        <div class="tw"><table class="t-num"><thead><tr><th>Erä</th><th>O</th><th>Maalit</th><th>ME</th><th>V</th><th>T</th><th>H</th><th>V%</th></tr></thead><tbody>${periodRows}</tbody></table></div>
        <div class="tw" style="margin-top:8px"><table class="t-num"><thead><tr><th>Sijainti</th><th>O</th><th>V</th><th>T</th><th>H</th><th>V%</th><th>Maalit</th><th>ME</th></tr></thead><tbody>${homeAwayRows}</tbody></table></div>
      </div>

      <div class="box">
        <h3>📅 Kuukausi- &amp; Viikonpäivätilasto</h3>
        <div class="tw"><table class="t-num"><thead><tr><th>Kuukausi</th><th>O</th><th>V</th><th>T</th><th>H</th><th>V%</th><th>Maalit</th><th>M+/O</th></tr></thead><tbody>${monthRows}</tbody></table></div>
        <div class="tw" style="margin-top:8px"><table class="t-num"><thead><tr><th>Viikonpäivä</th><th>O</th><th>V</th><th>T</th><th>H</th><th>V%</th><th>Maalit</th></tr></thead><tbody>${wdayRows}</tbody></table></div>
      </div>

      <div class="box">
        <h3>👨‍👩‍👦 Sukunimipörssi (väh. 2 pelaajaa)</h3>
        <div class="tw"><table class="t-num"><thead><tr><th>Sukunimi</th><th>Hlö</th><th>Pelaajat</th><th>O</th><th>M</th><th>S</th><th>P</th></tr></thead><tbody>${familyRows}</tbody></table></div>
      </div>
    </div>

    <div class="grid2">
      <div class="box">
        <h3>🚀 Suurimmat voitot kautta aikain</h3>
        <div class="tw"><table><thead><tr><th>Pvm</th><th>Kausi</th><th>Ottelu</th><th>Tulos</th><th>Ero</th><th>Halli</th></tr></thead><tbody>${matchRecordRows(an.biggestWins)}</tbody></table></div>
      </div>
      <div class="box">
        <h3>💥 Runsasmaalisimmat &amp; Suurimmat tappiot</h3>
        <div class="tw"><table><thead><tr><th>Pvm</th><th>Kausi</th><th>Runsasmaalisimmat</th><th>Tulos</th><th>Ero</th><th>Halli</th></tr></thead><tbody>${matchRecordRows(an.highestScoring.slice(0, 4))}</tbody></table></div>
        <div class="tw" style="margin-top:8px"><table><thead><tr><th>Pvm</th><th>Kausi</th><th>Suurimmat tappiot</th><th>Tulos</th><th>Ero</th><th>Halli</th></tr></thead><tbody>${matchRecordRows(an.biggestLosses.slice(0, 4))}</tbody></table></div>
      </div>
    </div>
  </section>

  <section class="card" id="maraton-pelaajat">
    <h2>👑 Kaikkien aikojen kenttäpelaajat – Maratontaulukko (${esc(spanYears)}, ${allTime.allTimeSkaters.length} pelaajaa)</h2>
    <div class="tw"><table class="t-mar"><thead><tr><th>#</th><th>Pelaaja</th><th>K</th><th>Vuodet</th><th>O</th><th>M</th><th>S</th><th>P</th><th>P/O</th><th>RM</th>${hasExtras ? '<th>VM</th><th>YV</th><th>H</th>' : ''}<th>Paras kausi</th></tr></thead><tbody>${allTimeSkaterRows}</tbody></table></div>
  </section>

  <section class="card" id="maraton-maalivahdit">
    <h2>🛡️ Kaikkien aikojen maalivahdit (${esc(spanYears)}, ${allTime.allTimeGoalies.length} maalivahtia)</h2>
    <p class="sn" style="margin-top:0">Torjuntaprosentti (T%) ja PM/O on laskettu tilastoiduilta otteluilta.</p>
    <div class="tw"><table class="t-mar"><thead><tr><th>#</th><th>Maalivahti</th><th>K</th><th>Vuodet</th><th>PO</th><th>To</th><th>PM</th><th>T%</th><th>PM/O</th><th>NP</th><th>S</th><th>RM</th></tr></thead><tbody>${allTimeGoalieRows}</tbody></table></div>
  </section>

  <section class="card" id="vastustajat">
    <h2>⚔️ Kaikkien aikojen vastustajatilasto – Head-to-Head (${an.opponents.length} vastustajaa, ${esc(spanYears)})</h2>
    <div class="tw"><table class="t-h2h"><thead><tr><th>#</th><th>Vastustaja</th><th>O</th><th>V</th><th>T</th><th>H</th><th>V%</th><th>Maalit</th><th>ME</th><th>Viimeisin</th></tr></thead><tbody>${oppRows}</tbody></table></div>
  </section>

  <section class="card" id="hallit">
    <h2>🏟️ Kaikkien aikojen hallitilasto (${an.venues.length} pelipaikkaa, ${esc(spanYears)})</h2>
    <div class="tw"><table class="t-h2h"><thead><tr><th>#</th><th>Halli / Pelipaikka</th><th>O</th><th>V</th><th>T</th><th>H</th><th>V%</th><th>Maalit</th><th>ME</th></tr></thead><tbody>${venueRows}</tbody></table></div>
  </section>

  ${milestonesSection}

  <section class="card" id="kausihistoria">
    <h2>📜 ${esc(TN)} – kausihistoria (${ct.seasonsCount} kautta, ${esc(ct.firstSeason)}–${esc(ct.latestSeason)})</h2>
    <div class="tw"><table class="t-sea"><thead><tr><th>Kausi</th><th>Sarja / Lohko</th><th>Sija</th><th>Rinki (+uudet)</th><th>O</th><th>V</th><th>T</th><th>H</th><th>V%</th><th>Maalit</th><th>ME</th><th>P</th><th>RM</th><th>Paras pistemies</th></tr></thead><tbody>${seasonsSummaryRows}</tbody></table></div>
  </section>

  ${historicalSeasons.length ? `<section class="card" id="kaudet-arkisto">
    <h2>📂 Jokaisen kauden kaikki tilastot, sarjataulukot &amp; ottelut (${historicalSeasons.length} päättynyttä kautta)</h2>
    <p class="sn" style="margin-top:0">Klikkaa kautta avataksesi kauden joukkuetilastot, debytantit, viralliset sarjataulukot, pelaajatilastot, maalivahdit ja jokaisen pelatun ottelun. Kaikki tiedot ovat suoraan staattisessa HTML:ssä myös Grokille.</p>
    ${historicalSeasonBlocks}
  </section>` : ''}

  <footer>
    <div>Lähde: <a href="${esc(data.league.teamUrl)}" target="_blank" rel="noopener">${esc(preset.historySourceNote)}</a> · Automaattipäivitys: 2 h otteluiden jälkeen &amp; su klo 19.</div>
    <div>Staattinen JSON: <a href="${esc(preset.jsonFile)}">${esc(preset.jsonFile)}</a> · Päivitetty ${esc(data.updated.display)}</div>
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
    rank: s.rank, team: s.team, gamesPlayed: s.gamesPlayed, wins: s.wins, draws: s.draws, losses: s.losses,
    goals: s.goals, goalDiff: s.goalDiff, points: s.points, ...(s.isTarget ? { isSekta: true } : {}),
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
  const archive = loadHistoricalArchive(data.league.season);
  const allTime = computeAllTimeData(data, archive);

  fs.mkdirSync(outDir, { recursive: true });
  const htmlPath = path.join(outDir, preset.htmlFile);
  const jsonPath = path.join(outDir, preset.jsonFile);

  const html = buildStaticHtml(data, archive.seasons, allTime);
  const fullJson = {
    ...data,
    allTime: {
      clubTotals: allTime.clubTotals,
      records: allTime.records,
      clubs: allTime.clubs,
      familyClans: allTime.familyClans,
      skaters: allTime.allTimeSkaters,
      goalies: allTime.allTimeGoalies,
      seasonsSummary: allTime.seasonsSummary,
      analytics: allTime.analytics,
    },
    historicalSeasons: archive.seasons,
  };

  fs.writeFileSync(htmlPath, html, 'utf8');
  fs.writeFileSync(jsonPath, JSON.stringify(fullJson, null, 2), 'utf8');

  console.log(`[OK] (${TEAM_DISPLAY}) Staattinen HTML: ${htmlPath} (${(Buffer.byteLength(html) / 1024).toFixed(1)} kt)`);
  console.log(`[OK] (${TEAM_DISPLAY}) JSON: ${jsonPath} (${(fs.statSync(jsonPath).size / 1024).toFixed(1)} kt)`);
  console.log(`     Kuluva kausi (${data.league.season}): ${data.currentGroups.length} sarjaa | ${data.skaters.length} pelaajaa | ${data.goalies.length} MV | ${data.playedMatches.length} pelattua | ${data.upcomingMatches.length} tulevaa`);
  console.log(`     Kaikkien aikojen arkisto (${allTime.clubTotals.seasonsCount} kautta): ${allTime.clubTotals.totalMatchesArchived} ottelua | ${allTime.clubTotals.totalUniquePeople} pelaajaa | ${allTime.clubTotals.uniqueOpponents} vastustajaa | ${allTime.clubTotals.uniqueVenues} hallia`);

  if (leagueJsPath) {
    fs.writeFileSync(leagueJsPath, buildLeagueStandingsJs(data), 'utf8');
    console.log(`[OK] Päivitetty React-sarjataulukkodata: ${leagueJsPath}`);
  }
}

main().catch((err) => {
  console.error(`[ERROR] (${TEAM_DISPLAY}) tilastojen päivitys epäonnistui:`, err);
  process.exit(1);
});
