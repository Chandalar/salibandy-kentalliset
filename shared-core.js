/**
 * Salibandyn Kentälliset – Shared Core Library (v84.0)
 * Single source of truth shared by Advanced Mode (app.js) and Simple Mode (simple.js):
 * - Team filtering, deduplication & security helpers (editKey)
 * - In-app accessible Confirm & Prompt modals (replaces native browser prompt/confirm)
 * - 10-step Undo/Redo history manager
 * - Automatic OUT-player conflict detection & smart replacement suggestion
 * - Image compression (WebP/JPEG) to protect localStorage & Firestore quotas
 * - Per-team Firestore subcollection sync (prevents 1 MB root document limit)
 * - Reliable CORS proxy fetcher with custom proxy support & AbortController timeouts
 * - Shared Gemini Vision AI client (gemini-2.5-flash with gemini-2.0-flash fallback)
 */
window.SalibandyCore = (function() {
    'use strict';

    const LEGACY_DEFAULT_IDS = ['team_sekta', 'default_team', 'team_akatemia', 'team_edustus', 'team_junnut'];
    const LEGACY_PLAYER_NAMES = [
        'matias v', 'jussi v', 'sami p', 'mika a', 'aaltonen', 'veikka', 'henri k',
        'onni v', 'masto', 'joona r', 'vesa h', 'juki', 'nikou', 'jerker b', 'niko a',
        'joni v', 'eino a', 'akseli', 'petri v', 'heikki h', 'jesse', 'ilmari o', 'miika',
        'sivil daniel', 'pelllä jooa', 'männistö juho', 'laine nico', 'tiihonen henri',
        'sinkkonen aleksi', 'lehtonen elias', 'lehtovirta valtteri', 'vuorenpää vil',
        'rantasalo elsa', 'kallio luukas', 'vesku'
    ];

    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str).replace(/[&<>"']/g, m => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[m]));
    }

    function generateEditKey() {
        try {
            const bytes = new Uint8Array(12);
            window.crypto.getRandomValues(bytes);
            return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
        } catch (e) {
            return 'ek_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
        }
    }

    function isLocalDraftTeam(team) {
        if (!team) return false;
        if (team.isLocalDraft === true) return true;
        if (String(team.id || '').startsWith('local_') && team.isShared !== true) return true;
        const nameLow = (team.name || '').toLowerCase();
        if (team.isShared !== true && (nameLow.includes('luonnos') || nameLow.includes('lokaali') || nameLow.includes('oma kopio'))) {
            return true;
        }
        return false;
    }

    function normalizeTeamKey(nameOrId, teamObj) {
        if (teamObj && isLocalDraftTeam(teamObj)) {
            return 'local_' + teamObj.id;
        }
        if (!nameOrId) return '';
        const s = String(nameOrId).trim().toLowerCase().replace(/^🤝\s*/, '').trim();
        if (s.includes('luonnos') || s.includes('lokaali') || s.includes('oma kopio') || s.startsWith('local_')) {
            return 'local_' + s;
        }
        if (s === 'team_sekta' || s === 'default_team' || s === 'st_team_sekta' || s === 'shared_st_team_sekta' || s === 'sekta' || s.startsWith('sekta ') || s.includes('sekta')) {
            return 'sekta';
        }
        if (s === 'team_akatemia' || s === 'team_fbc_akatemia' || s === 'team_1786787084772' || s === 'st_team_akatemia' || s === 'shared_st_team_akatemia' || s === 'akatemia' || s.includes('akatemia')) {
            return 'akatemia';
        }
        if (s === 'team_edustus' || s === 'st_team_edustus' || s === 'edustusjoukkue') {
            return 'edustus';
        }
        if (s === 'team_junnut' || s === 'st_team_junnut' || s === 'a-juniorit') {
            return 'junnut';
        }
        return '';
    }

    function getTeamCanonicalKey(t) {
        if (!t) return '';
        if (isLocalDraftTeam(t)) return 'local_' + (t.id || 'draft');
        const byId = normalizeTeamKey(t.id, t);
        if (byId) return byId;
        const byName = normalizeTeamKey(t.name, t);
        if (byName) return byName;
        const byShare = normalizeTeamKey(t.shareId, t);
        if (byShare) return byShare;
        return String(t.id || t.name || '').replace(/[^a-z0-9_]/gi, '');
    }

    function getJoinedShareIds() {
        try {
            const raw = localStorage.getItem('salibandy_joined_share_ids');
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            return [];
        }
    }

    function addJoinedShareId(shareId) {
        if (!shareId) return;
        try {
            const list = getJoinedShareIds();
            if (!list.includes(shareId)) {
                list.push(shareId);
                localStorage.setItem('salibandy_joined_share_ids', JSON.stringify(list));
            }
        } catch (e) {}
    }

    function removeJoinedShareId(shareId) {
        if (!shareId) return;
        try {
            const list = getJoinedShareIds().filter(id => id !== shareId);
            localStorage.setItem('salibandy_joined_share_ids', JSON.stringify(list));
        } catch (e) {}
    }

    function hasUserAddedPlayers(teamId) {
        if (!teamId) return false;
        try {
            if (localStorage.getItem('salibandy_user_added_players_' + teamId) === 'true') {
                return true;
            }
            const raw = localStorage.getItem('salibandy_roster_' + teamId);
            if (!raw) return false;
            const r = JSON.parse(raw);
            if (!Array.isArray(r) || r.length === 0) return false;
            if (!LEGACY_DEFAULT_IDS.includes(teamId)) return true;
            return r.some(p => p && p.name && !LEGACY_PLAYER_NAMES.includes(p.name.trim().toLowerCase()));
        } catch (e) {
            return false;
        }
    }

    function filterPermittedTeams(teamsList, urlShareId, deletedTeamIds) {
        if (!Array.isArray(teamsList)) return [];
        const joinedShareIds = getJoinedShareIds();
        if (urlShareId) addJoinedShareId(urlShareId);
        const deletedIds = Array.isArray(deletedTeamIds) ? deletedTeamIds : [];

        return teamsList.filter(t => {
            if (!t || !t.id) return false;
            if (deletedIds.includes(t.id)) return false;

            if (urlShareId && (t.shareId === urlShareId || t.id === 'shared_' + urlShareId)) return true;
            if (t.shareId && joinedShareIds.includes(t.shareId)) return true;
            if (t.isJoinedViaLink === true) return true;
            if (t.isUserCreated === true) return true;
            if (String(t.id).startsWith('local_')) return true;
            if (!LEGACY_DEFAULT_IDS.includes(t.id) && !t.shareId) return true;
            if (hasUserAddedPlayers(t.id)) return true;

            return false;
        });
    }

    // ── Clipboard Helper with Mobile/HTTP Fallback ──
    function copyTextToClipboard(text) {
        const finalText = String(text || '');
        const fallbackCopy = () => {
            try {
                const ta = document.createElement('textarea');
                ta.value = finalText;
                ta.setAttribute('readonly', '');
                ta.style.position = 'fixed';
                ta.style.left = '-9999px';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                ta.setSelectionRange(0, finalText.length);
                const ok = document.execCommand('copy');
                document.body.removeChild(ta);
                return ok;
            } catch (e) {
                return false;
            }
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            return navigator.clipboard.writeText(finalText).then(() => true).catch(() => fallbackCopy());
        }
        return Promise.resolve(fallbackCopy());
    }

    // ── Image Compression (WebP with JPEG fallback) ──
    function compressImageFile(file, maxSize = 200, quality = 0.75) {
        return new Promise((resolve, reject) => {
            if (!file) return reject(new Error('No file'));
            const reader = new FileReader();
            reader.onload = (ev) => {
                const img = new Image();
                img.onload = () => {
                    try {
                        let w = img.width;
                        let h = img.height;
                        if (w > maxSize || h > maxSize) {
                            if (w >= h) {
                                h = Math.round((h * maxSize) / w);
                                w = maxSize;
                            } else {
                                w = Math.round((w * maxSize) / h);
                                h = maxSize;
                            }
                        }
                        const canvas = document.createElement('canvas');
                        canvas.width = Math.max(1, w);
                        canvas.height = Math.max(1, h);
                        const ctx = canvas.getContext('2d');
                        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

                        // Try WebP first (smallest size), fall back to JPEG if unsupported
                        let dataUrl = '';
                        try {
                            const webp = canvas.toDataURL('image/webp', quality);
                            if (webp && webp.startsWith('data:image/webp')) {
                                dataUrl = webp;
                            }
                        } catch (e) {}
                        if (!dataUrl) {
                            dataUrl = canvas.toDataURL('image/jpeg', quality);
                        }
                        resolve(dataUrl);
                    } catch (err) {
                        resolve(ev.target.result);
                    }
                };
                img.onerror = () => resolve(ev.target.result);
                img.src = ev.target.result;
            };
            reader.onerror = (err) => reject(err);
            reader.readAsDataURL(file);
        });
    }

    // ── Custom CORS Proxy & Resilient Fetcher ──
    function getCustomCorsProxyUrl() {
        try {
            return (localStorage.getItem('salibandy_custom_cors_proxy') || '').trim();
        } catch (e) {
            return '';
        }
    }

    function setCustomCorsProxyUrl(url) {
        try {
            const clean = String(url || '').trim();
            if (clean) localStorage.setItem('salibandy_custom_cors_proxy', clean);
            else localStorage.removeItem('salibandy_custom_cors_proxy');
        } catch (e) {}
    }

    async function fetchWithTimeout(url, timeoutMs = 6500) {
        const controller = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
        try {
            const resp = await fetch(url, controller ? { signal: controller.signal } : {});
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const text = await resp.text();
            if (!text || text.length < 40) throw new Error('Empty response');
            return text;
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    async function fetchViaCorsProxy(targetUrl) {
        const encoded = encodeURIComponent(targetUrl);
        const customProxy = getCustomCorsProxyUrl();
        const endpoints = [];

        if (customProxy) {
            const sep = customProxy.includes('?') ? '&url=' : '?url=';
            endpoints.push({ name: 'custom', url: customProxy.includes('{url}') ? customProxy.replace('{url}', encoded) : (customProxy + sep + encoded) });
        }
        endpoints.push(
            { name: 'allorigins-raw', url: `https://api.allorigins.win/raw?url=${encoded}` },
            { name: 'corsproxy', url: `https://corsproxy.io/?${encoded}` },
            { name: 'codetabs', url: `https://api.codetabs.com/v1/proxy?quest=${encoded}` },
            { name: 'allorigins-get', url: `https://api.allorigins.win/get?url=${encoded}`, unwrapJson: true }
        );

        let lastErr = null;
        for (const ep of endpoints) {
            try {
                let text = await fetchWithTimeout(ep.url, ep.name === 'custom' ? 8000 : 6000);
                if (ep.unwrapJson) {
                    const parsed = JSON.parse(text);
                    text = parsed && parsed.contents ? parsed.contents : '';
                }
                if (text && text.length >= 60) {
                    return text;
                }
            } catch (err) {
                lastErr = err;
            }
        }
        throw lastErr || new Error('Kaikki välityspalvelimet epäonnistuivat');
    }

    // ── Shared Gemini Vision AI Caller (2.5-flash -> 2.0-flash fallback) ──
    function callGeminiVision(file, apiKey, prompt) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = async () => {
                try {
                    const base64Data = reader.result;
                    const mimeType = file.type || 'image/jpeg';
                    const cleanBase64 = String(base64Data).replace(/^data:[^;]+;base64,/, '');
                    const body = {
                        contents: [{
                            parts: [
                                { text: prompt },
                                { inline_data: { mime_type: mimeType, data: cleanBase64 } }
                            ]
                        }],
                        generationConfig: { temperature: 0.1, maxOutputTokens: 2048 }
                    };

                    const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
                    let response = null;
                    let lastErrText = '';
                    for (const model of models) {
                        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
                        response = await fetch(url, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(body)
                        });
                        if (response.ok) break;
                        lastErrText = await response.text();
                        if (response.status !== 404 && response.status !== 400) break;
                    }

                    if (!response || !response.ok) {
                        throw new Error(`Gemini API error (${response ? response.status : 'net'}): ${lastErrText}`);
                    }

                    const json = await response.json();
                    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                    const cleanJson = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
                    const parsed = JSON.parse(cleanJson);
                    resolve(parsed);
                } catch (e) {
                    reject(e);
                }
            };
            reader.onerror = (e) => reject(e);
            reader.readAsDataURL(file);
        });
    }

    // ── 10-Step Undo Manager ──
    function createUndoManager(maxSteps = 10) {
        let stack = [];
        return {
            push(snapshot) {
                try {
                    const serialized = JSON.stringify(snapshot);
                    if (stack.length > 0 && stack[stack.length - 1] === serialized) return;
                    stack.push(serialized);
                    if (stack.length > maxSteps) stack.shift();
                } catch (e) {}
            },
            undo() {
                if (stack.length === 0) return null;
                try {
                    return JSON.parse(stack.pop());
                } catch (e) {
                    return null;
                }
            },
            canUndo() { return stack.length > 0; },
            count() { return stack.length; },
            clear() { stack = []; }
        };
    }

    // ── OUT-Player Conflict Detector & Smart Replacement ──
    function findOutPlayersInLineups(lineups, roster, attendeesMap, configs) {
        const conflicts = [];
        if (!lineups || !attendeesMap || !Array.isArray(roster)) return conflicts;

        const rosterById = new Map();
        roster.forEach(p => { if (p && p.id) rosterById.set(p.id, p); });

        const listConfigs = Array.isArray(configs) && configs.length > 0
            ? configs.filter(c => c && c.id && c.id !== 'custom' && c.id !== 'freeform' && c.type !== 'drawing_only')
            : Object.keys(lineups).map(id => ({ id, name: id }));

        const seenSlots = new Set();
        listConfigs.forEach(cfg => {
            const lk = cfg.id;
            const line = lineups[lk];
            if (!line || typeof line !== 'object') return;
            const is6v5 = (lk === '6v5' || lk.startsWith('6v5') || (cfg.name && cfg.name.includes('6v5')));
            const positions = is6v5 ? ['6P', 'VP', 'OP', 'VH', 'KH', 'OH'] : ['MV', 'VP', 'OP', 'VH', 'KH', 'OH'];

            positions.forEach(pos => {
                const pid = (pos === '6P') ? (line['6P'] || line['VM']) : line[pos];
                if (!pid) return;
                const att = attendeesMap[pid];
                if (att && att.status === 'out') {
                    const key = `${lk}:${pos}:${pid}`;
                    if (seenSlots.has(key)) return;
                    seenSlots.add(key);
                    const player = rosterById.get(pid);
                    if (player) {
                        conflicts.push({
                            lineupKey: lk,
                            lineupName: cfg.shortName || cfg.name || lk,
                            pos: pos,
                            displayPos: pos === 'KH' ? 'C' : pos,
                            player: player,
                            reason: att.reason || ''
                        });
                    }
                }
            });
        });

        return conflicts;
    }

    function findBestReplacementForSlot(pos, lineups, roster, attendeesMap, usedInThisPass) {
        if (!Array.isArray(roster) || !attendeesMap) return null;
        const standardKeys = ['1', '2', '3', '4'];
        const placedInStandard = new Set();
        standardKeys.forEach(k => {
            const l = lineups && lineups[k];
            if (l && typeof l === 'object') {
                Object.values(l).forEach(pid => { if (pid) placedInStandard.add(pid); });
            }
        });
        if (usedInThisPass) usedInThisPass.forEach(id => placedInStandard.add(id));

        const freeIn = roster.filter(p => {
            if (!p || !p.id) return false;
            const att = attendeesMap[p.id];
            if (!att || att.status !== 'in') return false;
            return !placedInStandard.has(p.id);
        });
        if (freeIn.length === 0) return null;

        const score = (p) => {
            const pList = String(p.position || '').toUpperCase().split(/[,/\s]+/).filter(Boolean);
            if (pos === 'MV') return pList.includes('MV') ? 3 : -1;
            if (pos === '6P') return pList.includes('MV') ? -1 : 1;
            if (pList.includes('MV')) return -1;
            if (pList.includes(pos) || (pos === 'KH' && pList.includes('C'))) return 3;
            if ((pos === 'VP' || pos === 'OP') && pList.some(x => x === 'P' || x === 'VP' || x === 'OP')) return 2;
            if ((pos === 'VH' || pos === 'KH' || pos === 'OH') && pList.some(x => x === 'H' || x === 'VH' || x === 'KH' || x === 'OH' || x === 'C')) return 2;
            return 1;
        };

        const eligible = freeIn.map(p => ({ p, s: score(p) })).filter(x => x.s >= 0);
        if (eligible.length === 0) return null;
        eligible.sort((a, b) => (b.s - a.s) || ((a.p.number || 0) - (b.p.number || 0)));
        return eligible[0].p;
    }

    // ── Firestore 1 MB Protection: Per-Team Subcollection Sync ──
    const ROOT_DOC_SOFT_LIMIT_BYTES = 700 * 1024; // 700 KB safe threshold under 1 MB Firestore limit

    function estimateByteSize(obj) {
        try {
            const str = JSON.stringify(obj);
            return new Blob([str]).size;
        } catch (e) {
            return 0;
        }
    }

    async function writeUserCloudWithSubcollections(db, uid, fullPayload) {
        if (!db || !uid || !fullPayload) return;
        const userRef = db.collection('users').doc(uid);
        const teamsList = Array.isArray(fullPayload.teams) ? fullPayload.teams : [];

        // 1. Write per-team subcollection documents (each well below 1 MB)
        const teamKeys = [
            'rosters', 'lineupConfigs', 'lineups', 'reserves', 'drawings',
            'positions', 'balls', 'cones', 'opponents', 'extraPlayers',
            'textNotes', 'gridPaper', 'pages', 'events',
            'defaultLineups', 'defaultReserves', 'eventLineups', 'eventReserves'
        ];

        const batchWrites = [];
        teamsList.forEach(t => {
            if (!t || !t.id) return;
            const tId = t.id;
            const teamDoc = {
                teamId: tId,
                teamMeta: t,
                _lastModifiedBy: fullPayload._lastModifiedBy || '',
                _lastModifiedAt: fullPayload._lastModifiedAt || Date.now()
            };
            teamKeys.forEach(k => {
                if (fullPayload[k] && fullPayload[k][tId] !== undefined) {
                    teamDoc[k] = fullPayload[k][tId];
                }
            });
            const safeTeamDoc = JSON.parse(JSON.stringify(teamDoc, (k, v) => (v === undefined ? null : v)));
            if (estimateByteSize(safeTeamDoc) < 950 * 1024) {
                batchWrites.push(userRef.collection('teams').doc(tId).set(safeTeamDoc, { merge: true }).catch(err => {
                    console.warn(`[Core] Subcollection write warning for ${tId}:`, err);
                }));
            }
        });

        // 2. Write root user document – strip bulky nested maps if approaching 1 MB Firestore limit
        let rootPayload = { ...fullPayload, schemaVersion: 2, usesTeamSubcollection: true };
        if (estimateByteSize(rootPayload) > ROOT_DOC_SOFT_LIMIT_BYTES) {
            console.warn('[Core] Root user payload exceeds 700 KB – storing bulky team data exclusively in users/{uid}/teams/{teamId} subcollection!');
            rootPayload = {
                email: fullPayload.email || '',
                updatedAt: fullPayload.updatedAt,
                _lastModifiedBy: fullPayload._lastModifiedBy,
                _lastModifiedAt: fullPayload._lastModifiedAt,
                deletedTeamIds: fullPayload.deletedTeamIds || [],
                teams: teamsList,
                currentTeamId: fullPayload.currentTeamId || null,
                activeEventId: fullPayload.activeEventId || null,
                schemaVersion: 2,
                usesTeamSubcollection: true,
                rootStrippedForSize: true
            };
        }

        await Promise.all([
            rootPayload.rootStrippedForSize ? userRef.set(rootPayload) : userRef.set(rootPayload, { merge: true }),
            ...batchWrites
        ]);
    }

    async function mergeTeamSubcollectionsIntoCloudData(db, uid, cloudData) {
        if (!db || !uid || !cloudData) return cloudData;
        if (!cloudData.usesTeamSubcollection && !cloudData.rootStrippedForSize) return cloudData;
        try {
            const snap = await db.collection('users').doc(uid).collection('teams').get();
            if (snap.empty) return cloudData;

            const merged = { ...cloudData };
            const mapKeys = [
                'rosters', 'lineupConfigs', 'lineups', 'reserves', 'drawings',
                'positions', 'balls', 'cones', 'opponents', 'extraPlayers',
                'textNotes', 'gridPaper', 'pages', 'events',
                'defaultLineups', 'defaultReserves', 'eventLineups', 'eventReserves'
            ];
            snap.forEach(doc => {
                const td = doc.data();
                const tId = td.teamId || doc.id;
                mapKeys.forEach(k => {
                    if (td[k] !== undefined) {
                        if (!merged[k]) merged[k] = {};
                        merged[k][tId] = td[k];
                    }
                });
            });
            return merged;
        } catch (err) {
            console.warn('[Core] Could not read teams subcollection:', err);
            return cloudData;
        }
    }

    // ── Sleek In-App Dialogs (Replaces native window.prompt & window.confirm) ──
    function ensureDialogElements() {
        let overlay = document.getElementById('salibandy-core-dialog-overlay');
        if (overlay) return overlay;

        const style = document.createElement('style');
        style.id = 'salibandy-core-dialog-style';
        style.textContent = `
            .sb-dialog-overlay {
                position: fixed; inset: 0; z-index: 999999;
                background: rgba(2, 6, 23, 0.78);
                backdrop-filter: blur(6px);
                -webkit-backdrop-filter: blur(6px);
                display: none; align-items: center; justify-content: center;
                padding: 16px;
            }
            .sb-dialog-overlay.active { display: flex; animation: sbFadeIn 0.14s ease-out; }
            @keyframes sbFadeIn { from { opacity: 0; } to { opacity: 1; } }
            .sb-dialog-card {
                width: 100%; max-width: 420px;
                background: #0f172a;
                border: 1px solid rgba(148, 163, 184, 0.25);
                border-radius: 14px;
                box-shadow: 0 20px 50px rgba(0, 0, 0, 0.65);
                padding: 18px 20px;
                color: #f8fafc;
                font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
            }
            .sb-dialog-title {
                margin: 0 0 8px 0; font-size: 1.05rem; font-weight: 800; color: #ffffff;
            }
            .sb-dialog-message {
                margin: 0 0 14px 0; font-size: 0.88rem; line-height: 1.48;
                color: #cbd5e1; white-space: pre-line;
            }
            .sb-dialog-input {
                width: 100%; box-sizing: border-box;
                background: #020617; color: #ffffff;
                border: 1px solid rgba(96, 165, 250, 0.45);
                border-radius: 8px; padding: 10px 12px;
                font-size: 0.92rem; margin-bottom: 14px; outline: none;
            }
            .sb-dialog-input:focus {
                border-color: #60a5fa;
                box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.25);
            }
            .sb-dialog-actions {
                display: flex; justify-content: flex-end; gap: 8px;
            }
            .sb-dialog-btn {
                border-radius: 8px; padding: 9px 15px;
                font-size: 0.86rem; font-weight: 700; cursor: pointer;
                border: 1px solid rgba(148, 163, 184, 0.3);
                background: rgba(255, 255, 255, 0.06); color: #e2e8f0;
                transition: background 0.14s ease, transform 0.1s ease;
            }
            .sb-dialog-btn:hover { background: rgba(255, 255, 255, 0.12); }
            .sb-dialog-btn:active { transform: scale(0.97); }
            .sb-dialog-btn.primary {
                background: linear-gradient(135deg, #2563eb, #1d4ed8);
                border-color: #3b82f6; color: #ffffff;
            }
            .sb-dialog-btn.danger {
                background: linear-gradient(135deg, #dc2626, #b91c1c);
                border-color: #ef4444; color: #ffffff;
            }
        `;
        if (!document.getElementById('salibandy-core-dialog-style')) {
            document.head.appendChild(style);
        }

        overlay = document.createElement('div');
        overlay.id = 'salibandy-core-dialog-overlay';
        overlay.className = 'sb-dialog-overlay';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.innerHTML = `
            <div class="sb-dialog-card">
                <h3 class="sb-dialog-title" id="sb-dialog-title"></h3>
                <p class="sb-dialog-message" id="sb-dialog-message"></p>
                <input type="text" class="sb-dialog-input" id="sb-dialog-input" style="display:none;" autocomplete="off">
                <div class="sb-dialog-actions">
                    <button type="button" class="sb-dialog-btn" id="sb-dialog-cancel">Peruuta</button>
                    <button type="button" class="sb-dialog-btn primary" id="sb-dialog-confirm">OK</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
        return overlay;
    }

    function showAppConfirm(opts) {
        const options = (typeof opts === 'string') ? { message: opts } : (opts || {});
        return new Promise((resolve) => {
            const overlay = ensureDialogElements();
            const titleEl = overlay.querySelector('#sb-dialog-title');
            const msgEl = overlay.querySelector('#sb-dialog-message');
            const inputEl = overlay.querySelector('#sb-dialog-input');
            const btnCancel = overlay.querySelector('#sb-dialog-cancel');
            const btnConfirm = overlay.querySelector('#sb-dialog-confirm');

            titleEl.textContent = options.title || 'Vahvista toiminto';
            msgEl.textContent = options.message || '';
            inputEl.style.display = 'none';
            btnCancel.textContent = options.cancelText || 'Peruuta';
            btnConfirm.textContent = options.confirmText || 'Vahvista';
            btnConfirm.className = `sb-dialog-btn ${options.danger ? 'danger' : 'primary'}`;

            const cleanup = (result) => {
                overlay.classList.remove('active');
                btnCancel.onclick = null;
                btnConfirm.onclick = null;
                overlay.onclick = null;
                document.removeEventListener('keydown', onKey);
                resolve(result);
            };
            const onKey = (e) => {
                if (e.key === 'Escape') cleanup(false);
                else if (e.key === 'Enter') { e.preventDefault(); cleanup(true); }
            };

            btnCancel.onclick = () => cleanup(false);
            btnConfirm.onclick = () => cleanup(true);
            overlay.onclick = (e) => { if (e.target === overlay) cleanup(false); };
            document.addEventListener('keydown', onKey);

            overlay.classList.add('active');
            setTimeout(() => btnConfirm.focus(), 30);
        });
    }

    function showAppPrompt(opts) {
        const options = (typeof opts === 'string') ? { message: opts } : (opts || {});
        return new Promise((resolve) => {
            const overlay = ensureDialogElements();
            const titleEl = overlay.querySelector('#sb-dialog-title');
            const msgEl = overlay.querySelector('#sb-dialog-message');
            const inputEl = overlay.querySelector('#sb-dialog-input');
            const btnCancel = overlay.querySelector('#sb-dialog-cancel');
            const btnConfirm = overlay.querySelector('#sb-dialog-confirm');

            titleEl.textContent = options.title || 'Syötä tieto';
            msgEl.textContent = options.message || '';
            inputEl.style.display = 'block';
            inputEl.placeholder = options.placeholder || '';
            inputEl.value = options.defaultValue || '';
            btnCancel.textContent = options.cancelText || 'Peruuta';
            btnConfirm.textContent = options.confirmText || 'Tallenna';
            btnConfirm.className = 'sb-dialog-btn primary';

            const cleanup = (result) => {
                overlay.classList.remove('active');
                btnCancel.onclick = null;
                btnConfirm.onclick = null;
                overlay.onclick = null;
                document.removeEventListener('keydown', onKey);
                resolve(result);
            };
            const onKey = (e) => {
                if (e.key === 'Escape') cleanup(null);
                else if (e.key === 'Enter') { e.preventDefault(); cleanup(inputEl.value); }
            };

            btnCancel.onclick = () => cleanup(null);
            btnConfirm.onclick = () => cleanup(inputEl.value);
            overlay.onclick = (e) => { if (e.target === overlay) cleanup(null); };
            document.addEventListener('keydown', onKey);

            overlay.classList.add('active');
            setTimeout(() => { inputEl.focus(); inputEl.select(); }, 30);
        });
    }

    return {
        escapeHtml,
        generateEditKey,
        isLocalDraftTeam,
        normalizeTeamKey,
        getTeamCanonicalKey,
        getJoinedShareIds,
        addJoinedShareId,
        removeJoinedShareId,
        hasUserAddedPlayers,
        filterPermittedTeams,
        copyTextToClipboard,
        compressImageFile,
        getCustomCorsProxyUrl,
        setCustomCorsProxyUrl,
        fetchViaCorsProxy,
        callGeminiVision,
        createUndoManager,
        findOutPlayersInLineups,
        findBestReplacementForSlot,
        writeUserCloudWithSubcollections,
        mergeTeamSubcollectionsIntoCloudData,
        showAppConfirm,
        showAppPrompt
    };
})();
