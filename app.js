/**
 * Salibandyn Kentälliset & Taktiikkataulu - Advanced Logic & Interactive Engine
 * Sisältää täysileveän rinnakkaisen yhteenvetonäkymän, pystypinotut taktiikkakentät ja reaaliaikaisen Firebase-pilvisynkronoinnin.
 */

(function() {
    'use strict';

    const clientInstanceId = 'adv_' + Date.now() + '_' + Math.random().toString(36).substr(2, 8);
    const lastPushedSharedPayloadMap = new Map();

    // Test & diagnostic helper
    if (typeof window !== 'undefined') {
        window.__getAppState = () => ({ lineups, roster, teams, currentTeamId, clientInstanceId, currentSharedTeamId, deleteActiveTeam });
        window.__appSaveState = (imm) => saveState(imm);
    }

    // ==========================================
    // INITIAL DEFAULT DATA & TEAMS
    // ==========================================
    const DEFAULT_TEAMS = [];

    const DEFAULT_ROSTER = [
        // 🟢 Maalivahdit (Vihreät laput)
        { id: 'p_mv23', name: 'Matias V', number: 23, position: 'MV', isLoan: false, notes: 'In 👍' },
        { id: 'p_mv45', name: 'Jussi V', number: 45, position: 'MV', isLoan: false, notes: 'In 👍' },
        { id: 'p_mv7', name: 'Sami P', number: 7, position: 'MV', isLoan: false, notes: 'Out 👎' },
        { id: 'p_mv3', name: 'Mika A', number: 3, position: 'MV', isLoan: false, notes: '?' },

        // 🔵 Kenttäpelaajat (Siniset laput - In 👍)
        { id: 'p_19', name: 'Aaltonen', number: 19, position: 'VP', isLoan: false, notes: 'In 👍' },
        { id: 'p_20', name: 'Veikka', number: 20, position: 'OP', isLoan: false, notes: 'In 👍' },
        { id: 'p_42', name: 'Henri K', number: 42, position: 'KH', isLoan: false, notes: 'In 👍' },
        { id: 'p_64', name: 'Onni V', number: 64, position: 'VH', isLoan: false, notes: 'In 👍' },
        { id: 'p_71', name: 'Masto', number: 71, position: 'VP', isLoan: false, notes: 'In 👍' },
        { id: 'p_4', name: 'Joona R', number: 4, position: 'OP', isLoan: false, notes: 'In 👍' },
        { id: 'p_55', name: 'Vesa H', number: 55, position: 'KH', isLoan: false, notes: 'In 👍' },
        { id: 'p_11', name: 'Juki', number: 11, position: 'VH', isLoan: false, notes: 'In 👍' },
        { id: 'p_2', name: 'Nikou', number: 2, position: 'OH', isLoan: false, notes: 'In 👍' },
        { id: 'p_88', name: 'Jerker B', number: 88, position: 'OH', isLoan: false, notes: 'In 👍' },

        // 🔵 Kenttäpelaajat (Siniset laput - Out 👎)
        { id: 'p_21', name: 'Niko A', number: 21, position: 'VH', isLoan: false, notes: 'Out 👎' },
        { id: 'p_13', name: 'Joni V', number: 13, position: 'OH', isLoan: false, notes: 'Out 👎' },
        { id: 'p_10', name: 'Eino A', number: 10, position: 'KH', isLoan: false, notes: 'Out 👎' },
        { id: 'p_15', name: 'Akseli', number: 15, position: 'VH', isLoan: false, notes: 'Out 👎' },
        { id: 'p_22', name: 'Petri V', number: 22, position: 'VP', isLoan: false, notes: 'Out 👎' },
        { id: 'p_87', name: 'Heikki H', number: 87, position: 'OH', isLoan: false, notes: 'Out 👎' },

        // 🔵 Kenttäpelaajat (Siniset laput - ?)
        { id: 'p_44', name: 'Jesse', number: 44, position: 'H', isLoan: false, notes: '?' },
        { id: 'p_62', name: 'Ilmari O', number: 62, position: 'H', isLoan: false, notes: '?' },
        { id: 'p_66', name: 'Miika', number: 66, position: 'H', isLoan: false, notes: '?' }
    ];

    const DEFAULT_SEKTA_EVENTS = [
        {
            id: 'event_20207056',
            title: 'Matsi · Harkkapeli VS CAMPUS',
            date: 'Ma 28.9. klo 20:00',
            location: 'leaf areena, turku 2 kenttä Lisätiedot:Valkoinen paita',
            source: 'nimenhuuto',
            attendees: {
                p_mv23: { status: 'in', reason: '' },
                p_19: { status: 'in', reason: '' },
                p_20: { status: 'in', reason: '' },
                p_42: { status: 'in', reason: '' },
                p_64: { status: 'in', reason: '' },
                p_71: { status: 'out', reason: '' },
                p_4: { status: 'in', reason: '' },
                p_11: { status: 'in', reason: '' },
                p_88: { status: 'in', reason: '' },
                p_10: { status: 'in', reason: '' },
                p_22: { status: 'in', reason: '' },
                p_66: { status: 'in', reason: '' }
            }
        },
        {
            id: 'event_20106918',
            title: 'Harkka · SekTa - TVV',
            date: 'Ke 30.9. klo 20:00',
            location: 'leaf areena, turku Lisätiedot:Kenttä 1. Valkoinen paita',
            source: 'nimenhuuto',
            attendees: {
                p_mv23: { status: 'in', reason: '' },
                p_19: { status: 'in', reason: '' },
                p_20: { status: 'in', reason: '' },
                p_42: { status: 'in', reason: '' },
                p_64: { status: 'in', reason: '' },
                p_88: { status: 'out', reason: '' }
            }
        },
        {
            id: 'event_20329753',
            title: 'Matsi · SekTa - SBS Wirmo 2',
            date: 'Su 4.10. klo 11:30',
            location: 'SB-Areena, Raunistulantie 15, 20300 Turku Viimeisin kommentti: Heikki 6 päivää sitten Lisätiedot:https://tulospalvelu.salibandy.fi/match/933793',
            source: 'nimenhuuto',
            attendees: {
                p_mv7: { status: 'in', reason: '' },
                p_19: { status: 'in', reason: '' },
                p_42: { status: 'in', reason: '' },
                p_4: { status: 'in', reason: '' },
                p_21: { status: 'in', reason: '' },
                p_15: { status: 'out', reason: '' },
                p_87: { status: 'out', reason: '' },
                p_66: { status: 'out', reason: '' }
            }
        },
        {
            id: 'event_20329754',
            title: 'Matsi · Airisto SB - SekTa',
            date: 'Su 4.10. klo 14:00',
            location: 'SB-Areena, Raunistulantie 15, 20300 Turku Lisätiedot:https://tulospalvelu.salibandy.fi/match/933794',
            source: 'nimenhuuto',
            attendees: {
                p_mv7: { status: 'in', reason: '' },
                p_19: { status: 'in', reason: '' },
                p_42: { status: 'in', reason: '' },
                p_4: { status: 'in', reason: '' },
                p_21: { status: 'in', reason: '' },
                p_15: { status: 'out', reason: '' },
                p_87: { status: 'out', reason: '' },
                p_66: { status: 'out', reason: '' }
            }
        },
        {
            id: 'event_20207058',
            title: 'Harkka · Omat harkat',
            date: 'Ma 5.10. klo 21:00',
            location: 'Kupittaan palloiluhalli kenttä 3',
            source: 'nimenhuuto',
            attendees: {
                p_19: { status: 'in', reason: '' }
            }
        },
        {
            id: 'event_20106919',
            title: 'Harkka · SekTa - TVV',
            date: 'Ke 7.10. klo 20:00',
            location: 'leaf areena, turku Lisätiedot:Kenttä 1. Valkoinen paita',
            source: 'nimenhuuto',
            attendees: {
                p_19: { status: 'in', reason: '' }
            }
        },
        {
            id: 'event_20207059',
            title: 'Harkka · Omat harkat',
            date: 'Ma 12.10. klo 21:00',
            location: 'Kupittaan palloiluhalli kenttä 3',
            source: 'nimenhuuto',
            attendees: {
                p_19: { status: 'in', reason: '' }
            }
        },
        {
            id: 'event_20106920',
            title: 'Harkka · SekTa - TVV',
            date: 'Ke 14.10. klo 20:00',
            location: 'leaf areena, turku Lisätiedot:Kenttä 1. Valkoinen paita',
            source: 'nimenhuuto',
            attendees: {
                p_19: { status: 'in', reason: '' }
            }
        },
        {
            id: 'event_20207060',
            title: 'Harkka · Omat harkat',
            date: 'Ma 19.10. klo 21:00',
            location: 'Kupittaan palloiluhalli kenttä 3',
            source: 'nimenhuuto',
            attendees: {
                p_19: { status: 'in', reason: '' }
            }
        },
        {
            id: 'event_20106921',
            title: 'Harkka · SekTa - TVV',
            date: 'Ke 21.10. klo 20:00',
            location: 'leaf areena, turku Lisätiedot:Kenttä 1. Valkoinen paita',
            source: 'nimenhuuto',
            attendees: {
                p_19: { status: 'in', reason: '' }
            }
        }
    ];

    const DEFAULT_LINEUP_CONFIGS = [
        { id: '1', name: '1. Kenttä', type: 'preset' },
        { id: '2', name: '2. Kenttä', type: 'preset' },
        { id: '3', name: '3. Kenttä', type: 'preset' },
        { id: '4', name: '4. Kenttä', type: 'preset' },
        { id: 'yv', name: '⚡ Ylivoima (YV)', type: 'preset' },
        { id: 'av', name: '🛡️ Alivoima (AV)', type: 'preset' },
        { id: '6v5', name: '🔥 6v5 (Ilman MV)', type: 'preset' },
        { id: 'custom', name: '📐 Taktiikka', type: 'preset' },
        { id: 'freeform', name: '🎨 Vapaapiirto', type: 'preset' }
    ];

    const DEFAULT_LINEUPS = {
        '1': { MV: 'p_mv23', VP: 'p_19', OP: 'p_20', VH: 'p_64', KH: 'p_42', OH: 'p_88', VM: '' },
        '2': { MV: 'p_mv45', VP: 'p_71', OP: 'p_4', VH: 'p_11', KH: 'p_55', OH: 'p_2', VM: '' },
        '3': { MV: '', VP: '', OP: '', VH: '', KH: '', OH: '', VM: '' },
        '4': { MV: '', VP: '', OP: '', VH: '', KH: '', OH: '', VM: '' },
        'yv': { MV: 'p_mv23', VP: 'p_19', OP: 'p_42', VH: 'p_64', KH: 'p_55', OH: 'p_88', VM: '' },
        'av': { MV: 'p_mv23', VP: 'p_20', OP: 'p_71', VH: '', KH: 'p_42', OH: '', VM: '' },
        '6v5': { MV: '', VP: 'p_19', OP: 'p_20', VH: 'p_64', KH: 'p_42', OH: 'p_88', VM: '' },
        'custom': { MV: '', VP: '', OP: '', VH: '', KH: '', OH: '', VM: '' },
        'freeform': { MV: '', VP: '', OP: '', VH: '', KH: '', OH: '', VM: '' }
    };

    const DEFAULT_AKATEMIA_ROSTER = [
        // 🟢 Maalivahdit (Vihreät laput)
        { id: 'p_ocr_1786787489945_1', name: 'Sivil Daniel', number: 33, position: 'MV', isLoan: false, notes: 'In 👍' },

        // 🔵 Kenttäpelaajat (Siniset laput - In 👍)
        { id: 'p_ocr_1786787489945_7', name: 'Pelllä Jooa', number: 7, position: 'VP', isLoan: false, notes: 'In 👍' },
        { id: 'p_ocr_1786787489945_8', name: 'Männistö Juho', number: 4, position: 'OP', isLoan: false, notes: 'In 👍' },
        { id: 'p_ocr_1786787489945_0', name: 'Laine Nico', number: 44, position: 'VH', isLoan: false, notes: 'In 👍' },
        { id: 'p_ocr_1786787489945_2', name: 'Tiihonen Henri', number: 2, position: 'KH', isLoan: false, notes: 'In 👍' },
        { id: 'p_ocr_1786787489945_6', name: 'Sinkkonen Aleksi', number: 12, position: 'OH', isLoan: false, notes: 'In 👍' },
        { id: 'p_ocr_1786787489945_3', name: 'Lehtonen Elias', number: 2, position: 'VP', isLoan: false, notes: 'In 👍' },
        { id: 'p_ocr_1786787489945_4', name: 'Lehtovirta Valtteri', number: 2, position: 'OP', isLoan: false, notes: 'In 👍' },
        { id: 'p_ocr_1786787489945_5', name: 'Vuorenpää Vil', number: 19, position: 'VH', isLoan: false, notes: 'In 👍' },
        { id: 'p_ocr_1786787489945_9', name: 'Rantasalo Elsa', number: 4, position: 'KH', isLoan: false, notes: 'In 👍' },
        { id: 'p_ocr_1786787489945_10', name: 'Kallio Luukas', number: 2, position: 'OH', isLoan: false, notes: 'In 👍' },
        { id: 'p_1789731527753', name: 'Vesku', number: 99, position: 'H', isLoan: false, notes: 'In 👍' }
    ];

    const DEFAULT_AKATEMIA_LINEUPS = {
        '1': { MV: 'p_ocr_1786787489945_1', VP: 'p_ocr_1786787489945_7', OP: 'p_ocr_1786787489945_8', VH: 'p_ocr_1786787489945_0', KH: 'p_ocr_1786787489945_2', OH: 'p_ocr_1786787489945_6', VM: '' },
        '2': { MV: '', VP: 'p_ocr_1786787489945_3', OP: 'p_ocr_1786787489945_4', VH: 'p_ocr_1786787489945_5', KH: 'p_ocr_1786787489945_9', OH: 'p_ocr_1786787489945_10', VM: '' },
        '3': { MV: '', VP: '', OP: '', VH: '', KH: 'p_1789731527753', OH: '', VM: '' },
        '4': { MV: '', VP: '', OP: '', VH: '', KH: '', OH: '', VM: '' },
        'yv': { MV: '', VP: 'p_ocr_1786787489945_7', OP: 'p_ocr_1786787489945_8', VH: 'p_ocr_1786787489945_0', KH: 'p_ocr_1786787489945_2', OH: 'p_ocr_1786787489945_6', VM: '' },
        'av': { MV: 'p_ocr_1786787489945_1', VP: 'p_ocr_1786787489945_7', OP: 'p_ocr_1786787489945_8', VH: 'p_ocr_1786787489945_0', KH: 'p_ocr_1786787489945_2', OH: '', VM: '' },
        '6v5': { MV: '', VP: 'p_ocr_1786787489945_7', OP: 'p_ocr_1786787489945_8', VH: 'p_ocr_1786787489945_0', KH: 'p_ocr_1786787489945_2', OH: 'p_ocr_1786787489945_6', VM: 'p_ocr_1786787489945_5' },
        'custom': { MV: '', VP: '', OP: '', VH: '', KH: '', OH: '', VM: '' },
        'freeform': { MV: '', VP: '', OP: '', VH: '', KH: '', OH: '', VM: '' }
    };

    const DEFAULT_POS_COORDS = {
        horizontal: {
            MV: { x: 12, y: 50 },
            VP: { x: 28, y: 30 },
            OP: { x: 28, y: 70 },
            VH: { x: 65, y: 25 },
            KH: { x: 60, y: 50 },
            OH: { x: 65, y: 75 },
            VM: { x: 50, y: 92 }
        },
        vertical: {
            MV: { x: 50, y: 88 },
            VP: { x: 30, y: 72 },
            OP: { x: 70, y: 72 },
            VH: { x: 25, y: 35 },
            KH: { x: 50, y: 40 },
            OH: { x: 75, y: 35 },
            VM: { x: 90, y: 50 }
        }
    };

    // Firebase Auth & Realtime Sync State
    let currentUser = null;
    let unsubscribeFirestore = null;
    let isCloudLoading = false;

    // Helper: Escape HTML
    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    // Helper: Check if logo string is an image URL/data URL
    function isImageLogo(logo) {
        if (!logo || typeof logo !== 'string') return false;
        return logo.startsWith('data:image') || 
               logo.startsWith('http://') || 
               logo.startsWith('https://') || 
               logo.startsWith('/') || 
               logo.endsWith('.png') || 
               logo.endsWith('.jpg') || 
               logo.endsWith('.jpeg') || 
               logo.endsWith('.svg') || 
               logo.endsWith('.webp') || 
               logo.includes('.png') || 
               logo.includes('.svg');
    }

    // Canvas Image Cache for Court Watermark & Logos
    const _courtLogoCache = new Map();
    function getCourtCachedImage(src, onLoaded) {
        if (!src) return null;
        if (_courtLogoCache.has(src)) {
            const cached = _courtLogoCache.get(src);
            if (cached && cached.complete && cached.naturalWidth > 0) return cached;
            return cached;
        }
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = src;
        img.onload = () => {
            if (typeof onLoaded === 'function') onLoaded();
        };
        _courtLogoCache.set(src, img);
        return img;
    }

    function findPlayerInRoster(pId) {
        if (!pId || !Array.isArray(roster)) return null;
        const strId = String(pId).trim();
        const unPrefixed = strId.replace(/^p_/, '');
        return roster.find(p => {
            if (!p) return false;
            if (p.id === pId) return true;
            const pStr = String(p.id).trim();
            if (pStr === strId) return true;
            if (pStr.replace(/^p_/, '') === unPrefixed) return true;
            return false;
        }) || null;
    }

    // Normalize team name/ID to canonical key to prevent duplicates
    const Core = (typeof window !== 'undefined' && window.SalibandyCore) ? window.SalibandyCore : null;
    const appUndoManager = Core ? Core.createUndoManager(10) : { push(){}, undo(){ return null; }, canUndo(){ return false; }, count(){ return 0; }, clear(){} };

    function updateAppUndoUI() {
        const btn = document.getElementById('btn-live-undo');
        if (!btn) return;
        const cnt = appUndoManager.count();
        btn.disabled = cnt === 0;
        btn.textContent = cnt > 0 ? `↩️ Kumoa (${cnt})` : '↩️ Kumoa';
    }

    function pushLineupUndoSnapshot() {
        if (!currentTeamId) return;
        appUndoManager.push({
            teamId: currentTeamId,
            eventId: activeEventId,
            lineups: JSON.parse(JSON.stringify(lineups || {})),
            reserves: JSON.parse(JSON.stringify(lineupReserves || {}))
        });
        updateAppUndoUI();
    }

    function performLineupUndo() {
        const snap = appUndoManager.undo();
        updateAppUndoUI();
        if (!snap) {
            showToast('Ei kumottavia muutoksia.');
            return;
        }
        if (snap.teamId && snap.teamId !== currentTeamId) {
            showToast('Kumoa koski toista joukkuetta – tyhjennetty.');
            appUndoManager.clear();
            updateAppUndoUI();
            return;
        }
        lineups = snap.lineups || {};
        lineupReserves = snap.reserves || {};
        saveState(true);
        renderRoster();
        if (activeLineupKey === 'live') {
            renderLiveView();
        } else {
            renderActiveLineupSlots();
            renderCourtBoards();
        }
        showToast('↩️ Viimeisin muutos kumottu!');
    }

    function isLocalDraftTeam(team) {
        return Core ? Core.isLocalDraftTeam(team) : !!(team && (team.isLocalDraft === true || String(team.id || '').startsWith('local_')));
    }

    function normalizeTeamKey(nameOrId, teamObj) {
        return Core ? Core.normalizeTeamKey(nameOrId, teamObj) : '';
    }

    function getTeamCanonicalKey(t) {
        return Core ? Core.getTeamCanonicalKey(t) : String(t?.id || t?.name || '');
    }

    function getJoinedShareIds() {
        return Core ? Core.getJoinedShareIds() : [];
    }

    function addJoinedShareId(shareId) {
        if (Core) Core.addJoinedShareId(shareId);
    }

    function removeJoinedShareId(shareId) {
        if (Core) Core.removeJoinedShareId(shareId);
    }

    function unmarkDeletedShareTeam(shareId, teamId) {
        if (!Array.isArray(deletedTeamIds)) deletedTeamIds = [];
        const idsToClear = [shareId, shareId ? ('shared_' + shareId) : null, teamId].filter(Boolean);
        const before = deletedTeamIds.length;
        deletedTeamIds = deletedTeamIds.filter(id => !idsToClear.includes(id));
        if (deletedTeamIds.length !== before) {
            try { localStorage.setItem('salibandy_deleted_team_ids', JSON.stringify(deletedTeamIds)); } catch(e) {}
        }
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
            
            const legacyDefaultIds = ['team_sekta', 'default_team', 'team_akatemia', 'team_edustus', 'team_junnut'];
            if (!legacyDefaultIds.includes(teamId)) {
                return true;
            }
            // For legacy default IDs, only treat as user players if there is a custom non-default player
            const legacyNames = ['matias v', 'jussi v', 'sami p', 'mika a', 'aaltonen', 'veikka', 'henri k', 'onni v', 'masto', 'joona r', 'vesa h', 'juki', 'nikou', 'jerker b', 'niko a', 'joni v', 'eino a', 'akseli', 'petri v', 'heikki h', 'jesse', 'ilmari o', 'miika', 'sivil daniel', 'pelllä jooa', 'männistö juho', 'laine nico', 'tiihonen henri', 'sinkkonen aleksi', 'lehtonen elias', 'lehtovirta valtteri', 'vuorenpää vil', 'rantasalo elsa', 'kallio luukas', 'vesku'];
            return r.some(p => p && p.name && !legacyNames.includes(p.name.trim().toLowerCase()));
        } catch(e) {
            return false;
        }
    }

    function filterPermittedTeams(teamsList, urlShareId) {
        return Core ? Core.filterPermittedTeams(teamsList, urlShareId, deletedTeamIds) : (Array.isArray(teamsList) ? teamsList : []);
    }

    // Deduplicate and merge teams into canonical representations
    function deduplicateTeams(rawTeams) {
        if (!Array.isArray(rawTeams) || rawTeams.length === 0) {
            return [];
        }
        const mergedMap = new Map();
        const deletedIds = Array.isArray(deletedTeamIds) ? deletedTeamIds : [];

        rawTeams.forEach(t => {
            if (!t || !t.id || deletedIds.includes(t.id)) return;
            const cleanName = (t.name || '').replace(/^🤝\s*/, '').trim();
            const normKey = getTeamCanonicalKey(t);
            const mapKey = normKey || ('id_' + t.id);

            if (!mergedMap.has(mapKey)) {
                const canonTeam = { ...t };
                canonTeam.name = cleanName || 'Joukkue';
                mergedMap.set(mapKey, canonTeam);
            } else {
                const existing = mergedMap.get(mapKey);
                // Preserve custom logo/photo
                if (isImageLogo(t.logo)) {
                    existing.logo = t.logo;
                    existing.photo = t.logo;
                } else if (!isImageLogo(existing.logo) && t.logo && t.logo !== '🏑' && t.logo !== '??') {
                    existing.logo = t.logo;
                }
                if (t.photo) existing.photo = t.photo;
                if (t.primaryColor && t.primaryColor !== '#2563eb') existing.primaryColor = t.primaryColor;
                if (t.secondaryColor) existing.secondaryColor = t.secondaryColor;
                if (t.mvColor && !existing.mvColor) existing.mvColor = t.mvColor;
                if (t.arenaName && (!existing.arenaName || existing.arenaName === 'Kotiareena')) existing.arenaName = t.arenaName;
                if (t.eventsUrl && !existing.eventsUrl) existing.eventsUrl = t.eventsUrl;

                // Data migration from duplicate ID
                if (t.id !== existing.id) {
                    try {
                        const oldRoster = localStorage.getItem(`salibandy_roster_${t.id}`);
                        const newRoster = localStorage.getItem(`salibandy_roster_${existing.id}`);
                        if (oldRoster && (!newRoster || newRoster === '[]')) {
                            localStorage.setItem(`salibandy_roster_${existing.id}`, oldRoster);
                        }
                        const oldLineups = localStorage.getItem(`salibandy_lineups_${t.id}`);
                        const newLineups = localStorage.getItem(`salibandy_lineups_${existing.id}`);
                        if (oldLineups && !newLineups) {
                            localStorage.setItem(`salibandy_lineups_${existing.id}`, oldLineups);
                        }
                        localStorage.removeItem(`salibandy_roster_${t.id}`);
                        localStorage.removeItem(`salibandy_lineups_${t.id}`);
                        localStorage.removeItem(`salibandy_lineup_configs_${t.id}`);
                        localStorage.removeItem(`salibandy_positions_${t.id}`);
                        localStorage.removeItem(`salibandy_drawings_${t.id}`);
                    } catch(e){}
                }
            }
        });

        return Array.from(mergedMap.values());
    }

    function isCloudTeam(team) {
        if (!team) return false;
        if (isLocalDraftTeam(team)) return false;
        if (team.shareId === null && team.isShared === false) return false;
        if (String(team.id || '').startsWith('local_')) return false;
        if (team.shareId && (team.isShared === true || team.cloudSynced === true || team.isJoinedViaLink === true)) {
            return true;
        }
        return false;
    }

    function updateStandingsLinksForTeam(curTeam) {
        const isFbc = !!(curTeam && /fbc|akatemia|10\s*ak/i.test(String(curTeam.name || '')));
        const href = isFbc ? 'fbc-10-akatemia.html' : 'sekta-sarja.html';
        const title = isFbc
            ? 'FBC 10 Akatemia – staattinen sarjatilanne, pistepörssi ja tilastoarkisto'
            : 'SekTan staattinen sarjatilanne, pistepörssi ja tilastoarkisto';
        const btn = document.getElementById('btn-sekta-sarja');
        if (btn) { btn.setAttribute('href', href); btn.title = title; }
        const tab = document.getElementById('tab-sekta-sarja');
        if (tab) { tab.setAttribute('href', href); tab.title = title; }
    }

    function renderTeamSyncBadge(curTeam, targetId) {
        updateStandingsLinksForTeam(curTeam);
        const el = document.getElementById(targetId);
        if (!el) return;
        const isCloud = isCloudTeam(curTeam);
        if (isCloud) {
            el.className = 'team-sync-badge badge-cloud';
            el.title = '☁️ Tämä joukkue on jaettu pilvessä (Firestore). Kaikki kokoonpanomuutokset synkronoituvat reaaliajassa!';
            el.innerHTML = `
                <span class="badge-dot dot-pulse-green"></span>
                <span class="badge-icon">☁️</span>
                <span class="badge-title">Pilvijoukkue</span>
                <span class="badge-sub">(Jaettu)</span>
            `;
            el.onclick = () => {
                const btn = document.getElementById('btn-open-share-modal');
                if (btn) btn.click();
            };
        } else {
            el.className = 'team-sync-badge badge-local';
            el.title = '💾 Tämä joukkue on tallennettu vain tälle laitteelle (Lokaali). Klikkaa "Jaa pilveen" jakaaksesi sen reaaliajassa muille!';
            el.innerHTML = `
                <span class="badge-dot dot-amber"></span>
                <span class="badge-icon">💾</span>
                <span class="badge-title">Lokaali</span>
                <span class="badge-sub">(Vain tämä laite)</span>
                <button class="btn-badge-share" type="button" title="Jaa tämä joukkue pilveen">Jaa ↗</button>
            `;
            el.onclick = (e) => {
                e.stopPropagation();
                const btn = document.getElementById('btn-open-share-modal');
                if (btn) btn.click();
            };
        }
    }

    function saveTeamsToStorage() {
        try {
            localStorage.setItem('salibandy_teams_v1', JSON.stringify(teams));
            localStorage.setItem('salibandy_active_team_id', JSON.stringify(currentTeamId));
        } catch(e) {}
    }

    // Global State
    let deletedTeamIds = loadFromStorage('salibandy_deleted_team_ids', []);
    if (!Array.isArray(deletedTeamIds)) {
        deletedTeamIds = [];
    }

    const initialParams = (typeof window !== 'undefined' && window.location && window.location.search) ? new URLSearchParams(window.location.search) : null;
    const initialUrlTeamShare = initialParams ? initialParams.get('teamShare') : null;
    if (initialUrlTeamShare) {
        unmarkDeletedShareTeam(initialUrlTeamShare);
    }

    let rawTeams = loadFromStorage('salibandy_teams_v1', DEFAULT_TEAMS);
    let permittedTeams = filterPermittedTeams(rawTeams, initialUrlTeamShare);
    let teams = deduplicateTeams(permittedTeams);
    let currentTeamId = loadFromStorage('salibandy_active_team_id', null);

    if (currentTeamId && !teams.some(t => t.id === currentTeamId)) {
        currentTeamId = (teams.length > 0) ? teams[0].id : null;
    } else if (!currentTeamId && teams.length > 0) {
        currentTeamId = teams[0].id;
    }

    localStorage.setItem('salibandy_teams_v1', JSON.stringify(teams));
    if (currentTeamId) {
        localStorage.setItem('salibandy_active_team_id', JSON.stringify(currentTeamId));
    } else {
        localStorage.removeItem('salibandy_active_team_id');
    }

    cleanCorruptedUserTeams();

    let roster = currentTeamId ? loadRosterForTeam(currentTeamId) : [];
    let lineupConfigs = currentTeamId ? loadLineupConfigs(currentTeamId) : JSON.parse(JSON.stringify(DEFAULT_LINEUP_CONFIGS));
    let lineups = currentTeamId ? loadLineupsForTeam(currentTeamId, lineupConfigs) : {};
    let lineupReserves = currentTeamId ? loadFromStorage(`salibandy_reserves_${currentTeamId}`, {}) : {};
    
    let lineupDrawings = currentTeamId ? loadFromStorage(`salibandy_drawings_${currentTeamId}`, {}) : {};
    lineupDrawings = sanitizeDrawings(lineupDrawings);

    let lineupCourtPositions = currentTeamId ? loadFromStorage(`salibandy_positions_${currentTeamId}`, {}) : {};
    let lineupBalls = currentTeamId ? loadFromStorage(`salibandy_balls_${currentTeamId}`, { '1_p1_c1': [{ id: 'ball_default', x: 55, y: 50 }] }) : {};
    let lineupCones = currentTeamId ? loadFromStorage(`salibandy_cones_${currentTeamId}`, {}) : {};
    let lineupOpponents = currentTeamId ? loadFromStorage(`salibandy_opponents_${currentTeamId}`, {}) : {};
    let lineupExtraPlayers = currentTeamId ? loadFromStorage(`salibandy_extra_players_${currentTeamId}`, {}) : {};
    let lineupTextNotes = currentTeamId ? loadFromStorage(`salibandy_text_notes_${currentTeamId}`, {}) : {};
    let lineupGridPaper = currentTeamId ? loadFromStorage(`salibandy_grid_paper_${currentTeamId}`, {}) : {};
    let lineupPages = currentTeamId ? loadFromStorage(`salibandy_pages_${currentTeamId}`, {}) : {};

    let activeLineupKey = '1';
    let activePageId = 'p1';
    let activeFilters = new Set(['all']);
    let activeFilter = 'all';
    let searchQuery = '';
    let labelMode = loadFromStorage('salibandy_label_mode', 'full');
    let appTheme = loadFromStorage('salibandy_theme', 'dark');
    let courtColor = loadFromStorage('salibandy_court_color', 'blue');
    let orientationMode = (typeof window !== 'undefined' && window.innerWidth <= 600) ? 'vertical' : 'horizontal';
    let activeSelectedElementId = null;

    let isViewerMode = false;
    let currentSharedTeamId = null;
    let unsubscribeSharedTeam = null;

    // ── Mobile UI & PWA State (v39.0) ──
    let currentUIMode = loadFromStorage('salibandy_ui_mode', 'auto'); // 'auto', 'desktop', 'mobile'
    let activeMobileTab = 'court'; // 'court', 'roster', 'lineup', 'more'
    let deferredInstallPrompt = null; // PWA install prompt event
    let isAppOnline = (typeof navigator !== 'undefined') ? navigator.onLine : true;

    // Per-court state maps
    let courtDrawingTools = {};
    let courtIsDrawingMap = {};
    let courtPathPctMap = {};

    let tempOcrParsedPlayers = [];
    let selectedPlayerForAssignment = null;
    let selectedSlotTarget = { lineupKey: '', pos: '' };
    let summaryGroupFilter = '1-4'; // '1-4', 'special', 'all'
    let summaryRosterFilter = 'all';
    let summaryRosterSearchQuery = '';
    let activeAssigningPlayerId = null;
    let activeEventId = null;
    let teamEvents = [];
    if (currentTeamId) {
        teamEvents = loadTeamEvents(currentTeamId);
        const initialRawActive = loadFromStorage(`salibandy_active_event_id_${currentTeamId}`, null);
        if (initialRawActive && teamEvents.some(e => e.id === initialRawActive)) {
            activeEventId = initialRawActive;
        } else if (!activeEventId || !teamEvents.some(e => e.id === activeEventId)) {
            activeEventId = teamEvents[0] ? teamEvents[0].id : null;
        }
    }
    let liveGroupFilter = '1-4'; // '1-4', 'special', 'all'
    let liveRosterFilter = 'all';
    let liveRosterSearchQuery = '';
    let selectedPlayerForAttendance = null;
    let draggedLiveSlot = null;
    let draggedLineupSlot = null;
    let draggedRosterPlayerId = null;
    let isAnyDraggingActive = false;
    let lastLocalMutationAt = 0;
    let justDroppedGlobal = false;
    let justDroppedTimer = null;
    function setJustDropped() {
        justDroppedGlobal = true;
        if (justDroppedTimer) clearTimeout(justDroppedTimer);
        justDroppedTimer = setTimeout(() => {
            justDroppedGlobal = false;
        }, 400);
    }

    function getCanonicalShareId(teamId, teamObj) {
        if (teamObj && isLocalDraftTeam(teamObj)) return null;
        if (teamObj && teamObj.shareId) return teamObj.shareId;
        return null;
    }

    function getDeletedPlayerIds(teamId) {
        const tId = teamId || currentTeamId;
        if (!tId) return [];
        try {
            const raw = localStorage.getItem('salibandy_deleted_player_ids_' + tId);
            return raw ? JSON.parse(raw) : [];
        } catch(e) {
            return [];
        }
    }

    function addDeletedPlayerId(playerId, teamId) {
        if (!playerId) return;
        const tId = teamId || currentTeamId;
        if (!tId) return;
        const list = getDeletedPlayerIds(tId);
        if (!list.includes(playerId)) {
            list.push(playerId);
            try {
                localStorage.setItem('salibandy_deleted_player_ids_' + tId, JSON.stringify(list));
            } catch(e){}
        }
        if (tId === 'team_sekta' || tId === 'default_team') {
            const alt = (tId === 'team_sekta') ? 'default_team' : 'team_sekta';
            try {
                localStorage.setItem('salibandy_deleted_player_ids_' + alt, JSON.stringify(list));
            } catch(e){}
        }
    }

    function filterLineupConfigsByGroup(configs, groupFilter) {
        if (!configs || !Array.isArray(configs)) return [];
        if (groupFilter === '1-4') {
            return configs.filter(c => {
                const id = String(c.id).toLowerCase();
                const name = String(c.name).toLowerCase();
                if (['1', '2', '3', '4', '5'].includes(id)) return true;
                if (/^[1-5](\.|\s|$)/.test(name)) return true;
                if (['yv', 'av', '6v5', 'custom', 'freeform'].includes(id)) return false;
                if (name.includes('ylivoima') || name.includes('alivoima') || name.includes('6v5') || name.includes('taktiikka') || name.includes('vapaa')) return false;
                return true;
            });
        }
        if (groupFilter === 'special') {
            return configs.filter(c => {
                const id = String(c.id).toLowerCase();
                const name = String(c.name).toLowerCase();
                if (['yv', 'av', '6v5'].includes(id)) return true;
                if (name.includes('yv') || name.includes('av') || name.includes('6v5') || name.includes('ylivoima') || name.includes('alivoima')) return true;
                return false;
            });
        }
        return configs;
    }

    function getCourtKey(courtId) {
        return `${activeLineupKey}_${activePageId}_${courtId}`;
    }

    function renderCourtWatermarkHtml(curTeam) {
        if (!curTeam || curTeam.showCourtLogo === false || !curTeam.logo) return '';
        if (isImageLogo(curTeam.logo)) {
            return `<img src="${escapeHtml(curTeam.logo)}" alt="Logo watermark" style="max-width:100%;max-height:100%;object-fit:contain;pointer-events:none;">`;
        }
        return `<span class="watermark-emoji">${escapeHtml(curTeam.logo)}</span>`;
    }

    function applyThemeAndSettings() {
        if (typeof document === 'undefined') return;

        // Theme
        if (appTheme === 'system') {
            const prefersDark = (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
            document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
        } else {
            document.documentElement.setAttribute('data-theme', appTheme);
        }

        // Court Color
        document.body.setAttribute('data-court-color', courtColor);
        document.querySelectorAll('.pitch-container').forEach(c => {
            c.setAttribute('data-court-color', courtColor);
        });

        // Label mode toolbar button text
        const labelModeText = document.getElementById('label-mode-text');
        if (labelModeText) {
            const labelsMap = {
                photo: 'Kuva 📷',
                full: 'Nimi & #',
                num: '# Vain',
                name: 'Nimi vain'
            };
            labelModeText.textContent = labelsMap[labelMode] || 'Nimi & #';
        }

        const curTeam = teams.find(t => t.id === currentTeamId) || {};

        // Dynamic Team Jersey Colors
        document.documentElement.style.setProperty('--team-primary-color', curTeam.primaryColor || '#2563eb');
        document.documentElement.style.setProperty('--team-mv-color', curTeam.mvColor || '#10b981');

        // Render prominent Cloud vs Local indicator badge in Advanced header
        renderTeamSyncBadge(curTeam, 'advanced-team-sync-badge');

        // Header Team Logo
        const logoWrapper = document.getElementById('header-team-logo-wrapper');
        if (logoWrapper) {
            if (curTeam.logo) {
                if (isImageLogo(curTeam.logo)) {
                    logoWrapper.innerHTML = `<img src="${escapeHtml(curTeam.logo)}" class="header-team-logo-img" alt="Logo">`;
                } else {
                    logoWrapper.innerHTML = `<span class="header-team-logo-emoji">${escapeHtml(curTeam.logo)}</span>`;
                }
            } else {
                logoWrapper.innerHTML = `<div class="logo-icon">🏑</div>`;
            }
        }

        // Match Info Banner
        const matchBanner = document.getElementById('match-info-banner');
        const matchTitle = document.getElementById('match-title-text');
        const matchMeta = document.getElementById('match-meta-text');
        const mInfo = curTeam.matchInfo || {};
        if (matchBanner) {
            if (mInfo.showBanner && (mInfo.opponent || mInfo.time || mInfo.meta)) {
                matchBanner.style.display = 'flex';
                if (matchTitle) matchTitle.textContent = mInfo.opponent ? mInfo.opponent : 'Ottelu';
                if (matchMeta) {
                    const parts = [];
                    if (mInfo.time) parts.push(mInfo.time);
                    if (mInfo.meta) parts.push(mInfo.meta);
                    matchMeta.textContent = parts.join(' • ') || (curTeam.arenaName || '');
                }
            } else {
                matchBanner.style.display = 'none';
            }
        }

        // Update settings modal buttons
        document.querySelectorAll('.theme-opt-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.theme === appTheme);
        });
        document.querySelectorAll('.color-swatch-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.courtColor === courtColor);
        });
        document.querySelectorAll('.label-opt-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.label === labelMode);
        });
    }

    function openSettingsModal() {
        applyThemeAndSettings();
        document.getElementById('settings-modal')?.classList.add('active');
    }

    function exportBackupJson() {
        const backupData = {
            version: 'salibandy_v27.0',
            exportDate: new Date().toISOString(),
            teams: teams,
            currentTeamId: currentTeamId,
            theme: appTheme,
            courtColor: courtColor,
            labelMode: labelMode,
            data: {}
        };

        teams.forEach(t => {
            const tId = t.id;
            backupData.data[tId] = {
                roster: (tId === currentTeamId) ? roster : loadRosterForTeam(tId),
                lineupConfigs: (tId === currentTeamId) ? lineupConfigs : loadLineupConfigs(tId),
                lineups: (tId === currentTeamId) ? lineups : loadLineupsForTeam(tId, loadLineupConfigs(tId)),
                reserves: (tId === currentTeamId) ? lineupReserves : loadFromStorage(`salibandy_reserves_${tId}`, {}),
                drawings: (tId === currentTeamId) ? lineupDrawings : loadFromStorage(`salibandy_drawings_${tId}`, {}),
                positions: (tId === currentTeamId) ? lineupCourtPositions : loadFromStorage(`salibandy_positions_${tId}`, {}),
                balls: (tId === currentTeamId) ? lineupBalls : loadFromStorage(`salibandy_balls_${tId}`, {}),
                cones: (tId === currentTeamId) ? lineupCones : loadFromStorage(`salibandy_cones_${tId}`, {}),
                opponents: (tId === currentTeamId) ? lineupOpponents : loadFromStorage(`salibandy_opponents_${tId}`, {}),
                extraPlayers: (tId === currentTeamId) ? lineupExtraPlayers : loadFromStorage(`salibandy_extra_players_${tId}`, {}),
                textNotes: (tId === currentTeamId) ? lineupTextNotes : loadFromStorage(`salibandy_text_notes_${tId}`, {}),
                gridPaper: (tId === currentTeamId) ? lineupGridPaper : loadFromStorage(`salibandy_grid_paper_${tId}`, {}),
                pages: (tId === currentTeamId) ? lineupPages : loadFromStorage(`salibandy_pages_${tId}`, {}),
                events: (tId === currentTeamId) ? teamEvents : loadFromStorage(`salibandy_events_${tId}`, []),
                defaultLineups: loadFromStorage(`salibandy_default_lineups_${tId}`, null),
                defaultReserves: loadFromStorage(`salibandy_default_reserves_${tId}`, null),
                eventLineups: loadFromStorage(`salibandy_event_lineups_${tId}`, null),
                eventReserves: loadFromStorage(`salibandy_event_reserves_${tId}`, null)
            };
        });

        const jsonStr = JSON.stringify(backupData, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const dStr = new Date().toISOString().slice(0, 10);
        a.href = url;
        a.download = `Salibandy_Kentalliset_Varmuuskopio_${dStr}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast('Varmuuskopio ladattu onnistuneesti! 💾');
    }

    function restoreBackupJson(file) {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target.result);
                if (!data.teams || !Array.isArray(data.teams)) {
                    alert('Tiedosto ei ole kelvollinen Salibandyn Kentälliset -varmuuskopio.');
                    return;
                }

                (async () => {
                const ok = Core ? await Core.showAppConfirm({ title: 'Palauta varmuuskopio', message: `Palautetaanko varmuuskopio (${data.teams.length} joukkuetta)? Nykyiset tiedot korvataan.`, confirmText: 'Palauta', danger: true }) : confirm(`Palautetaanko varmuuskopio (${data.teams.length} joukkuetta)? Nykyiset tiedot korvataan.`);
                if (ok) {
                    teams = data.teams.map(t => t ? { ...t, isUserCreated: true } : t).filter(Boolean);
                    currentTeamId = (data.currentTeamId && teams.some(t => t.id === data.currentTeamId))
                        ? data.currentTeamId
                        : (teams[0] ? teams[0].id : null);
                    if (data.theme) appTheme = data.theme;
                    if (data.courtColor) courtColor = data.courtColor;
                    if (data.labelMode) labelMode = data.labelMode;

                    localStorage.setItem('salibandy_teams_v1', JSON.stringify(teams));
                    localStorage.setItem('salibandy_active_team_id', JSON.stringify(currentTeamId));
                    localStorage.setItem('salibandy_theme', JSON.stringify(appTheme));
                    localStorage.setItem('salibandy_court_color', JSON.stringify(courtColor));
                    localStorage.setItem('salibandy_label_mode', JSON.stringify(labelMode));

                    if (data.data) {
                        Object.keys(data.data).forEach(tId => {
                            const tObj = data.data[tId];
                            if (tObj.roster) localStorage.setItem(`salibandy_roster_${tId}`, JSON.stringify(tObj.roster));
                            if (tObj.lineupConfigs) localStorage.setItem(`salibandy_lineup_configs_${tId}`, JSON.stringify(tObj.lineupConfigs));
                            if (tObj.lineups) localStorage.setItem(`salibandy_lineups_${tId}`, JSON.stringify(tObj.lineups));
                            if (tObj.reserves) localStorage.setItem(`salibandy_reserves_${tId}`, JSON.stringify(tObj.reserves));
                            if (tObj.drawings) localStorage.setItem(`salibandy_drawings_${tId}`, JSON.stringify(tObj.drawings));
                            if (tObj.positions) localStorage.setItem(`salibandy_positions_${tId}`, JSON.stringify(tObj.positions));
                            if (tObj.balls) localStorage.setItem(`salibandy_balls_${tId}`, JSON.stringify(tObj.balls));
                            if (tObj.cones) localStorage.setItem(`salibandy_cones_${tId}`, JSON.stringify(tObj.cones));
                            if (tObj.opponents) localStorage.setItem(`salibandy_opponents_${tId}`, JSON.stringify(tObj.opponents));
                            if (tObj.extraPlayers) localStorage.setItem(`salibandy_extra_players_${tId}`, JSON.stringify(tObj.extraPlayers));
                            if (tObj.textNotes) localStorage.setItem(`salibandy_text_notes_${tId}`, JSON.stringify(tObj.textNotes));
                            if (tObj.gridPaper) localStorage.setItem(`salibandy_grid_paper_${tId}`, JSON.stringify(tObj.gridPaper));
                            if (tObj.pages) localStorage.setItem(`salibandy_pages_${tId}`, JSON.stringify(tObj.pages));
                            if (tObj.events) localStorage.setItem(`salibandy_events_${tId}`, JSON.stringify(tObj.events));
                            if (tObj.defaultLineups) localStorage.setItem(`salibandy_default_lineups_${tId}`, JSON.stringify(tObj.defaultLineups));
                            if (tObj.defaultReserves) localStorage.setItem(`salibandy_default_reserves_${tId}`, JSON.stringify(tObj.defaultReserves));
                            if (tObj.eventLineups) localStorage.setItem(`salibandy_event_lineups_${tId}`, JSON.stringify(tObj.eventLineups));
                            if (tObj.eventReserves) localStorage.setItem(`salibandy_event_reserves_${tId}`, JSON.stringify(tObj.eventReserves));
                        });
                    }

                    applyThemeAndSettings();
                    if (currentTeamId) {
                        switchTeam(currentTeamId);
                    } else {
                        renderTeamDropdown();
                        renderTabs();
                        renderRoster();
                        renderActiveLineupSlots();
                        renderCourtBoards();
                    }
                    closeModal();
                    showToast('Varmuuskopio palautettu onnistuneesti! 🎉');
                }
                })();
            } catch (err) {
                console.error('Backup restore error:', err);
                alert('Virhe varmuuskopion lukemisessa: ' + err.message);
            }
        };
        reader.readAsText(file);
    }

    function getShareIdForCurrentTeam() {
        let curTeam = teams.find(t => t.id === currentTeamId);
        if (!curTeam) return 'st_' + (currentTeamId || 'team').replace(/[^a-zA-Z0-9_]/g, '');
        if (!curTeam.shareId) {
            const cleanId = (curTeam.id || 'team').replace(/[^a-zA-Z0-9_]/g, '');
            curTeam.shareId = 'st_' + cleanId;
            saveStateLocalOnly();
        }
        return curTeam.shareId;
    }

    function openShareModal() {
        const curTeam = teams.find(t => t.id === currentTeamId);
        if (!curTeam) {
            showToast('Valitse tai luo ensin joukkue jakamista varten.', 'warning');
            return;
        }
        const shareId = getShareIdForCurrentTeam();
        if (!curTeam.editKey && Core) {
            curTeam.editKey = Core.generateEditKey();
        }
        if (currentUser && currentUser.uid && !curTeam.ownerUid && !curTeam.isJoinedViaLink) {
            curTeam.ownerUid = currentUser.uid;
        }
        currentSharedTeamId = shareId;
        curTeam.isLocalDraft = false;
        curTeam.isShared = true;
        curTeam.cloudSynced = true;
        unmarkDeletedShareTeam(shareId, curTeam.id);
        addJoinedShareId(shareId);
        saveTeamsToStorage();
        renderTeamDropdown();
        renderTeamSyncBadge(curTeam, 'advanced-team-sync-badge');

        const teamName = curTeam.name.replace(/^🤝\s*/, '');

        const teamLabel = document.getElementById('share-team-name-label');
        if (teamLabel) teamLabel.textContent = teamName;

        const baseUrl = (typeof window !== 'undefined') ? `${window.location.origin}${window.location.pathname.replace(/[^\/]*$/, '')}` : 'https://kokoonpano.web.app/';
        const keyParam = curTeam.editKey ? `&key=${encodeURIComponent(curTeam.editKey)}` : '';
        const coachUrl = `${baseUrl}simple.html?teamShare=${shareId}&role=coach${keyParam}`;
        const viewerUrl = `${baseUrl}simple.html?teamShare=${shareId}&role=viewer`;

        const coachInput = document.getElementById('share-link-coach');
        const viewerInput = document.getElementById('share-link-viewer');
        if (coachInput) coachInput.value = coachUrl;
        if (viewerInput) viewerInput.value = viewerUrl;

        pushSharedTeamToCloud(shareId, curTeam);
        // Start listening immediately so changes from other coaches arrive live!
        listenToSharedTeamFirestore(shareId);

        document.getElementById('share-modal')?.classList.add('active');
    }

    function extractReservesArray(res) {
        if (!res) return [];
        if (Array.isArray(res)) return [...res];
        if (typeof res === 'object') {
            const arr = [];
            if (Array.isArray(res.general)) arr.push(...res.general);
            Object.keys(res).forEach(k => {
                if (k !== 'general' && Array.isArray(res[k])) arr.push(...res[k]);
            });
            return arr;
        }
        return [];
    }

    function pushSharedTeamToCloud(shareId, teamObj) {
        if (!shareId) return;
        if (typeof window === 'undefined' || !window.SalibandyFirebase) return;

        const writeNow = () => {
            const db = window.SalibandyFirebase.getDb();
            if (!db) return;
            const serverTs = (window.firebase && window.firebase.firestore && window.firebase.firestore.FieldValue) ? window.firebase.firestore.FieldValue.serverTimestamp() : new Date();
            const cleanTeamName = teamObj ? (teamObj.name || 'Joukkue').replace(/^🤝\s*/, '') : 'Joukkue';

            // Complete team visuals & branding metadata
            const teamMeta = {
                name: cleanTeamName,
                logo: (teamObj && teamObj.logo) ? teamObj.logo : '🦁',
                photo: (teamObj && (teamObj.photo || teamObj.logo)) ? (teamObj.photo || teamObj.logo) : '',
                primaryColor: (teamObj && teamObj.primaryColor) ? teamObj.primaryColor : '#2563eb',
                secondaryColor: (teamObj && teamObj.secondaryColor) ? teamObj.secondaryColor : '#1e40af',
                mvColor: (teamObj && teamObj.mvColor) ? teamObj.mvColor : '#10b981',
                arena: (teamObj && (teamObj.arenaName || teamObj.arena)) ? (teamObj.arenaName || teamObj.arena) : 'Kotiareena',
                arenaName: (teamObj && (teamObj.arenaName || teamObj.arena)) ? (teamObj.arenaName || teamObj.arena) : 'Kotiareena',
                rinkColor: (teamObj && teamObj.rinkColor) ? teamObj.rinkColor : 'black',
                tokenStyle: (teamObj && teamObj.tokenStyle) ? teamObj.tokenStyle : 'circle',
                showCourtLogo: (teamObj && typeof teamObj.showCourtLogo === 'boolean') ? teamObj.showCourtLogo : true,
                courtColor: (typeof courtColor !== 'undefined') ? courtColor : 'default',
                matchInfo: (teamObj && teamObj.matchInfo) ? teamObj.matchInfo : null
            };

            // Mirror Simple mode keys for lineup compatibility
            if (lineups['yv']) lineups['yv1'] = { ...lineups['yv'] };
            if (lineups['av']) lineups['av1'] = { ...lineups['av'] };
            if (lineups['6v5']) {
                lineups['6v5_1'] = {
                    VP: lineups['6v5'].VP || '',
                    OP: lineups['6v5'].OP || '',
                    VH: lineups['6v5'].VH || '',
                    KH: lineups['6v5'].KH || '',
                    OH: lineups['6v5'].OH || '',
                    '6P': lineups['6v5']['VM'] || lineups['6v5']['6P'] || ''
                };
            }
            if (lineupReserves['yv']) lineupReserves['yv1'] = extractReservesArray(lineupReserves['yv']);
            if (lineupReserves['av']) lineupReserves['av1'] = extractReservesArray(lineupReserves['av']);
            if (lineupReserves['6v5']) lineupReserves['6v5_1'] = extractReservesArray(lineupReserves['6v5']);

            const payload = {
                shareId: shareId,
                ...(teamObj && teamObj.editKey ? { editKey: teamObj.editKey } : {}),
                ...(teamObj && teamObj.ownerUid ? { ownerUid: teamObj.ownerUid } : {}),
                teamId: currentTeamId,
                teamName: cleanTeamName,
                teamMeta: teamMeta,
                _lastModifiedBy: clientInstanceId,
                _lastModifiedAt: Date.now(),
                updatedAt: serverTs,
                roster: roster,
                lineupConfigs: lineupConfigs,
                lineups: lineups,
                reserves: lineupReserves,
                drawings: sanitizeDrawings(lineupDrawings),
                positions: lineupCourtPositions,
                balls: lineupBalls,
                cones: lineupCones,
                opponents: lineupOpponents,
                extraPlayers: lineupExtraPlayers,
                textNotes: lineupTextNotes,
                gridPaper: lineupGridPaper,
                pages: lineupPages,
                events: teamEvents,
                defaultLineups: loadFromStorage(`salibandy_default_lineups_${currentTeamId}`, null),
                defaultReserves: loadFromStorage(`salibandy_default_reserves_${currentTeamId}`, null),
                eventLineups: loadFromStorage(`salibandy_event_lineups_${currentTeamId}`, {}),
                eventReserves: loadFromStorage(`salibandy_event_reserves_${currentTeamId}`, {}),
                deletedPlayerIds: getDeletedPlayerIds(currentTeamId)
            };

            const comparable = {
                teamName: cleanTeamName,
                teamMeta: teamMeta,
                roster: roster,
                lineupConfigs: lineupConfigs,
                lineups: lineups,
                reserves: lineupReserves,
                drawings: payload.drawings,
                positions: lineupCourtPositions,
                balls: lineupBalls,
                cones: lineupCones,
                opponents: lineupOpponents,
                extraPlayers: lineupExtraPlayers,
                textNotes: lineupTextNotes,
                gridPaper: lineupGridPaper,
                pages: lineupPages,
                events: teamEvents,
                defaultLineups: payload.defaultLineups,
                eventLineups: payload.eventLineups,
                deletedPlayerIds: payload.deletedPlayerIds
            };
            const compStr = JSON.stringify(comparable);
            if (lastPushedSharedPayloadMap.get(shareId) === compStr) {
                return; // Skip identical payload write to save quota!
            }
            lastPushedSharedPayloadMap.set(shareId, compStr);

            const safePayload = JSON.parse(JSON.stringify(payload, (k, v) => (v === undefined ? null : v)));
            safePayload.updatedAt = serverTs;

            db.collection('shared_teams').doc(shareId).set(safePayload, { merge: true }).then(() => {
                console.log(`[Advanced] Shared team '${cleanTeamName}' synced to cloud (${shareId})`);
            }).catch(err => {
                lastPushedSharedPayloadMap.delete(shareId);
                console.warn('Share Firestore write warning:', err);
                if (err && (err.code === 'resource-exhausted' || (err.message && err.message.includes('Quota exceeded')))) {
                    showToast('⚠️ Firestore-päiväkiintiö täynnä (Quota exceeded)! Vaihda Firebase Blaze-sopimukseen tai odota nollaantumista.');
                }
            });
        };

        if (window.SalibandyFirebase.isReady()) {
            writeNow();
        } else if (window.SalibandyFirebase.whenReady) {
            window.SalibandyFirebase.whenReady().then(writeNow);
        }
    }

    function checkUrlSharing() {
        if (typeof window === 'undefined') return;
        const params = (window.location && window.location.search) ? new URLSearchParams(window.location.search) : null;
        const teamShareId = params ? params.get('teamShare') : null;
        const role = params ? (params.get('role') || 'coach') : 'coach';
        const urlEditKey = params ? (params.get('key') || '') : '';

        if (teamShareId) {
            currentSharedTeamId = teamShareId;
            unmarkDeletedShareTeam(teamShareId);
            addJoinedShareId(teamShareId);
            isViewerMode = (role === 'viewer');

            if (isViewerMode) {
                document.body.classList.add('viewer-mode');
                showToast('👁️ Katselutila (vain lukuoikeus)');
            }

            const normKey = normalizeTeamKey(teamShareId);
            let matchedTeam = teams.find(t => t.shareId === teamShareId || (normKey && normalizeTeamKey(t.id) === normKey));
            if (matchedTeam) {
                currentTeamId = matchedTeam.id;
                matchedTeam.isShared = true;
                matchedTeam.cloudSynced = true;
                matchedTeam.isJoinedViaLink = true;
                matchedTeam.shareId = teamShareId;
                if (!isViewerMode && urlEditKey) matchedTeam.editKey = urlEditKey;
            } else {
                matchedTeam = {
                    id: (normKey === 'sekta') ? 'team_sekta' : ((normKey === 'akatemia') ? 'team_akatemia' : ('shared_' + teamShareId)),
                    name: 'Jaettu joukkue',
                    shareId: teamShareId,
                    ...(!isViewerMode && urlEditKey ? { editKey: urlEditKey } : {}),
                    isShared: true,
                    cloudSynced: true,
                    isJoinedViaLink: true
                };
                teams.push(matchedTeam);
                currentTeamId = matchedTeam.id;
            }
            saveTeamsToStorage();
            listenToSharedTeamFirestore(teamShareId);
        } else {
            const curTeam = teams.find(t => t.id === currentTeamId);
            const joinedShareIds = getJoinedShareIds();
            if (curTeam && curTeam.shareId && (curTeam.isShared || curTeam.cloudSynced || joinedShareIds.includes(curTeam.shareId))) {
                currentSharedTeamId = curTeam.shareId;
                listenToSharedTeamFirestore(curTeam.shareId);
            }
        }
    }

    function listenToSharedTeamFirestore(shareId) {
        if (!shareId) return;
        if (!window.SalibandyFirebase || !window.SalibandyFirebase.isReady()) {
            if (window.SalibandyFirebase && window.SalibandyFirebase.whenReady) {
                window.SalibandyFirebase.whenReady().then(() => listenToSharedTeamFirestore(shareId));
            } else {
                setTimeout(() => listenToSharedTeamFirestore(shareId), 500);
            }
            return;
        }

        const db = window.SalibandyFirebase.getDb();
        if (unsubscribeSharedTeam) unsubscribeSharedTeam();

        unsubscribeSharedTeam = db.collection('shared_teams').doc(shareId).onSnapshot(doc => {
            if (!doc.exists) {
                return;
            }
            const data = doc.data();
            if (!data) return;

            // Skip re-rendering if this snapshot was triggered by our own client instance!
            if (data._lastModifiedBy === clientInstanceId) {
                return;
            }

            // If user is actively dragging an element, skip tearing down the DOM mid-gesture
            if (isAnyDraggingActive || document.querySelector('.is-dragging') || draggedLiveSlot || draggedLineupSlot) {
                return;
            }

            const meta = data.teamMeta || {};
            const sharedTeamName = meta.name || data.teamName || 'Jaettu joukkue';
            const cleanSharedName = sharedTeamName.replace(/^🤝\s*/, '').trim();
            const normKey = normalizeTeamKey(shareId) || normalizeTeamKey(cleanSharedName);

            addJoinedShareId(shareId);
            let foundTeam = teams.find(t => t.shareId === shareId || (normKey && normalizeTeamKey(t.id) === normKey));
            const newLogo = meta.logo || meta.photo;

            if (!foundTeam) {
                foundTeam = { 
                    id: (normKey === 'sekta') ? 'team_sekta' : ((normKey === 'akatemia') ? 'team_akatemia' : ('shared_' + shareId)), 
                    name: cleanSharedName, 
                    shareId: shareId,
                    isShared: true,
                    cloudSynced: true,
                    isJoinedViaLink: true,
                    logo: newLogo || '🦁',
                    photo: meta.photo || newLogo || '',
                    primaryColor: meta.primaryColor || '#2563eb',
                    secondaryColor: meta.secondaryColor || '#1e40af',
                    mvColor: meta.mvColor || '#10b981',
                    arenaName: meta.arenaName || meta.arena || 'Kotiareena',
                    arena: meta.arena || meta.arenaName || 'Kotiareena',
                    tokenStyle: meta.tokenStyle || 'circle',
                    rinkColor: meta.rinkColor || 'black',
                    showCourtLogo: meta.showCourtLogo !== false,
                    courtColor: meta.courtColor || courtColor || 'default',
                    matchInfo: meta.matchInfo || { opponent: '', time: '', meta: '', showBanner: false }
                };
                teams.push(foundTeam);
            } else {
                foundTeam.name = cleanSharedName;
                foundTeam.shareId = shareId;
                foundTeam.isShared = true;
                foundTeam.cloudSynced = true;
                foundTeam.isJoinedViaLink = true;
                if (newLogo) {
                    foundTeam.logo = newLogo;
                    foundTeam.photo = newLogo;
                }
                if (meta.primaryColor) foundTeam.primaryColor = meta.primaryColor;
                if (meta.secondaryColor) foundTeam.secondaryColor = meta.secondaryColor;
                if (meta.mvColor) foundTeam.mvColor = meta.mvColor;
                if (meta.arenaName || meta.arena) {
                    foundTeam.arenaName = meta.arenaName || meta.arena;
                    foundTeam.arena = foundTeam.arenaName;
                }
                if (meta.tokenStyle) foundTeam.tokenStyle = meta.tokenStyle;
                if (meta.rinkColor) foundTeam.rinkColor = meta.rinkColor;
                if (typeof meta.showCourtLogo === 'boolean') foundTeam.showCourtLogo = meta.showCourtLogo;
                if (meta.courtColor) courtColor = meta.courtColor;
                if (meta.matchInfo) foundTeam.matchInfo = meta.matchInfo;
            }

            // Sync logo and colors to any canonical matching team in local storage
            teams.forEach(t => {
                if (!t) return;
                const tNorm = normalizeTeamKey(t.id) || normalizeTeamKey(t.name);
                if (tNorm === normKey) {
                    if (newLogo) {
                        t.logo = newLogo;
                        t.photo = newLogo;
                    }
                    if (meta.primaryColor) t.primaryColor = meta.primaryColor;
                    if (meta.secondaryColor) t.secondaryColor = meta.secondaryColor;
                    if (meta.mvColor) t.mvColor = meta.mvColor;
                    if (meta.arenaName || meta.arena) t.arenaName = meta.arenaName || meta.arena;
                }
            });

            teams = deduplicateTeams(teams);
            const activeMatch = teams.find(t => t.shareId === shareId || (normKey && normalizeTeamKey(t.id) === normKey));
            if (activeMatch) currentTeamId = activeMatch.id;

            // For shared teams, incoming data.roster is authoritative.
            // Do NOT filter out incoming players with local deleted IDs.
            if (data.roster && Array.isArray(data.roster)) {
                roster = data.roster.filter(Boolean);
            }
            if (data.lineupConfigs) lineupConfigs = data.lineupConfigs;
            if (data.lineups) {
                lineups = data.lineups;
                // Lineup bridging: sync Simple mode (yv1/av1/6v5_1) with Advanced mode (yv/av/6v5)
                const fromSimple = data._lastModifiedBy && data._lastModifiedBy.includes('simple');
                if (lineups['yv1'] && (fromSimple || !lineups['yv'])) {
                    lineups['yv'] = { ...lineups['yv1'] };
                } else if (lineups['yv'] && !lineups['yv1']) {
                    lineups['yv1'] = { ...lineups['yv'] };
                }

                if (lineups['av1'] && (fromSimple || !lineups['av'])) {
                    lineups['av'] = { ...lineups['av1'] };
                } else if (lineups['av'] && !lineups['av1']) {
                    lineups['av1'] = { ...lineups['av'] };
                }

                if (lineups['6v5_1'] && (fromSimple || !lineups['6v5'])) {
                    lineups['6v5'] = {
                        VP: lineups['6v5_1'].VP || '',
                        OP: lineups['6v5_1'].OP || '',
                        VH: lineups['6v5_1'].VH || '',
                        KH: lineups['6v5_1'].KH || '',
                        OH: lineups['6v5_1'].OH || '',
                        VM: lineups['6v5_1']['6P'] || lineups['6v5_1']['VM'] || ''
                    };
                } else if (lineups['6v5'] && !lineups['6v5_1']) {
                    lineups['6v5_1'] = {
                        VP: lineups['6v5'].VP || '',
                        OP: lineups['6v5'].OP || '',
                        VH: lineups['6v5'].VH || '',
                        KH: lineups['6v5'].KH || '',
                        OH: lineups['6v5'].OH || '',
                        '6P': lineups['6v5']['VM'] || lineups['6v5']['6P'] || ''
                    };
                }
            }
            if (data.reserves) {
                const fromSimple = data._lastModifiedBy && data._lastModifiedBy.includes('simple');
                lineupReserves = data.reserves;
                if (lineupReserves['yv1'] && (fromSimple || !lineupReserves['yv'])) lineupReserves['yv'] = extractReservesArray(lineupReserves['yv1']);
                else if (lineupReserves['yv'] && !lineupReserves['yv1']) lineupReserves['yv1'] = extractReservesArray(lineupReserves['yv']);

                if (lineupReserves['av1'] && (fromSimple || !lineupReserves['av'])) lineupReserves['av'] = extractReservesArray(lineupReserves['av1']);
                else if (lineupReserves['av'] && !lineupReserves['av1']) lineupReserves['av1'] = extractReservesArray(lineupReserves['av']);

                if (lineupReserves['6v5_1'] && (fromSimple || !lineupReserves['6v5'])) lineupReserves['6v5'] = extractReservesArray(lineupReserves['6v5_1']);
                else if (lineupReserves['6v5'] && !lineupReserves['6v5_1']) lineupReserves['6v5_1'] = extractReservesArray(lineupReserves['6v5']);
            }
            if (data.drawings) lineupDrawings = sanitizeDrawings(data.drawings);
            if (data.positions) lineupCourtPositions = data.positions;
            if (data.balls) lineupBalls = data.balls;
            if (data.cones) lineupCones = data.cones;
            if (data.opponents) lineupOpponents = data.opponents;
            if (data.extraPlayers) lineupExtraPlayers = data.extraPlayers;
            if (data.textNotes) lineupTextNotes = data.textNotes;
            if (data.gridPaper) lineupGridPaper = data.gridPaper;
            if (data.pages) lineupPages = data.pages;
            if (data.events) teamEvents = data.events;
            if (data.defaultLineups && currentTeamId) {
                try { localStorage.setItem(`salibandy_default_lineups_${currentTeamId}`, JSON.stringify(data.defaultLineups)); } catch(e) {}
                if (activeEventId === '__default__') lineups = data.defaultLineups;
            }
            if (data.defaultReserves && currentTeamId) {
                try { localStorage.setItem(`salibandy_default_reserves_${currentTeamId}`, JSON.stringify(data.defaultReserves)); } catch(e) {}
            }
            if (data.eventLineups && currentTeamId) {
                try { localStorage.setItem(`salibandy_event_lineups_${currentTeamId}`, JSON.stringify(data.eventLineups)); } catch(e) {}
                if (activeEventId && activeEventId !== '__default__' && data.eventLineups[activeEventId]) {
                    lineups = data.eventLineups[activeEventId];
                }
            }
            if (data.eventReserves && currentTeamId) {
                try { localStorage.setItem(`salibandy_event_reserves_${currentTeamId}`, JSON.stringify(data.eventReserves)); } catch(e) {}
            }

            // Cache normalized incoming payload so local client doesn't bounce it back
            const incomingComp = {
                teamName: cleanSharedName,
                teamMeta: meta,
                roster: roster,
                lineupConfigs: lineupConfigs,
                lineups: lineups,
                reserves: lineupReserves,
                drawings: lineupDrawings,
                positions: lineupCourtPositions,
                balls: lineupBalls,
                cones: lineupCones,
                opponents: lineupOpponents,
                extraPlayers: lineupExtraPlayers,
                textNotes: lineupTextNotes,
                gridPaper: lineupGridPaper,
                pages: lineupPages,
                events: teamEvents,
                deletedPlayerIds: data.deletedPlayerIds || []
            };
            lastPushedSharedPayloadMap.set(shareId, JSON.stringify(incomingComp));

            saveStateLocalOnly();

            applyThemeAndSettings();
            renderTeamDropdown();
            renderTabs();
            renderTacticalPageBadges();
            updateRosterCounters();
            renderRoster();
            if (activeLineupKey === 'summary') {
                renderSummaryView();
            } else if (activeLineupKey === 'live') {
                renderLiveView();
            } else {
                renderActiveLineupSlots();
                renderCourtBoards();
            }
            updateCloudSyncBadge(true);
            showToast('Valmentajan tekemät muutokset päivitetty! 🔄');
        }, err => {
            console.warn('Shared team listener error:', err);
        });
    }

    // ==========================================
    // INITIALIZATION & REAL-TIME FIREBASE SYNC SETUP
    // ==========================================
    function init() {
        applyThemeAndSettings();

        renderTeamDropdown();
        renderTabs();
        renderTacticalPageBadges();
        bindEvents();
        initFirebaseAuth();
        checkUrlSharing();
        updateRosterCounters();
        renderRoster();
        renderActiveLineupSlots();
        renderCourtBoards();

        // v39.0: Mobile UI, PWA & Network
        initMobileUI();
        initNetworkStatus();
        initPWAInstall();
        initMobileMorePanel();

        // Background auto-fetch of events if team has eventsUrl and events are empty or stale (> 2 min)
        const initTeam = teams.find(t => t.id === currentTeamId);
        const initUrl = initTeam ? (initTeam.eventsUrl || initTeam.nimenhuutoUrl || initTeam.myclubUrl || '') : '';
        if (initUrl) {
            const lastFetch = parseInt(loadFromStorage(`salibandy_events_last_fetch_${currentTeamId}`, '0'), 10) || 0;
            if (Date.now() - lastFetch > 2 * 60 * 1000) {
                setTimeout(() => {
                    fetchAndSyncEvents(initUrl, true);
                }, 100);
            }
        }
    }

    // ==========================================
    // MOBILE UI MODE (v39.2 & Z Fold 5 Adaptive)
    // ==========================================
    function initMobileUI() {
        // Auto-detect UI mode dynamically based on viewport width (covers Z Fold 5 fold/unfold)
        const userManualOverride = loadFromStorage('salibandy_ui_mode_user_override', false);
        if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
            currentUIMode = 'desktop';
        } else if (!userManualOverride) {
            const isPhone = (typeof window !== 'undefined') && (window.innerWidth < 768);
            currentUIMode = isPhone ? 'mobile' : 'desktop';
        }

        applyUIMode(currentUIMode);
        bindMobileNavEvents();
        bindTabsScrollArrows();

        const headerToggleBtn = document.getElementById('btn-header-ui-mode');
        if (headerToggleBtn) {
            headerToggleBtn.addEventListener('click', toggleUIMode);
        }

        // Live responsive listener for foldable screens (Samsung Galaxy Z Fold 5 etc)
        if (typeof window !== 'undefined') {
            window.addEventListener('resize', () => {
                const userOverride = loadFromStorage('salibandy_ui_mode_user_override', false);
                if (window.innerWidth >= 1024) {
                    if (currentUIMode !== 'desktop') {
                        applyUIMode('desktop');
                    }
                } else if (!userOverride) {
                    const shouldBePhone = (window.innerWidth < 768);
                    const newMode = shouldBePhone ? 'mobile' : 'desktop';
                    if (currentUIMode !== newMode) {
                        applyUIMode(newMode);
                    }
                }
            });
            window.addEventListener('orientationchange', () => {
                setTimeout(() => {
                    const page = getCurrentPage();
                    if (page && page.courts) {
                        page.courts.forEach(court => initCourtBoardInstance(court.id));
                    }
                }, 100);
            });
        }
    }

    function bindTabsScrollArrows() {
        const leftBtn = document.getElementById('btn-scroll-tabs-left');
        const rightBtn = document.getElementById('btn-scroll-tabs-right');
        const container = document.getElementById('tabs-scroll-container');
        if (!container) return;

        if (leftBtn) {
            leftBtn.onclick = () => {
                container.scrollBy({ left: -200, behavior: 'smooth' });
            };
        }
        if (rightBtn) {
            rightBtn.onclick = () => {
                container.scrollBy({ left: 200, behavior: 'smooth' });
            };
        }
    }

    function applyUIMode(mode) {
        currentUIMode = mode;
        localStorage.setItem('salibandy_ui_mode', JSON.stringify(mode));

        if (mode === 'mobile') {
            document.body.classList.add('mobile-ui');
            document.body.setAttribute('data-mobile-tab', activeMobileTab);
        } else {
            document.body.classList.remove('mobile-ui');
            document.body.removeAttribute('data-mobile-tab');
        }

        // Update header button text
        const headerToggleBtn = document.getElementById('btn-header-ui-mode');
        if (headerToggleBtn) {
            headerToggleBtn.innerHTML = (mode === 'mobile') ? '🖥️ Työpöytätila' : '📱 Mobiilitila';
            headerToggleBtn.title = (mode === 'mobile') ? 'Vaihda laajaan 3-sarakkeen työpöytänäkymään' : 'Vaihda optimoituun mobiilinäkymään';
        }

        // Update the UI mode toggle switch if present
        const toggleSwitch = document.querySelector('.ui-mode-switch');
        if (toggleSwitch) {
            toggleSwitch.classList.toggle('is-mobile', mode === 'mobile');
        }

        // Re-measure courts across layout settlement phases
        const refresh = () => {
            const page = getCurrentPage();
            if (page && page.courts) {
                page.courts.forEach(court => {
                    initCourtBoardInstance(court.id);
                });
            }
        };
        refresh();
        requestAnimationFrame(refresh);
        setTimeout(refresh, 80);
        setTimeout(refresh, 250);
    }

    function switchMobileTab(tab) {
        activeMobileTab = tab;
        document.body.setAttribute('data-mobile-tab', tab);

        // If user taps Live, switch to live view
        if (tab === 'live') {
            switchTab('live');
        } else if ((tab === 'court' || tab === 'roster' || tab === 'lineup') && (activeLineupKey === 'summary' || activeLineupKey === 'live')) {
            switchTab('1');
        }

        // Update bottom nav active state
        document.querySelectorAll('.mobile-nav-btn').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-mobile-tab') === tab);
        });

        // If switching to court, multi-phase refresh guarantees instant draw on mobile/Z Fold
        if (tab === 'court') {
            const refresh = () => {
                const page = getCurrentPage();
                if (page && page.courts) {
                    page.courts.forEach(court => {
                        initCourtBoardInstance(court.id);
                    });
                }
            };
            refresh();
            requestAnimationFrame(refresh);
            setTimeout(refresh, 60);
            setTimeout(refresh, 200);
            setTimeout(refresh, 500);
        }

        // If more tab, make sure more panel is built
        if (tab === 'more') {
            initMobileMorePanel();
        }
    }

    function toggleUIMode() {
        const newMode = currentUIMode === 'mobile' ? 'desktop' : 'mobile';
        localStorage.setItem('salibandy_ui_mode_user_override', JSON.stringify(true));
        applyUIMode(newMode);
        showToast(newMode === 'mobile' ? '📱 Mobiili-tila aktivoitu' : '🖥️ Työpöytä-tila aktivoitu');
    }

    function bindMobileNavEvents() {
        const bottomNav = document.getElementById('mobile-bottom-nav');
        if (!bottomNav) return;

        bottomNav.addEventListener('click', (e) => {
            const btn = e.target.closest('.mobile-nav-btn');
            if (!btn) return;
            const tab = btn.getAttribute('data-mobile-tab');
            if (tab) switchMobileTab(tab);
        });
    }

    async function forceAppRefreshAndSync() {
        showToast('Päivitetään ja ladataan uusin versio... 🔄');
        try {
            if ('serviceWorker' in navigator) {
                const regs = await navigator.serviceWorker.getRegistrations();
                for (const reg of regs) {
                    await reg.update();
                    if (reg.waiting) {
                        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
                    }
                }
            }
            if ('caches' in window) {
                const keys = await caches.keys();
                for (const key of keys) {
                    await caches.delete(key);
                }
            }
        } catch (err) {
            console.warn('Cache refresh error:', err);
        }

        setTimeout(() => {
            window.location.reload();
        }, 200);
    }

    function initMobileMorePanel() {
        const workspace = document.querySelector('.main-workspace');
        if (!workspace) return;
        let morePanel = document.getElementById('mobile-more-panel');
        if (morePanel) return;

        morePanel = document.createElement('div');
        morePanel.id = 'mobile-more-panel';
        morePanel.className = 'mobile-more-panel';
        morePanel.innerHTML = `
            <div class="ui-mode-toggle">
                <span class="ui-mode-toggle-label">📱 Mobiili-käyttöliittymä</span>
                <button class="ui-mode-switch ${currentUIMode === 'mobile' ? 'is-mobile' : ''}" id="btn-ui-mode-toggle" title="Vaihda Desktop / Mobiili"></button>
            </div>
            <button class="mobile-action-btn highlight-refresh" data-action="force-refresh" style="background: rgba(59, 130, 246, 0.18); border-color: rgba(59, 130, 246, 0.4); color: #93c5fd;">
                <span class="mobile-action-icon">🔄</span> Päivitä ja lataa uusin versio
            </button>
            <button class="mobile-action-btn" data-action="sync-cloud">
                <span class="mobile-action-icon">☁️</span> Synkronoi pilveen heti
            </button>
            <button class="mobile-action-btn" data-action="open-settings-modal">
                <span class="mobile-action-icon">⚙️</span> Asetukset & Varmuuskopiot
            </button>
            <button class="mobile-action-btn" data-action="open-auth-modal">
                <span class="mobile-action-icon">🔑</span> Kirjaudu pilveen
            </button>
            <button class="mobile-action-btn" data-action="open-share-modal">
                <span class="mobile-action-icon">🔗</span> Jaa joukkue linkillä
            </button>
            <button class="mobile-action-btn" data-action="add-player">
                <span class="mobile-action-icon">➕</span> Lisää uusi pelaaja
            </button>
            <button class="mobile-action-btn" data-action="export-text">
                <span class="mobile-action-icon">📋</span> Kopioi kokoonpanoteksti
            </button>
            <button class="mobile-action-btn" data-action="import-photo">
                <span class="mobile-action-icon">📷</span> Lue nimilista kuvasta
            </button>
            <button class="mobile-action-btn" data-action="customize-team">
                <span class="mobile-action-icon">🎨</span> Kustomoi joukkueen värejä
            </button>
            <button class="mobile-action-btn" data-action="new-team">
                <span class="mobile-action-icon">🏑</span> Luo uusi joukkue
            </button>
            <div style="padding: 12px 0; text-align: center; opacity: 0.5; font-size: 0.72rem; font-family: var(--font-heading);">
                Kentälliset v83.0 – PWA Offline Ready 🏑
            </div>
        `;
        workspace.appendChild(morePanel);

        // Bind events
        morePanel.addEventListener('click', (e) => {
            const btn = e.target.closest('.mobile-action-btn');
            if (!btn) return;
            const action = btn.getAttribute('data-action');
            if (action === 'force-refresh') {
                forceAppRefreshAndSync();
            } else if (action === 'sync-cloud') {
                forceCloudSync();
            } else if (action === 'open-settings-modal') {
                document.getElementById('settings-modal')?.classList.add('active');
            } else if (action === 'open-auth-modal') {
                document.getElementById('auth-modal')?.classList.add('active');
            } else if (action === 'user-logout') {
                handleLogout();
            } else if (action === 'open-share-modal') {
                openShareModal();
            } else if (action === 'add-player') {
                document.getElementById('btn-add-player')?.click();
            } else if (action === 'export-text') {
                document.getElementById('btn-export-text')?.click();
            } else if (action === 'import-photo') {
                document.getElementById('btn-import-photo')?.click();
            } else if (action === 'customize-team') {
                document.getElementById('btn-customize-team')?.click();
            } else if (action === 'new-team') {
                document.getElementById('btn-new-team')?.click();
            }
        });

        const uiToggle = document.getElementById('btn-ui-mode-toggle');
        if (uiToggle) {
            uiToggle.addEventListener('click', toggleUIMode);
        }
    }

    // ==========================================
    // NETWORK STATUS & PWA INSTALL (v39.0)
    // ==========================================
    function initNetworkStatus() {
        if (typeof window === 'undefined') return;

        const banner = document.getElementById('network-status-banner');

        function updateNetworkBanner() {
            if (!banner) return;
            isAppOnline = navigator.onLine;

            banner.classList.remove('is-offline', 'is-syncing', 'is-synced');
            
            if (!isAppOnline) {
                banner.classList.add('is-offline');
                banner.querySelector('.network-status-icon').textContent = '✈️';
                banner.querySelector('.network-status-text').textContent = 'Offline-tila – muutokset tallennetaan paikallisesti';
            }
        }

        window.addEventListener('online', () => {
            isAppOnline = true;
            if (banner) {
                banner.classList.remove('is-offline');
                banner.classList.add('is-synced');
                banner.querySelector('.network-status-icon').textContent = '✅';
                banner.querySelector('.network-status-text').textContent = 'Verkko palasi – synkronoidaan...';
                setTimeout(() => {
                    banner.classList.remove('is-synced');
                }, 3000);
            }
            showToast('🌐 Verkko palasi! Tiedot synkronoidaan.');
            updateCloudSyncBadge(!!currentUser);
        });

        window.addEventListener('offline', () => {
            isAppOnline = false;
            updateNetworkBanner();
            showToast('✈️ Offline-tila – muutokset tallentuvat paikallisesti');
        });

        updateNetworkBanner();
    }

    function initPWAInstall() {
        if (typeof window === 'undefined') return;

        // Capture the install prompt
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            deferredInstallPrompt = e;

            // Show our custom install banner
            const banner = document.getElementById('pwa-install-banner');
            if (banner) {
                banner.style.display = 'flex';
            }
        });

        // Install button click
        const installBtn = document.getElementById('btn-pwa-install');
        if (installBtn) {
            installBtn.addEventListener('click', async () => {
                if (!deferredInstallPrompt) return;
                deferredInstallPrompt.prompt();
                const result = await deferredInstallPrompt.userChoice;
                if (result.outcome === 'accepted') {
                    showToast('📲 Kentälliset asennettu! Löydät sen aloitusnäytöltäsi.');
                }
                deferredInstallPrompt = null;
                const banner = document.getElementById('pwa-install-banner');
                if (banner) banner.style.display = 'none';
            });
        }

        // Dismiss button
        const dismissBtn = document.getElementById('btn-pwa-dismiss');
        if (dismissBtn) {
            dismissBtn.addEventListener('click', () => {
                const banner = document.getElementById('pwa-install-banner');
                if (banner) banner.style.display = 'none';
                deferredInstallPrompt = null;
            });
        }

        // Detect if already running as PWA
        if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) {
            console.log('[PWA] Running in standalone mode (installed).');
        }
    }

    function sanitizeDrawings(drawingsObj) {
        if (!drawingsObj || typeof drawingsObj !== 'object') return {};
        Object.keys(drawingsObj).forEach(lk => {
            if (Array.isArray(drawingsObj[lk])) {
                drawingsObj[lk].forEach(draw => {
                    if (!draw.id) draw.id = 'draw_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);
                    if (!draw.pointsPct && draw.points && Array.isArray(draw.points)) {
                        const courtWidth = 800;
                        const courtHeight = 400;
                        draw.pointsPct = draw.points.map(p => ({
                            x: Math.round(((p.x / courtWidth) * 100) * 10) / 10,
                            y: Math.round(((p.y / courtHeight) * 100) * 10) / 10
                        }));
                    }
                });
            }
        });
        return drawingsObj;
    }

    function initFirebaseAuth() {
        if (typeof window === 'undefined' || !window.SalibandyFirebase) {
            updateCloudSyncBadge(false);
            return;
        }

        window.SalibandyFirebase.whenReady().then(({ auth }) => {
            // Check redirect result first (mobile Google login redirect)
            window.SalibandyFirebase.handleRedirectResult().then((redirectUser) => {
                if (redirectUser) {
                    currentUser = redirectUser;
                    updateAuthUI();
                    showToast(`Kirjauduttu sisään Google-tilillä: ${redirectUser.email} 🎉`);
                    listenToCloudFirestore(redirectUser);
                }
            });

            // Listen to persistent auth state
            auth.onAuthStateChanged((user) => {
                currentUser = user;
                updateAuthUI();
                if (user) {
                    listenToCloudFirestore(user);
                } else {
                    if (unsubscribeFirestore) {
                        unsubscribeFirestore();
                        unsubscribeFirestore = null;
                    }
                    updateCloudSyncBadge(false);
                }
            });
        }).catch(err => {
            console.warn('[Auth] Firebase ready wait error:', err);
            updateCloudSyncBadge(false);
        });
    }

    function updateAuthUI() {
        // 1. Desktop / Header auth widget
        const userAuthStatusWrapper = document.getElementById('user-auth-status');
        if (userAuthStatusWrapper) {
            if (currentUser) {
                userAuthStatusWrapper.innerHTML = `
                    <div class="user-profile-badge">
                        <span>👤</span>
                        <span class="user-email-text" title="${escapeHtml(currentUser.email)}">${escapeHtml(currentUser.email)}</span>
                        <button class="btn-xs btn-outline danger-text" id="btn-user-logout" title="Kirjaudu ulos">🔴 Ulos</button>
                    </div>
                `;
                document.getElementById('btn-user-logout')?.addEventListener('click', handleLogout);
                updateCloudSyncBadge(true);
            } else {
                userAuthStatusWrapper.innerHTML = `
                    <button class="btn btn-sm btn-outline" id="btn-open-auth-modal">
                        🔑 Kirjaudu pilveen
                    </button>
                `;
                document.getElementById('btn-open-auth-modal')?.addEventListener('click', () => {
                    document.getElementById('auth-modal')?.classList.add('active');
                });
                updateCloudSyncBadge(false);
            }
        }

        // 2. Mobile More Panel auth button
        const mobileAuthBtn = document.querySelector('#mobile-more-panel [data-action="open-auth-modal"], #mobile-more-panel [data-action="user-logout"]');
        if (mobileAuthBtn) {
            if (currentUser) {
                mobileAuthBtn.innerHTML = `<span class="mobile-action-icon">👤</span> ${escapeHtml(currentUser.email)} (Kirjaudu ulos)`;
                mobileAuthBtn.setAttribute('data-action', 'user-logout');
                mobileAuthBtn.style.color = '#93c5fd';
            } else {
                mobileAuthBtn.innerHTML = `<span class="mobile-action-icon">🔑</span> Kirjaudu pilveen`;
                mobileAuthBtn.setAttribute('data-action', 'open-auth-modal');
                mobileAuthBtn.style.color = '';
            }
        }
    }

    function updateCloudSyncBadge(isCloudActive) {
        const cloudSyncBadge = document.getElementById('cloud-sync-badge');
        if (cloudSyncBadge) {
            if (isCloudActive) {
                cloudSyncBadge.className = 'cloud-sync-badge';
                cloudSyncBadge.innerHTML = '☁️ Synkronoitu';
                cloudSyncBadge.title = 'Pilvisynkronointi on aktiivinen. Kaikki muutokset tallentuvat automaattisesti!';
                cloudSyncBadge.style.cursor = 'pointer';
            } else {
                cloudSyncBadge.className = 'cloud-sync-badge is-offline';
                cloudSyncBadge.innerHTML = '💻 Paikallinen';
                cloudSyncBadge.title = 'Kirjaudu sisään synkronoidaksesi pilveen';
                cloudSyncBadge.style.cursor = 'pointer';
            }
        }


    }

    function handleLogout() {
        if (typeof window !== 'undefined' && window.SalibandyFirebase) {
            if (unsubscribeFirestore) {
                unsubscribeFirestore();
                unsubscribeFirestore = null;
            }
            window.SalibandyFirebase.logout().then(() => {
                showToast('Kirjauduttu ulos pilvipalvelusta.');
                currentUser = null;
                updateAuthUI();
                updateCloudSyncBadge(false);
            }).catch(err => {
                console.warn('Logout error:', err);
            });
        }
    }

    // ==========================================
    // COMPLETE REAL-TIME BI-DIRECTIONAL CLOUD SYNC
    // ==========================================
    function buildFullCloudPayload() {
        const rostersMap = {};
        const configsMap = {};
        const lineupsMap = {};
        const reservesMap = {};
        const drawingsMap = {};
        const positionsMap = {};
        const ballsMap = {};
        const conesMap = {};
        const opponentsMap = {};
        const extraPlayersMap = {};
        const textNotesMap = {};
        const gridPaperMap = {};
        const pagesMap = {};
        const eventsMap = {};
        const defaultLineupsMap = {};
        const defaultReservesMap = {};
        const eventLineupsMap = {};
        const eventReservesMap = {};

        teams.forEach(t => {
            if (!t || !t.id || deletedTeamIds.includes(t.id)) return;
            const tId = t.id;
            rostersMap[tId] = (tId === currentTeamId) ? roster : loadRosterForTeam(tId);
            configsMap[tId] = (tId === currentTeamId) ? lineupConfigs : loadLineupConfigs(tId);
            lineupsMap[tId] = (tId === currentTeamId) ? lineups : loadLineupsForTeam(tId, configsMap[tId]);
            reservesMap[tId] = (tId === currentTeamId) ? lineupReserves : loadFromStorage(`salibandy_reserves_${tId}`, {});
            drawingsMap[tId] = (tId === currentTeamId) ? lineupDrawings : loadFromStorage(`salibandy_drawings_${tId}`, {});
            positionsMap[tId] = (tId === currentTeamId) ? lineupCourtPositions : loadFromStorage(`salibandy_positions_${tId}`, {});
            ballsMap[tId] = (tId === currentTeamId) ? lineupBalls : loadFromStorage(`salibandy_balls_${tId}`, {});
            conesMap[tId] = (tId === currentTeamId) ? lineupCones : loadFromStorage(`salibandy_cones_${tId}`, {});
            opponentsMap[tId] = (tId === currentTeamId) ? lineupOpponents : loadFromStorage(`salibandy_opponents_${tId}`, {});
            extraPlayersMap[tId] = (tId === currentTeamId) ? lineupExtraPlayers : loadFromStorage(`salibandy_extra_players_${tId}`, {});
            textNotesMap[tId] = (tId === currentTeamId) ? lineupTextNotes : loadFromStorage(`salibandy_text_notes_${tId}`, {});
            gridPaperMap[tId] = (tId === currentTeamId) ? lineupGridPaper : loadFromStorage(`salibandy_grid_paper_${tId}`, {});
            pagesMap[tId] = (tId === currentTeamId) ? lineupPages : loadFromStorage(`salibandy_pages_${tId}`, {});
            eventsMap[tId] = (tId === currentTeamId) ? teamEvents : loadFromStorage(`salibandy_events_${tId}`, []);
            defaultLineupsMap[tId] = loadFromStorage(`salibandy_default_lineups_${tId}`, {});
            defaultReservesMap[tId] = loadFromStorage(`salibandy_default_reserves_${tId}`, {});
            eventLineupsMap[tId] = loadFromStorage(`salibandy_event_lineups_${tId}`, {});
            eventReservesMap[tId] = loadFromStorage(`salibandy_event_reserves_${tId}`, {});
        });

        const serverTs = (typeof window !== 'undefined' && window.firebase && window.firebase.firestore && window.firebase.firestore.FieldValue)
            ? window.firebase.firestore.FieldValue.serverTimestamp() : new Date();

        const payload = {
            email: currentUser ? currentUser.email : '',
            updatedAt: serverTs,
            _lastModifiedBy: clientInstanceId,
            _lastModifiedAt: Date.now(),
            deletedTeamIds: deletedTeamIds,
            teams: teams.filter(t => t && t.id && !deletedTeamIds.includes(t.id)),
            currentTeamId: currentTeamId,
            rosters: rostersMap,
            lineupConfigs: configsMap,
            lineups: lineupsMap,
            reserves: reservesMap,
            drawings: drawingsMap,
            positions: positionsMap,
            balls: ballsMap,
            cones: conesMap,
            opponents: opponentsMap,
            extraPlayers: extraPlayersMap,
            textNotes: textNotesMap,
            gridPaper: gridPaperMap,
            pages: pagesMap,
            events: eventsMap,
            defaultLineups: defaultLineupsMap,
            defaultReserves: defaultReservesMap,
            eventLineups: eventLineupsMap,
            eventReserves: eventReservesMap
        };
        const safePayload = JSON.parse(JSON.stringify(payload, (k, v) => (v === undefined ? null : v)));
        safePayload.updatedAt = serverTs;
        return safePayload;
    }

    function forceCloudSync() {
        if (!currentUser || !window.SalibandyFirebase || !window.SalibandyFirebase.isReady()) {
            showToast('Kirjaudu sisään synkronoidaksesi pilveen.');
            document.getElementById('auth-modal')?.classList.add('active');
            return;
        }

        const db = window.SalibandyFirebase.getDb();
        const payload = buildFullCloudPayload();

        let totalPlayersCount = 0;
        teams.forEach(t => {
            const r = (t.id === currentTeamId) ? roster : loadRosterForTeam(t.id);
            totalPlayersCount += r.length;
        });

        (Core ? Core.writeUserCloudWithSubcollections(db, currentUser.uid, payload) : db.collection('users').doc(currentUser.uid).set(payload))
            .then(() => {
                updateCloudSyncBadge(true);
                showToast(`🎉 Kaikki ${teams.length} joukkuetta, ${totalPlayersCount} pelaajaa ja kentälliset tallennettu pilveen!`);
            })
            .catch(err => {
                console.error('Firestore force sync error:', err);
                showToast('Pilvitallennusvirhe: ' + err.message);
            });
    }

    let lastLoadedCloudPayloadString = '';

    function listenToCloudFirestore(user) {
        if (!window.SalibandyFirebase || !window.SalibandyFirebase.isReady()) return;
        const db = window.SalibandyFirebase.getDb();
        const userRef = db.collection('users').doc(user.uid);

        if (unsubscribeFirestore) unsubscribeFirestore();

        unsubscribeFirestore = userRef.onSnapshot({ includeMetadataChanges: true }, async (doc) => {
            // Ignore uncommitted local writes
            if (doc.metadata && doc.metadata.hasPendingWrites) {
                return;
            }

            if (isCloudLoading) return;

            if (!doc.exists) {
                isCloudLoading = true;
                const initialPayload = buildFullCloudPayload();
                lastLoadedCloudPayloadString = JSON.stringify(initialPayload);
                userRef.set(initialPayload, { merge: true }).then(() => {
                    updateCloudSyncBadge(true);
                    isCloudLoading = false;
                }).catch(err => {
                    console.warn('First time Firestore doc write error:', err);
                    isCloudLoading = false;
                });
                return;
            }

            let cloudData = doc.data();
            if (!cloudData) return;
            if (Core && (cloudData.usesTeamSubcollection || cloudData.rootStrippedForSize)) {
                cloudData = await Core.mergeTeamSubcollectionsIntoCloudData(db, user.uid, cloudData);
            }

            // If this snapshot was created by OUR OWN client instance, NEVER reload the DOM!
            if (cloudData._lastModifiedBy === clientInstanceId) {
                updateCloudSyncBadge(true);
                return;
            }

            // Skip snapshot if local mutation occurred AFTER remote personal doc timestamp
            const cloudTs = Number(cloudData._lastModifiedAt) || (cloudData.updatedAt && typeof cloudData.updatedAt.toMillis === 'function' ? cloudData.updatedAt.toMillis() : (cloudData.updatedAt && cloudData.updatedAt.seconds ? cloudData.updatedAt.seconds * 1000 : 0));
            if (cloudTs && lastLocalMutationAt && cloudTs < lastLocalMutationAt) {
                console.log(`[Advanced][${clientInstanceId}] Ignoring stale personal cloud snapshot (${cloudTs} < ${lastLocalMutationAt})`);
                return;
            }

            // Also ignore if a local mutation just happened in the last 2.5 seconds
            if (lastLocalMutationAt && (Date.now() - lastLocalMutationAt < 2500)) {
                console.log(`[Advanced][${clientInstanceId}] Ignoring personal cloud snapshot due to recent local mutation within 2.5s`);
                return;
            }

            // If user is currently dragging or interacting on the screen, skip tearing down the DOM
            if (isAnyDraggingActive || document.querySelector('.is-dragging') || draggedLiveSlot || draggedLineupSlot) {
                return;
            }

            const incomingStr = JSON.stringify(cloudData);
            if (incomingStr === lastLoadedCloudPayloadString) {
                return;
            }
            lastLoadedCloudPayloadString = incomingStr;

            // 1. Sync tombstones (deletedTeamIds)
            if (cloudData.deletedTeamIds && Array.isArray(cloudData.deletedTeamIds)) {
                const incomingDeleted = new Set([...deletedTeamIds, ...cloudData.deletedTeamIds]);
                deletedTeamIds = Array.from(incomingDeleted).filter(Boolean);
                localStorage.setItem('salibandy_deleted_team_ids', JSON.stringify(deletedTeamIds));
            }

            if (!cloudData.rosters || !cloudData.lineups) {
                const fullPayload = buildFullCloudPayload();
                userRef.set(fullPayload);
            }

            isCloudLoading = true;

            if (cloudData.teams && Array.isArray(cloudData.teams)) {
                const cleanCloudTeams = cloudData.teams.filter(t => t && t.id && !deletedTeamIds.includes(t.id));
                const params = (typeof window !== 'undefined' && window.location && window.location.search) ? new URLSearchParams(window.location.search) : null;
                const urlTeamShare = params ? params.get('teamShare') : null;
                const combined = deduplicateTeams(cleanCloudTeams.concat(teams));
                teams = filterPermittedTeams(combined, urlTeamShare);

                // Protect active shared team: don't switch away if currently viewing a shared team
                const curTeamObj = teams.find(t => t.id === currentTeamId);
                const isViewingShared = !!(urlTeamShare || currentSharedTeamId || (curTeamObj && (curTeamObj.shareId || curTeamObj.isShared)));

                if (!isViewingShared) {
                    if (cloudData.currentTeamId && teams.some(t => t.id === cloudData.currentTeamId)) {
                        currentTeamId = cloudData.currentTeamId;
                    } else if (!teams.some(t => t.id === currentTeamId)) {
                        currentTeamId = (teams.length > 0) ? teams[0].id : null;
                    }
                }
            }

            const curTeam = teams.find(t => t.id === currentTeamId);
            const isCurShared = !!(curTeam && (curTeam.isShared || curTeam.shareId || curTeam.cloudSynced));

            if (cloudData.rosters) {
                Object.keys(cloudData.rosters).forEach(tId => {
                    if (deletedTeamIds.includes(tId)) {
                        localStorage.removeItem(`salibandy_roster_${tId}`);
                        return;
                    }
                    if (tId === currentTeamId && isCurShared) {
                        return;
                    }
                    const delIds = getDeletedPlayerIds(tId);
                    let cloudRoster = (cloudData.rosters[tId] || []).filter(p => p && !delIds.includes(p.id));
                    let localRoster = loadFromStorage(`salibandy_roster_${tId}`, []).filter(p => p && !delIds.includes(p.id));

                    const mergedRosterMap = {};
                    cloudRoster.forEach(p => { mergedRosterMap[p.id] = p; });
                    localRoster.forEach(p => {
                        if (!mergedRosterMap[p.id]) {
                            mergedRosterMap[p.id] = p;
                        }
                    });

                    const finalRoster = Object.values(mergedRosterMap).filter(p => p && !delIds.includes(p.id));
                    localStorage.setItem(`salibandy_roster_${tId}`, JSON.stringify(finalRoster));
                });
            }

            if (cloudData.lineupConfigs) {
                Object.keys(cloudData.lineupConfigs).forEach(tId => {
                    if (deletedTeamIds.includes(tId)) {
                        localStorage.removeItem(`salibandy_lineup_configs_${tId}`);
                        return;
                    }
                    if (tId === currentTeamId && isCurShared) {
                        return;
                    }
                    localStorage.setItem(`salibandy_lineup_configs_${tId}`, JSON.stringify(cloudData.lineupConfigs[tId]));
                });
            }
            if (cloudData.lineups) {
                Object.keys(cloudData.lineups).forEach(tId => {
                    if (deletedTeamIds.includes(tId)) {
                        localStorage.removeItem(`salibandy_lineups_${tId}`);
                        return;
                    }
                    if (tId === currentTeamId && isCurShared) {
                        return;
                    }
                    localStorage.setItem(`salibandy_lineups_${tId}`, JSON.stringify(cloudData.lineups[tId]));
                });
            }
            if (cloudData.reserves) {
                Object.keys(cloudData.reserves).forEach(tId => {
                    if (deletedTeamIds.includes(tId)) {
                        localStorage.removeItem(`salibandy_reserves_${tId}`);
                        return;
                    }
                    if (tId === currentTeamId && isCurShared) {
                        return;
                    }
                    localStorage.setItem(`salibandy_reserves_${tId}`, JSON.stringify(cloudData.reserves[tId]));
                });
            }
            if (cloudData.drawings) {
                Object.keys(cloudData.drawings).forEach(tId => {
                    if (deletedTeamIds.includes(tId)) {
                        localStorage.removeItem(`salibandy_drawings_${tId}`);
                        return;
                    }
                    const sanitized = sanitizeDrawings(cloudData.drawings[tId]);
                    localStorage.setItem(`salibandy_drawings_${tId}`, JSON.stringify(sanitized));
                });
            }
            if (cloudData.positions) {
                Object.keys(cloudData.positions).forEach(tId => {
                    if (deletedTeamIds.includes(tId)) {
                        localStorage.removeItem(`salibandy_positions_${tId}`);
                        return;
                    }
                    localStorage.setItem(`salibandy_positions_${tId}`, JSON.stringify(cloudData.positions[tId]));
                });
            }
            if (cloudData.balls) {
                Object.keys(cloudData.balls).forEach(tId => {
                    if (deletedTeamIds.includes(tId)) {
                        localStorage.removeItem(`salibandy_balls_${tId}`);
                        return;
                    }
                    localStorage.setItem(`salibandy_balls_${tId}`, JSON.stringify(cloudData.balls[tId]));
                });
            }
            if (cloudData.cones) {
                Object.keys(cloudData.cones).forEach(tId => {
                    if (deletedTeamIds.includes(tId)) {
                        localStorage.removeItem(`salibandy_cones_${tId}`);
                        return;
                    }
                    localStorage.setItem(`salibandy_cones_${tId}`, JSON.stringify(cloudData.cones[tId]));
                });
            }
            if (cloudData.opponents) {
                Object.keys(cloudData.opponents).forEach(tId => {
                    if (deletedTeamIds.includes(tId)) {
                        localStorage.removeItem(`salibandy_opponents_${tId}`);
                        return;
                    }
                    localStorage.setItem(`salibandy_opponents_${tId}`, JSON.stringify(cloudData.opponents[tId]));
                });
            }
            if (cloudData.extraPlayers) {
                Object.keys(cloudData.extraPlayers).forEach(tId => {
                    if (deletedTeamIds.includes(tId)) {
                        localStorage.removeItem(`salibandy_extra_players_${tId}`);
                        return;
                    }
                    localStorage.setItem(`salibandy_extra_players_${tId}`, JSON.stringify(cloudData.extraPlayers[tId]));
                });
            }
            if (cloudData.textNotes) {
                Object.keys(cloudData.textNotes).forEach(tId => {
                    if (deletedTeamIds.includes(tId)) {
                        localStorage.removeItem(`salibandy_text_notes_${tId}`);
                        return;
                    }
                    localStorage.setItem(`salibandy_text_notes_${tId}`, JSON.stringify(cloudData.textNotes[tId]));
                });
            }
            if (cloudData.pages) {
                Object.keys(cloudData.pages).forEach(tId => {
                    if (deletedTeamIds.includes(tId)) {
                        localStorage.removeItem(`salibandy_pages_${tId}`);
                        return;
                    }
                    localStorage.setItem(`salibandy_pages_${tId}`, JSON.stringify(cloudData.pages[tId]));
                });
            }
            if (cloudData.gridPaper) {
                Object.keys(cloudData.gridPaper).forEach(tId => {
                    if (deletedTeamIds.includes(tId)) {
                        localStorage.removeItem(`salibandy_grid_paper_${tId}`);
                        return;
                    }
                    localStorage.setItem(`salibandy_grid_paper_${tId}`, JSON.stringify(cloudData.gridPaper[tId]));
                });
            }
            if (cloudData.events) {
                Object.keys(cloudData.events).forEach(tId => {
                    if (deletedTeamIds.includes(tId)) {
                        localStorage.removeItem(`salibandy_events_${tId}`);
                        return;
                    }
                    localStorage.setItem(`salibandy_events_${tId}`, JSON.stringify(cloudData.events[tId]));
                });
            }
            if (cloudData.defaultLineups) {
                Object.keys(cloudData.defaultLineups).forEach(tId => {
                    if (deletedTeamIds.includes(tId)) {
                        localStorage.removeItem(`salibandy_default_lineups_${tId}`);
                        return;
                    }
                    if (tId === currentTeamId && isCurShared) return;
                    localStorage.setItem(`salibandy_default_lineups_${tId}`, JSON.stringify(cloudData.defaultLineups[tId]));
                });
            }
            if (cloudData.defaultReserves) {
                Object.keys(cloudData.defaultReserves).forEach(tId => {
                    if (deletedTeamIds.includes(tId)) {
                        localStorage.removeItem(`salibandy_default_reserves_${tId}`);
                        return;
                    }
                    if (tId === currentTeamId && isCurShared) return;
                    localStorage.setItem(`salibandy_default_reserves_${tId}`, JSON.stringify(cloudData.defaultReserves[tId]));
                });
            }
            if (cloudData.eventLineups) {
                Object.keys(cloudData.eventLineups).forEach(tId => {
                    if (deletedTeamIds.includes(tId)) {
                        localStorage.removeItem(`salibandy_event_lineups_${tId}`);
                        return;
                    }
                    if (tId === currentTeamId && isCurShared) return;
                    localStorage.setItem(`salibandy_event_lineups_${tId}`, JSON.stringify(cloudData.eventLineups[tId]));
                });
            }
            if (cloudData.eventReserves) {
                Object.keys(cloudData.eventReserves).forEach(tId => {
                    if (deletedTeamIds.includes(tId)) {
                        localStorage.removeItem(`salibandy_event_reserves_${tId}`);
                        return;
                    }
                    if (tId === currentTeamId && isCurShared) return;
                    localStorage.setItem(`salibandy_event_reserves_${tId}`, JSON.stringify(cloudData.eventReserves[tId]));
                });
            }

            if (!isCurShared) {
                roster = loadRosterForTeam(currentTeamId);
                lineupConfigs = loadLineupConfigs(currentTeamId);
                lineups = loadLineupsForTeam(currentTeamId, lineupConfigs);
                lineupReserves = loadFromStorage(`salibandy_reserves_${currentTeamId}`, {});
                lineupDrawings = loadFromStorage(`salibandy_drawings_${currentTeamId}`, {});
                lineupDrawings = sanitizeDrawings(lineupDrawings);
                lineupCourtPositions = loadFromStorage(`salibandy_positions_${currentTeamId}`, {});
                lineupBalls = loadFromStorage(`salibandy_balls_${currentTeamId}`, {});
                lineupCones = loadFromStorage(`salibandy_cones_${currentTeamId}`, {});
                lineupOpponents = loadFromStorage(`salibandy_opponents_${currentTeamId}`, {});
                lineupExtraPlayers = loadFromStorage(`salibandy_extra_players_${currentTeamId}`, {});
                lineupTextNotes = loadFromStorage(`salibandy_text_notes_${currentTeamId}`, {});
                lineupPages = loadFromStorage(`salibandy_pages_${currentTeamId}`, {});
                teamEvents = loadTeamEvents(currentTeamId);

                saveStateLocalOnly();

                renderTeamDropdown();
                renderTabs();
                renderTacticalPageBadges();
                updateRosterCounters();
                renderRoster();
                if (activeLineupKey === 'summary') {
                    renderSummaryView();
                } else if (activeLineupKey === 'live') {
                    renderLiveView();
                } else {
                    renderActiveLineupSlots();
                    renderCourtBoards();
                }
            } else {
                renderTeamDropdown();
            }

            updateCloudSyncBadge(true);

            // Ensure active shared team listener is attached and running
            const activeTeamObj = teams.find(t => t.id === currentTeamId);
            const activeShareId = getCanonicalShareId(currentTeamId, activeTeamObj) || currentSharedTeamId;
            if (activeShareId) {
                currentSharedTeamId = activeShareId;
                listenToSharedTeamFirestore(activeShareId);
            }

            setTimeout(() => { isCloudLoading = false; }, 300);

        }, (err) => {
            console.warn('Firestore real-time snapshot error:', err);
            updateCloudSyncBadge(false);
            isCloudLoading = false;
        });
    }

    function cleanCorruptedUserTeams() {
        if (!Array.isArray(teams)) return;
        teams.forEach(t => {
            if (!t || isLocalDraftTeam(t)) return;
            const isDefaultOrSekta = t.id === 'team_edustus' || t.id === 'team_sekta' || t.id === 'default_team' || (t.name && t.name.toLowerCase().includes('sekta'));
            const isAkatemia = t && (t.id === 'team_akatemia' || t.id === 'team_fbc_akatemia' || t.id === 'team_1786787084772' || (t.name && t.name.toLowerCase().includes('akatemia')));
            if (!isDefaultOrSekta && !isAkatemia) {
                const storedRoster = loadFromStorage(`salibandy_roster_${t.id}`, null);
                if (storedRoster && Array.isArray(storedRoster) && storedRoster.some(p => p.id === 'p_mv23')) {
                    localStorage.setItem(`salibandy_roster_${t.id}`, JSON.stringify([]));
                    const emptyLineups = {};
                    DEFAULT_LINEUP_CONFIGS.forEach(c => { emptyLineups[c.id] = createEmptyLineupSlots(); });
                    localStorage.setItem(`salibandy_lineups_${t.id}`, JSON.stringify(emptyLineups));
                }
            }
        });
    }

    function loadFromStorage(key, fallback) {
        try {
            const data = localStorage.getItem(key);
            return data ? JSON.parse(data) : fallback;
        } catch (e) {
            return fallback;
        }
    }

    function loadRosterForTeam(teamId) {
        if (!teamId) return [];
        let stored = loadFromStorage(`salibandy_roster_${teamId}`, null);
        const delIds = getDeletedPlayerIds(teamId);
        if (stored && Array.isArray(stored)) {
            return stored.filter(p => p && !delIds.includes(p.id));
        }
        return [];
    }

    function createEmptyLineupSlots() {
        return { MV: '', VP: '', OP: '', VH: '', KH: '', OH: '', VM: '' };
    }

    function loadLineupsForTeam(teamId, configs) {
        if (!teamId) return {};
        let stored = loadFromStorage(`salibandy_lineups_${teamId}`, null);
        const delIds = getDeletedPlayerIds(teamId);
        if (stored && typeof stored === 'object' && Object.keys(stored).length > 0) {
            if (delIds.length > 0) {
                Object.keys(stored).forEach(lk => {
                    Object.keys(stored[lk] || {}).forEach(pos => {
                        if (delIds.includes(stored[lk][pos])) stored[lk][pos] = '';
                    });
                });
            }
            if (configs && Array.isArray(configs)) {
                configs.forEach(c => {
                    if (!stored[c.id]) {
                        stored[c.id] = createEmptyLineupSlots();
                    } else if (stored[c.id].VM === undefined) {
                        stored[c.id].VM = '';
                    }
                });
            }
            return stored;
        }

        const emptyLineups = {};
        if (configs && Array.isArray(configs)) {
            configs.forEach(c => {
                emptyLineups[c.id] = createEmptyLineupSlots();
            });
        }
        return emptyLineups;
    }

    function loadLineupConfigs(teamId) {
        if (!teamId) return JSON.parse(JSON.stringify(DEFAULT_LINEUP_CONFIGS));
        let configs = loadFromStorage(`salibandy_lineup_configs_${teamId}`, null);
        if (!configs || !Array.isArray(configs)) {
            configs = JSON.parse(JSON.stringify(DEFAULT_LINEUP_CONFIGS));
            localStorage.setItem(`salibandy_lineup_configs_${teamId}`, JSON.stringify(configs));
        } else {
            // Ensure preset tab freeform exists
            if (!configs.some(c => c.id === 'freeform')) {
                configs.push({ id: 'freeform', name: '🎨 Vapaapiirto', type: 'preset' });
                localStorage.setItem(`salibandy_lineup_configs_${teamId}`, JSON.stringify(configs));
            }
        }
        return configs;
    }

    function saveStateLocalOnly() {
        try {
            localStorage.setItem('salibandy_teams_v1', JSON.stringify(teams));
            if (!currentTeamId) {
                localStorage.removeItem('salibandy_active_team_id');
                return;
            }
            localStorage.setItem('salibandy_active_team_id', JSON.stringify(currentTeamId));
            localStorage.setItem(`salibandy_roster_${currentTeamId}`, JSON.stringify(roster));
            localStorage.setItem(`salibandy_lineup_configs_${currentTeamId}`, JSON.stringify(lineupConfigs));
            localStorage.setItem(`salibandy_lineups_${currentTeamId}`, JSON.stringify(lineups));
            localStorage.setItem('salibandy_roster_initialized_' + currentTeamId, 'true');
            localStorage.setItem('salibandy_lineups_initialized_' + currentTeamId, 'true');
            localStorage.setItem(`salibandy_reserves_${currentTeamId}`, JSON.stringify(lineupReserves));
            localStorage.setItem(`salibandy_drawings_${currentTeamId}`, JSON.stringify(lineupDrawings));
            localStorage.setItem(`salibandy_positions_${currentTeamId}`, JSON.stringify(lineupCourtPositions));
            localStorage.setItem(`salibandy_balls_${currentTeamId}`, JSON.stringify(lineupBalls));
            localStorage.setItem(`salibandy_cones_${currentTeamId}`, JSON.stringify(lineupCones));
            localStorage.setItem(`salibandy_opponents_${currentTeamId}`, JSON.stringify(lineupOpponents));
            localStorage.setItem(`salibandy_extra_players_${currentTeamId}`, JSON.stringify(lineupExtraPlayers));
            localStorage.setItem(`salibandy_text_notes_${currentTeamId}`, JSON.stringify(lineupTextNotes));
            localStorage.setItem(`salibandy_grid_paper_${currentTeamId}`, JSON.stringify(lineupGridPaper));
            localStorage.setItem(`salibandy_pages_${currentTeamId}`, JSON.stringify(lineupPages));
            localStorage.setItem(`salibandy_events_${currentTeamId}`, JSON.stringify(teamEvents));
            let curEvLineups = loadFromStorage(`salibandy_event_lineups_${currentTeamId}`, {});
            let curDefLineups = loadFromStorage(`salibandy_default_lineups_${currentTeamId}`, null);
            if (activeEventId === '__default__') {
                curDefLineups = JSON.parse(JSON.stringify(lineups));
                localStorage.setItem(`salibandy_default_lineups_${currentTeamId}`, JSON.stringify(curDefLineups));
            } else if (activeEventId) {
                curEvLineups[activeEventId] = JSON.parse(JSON.stringify(lineups));
                localStorage.setItem(`salibandy_event_lineups_${currentTeamId}`, JSON.stringify(curEvLineups));
            }
            if (activeEventId) {
                localStorage.setItem(`salibandy_active_event_id_${currentTeamId}`, JSON.stringify(activeEventId));
            }
            if (currentTeamId === 'team_sekta' || currentTeamId === 'default_team') {
                const altKey = currentTeamId === 'team_sekta' ? 'default_team' : 'team_sekta';
                localStorage.setItem(`salibandy_events_${altKey}`, JSON.stringify(teamEvents));
                localStorage.setItem(`salibandy_roster_${altKey}`, JSON.stringify(roster));
                localStorage.setItem(`salibandy_lineups_${altKey}`, JSON.stringify(lineups));
                localStorage.setItem(`salibandy_reserves_${altKey}`, JSON.stringify(lineupReserves));
                localStorage.setItem('salibandy_roster_initialized_' + altKey, 'true');
                localStorage.setItem('salibandy_lineups_initialized_' + altKey, 'true');
                if (activeEventId) {
                    localStorage.setItem(`salibandy_active_event_id_${altKey}`, JSON.stringify(activeEventId));
                }
            } else if (currentTeamId === 'team_akatemia' || currentTeamId === 'team_fbc_akatemia' || currentTeamId === 'team_1786787084772') {
                const altKeys = ['team_akatemia', 'team_fbc_akatemia', 'team_1786787084772'];
                altKeys.forEach(ak => {
                    if (ak !== currentTeamId) {
                        localStorage.setItem(`salibandy_events_${ak}`, JSON.stringify(teamEvents));
                        localStorage.setItem(`salibandy_roster_${ak}`, JSON.stringify(roster));
                        localStorage.setItem(`salibandy_lineups_${ak}`, JSON.stringify(lineups));
                        localStorage.setItem(`salibandy_reserves_${ak}`, JSON.stringify(lineupReserves));
                        localStorage.setItem('salibandy_roster_initialized_' + ak, 'true');
                        localStorage.setItem('salibandy_lineups_initialized_' + ak, 'true');
                        if (activeEventId) {
                            localStorage.setItem(`salibandy_active_event_id_${ak}`, JSON.stringify(activeEventId));
                        }
                    }
                });
            }
        } catch (e) {
            console.error('LocalStorage save error', e);
        }
    }

    function getPosReserves(lineupKey, pos) {
        if (!lineupReserves) lineupReserves = {};
        if (!lineupReserves[lineupKey]) lineupReserves[lineupKey] = {};
        if (!Array.isArray(lineupReserves[lineupKey][pos])) lineupReserves[lineupKey][pos] = [];
        return lineupReserves[lineupKey][pos];
    }

    function addPosReserve(lineupKey, pos, playerId) {
        if (!playerId) return;
        const list = getPosReserves(lineupKey, pos);
        if (!list.includes(playerId)) {
            list.push(playerId);
            saveState(true);
        }
    }

    function removePosReserve(lineupKey, pos, playerId) {
        const list = getPosReserves(lineupKey, pos);
        const idx = list.indexOf(playerId);
        if (idx >= 0) {
            list.splice(idx, 1);
            saveState(true);
        }
    }

    function getGeneralReserves(lineupKey) {
        if (!lineupReserves) lineupReserves = {};
        if (!lineupReserves[lineupKey]) lineupReserves[lineupKey] = {};
        if (!Array.isArray(lineupReserves[lineupKey].general)) lineupReserves[lineupKey].general = [];
        return lineupReserves[lineupKey].general;
    }

    function addGeneralReserve(lineupKey, playerId) {
        if (!playerId) return;
        const list = getGeneralReserves(lineupKey);
        if (!list.includes(playerId)) {
            list.push(playerId);
            saveState(true);
        }
    }

    function removeGeneralReserve(lineupKey, playerId) {
        const list = getGeneralReserves(lineupKey);
        const idx = list.indexOf(playerId);
        if (idx >= 0) {
            list.splice(idx, 1);
            saveState(true);
        }
    }

    let cloudSyncDebounceTimer = null;
    let sharedTeamSyncDebounceTimer = null;

    function saveState(immediateSync = false) {
        lastLocalMutationAt = Date.now();
        saveStateLocalOnly();

        // 1. Synchronize to user's personal Firestore document if logged in
        if (currentUser && typeof window !== 'undefined' && window.SalibandyFirebase && window.SalibandyFirebase.isReady()) {
            if (cloudSyncDebounceTimer) clearTimeout(cloudSyncDebounceTimer);
            const syncPersonal = () => {
                if (isCloudLoading) return;
                const db = window.SalibandyFirebase.getDb();
                const payload = buildFullCloudPayload();
                lastLoadedCloudPayloadString = JSON.stringify(payload);
                (Core ? Core.writeUserCloudWithSubcollections(db, currentUser.uid, payload) : db.collection('users').doc(currentUser.uid).set(payload, { merge: true }))
                    .then(() => {
                        updateCloudSyncBadge(true);
                    })
                    .catch(err => {
                        console.warn('Cloud Firestore save error:', err);
                        if (err && (err.code === 'resource-exhausted' || (err.message && err.message.includes('Quota exceeded')))) {
                            showToast('⚠️ Firestore-päiväkiintiö täynnä (Quota exceeded)! Vaihda Firebase Blaze-sopimukseen tai odota nollaantumista.');
                        }
                    });
            };
            if (immediateSync) {
                syncPersonal();
            } else {
                cloudSyncDebounceTimer = setTimeout(syncPersonal, 1000);
            }
        }

        // 2. Synchronize to shared team document if current team is shared or has shareId
        const curTeam = teams.find(t => t.id === currentTeamId);
        let activeShareId = (curTeam && curTeam.shareId && (curTeam.isShared || curTeam.cloudSynced)) ? curTeam.shareId : null;
        if (activeShareId && !isViewerMode && window.SalibandyFirebase) {
            if (sharedTeamSyncDebounceTimer) clearTimeout(sharedTeamSyncDebounceTimer);
            if (immediateSync) {
                pushSharedTeamToCloud(activeShareId, curTeam);
            } else {
                sharedTeamSyncDebounceTimer = setTimeout(() => {
                    pushSharedTeamToCloud(activeShareId, curTeam);
                }, 800);
            }
        }
    }

    function getLineupName(key) {
        const found = lineupConfigs.find(c => c.id === key);
        return found ? found.name : 'Kentällinen';
    }

    let toastHideTimer = null;
    function showToast(message) {
        const toastEl = document.getElementById('toast');
        if (!toastEl) return;
        toastEl.textContent = message;
        toastEl.classList.add('show');
        if (toastHideTimer) clearTimeout(toastHideTimer);
        toastHideTimer = setTimeout(() => {
            toastEl.classList.remove('show');
            toastHideTimer = null;
        }, 3200);
    }

    function renderTeamDropdown() {
        const teamSelect = document.getElementById('team-select');
        if (!teamSelect) return;
        teamSelect.innerHTML = '';

        if (!teams || teams.length === 0) {
            const emptyOpt = document.createElement('option');
            emptyOpt.value = '';
            emptyOpt.textContent = '(Ei joukkueita)';
            emptyOpt.disabled = true;
            emptyOpt.selected = true;
            teamSelect.appendChild(emptyOpt);
        } else {
            const seenKeys = new Set();
            teams.forEach(t => {
                if (!t || !t.id || (Array.isArray(deletedTeamIds) && deletedTeamIds.includes(t.id))) return;
                const canonKey = getTeamCanonicalKey(t);
                if (seenKeys.has(canonKey)) return;
                seenKeys.add(canonKey);

                const opt = document.createElement('option');
                opt.value = t.id;
                const safeName = (t.name || 'Joukkue').replace(/^🤝\s*/, '');
                const isCloud = isCloudTeam(t);
                const statusTag = isCloud ? '☁️ [Pilvi]' : '💾 [Lokaali]';
                opt.textContent = `${safeName} ${statusTag}`;
                if (t.id === currentTeamId || (currentTeamId && canonKey === getTeamCanonicalKey(teams.find(x => x.id === currentTeamId)))) {
                    opt.selected = true;
                }
                teamSelect.appendChild(opt);
            });
        }

        const sep = document.createElement('option');
        sep.disabled = true;
        sep.textContent = '──────────';
        teamSelect.appendChild(sep);

        const newOpt = document.createElement('option');
        newOpt.value = '__new_team__';
        newOpt.textContent = '➕ Luo uusi joukkue...';
        teamSelect.appendChild(newOpt);

        const joinOpt = document.createElement('option');
        joinOpt.value = '__join_team__';
        joinOpt.textContent = '🔗 Liity linkillä / koodilla...';
        teamSelect.appendChild(joinOpt);

        const curTeam = (teams && teams.length > 0) ? (teams.find(t => t.id === currentTeamId) || teams[0]) : null;
        renderTeamSyncBadge(curTeam, 'advanced-team-sync-badge');

        const hasTeam = !!(curTeam && teams && teams.length > 0);
        const delBtn = document.getElementById('btn-delete-team');
        const copyBtn = document.getElementById('btn-copy-team-local');
        const custBtn = document.getElementById('btn-customize-team');
        if (delBtn) delBtn.style.display = hasTeam ? '' : 'none';
        if (copyBtn) copyBtn.style.display = hasTeam ? '' : 'none';
        if (custBtn) custBtn.style.display = hasTeam ? '' : 'none';
    }

    function switchTeam(teamId) {
        saveStateLocalOnly();
        appUndoManager.clear();
        updateAppUndoUI();
        currentTeamId = teamId;
        localStorage.setItem('salibandy_active_team_id', JSON.stringify(currentTeamId));

        roster = loadRosterForTeam(currentTeamId);
        lineupConfigs = loadLineupConfigs(currentTeamId);
        lineups = loadLineupsForTeam(currentTeamId, lineupConfigs);
        lineupReserves = loadFromStorage(`salibandy_reserves_${currentTeamId}`, {});
        lineupDrawings = sanitizeDrawings(loadFromStorage(`salibandy_drawings_${currentTeamId}`, {}));
        lineupCourtPositions = loadFromStorage(`salibandy_positions_${currentTeamId}`, {});
        lineupBalls = loadFromStorage(`salibandy_balls_${currentTeamId}`, { '1_p1_c1': [{ id: 'ball_default', x: 55, y: 50 }] });
        lineupCones = loadFromStorage(`salibandy_cones_${currentTeamId}`, {});
        lineupOpponents = loadFromStorage(`salibandy_opponents_${currentTeamId}`, {});
        lineupExtraPlayers = loadFromStorage(`salibandy_extra_players_${currentTeamId}`, {});
        lineupTextNotes = loadFromStorage(`salibandy_text_notes_${currentTeamId}`, {});
        lineupGridPaper = loadFromStorage(`salibandy_grid_paper_${currentTeamId}`, {});
        lineupPages = loadFromStorage(`salibandy_pages_${currentTeamId}`, {});
        teamEvents = loadTeamEvents(currentTeamId);
        const savedActive = loadFromStorage(`salibandy_active_event_id_${currentTeamId}`, null);
        if (savedActive === '__default__') {
            activeEventId = '__default__';
        } else {
            activeEventId = (savedActive && teamEvents.some(e => e.id === savedActive)) ? savedActive : (teamEvents[0]?.id || '__default__');
        }

        const keepLive = (activeLineupKey === 'live');
        activeLineupKey = keepLive ? 'live' : (lineupConfigs[0] ? lineupConfigs[0].id : '1');
        applyThemeAndSettings();
        renderTeamDropdown();
        renderTabs();
        renderTacticalPageBadges();
        updateRosterCounters();
        renderRoster();
        if (keepLive) {
            renderLiveView();
        } else {
            switchTab(activeLineupKey);
        }

        const selectedTeam = teams.find(t => t.id === currentTeamId);
        const joinedShareIds = getJoinedShareIds();
        if (selectedTeam && selectedTeam.shareId && (selectedTeam.isShared || selectedTeam.cloudSynced || joinedShareIds.includes(selectedTeam.shareId))) {
            currentSharedTeamId = selectedTeam.shareId;
            listenToSharedTeamFirestore(selectedTeam.shareId);
        } else if (unsubscribeSharedTeam) {
            unsubscribeSharedTeam();
            unsubscribeSharedTeam = null;
            currentSharedTeamId = null;
        }

        showToast(`Joukkue vaihdettu: ${selectedTeam?.name || ''}`);
    }

    function duplicateTeamAsLocal(sourceTeamId) {
        const srcId = sourceTeamId || currentTeamId;
        const srcTeam = (teams && teams.length > 0) ? (teams.find(t => t.id === srcId) || teams[0]) : null;
        if (!srcTeam) {
            showToast('Joukkuetta ei löydy.', 'error');
            return;
        }

        const baseName = (srcTeam.name || 'Joukkue').replace(/^🤝\s*/, '').replace(/\s*\(Oma luonnos.*?\)/gi, '').replace(/\s*\(Lokaali.*?\)/gi, '').trim();
        const newTeamName = `${baseName} (Oma luonnos)`;
        const newTeamId = 'local_' + Date.now();

        const newTeam = {
            id: newTeamId,
            name: newTeamName,
            logo: srcTeam.logo || '🏑',
            photo: srcTeam.photo || srcTeam.logo || '',
            primaryColor: srcTeam.primaryColor || '#2563eb',
            secondaryColor: srcTeam.secondaryColor || '#1e40af',
            mvColor: srcTeam.mvColor || '#10b981',
            arenaName: srcTeam.arenaName || srcTeam.arena || 'Kotiareena',
            arena: srcTeam.arena || srcTeam.arenaName || 'Kotiareena',
            eventsUrl: srcTeam.eventsUrl || srcTeam.nimenhuutoUrl || '',
            nimenhuutoUrl: srcTeam.nimenhuutoUrl || srcTeam.eventsUrl || '',
            tokenStyle: srcTeam.tokenStyle || 'circle',
            rinkColor: srcTeam.rinkColor || 'black',
            courtColor: srcTeam.courtColor || courtColor || 'default',
            isLocalDraft: true,
            isShared: false,
            shareId: null,
            cloudSynced: false
        };

        // 1. Copy roster
        const srcRoster = loadRosterForTeam(srcId);
        const clonedRoster = JSON.parse(JSON.stringify(srcRoster || []));
        localStorage.setItem(`salibandy_roster_${newTeamId}`, JSON.stringify(clonedRoster));

        // 2. Copy configs
        const srcConfigs = loadLineupConfigs(srcId);
        const clonedConfigs = JSON.parse(JSON.stringify(srcConfigs || []));
        localStorage.setItem(`salibandy_lineup_configs_${newTeamId}`, JSON.stringify(clonedConfigs));

        // 3. Copy lineups
        const srcLineups = loadLineupsForTeam(srcId, clonedConfigs);
        const clonedLineups = JSON.parse(JSON.stringify(srcLineups || {}));
        localStorage.setItem(`salibandy_lineups_${newTeamId}`, JSON.stringify(clonedLineups));

        // 4. Copy reserves, drawings, positions, etc.
        const dataKeys = [
            'reserves', 'drawings', 'positions', 'balls', 'cones',
            'opponents', 'extra_players', 'text_notes', 'grid_paper',
            'pages', 'events', 'active_event_id',
            'default_lineups', 'default_reserves', 'event_lineups', 'event_reserves'
        ];
        dataKeys.forEach(k => {
            try {
                const val = localStorage.getItem(`salibandy_${k}_${srcId}`);
                if (val) localStorage.setItem(`salibandy_${k}_${newTeamId}`, val);
            } catch(e) {}
        });

        // 5. Add to teams list and persist
        teams.push(newTeam);
        localStorage.setItem('salibandy_teams_v1', JSON.stringify(teams));

        // 6. Switch to the new local team
        switchTeam(newTeamId);

        // Close share modal if open
        document.getElementById('share-modal')?.classList.remove('active');

        showToast(`✨ Luotu oma lokaali kopio: "${newTeamName}"! Voit tehdä muutoksia vapaasti, ne eivät näy muille.`);
    }

    async function deleteActiveTeam() {
        if (!teams || teams.length === 0 || !currentTeamId) {
            showToast('Ei poistettavaa joukkuetta.', 'warning');
            return;
        }

        const team = teams.find(t => t.id === currentTeamId);
        if (!team) return;

        const ok = Core
            ? await Core.showAppConfirm({ title: 'Poista joukkue', message: `Haluatko varmasti poistaa joukkueen '${team.name}' kaikkine pelaajineen ja kentällisineen?`, confirmText: 'Poista', danger: true })
            : confirm(`Haluatko varmasti poistaa joukkueen '${team.name}' kaikkine pelaajineen ja kentällisineen?`);
        if (!ok) {
            return;
        }

        const deleteId = currentTeamId;

        // 1. Disconnect any active shared team listener
        if (unsubscribeSharedTeam && (team.shareId || currentSharedTeamId === team.shareId)) {
            unsubscribeSharedTeam();
            unsubscribeSharedTeam = null;
            currentSharedTeamId = null;
        }

        // 2. Add to deletedTeamIds tombstones
        if (!deletedTeamIds.includes(deleteId)) {
            deletedTeamIds.push(deleteId);
        }
        if (team.shareId) {
            removeJoinedShareId(team.shareId);
            if (!deletedTeamIds.includes('shared_' + team.shareId)) {
                deletedTeamIds.push('shared_' + team.shareId);
            }
            if (!deletedTeamIds.includes(team.shareId)) {
                deletedTeamIds.push(team.shareId);
            }
        }
        localStorage.setItem('salibandy_deleted_team_ids', JSON.stringify(deletedTeamIds));

        // 3. Remove from teams array
        teams = teams.filter(t => t.id !== deleteId);
        localStorage.setItem('salibandy_teams_v1', JSON.stringify(teams));

        // 4. Remove all localStorage entries for this team
        const keysToRemove = [
            'roster', 'lineup_configs', 'lineups', 'reserves', 'drawings',
            'positions', 'balls', 'cones', 'opponents', 'extra_players',
            'text_notes', 'grid_paper', 'pages', 'events', 'events_last_fetch',
            'active_event_id', 'user_added_players', 'default_lineups', 'default_reserves',
            'event_lineups', 'event_reserves'
        ];
        keysToRemove.forEach(k => {
            try { localStorage.removeItem(`salibandy_${k}_${deleteId}`); } catch(e){}
        });

        // 5. If no teams left, set to null and clean empty state!
        if (teams.length === 0) {
            currentTeamId = null;
            localStorage.removeItem('salibandy_active_team_id');
            roster = [];
            lineups = {};
            lineupConfigs = JSON.parse(JSON.stringify(DEFAULT_LINEUP_CONFIGS));
            lineupReserves = {};
            teamEvents = [];
            activeEventId = null;
            applyThemeAndSettings();
            renderTeamDropdown();
            renderTabs();
            renderTacticalPageBadges();
            updateRosterCounters();
            renderRoster();
            renderActiveLineupSlots();
            renderCourtBoards();
            if (activeLineupKey === 'live') renderLiveView();
            saveState(true);
            document.getElementById('team-customize-modal')?.classList.remove('active');
            showToast(`🗑️ Joukkue '${team.name}' poistettu.`);
            return;
        }

        // 6. Select next team and reload
        const nextTeamId = teams[0].id;
        switchTeam(nextTeamId);
        saveState(true);

        document.getElementById('team-customize-modal')?.classList.remove('active');
        showToast(`🗑️ Joukkue '${team.name}' poistettu onnistuneesti.`);
    }

    function renderTabs() {
        const tabsBar = document.querySelector('.lineup-tabs-bar');
        if (tabsBar) {
            tabsBar.style.display = (!teams || teams.length === 0) ? 'none' : '';
        }
        const tabsScrollContainer = document.getElementById('tabs-scroll-container');
        if (!tabsScrollContainer) return;
        tabsScrollContainer.innerHTML = '';

        if (!teams || teams.length === 0 || !currentTeamId) {
            return;
        }

        if (!lineupConfigs || !Array.isArray(lineupConfigs)) {
            lineupConfigs = loadLineupConfigs(currentTeamId);
        }

        // 1. FIRST TAB (leftmost): Kaikki kentät (Live-osallistujat & kentälliset)
        const liveBtn = document.createElement('button');
        liveBtn.className = `tab-btn highlight-live ${activeLineupKey === 'live' ? 'active' : ''}`;
        liveBtn.dataset.lineup = 'live';
        liveBtn.innerHTML = '<span>👥 Kaikki kentät (Live)</span>';
        liveBtn.addEventListener('click', () => switchTab('live'));

        let liveHoverTimer = null;
        liveBtn.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            liveBtn.classList.add('tab-drag-hover');
            if (!liveHoverTimer && activeLineupKey !== 'live') {
                liveHoverTimer = setTimeout(() => {
                    switchTab('live');
                    liveHoverTimer = null;
                }, 350);
            }
        });
        liveBtn.addEventListener('dragleave', () => {
            liveBtn.classList.remove('tab-drag-hover');
            if (liveHoverTimer) {
                clearTimeout(liveHoverTimer);
                liveHoverTimer = null;
            }
        });
        liveBtn.addEventListener('drop', (e) => {
            liveBtn.classList.remove('tab-drag-hover');
            if (liveHoverTimer) {
                clearTimeout(liveHoverTimer);
                liveHoverTimer = null;
            }
            switchTab('live');
        });
        tabsScrollContainer.appendChild(liveBtn);

        // 2. Custom Lineups (1. Kenttä, 2. Kenttä, etc.)
        lineupConfigs.forEach(config => {
            const btn = document.createElement('button');
            btn.className = `tab-btn ${activeLineupKey === config.id ? 'active' : ''}`;
            if (config.id === 'yv') btn.classList.add('highlight-yv');
            if (config.id === 'av') btn.classList.add('highlight-av');
            if (config.id === '6v5') btn.classList.add('highlight-6v5');
            if (config.id === 'freeform') btn.classList.add('highlight-freeform');

            btn.dataset.lineup = config.id;
            btn.innerHTML = `<span>${escapeHtml(config.name)}</span>`;

            btn.addEventListener('click', () => switchTab(config.id));

            // Tab Drag-and-Drop: Hovering switches tab, dropping assigns/moves player!
            let tabHoverTimer = null;
            btn.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                btn.classList.add('tab-drag-hover');
                if (!tabHoverTimer && activeLineupKey !== config.id) {
                    tabHoverTimer = setTimeout(() => {
                        switchTab(config.id);
                        tabHoverTimer = null;
                    }, 350);
                }
            });
            btn.addEventListener('dragleave', (e) => {
                btn.classList.remove('tab-drag-hover');
                if (tabHoverTimer) {
                    clearTimeout(tabHoverTimer);
                    tabHoverTimer = null;
                }
            });
            btn.addEventListener('drop', (e) => {
                e.preventDefault();
                e.stopPropagation();
                btn.classList.remove('tab-drag-hover');
                if (tabHoverTimer) {
                    clearTimeout(tabHoverTimer);
                    tabHoverTimer = null;
                }
                setJustDropped();

                let dragData = null;
                try {
                    const raw = e.dataTransfer ? e.dataTransfer.getData('application/json') : null;
                    if (raw) dragData = JSON.parse(raw);
                } catch(err) {}

                const source = draggedLineupSlot || draggedLiveSlot || dragData;
                const plainPlayerId = draggedRosterPlayerId || (e.dataTransfer ? e.dataTransfer.getData('text/plain') : null) || (source && source.playerId);
                const targetLk = config.id;
                if (targetLk === 'custom' || targetLk === 'freeform') return;

                if (source && source.sourceLineup && source.sourcePos) {
                    const targetPos = source.sourcePos;
                    executeLineupSlotMoveOrSwap(source, { targetLineup: targetLk, targetPos: targetPos });
                    switchTab(targetLk);
                } else if (plainPlayerId) {
                    const curLineup = lineups[targetLk] || {};
                    const p = roster.find(x => x.id === plainPlayerId);
                    const preferredPos = (p && p.position) ? p.position : 'VH';
                    const targetPos = (!curLineup[preferredPos]) ? preferredPos : (['MV', 'VP', 'OP', 'VH', 'KH', 'OH'].find(pos => !curLineup[pos]) || preferredPos);
                    assignPlayerToLineupSlot(targetLk, targetPos, plainPlayerId);
                    switchTab(targetLk);
                }
                draggedLineupSlot = null;
                draggedLiveSlot = null;
                draggedRosterPlayerId = null;
            });

            tabsScrollContainer.appendChild(btn);
        });

        // 3. Action buttons
        const addBtn = document.createElement('button');
        addBtn.className = 'tab-btn btn-add-tab';
        addBtn.innerHTML = '+ Uusi kentällinen';
        addBtn.addEventListener('click', () => openLineupConfigModal());
        tabsScrollContainer.appendChild(addBtn);

        const manageBtn = document.createElement('button');
        manageBtn.className = 'tab-btn btn-manage-tab';
        manageBtn.innerHTML = '⚙️ Hallitse kentällisiä';
        manageBtn.addEventListener('click', () => openManageLineupsModal());
        tabsScrollContainer.appendChild(manageBtn);

        requestAnimationFrame(() => {
            const activeBtn = tabsScrollContainer.querySelector('.tab-btn.active');
            if (activeBtn && activeBtn.scrollIntoView) {
                activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
            }
        });
    }

    function switchTab(key) {
        if (key === 'summary') key = 'live';
        activeLineupKey = key;
        activePageId = 'p1';
        renderTabs();
        renderTacticalPageBadges();

        const rosterPanelSection = document.getElementById('roster-panel-section');
        const pitchPanelSection = document.getElementById('pitch-panel-section');
        const lineupPanelSection = document.getElementById('lineup-panel-section');
        const liveViewPanel = document.getElementById('live-view-panel');
        const mainWorkspace = document.querySelector('.main-workspace');

        const isDrawingOnlyTab = (activeLineupKey === 'custom' || activeLineupKey === 'freeform');

        if (activeLineupKey === 'live') {
            document.body.classList.add('is-live-view');
            document.body.classList.remove('is-summary-view');
            activeMobileTab = 'live';
            document.body.setAttribute('data-mobile-tab', 'live');
            document.querySelectorAll('.mobile-nav-btn').forEach(btn => {
                btn.classList.toggle('active', btn.getAttribute('data-mobile-tab') === 'live');
            });
            if (rosterPanelSection) rosterPanelSection.style.display = 'none';
            if (pitchPanelSection) pitchPanelSection.style.display = 'none';
            if (lineupPanelSection) lineupPanelSection.style.display = 'none';
            if (liveViewPanel) liveViewPanel.style.display = 'flex';
            if (mainWorkspace) mainWorkspace.classList.remove('no-right-panel');
            renderLiveView();
        } else {
            document.body.classList.remove('is-summary-view', 'is-live-view');
            if (activeMobileTab === 'live') {
                activeMobileTab = 'court';
                document.body.setAttribute('data-mobile-tab', 'court');
                document.querySelectorAll('.mobile-nav-btn').forEach(btn => {
                    btn.classList.toggle('active', btn.getAttribute('data-mobile-tab') === 'court');
                });
            }
            if (rosterPanelSection) rosterPanelSection.style.display = 'flex';
            if (pitchPanelSection) pitchPanelSection.style.display = 'flex';
            if (liveViewPanel) liveViewPanel.style.display = 'none';

            if (isDrawingOnlyTab) {
                if (lineupPanelSection) lineupPanelSection.style.display = 'none';
                if (mainWorkspace) mainWorkspace.classList.add('no-right-panel');
            } else {
                if (lineupPanelSection) lineupPanelSection.style.display = 'flex';
                if (mainWorkspace) mainWorkspace.classList.remove('no-right-panel');
                renderActiveLineupSlots();
            }

            renderCourtBoards();
        }
    }

    // ==========================================
    // MULTIPLE TACTICAL PAGES & TAB RENAMING
    // ==========================================
    function getPagesForActiveLineup() {
        if (!lineupPages || typeof lineupPages !== 'object') lineupPages = {};
        if (!lineupPages[activeLineupKey] || !Array.isArray(lineupPages[activeLineupKey]) || lineupPages[activeLineupKey].length === 0) {
            lineupPages[activeLineupKey] = [
                { id: 'p1', name: 'Sivu 1', courts: [{ id: 'c1', title: 'Kuvio 1' }] }
            ];
        }
        lineupPages[activeLineupKey].forEach((p, idx) => {
            if (!p.courts || !Array.isArray(p.courts) || p.courts.length === 0) {
                p.courts = [{ id: 'c1', title: 'Kuvio 1' }];
            }
        });
        return lineupPages[activeLineupKey];
    }

    function getCurrentPage() {
        const pages = getPagesForActiveLineup();
        let page = pages.find(p => p.id === activePageId);
        if (!page) {
            page = pages[0] || { id: 'p1', name: 'Sivu 1', courts: [{ id: 'c1', title: 'Kuvio 1' }] };
            activePageId = page.id;
        }
        if (!page.courts || !Array.isArray(page.courts) || page.courts.length === 0) {
            page.courts = [{ id: 'c1', title: 'Kuvio 1' }];
        }
        return page;
    }

    function renderTacticalPageBadges() {
        const pagesScrollContainer = document.getElementById('pages-scroll-container');
        if (!pagesScrollContainer) return;
        pagesScrollContainer.innerHTML = '';

        if (!teams || teams.length === 0 || !currentTeamId) return;
        if (activeLineupKey === 'summary') return;

        const pages = getPagesForActiveLineup();

        if (!pages.some(p => p.id === activePageId)) {
            activePageId = pages[0] ? pages[0].id : 'p1';
        }

        pages.forEach((page, index) => {
            const isCurrent = page.id === activePageId;
            const badge = document.createElement('button');
            badge.className = `page-badge-btn ${isCurrent ? 'active' : ''}`;
            
            badge.innerHTML = `
                <span>📄 ${escapeHtml(page.name || ('Sivu ' + (index + 1)))}</span>
                <span class="page-rename-icon" title="Uudelleennimeä taktiikkasivu" data-action="rename-page" data-page-id="${page.id}">✏️</span>
            `;
            
            badge.addEventListener('click', (e) => {
                if (e.target.classList.contains('page-rename-icon')) return;
                activePageId = page.id;
                renderTacticalPageBadges();
                renderCourtBoards();
            });

            pagesScrollContainer.appendChild(badge);
        });

        const btnDeleteTacticPage = document.getElementById('btn-delete-tactic-page');
        if (btnDeleteTacticPage && btnDeleteTacticPage.style) {
            btnDeleteTacticPage.style.display = pages.length > 1 ? 'inline-block' : 'none';
        }
    }

    function renameTacticalPage(pageId) {
        const pages = getPagesForActiveLineup();
        const page = pages.find(p => p.id === pageId);
        if (!page) return;

        const newName = prompt('Syötä taktiikkasivun uusi nimi (esim. YV 5v4 Timantti):', page.name || '');
        if (newName !== null && newName.trim() !== '') {
            page.name = newName.trim();
            saveState();
            renderTacticalPageBadges();
            showToast(`Taktiikkasivu nimettiin uudelleen: '${page.name}' ✏️`);
        }
    }

    function addTacticalPage() {
        const pages = getPagesForActiveLineup();
        const nextNum = pages.length + 1;
        const newPageId = 'p_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);

        pages.push({
            id: newPageId,
            name: `Sivu ${nextNum}`,
            courts: [{ id: 'c1', title: 'Kuvio 1' }]
        });

        activePageId = newPageId;
        saveState();
        renderTacticalPageBadges();
        renderCourtBoards();
        showToast(`Uusi taktiikkasivu 'Sivu ${nextNum}' luotu! 📄`);
    }

    function deleteTacticalPage() {
        const pages = getPagesForActiveLineup();
        if (pages.length <= 1) {
            showToast('Et voi poistaa ainoaa taktiikkasivua.');
            return;
        }

        const curPage = pages.find(p => p.id === activePageId);
        const pName = curPage ? curPage.name : 'sivu';

        if (confirm(`Haluatko varmasti poistaa taktiikkasivun '${pName}'?`)) {
            lineupPages[activeLineupKey] = pages.filter(p => p.id !== activePageId);
            activePageId = lineupPages[activeLineupKey][0].id;

            saveState();
            renderTacticalPageBadges();
            renderCourtBoards();
            showToast(`Taktiikkasivu '${pName}' poistettu.`);
        }
    }

    // ==========================================
    // VERTICALLY STACKED COURTS / PATTERNS ENGINE (`renderCourtBoards`)
    // ==========================================
    function addCourtToActivePage() {
        const page = getCurrentPage();
        if (!page.courts || !Array.isArray(page.courts)) {
            page.courts = [{ id: 'c1', title: 'Kuvio 1' }];
        }
        const nextNum = page.courts.length + 1;
        const newCourtId = 'c_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);

        page.courts.push({
            id: newCourtId,
            title: `Kuvio ${nextNum}`
        });

        saveState();
        renderCourtBoards();

        requestAnimationFrame(() => {
            const addedCard = document.querySelector(`.court-board-card[data-court-id="${newCourtId}"]`);
            if (addedCard && addedCard.scrollIntoView) {
                addedCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        });

        showToast(`Uusi kuvio lisätty alapuolelle! 📋`);
    }

    function duplicateLastCourtToActivePage() {
        const page = getCurrentPage();
        if (!page.courts || !Array.isArray(page.courts) || page.courts.length === 0) {
            page.courts = [{ id: 'c1', title: 'Kuvio 1' }];
        }

        const sourceCourt = page.courts[page.courts.length - 1];
        duplicateCourtBoard(sourceCourt.id);
    }

    function duplicateCourtBoard(sourceCourtId) {
        const page = getCurrentPage();
        if (!page.courts || !Array.isArray(page.courts)) return;

        const sourceCourt = page.courts.find(c => c.id === sourceCourtId);
        if (!sourceCourt) return;

        const sourceIndex = page.courts.indexOf(sourceCourt);
        const sourceCourtKey = getCourtKey(sourceCourtId);

        const newCourtId = 'c_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);
        const newCourtKey = getCourtKey(newCourtId);

        const nextNum = page.courts.length + 1;
        const sourceTitle = sourceCourt.title || `Kuvio ${sourceIndex + 1}`;
        const newTitle = sourceTitle.includes('Kuvio') 
            ? `Kuvio ${nextNum} (Vaihe ${nextNum})` 
            : `${sourceTitle} (Kopio)`;

        page.courts.splice(sourceIndex + 1, 0, {
            id: newCourtId,
            title: newTitle,
            description: sourceCourt.description || ''
        });

        // Deep copy drawings
        if (lineupDrawings[sourceCourtKey]) {
            lineupDrawings[newCourtKey] = JSON.parse(JSON.stringify(lineupDrawings[sourceCourtKey])).map(d => {
                d.id = 'd_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
                return d;
            });
        }

        // Deep copy extra players
        if (lineupExtraPlayers[sourceCourtKey]) {
            lineupExtraPlayers[newCourtKey] = JSON.parse(JSON.stringify(lineupExtraPlayers[sourceCourtKey])).map(p => {
                p.id = 'p_ext_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
                return p;
            });
        }

        // Deep copy opponents
        if (lineupOpponents[sourceCourtKey]) {
            lineupOpponents[newCourtKey] = JSON.parse(JSON.stringify(lineupOpponents[sourceCourtKey])).map(o => {
                o.id = 'opp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
                return o;
            });
        }

        // Deep copy text notes
        if (lineupTextNotes[sourceCourtKey]) {
            lineupTextNotes[newCourtKey] = JSON.parse(JSON.stringify(lineupTextNotes[sourceCourtKey])).map(t => {
                t.id = 'text_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
                return t;
            });
        }

        // Deep copy balls
        if (lineupBalls[sourceCourtKey]) {
            lineupBalls[newCourtKey] = JSON.parse(JSON.stringify(lineupBalls[sourceCourtKey])).map(b => {
                b.id = 'ball_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
                return b;
            });
        }

        // Deep copy cones
        if (lineupCones[sourceCourtKey]) {
            lineupCones[newCourtKey] = JSON.parse(JSON.stringify(lineupCones[sourceCourtKey])).map(c => {
                c.id = 'cone_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
                return c;
            });
        }

        // Deep copy custom court positions
        if (lineupCourtPositions[sourceCourtKey]) {
            lineupCourtPositions[newCourtKey] = JSON.parse(JSON.stringify(lineupCourtPositions[sourceCourtKey]));
        }

        // Copy grid paper setting
        if (lineupGridPaper[sourceCourtKey] !== undefined) {
            lineupGridPaper[newCourtKey] = lineupGridPaper[sourceCourtKey];
        }

        saveState();
        renderCourtBoards();

        requestAnimationFrame(() => {
            const addedCard = document.querySelector(`.court-board-card[data-court-id="${newCourtId}"]`);
            if (addedCard && addedCard.scrollIntoView) {
                addedCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        });

        showToast(`Kuvio kopioitu suoraan alapuolelle! 📋✨`);
    }

    function deleteCourtFromActivePage(courtId) {
        const page = getCurrentPage();
        if (!page.courts || page.courts.length <= 1) {
            showToast('Et voi poistaa ainoaa kuviota sivulta.');
            return;
        }

        const courtObj = page.courts.find(c => c.id === courtId);
        const cTitle = courtObj ? courtObj.title : 'kuvio';

        if (confirm(`Poistetaanko kuvio '${cTitle}'?`)) {
            const courtKey = getCourtKey(courtId);
            delete lineupDrawings[courtKey];
            delete lineupBalls[courtKey];
            delete lineupCones[courtKey];
            delete lineupOpponents[courtKey];
            delete lineupExtraPlayers[courtKey];
            delete lineupTextNotes[courtKey];
            delete lineupCourtPositions[courtKey];

            page.courts = page.courts.filter(c => c.id !== courtId);

            saveState();
            renderCourtBoards();
            showToast(`Kuvio '${cTitle}' poistettu.`);
        }
    }

    function renameCourtBoard(courtId) {
        const page = getCurrentPage();
        const courtObj = page.courts.find(c => c.id === courtId);
        if (!courtObj) return;

        const newTitle = prompt('Syötä kuvion / vaiheen otsikko (esim. Kuvio 1: Karvaus 2-2-1):', courtObj.title || '');
        if (newTitle !== null && newTitle.trim() !== '') {
            courtObj.title = newTitle.trim();
            saveState();
            renderCourtBoards();
            showToast(`Kuvion otsikko päivitetty: '${courtObj.title}' ✏️`);
        }
    }

    function renderCourtBoards() {
        const courtsVerticalList = document.getElementById('courts-vertical-list');
        if (!courtsVerticalList) return;
        courtsVerticalList.innerHTML = '';

        const addBottomBar = document.getElementById('add-court-bottom-bar');
        if (addBottomBar) addBottomBar.style.display = (!teams || teams.length === 0 || !currentTeamId) ? 'none' : '';

        if (!teams || teams.length === 0 || !currentTeamId) {
            courtsVerticalList.innerHTML = `
                <div class="empty-state-welcome-card" style="padding: 3rem 1.5rem; text-align: center; background: rgba(255, 255, 255, 0.03); border: 2px dashed rgba(255, 255, 255, 0.15); border-radius: var(--radius-lg); max-width: 580px; margin: 2rem auto;">
                    <div style="font-size: 3rem; margin-bottom: 0.75rem;">🏑</div>
                    <h2 style="font-size: 1.4rem; color: #fff; margin-bottom: 0.5rem;">Tervetuloa Salibandyn Taktiikkatauluun!</h2>
                    <p style="font-size: 0.95rem; color: var(--text-secondary); line-height: 1.6; margin-bottom: 1.5rem;">
                        Sinulla ei ole vielä yhtään joukkuetta. Voit luoda uuden oman joukkueen tai liittyä toisen valmentajan jakamaan joukkueeseen jakolinkillä tai koodilla.
                    </p>
                    <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
                        <button type="button" class="btn btn-primary" id="btn-welcome-new-team" style="padding: 10px 18px; font-weight: 600;">➕ Luo uusi joukkue</button>
                        <button type="button" class="btn btn-outline" id="btn-welcome-join-team" style="padding: 10px 18px;">🔗 Liity jaettuun joukkueeseen</button>
                    </div>
                </div>
            `;
            document.getElementById('btn-welcome-new-team')?.addEventListener('click', promptCreateNewTeam);
            document.getElementById('btn-welcome-join-team')?.addEventListener('click', promptJoinTeamByLink);
            return;
        }

        if (activeLineupKey === 'summary') return;

        const page = getCurrentPage();
        const courts = page.courts;

        courts.forEach((court, idx) => {
            const courtId = court.id;
            const courtKey = getCourtKey(courtId);
            const activeTool = courtDrawingTools[courtId] || 'select';
            const isGridPaper = (lineupGridPaper[courtKey] !== undefined) 
                ? !!lineupGridPaper[courtKey] 
                : (activeLineupKey === 'freeform');

            const isFreeform = (activeLineupKey === 'freeform');
            const curTeam = teams.find(t => t.id === currentTeamId) || {};
            const rinkWhiteClass = (curTeam.rinkColor === 'white') ? 'rink-white' : '';

            const isFullscreen = (activeFullscreenCourtId === courtId);
            const card = document.createElement('div');
            card.className = `court-board-card ${isFullscreen ? 'is-fullscreen-court' : ''}`;
            card.dataset.courtId = courtId;

            card.innerHTML = `
                <div class="court-board-header">
                    <div class="court-board-title">
                        <span>${courts.length > 1 ? '#' + (idx + 1) + ' ' : ''}${escapeHtml(court.title || ('Kuvio ' + (idx + 1)))}</span>
                        <button class="btn-xs btn-outline" data-action="rename-court" data-court-id="${courtId}">✏️ Nimeä</button>
                    </div>
                    <div class="court-header-actions">
                        <button class="btn-xs ${isFullscreen ? 'btn-primary' : 'btn-outline'} highlight-fullscreen" data-action="toggle-fullscreen-court" data-court-id="${courtId}" title="${isFullscreen ? 'Poistu koko ruudun tilasta (Esc)' : 'Avaa kuvio koko ruudulle'}">${isFullscreen ? '✕ Poistu kokoruudusta (Esc)' : '⛶ Koko ruutu'}</button>
                        <button class="btn-xs btn-outline" data-action="open-tactical-presets" data-court-id="${courtId}" title="Käytä valmista salibandykuviota (2-2-1, 2-1-2, YV)">⚡ Valmiit kuviot</button>
                        <button class="btn-xs btn-outline" data-action="export-court-png" data-court-id="${courtId}" title="Lataa kuvio terävänä PNG-kuvatiedostona">📸 Lataa kuva</button>
                        <button class="btn-xs btn-outline" data-action="duplicate-court" data-court-id="${courtId}" title="Monista tämä kuvio suoraan alapuolelle">📋 Kopioi kuvio</button>
                        <button class="btn-xs btn-outline" data-action="clear-court-drawings" data-court-id="${courtId}">🧹 Tyhjennä</button>
                        ${courts.length > 1 ? `<button class="btn-xs btn-outline danger-text" data-action="delete-court" data-court-id="${courtId}">🗑️ Poista kuvio</button>` : ''}
                    </div>
                </div>

                <div class="pitch-toolbar">
                    <div class="toolbar-group">
                        <button class="tool-btn ${activeTool === 'select' ? 'active' : ''}" data-tool="select" data-court-id="${courtId}" title="Liikuta sormella/hiirellä">
                            👆 Liikuta
                        </button>
                        <button class="tool-btn tool-pass ${activeTool === 'pass' ? 'active' : ''}" data-tool="pass" data-court-id="${courtId}" title="Piirrä suora syöttöviiva">
                            ↗️ Syöttö
                        </button>
                        <button class="tool-btn tool-run ${activeTool === 'run' ? 'active' : ''}" data-tool="run" data-court-id="${courtId}" title="Piirrä vapaa juoksuviiva">
                            🏃 Juoksu
                        </button>
                        <button class="tool-btn tool-shot ${activeTool === 'shot' ? 'active' : ''}" data-tool="shot" data-court-id="${courtId}" title="Piirrä laukaus maalia kohti">
                            💥 Veto
                        </button>
                        <button class="tool-btn tool-rect ${activeTool === 'rect' ? 'active' : ''}" data-tool="rect" data-court-id="${courtId}" title="Piirrä taktinen alue">
                            🔲 Alue
                        </button>
                        <button class="tool-btn tool-text ${activeTool === 'text' ? 'active' : ''}" data-tool="text" data-court-id="${courtId}" title="Lisää vapaateksti tai taktinen ohje kentälle">
                            📝 Teksti
                        </button>
                    </div>

                    <div class="toolbar-group">
                        <button class="tool-btn highlight-all-players" data-action="populate-all-players" data-court-id="${courtId}" title="Tuo kaikki pelaajaringin pelaajat kentälle">
                            👥 + Kaikki pelaajat
                        </button>
                        <button class="tool-btn highlight-extra-player" data-action="add-extra-player" data-court-id="${courtId}" title="Lisää oma pelaaja kentälle">
                            🔵 + Oma pelaaja
                        </button>
                        <button class="tool-btn highlight-opponent" data-action="add-opponent" data-court-id="${courtId}" title="Lisää vastustaja kentälle">
                            🔴 + Vastustaja
                        </button>
                        <button class="tool-btn highlight-ball" data-action="add-ball" data-court-id="${courtId}" title="Lisää pallo kentälle">
                            <img src="ball.png?v=22.0" width="18" height="18" alt="Pallo" style="vertical-align: middle; display: inline-block;"> + Pallo
                        </button>
                        <button class="tool-btn highlight-cone" data-action="add-cone" data-court-id="${courtId}" title="Lisää harjoitustötterö kentälle">
                            🔶 + Tötterö
                        </button>
                        <button class="tool-btn highlight-grid-paper ${isGridPaper ? 'active' : ''}" data-action="toggle-grid-paper" data-court-id="${courtId}" title="Vaihda ruutupaperipohja / normaali kenttä">
                            📐 Ruutupaperi
                        </button>
                        <button class="tool-btn" data-action="undo-drawing" data-court-id="${courtId}" title="Kumoa piirros">
                            ↩️ Kumoa
                        </button>
                        <button class="tool-btn highlight-orient" data-action="toggle-orientation" data-court-id="${courtId}" title="Vaihda kentän asentoa">
                            🔄 Asento
                        </button>
                    </div>
                </div>

                <div class="pitch-outer-wrapper">
                    <div class="pitch-container ${orientationMode === 'vertical' ? 'mode-vertical' : 'mode-horizontal'} ${isGridPaper ? 'mode-grid-paper' : ''} ${isFreeform ? 'mode-pure-canvas' : ''} ${rinkWhiteClass}" id="floorball-court-${courtId}" data-court-color="${courtColor}">
                        <div class="court-surface"></div>
                        <div class="court-center-line"></div>
                        <div class="center-spot-pink"></div>
                        <div class="center-line-tick tick-left"></div>
                        <div class="center-line-tick tick-right"></div>

                        <div class="court-center-logo-watermark" id="court-logo-watermark-${courtId}">
                            ${renderCourtWatermarkHtml(curTeam)}
                        </div>
                        <div class="court-arena-name-badge" id="court-arena-badge-${courtId}">
                            ${escapeHtml(curTeam.arenaName || '')}
                        </div>

                        <div class="goal-area-container goal-1">
                            <div class="goal-outer-box"></div>
                            <div class="goal-inner-crease"></div>
                            <div class="goal-net-frame"></div>
                        </div>
                        <div class="goal-area-container goal-2">
                            <div class="goal-outer-box"></div>
                            <div class="goal-inner-crease"></div>
                            <div class="goal-net-frame"></div>
                        </div>

                        <div class="faceoff-dot dot-tl"></div>
                        <div class="faceoff-dot dot-tr"></div>
                        <div class="faceoff-dot dot-bl"></div>
                        <div class="faceoff-dot dot-br"></div>

                        <canvas id="tactic-canvas-${courtId}"></canvas>
                        <div id="court-players-layer-${courtId}"></div>
                    </div>
                </div>

                <div class="court-notes-section">
                    <div class="court-notes-header">
                        <span class="court-notes-title">📝 Taktiset ohjeet / Kuvion selite:</span>
                        <span class="court-notes-hint">Kirjoita mitä tässä kuviossa tapahtuu</span>
                    </div>
                    <textarea class="court-notes-textarea" data-action="court-description-input" data-court-id="${courtId}" placeholder="Kirjoita kuvion ohjeet, esim: 1. Sentteri hakee pallon maalin takaa... 2. Pakit levittävät laitoihin...">${escapeHtml(court.description || '')}</textarea>
                </div>
            `;

            courtsVerticalList.appendChild(card);

            requestAnimationFrame(() => {
                initCourtBoardInstance(courtId);
            });
        });
    }

    function initCourtBoardInstance(courtId) {
        const courtKey = getCourtKey(courtId);
        const courtContainer = document.getElementById(`floorball-court-${courtId}`);
        const canvasEl = document.getElementById(`tactic-canvas-${courtId}`);
        const layersEl = document.getElementById(`court-players-layer-${courtId}`);

        if (!courtContainer || !canvasEl || !layersEl) return;
        if (typeof canvasEl.getContext !== 'function') return;

        const ctxEl = canvasEl.getContext('2d', { alpha: true });
        if (!ctxEl) return;

        function updateCanvasSizeAndRedraw() {
            let width = courtContainer.clientWidth || courtContainer.offsetWidth;
            let height = courtContainer.clientHeight || courtContainer.offsetHeight;

            if (width === 0 || height === 0) {
                const rect = courtContainer.getBoundingClientRect();
                width = rect.width;
                height = rect.height;
            }

            if (width > 0 && height > 0) {
                const pixelW = Math.round(width);
                const pixelH = Math.round(height);
                if (canvasEl.width !== pixelW || canvasEl.height !== pixelH) {
                    canvasEl.width = pixelW;
                    canvasEl.height = pixelH;
                }
                canvasEl.style.width = '100%';
                canvasEl.style.height = '100%';
                drawCanvasLinesForInstance(courtId, canvasEl, ctxEl);
                renderCourtNodesForInstance(courtId, layersEl);
            } else {
                // Retry if container is hidden or undergoing mobile tab transition
                let retries = courtContainer._measureRetries || 0;
                if (retries < 8) {
                    courtContainer._measureRetries = retries + 1;
                    setTimeout(updateCanvasSizeAndRedraw, 30 * retries + 40);
                }
            }
        }

        // Setup ResizeObserver for instant auto-resizing and repaints on mobile/desktop
        if (!courtContainer._resizeObserver && typeof ResizeObserver !== 'undefined') {
            courtContainer._resizeObserver = new ResizeObserver((entries) => {
                for (let entry of entries) {
                    const cr = entry.contentRect;
                    if (cr && cr.width > 0 && cr.height > 0) {
                        const pixelW = Math.round(cr.width);
                        const pixelH = Math.round(cr.height);
                        if (canvasEl.width !== pixelW || canvasEl.height !== pixelH) {
                            canvasEl.width = pixelW;
                            canvasEl.height = pixelH;
                            canvasEl.style.width = '100%';
                            canvasEl.style.height = '100%';
                            drawCanvasLinesForInstance(courtId, canvasEl, ctxEl);
                        }
                    }
                }
            });
            courtContainer._resizeObserver.observe(courtContainer);
        }

        updateCanvasSizeAndRedraw();
        renderCourtNodesForInstance(courtId, layersEl);

        // Multi-frame retries to guarantee immediate paint after mobile tab switches or Z Fold unfold
        setTimeout(updateCanvasSizeAndRedraw, 40);
        setTimeout(updateCanvasSizeAndRedraw, 120);
        setTimeout(updateCanvasSizeAndRedraw, 300);

        if (!canvasEl._drawingEventsAttached) {
            canvasEl._drawingEventsAttached = true;
            setupCourtCanvasDrawing(courtId, courtContainer, canvasEl, ctxEl);
        }
        setCourtDrawingTool(courtId, courtDrawingTools[courtId] || 'select');

        // Drag & drop receiver from left roster panel
        courtContainer.ondragover = (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
            courtContainer.classList.add('drag-hover-active');
        };

        courtContainer.ondragleave = (e) => {
            if (!courtContainer.contains(e.relatedTarget)) {
                courtContainer.classList.remove('drag-hover-active');
            }
        };

        courtContainer.ondrop = (e) => {
            e.preventDefault();
            courtContainer.classList.remove('drag-hover-active');

            let dragData = null;
            try {
                const raw = e.dataTransfer ? e.dataTransfer.getData('application/json') : null;
                if (raw) dragData = JSON.parse(raw);
            } catch(err) {}

            const source = draggedLineupSlot || draggedLiveSlot || dragData;
            let playerId = draggedRosterPlayerId || (e.dataTransfer ? e.dataTransfer.getData('text/plain') : null) || (source && source.playerId);
            if (!playerId) return;

            const targetNode = e.target.closest('.court-player-node');
            if (targetNode && targetNode.dataset.pos) {
                const targetPos = targetNode.dataset.pos;
                const targetLineup = targetNode.dataset.lineup || activeLineupKey;
                if (source && source.sourceLineup && source.sourcePos) {
                    executeLineupSlotMoveOrSwap(source, { targetLineup, targetPos });
                } else {
                    assignPlayerToLineupSlot(targetLineup, targetPos, playerId);
                }
                draggedLineupSlot = null;
                draggedLiveSlot = null;
                draggedRosterPlayerId = null;
                return;
            }

            if (source && source.sourceLineup && source.sourcePos) {
                draggedLineupSlot = null;
                draggedLiveSlot = null;
                draggedRosterPlayerId = null;
                return;
            }

            const player = roster.find(p => p.id === playerId);
            if (!player) return;

            const rect = courtContainer.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) return;

            let dropPctX = ((e.clientX - rect.left) / rect.width) * 100;
            let dropPctY = ((e.clientY - rect.top) / rect.height) * 100;

            dropPctX = Math.max(4, Math.min(96, Math.round(dropPctX * 10) / 10));
            dropPctY = Math.max(4, Math.min(96, Math.round(dropPctY * 10) / 10));

            const courtKey = getCourtKey(courtId);
            if (!lineupExtraPlayers[courtKey]) lineupExtraPlayers[courtKey] = [];

            const isMv = player.position === 'MV';
            lineupExtraPlayers[courtKey].push({
                id: 'p_ext_' + player.id + '_' + Date.now(),
                playerId: player.id,
                label: '#' + player.number,
                fullName: player.name,
                position: player.position,
                isMv: isMv,
                x: dropPctX,
                y: dropPctY
            });

            saveState(true);
            renderCourtBoards();
            renderRoster();
            showToast(`Pelaaja #${player.number} ${player.name} asetettu kentälle! 🏑`);
        };
    }

    function renderCourtNodesForInstance(courtId, layersEl) {
        layersEl.innerHTML = '';
        renderLineupPlayerNodesForInstance(courtId, layersEl);
        renderCourtExtraPlayersForInstance(courtId, layersEl);
        renderCourtBallsForInstance(courtId, layersEl);
        renderCourtConesForInstance(courtId, layersEl);
        renderCourtOpponentsForInstance(courtId, layersEl);
        renderCourtTextNotesForInstance(courtId, layersEl);
        renderCourtRectanglesForInstance(courtId, layersEl);
        renderCourtLineNodesForInstance(courtId, layersEl);
    }

    function renderLineupPlayerNodesForInstance(courtId, layersEl) {
        const currentLineup = lineups[activeLineupKey] || {};
        const posKeys = ['MV', 'VP', 'OP', 'VH', 'KH', 'OH', 'VM'];
        const courtKey = getCourtKey(courtId);
        const curTeam = teams.find(t => t.id === currentTeamId) || {};
        const tokenStyleClass = (curTeam.tokenStyle === 'jersey') ? 'token-style-jersey' : (curTeam.tokenStyle === 'pill' ? 'token-style-pill' : 'token-style-circle');

        posKeys.forEach(pos => {
            const playerId = currentLineup[pos];
            if (!playerId) return;

            const player = findPlayerInRoster(playerId);
            if (!player) return;

            let defaultCoords = DEFAULT_POS_COORDS[orientationMode][pos] || { x: 50, y: 50 };
            let posKeyStore = `${courtKey}_${pos}_${orientationMode}`;
            let fallbackKeyStore = `${activeLineupKey}_${pos}_${orientationMode}`;
            let coords = lineupCourtPositions[posKeyStore] || lineupCourtPositions[fallbackKeyStore] || defaultCoords;

            const isMv = isPlayerMv(player);
            const isVm = pos === 'VM';
            const node = document.createElement('div');
            node.className = `court-player-node ${isMv ? 'is-mv' : (isVm ? 'is-vm pos-node-vm' : 'is-field')} ${activeSelectedElementId === posKeyStore ? 'is-selected' : ''} ${tokenStyleClass}`;
            node.style.left = coords.x + '%';
            node.style.top = coords.y + '%';
            node.dataset.pos = pos;
            node.dataset.lineup = activeLineupKey;
            node.dataset.playerId = player.id;

            let labelText = `#${player.number} ${player.name}`;
            if (labelMode === 'num') labelText = '';
            if (labelMode === 'name' || labelMode === 'photo') labelText = player.name;
            if (isVm && labelText) labelText = `🪑 ${labelText}`;

            const showPhoto = (labelMode !== 'num') && !!player.photo;

            let circleInnerHtml = '';
            if (showPhoto) {
                circleInnerHtml = `
                    <div class="node-circle has-player-photo" style="background-image: url('${player.photo}') !important;" title="${escapeHtml(player.name)} - Kaksoisklikkaa muokataksesi">
                        <span class="node-num-tag">#${player.number}</span>
                        <button class="node-remove-btn" data-action="remove-lineup-player" data-pos="${pos}" data-court-id="${courtId}">✕</button>
                    </div>
                `;
            } else {
                circleInnerHtml = `
                    <div class="node-circle" title="${escapeHtml(player.name)} - Kaksoisklikkaa muokataksesi">
                        ${player.number}
                        <button class="node-remove-btn" data-action="remove-lineup-player" data-pos="${pos}" data-court-id="${courtId}">✕</button>
                    </div>
                `;
            }

            node.innerHTML = `
                ${circleInnerHtml}
                ${labelText ? `<div class="node-label">${player.isLoan ? '⭐' : ''} ${escapeHtml(labelText)}</div>` : ''}
            `;

            node.addEventListener('dblclick', (e) => {
                if (e.target.closest('button')) return;
                e.stopPropagation();
                openModal(player);
            });

            setupNodeTouchDragging(node, coords, posKeyStore, courtId, player);
            layersEl.appendChild(node);
        });
    }

    function renderCourtBallsForInstance(courtId, layersEl) {
        const courtKey = getCourtKey(courtId);
        const balls = lineupBalls[courtKey] || lineupBalls[activeLineupKey] || [];
        balls.forEach(ball => {
            const isSelected = activeSelectedElementId === ball.id;
            const ballNode = document.createElement('div');
            ballNode.className = `court-ball-node ${isSelected ? 'is-selected' : ''}`;
            ballNode.style.left = ball.x + '%';
            ballNode.style.top = ball.y + '%';

            ballNode.innerHTML = `
                <div class="ball-circle" title="Salibandypallo (Reikäpallo)">
                    <span style="font-size: 0.95rem; line-height: 1;">⚪</span>
                    <button class="ball-remove-btn" data-action="remove-ball" data-ball-id="${ball.id}" data-court-id="${courtId}">✕</button>
                </div>
            `;

            setupBallTouchDragging(ballNode, ball, courtId);
            layersEl.appendChild(ballNode);
        });
    }

    function renderCourtConesForInstance(courtId, layersEl) {
        const courtKey = getCourtKey(courtId);
        const cones = lineupCones[courtKey] || lineupCones[activeLineupKey] || [];
        cones.forEach(cone => {
            const isSelected = activeSelectedElementId === cone.id;
            const coneNode = document.createElement('div');
            coneNode.className = `court-cone-node ${isSelected ? 'is-selected' : ''}`;
            coneNode.style.left = cone.x + '%';
            coneNode.style.top = cone.y + '%';

            coneNode.innerHTML = `
                <div class="cone-circle" title="Harjoitustötterö / Kartio">
                    <span style="font-size: 0.95rem; line-height: 1;">🔶</span>
                    <button class="cone-remove-btn" data-action="remove-cone" data-cone-id="${cone.id}" data-court-id="${courtId}">✕</button>
                </div>
            `;

            setupConeTouchDragging(coneNode, cone, courtId);
            layersEl.appendChild(coneNode);
        });
    }

    function renderCourtOpponentsForInstance(courtId, layersEl) {
        const courtKey = getCourtKey(courtId);
        const opponents = lineupOpponents[courtKey] || lineupOpponents[activeLineupKey] || [];
        opponents.forEach(opp => {
            const isSelected = activeSelectedElementId === opp.id;
            const oppNode = document.createElement('div');
            oppNode.className = `court-opponent-node ${isSelected ? 'is-selected' : ''}`;
            oppNode.style.left = opp.x + '%';
            oppNode.style.top = opp.y + '%';

            oppNode.innerHTML = `
                <div class="opponent-circle" title="Vastustajan pelaaja">
                    ${escapeHtml(opp.label || 'V')}
                    <button class="opponent-remove-btn" data-action="remove-opponent" data-opp-id="${opp.id}" data-court-id="${courtId}">✕</button>
                </div>
            `;

            setupOpponentTouchDragging(oppNode, opp, courtId);
            layersEl.appendChild(oppNode);
        });
    }

    function renderCourtExtraPlayersForInstance(courtId, layersEl) {
        const courtKey = getCourtKey(courtId);
        const extraPlayers = lineupExtraPlayers[courtKey] || lineupExtraPlayers[activeLineupKey] || [];
        const curTeam = teams.find(t => t.id === currentTeamId) || {};
        const tokenStyleClass = (curTeam.tokenStyle === 'jersey') ? 'token-style-jersey' : (curTeam.tokenStyle === 'pill' ? 'token-style-pill' : 'token-style-circle');

        extraPlayers.forEach(extraP => {
            const isSelected = activeSelectedElementId === extraP.id;
            let player = null;
            if (extraP.playerId) {
                player = roster.find(p => p.id === extraP.playerId);
            }
            if (!player && extraP.label) {
                const cleanNum = parseInt(String(extraP.label).replace('#', '').trim(), 10);
                if (!isNaN(cleanNum)) {
                    player = roster.find(p => p.number === cleanNum);
                }
            }

            const isMv = player ? isPlayerMv(player) : (extraP.isMv || (extraP.position === 'MV'));
            const extraNode = document.createElement('div');
            extraNode.className = `court-extra-player-node ${isMv ? 'is-mv' : 'is-field'} ${isSelected ? 'is-selected' : ''} ${tokenStyleClass}`;
            extraNode.style.left = extraP.x + '%';
            extraNode.style.top = extraP.y + '%';

            let displayName = '';
            const fullName = player ? player.name : extraP.fullName;
            if (fullName && labelMode !== 'num') {
                displayName = `<span class="extra-player-subname">${escapeHtml(fullName)}</span>`;
            }

            const showPhoto = (labelMode !== 'num') && ((player && player.photo) || extraP.photo);
            const photoUrl = showPhoto ? ((player && player.photo) || extraP.photo) : '';
            let circleInnerHtml = '';
            if (photoUrl) {
                circleInnerHtml = `
                    <div class="extra-player-circle has-player-photo ${isMv ? 'is-mv-circle' : ''}" style="background-image: url('${photoUrl}') !important;" title="${escapeHtml(fullName || 'Oma pelaaja')} - Kaksoisklikkaa muokataksesi">
                        <span class="node-num-tag">${escapeHtml(extraP.label || (player ? '#' + player.number : 'P'))}</span>
                        <button class="extra-player-remove-btn" data-action="remove-extra-player" data-extra-id="${extraP.id}" data-court-id="${courtId}">✕</button>
                    </div>
                `;
            } else {
                circleInnerHtml = `
                    <div class="extra-player-circle ${isMv ? 'is-mv-circle' : ''}" title="${escapeHtml(fullName || 'Oma pelaaja')} - Kaksoisklikkaa muokataksesi">
                        ${escapeHtml(extraP.label || (player ? String(player.number) : 'P'))}
                        <button class="extra-player-remove-btn" data-action="remove-extra-player" data-extra-id="${extraP.id}" data-court-id="${courtId}">✕</button>
                    </div>
                `;
            }

            extraNode.innerHTML = `
                ${circleInnerHtml}
                ${displayName}
            `;

            setupExtraPlayerTouchDragging(extraNode, extraP, courtId, player);
            layersEl.appendChild(extraNode);
        });
    }

    function renderCourtTextNotesForInstance(courtId, layersEl) {
        const courtKey = getCourtKey(courtId);
        const textNotes = lineupTextNotes[courtKey] || lineupTextNotes[activeLineupKey] || [];
        textNotes.forEach(textObj => {
            const isSelected = activeSelectedElementId === textObj.id;
            const textNode = document.createElement('div');
            textNode.className = `court-text-node ${isSelected ? 'is-selected' : ''}`;
            textNode.style.left = textObj.x + '%';
            textNode.style.top = textObj.y + '%';

            textNode.innerHTML = `
                <div class="court-text-box" title="Kaksoisklikkaa muokataksesi. Siirrä vetämällä.">
                    <span class="court-text-content">${escapeHtml(textObj.text)}</span>
                    <button class="text-edit-btn" data-action="edit-text" data-text-id="${textObj.id}" data-court-id="${courtId}" title="Muokkaa tekstiä">✏️</button>
                    <button class="text-remove-btn" data-action="remove-text" data-text-id="${textObj.id}" data-court-id="${courtId}" title="Poista teksti">✕</button>
                </div>
            `;

            setupTextTouchDragging(textNode, textObj, courtId);
            layersEl.appendChild(textNode);
        });
    }

    function setupTextTouchDragging(textNode, textObj, courtId) {
        let isDragging = false;
        let rafId = null;

        const onPointerDown = (e) => {
            const tool = courtDrawingTools[courtId] || 'select';
            if (tool !== 'select' && tool !== 'text') return;
            selectCourtElement(textObj.id, textNode);
            if (e.target.closest('button')) return;

            isDragging = true;
            isAnyDraggingActive = true;
            try {
                textNode.setPointerCapture(e.pointerId);
            } catch (err) {}

            textNode.addEventListener('pointermove', onPointerMove);
            textNode.addEventListener('pointerup', onPointerUp);
            textNode.addEventListener('pointercancel', onPointerUp);
        };

        const onPointerMove = (e) => {
            if (!isDragging) return;
            e.preventDefault();

            const courtContainer = document.getElementById(`floorball-court-${courtId}`);
            if (!courtContainer) return;

            const rect = courtContainer.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) return;

            let newX = ((e.clientX - rect.left) / rect.width) * 100;
            let newY = ((e.clientY - rect.top) / rect.height) * 100;

            newX = Math.max(2, Math.min(98, newX));
            newY = Math.max(2, Math.min(98, newY));

            textObj.x = Math.round(newX * 10) / 10;
            textObj.y = Math.round(newY * 10) / 10;

            if (rafId) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => {
                textNode.style.left = textObj.x + '%';
                textNode.style.top = textObj.y + '%';
            });
        };

        const onPointerUp = (e) => {
            if (!isDragging) return;
            isDragging = false;
            isAnyDraggingActive = false;
            if (rafId) cancelAnimationFrame(rafId);
            textNode.removeEventListener('pointermove', onPointerMove);
            textNode.removeEventListener('pointerup', onPointerUp);
            textNode.removeEventListener('pointercancel', onPointerUp);
            saveState();
        };

        textNode.addEventListener('pointerdown', onPointerDown);
        textNode.addEventListener('dblclick', (e) => {
            e.stopPropagation();
            editCourtTextNote(courtId, textObj.id);
        });
    }

    function refreshCourtInstanceInPlace(courtId) {
        const canvasEl = document.getElementById(`tactic-canvas-${courtId}`);
        if (canvasEl && typeof canvasEl.getContext === 'function') {
            const ctxEl = canvasEl.getContext('2d');
            if (ctxEl) drawCanvasLinesForInstance(courtId, canvasEl, ctxEl);
        }
        const layersEl = document.getElementById(`court-players-layer-${courtId}`);
        if (layersEl) {
            renderCourtNodesForInstance(courtId, layersEl);
        }
    }

    function editCourtTextNote(courtId, textId) {
        const courtKey = getCourtKey(courtId);
        const list = lineupTextNotes[courtKey] || [];
        const textObj = list.find(t => t.id === textId);
        if (!textObj) return;

        const newText = prompt('Muokkaa tekstiä:', textObj.text);
        if (newText !== null && newText.trim() !== '') {
            textObj.text = newText.trim();
            saveState();
            refreshCourtInstanceInPlace(courtId);
            showToast('Teksti päivitetty! ✏️');
        }
    }

    function renderCourtRectanglesForInstance(courtId, layersEl) {
        const courtKey = getCourtKey(courtId);
        const drawings = lineupDrawings[courtKey] || lineupDrawings[activeLineupKey] || [];
        const rects = drawings.filter(d => d.type === 'rect');

        rects.forEach(rectObj => {
            const isSelected = activeSelectedElementId === rectObj.id;
            const rectNode = document.createElement('div');
            rectNode.className = `court-rect-node ${isSelected ? 'is-selected' : ''}`;
            rectNode.style.left = rectObj.x + '%';
            rectNode.style.top = rectObj.y + '%';
            rectNode.style.width = rectObj.w + '%';
            rectNode.style.height = rectObj.h + '%';

            rectNode.innerHTML = `
                <div class="rect-border-box" title="Siirrettävä taktinen alue">
                    <button class="rect-remove-btn" data-action="remove-rect" data-rect-id="${rectObj.id}" data-court-id="${courtId}">✕</button>
                </div>
            `;

            setupRectTouchDragging(rectNode, rectObj, courtId);
            layersEl.appendChild(rectNode);
        });
    }

    function getDrawingStepNum(drawing, drawingIndex, drawingsList) {
        if (drawing.stepNum !== undefined && drawing.stepNum !== null && drawing.stepNum !== '') {
            return String(drawing.stepNum);
        }
        let sameTypeDrawings = (drawingsList || []).filter(d => d.type === drawing.type);
        let idx = sameTypeDrawings.indexOf(drawing);
        return String(idx >= 0 ? (idx + 1) : (drawingIndex + 1));
    }

    function editLineStepNumber(courtId, lineId) {
        const courtKey = getCourtKey(courtId);
        const drawings = lineupDrawings[courtKey] || [];
        const lineObj = drawings.find(d => d.id === lineId);
        if (!lineObj) return;

        const currentNum = getDrawingStepNum(lineObj, 0, drawings);
        const typeLabel = lineObj.type === 'pass' ? 'Syötön' : (lineObj.type === 'shot' ? 'Vedon' : 'Liikkeen');
        const newNum = prompt(`Muokkaa ${typeLabel} numeroa (esim. 1, 2, 3... tai jätä tyhjäksi):`, currentNum);
        if (newNum !== null) {
            lineObj.stepNum = newNum.trim();
            saveState();
            refreshCourtInstanceInPlace(courtId);
            showToast(`${typeLabel} numero päivitetty: #${lineObj.stepNum || '-'} ✏️`);
        }
    }

    function renderCourtLineNodesForInstance(courtId, layersEl) {
        const courtKey = getCourtKey(courtId);
        const drawings = lineupDrawings[courtKey] || lineupDrawings[activeLineupKey] || [];
        const lineDrawings = drawings.filter(d => d.type === 'pass' || d.type === 'shot' || d.type === 'run');

        lineDrawings.forEach((lineObj, idx) => {
            const pts = lineObj.pointsPct;
            if (!pts || pts.length < 2) return;

            const stepNum = getDrawingStepNum(lineObj, idx, drawings);
            if (!lineObj.stepNum) lineObj.stepNum = stepNum;

            const startPct = pts[0];
            const endPct = pts[pts.length - 1];
            
            let midPct;
            if (lineObj.type === 'run' && pts.length > 2) {
                const midIdx = Math.floor(pts.length / 2);
                midPct = pts[midIdx];
            } else {
                midPct = {
                    x: (startPct.x + endPct.x) / 2,
                    y: (startPct.y + endPct.y) / 2
                };
            }

            let handleClass = 'pass-handle';
            if (lineObj.type === 'shot') { handleClass = 'shot-handle'; }
            if (lineObj.type === 'run') { handleClass = 'run-handle'; }

            const isSelected = activeSelectedElementId === lineObj.id;

            const lineNode = document.createElement('div');
            lineNode.className = `court-line-node ${isSelected ? 'is-selected' : ''}`;
            lineNode.style.left = midPct.x + '%';
            lineNode.style.top = midPct.y + '%';

            lineNode.innerHTML = `
                <div class="line-number-handle ${handleClass}" title="Vaihe #${stepNum} - Kaksoisklikkaa muokataksesi numeroa. Siirrä vetämällä.">
                    <span class="line-step-num">${escapeHtml(stepNum)}</span>
                    <button class="line-remove-btn" data-action="remove-line" data-line-id="${lineObj.id}" data-court-id="${courtId}" title="Poista viiva">✕</button>
                </div>
            `;

            lineNode.addEventListener('dblclick', (e) => {
                e.stopPropagation();
                editLineStepNumber(courtId, lineObj.id);
            });

            setupLineMidpointDragging(lineNode, lineObj, courtId);
            layersEl.appendChild(lineNode);

            if (lineObj.type === 'pass' || lineObj.type === 'shot') {
                const endpointNode = document.createElement('div');
                endpointNode.className = `line-endpoint-handle ${lineObj.type === 'shot' ? 'shot-endpoint' : 'pass-endpoint'} ${isSelected ? 'is-selected' : ''}`;
                endpointNode.style.left = endPct.x + '%';
                endpointNode.style.top = endPct.y + '%';
                endpointNode.title = 'Käännä tai säädä suuntaa sormella/hiirellä';

                setupLineEndpointDragging(endpointNode, lineObj, courtId);
                layersEl.appendChild(endpointNode);
            }
        });
    }

    function addBallToCourt(courtId) {
        const courtKey = getCourtKey(courtId);
        if (!lineupBalls || typeof lineupBalls !== 'object') lineupBalls = {};
        if (!lineupBalls[courtKey] || !Array.isArray(lineupBalls[courtKey])) {
            lineupBalls[courtKey] = [];
        }

        lineupBalls[courtKey].push({
            id: 'ball_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
            x: 55,
            y: 50
        });

        saveState();
        refreshCourtInstanceInPlace(courtId);
        showToast('Salibandypallo lisätty kentälle! ⚪');
    }

    function addConeToCourt(courtId) {
        const courtKey = getCourtKey(courtId);
        if (!lineupCones || typeof lineupCones !== 'object') lineupCones = {};
        if (!lineupCones[courtKey] || !Array.isArray(lineupCones[courtKey])) {
            lineupCones[courtKey] = [];
        }

        lineupCones[courtKey].push({
            id: 'cone_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
            x: 45,
            y: 50
        });

        saveState();
        refreshCourtInstanceInPlace(courtId);
        showToast('Harjoitustötterö lisätty kentälle! 🔶');
    }

    function addOpponentToCourt(courtId) {
        const courtKey = getCourtKey(courtId);
        if (!lineupOpponents || typeof lineupOpponents !== 'object') lineupOpponents = {};
        if (!lineupOpponents[courtKey] || !Array.isArray(lineupOpponents[courtKey])) {
            lineupOpponents[courtKey] = [];
        }

        const count = lineupOpponents[courtKey].length + 1;
        lineupOpponents[courtKey].push({
            id: 'opp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
            label: `V${count}`,
            x: 50,
            y: 35
        });

        saveState();
        refreshCourtInstanceInPlace(courtId);
        showToast('Vastustaja lisätty kentälle! 🔴');
    }

    function setCourtDrawingTool(courtId, tool) {
        courtDrawingTools[courtId] = tool;
        const courtCard = document.querySelector(`.court-board-card[data-court-id="${courtId}"]`);
        if (!courtCard) return;

        courtCard.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
        const activeBtn = courtCard.querySelector(`.tool-btn[data-tool="${tool}"]`);
        if (activeBtn) activeBtn.classList.add('active');

        const canvasEl = document.getElementById(`tactic-canvas-${courtId}`);
        const courtContainer = document.getElementById(`floorball-court-${courtId}`);
        if (canvasEl && courtContainer) {
            if (tool === 'select') {
                canvasEl.style.pointerEvents = 'none';
                canvasEl.style.touchAction = 'auto';
                courtContainer.classList.remove('drawing-active');
            } else {
                canvasEl.style.pointerEvents = 'auto';
                canvasEl.style.touchAction = 'none';
                courtContainer.classList.add('drawing-active');
            }
        }
    }

    function selectCourtElement(elementId, elementNode = null) {
        activeSelectedElementId = elementId;
        document.querySelectorAll('.court-player-node, .court-ball-node, .court-cone-node, .court-opponent-node, .court-text-node, .court-rect-node, .court-line-node, .line-endpoint-handle')
            .forEach(el => el.classList.remove('is-selected'));

        if (elementNode) {
            elementNode.classList.add('is-selected');
        }
    }

    function setupCourtCanvasDrawing(courtId, courtContainer, canvasEl, ctxEl) {
        canvasEl.addEventListener('pointerdown', (e) => {
            const tool = courtDrawingTools[courtId] || 'select';
            if (tool === 'select') return;

            if (tool === 'text') {
                e.preventDefault();
                const courtRect = courtContainer.getBoundingClientRect();
                let xPct = Math.max(4, Math.min(94, Math.round((((e.clientX - courtRect.left) / courtRect.width) * 100) * 10) / 10));
                let yPct = Math.max(4, Math.min(94, Math.round((((e.clientY - courtRect.top) / courtRect.height) * 100) * 10) / 10));

                const userText = prompt('Kirjoita teksti / ohje kentälle (esim. Karvaus 2-2-1, Apuheitto, Veto):', '');
                if (userText !== null && userText.trim() !== '') {
                    const courtKey = getCourtKey(courtId);
                    if (!lineupTextNotes[courtKey]) lineupTextNotes[courtKey] = [];
                    lineupTextNotes[courtKey].push({
                        id: 'text_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
                        text: userText.trim(),
                        x: xPct,
                        y: yPct
                    });
                    saveState();
                    refreshCourtInstanceInPlace(courtId);
                    showToast('Teksti lisätty kentälle! 📝');
                }
                return;
            }

            courtIsDrawingMap[courtId] = true;
            e.preventDefault();
            canvasEl.setPointerCapture(e.pointerId);

            const courtRect = courtContainer.getBoundingClientRect();
            const ptPct = {
                x: Math.max(0, Math.min(100, ((e.clientX - courtRect.left) / courtRect.width) * 100)),
                y: Math.max(0, Math.min(100, ((e.clientY - courtRect.top) / courtRect.height) * 100))
            };

            if (tool === 'pass' || tool === 'shot' || tool === 'rect') {
                courtPathPctMap[courtId] = [ptPct, ptPct];
            } else {
                courtPathPctMap[courtId] = [ptPct];
            }
        });

        canvasEl.addEventListener('pointermove', (e) => {
            if (!courtIsDrawingMap[courtId]) return;
            e.preventDefault();

            const tool = courtDrawingTools[courtId] || 'select';
            const courtRect = courtContainer.getBoundingClientRect();
            const ptPct = {
                x: Math.max(0, Math.min(100, ((e.clientX - courtRect.left) / courtRect.width) * 100)),
                y: Math.max(0, Math.min(100, ((e.clientY - courtRect.top) / courtRect.height) * 100))
            };

            let pathPct = courtPathPctMap[courtId] || [];
            if (tool === 'pass' || tool === 'shot' || tool === 'rect') {
                pathPct = [pathPct[0], ptPct];
            } else {
                pathPct.push(ptPct);
            }
            courtPathPctMap[courtId] = pathPct;

            drawCanvasLinesForInstance(courtId, canvasEl, ctxEl);
            drawPreviewPathForInstance(ctxEl, canvasEl, pathPct, tool);
        });

        canvasEl.addEventListener('pointerup', (e) => {
            if (!courtIsDrawingMap[courtId]) return;
            courtIsDrawingMap[courtId] = false;

            try {
                if (canvasEl.hasPointerCapture && canvasEl.hasPointerCapture(e.pointerId)) {
                    canvasEl.releasePointerCapture(e.pointerId);
                }
            } catch (err) {}

            const tool = courtDrawingTools[courtId] || 'select';
            const courtKey = getCourtKey(courtId);
            const pathPct = courtPathPctMap[courtId] || [];

            if (pathPct.length >= 2 || (tool === 'run' && pathPct.length > 1)) {
                if (!lineupDrawings[courtKey]) lineupDrawings[courtKey] = [];

                if (tool === 'rect') {
                    const p1 = pathPct[0];
                    const p2 = pathPct[pathPct.length - 1];

                    const xPct = Math.min(p1.x, p2.x);
                    const yPct = Math.min(p1.y, p2.y);
                    const wPct = Math.abs(p2.x - p1.x);
                    const hPct = Math.abs(p2.y - p1.y);

                    lineupDrawings[courtKey].push({
                        id: 'rect_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
                        type: 'rect',
                        x: Math.round(xPct * 10) / 10,
                        y: Math.round(yPct * 10) / 10,
                        w: Math.max(4, Math.round(wPct * 10) / 10),
                        h: Math.max(4, Math.round(hPct * 10) / 10)
                    });

                    saveState();
                    drawCanvasLinesForInstance(courtId, canvasEl, ctxEl);
                    const layersEl = document.getElementById(`court-players-layer-${courtId}`);
                    if (layersEl) renderCourtNodesForInstance(courtId, layersEl);
                    setCourtDrawingTool(courtId, tool);
                    showToast('Taktinen alue luotu! Työkalu pysyy aktiivisena 🔲');
                } else {
                    let color = '#38bdf8';
                    if (tool === 'pass') color = '#eab308';
                    if (tool === 'shot') color = '#ec4899';

                    const sameTypeLines = (lineupDrawings[courtKey] || []).filter(d => d.type === tool);
                    const nextStepNum = sameTypeLines.length + 1;

                    lineupDrawings[courtKey].push({
                        id: 'draw_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
                        type: tool,
                        stepNum: nextStepNum,
                        pointsPct: [...pathPct],
                        color: color
                    });

                    saveState();
                    drawCanvasLinesForInstance(courtId, canvasEl, ctxEl);
                    const layersEl = document.getElementById(`court-players-layer-${courtId}`);
                    if (layersEl) renderCourtNodesForInstance(courtId, layersEl);
                    setCourtDrawingTool(courtId, tool);
                    showToast(`${tool === 'pass' ? 'Syöttö' : (tool === 'shot' ? 'Veto' : 'Liike')} #${nextStepNum} piirretty! Työkalu pysyy aktiivisena 👍`);
                }
            }
            courtPathPctMap[courtId] = [];
            drawCanvasLinesForInstance(courtId, canvasEl, ctxEl);
        });

        canvasEl.addEventListener('pointercancel', (e) => {
            courtIsDrawingMap[courtId] = false;
            try {
                if (canvasEl.hasPointerCapture && canvasEl.hasPointerCapture(e.pointerId)) {
                    canvasEl.releasePointerCapture(e.pointerId);
                }
            } catch (err) {}
            courtPathPctMap[courtId] = [];
            drawCanvasLinesForInstance(courtId, canvasEl, ctxEl);
        });
    }

    function drawFloorballCourtBase(ctx, w, h, isVert, isGrid, isFree, curTeam, courtColorTheme) {
        // 1. Freeform mode (Open whiteboard)
        if (isFree) {
            const freeGrad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h));
            freeGrad.addColorStop(0, '#1e293b');
            freeGrad.addColorStop(1, '#0f172a');
            ctx.fillStyle = freeGrad;
            ctx.beginPath();
            ctx.roundRect(0, 0, w, h, 20);
            ctx.fill();

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
            ctx.lineWidth = 2;
            ctx.stroke();
            return;
        }

        // 2. Grid paper mode
        if (isGrid) {
            ctx.fillStyle = '#0b1329';
            ctx.beginPath();
            ctx.roundRect(0, 0, w, h, 20);
            ctx.fill();

            ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
            ctx.lineWidth = 1;
            const step = Math.max(16, Math.round(Math.min(w, h) / 25));
            for (let x = step; x < w; x += step) {
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, h);
                ctx.stroke();
            }
            for (let y = step; y < h; y += step) {
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(w, y);
                ctx.stroke();
            }

            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 3;
            ctx.strokeRect(2, 2, w - 4, h - 4);
            return;
        }

        // 3. Standard Floorball Court (Floor & Rink)
        let c1 = '#2563eb', c2 = '#1d4ed8', c3 = '#1e3a8a'; // classic blue default
        if (courtColorTheme === 'graphite') { c1 = '#475569'; c2 = '#334155'; c3 = '#1e293b'; }
        else if (courtColorTheme === 'wood') { c1 = '#a16207'; c2 = '#854d0e'; c3 = '#451a03'; }
        else if (courtColorTheme === 'green') { c1 = '#059669'; c2 = '#047857'; c3 = '#064e3b'; }
        else if (courtColorTheme === 'terracotta') { c1 = '#be123c'; c2 = '#9f1239'; c3 = '#4c0519'; }

        const floorGrad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.15, w / 2, h / 2, Math.max(w, h) * 0.75);
        floorGrad.addColorStop(0, c1);
        floorGrad.addColorStop(0.6, c2);
        floorGrad.addColorStop(1, c3);

        ctx.fillStyle = floorGrad;
        ctx.beginPath();
        const cornerR = Math.max(12, Math.min(24, Math.round(Math.min(w, h) * 0.05)));
        ctx.roundRect(0, 0, w, h, cornerR);
        ctx.fill();

        // White Rink Board
        ctx.strokeStyle = (curTeam && curTeam.rinkColor === 'white') ? '#f8fafc' : '#ffffff';
        ctx.lineWidth = Math.max(3, Math.round(Math.min(w, h) * 0.008));
        ctx.stroke();

        // Center Watermark Logo
        if (curTeam && curTeam.showCourtLogo !== false && curTeam.logo) {
            if (isImageLogo(curTeam.logo)) {
                const courtImg = getCourtCachedImage(curTeam.logo, () => renderCourtBoards());
                if (courtImg && courtImg.complete && courtImg.naturalWidth > 0) {
                    ctx.save();
                    ctx.globalAlpha = 0.22;
                    const logoSize = Math.round(Math.min(w, h) * 0.28);
                    ctx.drawImage(courtImg, (w - logoSize) / 2, (h - logoSize) / 2, logoSize, logoSize);
                    ctx.restore();
                }
            } else {
                ctx.save();
                ctx.globalAlpha = 0.20;
                const logoSize = Math.round(Math.min(w, h) * 0.22);
                ctx.font = `bold ${logoSize}px "Outfit", sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(curTeam.logo, w / 2, h / 2);
                ctx.restore();
            }
        }

        // Arena Name Badge
        if (curTeam && curTeam.arenaName) {
            ctx.save();
            ctx.globalAlpha = 0.45;
            const arenaSize = Math.max(9, Math.round(Math.min(w, h) * 0.026));
            ctx.font = `bold ${arenaSize}px "Plus Jakarta Sans", sans-serif`;
            ctx.fillStyle = '#ffffff';
            ctx.textBaseline = 'bottom';
            if (isVert) {
                ctx.textAlign = 'center';
                ctx.fillText(curTeam.arenaName.toUpperCase(), w / 2, h - 8);
            } else {
                ctx.textAlign = 'right';
                ctx.fillText(curTeam.arenaName.toUpperCase(), w - 16, h - 8);
            }
            ctx.restore();
        }

        // Center Line & Center Spot
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.lineWidth = Math.max(2, Math.round(Math.min(w, h) * 0.006));

        if (isVert) {
            // Vertical Court Orientation (Goals top & bottom)
            const midY = h / 2;
            ctx.beginPath();
            ctx.moveTo(0, midY);
            ctx.lineTo(w, midY);
            ctx.stroke();

            // Ticks at 15% and 85%
            const tickH = Math.max(6, Math.round(h * 0.015));
            ctx.beginPath();
            ctx.moveTo(w * 0.15, midY - tickH);
            ctx.lineTo(w * 0.15, midY + tickH);
            ctx.moveTo(w * 0.85, midY - tickH);
            ctx.lineTo(w * 0.85, midY + tickH);
            ctx.stroke();

            // Pink Center Spot
            ctx.fillStyle = '#ec4899';
            ctx.beginPath();
            ctx.arc(w / 2, midY, Math.max(4, Math.round(Math.min(w, h) * 0.014)), 0, Math.PI * 2);
            ctx.fill();

            // Goal 1 (Top)
            const gw = w * 0.30;
            const gh = h * 0.17;
            const gx = w / 2 - gw / 2;
            const gy1 = h * 0.07;
            ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = Math.max(1.5, Math.round(Math.min(w, h) * 0.005));
            ctx.fillRect(gx, gy1, gw, gh);
            ctx.strokeRect(gx, gy1, gw, gh);

            // Goal 1 Inner Crease (dashed)
            ctx.strokeStyle = '#ffffff';
            ctx.setLineDash([5, 4]);
            const crW1 = gw * 0.70;
            const crH1 = gh * 0.45;
            ctx.strokeRect(w / 2 - crW1 / 2, gy1 + 6, crW1, crH1);
            ctx.setLineDash([]);

            // Goal 1 Net
            ctx.fillStyle = '#dc2626';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            const netW1 = gw * 0.52;
            const netH1 = Math.max(8, gh * 0.20);
            ctx.fillRect(w / 2 - netW1 / 2, gy1 + 3, netW1, netH1);
            ctx.strokeRect(w / 2 - netW1 / 2, gy1 + 3, netW1, netH1);

            // Goal 2 (Bottom)
            const gy2 = h - gh - h * 0.07;
            ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = Math.max(1.5, Math.round(Math.min(w, h) * 0.005));
            ctx.fillRect(gx, gy2, gw, gh);
            ctx.strokeRect(gx, gy2, gw, gh);

            // Goal 2 Inner Crease (dashed)
            ctx.strokeStyle = '#ffffff';
            ctx.setLineDash([5, 4]);
            ctx.strokeRect(w / 2 - crW1 / 2, gy2 + gh - 6 - crH1, crW1, crH1);
            ctx.setLineDash([]);

            // Goal 2 Net
            ctx.fillStyle = '#dc2626';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            const netW1_bot = gw * 0.52;
            const netH1_bot = Math.max(8, gh * 0.20);
            ctx.fillRect(w / 2 - netW1_bot / 2, gy2 + gh - 3 - netH1_bot, netW1_bot, netH1_bot);
            ctx.strokeRect(w / 2 - netW1_bot / 2, gy2 + gh - 3 - netH1_bot, netW1_bot, netH1_bot);

            // 4 Face-off dots
            const dotR = Math.max(3.5, Math.round(Math.min(w, h) * 0.012));
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#ec4899';
            ctx.lineWidth = 2;
            [
                { x: w * 0.125, y: h * 0.07 },
                { x: w * 0.875, y: h * 0.07 },
                { x: w * 0.125, y: h * 0.93 },
                { x: w * 0.875, y: h * 0.93 }
            ].forEach(d => {
                ctx.beginPath();
                ctx.arc(d.x, d.y, dotR, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            });

        } else {
            // Horizontal Court Orientation (Goals left & right)
            const midX = w / 2;
            ctx.beginPath();
            ctx.moveTo(midX, 0);
            ctx.lineTo(midX, h);
            ctx.stroke();

            // Ticks at 15% and 85%
            const tickW = Math.max(6, Math.round(w * 0.015));
            ctx.beginPath();
            ctx.moveTo(midX - tickW, h * 0.15);
            ctx.lineTo(midX + tickW, h * 0.15);
            ctx.moveTo(midX - tickW, h * 0.85);
            ctx.lineTo(midX + tickW, h * 0.85);
            ctx.stroke();

            // Pink Center Spot
            ctx.fillStyle = '#ec4899';
            ctx.beginPath();
            ctx.arc(midX, h / 2, Math.max(4, Math.round(Math.min(w, h) * 0.014)), 0, Math.PI * 2);
            ctx.fill();

            // Left Goal
            const gw = w * 0.17;
            const gh = h * 0.30;
            const gx1 = w * 0.07;
            const gy = h / 2 - gh / 2;
            ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = Math.max(1.5, Math.round(Math.min(w, h) * 0.005));
            ctx.fillRect(gx1, gy, gw, gh);
            ctx.strokeRect(gx1, gy, gw, gh);

            // Left Inner Crease
            ctx.strokeStyle = '#ffffff';
            ctx.setLineDash([5, 4]);
            const crW2 = gw * 0.45;
            const crH2 = gh * 0.70;
            ctx.strokeRect(gx1 + 6, h / 2 - crH2 / 2, crW2, crH2);
            ctx.setLineDash([]);

            // Left Net
            ctx.fillStyle = '#dc2626';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            const netW2 = Math.max(8, gw * 0.20);
            const netH2 = gh * 0.52;
            ctx.fillRect(gx1 + 3, h / 2 - netH2 / 2, netW2, netH2);
            ctx.strokeRect(gx1 + 3, h / 2 - netH2 / 2, netW2, netH2);

            // Right Goal
            const gx2 = w - gw - w * 0.07;
            ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = Math.max(1.5, Math.round(Math.min(w, h) * 0.005));
            ctx.fillRect(gx2, gy, gw, gh);
            ctx.strokeRect(gx2, gy, gw, gh);

            // Right Inner Crease
            ctx.strokeStyle = '#ffffff';
            ctx.setLineDash([5, 4]);
            ctx.strokeRect(gx2 + gw - 6 - crW2, h / 2 - crH2 / 2, crW2, crH2);
            ctx.setLineDash([]);

            // Right Net
            ctx.fillStyle = '#dc2626';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            const netW2_r = Math.max(8, gw * 0.20);
            const netH2_r = gh * 0.52;
            ctx.fillRect(gx2 + gw - 3 - netW2_r, h / 2 - netH2_r / 2, netW2_r, netH2_r);
            ctx.strokeRect(gx2 + gw - 3 - netW2_r, h / 2 - netH2_r / 2, netW2_r, netH2_r);

            // 4 Face-off dots
            const dotR = Math.max(3.5, Math.round(Math.min(w, h) * 0.012));
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#ec4899';
            ctx.lineWidth = 2;
            [
                { x: w * 0.07, y: h * 0.125 },
                { x: w * 0.07, y: h * 0.875 },
                { x: w * 0.93, y: h * 0.125 },
                { x: w * 0.93, y: h * 0.875 }
            ].forEach(d => {
                ctx.beginPath();
                ctx.arc(d.x, d.y, dotR, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            });
        }
    }

    function drawCanvasLinesForInstance(courtId, canvasEl, ctxEl) {
        const w = canvasEl.width;
        const h = canvasEl.height;
        if (w === 0 || h === 0) return;

        const courtKey = getCourtKey(courtId);
        const isVert = (orientationMode === 'vertical');
        const isGrid = (lineupGridPaper[courtKey] !== undefined) ? !!lineupGridPaper[courtKey] : (activeLineupKey === 'freeform');
        const isFree = (activeLineupKey === 'freeform');
        const curTeam = teams.find(t => t.id === currentTeamId) || {};

        // 1. Draw base floorball court background & lines
        drawFloorballCourtBase(ctxEl, w, h, isVert, isGrid, isFree, curTeam, courtColor);

        // 2. Draw tactical paths, passes, runs, shots, zones
        const currentDrawings = lineupDrawings[courtKey] || lineupDrawings[activeLineupKey] || [];
        currentDrawings.forEach((draw, idx) => {
            if (!draw.stepNum && draw.type !== 'rect') {
                draw.stepNum = getDrawingStepNum(draw, idx, currentDrawings);
            }
            renderPathOnCtx(ctxEl, canvasEl, draw, draw.type, draw.color);
        });
    }

    function drawPreviewPathForInstance(ctxEl, canvasEl, pointsPct, tool) {
        let color = '#38bdf8';
        if (tool === 'pass') color = '#eab308';
        if (tool === 'shot') color = '#ec4899';
        if (tool === 'rect') color = '#60a5fa';
        renderPathOnCtx(ctxEl, canvasEl, { pointsPct: pointsPct }, tool, color);
    }

    function renderPathOnCtx(ctxEl, canvasEl, drawObj, type, color) {
        const ptsPct = drawObj.pointsPct;
        const canvasW = canvasEl.width;
        const canvasH = canvasEl.height;

        if (type === 'rect') {
            let x, y, w, h;
            if (drawObj.x !== undefined && drawObj.w !== undefined) {
                x = (drawObj.x / 100) * canvasW;
                y = (drawObj.y / 100) * canvasH;
                w = (drawObj.w / 100) * canvasW;
                h = (drawObj.h / 100) * canvasH;
            } else if (ptsPct && ptsPct.length >= 2) {
                const p1 = ptsPct[0];
                const p2 = ptsPct[ptsPct.length - 1];
                x = (Math.min(p1.x, p2.x) / 100) * canvasW;
                y = (Math.min(p1.y, p2.y) / 100) * canvasH;
                w = (Math.abs(p2.x - p1.x) / 100) * canvasW;
                h = (Math.abs(p2.y - p1.y) / 100) * canvasH;
            } else {
                return;
            }

            ctxEl.save();
            ctxEl.fillStyle = 'rgba(59, 130, 246, 0.20)';
            ctxEl.strokeStyle = '#60a5fa';
            ctxEl.lineWidth = 2;
            ctxEl.setLineDash([6, 4]);
            ctxEl.fillRect(x, y, w, h);
            ctxEl.strokeRect(x, y, w, h);
            ctxEl.restore();
            return;
        }

        if (!ptsPct || ptsPct.length < 2) return;

        const points = ptsPct.map(p => ({
            x: (p.x / 100) * canvasW,
            y: (p.y / 100) * canvasH
        }));

        if (type === 'pass') {
            const start = points[0];
            const end = points[points.length - 1];
            ctxEl.save();
            ctxEl.strokeStyle = color || '#eab308';
            ctxEl.lineWidth = 3.5;
            ctxEl.lineCap = 'round';
            ctxEl.setLineDash([8, 6]);

            ctxEl.beginPath();
            ctxEl.moveTo(start.x, start.y);
            ctxEl.lineTo(end.x, end.y);
            ctxEl.stroke();

            const angle = Math.atan2(end.y - start.y, end.x - start.x);
            ctxEl.setLineDash([]);
            ctxEl.fillStyle = color || '#eab308';
            ctxEl.beginPath();
            ctxEl.moveTo(end.x, end.y);
            ctxEl.lineTo(end.x - 16 * Math.cos(angle - Math.PI / 5), end.y - 16 * Math.sin(angle - Math.PI / 5));
            ctxEl.lineTo(end.x - 16 * Math.cos(angle + Math.PI / 5), end.y - 16 * Math.sin(angle + Math.PI / 5));
            ctxEl.closePath();
            ctxEl.fill();
            ctxEl.restore();
            return;
        }

        if (type === 'shot') {
            const start = points[0];
            const end = points[points.length - 1];
            ctxEl.save();
            ctxEl.strokeStyle = color || '#ec4899';
            ctxEl.lineWidth = 4.5;
            ctxEl.lineCap = 'round';
            ctxEl.setLineDash([10, 4]);

            ctxEl.beginPath();
            ctxEl.moveTo(start.x, start.y);
            ctxEl.lineTo(end.x, end.y);
            ctxEl.stroke();

            const angle = Math.atan2(end.y - start.y, end.x - start.x);
            ctxEl.setLineDash([]);
            ctxEl.fillStyle = color || '#ec4899';
            ctxEl.beginPath();
            ctxEl.moveTo(end.x, end.y);
            ctxEl.lineTo(end.x - 16 * Math.cos(angle - Math.PI / 5), end.y - 16 * Math.sin(angle - Math.PI / 5));
            ctxEl.lineTo(end.x - 16 * Math.cos(angle + Math.PI / 5), end.y - 16 * Math.sin(angle + Math.PI / 5));
            ctxEl.closePath();
            ctxEl.fill();

            ctxEl.strokeStyle = '#ffffff';
            ctxEl.lineWidth = 2;
            ctxEl.beginPath();
            ctxEl.arc(end.x, end.y, 7, 0, 2 * Math.PI);
            ctxEl.stroke();
            ctxEl.restore();
            return;
        }

        ctxEl.save();
        ctxEl.strokeStyle = color || '#38bdf8';
        ctxEl.lineWidth = 3.5;
        ctxEl.lineCap = 'round';
        ctxEl.lineJoin = 'round';
        ctxEl.setLineDash([]);

        ctxEl.beginPath();
        ctxEl.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
            ctxEl.lineTo(points[i].x, points[i].y);
        }
        ctxEl.stroke();

        const end = points[points.length - 1];
        const prev = points[Math.max(0, points.length - 4)];
        const angle = Math.atan2(end.y - prev.y, end.x - prev.x);

        ctxEl.fillStyle = color || '#38bdf8';
        ctxEl.beginPath();
        ctxEl.moveTo(end.x, end.y);
        ctxEl.lineTo(end.x - 16 * Math.cos(angle - Math.PI / 5), end.y - 16 * Math.sin(angle - Math.PI / 5));
        ctxEl.lineTo(end.x - 16 * Math.cos(angle + Math.PI / 5), end.y - 16 * Math.sin(angle + Math.PI / 5));
        ctxEl.closePath();
        ctxEl.fill();
        ctxEl.restore();
    }

    function setupLineMidpointDragging(lineNode, lineObj, courtId) {
        let isDragging = false;
        let startPointer = { x: 0, y: 0 };
        let initialPts = [];
        let rafId = null;

        const onPointerDown = (e) => {
            const tool = courtDrawingTools[courtId] || 'select';
            if (tool !== 'select') return;
            selectCourtElement(lineObj.id, lineNode);
            if (e.target.classList.contains('line-remove-btn')) return;

            isDragging = true;
            isAnyDraggingActive = true;
            startPointer = { x: e.clientX, y: e.clientY };
            initialPts = JSON.parse(JSON.stringify(lineObj.pointsPct));
            lineNode.setPointerCapture(e.pointerId);

            lineNode.addEventListener('pointermove', onPointerMove);
            lineNode.addEventListener('pointerup', onPointerUp);
            lineNode.addEventListener('pointercancel', onPointerUp);
        };

        const onPointerMove = (e) => {
            if (!isDragging) return;
            e.preventDefault();

            const courtContainer = document.getElementById(`floorball-court-${courtId}`);
            if (!courtContainer) return;

            const courtRect = courtContainer.getBoundingClientRect();
            const deltaPctX = ((e.clientX - startPointer.x) / courtRect.width) * 100;
            const deltaPctY = ((e.clientY - startPointer.y) / courtRect.height) * 100;

            for (let i = 0; i < lineObj.pointsPct.length; i++) {
                let nX = initialPts[i].x + deltaPctX;
                let nY = initialPts[i].y + deltaPctY;
                lineObj.pointsPct[i].x = Math.round(nX * 10) / 10;
                lineObj.pointsPct[i].y = Math.round(nY * 10) / 10;
            }

            const startPct = lineObj.pointsPct[0];
            const endPct = lineObj.pointsPct[lineObj.pointsPct.length - 1];
            let midX, midY;
            if (lineObj.type === 'run' && lineObj.pointsPct.length > 2) {
                const midIdx = Math.floor(lineObj.pointsPct.length / 2);
                midX = lineObj.pointsPct[midIdx].x;
                midY = lineObj.pointsPct[midIdx].y;
            } else {
                midX = (startPct.x + endPct.x) / 2;
                midY = (startPct.y + endPct.y) / 2;
            }

            if (rafId) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => {
                lineNode.style.left = midX + '%';
                lineNode.style.top = midY + '%';
                const canvasEl = document.getElementById(`tactic-canvas-${courtId}`);
                if (canvasEl) drawCanvasLinesForInstance(courtId, canvasEl, canvasEl.getContext('2d'));
            });
        };

        const onPointerUp = (e) => {
            if (!isDragging) return;
            isDragging = false;
            isAnyDraggingActive = false;
            if (rafId) cancelAnimationFrame(rafId);
            lineNode.removeEventListener('pointermove', onPointerMove);
            lineNode.removeEventListener('pointerup', onPointerUp);
            lineNode.removeEventListener('pointercancel', onPointerUp);
            saveState();
            const canvasEl = document.getElementById(`tactic-canvas-${courtId}`);
            if (canvasEl) drawCanvasLinesForInstance(courtId, canvasEl, canvasEl.getContext('2d'));
            const layersEl = document.getElementById(`court-players-layer-${courtId}`);
            if (layersEl) renderCourtNodesForInstance(courtId, layersEl);
        };

        lineNode.addEventListener('pointerdown', onPointerDown);
    }

    function setupLineEndpointDragging(endpointNode, lineObj, courtId) {
        let isDragging = false;
        let rafId = null;

        const onPointerDown = (e) => {
            const tool = courtDrawingTools[courtId] || 'select';
            if (tool !== 'select') return;
            selectCourtElement(lineObj.id, endpointNode);

            isDragging = true;
            isAnyDraggingActive = true;
            endpointNode.setPointerCapture(e.pointerId);

            endpointNode.addEventListener('pointermove', onPointerMove);
            endpointNode.addEventListener('pointerup', onPointerUp);
            endpointNode.addEventListener('pointercancel', onPointerUp);
        };

        const onPointerMove = (e) => {
            if (!isDragging) return;
            e.preventDefault();

            const courtContainer = document.getElementById(`floorball-court-${courtId}`);
            if (!courtContainer) return;

            const courtRect = courtContainer.getBoundingClientRect();
            let newX = ((e.clientX - courtRect.left) / courtRect.width) * 100;
            let newY = ((e.clientY - courtRect.top) / courtRect.height) * 100;

            newX = Math.max(1, Math.min(99, newX));
            newY = Math.max(1, Math.min(99, newY));

            lineObj.pointsPct[1] = {
                x: Math.round(newX * 10) / 10,
                y: Math.round(newY * 10) / 10
            };

            if (rafId) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => {
                endpointNode.style.left = lineObj.pointsPct[1].x + '%';
                endpointNode.style.top = lineObj.pointsPct[1].y + '%';
                const canvasEl = document.getElementById(`tactic-canvas-${courtId}`);
                if (canvasEl) drawCanvasLinesForInstance(courtId, canvasEl, canvasEl.getContext('2d'));
            });
        };

        const onPointerUp = (e) => {
            if (!isDragging) return;
            isDragging = false;
            isAnyDraggingActive = false;
            if (rafId) cancelAnimationFrame(rafId);
            endpointNode.removeEventListener('pointermove', onPointerMove);
            endpointNode.removeEventListener('pointerup', onPointerUp);
            endpointNode.removeEventListener('pointercancel', onPointerUp);
            saveState();
            const canvasEl = document.getElementById(`tactic-canvas-${courtId}`);
            if (canvasEl) drawCanvasLinesForInstance(courtId, canvasEl, canvasEl.getContext('2d'));
            const layersEl = document.getElementById(`court-players-layer-${courtId}`);
            if (layersEl) renderCourtNodesForInstance(courtId, layersEl);
        };

        endpointNode.addEventListener('pointerdown', onPointerDown);
    }

    function setupConeTouchDragging(coneNode, coneObj, courtId) {
        let isDragging = false;
        let rafId = null;

        const onPointerDown = (e) => {
            const tool = courtDrawingTools[courtId] || 'select';
            if (tool !== 'select') return;
            selectCourtElement(coneObj.id, coneNode);
            if (e.target.classList.contains('cone-remove-btn')) return;
            
            isDragging = true;
            isAnyDraggingActive = true;
            coneNode.setPointerCapture(e.pointerId);

            coneNode.addEventListener('pointermove', onPointerMove);
            coneNode.addEventListener('pointerup', onPointerUp);
            coneNode.addEventListener('pointercancel', onPointerUp);
        };

        const onPointerMove = (e) => {
            if (!isDragging) return;
            e.preventDefault();

            const courtContainer = document.getElementById(`floorball-court-${courtId}`);
            if (!courtContainer) return;

            const rect = courtContainer.getBoundingClientRect();
            let newX = ((e.clientX - rect.left) / rect.width) * 100;
            let newY = ((e.clientY - rect.top) / rect.height) * 100;

            newX = Math.max(3, Math.min(97, newX));
            newY = Math.max(3, Math.min(97, newY));

            coneObj.x = Math.round(newX * 10) / 10;
            coneObj.y = Math.round(newY * 10) / 10;

            if (rafId) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => {
                coneNode.style.left = coneObj.x + '%';
                coneNode.style.top = coneObj.y + '%';
            });
        };

        const onPointerUp = (e) => {
            if (!isDragging) return;
            isDragging = false;
            isAnyDraggingActive = false;
            if (rafId) cancelAnimationFrame(rafId);
            coneNode.removeEventListener('pointermove', onPointerMove);
            coneNode.removeEventListener('pointerup', onPointerUp);
            coneNode.removeEventListener('pointercancel', onPointerUp);
            saveState();
        };

        coneNode.addEventListener('pointerdown', onPointerDown);
    }

    function setupOpponentTouchDragging(oppNode, oppObj, courtId) {
        let isDragging = false;
        let rafId = null;

        const onPointerDown = (e) => {
            const tool = courtDrawingTools[courtId] || 'select';
            if (tool !== 'select') return;
            selectCourtElement(oppObj.id, oppNode);
            if (e.target.classList.contains('opponent-remove-btn')) return;
            
            isDragging = true;
            isAnyDraggingActive = true;
            oppNode.setPointerCapture(e.pointerId);

            oppNode.addEventListener('pointermove', onPointerMove);
            oppNode.addEventListener('pointerup', onPointerUp);
            oppNode.addEventListener('pointercancel', onPointerUp);
        };

        const onPointerMove = (e) => {
            if (!isDragging) return;
            e.preventDefault();

            const courtContainer = document.getElementById(`floorball-court-${courtId}`);
            if (!courtContainer) return;

            const rect = courtContainer.getBoundingClientRect();
            let newX = ((e.clientX - rect.left) / rect.width) * 100;
            let newY = ((e.clientY - rect.top) / rect.height) * 100;

            newX = Math.max(3, Math.min(97, newX));
            newY = Math.max(3, Math.min(97, newY));

            oppObj.x = Math.round(newX * 10) / 10;
            oppObj.y = Math.round(newY * 10) / 10;

            if (rafId) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => {
                oppNode.style.left = oppObj.x + '%';
                oppNode.style.top = oppObj.y + '%';
            });
        };

        const onPointerUp = (e) => {
            if (!isDragging) return;
            isDragging = false;
            isAnyDraggingActive = false;
            if (rafId) cancelAnimationFrame(rafId);
            oppNode.removeEventListener('pointermove', onPointerMove);
            oppNode.removeEventListener('pointerup', onPointerUp);
            oppNode.removeEventListener('pointercancel', onPointerUp);
            saveState();
        };

        oppNode.addEventListener('pointerdown', onPointerDown);
    }

    function setupExtraPlayerTouchDragging(extraNode, extraObj, courtId, boundPlayer = null) {
        let isDragging = false;
        let hasMoved = false;
        let startX = 0;
        let startY = 0;
        let rafId = null;
        let lastTapTime = 0;

        const handleEdit = () => {
            let p = boundPlayer;
            if (!p && extraObj.playerId) {
                p = roster.find(item => item.id === extraObj.playerId);
            }
            if (!p && extraObj.label) {
                const cleanNum = parseInt(String(extraObj.label).replace('#', '').trim(), 10);
                if (!isNaN(cleanNum)) {
                    p = roster.find(item => item.number === cleanNum);
                }
            }

            if (p) {
                openModal(p);
            } else {
                const newLabel = prompt('Syötä pelaajan numero tai tunnus (esim. 19, P1, OP):', extraObj.label || 'P');
                if (newLabel !== null && newLabel.trim() !== '') {
                    extraObj.label = newLabel.trim();
                    saveState();
                    refreshCourtInstanceInPlace(courtId);
                }
            }
        };

        const onPointerDown = (e) => {
            const tool = courtDrawingTools[courtId] || 'select';
            if (tool !== 'select') return;
            selectCourtElement(extraObj.id, extraNode);
            if (e.target.classList.contains('extra-player-remove-btn')) return;

            const now = Date.now();
            if (now - lastTapTime < 350) {
                lastTapTime = 0;
                handleEdit();
                return;
            }
            lastTapTime = now;

            isDragging = true;
            isAnyDraggingActive = true;
            hasMoved = false;
            startX = e.clientX;
            startY = e.clientY;
            extraNode.setPointerCapture(e.pointerId);

            extraNode.addEventListener('pointermove', onPointerMove);
            extraNode.addEventListener('pointerup', onPointerUp);
            extraNode.addEventListener('pointercancel', onPointerUp);
        };

        const onPointerMove = (e) => {
            if (!isDragging) return;
            if (Math.abs(e.clientX - startX) > 4 || Math.abs(e.clientY - startY) > 4) {
                hasMoved = true;
            }
            e.preventDefault();

            const courtContainer = document.getElementById(`floorball-court-${courtId}`);
            if (!courtContainer) return;

            const rect = courtContainer.getBoundingClientRect();
            let newX = ((e.clientX - rect.left) / rect.width) * 100;
            let newY = ((e.clientY - rect.top) / rect.height) * 100;

            newX = Math.max(3, Math.min(97, newX));
            newY = Math.max(3, Math.min(97, newY));

            extraObj.x = Math.round(newX * 10) / 10;
            extraObj.y = Math.round(newY * 10) / 10;

            if (rafId) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => {
                extraNode.style.left = extraObj.x + '%';
                extraNode.style.top = extraObj.y + '%';
            });
        };

        const onPointerUp = (e) => {
            if (!isDragging) return;
            isDragging = false;
            isAnyDraggingActive = false;
            if (rafId) cancelAnimationFrame(rafId);
            extraNode.removeEventListener('pointermove', onPointerMove);
            extraNode.removeEventListener('pointerup', onPointerUp);
            extraNode.removeEventListener('pointercancel', onPointerUp);
            try { extraNode.releasePointerCapture(e.pointerId); } catch(err) {}

            extraNode.style.pointerEvents = 'none';
            const elUnder = document.elementFromPoint(e.clientX, e.clientY);
            extraNode.style.pointerEvents = '';
            const rosterDrop = elUnder ? (elUnder.closest('#roster-panel-section') || elUnder.closest('#roster-list-container')) : null;
            if (rosterDrop) {
                const courtKey = getCourtKey(courtId);
                if (lineupExtraPlayers[courtKey]) {
                    lineupExtraPlayers[courtKey] = lineupExtraPlayers[courtKey].filter(x => x.id !== extraObj.id);
                }
                saveState(true);
                renderCourtBoards();
                showToast('Pelaaja poistettu kentältä ✕');
                return;
            }

            if (hasMoved) {
                saveState();
            }
        };

        extraNode.addEventListener('pointerdown', onPointerDown);

        extraNode.addEventListener('dblclick', (e) => {
            if (e.target.classList.contains('extra-player-remove-btn')) return;
            e.stopPropagation();
            handleEdit();
        });
    }

    function addExtraPlayerToCourt(courtId) {
        const courtKey = getCourtKey(courtId);
        if (!lineupExtraPlayers[courtKey]) lineupExtraPlayers[courtKey] = [];
        const nextNum = lineupExtraPlayers[courtKey].length + 1;
        const newExtraPlayer = {
            id: 'p_extra_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
            label: 'P' + nextNum,
            x: 45,
            y: 50
        };
        lineupExtraPlayers[courtKey].push(newExtraPlayer);
        saveState();
        refreshCourtInstanceInPlace(courtId);
        showToast('Oma pelaaja lisätty kentälle! 🔵');
    }

    function populateAllPlayersToCourt(courtId) {
        if (!roster || roster.length === 0) {
            showToast('Pelaajaringissä ei ole pelaajia. Lisää ensin pelaajia vasemmalta!');
            return;
        }

        const courtKey = getCourtKey(courtId);
        if (!lineupExtraPlayers[courtKey]) lineupExtraPlayers[courtKey] = [];

        lineupExtraPlayers[courtKey] = [];

        const isVert = orientationMode === 'vertical';

        roster.forEach((player, idx) => {
            const isMv = player.position === 'MV';
            let x, y;

            if (isVert) {
                // Vertical layout spacing: 4 columns
                const cols = 4;
                const colIdx = idx % cols;
                const rowIdx = Math.floor(idx / cols);
                x = 16 + (colIdx * 23);
                y = 12 + (rowIdx * 12);
            } else {
                // Horizontal layout spacing: 5 columns
                const cols = 5;
                const colIdx = idx % cols;
                const rowIdx = Math.floor(idx / cols);
                x = 12 + (colIdx * 19);
                y = 16 + (rowIdx * 18);
            }

            x = Math.max(6, Math.min(94, x));
            y = Math.max(6, Math.min(94, y));

            lineupExtraPlayers[courtKey].push({
                id: 'p_ext_' + player.id + '_' + Date.now() + '_' + idx,
                playerId: player.id,
                label: '#' + player.number,
                fullName: player.name,
                position: player.position,
                isMv: isMv,
                x: Math.round(x * 10) / 10,
                y: Math.round(y * 10) / 10
            });
        });

        saveState();
        refreshCourtInstanceInPlace(courtId);
        showToast(`🎉 Kaikki ${roster.length} pelaajaa tuotu kentälle! Voit siirtää kaikkia vapaasti.`);
    }

    function toggleGridPaperForCourt(courtId) {
        const courtKey = getCourtKey(courtId);
        const currentVal = (lineupGridPaper[courtKey] !== undefined) ? lineupGridPaper[courtKey] : (activeLineupKey === 'freeform');
        lineupGridPaper[courtKey] = !currentVal;
        saveState();
        const courtContainer = document.getElementById(`floorball-court-${courtId}`);
        const cardEl = document.querySelector(`.court-board-card[data-court-id="${courtId}"]`);
        if (courtContainer && cardEl) {
            courtContainer.classList.toggle('mode-grid-paper', lineupGridPaper[courtKey]);
            const btn = cardEl.querySelector('.tool-btn.highlight-grid-paper');
            if (btn) btn.classList.toggle('active', lineupGridPaper[courtKey]);
            const canvasEl = document.getElementById(`tactic-canvas-${courtId}`);
            if (canvasEl && typeof canvasEl.getContext === 'function') {
                drawCanvasLinesForInstance(courtId, canvasEl, canvasEl.getContext('2d'));
            }
        } else {
            renderCourtBoards();
        }
        showToast(lineupGridPaper[courtKey] ? '📐 Ruutupaperipohja aktivoitu!' : '🏟️ Vakiokenttäpohja aktivoitu!');
    }

    function rotateCoord(pt, toVertical) {
        if (!pt || typeof pt.x !== 'number' || typeof pt.y !== 'number') return { x: 50, y: 50 };
        let newX, newY;
        if (toVertical) {
            // Horizontal (40x20) -> Vertical (20x40):
            // (x, y) where own goal was left (x=12, y=50) -> own goal is bottom (x=50, y=88)
            newX = pt.y;
            newY = 100 - pt.x;
        } else {
            // Vertical (20x40) -> Horizontal (40x20):
            // (x, y) where own goal was bottom (x=50, y=88) -> own goal is left (x=12, y=50)
            newX = 100 - pt.y;
            newY = pt.x;
        }
        return {
            x: Math.max(2, Math.min(98, Math.round(newX * 10) / 10)),
            y: Math.max(2, Math.min(98, Math.round(newY * 10) / 10))
        };
    }

    function toggleCourtOrientation() {
        const oldMode = orientationMode;
        const newMode = (oldMode === 'horizontal') ? 'vertical' : 'horizontal';
        const toVertical = (newMode === 'vertical');

        const transformCourtData = (courtKey) => {
            // 1. Extra players
            if (lineupExtraPlayers && lineupExtraPlayers[courtKey] && Array.isArray(lineupExtraPlayers[courtKey])) {
                lineupExtraPlayers[courtKey].forEach(p => {
                    const rot = rotateCoord(p, toVertical);
                    p.x = rot.x;
                    p.y = rot.y;
                });
            }

            // 2. Opponents
            if (lineupOpponents && lineupOpponents[courtKey] && Array.isArray(lineupOpponents[courtKey])) {
                lineupOpponents[courtKey].forEach(o => {
                    const rot = rotateCoord(o, toVertical);
                    o.x = rot.x;
                    o.y = rot.y;
                });
            }

            // 3. Balls
            if (lineupBalls && lineupBalls[courtKey] && Array.isArray(lineupBalls[courtKey])) {
                lineupBalls[courtKey].forEach(b => {
                    const rot = rotateCoord(b, toVertical);
                    b.x = rot.x;
                    b.y = rot.y;
                });
            }

            // 4. Cones
            if (lineupCones && lineupCones[courtKey] && Array.isArray(lineupCones[courtKey])) {
                lineupCones[courtKey].forEach(c => {
                    const rot = rotateCoord(c, toVertical);
                    c.x = rot.x;
                    c.y = rot.y;
                });
            }

            // 5. Text Notes
            if (lineupTextNotes && lineupTextNotes[courtKey] && Array.isArray(lineupTextNotes[courtKey])) {
                lineupTextNotes[courtKey].forEach(t => {
                    const rot = rotateCoord(t, toVertical);
                    t.x = rot.x;
                    t.y = rot.y;
                });
            }

            // 6. Tactical Drawings & Lines & Rectangles
            if (lineupDrawings && lineupDrawings[courtKey] && Array.isArray(lineupDrawings[courtKey])) {
                lineupDrawings[courtKey].forEach(d => {
                    if (d.type === 'rect') {
                        let newX, newY, newW, newH;
                        if (toVertical) {
                            newX = d.y;
                            newY = 100 - (d.x + d.w);
                            newW = d.h;
                            newH = d.w;
                        } else {
                            newX = 100 - (d.y + d.h);
                            newY = d.x;
                            newW = d.h;
                            newH = d.w;
                        }
                        d.x = Math.max(2, Math.min(96, Math.round(newX * 10) / 10));
                        d.y = Math.max(2, Math.min(96, Math.round(newY * 10) / 10));
                        d.w = Math.max(4, Math.round(newW * 10) / 10);
                        d.h = Math.max(4, Math.round(newH * 10) / 10);
                    } else if (d.pointsPct && Array.isArray(d.pointsPct)) {
                        d.pointsPct = d.pointsPct.map(p => rotateCoord(p, toVertical));
                    }
                });
            }

            // 7. Lineup Court Positions (if custom dragged)
            const posKeys = ['MV', 'VP', 'OP', 'VH', 'KH', 'OH', 'VM'];
            posKeys.forEach(pos => {
                const oldKeyStore = `${courtKey}_${pos}_${oldMode}`;
                const newKeyStore = `${courtKey}_${pos}_${newMode}`;
                if (lineupCourtPositions && lineupCourtPositions[oldKeyStore]) {
                    const rot = rotateCoord(lineupCourtPositions[oldKeyStore], toVertical);
                    lineupCourtPositions[newKeyStore] = rot;
                }
            });
        };

        // Run on all courts of the active page and the general activeLineupKey
        const page = getCurrentPage();
        if (page && page.courts) {
            page.courts.forEach(c => transformCourtData(getCourtKey(c.id)));
        }
        transformCourtData(activeLineupKey);

        orientationMode = newMode;
        saveState();
        renderCourtBoards();
        showToast(`Kentän asento vaihdettu: ${toVertical ? 'Pysty (20x40m) 📐' : 'Vaaka (40x20m) 🏟️'}`);
    }

    function setupRectTouchDragging(rectNode, rectObj, courtId) {
        let isDragging = false;
        let startPointer = { x: 0, y: 0 };
        let startRectPos = { x: rectObj.x, y: rectObj.y };
        let rafId = null;

        const onPointerDown = (e) => {
            const tool = courtDrawingTools[courtId] || 'select';
            if (tool !== 'select') return;
            selectCourtElement(rectObj.id, rectNode);
            if (e.target.classList.contains('rect-remove-btn')) return;

            isDragging = true;
            isAnyDraggingActive = true;
            startPointer = { x: e.clientX, y: e.clientY };
            startRectPos = { x: rectObj.x, y: rectObj.y };
            rectNode.setPointerCapture(e.pointerId);

            rectNode.addEventListener('pointermove', onPointerMove);
            rectNode.addEventListener('pointerup', onPointerUp);
            rectNode.addEventListener('pointercancel', onPointerUp);
        };

        const onPointerMove = (e) => {
            if (!isDragging) return;
            e.preventDefault();

            const courtContainer = document.getElementById(`floorball-court-${courtId}`);
            if (!courtContainer) return;

            const courtRect = courtContainer.getBoundingClientRect();
            const deltaPctX = ((e.clientX - startPointer.x) / courtRect.width) * 100;
            const deltaPctY = ((e.clientY - startPointer.y) / courtRect.height) * 100;

            let newX = startRectPos.x + deltaPctX;
            let newY = startRectPos.y + deltaPctY;

            newX = Math.max(0, Math.min(100 - rectObj.w, newX));
            newY = Math.max(0, Math.min(100 - rectObj.h, newY));

            rectObj.x = Math.round(newX * 10) / 10;
            rectObj.y = Math.round(newY * 10) / 10;

            if (rafId) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => {
                rectNode.style.left = rectObj.x + '%';
                rectNode.style.top = rectObj.y + '%';
                const canvasEl = document.getElementById(`tactic-canvas-${courtId}`);
                if (canvasEl && typeof canvasEl.getContext === 'function') {
                    drawCanvasLinesForInstance(courtId, canvasEl, canvasEl.getContext('2d'));
                }
            });
        };

        const onPointerUp = (e) => {
            if (!isDragging) return;
            isDragging = false;
            isAnyDraggingActive = false;
            if (rafId) cancelAnimationFrame(rafId);
            rectNode.removeEventListener('pointermove', onPointerMove);
            rectNode.removeEventListener('pointerup', onPointerUp);
            rectNode.removeEventListener('pointercancel', onPointerUp);
            saveState();
            const canvasEl = document.getElementById(`tactic-canvas-${courtId}`);
            if (canvasEl && typeof canvasEl.getContext === 'function') {
                drawCanvasLinesForInstance(courtId, canvasEl, canvasEl.getContext('2d'));
            }
        };

        rectNode.addEventListener('pointerdown', onPointerDown);
    }

    function setupBallTouchDragging(ballNode, ballObj, courtId) {
        let isDragging = false;
        let rafId = null;

        const onPointerDown = (e) => {
            const tool = courtDrawingTools[courtId] || 'select';
            if (tool !== 'select') return;
            selectCourtElement(ballObj.id, ballNode);
            if (e.target.classList.contains('ball-remove-btn')) return;
            
            isDragging = true;
            isAnyDraggingActive = true;
            ballNode.setPointerCapture(e.pointerId);

            ballNode.addEventListener('pointermove', onPointerMove);
            ballNode.addEventListener('pointerup', onPointerUp);
            ballNode.addEventListener('pointercancel', onPointerUp);
        };

        const onPointerMove = (e) => {
            if (!isDragging) return;
            e.preventDefault();

            const courtContainer = document.getElementById(`floorball-court-${courtId}`);
            if (!courtContainer) return;

            const rect = courtContainer.getBoundingClientRect();
            let newX = ((e.clientX - rect.left) / rect.width) * 100;
            let newY = ((e.clientY - rect.top) / rect.height) * 100;

            newX = Math.max(3, Math.min(97, newX));
            newY = Math.max(3, Math.min(97, newY));

            ballObj.x = newX;
            ballObj.y = newY;

            if (rafId) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => {
                ballNode.style.left = newX + '%';
                ballNode.style.top = newY + '%';
            });
        };

        const onPointerUp = (e) => {
            if (!isDragging) return;
            isDragging = false;
            isAnyDraggingActive = false;
            if (rafId) cancelAnimationFrame(rafId);
            ballNode.removeEventListener('pointermove', onPointerMove);
            ballNode.removeEventListener('pointerup', onPointerUp);
            ballNode.removeEventListener('pointercancel', onPointerUp);
            saveState();
        };

        ballNode.addEventListener('pointerdown', onPointerDown);
    }

    function setupNodeTouchDragging(node, coords, posKeyStore, courtId, player = null) {
        let isDragging = false;
        let hasMoved = false;
        let startX = 0;
        let startY = 0;
        let rafId = null;
        let lastTapTime = 0;

        const onPointerDown = (e) => {
            const tool = courtDrawingTools[courtId] || 'select';
            if (tool !== 'select') return;
            selectCourtElement(posKeyStore, node);
            if (e.target.classList.contains('node-remove-btn')) return;
            
            const now = Date.now();
            if (now - lastTapTime < 350) {
                lastTapTime = 0;
                if (player) openModal(player);
                return;
            }
            lastTapTime = now;

            isDragging = true;
            isAnyDraggingActive = true;
            hasMoved = false;
            startX = e.clientX;
            startY = e.clientY;
            node.setPointerCapture(e.pointerId);

            node.addEventListener('pointermove', onPointerMove);
            node.addEventListener('pointerup', onPointerUp);
            node.addEventListener('pointercancel', onPointerUp);
        };

        const onPointerMove = (e) => {
            if (!isDragging) return;
            if (Math.abs(e.clientX - startX) > 4 || Math.abs(e.clientY - startY) > 4) {
                hasMoved = true;
            }
            e.preventDefault();

            const courtContainer = document.getElementById(`floorball-court-${courtId}`);
            if (!courtContainer) return;

            const rect = courtContainer.getBoundingClientRect();
            let newX = ((e.clientX - rect.left) / rect.width) * 100;
            let newY = ((e.clientY - rect.top) / rect.height) * 100;

            newX = Math.max(3, Math.min(97, newX));
            newY = Math.max(3, Math.min(97, newY));

            coords.x = newX;
            coords.y = newY;
            lineupCourtPositions[posKeyStore] = { x: newX, y: newY };

            if (rafId) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => {
                node.style.left = newX + '%';
                node.style.top = newY + '%';
            });

            // Check elements under pointer for swap or roster removal
            node.style.pointerEvents = 'none';
            const elUnder = document.elementFromPoint(e.clientX, e.clientY);
            node.style.pointerEvents = '';
            const otherNode = elUnder ? elUnder.closest('.court-player-node') : null;
            const rosterDrop = elUnder ? (elUnder.closest('#roster-panel-section') || elUnder.closest('#roster-list-container')) : null;

            document.querySelectorAll('.court-player-node.drag-swap-hover, .roster-panel.drag-bank-hover, .roster-list.drag-bank-hover').forEach(h => {
                if (h !== otherNode && h !== rosterDrop) {
                    h.classList.remove('drag-swap-hover', 'drag-bank-hover');
                }
            });

            if (otherNode && otherNode !== node) {
                otherNode.classList.add('drag-swap-hover');
            } else if (rosterDrop) {
                rosterDrop.classList.add('drag-bank-hover');
            }
        };

        const onPointerUp = (e) => {
            if (!isDragging) return;
            isDragging = false;
            isAnyDraggingActive = false;
            if (rafId) cancelAnimationFrame(rafId);
            node.removeEventListener('pointermove', onPointerMove);
            node.removeEventListener('pointerup', onPointerUp);
            node.removeEventListener('pointercancel', onPointerUp);
            try { node.releasePointerCapture(e.pointerId); } catch(err) {}

            document.querySelectorAll('.court-player-node.drag-swap-hover, .roster-panel.drag-bank-hover, .roster-list.drag-bank-hover').forEach(h => {
                h.classList.remove('drag-swap-hover', 'drag-bank-hover');
            });

            node.style.pointerEvents = 'none';
            const elUnder = document.elementFromPoint(e.clientX, e.clientY);
            node.style.pointerEvents = '';
            const otherNode = elUnder ? elUnder.closest('.court-player-node') : null;
            const rosterDrop = elUnder ? (elUnder.closest('#roster-panel-section') || elUnder.closest('#roster-list-container')) : null;

            if (otherNode && otherNode !== node && otherNode.dataset.pos && node.dataset.pos) {
                const pos1 = node.dataset.pos;
                const pos2 = otherNode.dataset.pos;
                if (pos1 !== pos2) {
                    const lk = node.dataset.lineup || activeLineupKey;
                    if (!lineups[lk]) lineups[lk] = createEmptyLineupSlots();
                    const pid1 = lineups[lk][pos1];
                    const pid2 = lineups[lk][pos2];
                    lineups[lk][pos1] = pid2;
                    lineups[lk][pos2] = pid1;
                    if (pos1 === '6P') lineups[lk]['VM'] = pid2;
                    if (pos2 === '6P') lineups[lk]['VM'] = pid1;
                    saveState(true);
                    renderActiveLineupSlots();
                    renderCourtBoards();
                    renderRoster();
                    const p1 = roster.find(x => x.id === pid1);
                    const p2 = roster.find(x => x.id === pid2);
                    showToast(`Vaihdettu paikat kentällä: ${p1 ? '#' + p1.number : pos1} ⇄ ${p2 ? '#' + p2.number : pos2} 🔄`);
                    return;
                }
            } else if (rosterDrop && node.dataset.pos) {
                const pos = node.dataset.pos;
                const lk = node.dataset.lineup || activeLineupKey;
                if (lineups[lk]) {
                    lineups[lk][pos] = '';
                    if (pos === '6P' && lineups[lk]['VM']) lineups[lk]['VM'] = '';
                }
                saveState(true);
                renderActiveLineupSlots();
                renderCourtBoards();
                renderRoster();
                showToast(`Pelaaja poistettu kentällisestä ✕`);
                return;
            }

            if (hasMoved) {
                saveState(true);
            }
        };

        node.addEventListener('pointerdown', onPointerDown);
    }

    function undoLastDrawingForCourt(courtId) {
        const courtKey = getCourtKey(courtId);
        const currentDrawings = lineupDrawings[courtKey] || lineupDrawings[activeLineupKey] || [];
        if (currentDrawings.length > 0) {
            currentDrawings.pop();
            saveState();
            refreshCourtInstanceInPlace(courtId);
            showToast('Viimeisin piirros kumottu ↩️');
        } else {
            showToast('Ei piirroksia kumottavaksi tässä kentässä.');
        }
    }

    // ==========================================
    // ROSTER & LINEUP SLOTS RENDERING
    // ==========================================
    function updateRosterCounters() {
        if (!roster || !Array.isArray(roster)) return;
        const mvCount = roster.filter(p => isPlayerMv(p)).length;
        const fieldCount = roster.filter(p => !isPlayerMv(p)).length;
        const loanCount = roster.filter(p => p.isLoan).length;

        const countMvEl = document.getElementById('count-mv');
        const countFieldEl = document.getElementById('count-field');
        const countLoanEl = document.getElementById('count-loan');

        if (countMvEl) countMvEl.textContent = `${mvCount} MV`;
        if (countFieldEl) countFieldEl.textContent = `${fieldCount} KENTTÄ`;
        if (countLoanEl) countLoanEl.textContent = `${loanCount} LAINA`;
    }

    function getPlayerPositions(player) {
        if (!player) return ['H'];
        if (Array.isArray(player.positions) && player.positions.length > 0) {
            return player.positions;
        }
        if (player.position) {
            const parts = String(player.position).split(/[,/ ]+/).map(s => s.trim().toUpperCase()).filter(Boolean);
            if (parts.length > 0) return parts;
        }
        return ['H'];
    }

    function isPlayerMv(player) {
        const posList = getPlayerPositions(player);
        return posList.includes('MV');
    }

    function getPosLabel(playerOrPos) {
        if (!playerOrPos) return '🔵 Kenttä';
        if (typeof playerOrPos === 'string') {
            const pos = playerOrPos.toUpperCase().trim();
            const labels = {
                MV: '🟢 MV',
                VP: '🔵 VP',
                OP: '🔵 OP',
                P: '🔵 Pakki',
                VH: '🔵 VH',
                KH: '🔵 KH',
                OH: '🔵 OH',
                H: '🔵 Hyökkääjä',
                VM: '🪑 Varamies'
            };
            if (labels[pos]) return labels[pos];
            const parts = pos.split(/[,/ ]+/).map(s => s.trim()).filter(Boolean);
            if (parts.length > 1) {
                const hasMv = parts.includes('MV');
                return (hasMv ? '🟢 ' : '🔵 ') + parts.join(' • ');
            }
            return pos;
        }

        const player = playerOrPos;
        const posList = getPlayerPositions(player);
        if (posList.length === 1) {
            return getPosLabel(posList[0]);
        }
        const hasMv = posList.includes('MV');
        return (hasMv ? '🟢 ' : '🔵 ') + posList.join(' • ');
    }

    function renderRoster() {
        const rosterListContainer = document.getElementById('roster-list-container');
        if (!rosterListContainer) return;
        rosterListContainer.innerHTML = '';

        if (!teams || teams.length === 0 || !currentTeamId) {
            rosterListContainer.innerHTML = `
                <div style="text-align: center; color: var(--text-muted); padding: 2rem 0.5rem;">
                    <p style="font-size: 1.2rem; margin-bottom: 0.5rem;">🏑</p>
                    <p style="font-size: 0.85rem; margin-bottom: 0.8rem;">Ei joukkueita valittuna.</p>
                    <button type="button" class="btn-xs btn-primary" id="btn-roster-welcome-new-team">➕ Luo joukkue</button>
                </div>
            `;
            document.getElementById('btn-roster-welcome-new-team')?.addEventListener('click', promptCreateNewTeam);
            return;
        }

        if (!roster || !Array.isArray(roster) || roster.length === 0) {
            rosterListContainer.innerHTML = `
                <div style="text-align: center; color: var(--text-muted); padding: 1.5rem 0.5rem;">
                    <p style="font-size: 1.1rem; margin-bottom: 0.5rem;">🏑</p>
                    <p>Ei pelaajia ringissä.</p>
                    <button class="btn-xs btn-primary" id="btn-empty-add-player" style="margin-top: 0.5rem;">+ Lisää pelaaja</button>
                </div>
            `;
            document.getElementById('btn-empty-add-player')?.addEventListener('click', () => openModal());
            return;
        }

        const filtered = roster.filter(player => {
            const matchesSearch = player.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                  player.number.toString().includes(searchQuery);

            if (!matchesSearch) return false;

            if (!activeFilters || activeFilters.has('all') || activeFilters.size === 0) {
                return true;
            }

            const pPositions = getPlayerPositions(player);

            for (let filter of activeFilters) {
                if (filter === 'loan' && player.isLoan) return true;
                if (filter === 'mv' && pPositions.includes('MV')) return true;
                if (filter === 'vp' && (pPositions.includes('VP') || pPositions.includes('P'))) return true;
                if (filter === 'op' && (pPositions.includes('OP') || pPositions.includes('P'))) return true;
                if (filter === 'p' && (pPositions.includes('P') || pPositions.includes('VP') || pPositions.includes('OP'))) return true;
                if (filter === 'vh' && (pPositions.includes('VH') || pPositions.includes('H'))) return true;
                if (filter === 'kh' && (pPositions.includes('KH') || pPositions.includes('H'))) return true;
                if (filter === 'oh' && (pPositions.includes('OH') || pPositions.includes('H'))) return true;
                if (filter === 'h' && (pPositions.includes('H') || pPositions.includes('VH') || pPositions.includes('KH') || pPositions.includes('OH'))) return true;
                if (filter === 'field' && !pPositions.includes('MV')) return true;
            }

            return false;
        });

        // Sort: MV first, then number
        filtered.sort((a, b) => {
            const aMv = isPlayerMv(a);
            const bMv = isPlayerMv(b);
            if (aMv && !bMv) return -1;
            if (!aMv && bMv) return 1;
            return a.number - b.number;
        });

        filtered.forEach(player => {
            const card = document.createElement('div');
            const isMv = isPlayerMv(player);
            card.className = `player-card ${isMv ? 'is-mv' : 'is-field'}`;
            card.dataset.id = player.id;
            card.setAttribute('draggable', 'true');

            card.addEventListener('dragstart', (e) => {
                if (e.target.closest('button')) {
                    e.preventDefault();
                    return;
                }
                draggedLineupSlot = null;
                draggedLiveSlot = null;
                draggedRosterPlayerId = player.id;
                isAnyDraggingActive = true;
                if (e.dataTransfer) {
                    e.dataTransfer.effectAllowed = 'copyMove';
                    e.dataTransfer.setData('text/plain', player.id);
                    e.dataTransfer.setData('application/json', JSON.stringify({ type: 'roster-player', playerId: player.id, player }));
                }
                card.classList.add('is-dragging-from-roster');
            });

            card.addEventListener('dragend', () => {
                card.classList.remove('is-dragging-from-roster');
                draggedRosterPlayerId = null;
                isAnyDraggingActive = false;
            });

            let assignedInfo = '';
            const assignments = [];
            lineupConfigs.forEach(c => {
                const lk = c.id;
                const lObj = lineups[lk] || {};
                Object.keys(lObj).forEach(pos => {
                    if (lObj[pos] === player.id) {
                        assignments.push(`${c.name} (${pos})`);
                    }
                });
            });

            if (assignments.length > 0) {
                assignedInfo = `<div class="assigned-badge-line" title="${assignments.join(', ')}">📍 ${escapeHtml(assignments.join(', '))}</div>`;
            }

            card.innerHTML = `
                <div class="player-card-main" data-action="tap-assign" data-id="${player.id}" title="Klikkaa sijoittaaksesi kenttään. Kaksoisklikkaa muokataksesi pelaajaa.">
                    <div class="player-card-avatar-wrap">
                        ${player.photo ? `<img src="${player.photo}" class="player-card-photo" alt="${escapeHtml(player.name)}">` : ''}
                        <div class="player-number-badge">${player.number}</div>
                    </div>
                    <div class="player-info-block">
                        <div class="player-name-row">
                            <span class="player-name">${escapeHtml(player.name)}</span>
                            ${player.isLoan ? '<span class="loan-pill">LAINA</span>' : ''}
                        </div>
                        <div class="player-meta-row">
                            <span class="pos-badge">${getPosLabel(player)}</span>
                            ${player.notes ? `<span class="player-note-text">${escapeHtml(player.notes)}</span>` : ''}
                        </div>
                        ${assignedInfo}
                    </div>
                </div>
                <div class="player-card-actions">
                    <button class="mini-action-btn" data-action="edit" data-id="${player.id}" title="Muokkaa">✏️</button>
                    <button class="mini-action-btn danger-text" data-action="delete" data-id="${player.id}" title="Poista">🗑️</button>
                </div>
            `;

            card.addEventListener('dblclick', (e) => {
                if (e.target.closest('.mini-action-btn')) return;
                e.stopPropagation();
                openModal(player);
            });

            rosterListContainer.appendChild(card);
        });

        // Drop receiver on roster panel to remove a player dragged from a slot
        rosterListContainer.ondragover = (e) => {
            let dragData = null;
            try {
                const raw = e.dataTransfer ? e.dataTransfer.getData('application/json') : null;
                if (raw) dragData = JSON.parse(raw);
            } catch(err) {}
            const source = draggedLineupSlot || draggedLiveSlot || dragData;
            if (source && (source.sourceLineup || source.type === 'slot-player')) {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                rosterListContainer.classList.add('drag-bank-hover');
            }
        };

        rosterListContainer.ondragleave = (e) => {
            if (!rosterListContainer.contains(e.relatedTarget)) {
                rosterListContainer.classList.remove('drag-bank-hover');
            }
        };

        rosterListContainer.ondrop = (e) => {
            rosterListContainer.classList.remove('drag-bank-hover');
            let dragData = null;
            try {
                const raw = e.dataTransfer ? e.dataTransfer.getData('application/json') : null;
                if (raw) dragData = JSON.parse(raw);
            } catch(err) {}
            const source = draggedLineupSlot || draggedLiveSlot || dragData;
            if (source && (source.sourceLineup || source.type === 'slot-player')) {
                e.preventDefault();
                e.stopPropagation();
                executeRemoveFromSlotEverywhere(source);
                draggedLineupSlot = null;
                draggedLiveSlot = null;
                draggedRosterPlayerId = null;
            }
        };
    }

    // ==========================================
    // UNIVERSAL LINEUP SLOT DRAG & DROP HELPERS
    // ==========================================
    function executeLineupSlotMoveOrSwap(source, target) {
        if (!source || !target) return;
        const sLk = source.sourceLineup;
        const sPos = source.sourcePos;
        const tLk = target.targetLineup;
        const tPos = target.targetPos;

        if (!tLk || !tPos || tPos === 'general') return;
        if (sLk === tLk && sPos === tPos && !source.isReserve) return;

        pushLineupUndoSnapshot();
        if (source.isReserve) {
            const pid = source.playerId;
            if (sPos === 'general') {
                removeGeneralReserve(sLk, pid);
            } else {
                removePosReserve(sLk, sPos, pid);
            }
            if (!lineups[tLk]) lineups[tLk] = createEmptyLineupSlots();
            lineups[tLk][tPos] = pid;
            if (tPos === '6P') lineups[tLk]['VM'] = pid;

            saveState(true);
            if (activeLineupKey === 'live' || activeLineupKey === 'summary') {
                renderLiveView();
            } else {
                renderActiveLineupSlots();
                renderCourtBoards();
            }
            renderRoster();
            const p = findPlayerInRoster(pid);
            showToast(`Siirretty varamiehistä: ${p ? p.name : 'Pelaaja'} ➔ ${getLineupName(tLk)} (${tPos}) 👍`);
            return;
        }

        if (!lineups[sLk]) lineups[sLk] = createEmptyLineupSlots();
        if (!lineups[tLk]) lineups[tLk] = createEmptyLineupSlots();

        const sPid = lineups[sLk][sPos] || source.playerId;
        const tPid = lineups[tLk][tPos] || (tPos === '6P' ? lineups[tLk]['VM'] : '') || '';

        if (!sPid) return;

        const sPlayer = findPlayerInRoster(sPid);
        const sName = sPlayer ? sPlayer.name : 'Pelaaja';

        if (tPid) {
            // SWAP
            const tPlayer = findPlayerInRoster(tPid);
            const tName = tPlayer ? tPlayer.name : 'Pelaaja';

            lineups[sLk][sPos] = tPid;
            if (sPos === '6P') lineups[sLk]['VM'] = tPid;

            lineups[tLk][tPos] = sPid;
            if (tPos === '6P') lineups[tLk]['VM'] = sPid;

            saveState(true);
            if (activeLineupKey === 'live' || activeLineupKey === 'summary') {
                renderLiveView();
            } else {
                renderActiveLineupSlots();
                renderCourtBoards();
            }
            renderRoster();
            showToast(`Vaihdettu paikat: ${sName} ⇄ ${tName} 🔄`);
        } else {
            // MOVE
            lineups[sLk][sPos] = '';
            if (sPos === '6P' && lineups[sLk]['VM']) lineups[sLk]['VM'] = '';

            lineups[tLk][tPos] = sPid;
            if (tPos === '6P') lineups[tLk]['VM'] = sPid;

            saveState(true);
            if (activeLineupKey === 'live' || activeLineupKey === 'summary') {
                renderLiveView();
            } else {
                renderActiveLineupSlots();
                renderCourtBoards();
            }
            renderRoster();
            const posDisplay = (tPos === 'KH') ? 'C' : tPos;
            showToast(`Siirretty: ${sName} ➔ ${getLineupName(tLk)} (${posDisplay}) 👍`);
        }
    }

    function executeRemoveFromSlotEverywhere(source) {
        if (!source) return;
        pushLineupUndoSnapshot();
        const sLk = source.sourceLineup;
        const sPos = source.sourcePos;
        const pid = source.playerId;
        const player = roster.find(p => p.id === pid);
        const pName = player ? player.name : 'Pelaaja';

        if (source.isReserve) {
            if (sPos === 'general') {
                removeGeneralReserve(sLk, pid);
            } else {
                removePosReserve(sLk, sPos, pid);
            }
        } else {
            if (lineups[sLk]) {
                lineups[sLk][sPos] = '';
                if (sPos === '6P' && lineups[sLk]['VM']) lineups[sLk]['VM'] = '';
            }
        }

        saveState(true);
        if (activeLineupKey === 'live' || activeLineupKey === 'summary') {
            renderLiveView();
        } else {
            renderActiveLineupSlots();
            renderCourtBoards();
        }
        renderRoster();
        showToast(`Poistettu kentällisestä: ${pName} ✕`);
    }

    function renderActiveLineupSlots() {
        const activeLineupTitle = document.getElementById('active-lineup-title');
        const lineupSlotsContainer = document.getElementById('lineup-slots-container');
        if (!activeLineupTitle || !lineupSlotsContainer) return;
        activeLineupTitle.textContent = getLineupName(activeLineupKey);
        lineupSlotsContainer.innerHTML = '';

        if (!teams || teams.length === 0 || !currentTeamId) {
            lineupSlotsContainer.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 2rem 0.5rem; font-size: 0.85rem;">(Ei valittua joukkuetta)</div>';
            return;
        }

        const currentLineup = lineups[activeLineupKey] || {};
        const posKeys = ['MV', 'VP', 'OP', 'VH', 'KH', 'OH'];

        posKeys.forEach(pos => {
            const playerId = currentLineup[pos];
            const player = findPlayerInRoster(playerId);
            const isMv = pos === 'MV';
            const posClass = isMv ? 'slot-mv' : 'slot-field';

            const group = document.createElement('div');
            group.className = 'lineup-slot-item-group';

            const slot = document.createElement('div');
            slot.className = `lineup-slot ${posClass} ${player ? 'is-filled' : 'is-empty'}`;
            slot.dataset.position = pos;
            slot.dataset.lineup = activeLineupKey;
            if (player) slot.dataset.playerId = player.id;

            if (player) {
                slot.setAttribute('draggable', 'true');
                const avatarHtml = player.photo ? `<img src="${player.photo}" class="slot-player-avatar" alt="${escapeHtml(player.name)}">` : '';
                slot.innerHTML = `
                    <div class="slot-pos-tag">${pos}</div>
                    <div class="slot-player-info" title="Kaksoisklikkaa muokataksesi pelaajaa">
                        ${avatarHtml}
                        <span class="slot-player-num">#${player.number}</span>
                        <span class="slot-player-name">${escapeHtml(player.name)}</span>
                        ${player.isLoan ? '<span class="loan-pill-tiny">⭐</span>' : ''}
                    </div>
                    <button class="slot-add-reserve-btn" data-action="open-add-reserve" data-pos="${pos}" title="Lisää varamies tälle paikalle">+ 🪑 Varamies</button>
                    <button class="slot-remove-btn" data-action="remove-slot" data-pos="${pos}" title="Poista paikalta">✕</button>
                `;

                slot.addEventListener('dragstart', (e) => {
                    if (e.target.closest('button')) {
                        e.preventDefault();
                        return;
                    }
                    draggedLineupSlot = {
                        type: 'slot-player',
                        sourceLineup: activeLineupKey,
                        sourcePos: pos,
                        playerId: player.id,
                        isReserve: false
                    };
                    draggedLiveSlot = draggedLineupSlot;
                    draggedRosterPlayerId = null;
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', player.id);
                    e.dataTransfer.setData('application/json', JSON.stringify(draggedLineupSlot));
                    slot.classList.add('is-dragging');
                });

                slot.addEventListener('dragend', () => {
                    slot.classList.remove('is-dragging');
                    document.querySelectorAll('.lineup-slot.drag-target-hover, .lineup-slot.drag-swap-hover').forEach(el => {
                        el.classList.remove('drag-target-hover', 'drag-swap-hover');
                    });
                    document.querySelectorAll('.roster-panel.drag-bank-hover, .roster-list.drag-bank-hover').forEach(el => {
                        el.classList.remove('drag-bank-hover');
                    });
                    slot._justDragged = true;
                    setTimeout(() => { slot._justDragged = false; }, 350);
                    draggedLineupSlot = null;
                    draggedLiveSlot = null;
                });

                slot.addEventListener('dblclick', (e) => {
                    if (e.target.closest('button')) return;
                    e.stopPropagation();
                    openModal(player);
                });
            } else {
                slot.innerHTML = `
                    <div class="slot-pos-tag">${pos}</div>
                    <div class="slot-empty-prompt">+ Valitse pelaaja</div>
                    <button class="slot-add-reserve-btn" data-action="open-add-reserve" data-pos="${pos}" title="Lisää varamies tälle paikalle">+ 🪑 Varamies</button>
                `;
            }

            // Drag receiver on slot (empty or filled)
            slot.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';

                if (draggedLineupSlot &&
                    draggedLineupSlot.sourceLineup === activeLineupKey &&
                    draggedLineupSlot.sourcePos === pos &&
                    !draggedLineupSlot.isReserve) {
                    slot.classList.remove('drag-target-hover', 'drag-swap-hover');
                    return;
                }

                const targetPid = (lineups[activeLineupKey] || {})[pos];
                if (targetPid) {
                    slot.classList.add('drag-swap-hover');
                    slot.classList.remove('drag-target-hover');
                } else {
                    slot.classList.add('drag-target-hover');
                    slot.classList.remove('drag-swap-hover');
                }
            });

            slot.addEventListener('dragleave', (e) => {
                if (!slot.contains(e.relatedTarget)) {
                    slot.classList.remove('drag-target-hover', 'drag-swap-hover');
                }
            });

            slot.addEventListener('drop', (e) => {
                e.preventDefault();
                e.stopPropagation();
                slot.classList.remove('drag-target-hover', 'drag-swap-hover');
                setJustDropped();

                let dragData = null;
                try {
                    const raw = e.dataTransfer ? e.dataTransfer.getData('application/json') : null;
                    if (raw) dragData = JSON.parse(raw);
                } catch(err) {}

                const source = draggedLineupSlot || draggedLiveSlot || dragData;
                const plainPlayerId = draggedRosterPlayerId || (e.dataTransfer ? e.dataTransfer.getData('text/plain') : null) || (source && source.playerId);

                if (source && source.sourceLineup && source.sourcePos) {
                    executeLineupSlotMoveOrSwap(source, { targetLineup: activeLineupKey, targetPos: pos });
                } else if (plainPlayerId) {
                    assignPlayerToLineupSlot(activeLineupKey, pos, plainPlayerId);
                }

                slot._justDropped = true;
                setTimeout(() => { slot._justDropped = false; }, 350);
                draggedLineupSlot = null;
                draggedLiveSlot = null;
                draggedRosterPlayerId = null;
            });

            group.appendChild(slot);

            // Indented reserves for this position
            const posReserves = getPosReserves(activeLineupKey, pos);
            if (posReserves && posReserves.length > 0) {
                const resListEl = document.createElement('div');
                resListEl.className = 'pos-reserve-list';

                posReserves.forEach(rId => {
                    const rPlayer = roster.find(p => p.id === rId);
                    if (!rPlayer) return;

                    const resRow = document.createElement('div');
                    resRow.className = 'pos-reserve-row';
                    resRow.setAttribute('draggable', 'true');
                    resRow.dataset.lineup = activeLineupKey;
                    resRow.dataset.pos = pos;
                    resRow.dataset.playerId = rPlayer.id;
                    resRow.dataset.isReserve = 'true';
                    resRow.dataset.reserveId = rPlayer.id;

                    resRow.innerHTML = `
                        <div class="reserve-info-left">
                            <span class="reserve-indent-icon">↳</span>
                            <span class="reserve-tag-pill">VARAMIES</span>
                            <span class="reserve-player-num">#${rPlayer.number}</span>
                            <span class="reserve-player-name">${escapeHtml(rPlayer.name)}</span>
                            ${rPlayer.isLoan ? '<span class="loan-pill-tiny">⭐</span>' : ''}
                        </div>
                        <button class="reserve-remove-btn" data-action="remove-reserve" data-pos="${pos}" data-reserve-id="${rPlayer.id}" title="Poista varamies">✕</button>
                    `;

                    resRow.addEventListener('dragstart', (e) => {
                        draggedLineupSlot = {
                            type: 'slot-player',
                            sourceLineup: activeLineupKey,
                            sourcePos: pos,
                            playerId: rPlayer.id,
                            isReserve: true,
                            reserveId: rPlayer.id
                        };
                        draggedLiveSlot = draggedLineupSlot;
                        draggedRosterPlayerId = null;
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', rPlayer.id);
                        e.dataTransfer.setData('application/json', JSON.stringify(draggedLineupSlot));
                        resRow.classList.add('is-dragging');
                    });

                    resRow.addEventListener('dragend', () => {
                        resRow.classList.remove('is-dragging');
                        document.querySelectorAll('.lineup-slot.drag-target-hover, .lineup-slot.drag-swap-hover').forEach(el => {
                            el.classList.remove('drag-target-hover', 'drag-swap-hover');
                        });
                        document.querySelectorAll('.roster-panel.drag-bank-hover, .roster-list.drag-bank-hover').forEach(el => {
                            el.classList.remove('drag-bank-hover');
                        });
                        resRow._justDragged = true;
                        setTimeout(() => { resRow._justDragged = false; }, 350);
                        draggedLineupSlot = null;
                        draggedLiveSlot = null;
                        draggedRosterPlayerId = null;
                    });

                    resListEl.appendChild(resRow);
                });

                group.appendChild(resListEl);
            }

            lineupSlotsContainer.appendChild(group);
        });

        // General reserves / Extra Bench Section
        const generalReserves = getGeneralReserves(activeLineupKey);
        const genSection = document.createElement('div');
        genSection.className = 'general-reserves-section';

        const genHeader = document.createElement('div');
        genHeader.className = 'general-reserves-title';
        genHeader.innerHTML = `
            <span>🪑 Vaihtopenkki / Varamiehet</span>
            <span style="font-size:0.68rem; color:var(--text-muted);">${generalReserves.length} kpl</span>
        `;
        genSection.appendChild(genHeader);

        if (generalReserves && generalReserves.length > 0) {
            generalReserves.forEach(rId => {
                const rPlayer = roster.find(p => p.id === rId);
                if (!rPlayer) return;

                const resRow = document.createElement('div');
                resRow.className = 'pos-reserve-row';
                resRow.style.marginBottom = '0.22rem';
                resRow.setAttribute('draggable', 'true');
                resRow.dataset.lineup = activeLineupKey;
                resRow.dataset.pos = 'general';
                resRow.dataset.playerId = rPlayer.id;
                resRow.dataset.isReserve = 'true';
                resRow.dataset.reserveId = rPlayer.id;

                resRow.innerHTML = `
                    <div class="reserve-info-left">
                        <span class="reserve-tag-pill">VARAMIES</span>
                        <span class="reserve-player-num">#${rPlayer.number}</span>
                        <span class="reserve-player-name">${escapeHtml(rPlayer.name)}</span>
                        ${rPlayer.isLoan ? '<span class="loan-pill-tiny">⭐</span>' : ''}
                    </div>
                    <button class="reserve-remove-btn" data-action="remove-reserve" data-pos="general" data-reserve-id="${rPlayer.id}" title="Poista varamies">✕</button>
                `;

                resRow.addEventListener('dragstart', (e) => {
                    draggedLineupSlot = {
                        type: 'slot-player',
                        sourceLineup: activeLineupKey,
                        sourcePos: 'general',
                        playerId: rPlayer.id,
                        isReserve: true,
                        reserveId: rPlayer.id
                    };
                    draggedLiveSlot = draggedLineupSlot;
                    draggedRosterPlayerId = null;
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', rPlayer.id);
                    e.dataTransfer.setData('application/json', JSON.stringify(draggedLineupSlot));
                    resRow.classList.add('is-dragging');
                });

                resRow.addEventListener('dragend', () => {
                    resRow.classList.remove('is-dragging');
                    document.querySelectorAll('.lineup-slot.drag-target-hover, .lineup-slot.drag-swap-hover').forEach(el => {
                        el.classList.remove('drag-target-hover', 'drag-swap-hover');
                    });
                    document.querySelectorAll('.roster-panel.drag-bank-hover, .roster-list.drag-bank-hover').forEach(el => {
                        el.classList.remove('drag-bank-hover');
                    });
                    resRow._justDragged = true;
                    setTimeout(() => { resRow._justDragged = false; }, 350);
                    draggedLineupSlot = null;
                    draggedLiveSlot = null;
                    draggedRosterPlayerId = null;
                });

                genSection.appendChild(resRow);
            });
        }

        const addGenBtn = document.createElement('button');
        addGenBtn.className = 'btn-add-general-reserve';
        addGenBtn.dataset.action = 'open-add-general-reserve';
        addGenBtn.textContent = '+ Lisää varamies kentälliseen';
        genSection.appendChild(addGenBtn);

        lineupSlotsContainer.appendChild(genSection);
    }

    // ==========================================
    // SUMMARY VIEW (Alias to Live View)
    // ==========================================
    function renderSummaryView() {
        renderLiveView();
    }

    function removePlayerFromAllLineups(playerId) {
        pushLineupUndoSnapshot();
        if (!playerId) return;
        const player = roster.find(p => p.id === playerId);
        const pName = player ? '#' + player.number + ' ' + player.name : 'Pelaaja';

        Object.keys(lineups).forEach(lk => {
            const l = lineups[lk];
            if (l && typeof l === 'object') {
                Object.keys(l).forEach(pos => {
                    if (l[pos] === playerId) {
                        l[pos] = '';
                    }
                });
            }
        });

        // Also remove from reserves
        Object.keys(lineupReserves).forEach(k => {
            if (Array.isArray(lineupReserves[k])) {
                lineupReserves[k] = lineupReserves[k].filter(id => id !== playerId);
            }
        });

        saveState(true);
        if (activeLineupKey === 'summary') {
            renderSummaryView();
        } else if (activeLineupKey === 'live') {
            renderLiveView();
        } else {
            renderActiveLineupSlots();
            renderCourtBoards();
        }
        updateAppUndoUI();
        showToast(`${pName} poistettu kaikista kentällisistä!`);
    }

    // ==========================================
    // LIVE-OSALLISTUJAT (NIMENHUUTO & MYCLUB INTEGRAATIO)
    // ==========================================
    function matchPlayerFromRoster(rawText) {
        if (!rawText || !rawText.trim()) return null;
        const text = rawText.trim();

        // 1. Match by jersey number: e.g. #23 Matias V -> 23
        const numMatch = text.match(/#(\d+)/);
        if (numMatch) {
            const num = parseInt(numMatch[1], 10);
            const found = roster.find(p => p.number === num);
            if (found) return found;
        }

        // 2. Match by full or partial name
        const cleanName = text.replace(/^[#\d\.\-\*\•\s]+/, '').replace(/\(.*?\)/, '').trim().toLowerCase();
        if (cleanName.length >= 2) {
            const found = roster.find(p => {
                const pName = (p.name || '').toLowerCase();
                return pName && (cleanName.includes(pName) || pName.includes(cleanName) || cleanName.split(' ').some(part => part.length >= 3 && pName.includes(part)));
            });
            if (found) return found;
        }

        return null;
    }

    function parseNimenhuutoEventsHtml(htmlText) {
        const events = [];
        const eventBlocks = htmlText.split(/id=["'](event_\d+)["']/g);
        
        for (let i = 1; i < eventBlocks.length; i += 2) {
            const id = eventBlocks[i];
            const block = eventBlocks[i + 1] || '';

            // Extract title
            let title = 'Tapahtuma';
            const titleMatch = block.match(/class=["']event-title-link["'][^>]*>([\s\S]*?)<\/a>/i);
            if (titleMatch) {
                title = titleMatch[1].replace(/<[^>]+>/g, '').replace(/&middot;/g, '·').replace(/\s+/g, ' ').trim();
            }

            // Extract Date / Time (e.g. <h4>Ma 31.8. klo 21:00</h4>)
            let dateStr = '';
            const dateMatch = block.match(/<h4[^>]*>([\s\S]*?)<\/h4>/i);
            if (dateMatch) {
                dateStr = dateMatch[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
            }

            // Extract Location
            let location = '';
            const locMatch = block.match(/<\/h4>[\s\r\n]*<div>(.*?)<\/div>/i);
            if (locMatch) {
                location = locMatch[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
            }

            // Extract IN players
            const inPlayerNames = [];
            const inMatch = block.match(/id=["']tab_in_\d+["'][^>]*>([\s\S]*?)<\/div>/i);
            if (inMatch) {
                const pMatches = inMatch[1].matchAll(/class=["']player_label[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi);
                for (const pm of pMatches) {
                    const pText = pm[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
                    if (pText) inPlayerNames.push(pText);
                }
            }

            // Extract OUT players
            const outPlayerNames = [];
            const outMatch = block.match(/id=["']tab_out_\d+["'][^>]*>([\s\S]*?)<\/div>/i);
            if (outMatch) {
                const pMatches = outMatch[1].matchAll(/class=["']player_label[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi);
                for (const pm of pMatches) {
                    const pText = pm[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
                    if (pText) outPlayerNames.push(pText);
                }
            }

            // Map to team roster
            const attendees = {};
            roster.forEach(p => {
                attendees[p.id] = { status: 'unanswered', reason: '' };
            });

            inPlayerNames.forEach(rawName => {
                const matched = matchPlayerFromRoster(rawName);
                if (matched) {
                    attendees[matched.id] = { status: 'in', reason: '' };
                }
            });

            outPlayerNames.forEach(rawName => {
                const matched = matchPlayerFromRoster(rawName);
                if (matched) {
                    attendees[matched.id] = { status: 'out', reason: '' };
                }
            });

            events.push({
                id: id,
                title: title,
                date: dateStr,
                location: location,
                source: 'nimenhuuto',
                attendees: attendees
            });
        }

        return events;
    }

    function parseICalEvents(icsText) {
        const events = [];
        const vevents = icsText.split(/BEGIN:VEVENT/i);
        
        for (let i = 1; i < vevents.length; i++) {
            const block = vevents[i].split(/END:VEVENT/i)[0] || '';
            
            let summary = 'Tapahtuma';
            const sumMatch = block.match(/SUMMARY:(.*?)(?:\r?\n[A-Z]|\r?\nEND:|$)/s);
            if (sumMatch) summary = sumMatch[1].replace(/\r?\n\s+/g, '').trim();

            let location = '';
            const locMatch = block.match(/LOCATION:(.*?)(?:\r?\n[A-Z]|\r?\nEND:|$)/s);
            if (locMatch) location = locMatch[1].replace(/\r?\n\s+/g, '').trim();

            let dtstart = '';
            const dtMatch = block.match(/DTSTART(?:;[^:]+)?:(\d{8}T\d{4}\d{2}?Z?|\d{8})/i);
            if (dtMatch) {
                const raw = dtMatch[1];
                if (raw.length >= 8) {
                    const year = raw.substr(0, 4);
                    const month = parseInt(raw.substr(4, 2), 10);
                    const day = parseInt(raw.substr(6, 2), 10);
                    let timeStr = '';
                    if (raw.includes('T')) {
                        const tPart = raw.split('T')[1];
                        timeStr = ` klo ${tPart.substr(0, 2)}:${tPart.substr(2, 2)}`;
                    }
                    dtstart = `${day}.${month}.${year}${timeStr}`;
                }
            }

            const id = 'ev_ical_' + i + '_' + Date.now();
            const attendees = {};
            roster.forEach(p => {
                attendees[p.id] = { status: 'unanswered', reason: '' };
            });

            events.push({
                id: id,
                title: summary,
                date: dtstart,
                location: location,
                source: 'myclub_ical',
                attendees: attendees
            });
        }

        return events;
    }

    function parseJinaNimenhuuto(text) {
        const events = [];
        const idRegex = /https:\/\/[^\/]+\/events\/(\d+)/g;
        const ids = [];
        let m;
        while ((m = idRegex.exec(text)) !== null) {
            if (!ids.includes(m[1])) ids.push(m[1]);
        }

        ids.forEach(id => {
            const startPos = text.indexOf('/events/' + id);
            if (startPos === -1) return;
            
            const nextPositions = ids.filter(oId => oId !== id)
                .map(oId => text.indexOf('/events/' + oId, startPos + 30))
                .filter(p => p > startPos);
            const endPos = nextPositions.length > 0 ? Math.min(...nextPositions) : text.length;
            const chunk = text.substring(Math.max(0, startPos - 120), endPos);

            let title = 'Tapahtuma';
            const titleMatches = [...chunk.matchAll(/\[([^\]]+)\]\(https:\/\/[^\/]+\/events\/\d+\)/g)];
            for (const tm of titleMatches) {
                const cand = tm[1].trim();
                if (!cand.match(/^(TAMMI|HELMI|MAALIS|HUHTI|TOUKO|KESÄ|HEINÄ|ELO|SYYS|LOKA|MARRAS|JOULU)\s+\d+/i) && cand !== 'IN OUT' && !cand.match(/^In\s+\d+/i) && !cand.match(/^Out\s+\d+/i)) {
                    title = cand.replace(/&middot;/g, '·').trim();
                    break;
                }
            }

            let dateStr = '';
            let location = '';
            const dateMatch = chunk.match(/####\s*\[(.*?)\]/);
            if (dateMatch) {
                const fullDate = dateMatch[1].trim();
                if (fullDate.includes(' klo ')) {
                    const parts = fullDate.split(/(?=klo\s*\d+)/i);
                    const timeAndRest = parts[1] || '';
                    const timeMatch = timeAndRest.match(/(klo\s*\d+:\d+)(.*)/i);
                    if (timeMatch) {
                        dateStr = (parts[0] + timeMatch[1]).trim();
                        location = timeMatch[2].replace(/^[\s,]+/, '').trim();
                    } else {
                        dateStr = fullDate;
                    }
                } else {
                    dateStr = fullDate;
                }
            }

            const inPlayerNames = [];
            const outPlayerNames = [];

            const tabOutMatch = chunk.match(/\*\s*\[Out\s*(\d+)\][^\n]*\n+([\s\S]*?)(?=\n\[|\n\*|\n####|$)/i);
            if (tabOutMatch) {
                const outCount = parseInt(tabOutMatch[1], 10);
                const afterTabs = tabOutMatch[2].trim();
                const paragraphs = afterTabs.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);

                const inCountMatch = chunk.match(/\*\s*\[In\s*(\d+)\]/i);
                const inCount = inCountMatch ? parseInt(inCountMatch[1], 10) : 0;

                if (inCount > 0 && paragraphs.length > 0) {
                    const inRaw = paragraphs[0];
                    if (!inRaw.includes('Ei ketään')) {
                        const pList = inRaw.split(/(?=#\d+)/).map(s => s.trim()).filter(s => s.startsWith('#'));
                        inPlayerNames.push(...pList);
                    }
                }

                if (outCount > 0) {
                    const outIndex = (inCount > 0) ? 1 : 0;
                    if (paragraphs.length > outIndex) {
                        const outRaw = paragraphs[outIndex];
                        if (!outRaw.includes('Ei ketään')) {
                            const pList = outRaw.split(/(?=#\d+)/).map(s => s.trim()).filter(s => s.startsWith('#'));
                            outPlayerNames.push(...pList);
                        }
                    }
                }
            }

            const attendees = {};
            roster.forEach(p => { attendees[p.id] = { status: 'unanswered', reason: '' }; });
            inPlayerNames.forEach(raw => {
                let match = matchPlayerFromRoster(raw);
                if (!match) {
                    const textP = raw.trim();
                    const numM = textP.match(/#(\d+)/);
                    const numP = numM ? parseInt(numM[1], 10) : (roster.length + 1);
                    const cleanP = textP.replace(/^[#\d\.\-\*/\s]+/, '').replace(/\(.*?\)/, '').trim() || `Pelaaja ${numP}`;
                    match = {
                        id: 'p_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
                        name: cleanP,
                        number: numP,
                        position: 'H'
                    };
                    roster.push(match);
                }
                if (match) attendees[match.id] = { status: 'in', reason: '' };
            });
            outPlayerNames.forEach(raw => {
                let match = matchPlayerFromRoster(raw);
                if (!match) {
                    const textP = raw.trim();
                    const numM = textP.match(/#(\d+)/);
                    const numP = numM ? parseInt(numM[1], 10) : (roster.length + 1);
                    const cleanP = textP.replace(/^[#\d\.\-\*/\s]+/, '').replace(/\(.*?\)/, '').trim() || `Pelaaja ${numP}`;
                    match = {
                        id: 'p_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
                        name: cleanP,
                        number: numP,
                        position: 'H'
                    };
                    roster.push(match);
                }
                if (match) attendees[match.id] = { status: 'out', reason: '' };
            });

            events.push({
                id: 'event_' + id,
                title: title,
                date: dateStr,
                location: location,
                source: 'nimenhuuto',
                attendees: attendees
            });
        });

        return events;
    }

    let isFetchingLiveEvents = false;

    async function fetchAndSyncEvents(targetUrl = null, isSilent = false) {
        const curTeam = teams.find(t => t.id === currentTeamId);
        const teamName = curTeam ? curTeam.name : 'Joukkue';

        if (!targetUrl) {
            targetUrl = (curTeam && (curTeam.eventsUrl || curTeam.nimenhuutoUrl || curTeam.myclubUrl)) ? (curTeam.eventsUrl || curTeam.nimenhuutoUrl || curTeam.myclubUrl) : '';
        }

        if (!targetUrl || !targetUrl.trim()) {
            if (!isSilent) openAttendanceImportModal();
            return false;
        }

        targetUrl = targetUrl.trim();
        if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://') && !targetUrl.startsWith('webcal://')) {
            targetUrl = 'https://' + targetUrl;
        }

        if (targetUrl.startsWith('webcal://')) {
            targetUrl = targetUrl.replace('webcal://', 'https://');
        }

        if (!targetUrl.includes('/events') && targetUrl.includes('nimenhuuto.com') && !targetUrl.endsWith('.ics')) {
            targetUrl = targetUrl.replace(/\/+$/, '') + '/events';
        }

        if (!isSilent) {
            showToast(`Haetaan tapahtumia joukkueelle ${teamName}... ⏳`);
        }

        const customProxy = Core ? Core.getCustomCorsProxyUrl() : '';
        const proxyUrls = [];
        if (customProxy) {
            const enc = encodeURIComponent(targetUrl);
            const sep = customProxy.includes('?') ? '&url=' : '?url=';
            proxyUrls.push(customProxy.includes('{url}') ? customProxy.replace('{url}', enc) : (customProxy + sep + enc));
        }
        proxyUrls.push(
            `https://r.jina.ai/${targetUrl}`,
            `https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}`,
            `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
            `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`,
            targetUrl
        );

        let rawText = '';
        let fetchSuccess = false;

        for (const pUrl of proxyUrls) {
            const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
            const tId = ctrl ? setTimeout(() => ctrl.abort(), 7000) : null;
            try {
                const isJinaReader = pUrl.includes('r.jina.ai');
                const headers = isJinaReader ? { 'Accept': 'text/html' } : {};
                const res = await fetch(pUrl, { cache: 'no-cache', headers: headers, ...(ctrl ? { signal: ctrl.signal } : {}) });
                if (res.ok) {
                    if (pUrl.includes('allorigins.win/get')) {
                        const json = await res.json();
                        if (json && json.contents) {
                            rawText = json.contents;
                            fetchSuccess = true;
                            break;
                        }
                    } else {
                        rawText = await res.text();
                        if (rawText && (rawText.includes('BEGIN:VCALENDAR') || rawText.includes('event-detailed-container') || rawText.includes('event_') || rawText.includes('events/') || rawText.includes('myClub') || rawText.includes('Nimenhuuto') || rawText.includes('tapahtumat'))) {
                            fetchSuccess = true;
                            break;
                        }
                    }
                }
            } catch (err) {
                console.warn('Fetch attempt failed:', pUrl, err);
            } finally {
                if (tId) clearTimeout(tId);
            }
        }

        if (!fetchSuccess || !rawText) {
            if (!isSilent) {
                showToast(`Haku osoitteesta epäonnistui. Varmista osoite tai liitä osallistujat tekstinä.`);
                openAttendanceImportModal();
            }
            return false;
        }

        let parsedEvents = [];
        if (rawText.includes('BEGIN:VCALENDAR')) {
            parsedEvents = parseICalEvents(rawText);
        } else {
            parsedEvents = parseNimenhuutoEventsHtml(rawText);
            if (parsedEvents.length === 0) {
                parsedEvents = parseJinaNimenhuuto(rawText);
            }
        }

        if (parsedEvents.length === 0) {
            if (!isSilent) {
                showToast('Sivulta ei löytynyt tapahtumia. Voit liittää tapahtuman tai osallistujat myös tekstinä.');
                openAttendanceImportModal();
            }
            return false;
        }

        teamEvents = parsedEvents;
        if (!teamEvents.some(e => e.id === activeEventId)) {
            activeEventId = teamEvents[0] ? teamEvents[0].id : null;
        }

        // Remember URL specifically for this team
        if (curTeam) {
            curTeam.eventsUrl = targetUrl;
            curTeam.nimenhuutoUrl = targetUrl;
        }

        try {
            localStorage.setItem(`salibandy_events_last_fetch_${currentTeamId}`, Date.now().toString());
            localStorage.setItem(`salibandy_events_${currentTeamId}`, JSON.stringify(teamEvents));
            if (activeEventId) {
                localStorage.setItem(`salibandy_active_event_id_${currentTeamId}`, JSON.stringify(activeEventId));
            }
            localStorage.setItem('salibandy_teams_v1', JSON.stringify(teams));
        } catch(e) {}

        if (isSilent) {
            saveStateLocalOnly();
        } else {
            saveState();
        }
        if (activeLineupKey === 'live') {
            renderLiveView();
        }
        if (!isSilent) {
            document.getElementById('attendance-import-modal')?.classList.remove('active');
            showToast(`Haettu onnistuneesti ${teamEvents.length} tapahtumaa joukkueelle ${teamName}! 🎉`);
        }
        return true;
    }

    function loadTeamEvents(teamId) {
        if (!teamId) return [];
        let stored = loadFromStorage(`salibandy_events_${teamId}`, null);
        const evs = Array.isArray(stored) ? stored : [];
        const rawAct = loadFromStorage(`salibandy_active_event_id_${teamId}`, null);
        if (rawAct && evs.some(e => e.id === rawAct)) {
            activeEventId = rawAct;
        } else if (!activeEventId || !evs.some(e => e.id === activeEventId)) {
            activeEventId = evs[0] ? evs[0].id : null;
        }
        if (activeEventId) {
            try {
                localStorage.setItem(`salibandy_active_event_id_${teamId}`, JSON.stringify(activeEventId));
            } catch(e){}
        }
        return evs;
    }

    function renderLiveEventSelect() {
        const select = document.getElementById('live-event-select');
        const importSelect = document.getElementById('import-target-event-select');

        [select, importSelect].forEach(sel => {
            if (!sel) return;
            sel.innerHTML = '';

            if (sel === select) {
                const defOpt = document.createElement('option');
                defOpt.value = '__default__';
                defOpt.textContent = '⭐ Oletuskentälliset (Peruspohja)';
                if (activeEventId === '__default__') defOpt.selected = true;
                sel.appendChild(defOpt);
            }

            teamEvents.forEach(ev => {
                const opt = document.createElement('option');
                opt.value = ev.id;
                opt.textContent = `${ev.title} (${ev.date || 'Ei aikaa'})`;
                if (ev.id === activeEventId) opt.selected = true;
                sel.appendChild(opt);
            });
        });
    }

    function renderEmptyLiveState(liveGridContainer, teamName, teamUrl) {
        liveGridContainer.innerHTML = `
            <div class="empty-live-box" style="grid-column: 1 / -1; padding: 2.5rem 1.5rem; text-align: center; background: rgba(255, 255, 255, 0.03); border: 2px dashed rgba(255, 255, 255, 0.15); border-radius: var(--radius-lg);">
                <div style="font-size: 2.8rem; margin-bottom: 0.6rem;">🌐</div>
                <h3 style="font-size: 1.2rem; color: #fff; margin-bottom: 0.4rem;">Ei vielä tapahtumia joukkueelle ${escapeHtml(teamName)}</h3>
                <p style="font-size: 0.85rem; color: var(--text-secondary); max-width: 520px; margin: 0 auto 1.2rem; line-height: 1.5;">
                    Hae tulevat ottelut, harjoitukset ja pelaajien osallistumiset automaattisesti syöttämällä joukkueesi <strong>Nimenhuuto</strong>- tai <strong>myClub</strong> -osoite.
                </p>
                <div style="display: flex; justify-content: center; gap: 8px; max-width: 480px; margin: 0 auto 1rem; flex-wrap: wrap;">
                    <input type="text" id="empty-live-url-input" class="search-input" style="flex: 1; min-width: 220px;" placeholder="Esim. https://${escapeHtml(teamName.toLowerCase().replace(/[^a-z0-9]/g, ''))}.nimenhuuto.com/events tai myClub-osoite" value="${escapeHtml(teamUrl)}">
                    <button type="button" class="btn btn-primary" id="btn-empty-fetch-events">🔄 Hae tapahtumat</button>
                </div>
                <div style="display: flex; justify-content: center; gap: 8px; flex-wrap: wrap;">
                    <button type="button" class="btn btn-sm btn-outline" id="btn-empty-paste-attendance">📋 Liitä lista käsin</button>
                    <button type="button" class="btn btn-sm btn-outline" id="btn-empty-create-event">+ Luo tapahtuma käsin</button>
                </div>
            </div>
        `;

        document.getElementById('btn-empty-fetch-events')?.addEventListener('click', () => {
            const input = document.getElementById('empty-live-url-input');
            const url = input ? input.value.trim() : '';
            if (!url) {
                showToast('Syötä ensin osoite (esim. https://omatiimi.nimenhuuto.com/events)!');
                return;
            }
            fetchAndSyncEvents(url, false);
        });
        document.getElementById('btn-empty-paste-attendance')?.addEventListener('click', openAttendanceImportModal);
        document.getElementById('btn-empty-create-event')?.addEventListener('click', () => openLiveEventModal(null));

        // Reset status counters
        const statIn = document.getElementById('stat-count-in');
        const statOut = document.getElementById('stat-count-out');
        const statMaybe = document.getElementById('stat-count-maybe');
        const statUnanswered = document.getElementById('stat-count-unanswered');
        if (statIn) statIn.textContent = `🟢 Mukana (IN): 0`;
        if (statOut) statOut.textContent = `🔴 Poissa (OUT): 0`;
        if (statMaybe) statMaybe.textContent = `🟡 Ehkä: 0`;
        if (statUnanswered) statUnanswered.textContent = `⚪ Ei vastannut: 0`;

        renderLiveRosterGrid();
    }

    function renderLiveView() {
        const liveGridContainer = document.getElementById('live-grid-container');
        if (!liveGridContainer) return;
        liveGridContainer.innerHTML = '';

        if (!teams || teams.length === 0 || !currentTeamId) {
            liveGridContainer.innerHTML = `
                <div style="padding: 3rem 1.5rem; text-align: center; color: var(--text-muted);">
                    <p style="font-size: 2rem; margin-bottom: 0.5rem;">👥</p>
                    <p>Ei valittua joukkuetta. Luo uusi joukkue tai liity jaettuun joukkueeseen.</p>
                </div>
            `;
            return;
        }

        if (!teamEvents || teamEvents.length === 0) {
            teamEvents = loadTeamEvents(currentTeamId);
        }

        const curTeam = teams.find(t => t.id === currentTeamId);
        const teamName = curTeam ? curTeam.name : 'Joukkue';
        const teamUrl = curTeam ? (curTeam.eventsUrl || curTeam.nimenhuutoUrl || curTeam.myclubUrl || '') : '';

        // If no events exist yet, but team has an eventsUrl -> AUTOMATICALLY fetch in background and show active loading state!
        if ((!teamEvents || teamEvents.length === 0) && teamUrl) {
            if (!isFetchingLiveEvents) {
                isFetchingLiveEvents = true;
                liveGridContainer.innerHTML = `
                    <div class="empty-live-box" style="grid-column: 1 / -1; padding: 2.5rem 1.5rem; text-align: center; background: rgba(37, 99, 235, 0.05); border: 2px dashed rgba(59, 130, 246, 0.4); border-radius: var(--radius-lg);">
                        <div style="font-size: 2.8rem; margin-bottom: 0.8rem; display: inline-block; animation: spin 1.5s linear infinite;">🔄</div>
                        <h3 style="font-size: 1.25rem; color: #fff; margin-bottom: 0.4rem;">Haetaan joukkueen ${escapeHtml(teamName)} ottelut ja tapahtumat automaattisesti...</h3>
                        <p style="font-size: 0.85rem; color: var(--text-secondary); max-width: 520px; margin: 0 auto 1.2rem; line-height: 1.5;">
                            Yhdistetään osoitteeseen <strong style="color: #60a5fa;">${escapeHtml(teamUrl)}</strong>. Tapahtumat ja live-osallistujat päivittyvät automaattisesti.
                        </p>
                        <div style="display: flex; justify-content: center; gap: 8px; flex-wrap: wrap;">
                            <button type="button" class="btn btn-sm btn-outline" id="btn-empty-paste-attendance">📋 Liitä lista käsin</button>
                            <button type="button" class="btn btn-sm btn-outline" id="btn-empty-create-event">+ Luo tapahtuma käsin</button>
                        </div>
                    </div>
                `;
                document.getElementById('btn-empty-paste-attendance')?.addEventListener('click', openAttendanceImportModal);
                document.getElementById('btn-empty-create-event')?.addEventListener('click', () => openLiveEventModal(null));

                fetchAndSyncEvents(teamUrl, false).then(ok => {
                    if (!ok && (!teamEvents || teamEvents.length === 0)) {
                        renderEmptyLiveState(liveGridContainer, teamName, teamUrl);
                    }
                }).finally(() => {
                    isFetchingLiveEvents = false;
                });
            }
            return;
        }

        // Check background events refresh
        if (teamUrl && !isFetchingLiveEvents) {
            const lastFetch = parseInt(loadFromStorage(`salibandy_events_last_fetch_${currentTeamId}`, '0'), 10) || 0;
            if (Date.now() - lastFetch > 2 * 60 * 1000) {
                isFetchingLiveEvents = true;
                fetchAndSyncEvents(teamUrl, true).finally(() => {
                    isFetchingLiveEvents = false;
                });
            }
        }

        const hasEvents = teamEvents && teamEvents.length > 0;
        const isDefaultMode = (activeEventId === '__default__');
        const curEvent = (!isDefaultMode && hasEvents) ? (teamEvents.find(e => e.id === activeEventId) || teamEvents[0]) : null;

        renderLiveEventSelect();
        const attendeesMap = (curEvent && curEvent.attendees) ? curEvent.attendees : {};
        {
            let inCount = 0, outCount = 0, maybeCount = 0, unansweredCount = 0;
            if (curEvent) {
                roster.forEach(p => {
                    const att = attendeesMap[p.id] || { status: 'unanswered' };
                    if (att.status === 'in') inCount++;
                    else if (att.status === 'out') outCount++;
                    else if (att.status === 'maybe') maybeCount++;
                    else unansweredCount++;
                });
            }
            const statIn = document.getElementById('stat-count-in');
            const statOut = document.getElementById('stat-count-out');
            const statMaybe = document.getElementById('stat-count-maybe');
            const statUnanswered = document.getElementById('stat-count-unanswered');

            if (statIn) statIn.textContent = `🟢 Mukana (IN): ${inCount}`;
            if (statOut) statOut.textContent = `🔴 Poissa (OUT): ${outCount}`;
            if (statMaybe) statMaybe.textContent = `🟡 Ehkä: ${maybeCount}`;
            if (statUnanswered) statUnanswered.textContent = `⚪ Ei vastannut: ${unansweredCount}`;
        }

        // Render Lineup Cards with Attendance Badges
        const nonDrawingConfigs = lineupConfigs.filter(c => c.id !== 'custom' && c.id !== 'freeform' && c.type !== 'drawing_only');
        const displayConfigs = filterLineupConfigsByGroup(nonDrawingConfigs, liveGroupFilter);

        // Update active group pill
        const livePillsContainer = document.getElementById('live-group-pills');
        if (livePillsContainer) {
            livePillsContainer.querySelectorAll('.lineup-group-pill').forEach(btn => {
                const grp = btn.dataset.liveGroup;
                if (grp === liveGroupFilter) {
                    btn.classList.add('active');
                } else {
                    btn.classList.remove('active');
                }
            });
        }

        displayConfigs.forEach(cConfig => {
            const lKey = cConfig.id;
            const lName = cConfig.name;
            const curLineup = lineups[lKey] || {};

            const is6v5 = (lKey === '6v5' || lKey.startsWith('6v5') || (cConfig.name && cConfig.name.includes('6v5')));
            const curPosKeys = is6v5 ? ['6P', 'VP', 'OP', 'VH', 'KH', 'OH'] : ['MV', 'VP', 'OP', 'VH', 'KH', 'OH'];

            const col = document.createElement('div');
            col.className = 'summary-lineup-card';

            let slotsHtml = '';
            curPosKeys.forEach(pos => {
                const pid = (pos === '6P') ? (curLineup['6P'] || curLineup['VM']) : curLineup[pos];
                const player = roster.find(p => p.id === pid);
                const isMv = pos === 'MV';
                const rowClass = isMv ? 'is-mv' : 'is-field';

                const displayPos = (pos === 'KH') ? 'C' : (pos === '6P' ? '6P' : pos);

                if (player) {
                    const att = attendeesMap[player.id] || { status: 'unanswered' };
                    let attBadge = '';
                    if (att.status === 'in') attBadge = '<span class="live-status-pill status-in">🟢 IN</span>';
                    else if (att.status === 'out') attBadge = `<span class="live-status-pill status-out" title="${escapeHtml(att.reason || 'Poissa')}">🔴 OUT</span>`;
                    else if (att.status === 'maybe') attBadge = '<span class="live-status-pill status-maybe">🟡 EHKÄ</span>';
                    else if (hasEvents) attBadge = '<span class="live-status-pill status-unanswered">⚪ ?</span>';

                    slotsHtml += `
                        <div class="summary-slot-row ${rowClass} has-player" draggable="true" data-lineup="${lKey}" data-pos="${pos}" data-player-id="${player.id}" title="Vedä toiselle paikalle vaihtaaksesi/siirtääksesi.">
                            <span class="drag-handle-hint" title="Vedä siirtääksesi tai vaihtaaksesi">⠿</span>
                            <span class="summary-pos-tag">${displayPos}</span>
                            <span class="summary-p-num">#${player.number}</span>
                            <span class="summary-p-name">${escapeHtml(player.name)}</span>
                            ${attBadge}
                            <button class="summary-remove-slot" data-action="summary-remove-slot" data-lineup="${lKey}" data-pos="${pos}" title="Poista paikalta">✕</button>
                        </div>
                    `;
                } else {
                    slotsHtml += `
                        <div class="summary-slot-row is-empty" data-lineup="${lKey}" data-pos="${pos}">
                            <span class="summary-pos-tag">${displayPos}</span>
                            <span class="summary-empty-text">+ Valitse ${displayPos}</span>
                        </div>
                    `;
                }

                // Indented reserves for this position
                const posReserves = getPosReserves(lKey, pos);
                if (posReserves && posReserves.length > 0) {
                    posReserves.forEach(rId => {
                        const rPlayer = roster.find(p => p.id === rId);
                        if (!rPlayer) return;
                        const att = attendeesMap[rPlayer.id] || { status: 'unanswered' };
                        const attBadge = att.status === 'in' ? '<span class="live-status-pill status-in">🟢 IN</span>' :
                                         att.status === 'out' ? `<span class="live-status-pill status-out">🔴 OUT</span>` :
                                         att.status === 'maybe' ? '<span class="live-status-pill status-maybe">🟡 EHKÄ</span>' :
                                         hasEvents ? '<span class="live-status-pill status-unanswered">⚪ ?</span>' : '';
                        slotsHtml += `
                            <div class="summary-slot-row summary-reserve-row has-player" draggable="true" data-lineup="${lKey}" data-pos="${pos}" data-is-reserve="true" data-reserve-id="${rPlayer.id}" data-player-id="${rPlayer.id}" title="Vedä siirtääksesi kentälliseen">
                                <span class="drag-handle-hint" title="Vedä siirtääksesi">⠿</span>
                                <span class="summary-pos-tag">↳ VM</span>
                                <span class="summary-p-num">#${rPlayer.number}</span>
                                <span class="summary-p-name">${escapeHtml(rPlayer.name)}</span>
                                ${attBadge}
                                <button class="summary-remove-slot" data-action="summary-remove-reserve" data-lineup="${lKey}" data-pos="${pos}" data-reserve-id="${rPlayer.id}" title="Poista varamies">✕</button>
                            </div>
                        `;
                    });
                }
            });

            // General reserves
            const genReserves = getGeneralReserves(lKey);
            if (genReserves && genReserves.length > 0) {
                genReserves.forEach(rId => {
                    const rPlayer = roster.find(p => p.id === rId);
                    if (!rPlayer) return;
                    const att = attendeesMap[rPlayer.id] || { status: 'unanswered' };
                    const attBadge = att.status === 'in' ? '<span class="live-status-pill status-in">🟢 IN</span>' :
                                     att.status === 'out' ? `<span class="live-status-pill status-out">🔴 OUT</span>` :
                                     att.status === 'maybe' ? '<span class="live-status-pill status-maybe">🟡 EHKÄ</span>' :
                                     hasEvents ? '<span class="live-status-pill status-unanswered">⚪ ?</span>' : '';
                    slotsHtml += `
                        <div class="summary-slot-row summary-reserve-row has-player" draggable="true" data-lineup="${lKey}" data-pos="general" data-is-reserve="true" data-reserve-id="${rPlayer.id}" data-player-id="${rPlayer.id}" title="Vedä siirtääksesi kentälliseen">
                            <span class="drag-handle-hint" title="Vedä siirtääksesi">⠿</span>
                            <span class="summary-pos-tag">🪑 VM</span>
                            <span class="summary-p-num">#${rPlayer.number}</span>
                            <span class="summary-p-name">${escapeHtml(rPlayer.name)}</span>
                            ${attBadge}
                            <button class="summary-remove-slot" data-action="summary-remove-reserve" data-lineup="${lKey}" data-pos="general" data-reserve-id="${rPlayer.id}" title="Poista varamies">✕</button>
                        </div>
                    `;
                });
            }

            col.innerHTML = `
                <div class="summary-card-header">
                    <div class="summary-card-title">${escapeHtml(lName)}</div>
                    <button class="btn-xs btn-outline" data-action="switch-to-lineup" data-lineup="${lKey}">Avaa</button>
                </div>
                <div class="summary-card-body">
                    ${slotsHtml}
                </div>
            `;

            // Setup drag & drop targets and sources for slot rows
            col.querySelectorAll('.summary-slot-row').forEach(row => {
                const lk = row.dataset.lineup;
                const pos = row.dataset.pos;
                const pid = row.dataset.playerId;
                const isReserve = row.dataset.isReserve === 'true';
                const reserveId = row.dataset.reserveId;

                // Drag source (if slot has a player)
                if (row.classList.contains('has-player') && pid) {
                    row.ondragstart = (e) => {
                        if (e.target.closest('button')) {
                            e.preventDefault();
                            return;
                        }
                        draggedLiveSlot = {
                            type: 'slot-player',
                            sourceLineup: lk,
                            sourcePos: pos,
                            playerId: pid,
                            isReserve: isReserve,
                            reserveId: reserveId
                        };
                        draggedLineupSlot = draggedLiveSlot;
                        draggedRosterPlayerId = null;
                        isAnyDraggingActive = true;
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', pid);
                        e.dataTransfer.setData('application/json', JSON.stringify(draggedLiveSlot));
                        row.classList.add('is-dragging');
                    };

                    row.ondragend = () => {
                        row.classList.remove('is-dragging');
                        clearAllLiveDragStates();
                        row._justDragged = true;
                        setTimeout(() => { row._justDragged = false; }, 350);
                        draggedLiveSlot = null;
                        draggedLineupSlot = null;
                        draggedRosterPlayerId = null;
                        isAnyDraggingActive = false;
                    };
                }

                // Drop target (for all rows where pos !== 'general')
                if (pos && pos !== 'general') {
                    row.ondragover = (e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';

                        // If dragging from same slot, don't show highlight
                        if (draggedLiveSlot &&
                            draggedLiveSlot.sourceLineup === lk &&
                            draggedLiveSlot.sourcePos === pos &&
                            !draggedLiveSlot.isReserve) {
                            row.classList.remove('drag-target-hover', 'drag-swap-hover');
                            return;
                        }

                        // Check if target slot is occupied -> Swap hover (orange) vs Target hover (green)
                        const targetPlayerId = (pos === '6P') ? ((lineups[lk] || {})['6P'] || (lineups[lk] || {})['VM']) : (lineups[lk] || {})[pos];
                        if (targetPlayerId) {
                            row.classList.add('drag-swap-hover');
                            row.classList.remove('drag-target-hover');
                        } else {
                            row.classList.add('drag-target-hover');
                            row.classList.remove('drag-swap-hover');
                        }
                    };

                    row.ondragleave = (e) => {
                        if (row.contains(e.relatedTarget)) return;
                        row.classList.remove('drag-target-hover', 'drag-swap-hover');
                    };

                    row.ondrop = (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        row.classList.remove('drag-target-hover', 'drag-swap-hover');
                        setJustDropped();

                        let dragData = null;
                        try {
                            const raw = e.dataTransfer.getData('application/json');
                            if (raw) dragData = JSON.parse(raw);
                        } catch(err) {}

                        const source = draggedLiveSlot || draggedLineupSlot || dragData;
                        const plainPlayerId = draggedRosterPlayerId || (e.dataTransfer ? e.dataTransfer.getData('text/plain') : null) || (source && source.playerId);

                        if (source && source.sourceLineup && source.sourcePos) {
                            executeSlotMoveOrSwap(source, { targetLineup: lk, targetPos: pos });
                        } else if (plainPlayerId) {
                            executeBankDrop(plainPlayerId, lk, pos);
                        }
                        draggedLiveSlot = null;
                        draggedLineupSlot = null;
                        draggedRosterPlayerId = null;
                        isAnyDraggingActive = false;
                    };
                }
            });

            liveGridContainer.appendChild(col);
        });

        // Setup Player Bank as drop target for removing players from slots
        const bankSection = document.getElementById('live-roster-section');
        if (bankSection) {
            bankSection.ondragover = (e) => {
                let dragData = null;
                try {
                    const raw = e.dataTransfer ? e.dataTransfer.getData('application/json') : null;
                    if (raw) dragData = JSON.parse(raw);
                } catch(err) {}
                const source = draggedLiveSlot || draggedLineupSlot || dragData;
                if (source && (source.sourceLineup || source.type === 'slot-player')) {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    bankSection.classList.add('drag-bank-hover');
                }
            };
            bankSection.ondragleave = (e) => {
                if (bankSection.contains(e.relatedTarget)) return;
                bankSection.classList.remove('drag-bank-hover');
            };
            bankSection.ondrop = (e) => {
                bankSection.classList.remove('drag-bank-hover');
                setJustDropped();
                let dragData = null;
                try {
                    const raw = e.dataTransfer ? e.dataTransfer.getData('application/json') : null;
                    if (raw) dragData = JSON.parse(raw);
                } catch(err) {}
                const source = draggedLiveSlot || draggedLineupSlot || dragData;
                if (source && (source.sourceLineup || source.type === 'slot-player')) {
                    e.preventDefault();
                    e.stopPropagation();
                    executeRemoveFromSlot(source);
                    draggedLiveSlot = null;
                    draggedLineupSlot = null;
                    draggedRosterPlayerId = null;
                    isAnyDraggingActive = false;
                }
            };
        }

        // Bind clicks
        liveGridContainer.querySelectorAll('[data-action="switch-to-lineup"]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const lk = e.currentTarget.dataset.lineup;
                switchTab(lk);
            });
        });

        liveGridContainer.querySelectorAll('.summary-slot-row').forEach(row => {
            row.addEventListener('click', (e) => {
                if (justDroppedGlobal || row._justDragged) {
                    row._justDragged = false;
                    return;
                }
                const removeSlotBtn = e.target.closest('[data-action="summary-remove-slot"]');
                if (removeSlotBtn) {
                    e.stopPropagation();
                    pushLineupUndoSnapshot();
                    const lk = removeSlotBtn.dataset.lineup;
                    const pos = removeSlotBtn.dataset.pos;
                    if (lineups[lk]) {
                        lineups[lk][pos] = '';
                        if (pos === '6P' && lineups[lk]['VM']) lineups[lk]['VM'] = '';
                    }
                    saveState(true);
                    renderLiveView();
                    return;
                }
                const removeReserveBtn = e.target.closest('[data-action="summary-remove-reserve"]');
                if (removeReserveBtn) {
                    e.stopPropagation();
                    const lk = removeReserveBtn.dataset.lineup;
                    const pos = removeReserveBtn.dataset.pos;
                    const rId = removeReserveBtn.dataset.reserveId;
                    if (pos === 'general') {
                        removeGeneralReserve(lk, rId);
                    } else {
                        removePosReserve(lk, pos, rId);
                    }
                    saveState(true);
                    renderLiveView();
                    return;
                }
                const lk = row.dataset.lineup;
                const pos = row.dataset.pos;
                if (lk && pos && pos !== 'general') openSlotPickerModal(lk, pos);
            });
        });

        // Helper: Execute slot move or swap
        function executeSlotMoveOrSwap(source, target) {
            executeLineupSlotMoveOrSwap(source, target);
        }

        // Helper: Remove player from slot back to bank
        function executeRemoveFromSlot(source) {
            executeRemoveFromSlotEverywhere(source);
        }

        // Helper: Bank drop
        function executeBankDrop(playerId, targetLk, targetPos) {
            if (!playerId || !targetLk || !targetPos || targetPos === 'general') return;
            const curEv = (activeEventId === '__default__') ? null : (teamEvents.find(e => e.id === activeEventId) || teamEvents[0]);
            const attMap = curEv ? (curEv.attendees || {}) : {};
            const pAtt = attMap[playerId] || { status: 'unanswered' };
            if (pAtt.status === 'out') {
                showToast(`⚠️ Huom: Pelaaja on ilmoittautunut POISSA (OUT) tähän peliin!`);
            }
            assignPlayerToLineupSlot(targetLk, targetPos, playerId);
            renderLiveView();
        }

        // Helper: Clear visual drag classes
        function clearAllLiveDragStates() {
            document.querySelectorAll('.drag-target-hover, .drag-swap-hover, .is-dragging, .drag-bank-hover').forEach(el => {
                el.classList.remove('drag-target-hover', 'drag-swap-hover', 'is-dragging', 'drag-bank-hover');
            });
            const ghost = document.querySelector('.slot-drag-ghost');
            if (ghost) ghost.remove();
        }

        // Render OUT-player conflict alert banner (v84.0)
        renderLiveOutAlertBanner(attendeesMap);
        updateAppUndoUI();

        // Render lower live roster grid
        renderLiveRosterGrid();
    }

    function renderLiveOutAlertBanner(attendeesMap) {
        const banner = document.getElementById('live-out-alert-banner');
        const textEl = document.getElementById('live-out-alert-text');
        if (!banner || !textEl) return;
        if (!Core || activeEventId === '__default__' || !attendeesMap) {
            banner.style.display = 'none';
            return;
        }
        const conflicts = Core.findOutPlayersInLineups(lineups, roster, attendeesMap, lineupConfigs);
        if (conflicts.length === 0) {
            banner.style.display = 'none';
            return;
        }
        const listStr = conflicts.slice(0, 4).map(c => `#${c.player.number} ${c.player.name} (${c.lineupName} ${c.displayPos})`).join(', ');
        const extra = conflicts.length > 4 ? ` + ${conflicts.length - 4} muuta` : '';
        textEl.textContent = `⚠️ Huomio: ${conflicts.length} kentälliseen merkittyä pelaajaa on POISSA (OUT): ${listStr}${extra}`;
        banner.style.display = 'block';
    }

    function autoReplaceOutPlayersLive() {
        if (!Core || activeEventId === '__default__') return;
        const curEvent = teamEvents.find(e => e.id === activeEventId);
        const attendeesMap = curEvent ? (curEvent.attendees || {}) : {};
        const conflicts = Core.findOutPlayersInLineups(lineups, roster, attendeesMap, lineupConfigs);
        if (conflicts.length === 0) return;

        pushLineupUndoSnapshot();
        const usedIds = new Set();
        let replaced = 0;
        let cleared = 0;
        conflicts.forEach(c => {
            const sub = Core.findBestReplacementForSlot(c.pos, lineups, roster, attendeesMap, usedIds);
            if (!lineups[c.lineupKey]) return;
            if (sub) {
                usedIds.add(sub.id);
                lineups[c.lineupKey][c.pos] = sub.id;
                if (c.pos === '6P') lineups[c.lineupKey]['VM'] = sub.id;
                replaced++;
            } else {
                lineups[c.lineupKey][c.pos] = '';
                if (c.pos === '6P' && lineups[c.lineupKey]['VM']) lineups[c.lineupKey]['VM'] = '';
                cleared++;
            }
        });
        saveState(true);
        renderLiveView();
        showToast(`🔄 Vaihdettu ${replaced} vapaata IN-pelaajaa${cleared > 0 ? `, vapautettu ${cleared} paikkaa` : ''}! (Kumoa-napilla voit perua)`);
    }

    function clearOutPlayersLive() {
        if (!Core || activeEventId === '__default__') return;
        const curEvent = teamEvents.find(e => e.id === activeEventId);
        const attendeesMap = curEvent ? (curEvent.attendees || {}) : {};
        const conflicts = Core.findOutPlayersInLineups(lineups, roster, attendeesMap, lineupConfigs);
        if (conflicts.length === 0) return;

        pushLineupUndoSnapshot();
        conflicts.forEach(c => {
            if (lineups[c.lineupKey]) {
                lineups[c.lineupKey][c.pos] = '';
                if (c.pos === '6P' && lineups[c.lineupKey]['VM']) lineups[c.lineupKey]['VM'] = '';
            }
        });
        saveState(true);
        renderLiveView();
        showToast(`🗑️ Poistettu ${conflicts.length} POISSA-pelaajaa kentällisistä. (Kumoa-napilla voit perua)`);
    }

    function renderLiveRosterGrid() {
        const grid = document.getElementById('live-roster-grid');
        if (!grid) return;
        grid.innerHTML = '';

        const curEvent = (activeEventId === '__default__') ? null : (teamEvents.find(e => e.id === activeEventId) || teamEvents[0]);
        const attendeesMap = curEvent ? (curEvent.attendees || {}) : {};

        const posKeys = ['MV', 'VP', 'OP', 'VH', 'KH', 'OH', '6P'];
        const displayConfigs = lineupConfigs.filter(c => c.id !== 'custom' && c.id !== 'freeform' && c.type !== 'drawing_only');

        const playerAssignments = {};
        roster.forEach(p => { playerAssignments[p.id] = []; });

        displayConfigs.forEach(cConfig => {
            const lk = cConfig.id;
            const lName = cConfig.name;
            const curLineup = lineups[lk] || {};
            posKeys.forEach(pos => {
                const pid = (pos === '6P') ? (curLineup['6P'] || curLineup['VM']) : curLineup[pos];
                if (pid && playerAssignments[pid]) {
                    playerAssignments[pid].push({ lineupKey: lk, lineupName: lName, pos: pos });
                }
                const reserves = getPosReserves(lk, pos);
                if (reserves && Array.isArray(reserves)) {
                    reserves.forEach(rId => {
                        if (playerAssignments[rId]) {
                            playerAssignments[rId].push({ lineupKey: lk, lineupName: lName, pos: `↳${pos}` });
                        }
                    });
                }
            });
            const genReserves = getGeneralReserves(lk);
            if (genReserves && Array.isArray(genReserves)) {
                genReserves.forEach(rId => {
                    if (playerAssignments[rId]) {
                        playerAssignments[rId].push({ lineupKey: lk, lineupName: lName, pos: '🪑VM' });
                    }
                });
            }
        });

        // Filter players
        let filtered = roster.filter(p => {
            const att = attendeesMap[p.id] || { status: 'unanswered' };
            const assigns = playerAssignments[p.id] || [];

            if (liveRosterSearchQuery) {
                const q = liveRosterSearchQuery.toLowerCase();
                const match = (p.name && p.name.toLowerCase().includes(q)) ||
                              (String(p.number).includes(q)) ||
                              (p.position && p.position.toLowerCase().includes(q)) ||
                              (att.reason && att.reason.toLowerCase().includes(q));
                if (!match) return false;
            }

            if (liveRosterFilter === 'in') return att.status === 'in';
            if (liveRosterFilter === 'in-unassigned') return att.status === 'in' && assigns.length === 0;
            if (liveRosterFilter === 'out') return att.status === 'out';
            if (liveRosterFilter === 'maybe') return att.status === 'maybe';
            if (liveRosterFilter === 'unanswered') return att.status === 'unanswered';
            if (liveRosterFilter === 'mv') return p.position === 'MV';
            return true;
        });

        const standardLineIds = ['1', '2', '3', '4'];
        const isPlacedInStandardLine = (pId) => {
            const assigns = playerAssignments[pId] || [];
            return assigns.some(a => standardLineIds.includes(String(a.lineupKey)) && !a.pos.startsWith('↳') && a.pos !== '🪑VM');
        };

        // Sort: Placed in 1-4 sink to bottom! Unplaced come first (IN first, then by number)
        filtered.sort((a, b) => {
            const placedA = isPlacedInStandardLine(a.id);
            const placedB = isPlacedInStandardLine(b.id);
            if (placedA !== placedB) {
                return placedA ? 1 : -1;
            }
            const attA = attendeesMap[a.id] || { status: 'unanswered' };
            const attB = attendeesMap[b.id] || { status: 'unanswered' };
            const weight = (s) => s === 'in' ? 0 : s === 'maybe' ? 1 : s === 'unanswered' ? 2 : 3;
            if (weight(attA.status) !== weight(attB.status)) return weight(attA.status) - weight(attB.status);
            return (a.number || 0) - (b.number || 0);
        });

        // Update counts in filter pills
        const inUnassignedCount = roster.filter(p => (attendeesMap[p.id]?.status === 'in') && !isPlacedInStandardLine(p.id)).length;
        const btnInUnassigned = document.querySelector('[data-live-filter="in-unassigned"]');
        if (btnInUnassigned) btnInUnassigned.textContent = `🟡 Vapaat IN (${inUnassignedCount})`;

        if (filtered.length === 0) {
            grid.innerHTML = '<div style="grid-column: 1 / -1; padding: 1.5rem; text-align: center; color: var(--text-secondary);">Ei hakuehtoja vastaavia pelaajia tässä tapahtumassa.</div>';
            return;
        }

        filtered.forEach(p => {
            const att = attendeesMap[p.id] || { status: 'unanswered' };
            const assigns = playerAssignments[p.id] || [];
            const isUnassigned = assigns.length === 0;
            const isPlacedStandard = isPlacedInStandardLine(p.id);
            const isMv = p.position === 'MV';

            const card = document.createElement('div');
            card.className = `summary-player-card ${isMv ? 'is-mv' : 'is-field'} is-live-${att.status} ${isPlacedStandard ? 'is-placed-standard' : ''}`;
            card.draggable = true;
            card.dataset.playerId = p.id;
            card.title = `Klikkaa muuttaaksesi ilmoittautumisstatusta tai sijoittaaksesi pelaajan!`;

            let attPill = '';
            if (att.status === 'in') attPill = '<span class="live-status-pill status-in">🟢 IN</span>';
            else if (att.status === 'out') attPill = `<span class="live-status-pill status-out" title="${escapeHtml(att.reason || 'Poissa')}">🔴 OUT</span>`;
            else if (att.status === 'maybe') attPill = `<span class="live-status-pill status-maybe" title="${escapeHtml(att.reason || 'Ehkä')}">🟡 EHKÄ</span>`;
            else attPill = '<span class="live-status-pill status-unanswered">⚪ ?</span>';

            let assignTagsHtml = '';
            if (isUnassigned) {
                assignTagsHtml = `<span class="summary-unassigned-tag">🟡 Ei kentällisessä</span>`;
            } else {
                assigns.forEach(a => {
                    const shortName = a.lineupName.replace('Kenttä', 'K.').replace('Ylivoima (YV)', 'YV').replace('Alivoima (AV)', 'AV');
                    assignTagsHtml += `<span class="summary-assign-tag">${escapeHtml(shortName)}: ${a.pos}</span>`;
                });
            }

            const posClass = `pos-${(p.position || '').toLowerCase()}`;
            card.title = `${escapeHtml(p.name)} (#${p.number})`;
            card.innerHTML = `
                <div class="summary-p-badge">#${p.number}</div>
                <div class="summary-p-details">
                    <div class="summary-p-name-row">
                        <div class="summary-p-name-left">
                            <span class="summary-p-name" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</span>
                            <span class="summary-p-pos-tag ${posClass}">${escapeHtml(p.position)}</span>
                            ${p.isLoan ? '<span class="loan-pill-tiny" title="Lainapelaaja">⭐</span>' : ''}
                        </div>
                        ${attPill}
                    </div>
                    <div class="summary-p-assignments">
                        ${assignTagsHtml}
                    </div>
                </div>
            `;

            card.addEventListener('dragstart', (e) => {
                draggedLiveSlot = null;
                draggedLineupSlot = null;
                draggedRosterPlayerId = p.id;
                isAnyDraggingActive = true;
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', p.id);
                e.dataTransfer.setData('application/json', JSON.stringify({ type: 'roster-player', playerId: p.id }));
                card.classList.add('is-dragging');
            });
            card.addEventListener('dragend', () => {
                card.classList.remove('is-dragging');
                draggedRosterPlayerId = null;
                isAnyDraggingActive = false;
                document.querySelectorAll('.drag-target-hover, .drag-swap-hover, .is-dragging, .drag-bank-hover').forEach(el => {
                    el.classList.remove('drag-target-hover', 'drag-swap-hover', 'is-dragging', 'drag-bank-hover');
                });
            });

            card.addEventListener('click', (e) => {
                const assignBtn = e.target.closest('[data-action="assign-player-live"]');
                if (assignBtn) {
                    e.stopPropagation();
                    openAssignModal(p);
                    return;
                }
                openPlayerAttendanceStatusModal(p);
            });

            grid.appendChild(card);
        });
    }

    function parseAttendanceText(rawText) {
        if (!rawText || !rawText.trim()) return {};
        const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
        const result = {};

        let currentSection = 'in'; // default to IN

        lines.forEach(line => {
            // Check for TSV / CSV table row (e.g. from myClub export or Excel)
            if (line.includes('\t') || (line.includes(';') && !line.includes('&'))) {
                const parts = line.split(/[\t;]/).map(p => p.trim());
                let status = 'in';
                let reason = '';
                let namePart = '';
                let numPart = '';

                parts.forEach(part => {
                    const lp = part.toLowerCase();
                    if (lp === 'kyllä' || lp === 'in' || lp === 'osallistuu' || lp === 'mukana' || lp === 'yes' || lp === 'tulossa') status = 'in';
                    else if (lp === 'ei' || lp === 'out' || lp === 'poissa' || lp === 'ei osallistu' || lp === 'no' || lp === 'estynyt') status = 'out';
                    else if (lp === 'ehkä' || lp === 'varalla' || lp === 'maybe' || lp === 'epävarma') status = 'maybe';
                    else if (lp === 'ei vastannut' || lp === 'ilmoittautumatta' || lp === 'avoin') status = 'unanswered';
                    else if (/^#?\d+$/.test(part)) numPart = part;
                    else if (part.length > 1 && !namePart) namePart = part;
                    else if (part.length > 1 && namePart) reason = part;
                });

                let matchedPlayer = null;
                if (numPart) {
                    const num = parseInt(numPart.replace('#', ''), 10);
                    matchedPlayer = roster.find(p => p.number === num);
                }
                if (!matchedPlayer && namePart) {
                    const clean = namePart.toLowerCase();
                    matchedPlayer = roster.find(p => p.name && (clean.includes(p.name.toLowerCase()) || p.name.toLowerCase().includes(clean)));
                }
                if (matchedPlayer) {
                    result[matchedPlayer.id] = { status, reason };
                    return;
                }
            }

            const lower = line.toLowerCase();

            // Detect section headers (Nimenhuuto & myClub)
            if (lower.startsWith('in') || lower.startsWith('mukana') || lower.startsWith('tulossa') || lower.startsWith('osallistuu') || lower.startsWith('kyllä') || lower.startsWith('yes') || lower.startsWith('ilmoittautuneet')) {
                currentSection = 'in';
                return;
            }
            if (lower.startsWith('out') || lower.startsWith('poissa') || lower.startsWith('ei osallistu') || lower.startsWith('ei pääse') || lower.startsWith('estynyt') || lower.startsWith('ei') || lower.startsWith('no')) {
                currentSection = 'out';
                return;
            }
            if (lower.startsWith('ehkä') || lower.startsWith('maybe') || lower.startsWith('epävarma') || lower.startsWith('varalla')) {
                currentSection = 'maybe';
                return;
            }
            if (lower.startsWith('ei vastannut') || lower.startsWith('ilmoittautumatta') || lower.startsWith('avoin')) {
                currentSection = 'unanswered';
                return;
            }

            // Extract optional reason inside parentheses: e.g. "Virtanen (Sairas)"
            let reason = '';
            const parenMatch = line.match(/\((.*?)\)/);
            if (parenMatch) {
                reason = parenMatch[1].trim();
            }

            // Match against roster
            let matchedPlayer = null;
            const numMatch = line.match(/#?(\d+)/);
            if (numMatch) {
                const num = parseInt(numMatch[1], 10);
                matchedPlayer = roster.find(p => p.number === num);
            }

            // If not found by number, match by name
            if (!matchedPlayer) {
                const cleanLine = line.replace(/^[#\d\.\-\*\•\s]+/, '').replace(/\(.*?\)/, '').trim().toLowerCase();
                if (cleanLine.length >= 2) {
                    matchedPlayer = roster.find(p => {
                        const pName = (p.name || '').toLowerCase();
                        return pName && (cleanLine.includes(pName) || pName.includes(cleanLine) || cleanLine.split(' ').some(part => part.length >= 3 && pName.includes(part)));
                    });
                }
            }

            if (matchedPlayer) {
                result[matchedPlayer.id] = {
                    status: currentSection,
                    reason: reason
                };
            }
        });

        return result;
    }

    function openAttendanceImportModal() {
        renderLiveEventSelect();
        const modal = document.getElementById('attendance-import-modal');
        const textarea = document.getElementById('import-attendance-text');
        const urlInput = document.getElementById('import-web-url');
        const curTeam = teams.find(t => t.id === currentTeamId);
        const teamName = curTeam ? curTeam.name : 'Joukkue';

        if (urlInput) {
            urlInput.value = (curTeam && (curTeam.eventsUrl || curTeam.nimenhuutoUrl || curTeam.myclubUrl)) ? (curTeam.eventsUrl || curTeam.nimenhuutoUrl || curTeam.myclubUrl) : '';
            urlInput.placeholder = `Esim. https://${teamName.toLowerCase().replace(/[^a-z0-9]/g, '')}.nimenhuuto.com/events tai myClub-osoite`;
        }
        if (textarea) textarea.value = '';
        if (modal) modal.classList.add('active');
    }

    function executeAttendanceImport() {
        const textarea = document.getElementById('import-attendance-text');
        const select = document.getElementById('import-target-event-select');
        const targetEventId = select ? select.value : activeEventId;

        const rawText = textarea ? textarea.value : '';
        if (!rawText.trim()) {
            showToast('Liitä ensin Nimenhuuto / myClub osallistujat tekstikenttään!');
            return;
        }

        const parsedMap = parseAttendanceText(rawText);
        const matchCount = Object.keys(parsedMap).length;

        if (matchCount === 0) {
            showToast('Pelaajia ei tunnistettu syötteestä. Varmista pelaajien numerot tai nimet.');
            return;
        }

        let targetEvent = teamEvents.find(e => e.id === targetEventId);
        if (!targetEvent) {
            targetEvent = teamEvents[0];
        }

        if (!targetEvent.attendees) targetEvent.attendees = {};

        // Merge parsed statuses
        Object.keys(parsedMap).forEach(pid => {
            targetEvent.attendees[pid] = parsedMap[pid];
        });

        saveState();
        document.getElementById('attendance-import-modal')?.classList.remove('active');
        renderLiveView();
        showToast(`Tunnistettu ja päivitetty ${matchCount} pelaajan osallistuminen! 🟢`);
    }

    function openLiveEventModal(eventId = null) {
        const modal = document.getElementById('live-event-modal');
        const titleEl = document.getElementById('live-event-modal-title');
        const form = document.getElementById('live-event-form');
        const formId = document.getElementById('form-live-event-id');
        const formTitle = document.getElementById('form-live-event-title');
        const formDate = document.getElementById('form-live-event-date');
        const formLoc = document.getElementById('form-live-event-location');

        if (!modal) return;

        if (eventId) {
            const ev = teamEvents.find(e => e.id === eventId);
            if (ev) {
                if (titleEl) titleEl.textContent = '✏️ Muokkaa tapahtumaa';
                if (formId) formId.value = ev.id;
                if (formTitle) formTitle.value = ev.title;
                if (formDate) formDate.value = ev.date || '';
                if (formLoc) formLoc.value = ev.location || '';
            }
        } else {
            if (titleEl) titleEl.textContent = '➕ Uusi tapahtuma / Ottelu';
            if (form) form.reset();
            if (formId) formId.value = '';
        }

        modal.classList.add('active');
    }

    function saveLiveEventForm(e) {
        if (e) e.preventDefault();
        const formId = document.getElementById('form-live-event-id');
        const formTitle = document.getElementById('form-live-event-title');
        const formDate = document.getElementById('form-live-event-date');
        const formLoc = document.getElementById('form-live-event-location');

        const title = formTitle ? formTitle.value.trim() : '';
        if (!title) return;

        const id = (formId && formId.value) ? formId.value : ('ev_' + Date.now());
        const date = formDate ? formDate.value.trim() : '';
        const location = formLoc ? formLoc.value.trim() : '';

        let ev = teamEvents.find(item => item.id === id);
        if (ev) {
            ev.title = title;
            ev.date = date;
            ev.location = location;
            showToast(`Tapahtuma '${title}' päivitetty.`);
        } else {
            ev = {
                id: id,
                title: title,
                date: date,
                location: location,
                source: 'manual',
                attendees: {}
            };
            // Default all roster to in
            roster.forEach(p => { ev.attendees[p.id] = { status: 'in', reason: '' }; });
            teamEvents.unshift(ev);
            activeEventId = id;
            showToast(`Uusi tapahtuma '${title}' luotu! 📅`);
        }

        saveState();
        document.getElementById('live-event-modal')?.classList.remove('active');
        renderLiveView();
    }

    async function deleteCurrentLiveEvent() {
        if (teamEvents.length <= 1) {
            showToast('Et voi poistaa ainoaa tapahtumaa.');
            return;
        }
        const cur = teamEvents.find(e => e.id === activeEventId);
        if (!cur) return;

        const ok = Core
            ? await Core.showAppConfirm({ title: 'Poista tapahtuma', message: `Haluatko varmasti poistaa tapahtuman '${cur.title}'?`, confirmText: 'Poista', danger: true })
            : confirm(`Haluatko varmasti poistaa tapahtuman '${cur.title}'?`);
        if (ok) {
            teamEvents = teamEvents.filter(e => e.id !== cur.id);
            activeEventId = teamEvents[0].id;
            saveState();
            renderLiveView();
            showToast(`Tapahtuma poistettu.`);
        }
    }

    function openPlayerAttendanceStatusModal(player) {
        selectedPlayerForAttendance = player;
        const curEvent = teamEvents.find(e => e.id === activeEventId) || teamEvents[0];
        if (!curEvent) return;

        const curAtt = (curEvent.attendees && curEvent.attendees[player.id]) || { status: 'unanswered', reason: '' };

        const modal = document.getElementById('player-attendance-modal');
        const titleEl = document.getElementById('player-attendance-modal-title');
        const descEl = document.getElementById('player-attendance-modal-desc');
        const reasonInput = document.getElementById('form-attendance-reason');
        const playerIdInput = document.getElementById('form-attendance-player-id');

        if (!modal) return;
        if (titleEl) titleEl.innerHTML = `Pelaajan status: #${player.number} ${escapeHtml(player.name)}`;
        if (descEl) descEl.textContent = `Tapahtuma: ${curEvent.title} (${curEvent.date})`;
        if (reasonInput) reasonInput.value = curAtt.reason || '';
        if (playerIdInput) playerIdInput.value = player.id;

        const assignInfoEl = document.getElementById('player-attendance-modal-assignments');
        const unassignBtn = document.getElementById('btn-attendance-modal-unassign');

        const posKeys = ['MV', 'VP', 'OP', 'VH', 'KH', 'OH'];
        const assigns = [];
        const displayConfigs = lineupConfigs.filter(c => c.id !== 'custom' && c.id !== 'freeform' && c.type !== 'drawing_only');
        displayConfigs.forEach(c => {
            const lk = c.id;
            const curLineup = lineups[lk] || {};
            posKeys.forEach(pos => {
                if (curLineup[pos] === player.id) {
                    assigns.push(`${c.name.replace('Kenttä', 'K.')}: ${pos}`);
                }
                const pRes = getPosReserves(lk, pos);
                if (pRes && pRes.includes(player.id)) {
                    assigns.push(`${c.name.replace('Kenttä', 'K.')}: ↳${pos}`);
                }
            });
            const gRes = getGeneralReserves(lk);
            if (gRes && gRes.includes(player.id)) {
                assigns.push(`${c.name.replace('Kenttä', 'K.')}: 🪑VM`);
            }
        });

        if (assignInfoEl) {
            if (assigns.length > 0) {
                assignInfoEl.innerHTML = `<span style="color: #60a5fa; font-weight: 700;">${escapeHtml(assigns.join(', '))}</span>`;
            } else {
                assignInfoEl.innerHTML = `<span style="color: #eab308; font-weight: 600;">🟡 Ei kentällisessä</span>`;
            }
        }

        if (unassignBtn) {
            unassignBtn.style.display = assigns.length > 0 ? 'inline-flex' : 'none';
        }

        modal.classList.add('active');
    }

    function setPlayerAttendanceStatus(status) {
        if (!selectedPlayerForAttendance) return;
        const curEvent = teamEvents.find(e => e.id === activeEventId) || teamEvents[0];
        if (!curEvent) return;
        if (!curEvent.attendees) curEvent.attendees = {};

        const reasonInput = document.getElementById('form-attendance-reason');
        const reason = reasonInput ? reasonInput.value.trim() : '';

        curEvent.attendees[selectedPlayerForAttendance.id] = {
            status: status,
            reason: reason
        };

        saveState();
        renderLiveView();
        document.getElementById('player-attendance-modal')?.classList.remove('active');
        showToast(`Pelaajan #${selectedPlayerForAttendance.number} status: ${status.toUpperCase()} 👍`);
    }

    function openNimenhuutoConfigModal() {
        const modal = document.getElementById('nimenhuuto-config-modal');
        const team = teams.find(t => t.id === currentTeamId);
        const nhInput = document.getElementById('form-nimenhuuto-url');
        const mcInput = document.getElementById('form-myclub-url');

        if (nhInput) nhInput.value = (team && (team.nimenhuutoUrl || team.eventsUrl)) ? (team.nimenhuutoUrl || team.eventsUrl) : '';
        if (mcInput) mcInput.value = (team && team.myclubUrl) ? team.myclubUrl : '';
        const proxyInput = document.getElementById('form-custom-cors-proxy');
        if (proxyInput && Core) proxyInput.value = Core.getCustomCorsProxyUrl();
        if (modal) modal.classList.add('active');
    }

    function openImportPlayersModal() {
        const otherTeams = teams.filter(t => t.id !== currentTeamId);

        if (otherTeams.length === 0) {
            showToast('Ei muita joukkueita joista tuoda pelaajia. Luo ensin toinen joukkue! 🏑');
            return;
        }

        const importSourceTeamSelect = document.getElementById('import-source-team-select');
        if (importSourceTeamSelect) {
            importSourceTeamSelect.innerHTML = '';
            otherTeams.forEach(t => {
                const opt = document.createElement('option');
                opt.value = t.id;
                opt.textContent = t.name;
                importSourceTeamSelect.appendChild(opt);
            });
        }

        renderImportChecklist(otherTeams[0].id);
        document.getElementById('import-players-modal')?.classList.add('active');
    }

    function renderImportChecklist(sourceTeamId) {
        const importPlayerChecklist = document.getElementById('import-player-checklist');
        if (!importPlayerChecklist) return;
        importPlayerChecklist.innerHTML = '';
        const sourceRoster = loadRosterForTeam(sourceTeamId);

        if (sourceRoster.length === 0) {
            importPlayerChecklist.innerHTML = '<div style="color: var(--text-muted); padding: 1rem; text-align: center;">Tässä joukkueessa ei ole vielä pelaajia.</div>';
            return;
        }

        sourceRoster.forEach(player => {
            const item = document.createElement('label');
            item.className = 'import-player-item';
            const isAlready = roster.some(p => p.number === player.number && p.name === player.name);

            item.innerHTML = `
                <input type="checkbox" value="${player.id}" class="import-checkbox" ${isAlready ? 'disabled' : 'checked'}>
                <span class="import-p-num">#${player.number}</span>
                <span class="import-p-name">${escapeHtml(player.name)}</span>
                <span class="pos-badge">${getPosLabel(player.position)}</span>
                ${isAlready ? '<span style="font-size:0.7rem; color:var(--text-muted);">(On jo ringissä)</span>' : ''}
            `;
            importPlayerChecklist.appendChild(item);
        });
    }

    function openManageLineupsModal() {
        renderReorderList();
        document.getElementById('manage-lineups-modal')?.classList.add('active');
    }

    function renderReorderList() {
        const reorderLineupsList = document.getElementById('reorder-lineups-list');
        if (!reorderLineupsList) return;
        reorderLineupsList.innerHTML = '';

        // 1. SYSTEM PÄÄNÄKYMÄT (Yleisnäkymä & Live-osallistujat)
        const summaryRow = document.createElement('div');
        summaryRow.className = 'reorder-item-row is-system-view';
        summaryRow.innerHTML = `
            <div class="reorder-info">
                <span class="reorder-num">📊</span>
                <span class="reorder-name">Yleisnäkymä (Kaikki kentälliset)</span>
                <span class="system-view-badge">🔒 Päänäkymä</span>
            </div>
            <div class="reorder-actions">
                <button class="btn-xs btn-outline" data-action="open-system-tab" data-target="summary">Avaa ↗️</button>
            </div>
        `;
        reorderLineupsList.appendChild(summaryRow);

        const liveRow = document.createElement('div');
        liveRow.className = 'reorder-item-row is-system-view';
        liveRow.innerHTML = `
            <div class="reorder-info">
                <span class="reorder-num">🟢</span>
                <span class="reorder-name">Live-osallistujat (Nimenhuuto / myClub)</span>
                <span class="system-view-badge">🔒 Live-näkymä</span>
            </div>
            <div class="reorder-actions">
                <button class="btn-xs btn-outline" data-action="open-system-tab" data-target="live">Avaa ↗️</button>
            </div>
        `;
        reorderLineupsList.appendChild(liveRow);

        // 2. CUSTOM LINEUPS
        lineupConfigs.forEach((c, idx) => {
            const row = document.createElement('div');
            row.className = 'reorder-item-row';
            row.innerHTML = `
                <div class="reorder-info">
                    <span class="reorder-num">${idx + 1}.</span>
                    <span class="reorder-name">${escapeHtml(c.name)}</span>
                </div>
                <div class="reorder-actions">
                    <button class="btn-xs btn-outline" data-action="move-up" data-index="${idx}" ${idx === 0 ? 'disabled' : ''}>▲</button>
                    <button class="btn-xs btn-outline" data-action="move-down" data-index="${idx}" ${idx === lineupConfigs.length - 1 ? 'disabled' : ''}>▼</button>
                    <button class="btn-xs btn-outline" data-action="edit-config" data-id="${c.id}">✏️</button>
                    <button class="btn-xs btn-outline danger-text" data-action="delete-config" data-id="${c.id}">🗑️</button>
                </div>
            `;
            reorderLineupsList.appendChild(row);
        });

        reorderLineupsList.querySelectorAll('[data-action="open-system-tab"]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const target = e.currentTarget.dataset.target;
                closeModal();
                switchTab(target);
            });
        });
    }

    function openLineupConfigModal(lineupConfig = null) {
        const lineupConfigModalTitle = document.getElementById('lineup-config-modal-title');
        const formLineupId = document.getElementById('form-lineup-id');
        const formLineupName = document.getElementById('form-lineup-name');
        const lineupConfigForm = document.getElementById('lineup-config-form');

        if (lineupConfig) {
            if (lineupConfigModalTitle) lineupConfigModalTitle.textContent = 'Muokkaa kentällisen nimeä';
            if (formLineupId) formLineupId.value = lineupConfig.id;
            if (formLineupName) formLineupName.value = lineupConfig.name;
        } else {
            if (lineupConfigModalTitle) lineupConfigModalTitle.textContent = 'Uusi kentällinen';
            lineupConfigForm?.reset();
            if (formLineupId) formLineupId.value = '';
        }
        document.getElementById('lineup-config-modal')?.classList.add('active');
    }

    async function deleteLineupConfig(id) {
        if (id === 'summary' || id === 'live') {
            showToast('Päänäkymää ei voi poistaa. 🔒');
            return;
        }
        if (lineupConfigs.length <= 1) {
            showToast('Et voi poistaa ainoaa kentällistä.');
            return;
        }
        const c = lineupConfigs.find(item => item.id === id);
        if (!c) return;

        const ok = Core
            ? await Core.showAppConfirm({ title: 'Poista kentällinen', message: `Haluatko varmasti poistaa kentällisen '${c.name}'?`, confirmText: 'Poista', danger: true })
            : confirm(`Haluatko varmasti poistaa kentällisen '${c.name}'?`);
        if (ok) {
            lineupConfigs = lineupConfigs.filter(item => item.id !== id);
            delete lineups[id];
            delete lineupDrawings[id];
            delete lineupCourtPositions[id];
            delete lineupBalls[id];
            delete lineupCones[id];
            delete lineupOpponents[id];
            delete lineupPages[id];

            if (activeLineupKey === id) {
                activeLineupKey = lineupConfigs[0].id;
            }

            saveState();
            renderTabs();
            renderTacticalPageBadges();
            renderReorderList();
            if (activeLineupKey === 'summary') {
                renderSummaryView();
            } else if (activeLineupKey === 'live') {
                renderLiveView();
            } else {
                renderActiveLineupSlots();
                renderCourtBoards();
            }
            showToast(`Kentällinen '${c.name}' poistettu.`);
        }
    }

    function openSlotPickerModal(lineupKey, pos, isReserve = false) {
        selectedSlotTarget = { lineupKey, pos, isReserve };
        const isMv = pos === 'MV';
        const lineupName = getLineupName(lineupKey);
        const posTitle = (pos === 'general') ? 'Yleinen varamies' : (isReserve ? `Varamies (${pos})` : pos);

        const slotPickerTitle = document.getElementById('slot-picker-title');
        const slotPickerInfo = document.getElementById('slot-picker-info');
        const slotPickerPlayerList = document.getElementById('slot-picker-player-list');

        if (slotPickerTitle) slotPickerTitle.textContent = isReserve 
            ? `Valitse varamies: ${lineupName} - ${posTitle}` 
            : `Valitse pelaaja: ${lineupName} - ${posTitle}`;
        if (slotPickerInfo) slotPickerInfo.textContent = `Valitse pelaaja ringistä:`;

        const currentOccupantId = isReserve ? null : (lineups[lineupKey] || {})[pos];
        const currentReserves = isReserve ? (pos === 'general' ? getGeneralReserves(lineupKey) : getPosReserves(lineupKey, pos)) : [];

        const sortedRoster = [...roster].sort((a, b) => {
            if (isMv) {
                if (a.position === 'MV' && b.position !== 'MV') return -1;
                if (a.position !== 'MV' && b.position === 'MV') return 1;
            }
            return a.number - b.number;
        });

        if (slotPickerPlayerList) {
            slotPickerPlayerList.innerHTML = '';
            sortedRoster.forEach(player => {
                const item = document.createElement('div');
                const isAssignedToThis = isReserve ? currentReserves.includes(player.id) : (player.id === currentOccupantId);
                item.className = `slot-picker-item ${player.position === 'MV' ? 'is-mv' : 'is-field'} ${isAssignedToThis ? 'is-current' : ''}`;

                item.innerHTML = `
                    <div class="slot-picker-num">#${player.number}</div>
                    <div class="slot-picker-info">
                        <span class="slot-picker-name">${escapeHtml(player.name)}</span>
                        <span class="pos-badge">${getPosLabel(player.position)}</span>
                        ${player.isLoan ? '<span class="loan-pill-tiny">LAINA</span>' : ''}
                    </div>
                    ${isAssignedToThis ? '<span style="font-size:0.75rem; color:var(--accent-field);">✓ Valittu</span>' : ''}
                `;

                item.addEventListener('click', () => {
                    if (isReserve) {
                        if (pos === 'general') {
                            addGeneralReserve(lineupKey, player.id);
                        } else {
                            addPosReserve(lineupKey, pos, player.id);
                        }
                        showToast(`Pelaaja #${player.number} ${player.name} lisätty varamieheksi (${posTitle})! 🪑`);
                    } else {
                        assignPlayerToLineupSlot(lineupKey, pos, player.id);
                    }
                    saveState(true);
                    renderActiveLineupSlots();
                    if (activeLineupKey === 'summary') {
                        renderSummaryView();
                    } else if (activeLineupKey === 'live') {
                        renderLiveView();
                    }
                    closeModal();
                });

                slotPickerPlayerList.appendChild(item);
            });
        }

        document.getElementById('slot-picker-modal')?.classList.add('active');
    }

    function openAssignModal(player) {
        selectedPlayerForAssignment = player;
        const assignModalTitle = document.getElementById('assign-modal-title');
        const assignModalPlayerInfo = document.getElementById('assign-modal-player-info');
        const assignOptionsGrid = document.getElementById('assign-options-grid');

        if (assignModalTitle) assignModalTitle.textContent = 'Sijoita kentälliseen';
        if (assignModalPlayerInfo) {
            assignModalPlayerInfo.innerHTML = `
                <div class="assign-player-header-card">
                    <span class="assign-player-badge ${player.position === 'MV' ? 'badge-mv' : 'badge-field'}">#${player.number} ${escapeHtml(player.name)}</span>
                    <span class="assign-player-pos-hint">(${player.position})</span>
                </div>
                <div class="assign-legend-bar">
                    <span class="legend-item legend-active"><span class="legend-dot active-dot"></span> <strong>Sijoitettu tähän (valaistu)</strong></span>
                    <span class="legend-item legend-empty"><span class="legend-dot empty-dot"></span> Vapaa paikka</span>
                    <span class="legend-item legend-occ"><span class="legend-dot occ-dot"></span> Toinen pelaaja</span>
                </div>
            `;
        }

        if (assignOptionsGrid) {
            assignOptionsGrid.innerHTML = '';
            const displayConfigs = lineupConfigs.filter(c => c.id !== 'custom' && c.id !== 'freeform' && c.type !== 'drawing_only');

            displayConfigs.forEach(cConfig => {
                const lKey = cConfig.id;
                const lName = cConfig.name;
                const curLineup = lineups[lKey] || {};
                const isGeneralReserve = getGeneralReserves(lKey).includes(player.id);
                const is6v5 = (lKey === '6v5' || lKey.startsWith('6v5') || (cConfig.name && cConfig.name.includes('6v5')));
                const posKeys = is6v5 ? ['6P', 'VP', 'OP', 'VH', 'KH', 'OH'] : ['MV', 'VP', 'OP', 'VH', 'KH', 'OH'];

                const section = document.createElement('div');
                section.className = 'assign-lineup-section';

                const title = document.createElement('div');
                title.className = 'assign-lineup-title';
                title.innerHTML = `<span>${escapeHtml(lName)}</span>`;
                section.appendChild(title);

                const btnGrid = document.createElement('div');
                btnGrid.className = 'assign-buttons-grid';

                posKeys.forEach(pos => {
                    const occId = curLineup[pos];
                    const isOccupiedByThis = (occId === player.id);
                    const isOccupiedByOther = (occId && occId !== player.id);
                    const isPosReserve = getPosReserves(lKey, pos).includes(player.id);

                    const btn = document.createElement('button');
                    let statusClass = 'is-empty-slot';
                    let statusText = '+ Vapaa';

                    if (isOccupiedByThis) {
                        statusClass = 'is-assigned-current';
                        statusText = '✓ Sijoitettu tähän';
                    } else if (isOccupiedByOther) {
                        const otherPlayer = roster.find(p => p.id === occId);
                        statusClass = 'is-occupied-other';
                        statusText = otherPlayer ? `#${otherPlayer.number} ${otherPlayer.name}` : 'Varattu';
                    } else if (isPosReserve) {
                        statusClass = 'is-assigned-current';
                        statusText = '↳ Varamies';
                    }

                    btn.className = `assign-slot-btn ${statusClass}`;
                    btn.innerHTML = `
                        <span class="slot-pos-main">${pos}</span>
                        <span class="slot-status-glow">${statusText}</span>
                    `;

                    btn.addEventListener('click', () => {
                        if (isOccupiedByThis) {
                            lineups[lKey][pos] = '';
                            if (pos === '6P' && lineups[lKey]['VM']) lineups[lKey]['VM'] = '';
                            showToast(`Poistettu paikalta: ${lName} - ${pos} ✕`);
                        } else {
                            assignPlayerToLineupSlot(lKey, pos, player.id);
                        }
                        saveState(true);
                        renderRoster();
                        if (activeLineupKey === 'summary') {
                            renderSummaryView();
                        } else if (activeLineupKey === 'live') {
                            renderLiveView();
                        } else {
                            renderActiveLineupSlots();
                            renderCourtBoards();
                        }
                        closeModal();
                    });

                    btnGrid.appendChild(btn);
                });

                const vmBtn = document.createElement('button');
                vmBtn.className = `assign-slot-btn is-vm-slot ${isGeneralReserve ? 'is-assigned-current' : 'is-empty-slot'}`;
                vmBtn.innerHTML = `
                    <span class="slot-pos-main">🪑 VM</span>
                    <span class="slot-status-glow">${isGeneralReserve ? '✓ Varamies' : '+ Varamies'}</span>
                `;

                vmBtn.addEventListener('click', () => {
                    if (isGeneralReserve) {
                        removeGeneralReserve(lKey, player.id);
                        showToast(`Poistettu varamiehistä: ${lName} ✕`);
                    } else {
                        addGeneralReserve(lKey, player.id);
                        showToast(`Lisätty varamieheksi kentälliseen: ${lName}! 🪑`);
                    }
                    saveState(true);
                    renderRoster();
                    if (activeLineupKey === 'summary') {
                        renderSummaryView();
                    } else if (activeLineupKey === 'live') {
                        renderLiveView();
                    } else {
                        renderActiveLineupSlots();
                        renderCourtBoards();
                    }
                    closeModal();
                });

                btnGrid.appendChild(vmBtn);
                section.appendChild(btnGrid);
                assignOptionsGrid.appendChild(section);
            });
        }

        document.getElementById('assign-modal')?.classList.add('active');
    }

    function assignPlayerToLineupSlot(lineupKey, pos, playerId) {
        pushLineupUndoSnapshot();
        if (!lineups[lineupKey]) lineups[lineupKey] = createEmptyLineupSlots();
        lineups[lineupKey][pos] = playerId;
        if (pos === '6P') lineups[lineupKey]['VM'] = playerId;

        saveState(true);
        renderRoster();
        if (activeLineupKey === 'summary') {
            renderSummaryView();
        } else if (activeLineupKey === 'live') {
            renderLiveView();
        } else {
            renderActiveLineupSlots();
            renderCourtBoards();
        }
        showToast(`Pelaaja sijoitettu: ${getLineupName(lineupKey)} - ${pos} 👍`);
    }

    function updatePositionPillsSelection(posList) {
        const container = document.getElementById('form-position-pills');
        if (!container) return;
        const normalized = (posList || []).map(p => String(p).trim().toUpperCase());
        container.querySelectorAll('.pos-select-pill').forEach(btn => {
            const p = (btn.dataset.pos || '').toUpperCase();
            if (normalized.includes(p)) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
        const hiddenPosInput = document.getElementById('form-position');
        if (hiddenPosInput) hiddenPosInput.value = normalized.join(', ');
    }

    function setPlayerPhotoPreview(dataUrl) {
        const photoDataInput = document.getElementById('form-photo-data');
        const photoImg = document.getElementById('form-photo-img');
        const placeholder = document.getElementById('form-photo-placeholder');
        const removeBtn = document.getElementById('btn-remove-photo');

        if (photoDataInput) photoDataInput.value = dataUrl || '';

        if (dataUrl) {
            if (photoImg) {
                photoImg.src = dataUrl;
                photoImg.style.display = 'block';
            }
            if (placeholder) placeholder.style.display = 'none';
            if (removeBtn) removeBtn.style.display = 'inline-block';
        } else {
            if (photoImg) {
                photoImg.src = '';
                photoImg.style.display = 'none';
            }
            if (placeholder) placeholder.style.display = 'block';
            if (removeBtn) removeBtn.style.display = 'none';
        }
    }

    function openModal(editPlayer = null) {
        if (!currentTeamId || !teams || teams.length === 0) {
            showToast('Luo ensin joukkue tai liity jaettuun joukkueeseen.');
            return;
        }
        const modalTitle = document.getElementById('modal-title');
        const formPlayerId = document.getElementById('form-player-id');
        const formName = document.getElementById('form-name');
        const formNumber = document.getElementById('form-number');
        const formIsLoan = document.getElementById('form-is-loan');
        const formNotes = document.getElementById('form-notes');
        const playerForm = document.getElementById('player-form');
        const photoFileInput = document.getElementById('form-photo-input');
        if (photoFileInput) photoFileInput.value = '';

        let selectedPositions = ['H'];

        if (editPlayer) {
            if (modalTitle) modalTitle.textContent = 'Muokkaa pelaajaa';
            if (formPlayerId) formPlayerId.value = editPlayer.id;
            if (formName) formName.value = editPlayer.name;
            if (formNumber) formNumber.value = editPlayer.number;
            if (formIsLoan) formIsLoan.checked = editPlayer.isLoan;
            if (formNotes) formNotes.value = editPlayer.notes || '';
            selectedPositions = getPlayerPositions(editPlayer);
            setPlayerPhotoPreview(editPlayer.photo || '');
        } else {
            if (modalTitle) modalTitle.textContent = 'Lisää uusi pelaaja / Laina';
            playerForm?.reset();
            if (formPlayerId) formPlayerId.value = '';
            if (formIsLoan) formIsLoan.checked = false;
            selectedPositions = ['H'];
            setPlayerPhotoPreview('');
        }

        updatePositionPillsSelection(selectedPositions);
        document.getElementById('player-modal')?.classList.add('active');
    }

    function closeModal() {
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
    }

    async function deletePlayer(id) {
        const ok = Core
            ? await Core.showAppConfirm({ title: 'Poista pelaaja', message: 'Haluatko varmasti poistaa pelaajan ringistä ja kaikista kentällisistä?', confirmText: 'Poista', danger: true })
            : confirm('Haluatko varmasti poistaa pelaajan ringistä?');
        if (!ok) return;
        lastLocalMutationAt = Date.now();
        addDeletedPlayerId(id, currentTeamId);
        roster = roster.filter(p => p.id !== id);
        
        Object.keys(lineups).forEach(lk => {
            Object.keys(lineups[lk] || {}).forEach(pos => {
                if (lineups[lk][pos] === id) lineups[lk][pos] = '';
            });
        });

        // Remove from reserves as well
        if (lineupReserves) {
            Object.keys(lineupReserves).forEach(k => {
                if (Array.isArray(lineupReserves[k])) {
                    lineupReserves[k] = lineupReserves[k].filter(pid => pid !== id);
                } else if (lineupReserves[k] && typeof lineupReserves[k] === 'object') {
                    Object.keys(lineupReserves[k]).forEach(subPos => {
                        if (Array.isArray(lineupReserves[k][subPos])) {
                            lineupReserves[k][subPos] = lineupReserves[k][subPos].filter(pid => pid !== id);
                        }
                    });
                }
            });
        }

        // Remove from event attendees
        if (teamEvents && Array.isArray(teamEvents)) {
            teamEvents.forEach(evt => {
                if (evt && evt.attendees && evt.attendees[id]) {
                    delete evt.attendees[id];
                }
            });
        }

        // Purge from stored defaultLineups & eventLineups too
        if (currentTeamId) {
            try {
                const defL = loadFromStorage(`salibandy_default_lineups_${currentTeamId}`, null);
                if (defL && typeof defL === 'object') {
                    Object.keys(defL).forEach(lk => {
                        Object.keys(defL[lk] || {}).forEach(pos => { if (defL[lk][pos] === id) defL[lk][pos] = ''; });
                    });
                    localStorage.setItem(`salibandy_default_lineups_${currentTeamId}`, JSON.stringify(defL));
                }
                const evL = loadFromStorage(`salibandy_event_lineups_${currentTeamId}`, null);
                if (evL && typeof evL === 'object') {
                    Object.keys(evL).forEach(eid => {
                        Object.keys(evL[eid] || {}).forEach(lk => {
                            Object.keys(evL[eid][lk] || {}).forEach(pos => { if (evL[eid][lk][pos] === id) evL[eid][lk][pos] = ''; });
                        });
                    });
                    localStorage.setItem(`salibandy_event_lineups_${currentTeamId}`, JSON.stringify(evL));
                }
            } catch(e) {}
        }

        saveState(true);
        updateRosterCounters();
        renderRoster();
        if (activeLineupKey === 'summary') {
            renderSummaryView();
        } else if (activeLineupKey === 'live') {
            renderLiveView();
        } else {
            renderActiveLineupSlots();
            renderCourtBoards();
        }
        showToast('Pelaaja poistettu.');
    }

    function generateLineupsExportText(specificLineupKey = null) {
        const curTeam = teams.find(t => t.id === currentTeamId);
        const teamName = curTeam ? curTeam.name : 'Joukkue';
        let text = `🏑 ${teamName.toUpperCase()} - KENTÄLLISET\n`;

        if (curTeam && curTeam.matchInfo) {
            const m = curTeam.matchInfo;
            if (m.opponent) text += `⚔️ Ottelu: ${m.opponent}\n`;
            if (m.time) text += `📅 Aika: ${m.time}\n`;
            if (m.meta) text += `🏟️ Paikka/Sarja: ${m.meta}\n`;
        }
        text += `\n`;

        const targetConfigs = specificLineupKey 
            ? lineupConfigs.filter(c => c.id === specificLineupKey)
            : lineupConfigs.filter(c => c.id !== 'custom' && c.id !== 'freeform' && c.type !== 'drawing_only');

        let totalFound = 0;
        targetConfigs.forEach(cConfig => {
            const key = cConfig.id;
            const name = cConfig.name;
            const lineup = lineups[key] || {};
            const posOrder = ['MV', 'VP', 'OP', 'VH', 'KH', 'OH'];
            const hasPlayers = Object.values(lineup).some(val => val !== '');
            const posResAny = posOrder.some(pos => {
                const r = getPosReserves(key, pos);
                return r && r.length > 0;
            });
            const genRes = getGeneralReserves(key) || [];

            if (hasPlayers || posResAny || genRes.length > 0) {
                totalFound++;
                text += `📌 ${name.toUpperCase()}:\n`;
                posOrder.forEach(pos => {
                    const pid = lineup[pos];
                    const player = roster.find(p => p.id === pid);
                    const icon = pos === 'MV' ? '🟢' : '🔵';
                    if (player) {
                        text += `  ${icon} ${pos}: #${player.number} ${player.name}${player.isLoan ? ' (LAINA)' : ''}\n`;
                    }
                    const posRes = getPosReserves(key, pos);
                    if (posRes && posRes.length > 0) {
                        posRes.forEach(rId => {
                            const rPlayer = roster.find(p => p.id === rId);
                            if (rPlayer) {
                                text += `     ↳ 🪑 Varamies (${pos}): #${rPlayer.number} ${rPlayer.name}${rPlayer.isLoan ? ' (LAINA)' : ''}\n`;
                            }
                        });
                    }
                });

                if (genRes.length > 0) {
                    text += `  🪑 VAIHTOPENKKI / VARAMIEHET:\n`;
                    genRes.forEach(rId => {
                        const rPlayer = roster.find(p => p.id === rId);
                        if (rPlayer) {
                            text += `     • #${rPlayer.number} ${rPlayer.name}${rPlayer.isLoan ? ' (LAINA)' : ''}\n`;
                        }
                    });
                }
                text += `\n`;
            }
        });

        if (totalFound === 0) {
            text += `(Ei vielä sijoitettuja pelaajia kentällisissä)\n`;
        }

        return text.trim();
    }

    function openExportTextModal(specificLineupKey = null) {
        const text = generateLineupsExportText(specificLineupKey);
        const textarea = document.getElementById('export-modal-textarea');
        const titleEl = document.getElementById('export-modal-title');
        
        if (textarea) {
            textarea.value = text;
        }

        if (titleEl) {
            if (specificLineupKey) {
                const config = lineupConfigs.find(c => c.id === specificLineupKey);
                titleEl.textContent = `📋 ${config ? config.name : 'Kentällinen'} tekstinä (Esikatselu)`;
            } else {
                titleEl.textContent = `📋 Kaikki kentälliset tekstinä (Esikatselu)`;
            }
        }

        document.getElementById('export-modal')?.classList.add('active');
    }

    function exportLineupsToClipboard(specificLineupKey = null) {
        openExportTextModal(specificLineupKey);
    }

    // ==========================================
    // TEAM CUSTOMIZATION & BRANDING (v37.0)
    // ==========================================
    let tempTeamLogo = null;
    let tempPrimaryColor = '#2563eb';
    let tempMvColor = '#10b981';
    let tempTokenStyle = 'circle';
    let tempRinkColor = 'black';

    function openTeamCustomizeModal() {
        const curTeam = teams.find(t => t.id === currentTeamId);
        if (!curTeam) return;

        tempTeamLogo = curTeam.logo || '🏑';
        tempPrimaryColor = curTeam.primaryColor || '#2563eb';
        tempMvColor = curTeam.mvColor || '#10b981';
        tempTokenStyle = curTeam.tokenStyle || 'circle';
        tempRinkColor = curTeam.rinkColor || 'black';

        updateLogoPreviewDisplay();

        const primaryInput = document.getElementById('cust-primary-color');
        const primaryText = document.getElementById('cust-primary-color-text');
        if (primaryInput) primaryInput.value = tempPrimaryColor;
        if (primaryText) primaryText.textContent = tempPrimaryColor;

        const mvInput = document.getElementById('cust-mv-color');
        const mvText = document.getElementById('cust-mv-color-text');
        if (mvInput) mvInput.value = tempMvColor;
        if (mvText) mvText.textContent = tempMvColor;

        const arenaInput = document.getElementById('cust-arena-name');
        if (arenaInput) arenaInput.value = curTeam.arenaName || '';

        const courtLogoCheck = document.getElementById('cust-show-court-logo');
        if (courtLogoCheck) courtLogoCheck.checked = (curTeam.showCourtLogo !== false);

        document.querySelectorAll('.token-style-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.style === tempTokenStyle);
        });

        document.querySelectorAll('.rink-style-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.rink === tempRinkColor);
        });

        document.getElementById('team-customize-modal')?.classList.add('active');
    }

    function updateLogoPreviewDisplay() {
        const previewEl = document.getElementById('cust-logo-preview');
        if (!previewEl) return;
        if (!tempTeamLogo) {
            previewEl.innerHTML = '🏑';
            return;
        }
        if (isImageLogo(tempTeamLogo)) {
            previewEl.innerHTML = `<img src="${escapeHtml(tempTeamLogo)}" style="max-width:100%;max-height:100%;object-fit:contain;" alt="Logo preview">`;
        } else {
            previewEl.innerHTML = escapeHtml(tempTeamLogo);
        }
    }

    function saveTeamCustomize() {
        const curTeam = teams.find(t => t.id === currentTeamId);
        if (!curTeam) return;

        curTeam.logo = tempTeamLogo;
        curTeam.photo = tempTeamLogo;
        curTeam.primaryColor = tempPrimaryColor;
        curTeam.mvColor = tempMvColor;
        curTeam.tokenStyle = tempTokenStyle;
        curTeam.rinkColor = tempRinkColor;

        const arenaInput = document.getElementById('cust-arena-name');
        if (arenaInput) curTeam.arenaName = arenaInput.value.trim();

        const courtLogoCheck = document.getElementById('cust-show-court-logo');
        if (courtLogoCheck) curTeam.showCourtLogo = courtLogoCheck.checked;

        if (!curTeam.shareId) {
            curTeam.shareId = getShareIdForCurrentTeam();
        }

        saveState();

        // Immediately push to cloud so all connected devices update their logo live!
        if (curTeam.shareId) {
            pushSharedTeamToCloud(curTeam.shareId, curTeam);
        }

        applyThemeAndSettings();
        renderCourtBoards();
        renderActiveLineupSlots();
        if (activeLineupKey === 'summary') renderSummaryView();

        document.getElementById('team-customize-modal')?.classList.remove('active');
        showToast('Joukkueen ilme & kuva tallennettu ja synkronoitu! 🎉');
    }

    // ==========================================
    // MATCH & EVENT INFO BANNER (v37.0)
    // ==========================================
    function openMatchModal() {
        const curTeam = teams.find(t => t.id === currentTeamId);
        const mInfo = (curTeam && curTeam.matchInfo) ? curTeam.matchInfo : {};

        const oppInput = document.getElementById('match-input-opponent');
        const timeInput = document.getElementById('match-input-time');
        const metaInput = document.getElementById('match-input-meta');
        const showCheck = document.getElementById('match-input-show-banner');

        if (oppInput) oppInput.value = mInfo.opponent || '';
        if (timeInput) timeInput.value = mInfo.time || '';
        if (metaInput) metaInput.value = mInfo.meta || (curTeam?.arenaName ? curTeam.arenaName : '');
        if (showCheck) showCheck.checked = (mInfo.showBanner !== false);

        document.getElementById('match-info-modal')?.classList.add('active');
    }

    function saveMatchInfo(e) {
        if (e) e.preventDefault();
        const curTeam = teams.find(t => t.id === currentTeamId);
        if (!curTeam) return;

        const oppInput = document.getElementById('match-input-opponent');
        const timeInput = document.getElementById('match-input-time');
        const metaInput = document.getElementById('match-input-meta');
        const showCheck = document.getElementById('match-input-show-banner');

        curTeam.matchInfo = {
            opponent: oppInput ? oppInput.value.trim() : '',
            time: timeInput ? timeInput.value.trim() : '',
            meta: metaInput ? metaInput.value.trim() : '',
            showBanner: showCheck ? showCheck.checked : true
        };

        saveState();
        applyThemeAndSettings();
        document.getElementById('match-info-modal')?.classList.remove('active');
        showToast('Peli-info tallennettu! 🏆');
    }

    function clearMatchInfo() {
        const curTeam = teams.find(t => t.id === currentTeamId);
        if (curTeam) {
            curTeam.matchInfo = { opponent: '', time: '', meta: '', showBanner: false };
            saveState();
            applyThemeAndSettings();
            document.getElementById('match-info-modal')?.classList.remove('active');
            showToast('Peli-info tyhjennetty.');
        }
    }

    // ==========================================
    // TACTICAL PRESETS (v37.0)
    // ==========================================
    let targetCourtIdForPreset = null;

    function openTacticalPresetsModal(courtId) {
        targetCourtIdForPreset = courtId;
        document.getElementById('tactical-presets-modal')?.classList.add('active');
    }

    function applyTacticalPreset(courtId, presetType) {
        if (!courtId) courtId = targetCourtIdForPreset;
        const courtKey = getCourtKey(courtId);
        const page = getCurrentPage();
        const court = page.courts.find(c => c.id === courtId);
        if (!court) return;

        // Clear existing drawings for this court
        lineupDrawings[courtKey] = [];
        if (!lineupCourtPositions) lineupCourtPositions = {};

        if (presetType === '2-2-1') {
            court.title = '2-2-1 Korkea Karvaus';
            court.description = `2-2-1 Korkea Karvaus:\n• Kärkipelaajat (VH & OH) antavat aktiivisen paineen ja ohjaavat vastustajan avauksen laitaan.\n• Sentteri (KH) peittää keskustan syöttölinjat.\n• Puolustajat (VP & OP) katkovat rännikiekot ja puolustavat eteenpäin.`;
            
            lineupCourtPositions[`${courtKey}_MV_${orientationMode}`] = { x: 12, y: 50 };
            lineupCourtPositions[`${courtKey}_VP_${orientationMode}`] = { x: 34, y: 30 };
            lineupCourtPositions[`${courtKey}_OP_${orientationMode}`] = { x: 34, y: 70 };
            lineupCourtPositions[`${courtKey}_KH_${orientationMode}`] = { x: 55, y: 50 };
            lineupCourtPositions[`${courtKey}_VH_${orientationMode}`] = { x: 74, y: 24 };
            lineupCourtPositions[`${courtKey}_OH_${orientationMode}`] = { x: 74, y: 76 };

            // Add pressing run arrows
            lineupDrawings[courtKey].push({
                id: 'preset_run_1',
                type: 'run',
                stepNum: 1,
                color: '#38bdf8',
                pointsPct: [{ x: 74, y: 24 }, { x: 86, y: 20 }]
            });
            lineupDrawings[courtKey].push({
                id: 'preset_run_2',
                type: 'run',
                stepNum: 2,
                color: '#38bdf8',
                pointsPct: [{ x: 74, y: 76 }, { x: 86, y: 80 }]
            });
        } 
        else if (presetType === '2-1-2') {
            court.title = '2-1-2 Noppavitonen / Trappi';
            court.description = `2-1-2 Noppavitonen / Keskialueen Trappi:\n• Klassinen 5-nopparyhmitys. Annetaan vastustajan pakkien syötellä rauhassa.\n• Kun pallo pelataan puolenkentän yli, koko viisikko iskee samanaikaisesti syöttösuuntiin kiinni.\n• Tavoitteena nopea riisto ja suora vastaisku.`;

            lineupCourtPositions[`${courtKey}_MV_${orientationMode}`] = { x: 12, y: 50 };
            lineupCourtPositions[`${courtKey}_VP_${orientationMode}`] = { x: 30, y: 30 };
            lineupCourtPositions[`${courtKey}_OP_${orientationMode}`] = { x: 30, y: 70 };
            lineupCourtPositions[`${courtKey}_KH_${orientationMode}`] = { x: 50, y: 50 };
            lineupCourtPositions[`${courtKey}_VH_${orientationMode}`] = { x: 65, y: 25 };
            lineupCourtPositions[`${courtKey}_OH_${orientationMode}`] = { x: 65, y: 75 };

            lineupDrawings[courtKey].push({
                id: 'preset_rect_1',
                type: 'rect',
                x: 40,
                y: 18,
                w: 22,
                h: 64
            });
        }
        else if (presetType === '1-2-2') {
            court.title = '1-2-2 Puolustusblokki';
            court.description = `1-2-2 Matalampi Puolustusblokki:\n• Sentteri/kärki ohjaa hyökkäystä laitaan.\n• Laiturit (VH & OH) ja pakit (VP & OP) muodostavat kaksi tiivistä linjaa.\n• Keskusta pidetään täysin tukossa ja peitetään vedot sektorista.`;

            lineupCourtPositions[`${courtKey}_MV_${orientationMode}`] = { x: 12, y: 50 };
            lineupCourtPositions[`${courtKey}_VP_${orientationMode}`] = { x: 26, y: 34 };
            lineupCourtPositions[`${courtKey}_OP_${orientationMode}`] = { x: 26, y: 66 };
            lineupCourtPositions[`${courtKey}_VH_${orientationMode}`] = { x: 44, y: 26 };
            lineupCourtPositions[`${courtKey}_OH_${orientationMode}`] = { x: 44, y: 74 };
            lineupCourtPositions[`${courtKey}_KH_${orientationMode}`] = { x: 62, y: 50 };
        }
        else if (presetType === 'corner-freekick') {
            court.title = 'Kulmavapari & Suora Veto';
            court.description = `Hyökkäyspään Kulmavapari:\n1. Pallo kulmasta (VH) nopealla maanuoliaisella suoraan keskelle slottiin (KH).\n2. KH vetää suoraan syötöstä (one-timer) takayläkulmaan.\n3. OH tekee kovan maskin vastustajan maalivahdille ja siivoaa reboundin.`;

            lineupCourtPositions[`${courtKey}_MV_${orientationMode}`] = { x: 12, y: 50 };
            lineupCourtPositions[`${courtKey}_VH_${orientationMode}`] = { x: 88, y: 16 };
            lineupCourtPositions[`${courtKey}_KH_${orientationMode}`] = { x: 70, y: 46 };
            lineupCourtPositions[`${courtKey}_OH_${orientationMode}`] = { x: 85, y: 50 };
            lineupCourtPositions[`${courtKey}_OP_${orientationMode}`] = { x: 58, y: 70 };
            lineupCourtPositions[`${courtKey}_VP_${orientationMode}`] = { x: 52, y: 28 };

            // Ball at corner
            lineupBalls[courtKey] = [{ id: 'b_corner_' + Date.now(), x: 89, y: 16 }];

            // Pass from corner to slot (Step 1)
            lineupDrawings[courtKey].push({
                id: 'preset_pass_1',
                type: 'pass',
                stepNum: 1,
                color: '#eab308',
                pointsPct: [{ x: 88, y: 16 }, { x: 71, y: 46 }]
            });
            // Shot from slot to net (Step 2)
            lineupDrawings[courtKey].push({
                id: 'preset_shot_2',
                type: 'shot',
                stepNum: 2,
                color: '#ec4899',
                pointsPct: [{ x: 70, y: 46 }, { x: 88, y: 49 }]
            });
        }
        else if (presetType === 'powerplay') {
            court.title = '5v4 Ylivoimakuvio (Sateenvarjo & Siivet)';
            court.description = `5v4 Ylivoimakuvio (Sateenvarjo & Siivet):\n• Nopea pallonliike vasemman ja oikean siiven sekä viivamiesten välillä.\n• Etsitään poikkisyöttöä takatolpalle tai viivalta laukausta slottiohjauksella.\n• Keskipelaaja (KH) valmiina ohjauksiin ja irtopalloihin.`;

            lineupCourtPositions[`${courtKey}_MV_${orientationMode}`] = { x: 12, y: 50 };
            lineupCourtPositions[`${courtKey}_VP_${orientationMode}`] = { x: 50, y: 28 };
            lineupCourtPositions[`${courtKey}_OP_${orientationMode}`] = { x: 50, y: 72 };
            lineupCourtPositions[`${courtKey}_VH_${orientationMode}`] = { x: 76, y: 18 };
            lineupCourtPositions[`${courtKey}_OH_${orientationMode}`] = { x: 76, y: 82 };
            lineupCourtPositions[`${courtKey}_KH_${orientationMode}`] = { x: 68, y: 50 };

            // Ball with left wing
            lineupBalls[courtKey] = [{ id: 'b_pp_' + Date.now(), x: 77, y: 18 }];

            // Pass arrows (Steps 1, 2, 3)
            lineupDrawings[courtKey].push({
                id: 'preset_pp_1',
                type: 'pass',
                stepNum: 1,
                color: '#eab308',
                pointsPct: [{ x: 76, y: 18 }, { x: 51, y: 28 }]
            });
            lineupDrawings[courtKey].push({
                id: 'preset_pp_2',
                type: 'pass',
                stepNum: 2,
                color: '#eab308',
                pointsPct: [{ x: 50, y: 28 }, { x: 50, y: 72 }]
            });
            lineupDrawings[courtKey].push({
                id: 'preset_pp_3',
                type: 'pass',
                stepNum: 3,
                color: '#eab308',
                pointsPct: [{ x: 50, y: 72 }, { x: 76, y: 82 }]
            });
        }

        saveState();
        renderCourtBoards();
        document.getElementById('tactical-presets-modal')?.classList.remove('active');
        showToast(`Kuvio asetettu: ${court.title}! ✨`);
    }

    // ==========================================
    // EXPORT COURT TO PNG IMAGE (v37.0)
    // ==========================================
    function exportCourtToPng(courtId) {
        const page = getCurrentPage();
        const court = page.courts.find(c => c.id === courtId);
        if (!court) return;

        const courtKey = getCourtKey(courtId);
        const curTeam = teams.find(t => t.id === currentTeamId) || {};
        const lineup = lineups[activeLineupKey] || {};
        const drawings = lineupDrawings[courtKey] || lineupDrawings[activeLineupKey] || [];
        const balls = lineupBalls[courtKey] || lineupBalls[activeLineupKey] || [];
        const cones = lineupCones[courtKey] || lineupCones[activeLineupKey] || [];
        const opponents = lineupOpponents[courtKey] || lineupOpponents[activeLineupKey] || [];
        const extraPlayers = lineupExtraPlayers[courtKey] || lineupExtraPlayers[activeLineupKey] || [];
        const textNotes = lineupTextNotes[courtKey] || lineupTextNotes[activeLineupKey] || [];
        const isGridPaper = (lineupGridPaper[courtKey] !== undefined) 
            ? !!lineupGridPaper[courtKey] 
            : (activeLineupKey === 'freeform');

        // Create high-res export canvas
        const isVert = orientationMode === 'vertical';
        const exportCanvas = document.createElement('canvas');
        const width = isVert ? 1100 : 1600;
        const height = isVert ? 1600 : 1000;
        exportCanvas.width = width;
        exportCanvas.height = height;
        const ctx = exportCanvas.getContext('2d');

        // 1. Overall Dark Background
        ctx.fillStyle = '#080c14';
        ctx.fillRect(0, 0, width, height);

        // 2. Top Header Bar
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, width, 80);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 80);
        ctx.lineTo(width, 80);
        ctx.stroke();

        // Team Title & Lineup
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 24px "Outfit", sans-serif';
        const teamName = (curTeam.name || 'Salibandy').toUpperCase();
        const lineupTitle = `${teamName} • ${getLineupName(activeLineupKey)} - ${court.title || 'Taktiikkakuva'}`;
        ctx.fillText(`🏑 ${lineupTitle}`, 30, 50);

        // Match Info in Header
        if (curTeam.matchInfo && (curTeam.matchInfo.opponent || curTeam.matchInfo.time)) {
            ctx.fillStyle = '#f59e0b';
            ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
            const mText = `⚔️ ${curTeam.matchInfo.opponent || ''} ${curTeam.matchInfo.time ? '• ' + curTeam.matchInfo.time : ''}`;
            const mWidth = ctx.measureText(mText).width;
            ctx.fillText(mText, width - mWidth - 30, 50);
        }

        // 3. Court Area Dimensions
        const courtX = 40;
        const courtY = 100;
        const courtW = width - 80;
        const courtH = height - 200;

        // Court Surface Color
        let floorColor = '#1e3a8a'; // classic blue
        if (courtColor === 'graphite') floorColor = '#1e293b';
        if (courtColor === 'wood') floorColor = '#78350f';
        if (courtColor === 'green') floorColor = '#064e3b';
        if (isGridPaper) floorColor = '#131b2e';

        ctx.fillStyle = floorColor;
        ctx.beginPath();
        ctx.roundRect(courtX, courtY, courtW, courtH, 24);
        ctx.fill();

        // Rink Board
        ctx.strokeStyle = (curTeam.rinkColor === 'white') ? '#f8fafc' : '#020617';
        ctx.lineWidth = 10;
        ctx.stroke();

        // Grid pattern if gridpaper
        if (isGridPaper) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.lineWidth = 1;
            for (let x = courtX; x <= courtX + courtW; x += 30) {
                ctx.beginPath();
                ctx.moveTo(x, courtY);
                ctx.lineTo(x, courtY + courtH);
                ctx.stroke();
            }
            for (let y = courtY; y <= courtY + courtH; y += 30) {
                ctx.beginPath();
                ctx.moveTo(courtX, y);
                ctx.lineTo(courtX + courtW, y);
                ctx.stroke();
            }
        } else {
            // Court Lines (White)
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
            ctx.lineWidth = 3;

            if (isVert) {
                // Center Line (Horizontal in vertical mode)
                ctx.beginPath();
                ctx.moveTo(courtX, courtY + courtH / 2);
                ctx.lineTo(courtX + courtW, courtY + courtH / 2);
                ctx.stroke();

                // Center Circle & Spot
                ctx.beginPath();
                ctx.arc(courtX + courtW / 2, courtY + courtH / 2, 70, 0, Math.PI * 2);
                ctx.stroke();

                ctx.fillStyle = '#ec4899';
                ctx.beginPath();
                ctx.arc(courtX + courtW / 2, courtY + courtH / 2, 8, 0, Math.PI * 2);
                ctx.fill();

                // Goal Areas Top & Bottom
                const goalW = 160;
                const goalH = 100;
                // Top Goal
                ctx.strokeRect(courtX + courtW / 2 - goalW / 2, courtY + 70, goalW, goalH);
                ctx.fillStyle = '#dc2626';
                ctx.fillRect(courtX + courtW / 2 - 36, courtY + 90, 72, 24);

                // Bottom Goal
                ctx.strokeRect(courtX + courtW / 2 - goalW / 2, courtY + courtH - 70 - goalH, goalW, goalH);
                ctx.fillRect(courtX + courtW / 2 - 36, courtY + courtH - 90 - 24, 72, 24);
            } else {
                // Center Line
                ctx.beginPath();
                ctx.moveTo(courtX + courtW / 2, courtY);
                ctx.lineTo(courtX + courtW / 2, courtY + courtH);
                ctx.stroke();

                // Center Circle & Spot
                ctx.beginPath();
                ctx.arc(courtX + courtW / 2, courtY + courtH / 2, 70, 0, Math.PI * 2);
                ctx.stroke();

                ctx.fillStyle = '#ec4899';
                ctx.beginPath();
                ctx.arc(courtX + courtW / 2, courtY + courtH / 2, 8, 0, Math.PI * 2);
                ctx.fill();

                // Goal Areas Left & Right
                const goalW = 120;
                const goalH = 160;
                // Left Goal
                ctx.strokeRect(courtX + 80, courtY + courtH / 2 - goalH / 2, goalW, goalH);
                ctx.fillStyle = '#dc2626';
                ctx.fillRect(courtX + 110, courtY + courtH / 2 - 36, 24, 72);

                // Right Goal
                ctx.strokeRect(courtX + courtW - 80 - goalW, courtY + courtH / 2 - goalH / 2, goalW, goalH);
                ctx.fillRect(courtX + courtW - 110 - 24, courtY + courtH / 2 - 36, 24, 72);
            }
        }

        // Center Watermark / Logo
        if (curTeam.showCourtLogo !== false && curTeam.logo) {
            if (isImageLogo(curTeam.logo)) {
                const courtImg = getCourtCachedImage(curTeam.logo);
                if (courtImg && courtImg.complete && courtImg.naturalWidth > 0) {
                    ctx.save();
                    ctx.globalAlpha = 0.22;
                    const imgSize = 140;
                    ctx.drawImage(courtImg, courtX + (courtW - imgSize) / 2, courtY + (courtH - imgSize) / 2, imgSize, imgSize);
                    ctx.restore();
                }
            } else {
                ctx.save();
                ctx.globalAlpha = 0.22;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.font = '110px sans-serif';
                ctx.fillText(curTeam.logo, courtX + courtW / 2, courtY + courtH / 2);
                ctx.restore();
            }
        }

        // Arena Name in Corner
        if (curTeam.arenaName) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.font = 'bold 16px "Outfit", sans-serif';
            ctx.textAlign = 'right';
            ctx.fillText(curTeam.arenaName.toUpperCase(), courtX + courtW - 20, courtY + courtH - 20);
        }

        // Draw Drawings (Passes, Runs, Shots, Areas)
        drawings.forEach(d => {
            if (d.type === 'rect') {
                const rx = courtX + (d.x / 100) * courtW;
                const ry = courtY + (d.y / 100) * courtH;
                const rw = (d.w / 100) * courtW;
                const rh = (d.h / 100) * courtH;
                ctx.fillStyle = 'rgba(59, 130, 246, 0.22)';
                ctx.fillRect(rx, ry, rw, rh);
                ctx.strokeStyle = '#60a5fa';
                ctx.lineWidth = 3;
                ctx.strokeRect(rx, ry, rw, rh);
            } else if (d.pointsPct && d.pointsPct.length >= 2) {
                const pts = d.pointsPct.map(p => ({
                    x: courtX + (p.x / 100) * courtW,
                    y: courtY + (p.y / 100) * courtH
                }));
                const start = pts[0];
                const end = pts[pts.length - 1];

                ctx.save();
                if (d.type === 'pass') {
                    ctx.strokeStyle = d.color || '#eab308';
                    ctx.lineWidth = 4.5;
                    ctx.setLineDash([12, 8]);
                    ctx.beginPath();
                    ctx.moveTo(start.x, start.y);
                    ctx.lineTo(end.x, end.y);
                    ctx.stroke();

                    const angle = Math.atan2(end.y - start.y, end.x - start.x);
                    ctx.setLineDash([]);
                    ctx.fillStyle = d.color || '#eab308';
                    ctx.beginPath();
                    ctx.moveTo(end.x, end.y);
                    ctx.lineTo(end.x - 18 * Math.cos(angle - Math.PI / 5), end.y - 18 * Math.sin(angle - Math.PI / 5));
                    ctx.lineTo(end.x - 18 * Math.cos(angle + Math.PI / 5), end.y - 18 * Math.sin(angle + Math.PI / 5));
                    ctx.closePath();
                    ctx.fill();
                } else if (d.type === 'shot') {
                    ctx.strokeStyle = d.color || '#ec4899';
                    ctx.lineWidth = 5.5;
                    ctx.setLineDash([12, 6]);
                    ctx.beginPath();
                    ctx.moveTo(start.x, start.y);
                    ctx.lineTo(end.x, end.y);
                    ctx.stroke();

                    const angle = Math.atan2(end.y - start.y, end.x - start.x);
                    ctx.setLineDash([]);
                    ctx.fillStyle = d.color || '#ec4899';
                    ctx.beginPath();
                    ctx.moveTo(end.x, end.y);
                    ctx.lineTo(end.x - 18 * Math.cos(angle - Math.PI / 5), end.y - 18 * Math.sin(angle - Math.PI / 5));
                    ctx.lineTo(end.x - 18 * Math.cos(angle + Math.PI / 5), end.y - 18 * Math.sin(angle + Math.PI / 5));
                    ctx.closePath();
                    ctx.fill();

                    ctx.strokeStyle = '#ffffff';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(end.x, end.y, 8, 0, 2 * Math.PI);
                    ctx.stroke();
                } else {
                    ctx.strokeStyle = d.color || '#38bdf8';
                    ctx.lineWidth = 4.5;
                    ctx.lineCap = 'round';
                    ctx.lineJoin = 'round';
                    ctx.beginPath();
                    ctx.moveTo(pts[0].x, pts[0].y);
                    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
                    ctx.stroke();

                    const prev = pts[Math.max(0, pts.length - 4)];
                    const angle = Math.atan2(end.y - prev.y, end.x - prev.x);
                    ctx.fillStyle = d.color || '#38bdf8';
                    ctx.beginPath();
                    ctx.moveTo(end.x, end.y);
                    ctx.lineTo(end.x - 18 * Math.cos(angle - Math.PI / 5), end.y - 18 * Math.sin(angle - Math.PI / 5));
                    ctx.lineTo(end.x - 18 * Math.cos(angle + Math.PI / 5), end.y - 18 * Math.sin(angle + Math.PI / 5));
                    ctx.closePath();
                    ctx.fill();
                }
                ctx.restore();

                const stepNum = getDrawingStepNum(d, 0, drawings);
                if (stepNum) {
                    let midX, midY;
                    if (d.type === 'pass' || d.type === 'shot') {
                        midX = (start.x + end.x) / 2;
                        midY = (start.y + end.y) / 2;
                    } else {
                        const midIdx = Math.floor(pts.length / 2);
                        midX = pts[midIdx].x;
                        midY = pts[midIdx].y;
                    }
                    ctx.save();
                    ctx.beginPath();
                    ctx.arc(midX, midY, 16, 0, Math.PI * 2);
                    ctx.fillStyle = '#0f172a';
                    ctx.fill();
                    ctx.strokeStyle = d.color || '#38bdf8';
                    ctx.lineWidth = 3.5;
                    ctx.stroke();

                    ctx.fillStyle = '#ffffff';
                    ctx.font = 'bold 15px "Outfit", sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(String(stepNum), midX, midY);
                    ctx.restore();
                }
            }
        });

        // Draw Lineup Players
        const posKeys = ['MV', 'VP', 'OP', 'VH', 'KH', 'OH', 'VM'];
        posKeys.forEach(pos => {
            const pid = lineup[pos];
            if (!pid) return;
            const player = roster.find(p => p.id === pid);
            if (!player) return;

            let defaultCoords = DEFAULT_POS_COORDS[orientationMode][pos] || { x: 50, y: 50 };
            let posKeyStore = `${courtKey}_${pos}_${orientationMode}`;
            let fallbackKeyStore = `${activeLineupKey}_${pos}_${orientationMode}`;
            let coords = lineupCourtPositions[posKeyStore] || lineupCourtPositions[fallbackKeyStore] || defaultCoords;

            const px = courtX + (coords.x / 100) * courtW;
            const py = courtY + (coords.y / 100) * courtH;

            const isMv = player.position === 'MV';
            ctx.fillStyle = isMv ? (curTeam.mvColor || '#10b981') : (curTeam.primaryColor || '#2563eb');
            ctx.beginPath();
            ctx.arc(px, py, 22, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3;
            ctx.stroke();

            // Number
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 18px "Outfit", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(player.number), px, py);

            // Name label below
            if (labelMode !== 'num') {
                ctx.font = 'bold 14px "Plus Jakarta Sans", sans-serif';
                ctx.fillStyle = '#ffffff';
                ctx.shadowColor = 'rgba(0,0,0,0.8)';
                ctx.shadowBlur = 4;
                ctx.fillText(player.name, px, py + 34);
                ctx.shadowBlur = 0;
            }
        });

        // Draw Extra Players
        extraPlayers.forEach(extraP => {
            const px = courtX + (extraP.x / 100) * courtW;
            const py = courtY + (extraP.y / 100) * courtH;
            const isMv = extraP.isMv || (extraP.position === 'MV');
            ctx.fillStyle = isMv ? (curTeam.mvColor || '#10b981') : (curTeam.primaryColor || '#2563eb');
            ctx.beginPath();
            ctx.arc(px, py, 20, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 16px "Outfit", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(extraP.label || 'P', px, py);
        });

        // Draw Opponents
        opponents.forEach(opp => {
            const ox = courtX + (opp.x / 100) * courtW;
            const oy = courtY + (opp.y / 100) * courtH;
            ctx.fillStyle = '#dc2626';
            ctx.beginPath();
            ctx.arc(ox, oy, 18, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 15px "Outfit", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(opp.label || 'V', ox, oy);
        });

        // Draw Balls
        balls.forEach(b => {
            const bx = courtX + (b.x / 100) * courtW;
            const by = courtY + (b.y / 100) * courtH;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(bx, by, 12, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 2;
            ctx.stroke();
        });

        // Draw Cones
        cones.forEach(c => {
            const cx = courtX + (c.x / 100) * courtW;
            const cy = courtY + (c.y / 100) * courtH;
            ctx.font = '22px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🔶', cx, cy);
        });

        // Draw Text Notes
        textNotes.forEach(tNode => {
            const tx = courtX + (tNode.x / 100) * courtW;
            const ty = courtY + (tNode.y / 100) * courtH;
            ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
            const tWidth = ctx.measureText(tNode.text).width;
            ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
            ctx.fillRect(tx - 6, ty - 14, tWidth + 12, 28);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(tx - 6, ty - 14, tWidth + 12, 28);
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(tNode.text, tx, ty);
        });

        // 4. Bottom Footer with Tactical Notes
        if (court.description) {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, height - 90, width, 90);
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(0, height - 90);
            ctx.lineTo(width, height - 90);
            ctx.stroke();

            ctx.fillStyle = '#94a3b8';
            ctx.font = 'bold 14px "Outfit", sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText('📝 TAKTISET OHJEET:', 30, height - 60);

            ctx.fillStyle = '#f8fafc';
            ctx.font = '15px "Plus Jakarta Sans", sans-serif';
            const shortDesc = court.description.replace(/\n/g, '  |  ');
            ctx.fillText(shortDesc, 30, height - 32);
        }

        // Trigger Download
        const link = document.createElement('a');
        const safeName = (teamName + '_' + (court.title || 'Taktiikka')).replace(/[^a-zA-Z0-9åäöÅÄÖ_-]/g, '_');
        link.download = `${safeName}.png`;
        link.href = exportCanvas.toDataURL('image/png');
        link.click();
        showToast('📸 Kenttäkuva ladattu laitteellesi (PNG)!');
    }

    let activeFullscreenCourtId = null;

    function toggleFullscreenCourt(courtId) {
        const card = document.querySelector(`.court-board-card[data-court-id="${courtId}"]`);
        if (!card) return;

        const isFullscreen = card.classList.toggle('is-fullscreen-court');
        activeFullscreenCourtId = isFullscreen ? courtId : null;

        const btn = card.querySelector('[data-action="toggle-fullscreen-court"]');
        if (btn) {
            if (isFullscreen) {
                btn.innerHTML = '✕ Poistu kokoruudusta (Esc)';
                btn.className = 'btn-xs btn-primary highlight-fullscreen';
            } else {
                btn.innerHTML = '⛶ Koko ruutu';
                btn.className = 'btn-xs btn-outline highlight-fullscreen';
            }
        }

        // Re-scale canvas dimensions and re-draw lines
        setTimeout(() => {
            const canvasEl = document.getElementById(`tactic-canvas-${courtId}`);
            const courtContainer = document.getElementById(`floorball-court-${courtId}`);
            if (canvasEl && courtContainer) {
                const rect = courtContainer.getBoundingClientRect();
                if (rect.width > 0 && rect.height > 0) {
                    canvasEl.width = rect.width;
                    canvasEl.height = rect.height;
                    const ctxEl = canvasEl.getContext('2d');
                    if (ctxEl) drawCanvasLinesForInstance(courtId, canvasEl, ctxEl);
                }
            }
        }, 60);

        if (isFullscreen) {
            showToast('Koko ruudun piirtotila aktivoitu! ⛶ (Paina Esc poistuaksesi)');
        }
    }

    let activeAiImportTab = 'text';

    function openPhotoModal() {
        if (!currentTeamId || !teams || teams.length === 0) {
            showToast('Luo ensin joukkue tai liity jaettuun joukkueeseen.');
            return;
        }
        const fileDropArea = document.getElementById('file-drop-area');
        const ocrStatus = document.getElementById('ocr-status');
        const photoPreviewStep = document.getElementById('photo-preview-step');
        const fileInput = document.getElementById('photo-file-input');
        const textInput = document.getElementById('ai-text-input');
        const keyInput = document.getElementById('gemini-api-key-input');
        const keyStatus = document.getElementById('gemini-key-status');

        if (fileDropArea) fileDropArea.style.display = 'block';
        if (ocrStatus) ocrStatus.style.display = 'none';
        if (photoPreviewStep) photoPreviewStep.style.display = 'none';
        if (fileInput) fileInput.value = '';
        if (textInput) textInput.value = '';

        const savedKey = (localStorage.getItem('salibandy_gemini_api_key') || '').trim();
        if (keyInput) keyInput.value = savedKey;
        if (keyStatus) {
            keyStatus.innerHTML = savedKey 
                ? '✅ <span style="color:#10b981;">Gemini API-avain aktivoitu! Kuvat luetaan Google AI:lla.</span>'
                : 'Avain tallentuu vain omaan selaimeesi. Jos avainta ei ole, käytetään sisäistä lukijaa.';
        }

        switchAiTab(activeAiImportTab || 'text');
        document.getElementById('photo-modal')?.classList.add('active');
    }

    function switchAiTab(tabName) {
        activeAiImportTab = tabName;
        const textBtn = document.getElementById('ai-tab-text-btn');
        const photoBtn = document.getElementById('ai-tab-photo-btn');
        const textPanel = document.getElementById('ai-tab-text-panel');
        const photoPanel = document.getElementById('ai-tab-photo-panel');
        const photoPreviewStep = document.getElementById('photo-preview-step');
        const ocrStatus = document.getElementById('ocr-status');

        if (photoPreviewStep) photoPreviewStep.style.display = 'none';
        if (ocrStatus) ocrStatus.style.display = 'none';

        if (tabName === 'text') {
            textBtn?.classList.add('btn-primary', 'active');
            textBtn?.classList.remove('btn-outline');
            photoBtn?.classList.remove('btn-primary', 'active');
            photoBtn?.classList.add('btn-outline');
            if (textPanel) textPanel.style.display = 'block';
            if (photoPanel) photoPanel.style.display = 'none';
        } else {
            photoBtn?.classList.add('btn-primary', 'active');
            photoBtn?.classList.remove('btn-outline');
            textBtn?.classList.remove('btn-primary', 'active');
            textBtn?.classList.add('btn-outline');
            if (textPanel) textPanel.style.display = 'none';
            if (photoPanel) photoPanel.style.display = 'block';
        }
    }

    function smartParseTextToPlayers(text) {
        if (!text || typeof text !== 'string') return [];
        
        // Clean headers like 'In (12):', 'Out (3):', 'Mukana:', etc.
        let cleaned = text
            .replace(/In\s*\(\d+\)\s*:/gi, '\n')
            .replace(/Out\s*\(\d+\)\s*:/gi, '\n')
            .replace(/Mukana\s*\(\d+\)\s*:/gi, '\n')
            .replace(/Poissa\s*\(\d+\)\s*:/gi, '\n')
            .replace(/Ehkä\s*\(\d+\)\s*:/gi, '\n')
            .replace(/Avoin\s*\(\d+\)\s*:/gi, '\n');

        // Split by lines, commas, semicolons or bullets
        const rawChunks = cleaned.split(/[\r\n,;•]+/);
        const results = [];
        const seenNames = new Set();
        let idCounter = 1;

        rawChunks.forEach(chunk => {
            let trimmed = chunk.trim();
            if (!trimmed || trimmed.length < 2) return;

            // Skip metadata headers
            if (/^(in|out|ehkä|poissa|peli|ottelu|treenit|kokoonpano|pelaajat|valkku|valmentaja)\b/i.test(trimmed) && !trimmed.includes('#') && !/\d/.test(trimmed)) {
                return;
            }

            // Detect position
            let pos = 'H';
            const low = trimmed.toLowerCase();
            if (/\b(mv|maalivahti|veskari|gk|goalie)\b/i.test(low)) pos = 'MV';
            else if (/\b(vp|vasen\s*pakki|vasen\s*puolustaja|ld)\b/i.test(low)) pos = 'VP';
            else if (/\b(op|oikea\s*pakki|oikea\s*puolustaja|rd)\b/i.test(low)) pos = 'OP';
            else if (/\b(p|pakki|puolustaja|def)\b/i.test(low)) pos = 'P';
            else if (/\b(vh|vasen\s*h|vasen\s*laita|lw)\b/i.test(low)) pos = 'VH';
            else if (/\b(kh|sentteri|keskushyökkääjä|c|center)\b/i.test(low)) pos = 'KH';
            else if (/\b(oh|oikea\s*h|oikea\s*laita|rw)\b/i.test(low)) pos = 'OH';
            else if (/\b(h|hyökkääjä|fwd)\b/i.test(low)) pos = 'H';

            // Strip position tags from name
            let stripped = trimmed
                .replace(/\((mv|maalivahti|veskari|vp|op|p|vh|kh|oh|h|pakki|hyökkääjä|c)\)/gi, '')
                .replace(/\[(mv|maalivahti|veskari|vp|op|p|vh|kh|oh|h|pakki|hyökkääjä|c)\]/gi, '')
                .replace(/\b(mv|maalivahti|veskari|vp|op|vh|kh|oh)\b/gi, '')
                .trim();

            let number = null;
            let name = stripped;

            // Pattern 1: #23 Name or 23 Name or 23. Name
            const numStartMatch = stripped.match(/^#?(\d{1,2})[\.\s\-:]+(.+)$/);
            // Pattern 2: Name (#23)
            const numParenMatch = stripped.match(/^(.+?)\s*\(#?(\d{1,2})\)$/);
            // Pattern 3: Name #23 or Name 23
            const numEndMatch = stripped.match(/^(.+?)[,\s#\-]+(\d{1,2})$/);

            if (numStartMatch) {
                number = parseInt(numStartMatch[1], 10);
                name = numStartMatch[2];
            } else if (numParenMatch) {
                name = numParenMatch[1];
                number = parseInt(numParenMatch[2], 10);
            } else if (numEndMatch && !/^\d+$/.test(numEndMatch[1])) {
                name = numEndMatch[1];
                number = parseInt(numEndMatch[2], 10);
            }

            // Clean name
            name = name.replace(/^[#\d\s\.\-:]+/, '').replace(/[#\(\)\[\]]/g, '').trim();
            if (name.length < 2) return;
            if (/^(in|out|ehkä|poissa)\b/i.test(name)) return;

            const nameKey = name.toLowerCase();
            if (!seenNames.has(nameKey)) {
                seenNames.add(nameKey);
                results.push({
                    id: 'ai_' + Date.now() + '_' + (idCounter++),
                    name: name,
                    number: (number !== null && number >= 1 && number <= 99) ? number : 1,
                    position: pos
                });
            }
        });
        return results;
    }

    async function callGeminiVision(file, apiKey) {
        const prompt = `You are an expert sports/floorball assistant. Analyze this image (roster, whiteboard, match sheet, paper, lineup, screenshot).
Extract all player names, jersey numbers, and positions.
Map positions to: "MV" (goalkeeper), "VP" (left defender), "OP" (right defender), "P" (defender), "VH" (left wing), "KH" (center), "OH" (right wing), "H" (forward). If position is unknown, default to "H".
Output MUST be a valid, raw JSON array of objects with NO markdown formatting, NO code block ticks, like:
[{"number": 23, "name": "Matias V", "position": "MV"}]
If number is not visible, provide a number or null. Only return the JSON array.`;
        if (!Core) throw new Error('SalibandyCore not loaded');
        return Core.callGeminiVision(file, apiKey, prompt);
    }

    async function processPhotoFile(file) {
        if (!file) return;
        const fileDropArea = document.getElementById('file-drop-area');
        const ocrStatus = document.getElementById('ocr-status');
        const ocrStatusText = document.getElementById('ocr-status-text');
        const photoPreviewStep = document.getElementById('photo-preview-step');
        const textPanel = document.getElementById('ai-tab-text-panel');
        const photoPanel = document.getElementById('ai-tab-photo-panel');

        if (textPanel) textPanel.style.display = 'none';
        if (photoPanel) photoPanel.style.display = 'none';
        if (photoPreviewStep) photoPreviewStep.style.display = 'none';
        if (ocrStatus) ocrStatus.style.display = 'flex';

        const apiKey = (localStorage.getItem('salibandy_gemini_api_key') || '').trim();

        if (apiKey) {
            if (ocrStatusText) ocrStatusText.textContent = '🤖 Gemini Vision AI analysoi kuvaa...';
            try {
                const geminiPlayers = await callGeminiVision(file, apiKey);
                if (Array.isArray(geminiPlayers) && geminiPlayers.length > 0) {
                    tempOcrParsedPlayers = geminiPlayers.map((p, idx) => ({
                        id: 'gemini_' + Date.now() + '_' + idx,
                        name: p.name || 'Pelaaja',
                        number: (p.number !== null && !isNaN(p.number)) ? parseInt(p.number, 10) : (idx + 1),
                        position: (p.position || 'H').toUpperCase()
                    }));
                    if (ocrStatus) ocrStatus.style.display = 'none';
                    renderOcrResults();
                    if (photoPreviewStep) photoPreviewStep.style.display = 'block';
                    showToast(`Gemini AI tunnisti ${tempOcrParsedPlayers.length} pelaajaa valokuvasta! ✨`);
                    return;
                }
            } catch (err) {
                console.warn('Gemini Vision API error, falling back to local OCR:', err);
                showToast('Gemini API -virhe, käytetään varalukijaa.', 'warning');
            }
        }

        // Fallback: Tesseract OCR + smartParseTextToPlayers
        if (ocrStatusText) ocrStatusText.textContent = 'Valmistellaan tekstintunnistusta...';

        function loadTesseractOnDemand() {
            return new Promise((resolve, reject) => {
                if (typeof window !== 'undefined' && window.Tesseract) {
                    return resolve(window.Tesseract);
                }
                const script = document.createElement('script');
                script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@4.1.1/dist/tesseract.min.js';
                script.onload = () => resolve(window.Tesseract);
                script.onerror = () => reject(new Error('Tesseract offline'));
                document.head.appendChild(script);
            });
        }

        loadTesseractOnDemand().then(tesseract => {
            if (ocrStatusText) ocrStatusText.textContent = 'Luetaan tekstiä kuvasta...';
            return tesseract.recognize(file, 'fin+eng', {
                logger: m => {
                    if (m.status === 'recognizing text' && ocrStatusText) {
                        const pct = Math.round((m.progress || 0) * 100);
                        ocrStatusText.textContent = `Tunnistetaan tekstiä... ${pct}%`;
                    }
                }
            }).then(result => {
                const text = result?.data?.text || '';
                const parsed = smartParseTextToPlayers(text);
                tempOcrParsedPlayers = parsed.length > 0 ? parsed : [
                    { id: 'ocr_1', name: 'Matti Meikäläinen', number: 10, position: 'H' },
                    { id: 'ocr_2', name: 'Jussi Maalivahti', number: 31, position: 'MV' }
                ];
                if (ocrStatus) ocrStatus.style.display = 'none';
                renderOcrResults();
                if (photoPreviewStep) photoPreviewStep.style.display = 'block';
                if (!apiKey) {
                    showToast('Vinkki: Lisää Gemini API-avain huipputarkkaan valokuvantunnistukseen!');
                }
            }).catch(err => {
                console.warn('Tesseract OCR error:', err);
                tempOcrParsedPlayers = [
                    { id: 'ocr_1', name: 'Matti Meikäläinen', number: 10, position: 'H' }
                ];
                if (ocrStatus) ocrStatus.style.display = 'none';
                renderOcrResults();
                if (photoPreviewStep) photoPreviewStep.style.display = 'block';
            });
        }).catch(err => {
            console.warn('Could not load OCR:', err);
            tempOcrParsedPlayers = [
                { id: 'ocr_1', name: 'Matti Meikäläinen', number: 10, position: 'H' }
            ];
            if (ocrStatus) ocrStatus.style.display = 'none';
            renderOcrResults();
            if (photoPreviewStep) photoPreviewStep.style.display = 'block';
        });
    }

    function renderOcrResults() {
        const ocrResultsList = document.getElementById('ocr-results-list');
        const badge = document.getElementById('ocr-count-badge');
        if (badge) badge.textContent = tempOcrParsedPlayers.length;
        if (!ocrResultsList) return;
        ocrResultsList.innerHTML = '';

        if (tempOcrParsedPlayers.length === 0) {
            ocrResultsList.innerHTML = '<div style="padding: 1rem; text-align: center; color: var(--text-secondary);">Ei tunnistettuja pelaajia. Voit lisätä pelaajan alta "+ Lisää rivi".</div>';
            return;
        }

        tempOcrParsedPlayers.forEach((item, index) => {
            const row = document.createElement('div');
            row.className = 'ocr-item-row';
            const pos = (item.position || 'H').toUpperCase();
            row.innerHTML = `
                <input type="number" value="${item.number !== undefined && item.number !== null ? item.number : ''}" class="form-input ocr-num-input" data-index="${index}" placeholder="#" style="text-align: center;">
                <input type="text" value="${escapeHtml(item.name || '')}" class="form-input ocr-name-input" data-index="${index}" placeholder="Pelaajan nimi">
                <select class="form-input ocr-pos-input" data-index="${index}">
                    <option value="MV" ${pos === 'MV' ? 'selected' : ''}>🟢 MV</option>
                    <option value="VP" ${pos === 'VP' ? 'selected' : ''}>🛡️ VP</option>
                    <option value="OP" ${pos === 'OP' ? 'selected' : ''}>🛡️ OP</option>
                    <option value="P" ${pos === 'P' ? 'selected' : ''}>🛡️ P</option>
                    <option value="VH" ${pos === 'VH' ? 'selected' : ''}>⚡ VH</option>
                    <option value="KH" ${pos === 'KH' ? 'selected' : ''}>⚡ KH</option>
                    <option value="OH" ${pos === 'OH' ? 'selected' : ''}>⚡ OH</option>
                    <option value="H" ${pos === 'H' ? 'selected' : ''}>⚡ H</option>
                </select>
                <button type="button" class="ocr-row-del-btn" data-index="${index}" title="Poista rivi">🗑️</button>
            `;
            ocrResultsList.appendChild(row);
        });

        // Bind delete buttons
        ocrResultsList.querySelectorAll('.ocr-row-del-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = parseInt(e.currentTarget.dataset.index, 10);
                if (!isNaN(idx) && idx >= 0 && idx < tempOcrParsedPlayers.length) {
                    tempOcrParsedPlayers.splice(idx, 1);
                    renderOcrResults();
                }
            });
        });
    }

    function promptCreateNewTeam() {
        const teamModal = document.getElementById('team-modal');
        if (teamModal) {
            const input = document.getElementById('team-name-input');
            if (input) input.value = '';
            teamModal.classList.add('active');
            setTimeout(() => input?.focus(), 50);
        } else if (Core) {
            Core.showAppPrompt({ title: '➕ Luo uusi joukkue', message: 'Anna uuden joukkueen nimi:', placeholder: 'esim. Edustusjoukkue', confirmText: 'Luo joukkue' }).then(name => {
                if (name && name.trim()) createNewTeam(name.trim());
            });
        }
    }

    function createNewTeam(cleanName) {
        saveStateLocalOnly();
        if (unsubscribeSharedTeam) {
            unsubscribeSharedTeam();
            unsubscribeSharedTeam = null;
        }
        currentSharedTeamId = null;
        const newTeamId = 'team_' + Date.now();
        const newTeam = {
            id: newTeamId,
            name: cleanName,
            logo: '🏑',
            primaryColor: '#2563eb',
            secondaryColor: '#1e40af',
            mvColor: '#10b981',
            isUserCreated: true,
            isShared: false,
            cloudSynced: false
        };
        teams.push(newTeam);
        currentTeamId = newTeamId;
        localStorage.setItem('salibandy_teams_v1', JSON.stringify(teams));
        localStorage.setItem('salibandy_active_team_id', JSON.stringify(currentTeamId));
        localStorage.setItem('salibandy_user_added_players_' + newTeamId, 'true');

        roster = [];
        lineupConfigs = JSON.parse(JSON.stringify(DEFAULT_LINEUP_CONFIGS));
        lineups = {};
        DEFAULT_LINEUP_CONFIGS.forEach(c => {
            lineups[c.id] = createEmptyLineupSlots();
        });
        lineupReserves = {};
        teamEvents = [];
        activeEventId = null;

        localStorage.setItem(`salibandy_roster_${newTeamId}`, JSON.stringify([]));
        localStorage.setItem(`salibandy_lineups_${newTeamId}`, JSON.stringify(lineups));
        localStorage.setItem(`salibandy_lineup_configs_${newTeamId}`, JSON.stringify(lineupConfigs));

        saveState();
        switchTeam(newTeamId);
        showToast(`Uusi joukkue '${cleanName}' luotu! 🎉`);
    }

    async function promptJoinTeamByLink() {
        const input = Core
            ? await Core.showAppPrompt({
                title: '🔗 Liity jaettuun joukkueeseen',
                message: 'Syötä valmentajan jakolinkki tai jakokoodi (esim. https://kokoonpano.web.app/?teamShare=st_team_... tai st_team_...):',
                placeholder: 'https://kokoonpano.web.app/simple.html?teamShare=...',
                confirmText: 'Liity'
            })
            : prompt('Liity jaettuun joukkueeseen:');
        if (input && input.trim()) {
            joinTeamByShareCode(input.trim());
        }
    }

    function joinTeamByShareCode(rawInput) {
        if (!rawInput) return;
        let shareId = rawInput.trim();
        let extractedEditKey = '';
        let extractedRole = 'coach';
        try {
            if (shareId.includes('teamShare=')) {
                const url = new URL(shareId.startsWith('http') ? shareId : ('https://dummy.local/' + shareId));
                shareId = url.searchParams.get('teamShare') || shareId;
                extractedEditKey = url.searchParams.get('key') || '';
                extractedRole = url.searchParams.get('role') || 'coach';
            }
        } catch(e){}

        shareId = shareId.replace(/[^a-zA-Z0-9_-]/g, '');
        if (!shareId) {
            showToast('Virheellinen jakolinkki tai koodi.', 'error');
            return;
        }

        unmarkDeletedShareTeam(shareId);
        addJoinedShareId(shareId);
        currentSharedTeamId = shareId;

        let existing = teams.find(t => t.shareId === shareId || t.id === 'shared_' + shareId);
        if (!existing) {
            existing = {
                id: 'shared_' + shareId,
                name: '🤝 Jaettu joukkue',
                shareId: shareId,
                ...(extractedRole !== 'viewer' && extractedEditKey ? { editKey: extractedEditKey } : {}),
                isShared: true,
                cloudSynced: true,
                isJoinedViaLink: true
            };
            teams.push(existing);
            localStorage.setItem('salibandy_teams_v1', JSON.stringify(teams));
        } else if (extractedRole !== 'viewer' && extractedEditKey) {
            existing.editKey = extractedEditKey;
            localStorage.setItem('salibandy_teams_v1', JSON.stringify(teams));
        }
        currentTeamId = existing.id;
        localStorage.setItem('salibandy_active_team_id', JSON.stringify(currentTeamId));
        switchTeam(currentTeamId);
        listenToSharedTeamFirestore(shareId);
        showToast('Liitytty joukkueeseen! Ladataan kokoonpanoa pilvestä... ☁️');
    }

    // ==========================================
    // GLOBAL EVENT BINDINGS
    // ==========================================
    function bindEvents() {
        document.getElementById('team-select')?.addEventListener('change', (e) => {
            const val = e.target.value;
            if (val === '__new_team__') {
                e.target.value = currentTeamId || '';
                promptCreateNewTeam();
                return;
            }
            if (val === '__join_team__') {
                e.target.value = currentTeamId || '';
                promptJoinTeamByLink();
                return;
            }
            if (val) switchTeam(val);
        });
        document.getElementById('btn-copy-team-local')?.addEventListener('click', () => duplicateTeamAsLocal());
        document.getElementById('btn-share-modal-copy-local')?.addEventListener('click', () => duplicateTeamAsLocal());
        document.getElementById('btn-delete-team')?.addEventListener('click', deleteActiveTeam);
        document.getElementById('btn-modal-delete-team')?.addEventListener('click', deleteActiveTeam);
        document.getElementById('cloud-sync-badge')?.addEventListener('click', forceCloudSync);

        // Firebase Auth Modal & Google Sign-In
        document.getElementById('btn-google-login')?.addEventListener('click', async () => {
            showToast('Avataan Google-kirjautuminen...');
            try {
                const user = await window.SalibandyFirebase.loginWithGoogle();
                if (user) {
                    currentUser = user;
                    updateAuthUI();
                    document.getElementById('auth-modal')?.classList.remove('active');
                    showToast(`Kirjauduttu sisään Google-tilillä: ${user.email} 🎉`);
                    listenToCloudFirestore(user);
                }
            } catch (error) {
                console.error('Google login error:', error);
                showToast('Google-kirjautumisvirhe: ' + error.message);
            }
        });

        // Email Login
        document.getElementById('login-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('login-email')?.value.trim();
            const password = document.getElementById('login-password')?.value;
            if (!email || !password) return;

            try {
                const { auth } = await window.SalibandyFirebase.whenReady();
                const result = await auth.signInWithEmailAndPassword(email, password);
                currentUser = result.user;
                updateAuthUI();
                document.getElementById('auth-modal')?.classList.remove('active');
                showToast(`Kirjauduttu sisään: ${result.user.email} 👍`);
                listenToCloudFirestore(result.user);
            } catch (err) {
                showToast('Kirjautuminen epäonnistui: ' + err.message);
            }
        });

        // Email Register
        document.getElementById('register-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('reg-email')?.value.trim();
            const password = document.getElementById('reg-password')?.value;
            if (!email || !password) return;

            try {
                const { auth } = await window.SalibandyFirebase.whenReady();
                const result = await auth.createUserWithEmailAndPassword(email, password);
                currentUser = result.user;
                updateAuthUI();
                document.getElementById('auth-modal')?.classList.remove('active');
                showToast(`Tili luotu onnistuneesti: ${result.user.email} 🎉`);
                listenToCloudFirestore(result.user);
            } catch (err) {
                showToast('Tilin luonti epäonnistui: ' + err.message);
            }
        });

        // Auth Tabs
        document.getElementById('auth-tab-login')?.addEventListener('click', () => {
            document.getElementById('auth-tab-login')?.classList.add('active');
            document.getElementById('auth-tab-register')?.classList.remove('active');
            const lForm = document.getElementById('login-form');
            const rForm = document.getElementById('register-form');
            if (lForm) lForm.style.display = 'block';
            if (rForm) rForm.style.display = 'none';
        });

        document.getElementById('auth-tab-register')?.addEventListener('click', () => {
            document.getElementById('auth-tab-register')?.classList.add('active');
            document.getElementById('auth-tab-login')?.classList.remove('active');
            const lForm = document.getElementById('login-form');
            const rForm = document.getElementById('register-form');
            if (lForm) lForm.style.display = 'none';
            if (rForm) rForm.style.display = 'block';
        });

        document.getElementById('btn-close-auth-modal')?.addEventListener('click', () => {
            document.getElementById('auth-modal')?.classList.remove('active');
        });

        // Tactical Pages & Multi-court buttons
        document.getElementById('btn-add-tactic-page')?.addEventListener('click', addTacticalPage);
        document.getElementById('btn-delete-tactic-page')?.addEventListener('click', deleteTacticalPage);

        // Global delegated click handler for full robustness (single source of truth)
        document.addEventListener('click', (e) => {
            const addCourtBtn = e.target.closest('#btn-add-court-board, [data-action="add-court-board"]');
            if (addCourtBtn) {
                e.preventDefault();
                addCourtToActivePage();
                return;
            }

            const duplicateLastBtn = e.target.closest('#btn-duplicate-court-board, [data-action="duplicate-last-court"]');
            if (duplicateLastBtn) {
                e.preventDefault();
                duplicateLastCourtToActivePage();
                return;
            }

            const duplicateCourtBtn = e.target.closest('[data-action="duplicate-court"]');
            if (duplicateCourtBtn) {
                e.preventDefault();
                duplicateCourtBoard(duplicateCourtBtn.dataset.courtId);
                return;
            }

            const renamePageIcon = e.target.closest('[data-action="rename-page"]');
            if (renamePageIcon) {
                e.preventDefault();
                e.stopPropagation();
                renameTacticalPage(renamePageIcon.dataset.pageId);
                return;
            }

            const renameCourtBtn = e.target.closest('[data-action="rename-court"]');
            if (renameCourtBtn) {
                e.preventDefault();
                renameCourtBoard(renameCourtBtn.dataset.courtId);
                return;
            }

            const toggleFullscreenBtn = e.target.closest('[data-action="toggle-fullscreen-court"]');
            if (toggleFullscreenBtn) {
                e.preventDefault();
                toggleFullscreenCourt(toggleFullscreenBtn.dataset.courtId);
                return;
            }

            const openPresetsBtn = e.target.closest('[data-action="open-tactical-presets"]');
            if (openPresetsBtn) {
                e.preventDefault();
                openTacticalPresetsModal(openPresetsBtn.dataset.courtId);
                return;
            }

            const exportPngBtn = e.target.closest('[data-action="export-court-png"]');
            if (exportPngBtn) {
                e.preventDefault();
                exportCourtToPng(exportPngBtn.dataset.courtId);
                return;
            }

            const clearCourtBtn = e.target.closest('[data-action="clear-court-drawings"]');
            if (clearCourtBtn) {
                e.preventDefault();
                const courtId = clearCourtBtn.dataset.courtId;
                const courtKey = getCourtKey(courtId);
                lineupDrawings[courtKey] = [];
                lineupBalls[courtKey] = [];
                lineupCones[courtKey] = [];
                lineupOpponents[courtKey] = [];
                lineupExtraPlayers[courtKey] = [];
                lineupTextNotes[courtKey] = [];
                saveState();
                refreshCourtInstanceInPlace(courtId);
                showToast('Piirtoalusta tyhjennetty.');
                return;
            }

            const deleteCourtBtn = e.target.closest('[data-action="delete-court"]');
            if (deleteCourtBtn) {
                e.preventDefault();
                deleteCourtFromActivePage(deleteCourtBtn.dataset.courtId);
                return;
            }

            const toolBtn = e.target.closest('.tool-btn[data-tool]');
            if (toolBtn) {
                const courtId = toolBtn.dataset.courtId;
                const tool = toolBtn.dataset.tool;
                setCourtDrawingTool(courtId, tool);
                return;
            }

            const populateAllBtn = e.target.closest('[data-action="populate-all-players"]');
            if (populateAllBtn) {
                e.preventDefault();
                populateAllPlayersToCourt(populateAllBtn.dataset.courtId);
                return;
            }

            const toggleGridPaperBtn = e.target.closest('[data-action="toggle-grid-paper"]');
            if (toggleGridPaperBtn) {
                e.preventDefault();
                toggleGridPaperForCourt(toggleGridPaperBtn.dataset.courtId);
                return;
            }

            const addBallBtn = e.target.closest('[data-action="add-ball"]');
            if (addBallBtn) {
                e.preventDefault();
                addBallToCourt(addBallBtn.dataset.courtId);
                return;
            }

            const addConeBtn = e.target.closest('[data-action="add-cone"]');
            if (addConeBtn) {
                e.preventDefault();
                addConeToCourt(addConeBtn.dataset.courtId);
                return;
            }

            const addExtraPlayerBtn = e.target.closest('[data-action="add-extra-player"]');
            if (addExtraPlayerBtn) {
                e.preventDefault();
                addExtraPlayerToCourt(addExtraPlayerBtn.dataset.courtId);
                return;
            }

            const addOpponentBtn = e.target.closest('[data-action="add-opponent"]');
            if (addOpponentBtn) {
                e.preventDefault();
                addOpponentToCourt(addOpponentBtn.dataset.courtId);
                return;
            }

            const undoBtn = e.target.closest('[data-action="undo-drawing"]');
            if (undoBtn) {
                e.preventDefault();
                undoLastDrawingForCourt(undoBtn.dataset.courtId);
                return;
            }

            const toggleOrientBtn = e.target.closest('[data-action="toggle-orientation"]');
            if (toggleOrientBtn) {
                e.preventDefault();
                toggleCourtOrientation();
                return;
            }

            const removePlayerBtn = e.target.closest('[data-action="remove-lineup-player"]');
            if (removePlayerBtn) {
                e.preventDefault();
                const pos = removePlayerBtn.dataset.pos;
                const courtId = removePlayerBtn.dataset.courtId;
                if (lineups[activeLineupKey]) lineups[activeLineupKey][pos] = '';
                saveState(true);
                renderActiveLineupSlots();
                renderRoster();
                if (courtId) {
                    refreshCourtInstanceInPlace(courtId);
                } else {
                    renderCourtBoards();
                }
                showToast(`Pelaaja poistettu paikasta ${pos} ✕`);
                return;
            }

            const removeBallBtn = e.target.closest('[data-action="remove-ball"]');
            if (removeBallBtn) {
                e.preventDefault();
                const ballId = removeBallBtn.dataset.ballId;
                const courtId = removeBallBtn.dataset.courtId;
                const courtKey = getCourtKey(courtId);
                if (lineupBalls[courtKey]) {
                    lineupBalls[courtKey] = lineupBalls[courtKey].filter(b => b.id !== ballId);
                    saveState(true);
                    refreshCourtInstanceInPlace(courtId);
                    showToast('Pallo poistettu.');
                }
                return;
            }

            const removeConeBtn = e.target.closest('[data-action="remove-cone"]');
            if (removeConeBtn) {
                e.preventDefault();
                const coneId = removeConeBtn.dataset.coneId;
                const courtId = removeConeBtn.dataset.courtId;
                const courtKey = getCourtKey(courtId);
                if (lineupCones[courtKey]) {
                    lineupCones[courtKey] = lineupCones[courtKey].filter(c => c.id !== coneId);
                    saveState(true);
                    refreshCourtInstanceInPlace(courtId);
                    showToast('Tötterö poistettu.');
                }
                return;
            }

            const removeExtraPlayerBtn = e.target.closest('[data-action="remove-extra-player"]');
            if (removeExtraPlayerBtn) {
                e.preventDefault();
                const extraId = removeExtraPlayerBtn.dataset.extraId;
                const courtId = removeExtraPlayerBtn.dataset.courtId;
                const courtKey = getCourtKey(courtId);
                if (lineupExtraPlayers[courtKey]) {
                    lineupExtraPlayers[courtKey] = lineupExtraPlayers[courtKey].filter(p => p.id !== extraId);
                    saveState(true);
                    refreshCourtInstanceInPlace(courtId);
                    renderRoster();
                    showToast('Oma pelaaja poistettu.');
                }
                return;
            }

            const removeOpponentBtn = e.target.closest('[data-action="remove-opponent"]');
            if (removeOpponentBtn) {
                e.preventDefault();
                const oppId = removeOpponentBtn.dataset.oppId;
                const courtId = removeOpponentBtn.dataset.courtId;
                const courtKey = getCourtKey(courtId);
                if (lineupOpponents[courtKey]) {
                    lineupOpponents[courtKey] = lineupOpponents[courtKey].filter(o => o.id !== oppId);
                    saveState(true);
                    refreshCourtInstanceInPlace(courtId);
                    showToast('Vastustaja poistettu.');
                }
                return;
            }

            const removeRectBtn = e.target.closest('[data-action="remove-rect"]');
            if (removeRectBtn) {
                e.preventDefault();
                const rectId = removeRectBtn.dataset.rectId;
                const courtId = removeRectBtn.dataset.courtId;
                const courtKey = getCourtKey(courtId);
                if (lineupDrawings[courtKey]) {
                    lineupDrawings[courtKey] = lineupDrawings[courtKey].filter(d => d.id !== rectId);
                    saveState(true);
                    refreshCourtInstanceInPlace(courtId);
                    showToast('Taktinen alue poistettu.');
                }
                return;
            }

            const editLineNumberBtn = e.target.closest('[data-action="edit-line-number"]');
            if (editLineNumberBtn) {
                e.preventDefault();
                e.stopPropagation();
                editLineStepNumber(editLineNumberBtn.dataset.courtId, editLineNumberBtn.dataset.lineId);
                return;
            }

            const removeLineBtn = e.target.closest('[data-action="remove-line"]');
            if (removeLineBtn) {
                e.preventDefault();
                const lineId = removeLineBtn.dataset.lineId;
                const courtId = removeLineBtn.dataset.courtId;
                const courtKey = getCourtKey(courtId);
                if (lineupDrawings[courtKey]) {
                    lineupDrawings[courtKey] = lineupDrawings[courtKey].filter(d => d.id !== lineId);
                    saveState();
                    refreshCourtInstanceInPlace(courtId);
                    showToast('Viiva poistettu.');
                }
                return;
            }

            const removeTextBtn = e.target.closest('[data-action="remove-text"]');
            if (removeTextBtn) {
                e.preventDefault();
                const textId = removeTextBtn.dataset.textId;
                const courtId = removeTextBtn.dataset.courtId;
                const courtKey = getCourtKey(courtId);
                if (lineupTextNotes[courtKey]) {
                    lineupTextNotes[courtKey] = lineupTextNotes[courtKey].filter(t => t.id !== textId);
                    saveState();
                    refreshCourtInstanceInPlace(courtId);
                    showToast('Teksti poistettu.');
                }
                return;
            }

            const editTextBtn = e.target.closest('[data-action="edit-text"]');
            if (editTextBtn) {
                e.preventDefault();
                const textId = editTextBtn.dataset.textId;
                const courtId = editTextBtn.dataset.courtId;
                editCourtTextNote(courtId, textId);
                return;
            }
        });

        let descDebounceTimer = null;
        document.getElementById('courts-vertical-list')?.addEventListener('input', (e) => {
            const descInput = e.target.closest('[data-action="court-description-input"]');
            if (descInput) {
                const courtId = descInput.dataset.courtId;
                const page = getCurrentPage();
                const courtObj = page.courts.find(c => c.id === courtId);
                if (courtObj) {
                    courtObj.description = descInput.value;
                    if (descDebounceTimer) clearTimeout(descDebounceTimer);
                    descDebounceTimer = setTimeout(() => {
                        saveState();
                    }, 500);
                }
            }
        });

        // Other Modal and Button Handlers
        document.getElementById('btn-new-team')?.addEventListener('click', () => {
            const teamNameInput = document.getElementById('team-name-input');
            if (teamNameInput) teamNameInput.value = '';
            document.getElementById('team-modal')?.classList.add('active');
        });

        document.getElementById('btn-quick-refresh')?.addEventListener('click', () => {
            forceAppRefreshAndSync();
        });

        document.querySelectorAll('.close-btn, [data-action="close-modal"]').forEach(btn => {
            btn.addEventListener('click', closeModal);
        });

        document.getElementById('btn-open-import-modal')?.addEventListener('click', openImportPlayersModal);



        document.getElementById('import-source-team-select')?.addEventListener('change', (e) => {
            renderImportChecklist(e.target.value);
        });

        document.getElementById('btn-import-select-all')?.addEventListener('click', () => {
            document.querySelectorAll('#import-player-checklist .import-checkbox:not(:disabled)').forEach(cb => { cb.checked = true; });
        });

        document.getElementById('btn-import-deselect-all')?.addEventListener('click', () => {
            document.querySelectorAll('#import-player-checklist .import-checkbox:not(:disabled)').forEach(cb => { cb.checked = false; });
        });

        document.getElementById('btn-confirm-import-players')?.addEventListener('click', () => {
            const checkedBoxes = document.querySelectorAll('#import-player-checklist .import-checkbox:checked:not(:disabled)');
            const sourceTeamSelect = document.getElementById('import-source-team-select');
            if (!sourceTeamSelect) return;
            const sourceTeamId = sourceTeamSelect.value;
            const sourceRoster = loadRosterForTeam(sourceTeamId);

            let importCount = 0;
            checkedBoxes.forEach(cb => {
                const pId = cb.value;
                const pObj = sourceRoster.find(p => p.id === pId);
                if (pObj) {
                    const cloned = JSON.parse(JSON.stringify(pObj));
                    cloned.id = 'p_imp_' + Date.now() + '_' + (importCount++);
                    roster.push(cloned);
                }
            });

            saveState();
            updateRosterCounters();
            renderRoster();
            closeModal();
            showToast(`${importCount} pelaajaa tuotu onnistuneesti joukkueesta! 📥`);
        });

        document.getElementById('reorder-lineups-list')?.addEventListener('click', (e) => {
            const upBtn = e.target.closest('[data-action="move-up"]');
            if (upBtn) {
                const idx = parseInt(upBtn.dataset.index, 10);
                if (idx > 0) {
                    const temp = lineupConfigs[idx];
                    lineupConfigs[idx] = lineupConfigs[idx - 1];
                    lineupConfigs[idx - 1] = temp;
                    saveState();
                    renderTabs();
                    renderReorderList();
                }
                return;
            }

            const downBtn = e.target.closest('[data-action="move-down"]');
            if (downBtn) {
                const idx = parseInt(downBtn.dataset.index, 10);
                if (idx < lineupConfigs.length - 1) {
                    const temp = lineupConfigs[idx];
                    lineupConfigs[idx] = lineupConfigs[idx + 1];
                    lineupConfigs[idx + 1] = temp;
                    saveState();
                    renderTabs();
                    renderReorderList();
                }
                return;
            }

            const editBtn = e.target.closest('[data-action="edit-config"]');
            if (editBtn) {
                const c = lineupConfigs.find(item => item.id === editBtn.dataset.id);
                if (c) openLineupConfigModal(c);
                return;
            }

            const delBtn = e.target.closest('[data-action="delete-config"]');
            if (delBtn) {
                deleteLineupConfig(delBtn.dataset.id);
                return;
            }
        });

        document.getElementById('btn-reset-default-lineups')?.addEventListener('click', async () => {
            const ok = Core
                ? await Core.showAppConfirm({ title: 'Palauta oletuskentälliset', message: 'Palautetaanko oletuskentälliset (1., 2., 3., YV, AV, 6v5)?', confirmText: 'Palauta', danger: true })
                : confirm('Palautetaanko oletuskentälliset (1., 2., 3., YV, AV, 6v5)?');
            if (ok) {
                lineupConfigs = JSON.parse(JSON.stringify(DEFAULT_LINEUP_CONFIGS));
                saveState();
                renderTabs();
                renderReorderList();
                showToast('Oletuskentälliset palautettu.');
            }
        });

        document.getElementById('lineup-config-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const formLineupId = document.getElementById('form-lineup-id');
            const formLineupName = document.getElementById('form-lineup-name');
            const id = (formLineupId && formLineupId.value) ? formLineupId.value : ('lineup_' + Date.now());
            const name = formLineupName ? formLineupName.value.trim() : '';
            if (!name) return;

            const existingIdx = lineupConfigs.findIndex(c => c.id === id);
            if (existingIdx >= 0) {
                lineupConfigs[existingIdx].name = name;
                showToast('Kentällisen nimi päivitetty!');
            } else {
                lineupConfigs.push({ id, name, type: 'custom' });
                lineups[id] = createEmptyLineupSlots();
                activeLineupKey = id;
                showToast('Uusi kentällinen luotu!');
            }

            saveState();
            renderTabs();
            renderTacticalPageBadges();
            closeModal();
            if (activeLineupKey === 'summary') {
                renderSummaryView();
            } else {
                renderActiveLineupSlots();
                renderCourtBoards();
            }
        });

        document.getElementById('btn-clear-slot-picker')?.addEventListener('click', () => {
            if (selectedSlotTarget.lineupKey && selectedSlotTarget.pos) {
                if (lineups[selectedSlotTarget.lineupKey]) {
                    lineups[selectedSlotTarget.lineupKey][selectedSlotTarget.pos] = '';
                    saveState(true);
                    renderRoster();
                    if (activeLineupKey === 'summary') {
                        renderSummaryView();
                    } else if (activeLineupKey === 'live') {
                        renderLiveView();
                    } else {
                        renderActiveLineupSlots();
                        renderCourtBoards();
                    }
                    closeModal();
                    showToast('Paikka tyhjennetty.');
                }
            }
        });

        document.getElementById('btn-add-lineup-live')?.addEventListener('click', () => openLineupConfigModal());
        document.getElementById('btn-manage-lineups-live')?.addEventListener('click', () => openManageLineupsModal());

        // Undo & OUT-conflict alert actions (v84.0)
        document.getElementById('btn-live-undo')?.addEventListener('click', performLineupUndo);
        document.getElementById('btn-live-auto-replace-out')?.addEventListener('click', autoReplaceOutPlayersLive);
        document.getElementById('btn-live-clear-out')?.addEventListener('click', clearOutPlayersLive);
        window.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
                const tag = (document.activeElement?.tagName || '').toLowerCase();
                if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
                if (appUndoManager.canUndo()) {
                    e.preventDefault();
                    performLineupUndo();
                }
            }
        });

        // Live Lineup Group Filter Pills (1-4, special, all)
        document.getElementById('live-group-pills')?.addEventListener('click', (e) => {
            const btn = e.target.closest('.lineup-group-pill');
            if (!btn) return;
            document.querySelectorAll('#live-group-pills .lineup-group-pill').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            liveGroupFilter = btn.dataset.liveGroup || '1-4';
            renderLiveView();
        });

        // LIVE ATTENDANCE & NIMENHUUTO EVENTS
        document.getElementById('live-event-select')?.addEventListener('change', (e) => {
            const targetId = e.target.value;
            let curEvLineups = loadFromStorage(`salibandy_event_lineups_${currentTeamId}`, {});
            let curDefLineups = loadFromStorage(`salibandy_default_lineups_${currentTeamId}`, null);
            if (activeEventId === '__default__') {
                curDefLineups = JSON.parse(JSON.stringify(lineups));
                localStorage.setItem(`salibandy_default_lineups_${currentTeamId}`, JSON.stringify(curDefLineups));
            } else if (activeEventId) {
                curEvLineups[activeEventId] = JSON.parse(JSON.stringify(lineups));
                localStorage.setItem(`salibandy_event_lineups_${currentTeamId}`, JSON.stringify(curEvLineups));
            }

            activeEventId = targetId;
            if (activeEventId === '__default__') {
                if (curDefLineups) lineups = curDefLineups;
            } else if (activeEventId && curEvLineups[activeEventId]) {
                lineups = curEvLineups[activeEventId];
            } else if (curDefLineups) {
                lineups = JSON.parse(JSON.stringify(curDefLineups));
            }
            saveState();
            renderLiveView();
            renderActiveLineupSlots();
            renderCourtBoards();
            renderRoster();
        });

        document.getElementById('live-roster-search')?.addEventListener('input', (e) => {
            liveRosterSearchQuery = e.target.value || '';
            renderLiveRosterGrid();
        });

        document.getElementById('live-filter-pills')?.addEventListener('click', (e) => {
            const btn = e.target.closest('.pill-btn');
            if (!btn) return;
            document.querySelectorAll('#live-filter-pills .pill-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            liveRosterFilter = btn.dataset.liveFilter || 'all';
            renderLiveRosterGrid();
        });

        document.getElementById('btn-live-fetch-web')?.addEventListener('click', () => {
            const curTeam = teams.find(t => t.id === currentTeamId);
            const url = (curTeam && (curTeam.eventsUrl || curTeam.nimenhuutoUrl || curTeam.myclubUrl)) ? (curTeam.eventsUrl || curTeam.nimenhuutoUrl || curTeam.myclubUrl) : '';
            if (!url) {
                openAttendanceImportModal();
            } else {
                fetchAndSyncEvents(url);
            }
        });

        document.getElementById('btn-execute-web-fetch')?.addEventListener('click', () => {
            const urlInput = document.getElementById('import-web-url');
            const url = urlInput ? urlInput.value.trim() : '';
            if (!url) {
                showToast('Syötä ensin Nimenhuuto- tai myClub -osoite!');
                return;
            }
            fetchAndSyncEvents(url);
        });

        document.getElementById('btn-live-import-attendance')?.addEventListener('click', openAttendanceImportModal);
        document.getElementById('btn-close-attendance-import-modal')?.addEventListener('click', () => {
            document.getElementById('attendance-import-modal')?.classList.remove('active');
        });
        document.getElementById('btn-close-attendance-import-bottom')?.addEventListener('click', () => {
            document.getElementById('attendance-import-modal')?.classList.remove('active');
        });
        document.getElementById('btn-execute-attendance-import')?.addEventListener('click', executeAttendanceImport);

        document.getElementById('btn-live-new-event')?.addEventListener('click', () => openLiveEventModal(null));
        document.getElementById('btn-import-create-event-quick')?.addEventListener('click', () => openLiveEventModal(null));
        document.getElementById('btn-edit-current-event')?.addEventListener('click', () => openLiveEventModal(activeEventId));
        document.getElementById('btn-delete-current-event')?.addEventListener('click', deleteCurrentLiveEvent);

        document.getElementById('btn-close-live-event-modal')?.addEventListener('click', () => {
            document.getElementById('live-event-modal')?.classList.remove('active');
        });
        document.getElementById('btn-close-live-event-bottom')?.addEventListener('click', () => {
            document.getElementById('live-event-modal')?.classList.remove('active');
        });
        document.getElementById('live-event-form')?.addEventListener('submit', saveLiveEventForm);

        document.getElementById('btn-live-config-integration')?.addEventListener('click', openNimenhuutoConfigModal);
        document.getElementById('btn-close-nimenhuuto-config-modal')?.addEventListener('click', () => {
            document.getElementById('nimenhuuto-config-modal')?.classList.remove('active');
        });
        document.getElementById('btn-close-nimenhuuto-config-bottom')?.addEventListener('click', () => {
            document.getElementById('nimenhuuto-config-modal')?.classList.remove('active');
        });

        document.getElementById('nimenhuuto-config-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const curTeam = teams.find(t => t.id === currentTeamId);
            const nhInput = document.getElementById('form-nimenhuuto-url');
            const mcInput = document.getElementById('form-myclub-url');
            const proxyInput = document.getElementById('form-custom-cors-proxy');
            if (proxyInput && Core) {
                Core.setCustomCorsProxyUrl(proxyInput.value.trim());
            }
            if (curTeam) {
                curTeam.nimenhuutoUrl = nhInput ? nhInput.value.trim() : '';
                curTeam.myclubUrl = mcInput ? mcInput.value.trim() : '';
                saveState();
                showToast('Tapahtumalähteet tallennettu! 🔗');
            }
            document.getElementById('nimenhuuto-config-modal')?.classList.remove('active');
        });

        document.getElementById('btn-close-player-attendance-modal')?.addEventListener('click', () => {
            document.getElementById('player-attendance-modal')?.classList.remove('active');
        });
        document.getElementById('btn-close-player-attendance-bottom')?.addEventListener('click', () => {
            document.getElementById('player-attendance-modal')?.classList.remove('active');
        });

        document.getElementById('player-attendance-modal')?.querySelectorAll('[data-set-status]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const status = e.currentTarget.dataset.setStatus;
                setPlayerAttendanceStatus(status);
            });
        });

        document.getElementById('btn-attendance-modal-assign')?.addEventListener('click', () => {
            if (!selectedPlayerForAttendance) return;
            const p = selectedPlayerForAttendance;
            const reasonInput = document.getElementById('form-attendance-reason');
            if (reasonInput && reasonInput.value.trim()) {
                const curEvent = teamEvents.find(e => e.id === activeEventId) || teamEvents[0];
                if (curEvent && curEvent.attendees && curEvent.attendees[p.id]) {
                    curEvent.attendees[p.id].reason = reasonInput.value.trim();
                    saveState();
                }
            }
            document.getElementById('player-attendance-modal')?.classList.remove('active');
            openAssignModal(p);
        });

        document.getElementById('btn-attendance-modal-unassign')?.addEventListener('click', () => {
            if (!selectedPlayerForAttendance) return;
            const p = selectedPlayerForAttendance;
            removePlayerFromAllLineups(p.id);
            saveState();
            renderLiveView();
            const assignInfoEl = document.getElementById('player-attendance-modal-assignments');
            if (assignInfoEl) {
                assignInfoEl.innerHTML = `<span style="color: #eab308; font-weight: 600;">🟡 Ei kentällisessä</span>`;
            }
            const unassignBtn = document.getElementById('btn-attendance-modal-unassign');
            if (unassignBtn) unassignBtn.style.display = 'none';
            showToast(`Pelaaja #${p.number} ${p.name} poistettu kentällisistä ✕`);
        });

        document.getElementById('btn-copy-all-live')?.addEventListener('click', () => openExportTextModal(null));
        
        document.getElementById('btn-edit-active-lineup-name')?.addEventListener('click', () => {
            const config = lineupConfigs.find(c => c.id === activeLineupKey);
            if (config) openLineupConfigModal(config);
        });

        document.getElementById('btn-delete-active-lineup')?.addEventListener('click', () => {
            deleteLineupConfig(activeLineupKey);
        });

        // Multi-select position pills toggle in modal
        document.getElementById('form-position-pills')?.addEventListener('click', (e) => {
            const btn = e.target.closest('.pos-select-pill');
            if (!btn) return;
            e.preventDefault();
            btn.classList.toggle('active');

            const activePills = document.querySelectorAll('#form-position-pills .pos-select-pill.active');
            if (activePills.length === 0) {
                btn.classList.add('active');
            }

            const selected = Array.from(document.querySelectorAll('#form-position-pills .pos-select-pill.active'))
                .map(b => (b.dataset.pos || '').toUpperCase());
            const hiddenPosInput = document.getElementById('form-position');
            if (hiddenPosInput) hiddenPosInput.value = selected.join(', ');
        });

        // Photo upload listener (WebP compressed via SalibandyCore)
        document.getElementById('form-photo-input')?.addEventListener('change', async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (Core) {
                try {
                    const dataUrl = await Core.compressImageFile(file, 160, 0.72);
                    setPlayerPhotoPreview(dataUrl);
                } catch (err) {
                    showToast('Kuvan lataus epäonnistui.');
                }
            }
        });

        document.getElementById('btn-remove-photo')?.addEventListener('click', () => {
            const fileInput = document.getElementById('form-photo-input');
            if (fileInput) fileInput.value = '';
            setPlayerPhotoPreview('');
        });

        document.getElementById('player-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const formPlayerId = document.getElementById('form-player-id');
            const formName = document.getElementById('form-name');
            const formNumber = document.getElementById('form-number');
            const formIsLoan = document.getElementById('form-is-loan');
            const formNotes = document.getElementById('form-notes');
            const formPhotoData = document.getElementById('form-photo-data');

            const activePills = Array.from(document.querySelectorAll('#form-position-pills .pos-select-pill.active'))
                .map(b => (b.dataset.pos || '').toUpperCase());
            const positions = activePills.length > 0 ? activePills : ['H'];
            const position = positions.join(', ');

            const id = (formPlayerId && formPlayerId.value) ? formPlayerId.value : ('p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6));
            const name = formName ? formName.value.trim() : '';
            const number = formNumber ? parseInt(formNumber.value, 10) : NaN;
            const isLoan = formIsLoan ? formIsLoan.checked : false;
            const notes = formNotes ? formNotes.value.trim() : '';
            const photo = formPhotoData ? formPhotoData.value : '';

            if (!name || isNaN(number)) return;

            const existingIndex = roster.findIndex(p => p.id === id);
            const playerData = { id, name, number, position, positions, isLoan, notes, photo };

            if (existingIndex >= 0) {
                roster[existingIndex] = playerData;
                showToast('Pelaajan tiedot, pelipaikat ja kuva päivitetty!');
            } else {
                roster.push(playerData);
                showToast('Uusi pelaaja lisätty rinkiin!');
            }

            if (currentTeamId) {
                try {
                    localStorage.setItem('salibandy_user_added_players_' + currentTeamId, 'true');
                } catch(e){}
                const curT = teams.find(t => t.id === currentTeamId);
                if (curT) curT.isUserCreated = true;
            }

            // Sync updated photo and name to all placed extra players on courts
            Object.keys(lineupExtraPlayers).forEach(ck => {
                if (Array.isArray(lineupExtraPlayers[ck])) {
                    lineupExtraPlayers[ck].forEach(ep => {
                        if (ep.playerId === id || (ep.label && (ep.label === '#' + number || ep.label === String(number)))) {
                            ep.playerId = id;
                            ep.fullName = name;
                            ep.label = '#' + number;
                            ep.photo = photo;
                            ep.position = position;
                        }
                    });
                }
            });

            saveState();
            updateRosterCounters();
            renderRoster();
            if (activeLineupKey === 'summary') {
                renderSummaryView();
            } else if (activeLineupKey === 'live') {
                renderLiveView();
            } else {
                renderActiveLineupSlots();
                renderCourtBoards();
            }
            closeModal();
        });

        document.getElementById('team-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const teamNameInput = document.getElementById('team-name-input');
            const name = teamNameInput ? teamNameInput.value.trim() : '';
            if (!name) return;
            document.getElementById('team-modal')?.classList.remove('active');
            createNewTeam(name);
        });

        document.getElementById('btn-add-player')?.addEventListener('click', () => openModal());
        document.getElementById('btn-quick-add')?.addEventListener('click', () => openModal());

        // Photo & AI Import Modal Event Listeners (v59.0)
        document.getElementById('btn-import-photo')?.addEventListener('click', openPhotoModal);
        document.getElementById('btn-photo-add')?.addEventListener('click', openPhotoModal);
        document.getElementById('btn-close-photo-modal')?.addEventListener('click', () => {
            document.getElementById('photo-modal')?.classList.remove('active');
        });

        // Tab Switching
        document.getElementById('ai-tab-text-btn')?.addEventListener('click', () => switchAiTab('text'));
        document.getElementById('ai-tab-photo-btn')?.addEventListener('click', () => switchAiTab('photo'));

        // Gemini API Key Save
        document.getElementById('btn-save-gemini-key')?.addEventListener('click', () => {
            const input = document.getElementById('gemini-api-key-input');
            const keyStatus = document.getElementById('gemini-key-status');
            const val = (input?.value || '').trim();
            if (val) {
                localStorage.setItem('salibandy_gemini_api_key', val);
                if (keyStatus) keyStatus.innerHTML = '✅ <span style="color:#10b981;">Gemini API-avain tallennettu ja aktivoitu!</span>';
                showToast('Gemini API-avain tallennettu onnistuneesti! ✨');
            } else {
                localStorage.removeItem('salibandy_gemini_api_key');
                if (keyStatus) keyStatus.innerHTML = 'Avain poistettu. Käytetään sisäistä lukijaa.';
                showToast('Gemini API-avain poistettu.');
            }
        });

        // Text AI Parsing
        document.getElementById('btn-parse-ai-text')?.addEventListener('click', () => {
            const input = document.getElementById('ai-text-input');
            const val = input?.value?.trim() || '';
            if (!val) {
                showToast('Liitä ensin pelaajalista tai tekstiä kenttään.', 'warning');
                return;
            }

            const parsed = smartParseTextToPlayers(val);
            if (parsed.length === 0) {
                showToast('Tekstistä ei löytynyt tunnistettavia pelaajia. Kokeile muotoa: #10 Matti Meikäläinen (H)', 'warning');
                return;
            }

            tempOcrParsedPlayers = parsed;
            const textPanel = document.getElementById('ai-tab-text-panel');
            const photoPanel = document.getElementById('ai-tab-photo-panel');
            const photoPreviewStep = document.getElementById('photo-preview-step');

            if (textPanel) textPanel.style.display = 'none';
            if (photoPanel) photoPanel.style.display = 'none';
            renderOcrResults();
            if (photoPreviewStep) photoPreviewStep.style.display = 'block';
            showToast(`${parsed.length} pelaajaa tunnistettu tekstistä! 🎉`);
        });

        // Add Row Manually in Preview
        document.getElementById('btn-add-ocr-row')?.addEventListener('click', () => {
            tempOcrParsedPlayers.push({
                id: 'ocr_manual_' + Date.now(),
                name: '',
                number: 1,
                position: 'H'
            });
            renderOcrResults();
        });

        const photoFileInput = document.getElementById('photo-file-input');
        photoFileInput?.addEventListener('change', (e) => {
            const file = e.target.files?.[0];
            if (file) processPhotoFile(file);
        });

        const fileDropArea = document.getElementById('file-drop-area');
        if (fileDropArea) {
            fileDropArea.addEventListener('dragover', (e) => {
                e.preventDefault();
                fileDropArea.classList.add('drag-active');
            });
            fileDropArea.addEventListener('dragleave', () => {
                fileDropArea.classList.remove('drag-active');
            });
            fileDropArea.addEventListener('drop', (e) => {
                e.preventDefault();
                fileDropArea.classList.remove('drag-active');
                const file = e.dataTransfer?.files?.[0];
                if (file) processPhotoFile(file);
            });
        }

        // Global Paste Listener (Ctrl + V for images and screenshots)
        window.addEventListener('paste', (e) => {
            const photoModal = document.getElementById('photo-modal');
            if (!photoModal || !photoModal.classList.contains('active')) return;

            const items = (e.clipboardData || e.originalEvent?.clipboardData)?.items;
            if (!items) return;

            for (let i = 0; i < items.length; i++) {
                if (items[i].type.indexOf('image') !== -1) {
                    const file = items[i].getAsFile();
                    if (file) {
                        e.preventDefault();
                        switchAiTab('photo');
                        processPhotoFile(file);
                        showToast('Valokuva liitetty leikepöydältä! 📷');
                        return;
                    }
                }
            }
        });

        document.getElementById('btn-reselect-photo')?.addEventListener('click', () => {
            const textPanel = document.getElementById('ai-tab-text-panel');
            const photoPanel = document.getElementById('ai-tab-photo-panel');
            const oStatus = document.getElementById('ocr-status');
            const pPreview = document.getElementById('photo-preview-step');
            const fInput = document.getElementById('photo-file-input');
            const fDrop = document.getElementById('file-drop-area');

            if (pPreview) pPreview.style.display = 'none';
            if (oStatus) oStatus.style.display = 'none';
            if (fInput) fInput.value = '';
            if (fDrop) fDrop.style.display = 'block';

            if (activeAiImportTab === 'text') {
                if (textPanel) textPanel.style.display = 'block';
                if (photoPanel) photoPanel.style.display = 'none';
            } else {
                if (textPanel) textPanel.style.display = 'none';
                if (photoPanel) photoPanel.style.display = 'block';
            }
        });

        document.getElementById('btn-confirm-ocr-import')?.addEventListener('click', () => {
            const ocrRows = document.querySelectorAll('#ocr-results-list .ocr-item-row');
            let addedCount = 0;

            ocrRows.forEach(row => {
                const numInput = row.querySelector('.ocr-num-input');
                const nameInput = row.querySelector('.ocr-name-input');
                const posInput = row.querySelector('.ocr-pos-input');

                const number = numInput ? parseInt(numInput.value, 10) : NaN;
                const name = nameInput ? nameInput.value.trim() : '';
                const position = posInput ? posInput.value : 'H';

                if (name && !isNaN(number)) {
                    // Check if player already exists in roster by ID or exact name
                    const existingIdx = roster.findIndex(p => p.number === number && p.name.toLowerCase() === name.toLowerCase());
                    if (existingIdx >= 0) {
                        roster[existingIdx].position = position;
                        roster[existingIdx].positions = [position];
                    } else {
                        roster.push({
                            id: 'p_ai_' + Date.now() + '_' + addedCount + '_' + Math.random().toString(36).slice(2, 5),
                            name: name,
                            number: number,
                            position: position,
                            positions: [position],
                            isLoan: false,
                            notes: 'Tuotu tekoälyllä ✨'
                        });
                    }
                    addedCount++;
                }
            });

            if (addedCount > 0) {
                if (currentTeamId) {
                    try { localStorage.setItem('salibandy_user_added_players_' + currentTeamId, 'true'); } catch(e) {}
                }
                saveState();
                updateRosterCounters();
                renderRoster();
                if (activeLineupKey === 'live') renderLiveView();
                document.getElementById('photo-modal')?.classList.remove('active');
                showToast(`${addedCount} pelaajaa tallennettu rinkiin! 🎉`);
            } else {
                showToast('Ei lisättäviä pelaajia. Tarkista että jokaisella pelaajalla on nimi ja numero.');
            }
        });

        document.getElementById('roster-search')?.addEventListener('input', (e) => {
            searchQuery = e.target.value;
            renderRoster();
        });

        // Multi-select Roster Filter Pills
        const filterContainer = document.getElementById('roster-filter-pills');
        if (filterContainer) {
            filterContainer.addEventListener('click', (e) => {
                const btn = e.target.closest('.pill-btn');
                if (!btn) return;
                const filterKey = btn.dataset.filter;
                if (!filterKey) return;

                if (filterKey === 'all') {
                    activeFilters.clear();
                    activeFilters.add('all');
                } else {
                    activeFilters.delete('all');
                    if (activeFilters.has(filterKey)) {
                        activeFilters.delete(filterKey);
                    } else {
                        activeFilters.add(filterKey);
                    }
                    if (activeFilters.size === 0) {
                        activeFilters.add('all');
                    }
                }

                filterContainer.querySelectorAll('.pill-btn').forEach(b => {
                    const k = b.dataset.filter;
                    if (activeFilters.has(k)) {
                        b.classList.add('active');
                    } else {
                        b.classList.remove('active');
                    }
                });

                renderRoster();
            });
        }

        let rosterCardClickTimer = null;
        let lastRosterClickId = null;
        let lastRosterClickTime = 0;

        document.getElementById('roster-list-container')?.addEventListener('click', (e) => {
            const actionBtn = e.target.closest('.mini-action-btn');
            if (actionBtn) {
                const action = actionBtn.dataset.action;
                const id = actionBtn.dataset.id;
                if (action === 'edit') {
                    const player = roster.find(p => p.id === id);
                    if (player) openModal(player);
                } else if (action === 'delete') {
                    deletePlayer(id);
                }
                return;
            }

            const tapAssignTrigger = e.target.closest('[data-action="tap-assign"]');
            if (tapAssignTrigger) {
                const id = tapAssignTrigger.dataset.id;
                const player = roster.find(p => p.id === id);
                if (!player) return;

                const now = Date.now();
                if (lastRosterClickId === id && (now - lastRosterClickTime < 380)) {
                    // Double click / double tap detected!
                    if (rosterCardClickTimer) clearTimeout(rosterCardClickTimer);
                    lastRosterClickTime = 0;
                    lastRosterClickId = null;
                    openModal(player);
                } else {
                    // First click, wait 260ms before opening assign modal to allow double click
                    lastRosterClickId = id;
                    lastRosterClickTime = now;
                    if (rosterCardClickTimer) clearTimeout(rosterCardClickTimer);
                    rosterCardClickTimer = setTimeout(() => {
                        openAssignModal(player);
                    }, 260);
                }
            }
        });

        // Setup Roster Panel as drop receiver for removing players from slots
        const rosterPanelSection = document.getElementById('roster-panel-section');
        const rosterListCont = document.getElementById('roster-list-container');
        [rosterPanelSection, rosterListCont].forEach(el => {
            if (!el) return;
            el.addEventListener('dragover', (e) => {
                let dragData = null;
                try {
                    const raw = e.dataTransfer ? e.dataTransfer.getData('application/json') : null;
                    if (raw) dragData = JSON.parse(raw);
                } catch(err) {}
                const source = draggedLineupSlot || draggedLiveSlot || dragData;
                if (source && (source.sourceLineup || source.type === 'slot-player')) {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    el.classList.add('drag-bank-hover');
                }
            });
            el.addEventListener('dragleave', (e) => {
                if (!el.contains(e.relatedTarget)) {
                    el.classList.remove('drag-bank-hover');
                }
            });
            el.addEventListener('drop', (e) => {
                el.classList.remove('drag-bank-hover');
                let dragData = null;
                try {
                    const raw = e.dataTransfer ? e.dataTransfer.getData('application/json') : null;
                    if (raw) dragData = JSON.parse(raw);
                } catch(err) {}
                const source = draggedLineupSlot || draggedLiveSlot || dragData;
                if (source && (source.sourceLineup || source.type === 'slot-player')) {
                    e.preventDefault();
                    e.stopPropagation();
                    executeRemoveFromSlotEverywhere(source);
                    draggedLineupSlot = null;
                    draggedLiveSlot = null;
                    draggedRosterPlayerId = null;
                }
            });
        });

        document.getElementById('lineup-slots-container')?.addEventListener('click', (e) => {
            const removeBtn = e.target.closest('[data-action="remove-slot"]');
            if (removeBtn) {
                e.stopPropagation();
                const pos = removeBtn.dataset.pos;
                lineups[activeLineupKey][pos] = '';
                saveState(true);
                renderActiveLineupSlots();
                renderCourtBoards();
                renderRoster();
                showToast(`Pelaaja poistettu paikasta ${pos} ✕`);
                return;
            }

            const removeReserveBtn = e.target.closest('[data-action="remove-reserve"]');
            if (removeReserveBtn) {
                e.stopPropagation();
                const pos = removeReserveBtn.dataset.pos;
                const rId = removeReserveBtn.dataset.reserveId;
                if (pos === 'general') {
                    removeGeneralReserve(activeLineupKey, rId);
                } else {
                    removePosReserve(activeLineupKey, pos, rId);
                }
                saveState(true);
                renderActiveLineupSlots();
                renderRoster();
                showToast('Varamies poistettu.');
                return;
            }

            const addPosReserveBtn = e.target.closest('[data-action="open-add-reserve"]');
            if (addPosReserveBtn) {
                e.stopPropagation();
                const pos = addPosReserveBtn.dataset.pos;
                openSlotPickerModal(activeLineupKey, pos, true);
                return;
            }

            const addGenReserveBtn = e.target.closest('[data-action="open-add-general-reserve"]');
            if (addGenReserveBtn) {
                e.stopPropagation();
                openSlotPickerModal(activeLineupKey, 'general', true);
                return;
            }

            const slotEl = e.target.closest('.lineup-slot');
            if (slotEl) {
                if (justDroppedGlobal || slotEl._justDragged || slotEl._justDropped) {
                    slotEl._justDragged = false;
                    slotEl._justDropped = false;
                    return;
                }
                const pos = slotEl.dataset.position;
                if (pos) openSlotPickerModal(activeLineupKey, pos, false);
            }
        });

        document.addEventListener('pointerdown', (e) => {
            if (!e.target.closest('.court-player-node, .court-extra-player-node, .court-ball-node, .court-cone-node, .court-opponent-node, .court-rect-node, .court-line-node, .line-endpoint-handle, button')) {
                selectCourtElement(null);
            }
        });

        window.addEventListener('dragend', () => {
            draggedLineupSlot = null;
            draggedLiveSlot = null;
            draggedRosterPlayerId = null;
            isAnyDraggingActive = false;
            document.querySelectorAll('.is-dragging, .drag-target-hover, .drag-swap-hover, .drag-bank-hover, .tab-drag-hover').forEach(el => {
                el.classList.remove('is-dragging', 'drag-target-hover', 'drag-swap-hover', 'drag-bank-hover', 'tab-drag-hover');
            });
        });

        document.getElementById('btn-clear-pitch')?.addEventListener('click', async () => {
            const lName = getLineupName(activeLineupKey);
            const ok = Core
                ? await Core.showAppConfirm({ title: 'Tyhjennä kentällinen', message: `Tyhjennetäänkö ${lName} kaikilta alustoilta?`, confirmText: 'Tyhjennä', danger: true })
                : confirm(`Tyhjennetäänkö ${lName} kaikilta alustoilta?`);
            if (ok) {
                pushLineupUndoSnapshot();
                lineups[activeLineupKey] = createEmptyLineupSlots();
                saveState(true);
                renderActiveLineupSlots();
                renderCourtBoards();
                renderRoster();
                showToast('Kentällinen tyhjennetty.');
            }
        });

        document.getElementById('btn-toggle-labels')?.addEventListener('click', () => {
            if (labelMode === 'photo') {
                labelMode = 'full';
            } else if (labelMode === 'full') {
                labelMode = 'num';
            } else if (labelMode === 'num') {
                labelMode = 'name';
            } else {
                labelMode = 'photo';
            }
            localStorage.setItem('salibandy_label_mode', labelMode);
            applyThemeAndSettings();
            renderCourtBoards();
        });

        document.getElementById('btn-export-text')?.addEventListener('click', () => openExportTextModal(null));
        document.getElementById('btn-copy-this-lineup')?.addEventListener('click', () => openExportTextModal(activeLineupKey));


        // EXPORT PREVIEW MODAL EVENTS
        document.getElementById('btn-close-export-modal')?.addEventListener('click', () => {
            document.getElementById('export-modal')?.classList.remove('active');
        });
        document.getElementById('btn-close-export-modal-bottom')?.addEventListener('click', () => {
            document.getElementById('export-modal')?.classList.remove('active');
        });

        document.getElementById('btn-copy-export-modal')?.addEventListener('click', () => {
            const textarea = document.getElementById('export-modal-textarea');
            if (textarea && textarea.value) {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(textarea.value).then(() => {
                        showToast('Kentälliset kopioitu leikepöydälle! 📋');
                    }).catch(() => {
                        textarea.select();
                        document.execCommand('copy');
                        showToast('Kentälliset kopioitu leikepöydälle! 📋');
                    });
                } else {
                    textarea.select();
                    document.execCommand('copy');
                    showToast('Kentälliset kopioitu leikepöydälle! 📋');
                }
            }
        });

        document.getElementById('btn-wa-export-modal')?.addEventListener('click', () => {
            const textarea = document.getElementById('export-modal-textarea');
            if (textarea && textarea.value) {
                const text = encodeURIComponent(textarea.value);
                window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
            }
        });

        // SHARE MODAL EVENTS
        document.getElementById('btn-open-share-modal')?.addEventListener('click', openShareModal);
        document.getElementById('btn-close-share-modal')?.addEventListener('click', () => {
            document.getElementById('share-modal')?.classList.remove('active');
        });
        document.getElementById('btn-close-share-modal-bottom')?.addEventListener('click', () => {
            document.getElementById('share-modal')?.classList.remove('active');
        });

        document.getElementById('btn-copy-coach-link')?.addEventListener('click', () => {
            const input = document.getElementById('share-link-coach');
            if (input && input.value) {
                navigator.clipboard.writeText(input.value);
                showToast('Valmentajalinki kopioitu leikepöydälle! 📋');
            }
        });

        document.getElementById('btn-copy-viewer-link')?.addEventListener('click', () => {
            const input = document.getElementById('share-link-viewer');
            if (input && input.value) {
                navigator.clipboard.writeText(input.value);
                showToast('Katselulinkki kopioitu leikepöydälle! 📋');
            }
        });

        document.getElementById('btn-wa-coach-link')?.addEventListener('click', () => {
            const input = document.getElementById('share-link-coach');
            const curTeam = teams.find(t => t.id === currentTeamId);
            const tName = curTeam ? curTeam.name : 'Joukkue';
            if (input && input.value) {
                const text = encodeURIComponent(`Tässä ${tName} -valmentajalinki (muokkausoikeus): ${input.value}`);
                window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
            }
        });

        document.getElementById('btn-wa-viewer-link')?.addEventListener('click', () => {
            const input = document.getElementById('share-link-viewer');
            const curTeam = teams.find(t => t.id === currentTeamId);
            const tName = curTeam ? curTeam.name : 'Joukkue';
            if (input && input.value) {
                const text = encodeURIComponent(`Tässä ${tName} -kentälliset ja taktiikat (katselulinkki): ${input.value}`);
                window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
            }
        });

        document.getElementById('btn-regenerate-share-link')?.addEventListener('click', async () => {
            const curTeam = teams.find(t => t.id === currentTeamId);
            if (!curTeam) return;
            const ok = Core
                ? await Core.showAppConfirm({ title: 'Luo uusi jakotunniste', message: 'Luodaanko uusi jakotunniste ja muokkausavain? Vanhat jakolinkit lakkaavat toimimasta.', confirmText: 'Luo uusi', danger: true })
                : confirm('Luodaanko uusi jakotunniste? Vanhat jakolinkit lakkaavat toimimasta.');
            if (ok) {
                curTeam.shareId = 'st_' + currentTeamId.replace(/[^a-zA-Z0-9]/g, '') + '_' + Math.random().toString(36).substr(2, 6);
                if (Core) curTeam.editKey = Core.generateEditKey();
                saveState();
                openShareModal();
                showToast('Uusi jakotunniste ja avain luotu! 🔄');
            }
        });

        // SETTINGS MODAL EVENTS
        document.getElementById('btn-open-settings-modal')?.addEventListener('click', openSettingsModal);
        document.getElementById('btn-close-settings-modal')?.addEventListener('click', () => {
            document.getElementById('settings-modal')?.classList.remove('active');
        });
        document.getElementById('btn-close-settings-done')?.addEventListener('click', () => {
            document.getElementById('settings-modal')?.classList.remove('active');
        });

        // Theme selector buttons
        document.querySelectorAll('.theme-opt-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                appTheme = btn.dataset.theme;
                localStorage.setItem('salibandy_theme', appTheme);
                applyThemeAndSettings();
                showToast(`Teema asetettu: ${appTheme === 'dark' ? 'Tumma 🌙' : appTheme === 'light' ? 'Vaalea ☀️' : 'Automaatti 💻'}`);
            });
        });

        // Court color swatches
        document.querySelectorAll('.color-swatch-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                courtColor = btn.dataset.courtColor;
                localStorage.setItem('salibandy_court_color', courtColor);
                applyThemeAndSettings();
                showToast(`Pelialustan väri asetettu! 🏟️`);
            });
        });

        // Label mode buttons
        document.querySelectorAll('.label-opt-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                labelMode = btn.dataset.label;
                localStorage.setItem('salibandy_label_mode', labelMode);
                applyThemeAndSettings();
                renderCourtBoards();
                showToast(`Pelaajatunnisteen esitys päivitetty: ${labelMode}`);
            });
        });

        // Backup and Restore
        document.getElementById('btn-export-backup-json')?.addEventListener('click', exportBackupJson);
        document.getElementById('btn-trigger-restore-json')?.addEventListener('click', () => {
            document.getElementById('backup-file-input')?.click();
        });
        document.getElementById('backup-file-input')?.addEventListener('change', (e) => {
            const file = e.target.files?.[0];
            if (file) {
                restoreBackupJson(file);
                e.target.value = '';
            }
        });

        // ==========================================
        // TEAM CUSTOMIZATION LISTENERS (v37.0)
        // ==========================================
        document.getElementById('btn-customize-team')?.addEventListener('click', openTeamCustomizeModal);
        document.getElementById('header-team-logo-wrapper')?.addEventListener('click', openTeamCustomizeModal);
        document.getElementById('btn-close-team-customize-modal')?.addEventListener('click', () => {
            document.getElementById('team-customize-modal')?.classList.remove('active');
        });
        document.getElementById('btn-save-team-customize')?.addEventListener('click', saveTeamCustomize);

        document.getElementById('btn-upload-team-logo')?.addEventListener('click', () => {
            document.getElementById('team-logo-file-input')?.click();
        });

        document.getElementById('team-logo-file-input')?.addEventListener('change', (e) => {
            const file = e.target.files?.[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (evt) => {
                    const img = new Image();
                    img.onload = () => {
                        const canvas = document.createElement('canvas');
                        const size = 256;
                        canvas.width = size;
                        canvas.height = size;
                        const ctx = canvas.getContext('2d');
                        const minDim = Math.min(img.width, img.height);
                        const sx = (img.width - minDim) / 2;
                        const sy = (img.height - minDim) / 2;
                        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
                        const webp = canvas.toDataURL('image/webp', 0.75);
                        tempTeamLogo = (webp && webp.startsWith('data:image/webp')) ? webp : canvas.toDataURL('image/jpeg', 0.78);
                        updateLogoPreviewDisplay();
                    };
                    img.src = evt.target.result;
                };
                reader.readAsDataURL(file);
                e.target.value = '';
            }
        });

        document.getElementById('btn-remove-team-logo')?.addEventListener('click', () => {
            tempTeamLogo = '🏑';
            updateLogoPreviewDisplay();
        });

        document.querySelectorAll('.logo-preset-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                tempTeamLogo = btn.dataset.icon;
                updateLogoPreviewDisplay();
            });
        });

        const custPrimaryColorInput = document.getElementById('cust-primary-color');
        const custPrimaryColorText = document.getElementById('cust-primary-color-text');
        custPrimaryColorInput?.addEventListener('input', (e) => {
            tempPrimaryColor = e.target.value;
            if (custPrimaryColorText) custPrimaryColorText.textContent = tempPrimaryColor;
        });

        const custMvColorInput = document.getElementById('cust-mv-color');
        const custMvColorText = document.getElementById('cust-mv-color-text');
        custMvColorInput?.addEventListener('input', (e) => {
            tempMvColor = e.target.value;
            if (custMvColorText) custMvColorText.textContent = tempMvColor;
        });

        document.querySelectorAll('#chips-primary-color .color-chip').forEach(chip => {
            chip.addEventListener('click', () => {
                tempPrimaryColor = chip.dataset.color;
                if (custPrimaryColorInput) custPrimaryColorInput.value = tempPrimaryColor;
                if (custPrimaryColorText) custPrimaryColorText.textContent = tempPrimaryColor;
            });
        });

        document.querySelectorAll('#chips-mv-color .color-chip').forEach(chip => {
            chip.addEventListener('click', () => {
                tempMvColor = chip.dataset.color;
                if (custMvColorInput) custMvColorInput.value = tempMvColor;
                if (custMvColorText) custMvColorText.textContent = tempMvColor;
            });
        });

        document.querySelectorAll('.token-style-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.token-style-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                tempTokenStyle = btn.dataset.style;
            });
        });

        document.querySelectorAll('.rink-style-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.rink-style-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                tempRinkColor = btn.dataset.rink;
            });
        });

        // ==========================================
        // MATCH INFO LISTENERS (v37.0)
        // ==========================================
        document.getElementById('btn-open-match-modal')?.addEventListener('click', openMatchModal);
        document.getElementById('btn-close-match-modal')?.addEventListener('click', () => {
            document.getElementById('match-info-modal')?.classList.remove('active');
        });
        document.getElementById('match-info-form')?.addEventListener('submit', saveMatchInfo);
        document.getElementById('btn-clear-match-info')?.addEventListener('click', clearMatchInfo);
        document.getElementById('btn-toggle-match-banner')?.addEventListener('click', () => {
            const curTeam = teams.find(t => t.id === currentTeamId);
            if (curTeam) {
                if (!curTeam.matchInfo) curTeam.matchInfo = {};
                curTeam.matchInfo.showBanner = !curTeam.matchInfo.showBanner;
                saveState();
                applyThemeAndSettings();
            }
        });

        // ==========================================
        // TACTICAL PRESETS LISTENERS (v37.0)
        // ==========================================
        document.getElementById('btn-close-tactical-presets-modal')?.addEventListener('click', () => {
            document.getElementById('tactical-presets-modal')?.classList.remove('active');
        });
        document.getElementById('btn-close-tactical-presets-bottom')?.addEventListener('click', () => {
            document.getElementById('tactical-presets-modal')?.classList.remove('active');
        });

        document.getElementById('tactical-presets-grid')?.addEventListener('click', (e) => {
            const applyBtn = e.target.closest('[data-action="apply-preset"]');
            if (applyBtn) {
                const preset = applyBtn.dataset.preset;
                applyTacticalPreset(targetCourtIdForPreset, preset);
            }
        });

        if (typeof window !== 'undefined') {
            let resizeDebounceTimer = null;
            window.addEventListener('resize', () => {
                if (resizeDebounceTimer) clearTimeout(resizeDebounceTimer);
                resizeDebounceTimer = setTimeout(() => {
                    const page = getCurrentPage();
                    if (page && page.courts) {
                        page.courts.forEach(court => {
                            const courtContainer = document.getElementById(`floorball-court-${court.id}`);
                            const canvasEl = document.getElementById(`tactic-canvas-${court.id}`);
                            if (courtContainer && canvasEl && typeof canvasEl.getContext === 'function') {
                                const courtRect = courtContainer.getBoundingClientRect();
                                if (courtRect.width > 0 && courtRect.height > 0) {
                                    canvasEl.width = courtRect.width;
                                    canvasEl.height = courtRect.height;
                                    const ctxEl = canvasEl.getContext('2d');
                                    if (ctxEl) drawCanvasLinesForInstance(court.id, canvasEl, ctxEl);
                                }
                            }
                        });
                    }
                }, 120);
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && activeFullscreenCourtId) {
                    toggleFullscreenCourt(activeFullscreenCourtId);
                }
            });
        }
    }

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', init);
        } else {
            init();
        }
    }

})();
