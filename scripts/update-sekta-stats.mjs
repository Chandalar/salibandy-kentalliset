#!/usr/bin/env node
/**
 * SekTa Salibandy – Automaattinen staattisen sarjatilanne- ja pistepörssisivun generaattori
 * Hakee tuoreimmat viralliset tiedot Salibandyliiton Tulospalvelusta (team_id=2814)
 * ja tuottaa 100 % staattisen HTML-sivun (ei asiakaspuolen JS-latausta -> Grok & hakukoneet lukevat suoraan!).
 *
 * Käyttö:
 *   node scripts/update-sekta-stats.mjs [--out-dir .] [--league-js ../SekTa_WebPages/src/data/leagueStandings.js]
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const TEAM_ID = '2814';
const TEAM_NAME = 'SekTa';
const INFO_URL = `https://tulospalvelu.salibandy.fi/team/${TEAM_ID}/info`;
const PLAYERS_URL = `https://tulospalvelu.salibandy.fi/team/${TEAM_ID}/players`;

// Parse CLI args
const args = process.argv.slice(2);
function getArg(flag, fallback = null) {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
}
const outDir = path.resolve(getArg('--out-dir', process.cwd()));
const leagueJsPath = getArg('--league-js', null) ? path.resolve(getArg('--league-js')) : null;
const backHref = getArg('--back-href', './');
const backLabel = getArg('--back-label', '← Takaisin Kentällisiin');
const altSiteHref = getArg('--alt-href', 'https://chandalar.github.io/SekTa_WebPages/');
const altSiteLabel = getArg('--alt-label', 'SekTan kotisivut');

function findBrowserExecutable() {
  if (process.env.PUPPETEER_EXECUTABLE_PATH && fs.existsSync(process.env.PUPPETEER_EXECUTABLE_PATH)) {
    return process.env.PUPPETEER_EXECUTABLE_PATH;
  }
  const candidates = [
    // Linux (GitHub Actions ubuntu-latest has google-chrome preinstalled!)
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    // Windows
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    // macOS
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
  // Try puppeteer-core first, then puppeteer, then playwright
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
        if (ep === 'getTeam') teamApi = await res.json();
        else if (ep === 'getGroup') groupApi = await res.json();
        else if (ep === 'getMatches') matchesApi = await res.json();
      } catch {}
    });

    console.log(`[1/2] Haetaan sarjataulukko ja ottelut: ${INFO_URL}`);
    await page.goto(INFO_URL, {
      waitUntil: kind === 'puppeteer' ? 'networkidle2' : 'networkidle',
      timeout: 35000,
    });
    await new Promise((r) => setTimeout(r, 1800));

    // Also scrape DOM standings form badges as fallback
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

    console.log(`[2/2] Haetaan pelaajien pistepörssi ja maalivahdit: ${PLAYERS_URL}`);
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
            const name = cells[1];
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
            if (name) {
              goalies.push({ number, name, games: o, played: po, saves: to, savesPerGame: tPerO, goalsAgainst: pm, gaa: pmPerO, savePct, assists: s, penaltyMinutes: r });
            }
          } else if (isSkaterTable) {
            const number = cells[0];
            const name = cells[1];
            const o = Number(cells[2]) || 0;
            const m = Number(cells[3]) || 0;
            const s = Number(cells[4]) || 0;
            const p = Number(cells[5]) || 0;
            const jmin = Number(cells[6]) || 0;
            const note = (cells[7] || '').trim();
            const ppm = o > 0 ? (p / o).toFixed(2) : '0.00';
            if (name) {
              skaters.push({ number, name, games: o, goals: m, assists: s, points: p, pointsPerGame: ppm, penaltyMinutes: jmin, note });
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

    // Sort skaters: Points desc, Goals desc, Games asc, Number asc
    const skaters = scrapedPlayers.skaters.sort((a, b) =>
      (b.points - a.points) ||
      (b.goals - a.goals) ||
      (b.assists - a.assists) ||
      (a.games - b.games) ||
      (Number(a.number) - Number(b.number))
    );
    const goalies = scrapedPlayers.goalies.sort((a, b) => (b.played - a.played) || (b.saves - a.saves));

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

function renderFormBadges(form) {
  if (!form || !form.length) return '<span class="muted">–</span>';
  return form
    .map((f) => {
      const cls = f === 'V' ? 'badge-win' : f === 'H' ? 'badge-loss' : 'badge-draw';
      return `<span class="form-badge ${cls}">${escapeHtml(f)}</span>`;
    })
    .join('');
}

function buildStaticHtml(data) {
  const sekta = data.standings.find((s) => s.isSekta) || null;
  const nextGame = data.upcomingMatches[0] || null;
  const topScorer = data.skaters[0] || null;
  const topGoalScorer = [...data.skaters].sort((a, b) => (b.goals - a.goals) || (b.points - a.points))[0] || null;
  const mainGoalie = data.goalies[0] || null;

  const summarySentences = [];
  if (sekta) {
    summarySentences.push(
      `SekTa (Sekundäärinen Taito, Turku) on kaudella ${data.league.season} sarjassa ${data.league.categoryName} (${data.league.groupName}) sijalla ${sekta.rank}/${data.standings.length}: ${sekta.gamesPlayed} ottelua, ${sekta.wins} voittoa, ${sekta.draws} tasapeliä, ${sekta.losses} tappiota, maaliero ${sekta.goals} (${sekta.goalDiff}) ja ${sekta.points} pistettä (${sekta.pointsPerMatch} p/o).`
    );
  }
  if (topScorer) {
    const tiedTop = data.skaters.filter((p) => p.points === topScorer.points && topScorer.points > 0);
    const names = tiedTop.map((p) => `#${p.number} ${p.name} (${p.goals}+${p.assists}=${p.points})`).join(', ');
    summarySentences.push(`Joukkueen sisäisen pistepörssin kärjessä: ${names}.`);
  }
  if (topGoalScorer && topGoalScorer.goals > 0) {
    summarySentences.push(`Paras maalintekijä: #${topGoalScorer.number} ${topGoalScorer.name} (${topGoalScorer.goals} maalia).`);
  }
  if (mainGoalie && mainGoalie.played > 0) {
    summarySentences.push(`Ykkösmaalivahti: #${mainGoalie.number} ${mainGoalie.name} (${mainGoalie.played} pelattua ottelua, ${mainGoalie.saves} torjuntaa, torjuntaprosentti ${mainGoalie.savePct} %, PM/O ${mainGoalie.gaa}).`);
  }
  if (nextGame) {
    summarySentences.push(`Seuraava ottelu: ${nextGame.dateFi} klo ${nextGame.time} ${nextGame.homeTeam} – ${nextGame.awayTeam} (${nextGame.venue}${nextGame.city ? ', ' + nextGame.city : ''}).`);
  }

  const standingsRows = data.standings
    .map(
      (s) => `
          <tr class="${s.isSekta ? 'row-sekta' : ''}">
            <td class="num">${s.rank}.</td>
            <td class="team-cell"><strong>${escapeHtml(s.team)}</strong></td>
            <td class="num">${s.gamesPlayed}</td>
            <td class="num">${s.wins}</td>
            <td class="num">${s.draws}</td>
            <td class="num">${s.losses}</td>
            <td class="num">${escapeHtml(s.goals)}</td>
            <td class="num ${s.goalDiffNum > 0 ? 'pos' : s.goalDiffNum < 0 ? 'neg' : ''}">${escapeHtml(s.goalDiff)}</td>
            <td class="num pts"><strong>${s.points}</strong></td>
            <td class="num muted">${escapeHtml(s.pointsPerMatch)}</td>
            <td class="num muted">${s.ppGoals} / ${s.pkGoals}</td>
            <td class="form-cell">${renderFormBadges(s.form)}</td>
          </tr>`
    )
    .join('');

  const skaterRows = data.skaters
    .map(
      (p, idx) => `
          <tr>
            <td class="num muted">${idx + 1}.</td>
            <td class="num">#${escapeHtml(p.number)}</td>
            <td><strong>${escapeHtml(p.name)}</strong>${p.note ? ` <span class="tag-note">${escapeHtml(p.note)}</span>` : ''}</td>
            <td class="num">${p.games}</td>
            <td class="num">${p.goals}</td>
            <td class="num">${p.assists}</td>
            <td class="num pts"><strong>${p.points}</strong></td>
            <td class="num muted">${escapeHtml(p.pointsPerGame)}</td>
            <td class="num muted">${p.penaltyMinutes}</td>
          </tr>`
    )
    .join('');

  const goalieRows = data.goalies
    .map(
      (g) => `
          <tr>
            <td class="num">#${escapeHtml(g.number)}</td>
            <td><strong>${escapeHtml(g.name)}</strong></td>
            <td class="num">${g.games}</td>
            <td class="num">${g.played}</td>
            <td class="num"><strong>${g.saves}</strong></td>
            <td class="num muted">${escapeHtml(g.savesPerGame)}</td>
            <td class="num">${g.goalsAgainst}</td>
            <td class="num muted">${escapeHtml(g.gaa)}</td>
            <td class="num pts"><strong>${g.savePct !== '-' ? g.savePct + ' %' : '–'}</strong></td>
            <td class="num muted">${g.assists}</td>
            <td class="num muted">${g.penaltyMinutes}</td>
          </tr>`
    )
    .join('');

  const upcomingRows = data.upcomingMatches.length
    ? data.upcomingMatches
        .map(
          (m) => `
          <tr>
            <td><strong>${escapeHtml(m.dateFi)}</strong></td>
            <td class="num">${escapeHtml(m.time)}</td>
            <td>${m.isHome ? '<strong>SekTa</strong>' : escapeHtml(m.homeTeam)} – ${!m.isHome ? '<strong>SekTa</strong>' : escapeHtml(m.awayTeam)}</td>
            <td>${escapeHtml(m.venue)}${m.city ? `, <span class="muted">${escapeHtml(m.city)}</span>` : ''}</td>
            <td>${m.streamUrl ? `<a href="${escapeHtml(m.streamUrl)}" target="_blank" rel="noopener">SalibandyTV</a>` : '<span class="muted">–</span>'}</td>
          </tr>`
        )
        .join('')
    : '<tr><td colspan="5" class="muted">Ei tulevia otteluita tälle kaudelle.</td></tr>';

  const playedRows = data.playedMatches.length
    ? data.playedMatches
        .map((m) => {
          const badgeCls = m.outcome === 'V' ? 'badge-win' : m.outcome === 'H' ? 'badge-loss' : 'badge-draw';
          return `
          <tr>
            <td>${escapeHtml(m.dateFi)}</td>
            <td>${m.isHome ? '<strong>SekTa</strong>' : escapeHtml(m.homeTeam)} – ${!m.isHome ? '<strong>SekTa</strong>' : escapeHtml(m.awayTeam)}</td>
            <td class="num pts"><strong>${escapeHtml(m.score)}</strong></td>
            <td class="num muted">${escapeHtml(m.periods || '–')}</td>
            <td class="num"><span class="form-badge ${badgeCls}">${escapeHtml(m.outcome)}</span></td>
            <td class="muted">${escapeHtml(m.venue)}</td>
          </tr>`;
        })
        .join('')
    : '<tr><td colspan="6" class="muted">Ei pelattuja otteluita vielä.</td></tr>';

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SportsTeam',
    name: 'SekTa (Sekundäärinen Taito)',
    sport: 'Floorball',
    location: { '@type': 'Place', name: 'Turku, Finland' },
    url: data.league.teamUrl,
    description: summarySentences.join(' '),
  };

  return `<!DOCTYPE html>
<html lang="fi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>SekTa Salibandy – Sarjatilanne, Pistepörssi & Ottelut (${escapeHtml(data.league.season)})</title>
  <meta name="description" content="${escapeHtml(summarySentences.slice(0, 2).join(' '))}">
  <meta name="robots" content="index,follow">
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
      background: #0b1120;
      color: #f1f5f9;
      line-height: 1.5;
    }
    a { color: #60a5fa; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .topbar {
      background: #0f172a;
      border-bottom: 1px solid #1e293b;
      padding: 12px 16px;
      position: sticky;
      top: 0;
      z-index: 20;
    }
    .topbar-inner {
      max-width: 1120px;
      margin: 0 auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 800;
      font-size: 1.05rem;
      color: #ffffff;
    }
    .nav-links {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .nav-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 6px 12px;
      border-radius: 8px;
      font-size: 0.84rem;
      font-weight: 700;
      border: 1px solid #334155;
      background: #1e293b;
      color: #e2e8f0;
    }
    .nav-btn:hover { background: #334155; text-decoration: none; }
    .nav-btn.primary { background: #2563eb; border-color: #3b82f6; color: #fff; }
    .container {
      max-width: 1120px;
      margin: 0 auto;
      padding: 20px 16px 48px;
    }
    .hero {
      background: linear-gradient(135deg, rgba(124, 58, 237, 0.22), rgba(37, 99, 235, 0.16));
      border: 1px solid rgba(139, 92, 246, 0.35);
      border-radius: 14px;
      padding: 18px 20px;
      margin-bottom: 18px;
    }
    .hero h1 {
      margin: 0 0 6px;
      font-size: 1.45rem;
      line-height: 1.25;
      color: #ffffff;
    }
    .hero-meta {
      font-size: 0.85rem;
      color: #cbd5e1;
      margin-bottom: 10px;
    }
    .summary-text {
      margin: 0;
      font-size: 0.92rem;
      color: #e2e8f0;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
      gap: 10px;
      margin-bottom: 20px;
    }
    .kpi-card {
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 12px;
      padding: 12px 14px;
    }
    .kpi-label {
      font-size: 0.74rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #94a3b8;
      font-weight: 700;
    }
    .kpi-val {
      font-size: 1.25rem;
      font-weight: 800;
      color: #ffffff;
      margin-top: 2px;
    }
    .kpi-sub {
      font-size: 0.78rem;
      color: #94a3b8;
      margin-top: 2px;
    }
    .jump-nav {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 18px;
    }
    .jump-nav a {
      padding: 5px 11px;
      border-radius: 999px;
      background: #1e293b;
      border: 1px solid #334155;
      color: #cbd5e1;
      font-size: 0.82rem;
      font-weight: 600;
    }
    .jump-nav a:hover { background: #334155; color: #fff; text-decoration: none; }
    section.card {
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 14px;
      padding: 16px;
      margin-bottom: 18px;
    }
    section.card h2 {
      margin: 0 0 12px;
      font-size: 1.12rem;
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }
    .table-wrap {
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.88rem;
    }
    th, td {
      padding: 8px 10px;
      border-bottom: 1px solid #1e293b;
      text-align: left;
      white-space: nowrap;
    }
    th {
      color: #94a3b8;
      font-size: 0.76rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      background: #0b1222;
    }
    tbody tr:hover { background: rgba(148, 163, 184, 0.06); }
    tr.row-sekta {
      background: rgba(168, 85, 247, 0.18) !important;
      outline: 1px solid rgba(192, 132, 252, 0.45);
    }
    tr.row-sekta td { color: #ffffff; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .pts { color: #fbbf24; }
    .pos { color: #34d399; }
    .neg { color: #f87171; }
    .muted { color: #94a3b8; }
    .form-cell { display: flex; gap: 3px; align-items: center; }
    .form-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 21px;
      height: 21px;
      border-radius: 5px;
      font-size: 0.74rem;
      font-weight: 800;
    }
    .badge-win { background: rgba(16, 185, 129, 0.22); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.4); }
    .badge-loss { background: rgba(239, 68, 68, 0.22); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.4); }
    .badge-draw { background: rgba(245, 158, 11, 0.22); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.4); }
    .tag-note {
      display: inline-block;
      margin-left: 4px;
      padding: 1px 5px;
      border-radius: 4px;
      font-size: 0.72rem;
      background: #1e293b;
      color: #93c5fd;
      border: 1px solid #334155;
    }
    footer {
      margin-top: 24px;
      padding-top: 16px;
      border-top: 1px solid #1e293b;
      font-size: 0.82rem;
      color: #94a3b8;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <div class="brand">🏆 SekTa – Sarjatilanne &amp; Tilastot (${escapeHtml(data.league.season)})</div>
      <nav class="nav-links" aria-label="Päänavigaatio">
        <a class="nav-btn primary" href="${escapeHtml(backHref)}">${escapeHtml(backLabel)}</a>
        <a class="nav-btn" href="${escapeHtml(altSiteHref)}">${escapeHtml(altSiteLabel)}</a>
        <a class="nav-btn" href="${escapeHtml(data.league.teamUrl)}" target="_blank" rel="noopener">Tulospalvelu ↗</a>
      </nav>
    </div>
  </header>

  <main class="container">
    <article class="hero">
      <h1>SekTa – ${escapeHtml(data.league.categoryName)} (${escapeHtml(data.league.groupName)})</h1>
      <div class="hero-meta">
        Kausi: <strong>${escapeHtml(data.league.season)}</strong> · ${escapeHtml(data.league.competitionName)} ·
        Päivitetty: <time datetime="${escapeHtml(data.updated.iso)}"><strong>${escapeHtml(data.updated.display)}</strong></time>
        (automaattinen viikkopäivitys, täysin staattinen HTML)
      </div>
      <p class="summary-text">${escapeHtml(summarySentences.join(' '))}</p>
    </article>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Sarjasijoitus</div>
        <div class="kpi-val">${sekta ? `${sekta.rank}. / ${data.standings.length}` : '–'}</div>
        <div class="kpi-sub">${sekta ? `${sekta.points} pistettä (${sekta.pointsPerMatch} p/o)` : ''}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Ottelusaldo &amp; Maaliero</div>
        <div class="kpi-val">${sekta ? `${sekta.wins}V – ${sekta.draws}T – ${sekta.losses}H` : '–'}</div>
        <div class="kpi-sub">${sekta ? `Maalit ${sekta.goals} (${sekta.goalDiff})` : ''}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Pistepörssin kärki</div>
        <div class="kpi-val">${topScorer ? `#${escapeHtml(topScorer.number)} ${escapeHtml(topScorer.name)}` : '–'}</div>
        <div class="kpi-sub">${topScorer ? `${topScorer.goals}+${topScorer.assists} = ${topScorer.points} pistettä (${topScorer.games} o)` : ''}</div>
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
      <a href="#pisteporssi">🏒 Pelaajien pistepörssi (${data.skaters.length})</a>
      <a href="#maalivahdit">🧤 Maalivahdit (${data.goalies.length})</a>
      <a href="#pelatut-pelit">✅ Pelatut ottelut (${data.playedMatches.length})</a>
    </nav>

    <section class="card" id="sarjataulukko">
      <h2>
        <span>📊 Sarjataulukko – ${escapeHtml(data.league.groupName)}</span>
        <a href="${escapeHtml(data.league.groupUrl)}" target="_blank" rel="noopener" style="font-size:0.82rem;font-weight:600;">Virallinen lohkosivu ↗</a>
      </h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th class="num">#</th>
              <th>Joukkue</th>
              <th class="num" title="Ottelut">O</th>
              <th class="num" title="Voitot">V</th>
              <th class="num" title="Tasapelit">T</th>
              <th class="num" title="Häviöt">H</th>
              <th class="num" title="Tehdyt–Päästetyt">Maalit</th>
              <th class="num" title="Maaliero">ME</th>
              <th class="num" title="Pisteet">P</th>
              <th class="num" title="Pisteet per ottelu">P/O</th>
              <th class="num" title="Ylivoima- / Alivoimamaalit">YV / AV</th>
              <th>Kuntopuntari</th>
            </tr>
          </thead>
          <tbody>${standingsRows}
          </tbody>
        </table>
      </div>
    </section>

    <section class="card" id="tulevat-pelit">
      <h2>📅 Tulevat ottelut (${data.upcomingMatches.length} kpl)</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Päivämäärä</th>
              <th class="num">Klo</th>
              <th>Ottelu</th>
              <th>Halli / Paikkakunta</th>
              <th>Lähetys</th>
            </tr>
          </thead>
          <tbody>${upcomingRows}
          </tbody>
        </table>
      </div>
    </section>

    <section class="card" id="pisteporssi">
      <h2>🏒 SekTan kenttäpelaajien pistepörssi (${escapeHtml(data.league.season)})</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th class="num">#</th>
              <th class="num">Nro</th>
              <th>Pelaaja</th>
              <th class="num" title="Ottelut">O</th>
              <th class="num" title="Maalit">M</th>
              <th class="num" title="Syötöt">S</th>
              <th class="num" title="Pisteet">P</th>
              <th class="num" title="Pisteet per ottelu">P/O</th>
              <th class="num" title="Jäähyminuutit">RM</th>
            </tr>
          </thead>
          <tbody>${skaterRows}
          </tbody>
        </table>
      </div>
    </section>

    <section class="card" id="maalivahdit">
      <h2>🧤 Maalivahdit (${escapeHtml(data.league.season)})</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th class="num">Nro</th>
              <th>Maalivahti</th>
              <th class="num" title="Kokoonpanossa">O</th>
              <th class="num" title="Pelatut ottelut">PO</th>
              <th class="num" title="Torjunnat">To</th>
              <th class="num" title="Torjunnat per ottelu">T/O</th>
              <th class="num" title="Päästetyt maalit">PM</th>
              <th class="num" title="Päästetyt maalit per ottelu">PM/O</th>
              <th class="num" title="Torjuntaprosentti">T%</th>
              <th class="num" title="Syötöt">S</th>
              <th class="num" title="Jäähyminuutit">RM</th>
            </tr>
          </thead>
          <tbody>${goalieRows}
          </tbody>
        </table>
      </div>
    </section>

    <section class="card" id="pelatut-pelit">
      <h2>✅ Pelatut ottelut (${data.playedMatches.length} kpl, uusin ensin)</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Päivämäärä</th>
              <th>Ottelu</th>
              <th class="num">Tulos</th>
              <th class="num">Erät</th>
              <th class="num">SekTa</th>
              <th>Halli</th>
            </tr>
          </thead>
          <tbody>${playedRows}
          </tbody>
        </table>
      </div>
    </section>

    <footer>
      <div>Lähde: <a href="${escapeHtml(data.league.teamUrl)}" target="_blank" rel="noopener">Suomen Salibandyliitto – Tulospalvelu (SekTa)</a></div>
      <div>Staattinen JSON-versio: <a href="sekta-sarja.json">sekta-sarja.json</a> · Päivitetty ${escapeHtml(data.updated.display)}</div>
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

  fs.mkdirSync(outDir, { recursive: true });
  const htmlPath = path.join(outDir, 'sekta-sarja.html');
  const jsonPath = path.join(outDir, 'sekta-sarja.json');

  const html = buildStaticHtml(data);
  fs.writeFileSync(htmlPath, html, 'utf8');
  fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2), 'utf8');

  console.log(`[OK] Kirjoitettu staattinen HTML: ${htmlPath} (${(Buffer.byteLength(html) / 1024).toFixed(1)} kt)`);
  console.log(`[OK] Kirjoitettu JSON: ${jsonPath}`);
  console.log(`     Sarjataulukko: ${data.standings.length} joukkuetta | Kenttäpelaajat: ${data.skaters.length} | Maalivahdit: ${data.goalies.length} | Pelatut: ${data.playedMatches.length} | Tulevat: ${data.upcomingMatches.length}`);

  if (leagueJsPath) {
    fs.writeFileSync(leagueJsPath, buildLeagueStandingsJs(data), 'utf8');
    console.log(`[OK] Päivitetty React-sarjataulukkodata: ${leagueJsPath}`);
  }
}

main().catch((err) => {
  console.error('[ERROR] SekTa-tilastojen päivitys epäonnistui:', err);
  process.exit(1);
});
