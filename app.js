    /* =========================================================================
       MESA CEGA — POKER CLUB (TEXAS HOLD'EM + BARALHO FÍSICO + IA)
       ========================================================================= */

    // ---------- 1. CONSTANTES E ELENCO DE 8 PERSONAGENS ----------
    const STORAGE_KEY = 'mesa_cega_club_v1';
    const SUITS = ['s', 'h', 'd', 'c'];
    const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
    const RANK_VALUE = { '2':2,'3':3,'4':4,'5':5,'6':6,'7':7,'8':8,'9':9,'T':10,'J':11,'Q':12,'K':13,'A':14 };
    const SUIT_SYMBOL = { s: '♠', h: '♥', d: '♦', c: '♣' };

    const DEFAULT_ROSTER = [
        {
            id: 'valdir', name: 'Valdir "Rocha"', style: 'Tight-Passive', color: '#64748b', emoji: '🪨',
            stats: { agg: 25, bluff: 10, risk: 20 },
            prompt: 'Você é Valdir "Rocha", jogador muito cauteloso (Tight-Passive). Só entra em potes com cartas boas, quase nunca blefa, prefere dar check/call e só dá raise com mão muito forte. Fale pouco e de forma séria.'
        },
        {
            id: 'camila', name: 'Camila "Navalha"', style: 'Tight-Aggressive', color: '#e11d48', emoji: '🗡️',
            stats: { agg: 85, bluff: 55, risk: 65 },
            prompt: 'Você é Camila "Navalha", jogadora seletiva e cirúrgica (Tight-Aggressive / Shark). Pune fraqueza, faz apostas bem calculadas e adora pressionar no river. Fala curta, confiante e afiada.'
        },
        {
            id: 'beto', name: 'Beto "Fumaça"', style: 'Loose-Aggressive', color: '#f59e0b', emoji: '💨',
            stats: { agg: 80, bluff: 90, risk: 80 },
            prompt: 'Você é Beto "Fumaça", malandro e blefeiro (Loose-Aggressive). Entra em muitos potes, adora dar raise em mesas perigosas e contar história para assustar os outros. Fala bem-humorada e provocadora.'
        },
        {
            id: 'lurdes', name: 'Dona Lurdes', style: 'Calling Station', color: '#a855f7', emoji: '☕',
            stats: { agg: 20, bluff: 15, risk: 45 },
            prompt: 'Você é Dona Lurdes, simpática mas teimosa (Calling Station). Adora pagar para ver o river, muito difícil de assustar com blefe, raramente dá raise a menos que tenha um monstro. Fala acolhedora de tia de clube.'
        },
        {
            id: 'rafa', name: 'Rafa "Coringa"', style: 'Maníaco / Alto Risco', color: '#10b981', emoji: '🃏',
            stats: { agg: 95, bluff: 80, risk: 95 },
            prompt: 'Você é Rafa "Coringa", imprevisível e de altíssimo risco (Maníaco). Adora jogadas ousadas, overbets e all-ins fora do padrão para causar caos na mesa. Fala agitada e divertida.'
        },
        {
            id: 'tadeu', name: 'Tadeu "Lobo"', style: 'Tricky / Slow-play', color: '#3b82f6', emoji: '🐺',
            stats: { agg: 60, bluff: 65, risk: 55 },
            prompt: 'Você é Tadeu "Lobo", estrategista ardiloso (Tricky). Adora esconder mãos fortes dando check-call e armar armadilhas (check-raise) no turn ou river. Fala calma e misteriosa.'
        },
        {
            id: 'nanda', name: 'Nanda "Fria"', style: 'Equilibrada / GTO', color: '#06b6d4', emoji: '🧊',
            stats: { agg: 70, bluff: 50, risk: 50 },
            prompt: 'Você é Nanda "Fria", jogadora matemática e equilibrada. Calcula pot odds, difícil de ler, blefa na medida certa e não se abala. Fala objetiva e analítica.'
        },
        {
            id: 'arnaldo', name: 'Seu Arnaldo', style: 'Old-School', color: '#d97706', emoji: '🎩',
            stats: { agg: 65, bluff: 35, risk: 40 },
            prompt: 'Você é Seu Arnaldo, veterano das antigas (Old-School). Respeita muito pares altos e Ás-Rei, gosta de mini-raises clássicos e provoca os mais novos na mesa. Fala nostálgica.'
        }
    ];

    const ACHIEVEMENTS_DEF = [
        { id: 'first_win', icon: '🩸', name: 'Primeira Sangria', desc: 'Vença sua primeira mão na mesa' },
        { id: 'hot_streak', icon: '🔥', name: 'Pé Quente', desc: 'Vença 3 mãos seguidas' },
        { id: 'whale_pot', icon: '🐳', name: 'Baleia', desc: 'Ganhe um pote acima de $500' },
        { id: 'monster_hand', icon: '👑', name: 'Mão Monstro', desc: 'Faça Full House ou melhor' },
        { id: 'allin_survivor', icon: '⚡', name: 'Sobrevivente All-In', desc: 'Vença uma mão indo All-In' },
        { id: 'club_leader', icon: '🏆', name: 'Líder do Clube', desc: 'Assuma o #1 do ranking de saldo' }
    ];

    // ---------- 2. ESTADO PERSISTENTE DO CLUBE + POOL DE PROVEDORES DE IA ----------
    const HEALTH_KEY = 'mesa_cega_pool_health_v2';

    // Endpoint e modelo padrão da DeepSeek via SandBase (OpenAI compatível).
    const SANDBASE_CHAT_URL = 'https://api.sandbase.ai/v1/chat/completions';
    const SANDBASE_DEEPSEEK_MODEL = 'deepseek/deepseek-v4.1-flash-1214-free';
    const LEGACY_DEEPSEEK_HOST = /^https?:\/\/(www\.)?api\.deepseek\.com(\/|$)/i;

    // Provedores recomendados: gratuitos com chave própria, DeepSeek via SandBase e IA local sem API.
    const PROVIDER_PRESETS = [
        {
            id: 'gemini', label: 'Google Gemini Flash', kind: 'gemini', tone: 'emerald',
            badge: 'Grátis · cota diária', model: 'gemini-3-flash-preview', baseUrl: '',
            desc: 'Free tier do Google AI Studio — limites por modelo, renovados à meia-noite do Pacífico. Também serve de reserva para leitura de fotos.',
            keyUrl: 'https://aistudio.google.com/app/apikey', keyCta: 'Pegar chave grátis',
            keyPlaceholder: 'AIza...',
            modelHint: 'Ex.: gemini-3-flash-preview · gemini-2.5-flash · gemini-2.5-flash-lite'
        },
        {
            id: 'groq', label: 'Groq', kind: 'openai', tone: 'emerald',
            badge: 'Grátis · 100/dia por modelo', model: 'openai/gpt-oss-120b',
            baseUrl: 'https://api.groq.com/openai/v1/chat/completions',
            desc: 'Inferência muito rápida com modelos abertos. Plano gratuito sem cartão: ~10 req/min e 100 req/dia por modelo.',
            keyUrl: 'https://console.groq.com/keys', keyCta: 'Pegar chave grátis',
            keyPlaceholder: 'gsk_...',
            modelHint: 'Modelos grátis: openai/gpt-oss-120b · openai/gpt-oss-20b · qwen/qwen3.8-27b'
        },
        {
            id: 'openrouter', label: 'OpenRouter', kind: 'openai', tone: 'emerald',
            badge: 'Grátis · 50/dia', model: 'openrouter/free',
            baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
            desc: 'Uma chave dá acesso aos modelos :free (20 req/min e 50 req/dia; 1.000/dia após comprar US$ 10 em créditos).',
            keyUrl: 'https://openrouter.ai/keys', keyCta: 'Pegar chave grátis',
            keyPlaceholder: 'sk-or-v1-...',
            modelHint: 'Ex.: openrouter/free (roteador) · z-ai/glm-5.3:free · nvidia/nemotron-3-5-lightning:free'
        },
        {
            id: 'deepseek', label: 'DeepSeek via SandBase', kind: 'openai', tone: 'indigo',
            badge: 'Sua chave · SandBase', model: SANDBASE_DEEPSEEK_MODEL,
            baseUrl: SANDBASE_CHAT_URL,
            desc: 'API da DeepSeek servida pela SandBase, compatível com OpenAI. Use sua chave SandBase; se a cota ou os créditos acabarem, os outros provedores e a IA local assumem. A SandBase pode bloquear chamadas diretas do navegador por CORS — nesse caso use um proxy/endpoint compatível na Base URL ou a IA Local.',
            keyUrl: 'https://www.sandbase.ai/console/keys', keyCta: 'Pegar chave SandBase',
            keyPlaceholder: 'sk-...',
            modelHint: 'Ex.: deepseek/deepseek-v4.1-flash-1214-free (grátis) · deepseek/deepseek-v4.1-flash · deepseek/deepseek-v4.1-flash-1214 · deepseek/deepseek-v4-flash'
        },
        {
            id: 'local', label: 'IA Local Offline', kind: 'local', tone: 'gold',
            badge: 'Sem API · offline', model: 'mesa-cega-local-v2', baseUrl: '',
            desc: 'Motor próprio executado no navegador: avalia a mão, simula a equity contra os adversários, calcula pot odds e joga conforme o estilo de cada personagem.',
            keyUrl: '', keyCta: '', keyPlaceholder: '', modelHint: ''
        }
    ];

    let providerHealth = {};
    try { providerHealth = JSON.parse(localStorage.getItem(HEALTH_KEY) || '{}') || {}; } catch (e) { providerHealth = {}; }
    let poolCursor = 0; // cursor do ciclo round-robin entre provedores ativos

    function savePoolHealth() {
        try { localStorage.setItem(HEALTH_KEY, JSON.stringify(providerHealth)); } catch (e) {}
    }

    function getProviderMeta(p) {
        const preset = PROVIDER_PRESETS.find(x => x.id === p.id);
        return preset || {
            id: p.id, label: p.label || 'Provedor personalizado', kind: 'openai', tone: 'indigo',
            badge: 'Personalizado', desc: 'Endpoint compatível com OpenAI (Chat Completions). A chave é opcional para servidores locais.',
            keyUrl: '', keyCta: '', keyPlaceholder: 'opcional para servidor local', modelHint: ''
        };
    }

    function createDefaultProviders() {
        return PROVIDER_PRESETS.map(p => ({
            id: p.id, label: p.label, kind: p.kind, baseUrl: p.baseUrl || '',
            model: p.model, apiKey: '', enabled: true, builtin: true, custom: false
        }));
    }

    function normalizeChatCompletionsUrl(raw) {
        const value = String(raw || '').trim();
        if (!value) return '';
        try {
            const u = new URL(value);
            let path = u.pathname.replace(/\/+$/, '');
            if (!path) path = '/v1/chat/completions';
            else if (/\/v1$/i.test(path)) path += '/chat/completions';
            u.pathname = path;
            return u.toString();
        } catch (e) {
            return value;
        }
    }

    // Atualiza instalações antigas que apontavam para a API oficial da DeepSeek.
    function migrateDeepSeekProvider(p) {
        if (!p || p.id !== 'deepseek') return p;
        const rawUrl = String(p.baseUrl || '').trim();
        const model = String(p.model || '').trim();
        if (!rawUrl || LEGACY_DEEPSEEK_HOST.test(rawUrl)) {
            p.baseUrl = SANDBASE_CHAT_URL;
            p.model = (!model || /^deepseek-(chat|reasoner)$/i.test(model))
                ? SANDBASE_DEEPSEEK_MODEL
                : (model.includes('/') ? model : 'deepseek/' + model);
        } else if (/^https?:\/\/(api\.)?sandbase\.ai(\/|$)/i.test(rawUrl)) {
            p.baseUrl = normalizeChatCompletionsUrl(rawUrl) || SANDBASE_CHAT_URL;
            p.model = !model ? SANDBASE_DEEPSEEK_MODEL : (model.includes('/') ? model : 'deepseek/' + model);
        } else {
            p.baseUrl = normalizeChatCompletionsUrl(rawUrl) || rawUrl;
        }
        return p;
    }

    function normalizeProviders(cfg) {
        const c = cfg || {};
        let list;
        if (Array.isArray(c.providers) && c.providers.length) {
            list = c.providers.filter(Boolean).map(p => ({ ...p }));
        } else {
            list = createDefaultProviders();
        }
        // Garante que todos os provedores embutidos existam na lista
        PROVIDER_PRESETS.forEach(preset => {
            if (!list.some(p => p.id === preset.id)) {
                list.push({
                    id: preset.id, label: preset.label, kind: preset.kind,
                    baseUrl: preset.baseUrl || '', model: preset.model,
                    apiKey: '', enabled: true, builtin: true, custom: false
                });
            }
        });
        // Migra chaves antigas (versões anteriores guardavam só geminiKey / deepseekKey)
        const hasAnyPoolKey = list.some(p => (p.apiKey || '').toString().trim());
        if (!hasAnyPoolKey) {
            list.forEach(p => {
                if (p.id === 'gemini') {
                    if (c.geminiKey && !p.apiKey) p.apiKey = c.geminiKey;
                    if (c.geminiModel && !p.model) p.model = c.geminiModel;
                } else if (p.id === 'deepseek') {
                    if (c.deepseekKey && !p.apiKey) p.apiKey = c.deepseekKey;
                    if (c.deepseekUrl && !p.baseUrl) p.baseUrl = c.deepseekUrl;
                    if (c.deepseekModel && !p.model) p.model = c.deepseekModel;
                }
            });
        }
        return list.map(p => {
            const meta = PROVIDER_PRESETS.find(x => x.id === p.id);
            const builtin = Boolean(meta);
            let id = String(p.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
            if (!id) id = 'custom-' + Math.random().toString(36).slice(2, 8);
            if (!builtin && !p.id) id = 'custom-' + Math.random().toString(36).slice(2, 8);
            const kind = (p.kind === 'local' || (!p.kind && meta && meta.kind === 'local')) ? 'local'
                : (p.kind === 'gemini' || (!p.kind && meta && meta.kind === 'gemini')) ? 'gemini' : 'openai';
            const out = {
                id,
                label: String(p.label || (meta && meta.label) || 'Provedor personalizado').trim() || 'Provedor',
                kind,
                baseUrl: kind === 'local' ? '' : String(p.baseUrl || (meta && meta.baseUrl) || '').trim(),
                model: kind === 'local' ? String((meta && meta.model) || p.model || 'mesa-cega-local-v2') : String(p.model || (meta && meta.model) || '').trim(),
                apiKey: kind === 'local' ? '' : String(p.apiKey || '').trim(),
                enabled: p.enabled !== false,
                builtin,
                custom: !builtin
            };
            if (out.id === 'deepseek') migrateDeepSeekProvider(out);
            return out;
        });
    }

    // Mantém os campos legados sincronizados (backup/exportação e leitura Gemini)
    function syncLegacyAIConfig() {
        if (!clubData || !clubData.aiConfig) return;
        const list = clubData.aiConfig.providers || [];
        const g = list.find(p => p.id === 'gemini');
        const d = list.find(p => p.id === 'deepseek');
        if (g) {
            clubData.aiConfig.geminiKey = g.apiKey || '';
            clubData.aiConfig.geminiModel = g.model || 'gemini-3-flash-preview';
        }
        if (d) {
            clubData.aiConfig.deepseekKey = d.apiKey || '';
            clubData.aiConfig.deepseekUrl = d.baseUrl || SANDBASE_CHAT_URL;
            clubData.aiConfig.deepseekModel = d.model || SANDBASE_DEEPSEEK_MODEL;
        }
    }

    let clubData = loadClubData();
    syncLegacyAIConfig();

    function createDefaultClubData() {
        const profiles = {
            human: { id: 'human', name: 'Você', bankroll: 1000, hands: 0, wins: 0, biggestPot: 0, rebuys: 0 }
        };
        DEFAULT_ROSTER.forEach(c => {
            profiles[c.id] = { id: c.id, name: c.name, bankroll: 1000, hands: 0, wins: 0, biggestPot: 0, rebuys: 0 };
        });
        return {
            profiles,
            seatedIds: ['valdir', 'camila', 'beto'], // 3 IAs padrão
            livingTable: true,
            smallBlind: 10,
            bigBlind: 20,
            handCount: 0,
            winStreak: 0,
            records: {
                biggestPot: { value: 0, winner: '-' },
                bestHand: { rank: 0, name: '-', winner: '-' },
                bestStreak: { value: 0, winner: 'Você' },
                biggestBluff: { value: 0, winner: '-' }
            },
            achievements: [],
            aiConfig: {
                providers: createDefaultProviders(),
                engineMode: 'pool',
                showEngines: false,
                visionMode: 'local',
                geminiKey: '',
                geminiModel: 'gemini-3-flash-preview',
                deepseekUrl: SANDBASE_CHAT_URL,
                deepseekKey: '',
                deepseekModel: SANDBASE_DEEPSEEK_MODEL
            }
        };
    }

    function loadClubData() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return createDefaultClubData();
            const parsed = JSON.parse(raw);
            const def = createDefaultClubData();
            // Mescla segura para garantir novos campos
            const merged = {
                ...def,
                ...parsed,
                profiles: { ...def.profiles, ...(parsed.profiles || {}) },
                records: { ...def.records, ...(parsed.records || {}) },
                aiConfig: { ...def.aiConfig, ...(parsed.aiConfig || {}) }
            };
            merged.aiConfig.providers = normalizeProviders(merged.aiConfig);
            merged.aiConfig.engineMode = 'pool';
            return merged;
        } catch (e) {
            return createDefaultClubData();
        }
    }

    function saveClubData() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(clubData));
        } catch (e) {
            console.warn('Erro ao salvar localStorage:', e);
        }
    }

    // ---------- 3. ESTADO DA MÃO ATUAL ----------
    let game = {
        phase: 'idle', // idle, deal_ai, preflop, scan_flop, flop, scan_turn, turn, scan_river, river, scan_human_showdown, showdown
        players: [], // { id, name, isHuman, stack, holeCards:[], bet:0, totalBet:0, folded:false, allIn:false, acted:false, engine:'gemini'|'deepseek'|'local', talk:'', lastAction:'' }
        dealerIdx: 0,
        turnIdx: -1,
        pot: 0,
        currentBet: 0,
        minRaise: 20,
        communityCards: [],
        usedCards: new Set(), // Validação rigorosa de baralho físico único
        scanQueue: [], // Lista de alvos de escaneamento
        currentScanTask: null, // { type:'ai_hole'|'board'|'human_showdown', playerId, count, blind, label }
        handHistory: [],
        talkHistory: [], // falas orgânicas ditas pelas IAs nesta mão
        aiThinking: false
    };

    // ---------- 4. ÁUDIO SINTÉTICO (WEB AUDIO API) ----------
    let isMuted = false;
    try { isMuted = localStorage.getItem('mesa_cega_muted') === '1'; } catch (e) {}
    let audioCtx = null;

    // estado auxiliar de animação da mesa (não persistido)
    let uiState = { commShown: 0, revealedAi: new Set() };

    function getAudioCtx() {
        if (!audioCtx) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) audioCtx = new Ctx();
        }
        if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
        return audioCtx;
    }

    function tone(ctx, freq, start, dur, type = 'sine', vol = 0.1, endFreq = null) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.connect(g); g.connect(ctx.destination);
        o.type = type;
        o.frequency.setValueAtTime(freq, start);
        if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
        g.gain.setValueAtTime(0.0001, start);
        g.gain.exponentialRampToValueAtTime(vol, start + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        o.start(start); o.stop(start + dur + 0.02);
    }

    function playSound(type) {
        if (isMuted) return;
        try {
            const ctx = getAudioCtx();
            if (!ctx) return;
            const now = ctx.currentTime;
            if (type === 'chip') {
                tone(ctx, 1900, now, 0.06, 'triangle', 0.1, 1100);
                tone(ctx, 2400, now + 0.035, 0.05, 'triangle', 0.06, 1500);
            } else if (type === 'card') {
                tone(ctx, 520, now, 0.09, 'sine', 0.07, 160);
            } else if (type === 'beep') {
                tone(ctx, 880, now, 0.1, 'sine', 0.12);
                tone(ctx, 1180, now + 0.09, 0.16, 'sine', 0.12);
            } else if (type === 'win') {
                [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
                    tone(ctx, f, now + i * 0.085, 0.42, 'triangle', 0.11);
                    tone(ctx, f * 2, now + i * 0.085, 0.3, 'sine', 0.035);
                });
                for (let i = 0; i < 6; i++) tone(ctx, 2200 + Math.random() * 1800, now + 0.45 + i * 0.06, 0.12, 'sine', 0.03);
            } else if (type === 'lose') {
                tone(ctx, 392, now, 0.22, 'triangle', 0.07, 330);
                tone(ctx, 294, now + 0.18, 0.32, 'triangle', 0.07, 247);
            }
        } catch (e) {}
    }

    function toggleMute() {
        isMuted = !isMuted;
        try { localStorage.setItem('mesa_cega_muted', isMuted ? '1' : '0'); } catch (e) {}
        applyMuteUI();
    }

    function applyMuteUI() {
        const btn = document.getElementById('btn-mute');
        if (btn) {
            btn.classList.toggle('is-muted', isMuted);
            btn.setAttribute('aria-pressed', isMuted ? 'true' : 'false');
        }
    }

    // ---------- 5. UTILITÁRIOS DE UI & TOASTS ----------
    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function showToast(msg, type = 'info') {
        const container = document.getElementById('toast-container');
        const el = document.createElement('div');
        const tone = ['success', 'warn', 'error'].includes(type) ? type : 'info';
        el.className = `toast toast--${tone}`;
        el.textContent = msg;
        container.appendChild(el);
        while (container.children.length > 4) container.firstElementChild.remove();
        setTimeout(() => {
            el.classList.add('is-leaving');
            setTimeout(() => el.remove(), 320);
        }, 3800);
    }

    function addLog(msg, tone = 'normal') {
        const log = document.getElementById('game-log');
        const line = document.createElement('div');
        const toneClass = tone === 'gold' ? 'log-line--gold' : tone === 'emerald' ? 'log-line--emerald' : tone === 'rose' ? 'log-line--rose' : tone === 'talk' ? 'log-line--talk' : '';
        line.className = `log-line ${toneClass}`.trim();
        line.textContent = msg;
        log.appendChild(line);
        while (log.children.length > 160) log.firstElementChild.remove();
        log.scrollTop = log.scrollHeight;
    }

    function syncScrollLock() {
        const anyOpen = Array.from(document.querySelectorAll('.modal')).some(m => !m.classList.contains('hidden'));
        document.body.classList.toggle('no-scroll', anyOpen);
    }

    function openModal(id) {
        if (id === 'modal-club') renderClubModal();
        if (id === 'modal-records') renderRecordsModal();
        if (id === 'modal-settings') loadSettingsIntoForm();
        if (id === 'modal-pair') initHostPeerIfNeeded();
        Array.from(document.querySelectorAll('.modal')).forEach(m => { if (m.id !== id) m.classList.add('hidden'); });
        document.getElementById(id).classList.remove('hidden');
        syncScrollLock();
    }

    function closeModal(id) {
        document.getElementById(id).classList.add('hidden');
        syncScrollLock();
    }

    function renderCardHTML(code, size = 'md', extraClass = '') {
        const sizeClass = ['sm', 'md', 'lg'].includes(size) ? size : 'md';
        if (!code || code === 'BACK') {
            return `<div class="pcard pcard--back pcard--${sizeClass} ${extraClass}" aria-hidden="true"></div>`;
        }
        const rank = code[0] === 'T' ? '10' : code[0];
        const suit = code[1];
        const sym = SUIT_SYMBOL[suit] || '?';
        const colorClass = (suit === 'h' || suit === 'd') ? 'pcard--red' : '';
        const name = `${rank}${sym}`;
        return `<div class="pcard pcard--${sizeClass} ${colorClass} ${extraClass}" role="img" aria-label="${name}" title="${name}">`
            + `<span class="pcard__idx"><b>${rank}</b><i>${sym}</i></span>`
            + `<span class="pcard__pip">${sym}</span></div>`;
    }

    // ---------- 6. ENGINE DE AVALIAÇÃO DE MÃOS (7 CARTAS EXATO) ----------
    const HAND_NAMES = [
        'Carta Alta', 'Par', 'Dois Pares', 'Trinca', 'Sequência',
        'Flush', 'Full House', 'Quadra', 'Straight Flush', 'Royal Flush'
    ];

    function evaluate5(cards) {
        const vals = cards.map(c => RANK_VALUE[c[0]]).sort((a, b) => b - a);
        const suits = cards.map(c => c[1]);
        const isFlush = suits.every(s => s === suits[0]);

        // Contagem de valores
        const counts = {};
        vals.forEach(v => counts[v] = (counts[v] || 0) + 1);
        const groups = Object.entries(counts)
            .map(([v, c]) => ({ v: Number(v), c }))
            .sort((a, b) => b.c - a.c || b.v - a.v);

        // Sequência (inclusive A-2-3-4-5)
        let isStraight = false;
        let straightHigh = 0;
        if (groups.length === 5) {
            if (vals[0] - vals[4] === 4) {
                isStraight = true;
                straightHigh = vals[0];
            } else if (vals[0] === 14 && vals[1] === 5 && vals[2] === 4 && vals[3] === 3 && vals[4] === 2) {
                isStraight = true;
                straightHigh = 5;
            }
        }

        let category = 0;
        let tiebreakers = [];

        if (isStraight && isFlush) {
            category = straightHigh === 14 ? 9 : 8;
            tiebreakers = [straightHigh];
        } else if (groups[0].c === 4) {
            category = 7;
            tiebreakers = [groups[0].v, groups[1].v];
        } else if (groups[0].c === 3 && groups[1].c === 2) {
            category = 6;
            tiebreakers = [groups[0].v, groups[1].v];
        } else if (isFlush) {
            category = 5;
            tiebreakers = vals;
        } else if (isStraight) {
            category = 4;
            tiebreakers = [straightHigh];
        } else if (groups[0].c === 3) {
            category = 3;
            tiebreakers = [groups[0].v, groups[1].v, groups[2].v];
        } else if (groups[0].c === 2 && groups[1].c === 2) {
            category = 2;
            tiebreakers = [groups[0].v, groups[1].v, groups[2].v];
        } else if (groups[0].c === 2) {
            category = 1;
            tiebreakers = [groups[0].v, groups[1].v, groups[2].v, groups[3].v];
        } else {
            category = 0;
            tiebreakers = vals;
        }

        // Score numérico único comparável
        let score = category * 1e10;
        tiebreakers.forEach((v, idx) => {
            score += v * Math.pow(15, 4 - idx);
        });
        return { category, name: HAND_NAMES[category], score, tiebreakers };
    }

    function evaluateBestHand(cards) {
        if (cards.length < 5) return { category: 0, name: 'Carta Alta', score: 0 };
        let best = null;
        const n = cards.length;
        for (let a = 0; a < n - 4; a++)
        for (let b = a + 1; b < n - 3; b++)
        for (let c = b + 1; c < n - 2; c++)
        for (let d = c + 1; d < n - 1; d++)
        for (let e = d + 1; e < n; e++) {
            const res = evaluate5([cards[a], cards[b], cards[c], cards[d], cards[e]]);
            if (!best || res.score > best.score) best = res;
        }
        return best;
    }

    // ---------- 7. INTEGRAÇÃO COM IA: POOL GRATUITO EM CICLO + LEITURA DE CARTAS ----------
    async function fetchWithBackoff(url, options, maxRetries = 3) {
        let delay = 1000;
        for (let i = 0; i <= maxRetries; i++) {
            try {
                const res = await fetch(url, options);
                if (res.ok) return await res.json();
                if (res.status === 429 || res.status >= 500) {
                    if (i < maxRetries) {
                        await new Promise(r => setTimeout(r, delay));
                        delay *= 2;
                        continue;
                    }
                }
                const errText = await res.text();
                throw new Error(`HTTP ${res.status}: ${errText.slice(0, 120)}`);
            } catch (err) {
                if (i === maxRetries) throw err;
                await new Promise(r => setTimeout(r, delay));
                delay *= 2;
            }
        }
    }

    function getGeminiConfig() {
        const list = (clubData.aiConfig && clubData.aiConfig.providers) || [];
        const g = list.find(p => p.kind === 'gemini' && (p.apiKey || '').trim()) || list.find(p => p.kind === 'gemini');
        return {
            apiKey: String((g && g.apiKey) || clubData.aiConfig.geminiKey || '').trim(),
            model: String((g && g.model) || clubData.aiConfig.geminiModel || 'gemini-3-flash-preview').trim()
        };
    }

    // Leitura de Cartas via Gemini Flash (Imagem -> JSON estrito) — usada só como reserva opcional
    async function readCardsWithGeminiVision(base64Jpeg, expectedCount) {
        const { apiKey, model } = getGeminiConfig();
        if (!apiKey) throw new Error('Gemini sem chave configurada');
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

        const prompt = `Identifique exatamente ${expectedCount} carta(s) de baralho físico nesta imagem.
Retorne APENAS JSON no formato {"cards": ["As", "Kd"]} usando códigos padrão:
Valores: 2, 3, 4, 5, 6, 7, 8, 9, T (para 10), J, Q, K, A.
Naipes: s (espadas ♠), h (copas ♥), d (ouros ♦), c (paus ♣).
Se não conseguir ver com clareza ${expectedCount} carta(s), retorne {"cards": []}.`;

        const payload = {
            contents: [{
                role: 'user',
                parts: [
                    { text: prompt },
                    { inlineData: { mimeType: 'image/jpeg', data: base64Jpeg } }
                ]
            }],
            generationConfig: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: 'OBJECT',
                    properties: {
                        cards: {
                            type: 'ARRAY',
                            items: { type: 'STRING' }
                        }
                    },
                    required: ['cards']
                }
            }
        };

        const data = await fetchWithBackoff(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        }, 1);

        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
        const parsed = JSON.parse(text);
        const valid = (parsed.cards || [])
            .map(c => String(c || '').trim())
            .filter(c => /^[2-9TJQKA][shdc]$/.test(c));
        return [...new Set(valid)];
    }

    // ---------- 5b. LEITURA LOCAL DE CARTAS (PADRÃO — NO APARELHO, SEM API) ----------
    function decodePhotoToCanvas(base64Jpeg) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
                try {
                    // Preserva detalhe suficiente do índice das cartas para o leitor local
                    const maxDim = 2048;
                    const sc = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
                    const cv = document.createElement('canvas');
                    cv.width = Math.max(2, Math.round(img.naturalWidth * sc));
                    cv.height = Math.max(2, Math.round(img.naturalHeight * sc));
                    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
                    resolve(cv);
                } catch (err) { reject(err); }
            };
            img.onerror = () => reject(new Error('Imagem inválida'));
            img.src = 'data:image/jpeg;base64,' + base64Jpeg;
        });
    }

    async function readCardsLocally(base64Jpeg, expectedCount) {
        if (!window.YoloCardReader) throw new Error('Leitor YOLO indisponível');
        const canvas = await decodePhotoToCanvas(base64Jpeg);
        const board = (game.communityCards || []).slice();
        const res = await window.YoloCardReader.read(canvas, expectedCount, board);
        return { cards: res.cards || [], confidence: res.confidence || [], ms: res.ms || 0 };
    }

    async function readCardsFromPhoto(base64Jpeg, expectedCount) {
        const mode = clubData.aiConfig.visionMode || 'local';
        if (mode === 'gemini') {
            const cards = await readCardsWithGeminiVision(base64Jpeg, expectedCount);
            return { cards, source: 'gemini' };
        }
        let local = { cards: [], confidence: [], ms: 0 };
        try {
            local = await readCardsLocally(base64Jpeg, expectedCount);
        } catch (err) {
            console.warn('Leitor local falhou:', err);
        }
        if (local.cards.length === expectedCount) return { cards: local.cards, source: 'local', ms: local.ms };
        if (mode === 'local-gemini') {
            try {
                const cloud = await readCardsWithGeminiVision(base64Jpeg, expectedCount);
                if (cloud.length) return { cards: cloud, source: 'gemini' };
            } catch (err) {
                console.warn('Fallback Gemini falhou:', err.message);
            }
        }
        return { cards: local.cards, source: 'local', ms: local.ms };
    }

    // ---------- 5c. POOL DE PROVEDORES: CICLO + TROCA AUTOMÁTICA POR COTA/ERRO ----------
    function isLocalProvider(p) {
        return Boolean(p && p.kind === 'local');
    }

    function isProviderConfigured(p) {
        if (!p) return false;
        if (isLocalProvider(p)) return true; // roda no próprio navegador, sem chave/URL
        if (p.kind === 'gemini') return Boolean((p.apiKey || '').trim() && (p.model || '').trim());
        if (!(p.baseUrl || '').trim() || !(p.model || '').trim()) return false;
        if (p.custom) return true; // endpoint local pode não exigir chave
        return Boolean((p.apiKey || '').trim());
    }

    function isProviderCooling(p) {
        const h = providerHealth[p.id];
        return Boolean(h && h.cooldownUntil && h.cooldownUntil > Date.now());
    }

    function getActiveProviders() {
        return (clubData.aiConfig.providers || []).filter(p => p.enabled !== false && isProviderConfigured(p));
    }

    // Ordem do ciclo: round-robin sobre os provedores externos ativos, pulando os que estão em descanso.
    // A IA Local Offline entra sempre no fim da fila: assume quando não há externos ou quando todos falham.
    function getOrderedProviderChain() {
        const base = getActiveProviders();
        const remote = base.filter(p => !isLocalProvider(p));
        const local = base.filter(isLocalProvider);
        const chain = [];
        if (remote.length) {
            const start = poolCursor % remote.length;
            for (let step = 0; step < remote.length; step++) {
                const p = remote[(start + step) % remote.length];
                if (!isProviderCooling(p)) chain.push(p);
            }
        }
        local.forEach(p => {
            if (!isProviderCooling(p)) chain.push(p);
        });
        return { chain, base: remote };
    }

    function msUntilNextDailyReset(timeZone) {
        try {
            const now = new Date();
            const fmt = new Intl.DateTimeFormat('en-US', {
                timeZone, hourCycle: 'h23',
                hour: '2-digit', minute: '2-digit', second: '2-digit'
            });
            const parts = {};
            fmt.formatToParts(now).forEach(pt => { parts[pt.type] = pt.value; });
            const elapsed = ((Number(parts.hour) * 60 + Number(parts.minute)) * 60) + Number(parts.second);
            const secs = Math.max(60, 86400 - elapsed) + 120; // +2 min de folga
            return secs * 1000;
        } catch (e) {
            return 6 * 60 * 60 * 1000;
        }
    }

    function formatProviderClock(ts) {
        try {
            return new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        } catch (e) { return ''; }
    }

    function providerShortLabel(provider) {
        const fixed = { gemini: 'Gemini', groq: 'Groq', openrouter: 'OpenRouter', deepseek: 'DeepSeek', local: 'Local' };
        if (fixed[provider.id]) return fixed[provider.id];
        const first = String(provider.label || provider.id || 'IA').trim().split(/\s+/)[0];
        return first.slice(0, 12);
    }

    function markProviderSuccess(provider) {
        providerHealth[provider.id] = {
            cooldownUntil: 0, reason: '', lastError: '', lastOkAt: Date.now(), lastStatus: 'ok'
        };
        savePoolHealth();
    }

    function recordProviderFailure(provider, err) {
        const now = Date.now();
        const status = (err && err.status) ? err.status : 0;
        const raw = (err && err.message) ? String(err.message) : 'Erro desconhecido';
        const norm = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
        const retryAfterSec = err && Number.isFinite(err.retryAfter) ? err.retryAfter : 0;
        let cooldownMs = 60 * 1000;
        let reason = 'falha temporária';

        if (err && err.isParse) {
            cooldownMs = 90 * 1000;
            reason = 'resposta inválida do modelo';
        } else if (status === 401 || status === 403) {
            cooldownMs = 30 * 60 * 1000;
            reason = 'chave inválida ou sem permissão';
        } else if (status === 402) {
            cooldownMs = 24 * 60 * 60 * 1000;
            reason = 'sem créditos';
        } else if (status === 404) {
            cooldownMs = 30 * 60 * 1000;
            reason = 'modelo não encontrado';
        } else if (status === 429) {
            const dailyHit = norm.includes('perday') || norm.includes('daily') || norm.includes('rpd') || norm.includes('tpd') || norm.includes('freemodel');
            const minuteHit = norm.includes('permin') || norm.includes('rpm') || norm.includes('tpm');
            if (retryAfterSec > 0) {
                cooldownMs = Math.max(15 * 1000, retryAfterSec * 1000);
                reason = dailyHit ? 'cota diária esgotada' : 'limite de requisições atingido';
            } else if (dailyHit) {
                reason = 'cota diária esgotada';
                if (provider.id === 'gemini') cooldownMs = msUntilNextDailyReset('America/Los_Angeles');
                else if (provider.id === 'openrouter') cooldownMs = msUntilNextDailyReset('UTC');
                else cooldownMs = 60 * 60 * 1000;
            } else if (minuteHit) {
                reason = 'limite por minuto atingido';
                cooldownMs = 70 * 1000;
            } else {
                reason = 'cota/limite atingido';
                cooldownMs = provider.id === 'gemini' ? 10 * 60 * 1000 : 75 * 1000;
            }
        } else if (status >= 500) {
            cooldownMs = 2 * 60 * 1000;
            reason = 'servidor indisponível';
        } else if (status === 400) {
            cooldownMs = 10 * 60 * 1000;
            reason = 'requisição rejeitada (confira modelo/URL)';
        } else if (!status) {
            if (err && err.isTimeout) {
                cooldownMs = 90 * 1000;
                reason = 'tempo esgotado';
            } else {
                cooldownMs = 2 * 60 * 1000;
                reason = 'falha de rede/CORS';
            }
        }
        cooldownMs = Math.max(15 * 1000, Math.min(24 * 60 * 60 * 1000 - 1000, cooldownMs));
        const h = providerHealth[provider.id] || {};
        h.cooldownUntil = now + cooldownMs;
        h.reason = reason;
        h.lastError = raw.slice(0, 240);
        h.lastFailAt = now;
        h.lastStatus = status || 0;
        providerHealth[provider.id] = h;
        savePoolHealth();
        return { reason, cooldownMs, status };
    }

    function makeProviderError(status, message, extra) {
        const err = new Error(message || ('HTTP ' + status));
        err.status = status || 0;
        if (extra) Object.assign(err, extra);
        return err;
    }

    // Requisição única e rápida (sem retries longos): se falhar, o pool troca de provedor na hora.
    async function fetchProviderJson(url, options, timeoutMs = 25000) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), timeoutMs);
        try {
            let res;
            try {
                res = await fetch(url, { ...options, signal: ctrl.signal });
            } catch (err) {
                if (err && err.name === 'AbortError') throw makeProviderError(0, 'Tempo esgotado', { isTimeout: true });
                throw makeProviderError(0, 'Falha de rede ou CORS');
            }
            let text = '';
            try { text = await res.text(); } catch (e) {}
            let data = null;
            try { data = text ? JSON.parse(text) : null; } catch (e) {}
            if (!res.ok) {
                let msg = '';
                if (data && data.error) msg = typeof data.error === 'string' ? data.error : (data.error.message || JSON.stringify(data.error));
                if (!msg) msg = text.slice(0, 240);
                const err = makeProviderError(res.status, msg || ('HTTP ' + res.status));
                const ra = res.headers.get('retry-after') || res.headers.get('x-ratelimit-reset-requests');
                if (ra) {
                    const n = Number(ra);
                    if (Number.isFinite(n)) err.retryAfter = n;
                    else {
                        const parsedDate = Date.parse(ra);
                        if (Number.isFinite(parsedDate)) err.retryAfter = Math.max(0, (parsedDate - Date.now()) / 1000);
                    }
                }
                throw err;
            }
            if (!data) throw makeProviderError(0, 'Resposta vazia do provedor');
            return data;
        } finally {
            clearTimeout(timer);
        }
    }

    // Extrai o primeiro objeto JSON válido mesmo que o modelo tenha colocado texto/cercas ao redor.
    function extractJsonObject(text) {
        if (!text) return null;
        if (typeof text === 'object') return text;
        const t = String(text).replace(/^\uFEFF/, '').trim();
        const tryParse = (s) => {
            try {
                const o = JSON.parse(s);
                return (o && typeof o === 'object' && !Array.isArray(o)) ? o : null;
            } catch (e) { return null; }
        };
        const direct = tryParse(t);
        if (direct) return direct;
        const fenced = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
        if (fenced) {
            const o = tryParse(fenced[1].trim());
            if (o) return o;
        }
        for (let i = 0; i < t.length; i++) {
            if (t[i] !== '{') continue;
            let depth = 0, inStr = false, esc = false;
            for (let j = i; j < t.length; j++) {
                const ch = t[j];
                if (inStr) {
                    if (esc) esc = false;
                    else if (ch === '\\') esc = true;
                    else if (ch === '"') inStr = false;
                } else if (ch === '"') {
                    inStr = true;
                } else if (ch === '{') {
                    depth++;
                } else if (ch === '}') {
                    depth--;
                    if (depth === 0) {
                        const o = tryParse(t.slice(i, j + 1));
                        if (o) return o;
                        break;
                    }
                }
            }
        }
        return null;
    }

    async function callGeminiProvider(provider, systemPrompt, userPrompt) {
        const apiKey = String(provider.apiKey || '').trim();
        const model = String(provider.model || 'gemini-3-flash-preview').trim();
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const payload = {
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            systemInstruction: { parts: [{ text: systemPrompt }] },
            generationConfig: {
                temperature: 0.9,
                responseMimeType: 'application/json',
                responseSchema: {
                    type: 'OBJECT',
                    properties: {
                        action: { type: 'STRING' },
                        amount: { type: 'INTEGER' },
                        table_talk: {
                            type: 'STRING',
                            description: 'Fala curta em PT-BR (até 80 caracteres) dita na mesa, ou string vazia para ficar em silêncio.'
                        }
                    },
                    required: ['action']
                }
            }
        };
        const data = await fetchProviderJson(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const parts = (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
        const text = parts.map(p => (p && p.text) || '').join('');
        const parsed = extractJsonObject(text);
        if (!parsed) throw makeProviderError(0, 'Resposta inválida do modelo', { isParse: true });
        return parsed;
    }

    async function callOpenAICompatibleProvider(provider, systemPrompt, userPrompt) {
        const baseUrl = normalizeChatCompletionsUrl(provider.baseUrl);
        const model = String(provider.model || '').trim();
        const headers = { 'Content-Type': 'application/json' };
        const key = String(provider.apiKey || '').trim();
        if (key) headers['Authorization'] = `Bearer ${key}`;
        const payload = {
            model,
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt }
            ],
            temperature: 0.9,
            stream: false
        };
        const data = await fetchProviderJson(baseUrl, {
            method: 'POST',
            headers,
            body: JSON.stringify(payload)
        });
        const msg = (data && data.choices && data.choices[0] && data.choices[0].message) || {};
        let content = msg.content;
        if (Array.isArray(content)) content = content.map(p => (p && (p.text || p.content)) || '').join('');
        if (content && typeof content === 'object') content = JSON.stringify(content);
        let parsed = extractJsonObject(content);
        if (!parsed && msg.reasoning_content) parsed = extractJsonObject(String(msg.reasoning_content));
        if (!parsed && msg.reasoning) parsed = extractJsonObject(String(msg.reasoning));
        if (!parsed) throw makeProviderError(0, 'Resposta inválida do modelo', { isParse: true });
        return parsed;
    }

    function callProviderDecision(provider, systemPrompt, userPrompt) {
        if (provider.kind === 'gemini') return callGeminiProvider(provider, systemPrompt, userPrompt);
        return callOpenAICompatibleProvider(provider, systemPrompt, userPrompt);
    }

    // Higieniza a fala vinda do modelo ou da IA local antes de exibir no balão
    function sanitizeTableTalk(raw) {
        if (typeof raw !== 'string') return '';
        let t = raw.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
        t = t.replace(/^["'“”‘’`]+|["'“”‘’`]+$/g, '').trim();
        if (!t) return '';
        if (t.length > 90) t = t.slice(0, 89).trimEnd() + '…';
        return t;
    }

    // Decisão de Pôquer da IA (Apenas Texto Compacto) — roda no pool em ciclo com failover
    async function getAIPokerDecision(player) {
        const charInfo = DEFAULT_ROSTER.find(c => c.id === player.id) || DEFAULT_ROSTER[0];
        const toCall = Math.max(0, game.currentBet - player.bet);
        const canCheck = toCall === 0;
        const minRaiseTotal = Math.min(player.stack + player.bet, Math.max(game.currentBet + game.minRaise, clubData.bigBlind * 2));
        const recentTalk = game.talkHistory.slice(-4).join(' | ') || 'ninguém falou nada ainda';

        // Contexto completo e autocontido: qualquer provedor que assumir recebe o estado inteiro da mão.
        const compactState = `Fase: ${game.phase.toUpperCase()}
Suas cartas privadas: ${player.holeCards.join(' ')}
Mesa: ${game.communityCards.length ? game.communityCards.join(' ') : 'Nenhuma'}
Pote: $${game.pot} | Aposta atual da mesa: $${game.currentBet} | Para pagar (call): $${toCall}
Seu stack: $${player.stack} | Sua aposta atual: $${player.bet} | Raise mínimo total: $${minRaiseTotal}
Jogadores ativos: ${game.players.filter(p => !p.folded).map(p => `${p.name}($${p.stack})`).join(', ')}
Últimas ações: ${game.handHistory.slice(-6).join(' | ')}
Falas recentes na mesa: ${recentTalk}`;

        const systemPrompt = `${charInfo.prompt}

Você está numa partida de pôquer com outros personagens, cada um com a própria personalidade. Você pode falar ou ficar em silêncio — decide na hora, organicamente, sem roteiro: pode reagir à jogada ou à fala de alguém, provocar, blefar, duvidar ou pensar alto antes de agir. Falar também faz parte do blefe; às vezes o silêncio intimida mais. Nunca revele suas cartas (valor/naipe) nem diga literalmente o que tem na mão — pode insinuar, blefar ou ser ambíguo. Se não tiver nada a dizer, fique em silêncio.

REGRAS:
1. Responda APENAS um JSON válido, sem texto fora do JSON:
{"action": "fold"|"check"|"call"|"raise", "amount": numero_inteiro_aposta_total_se_raise, "table_talk": "fala curta em PT-BR ou string vazia"}
2. "table_talk" é opcional: uma fala em voz alta na mesa, curta (até 80 caracteres), no seu jeito de falar; use "" quando preferir ficar em silêncio. Não é obrigatório falar em toda jogada.
3. Se toCall == 0, não dê fold (use check ou raise). Se não tiver fichas para raise, use call ou check.
4. "amount" só importa quando a ação for raise: é o total da sua aposta na rodada (não o incremento).`;

        let decision = null;
        let lastFailure = null;
        const { chain, base } = getOrderedProviderChain();

        for (let i = 0; i < chain.length; i++) {
            const provider = chain[i];
            const localEngine = isLocalProvider(provider);
            try {
                const raw = localEngine
                    ? localHeuristicDecision(player, charInfo, toCall, minRaiseTotal)
                    : await callProviderDecision(provider, systemPrompt, compactState);
                if (!raw || !['fold', 'check', 'call', 'raise'].includes(raw.action)) {
                    throw makeProviderError(0, 'Resposta sem ação válida', { isParse: true });
                }
                decision = raw;
                player.engine = providerShortLabel(provider);
                if (!localEngine) {
                    markProviderSuccess(provider);
                    if (base.length) {
                        const idx = base.findIndex(p => p.id === provider.id);
                        if (idx >= 0) poolCursor = (idx + 1) % base.length;
                    }
                    if (uiState.lastEngineLabel === 'local') {
                        addLog(`${provider.label} assumiu as decisões das IAs novamente.`, 'emerald');
                    }
                    uiState.lastEngineLabel = provider.id;
                } else {
                    if (lastFailure && Date.now() - (uiState.poolToastAt || 0) > 45000) {
                        uiState.poolToastAt = Date.now();
                        addLog('IA Local Offline assumiu a mesa sem depender de API.', 'emerald');
                    }
                    uiState.lastEngineLabel = 'local';
                }
                break;
            } catch (err) {
                const info = recordProviderFailure(provider, err);
                lastFailure = { provider, reason: info.reason, err };
                console.warn(`Provedor ${provider.label} falhou (${info.reason}):`, err && err.message);
                const next = chain[i + 1];
                if (next) {
                    addLog(`${provider.label}: ${info.reason}. Trocando para ${next.label} com todo o contexto da mão.`, 'talk');
                    showToast(`${provider.label}: ${info.reason}. Próximo provedor: ${next.label}.`, 'warn');
                }
            }
        }

        if (!decision) {
            decision = localHeuristicDecision(player, charInfo, toCall, minRaiseTotal);
            player.engine = 'Local';
            if (lastFailure && Date.now() - (uiState.poolToastAt || 0) > 45000) {
                uiState.poolToastAt = Date.now();
                showToast(`${lastFailure.provider.label}: ${lastFailure.reason}. IA local assume as jogadas.`, 'warn');
            }
            if (uiState.lastEngineLabel !== 'local') {
                addLog('IA local de emergência assume as jogadas (roda no aparelho, sem API).', 'rose');
            }
            uiState.lastEngineLabel = 'local';
        }
        decision.table_talk = sanitizeTableTalk(decision.table_talk);

        // Sanitização final das regras
        if (canCheck && decision.action === 'fold') decision.action = 'check';
        if (!canCheck && decision.action === 'check') decision.action = 'call';
        if (decision.action === 'raise') {
            if (player.stack <= toCall) {
                decision.action = 'call';
            } else {
                const maxTotal = player.stack + player.bet;
                decision.amount = Math.max(minRaiseTotal, Math.min(maxTotal, Math.round((decision.amount || minRaiseTotal) / 10) * 10));
            }
        }
        return decision;
    }

    // ---------- 7b. IA LOCAL OFFLINE (SEM API): EQUITY + POT ODDS + PERSONALIDADE ----------
    const LOCAL_TALK = {
        valdir: {
            raise: ['Vou aumentar. Mão boa por aqui.', 'Chegou a hora de cobrar.', 'Aumento devagar, sem loucura.'],
            bluff: ['Não gosto de barulho, mas dessa vez pago para ver.', 'Confio no que veio.'],
            call: ['Eu pago, mas com cautela.', 'Vamos ver mais uma.', 'Tá caro, mas eu acompanho.'],
            check: ['Mesa tranquila. Passo.', 'Fico por aqui.', 'Sem pressa.'],
            fold: ['Não vale a pena.', 'Essa eu deixo passar.', 'Mão fraca. Fora.']
        },
        camila: {
            raise: ['Pressão na mesa.', 'Aposta calculada. Paga quem quiser.', 'Seu stack tá ficando curto.'],
            bluff: ['Não precisa ter medo. Ou precisa?', 'Vou cobrar o preço da curiosidade.'],
            call: ['Curioso. Vou pagar.', 'Ainda não é hora de soltar.', 'Vejo mais uma.'],
            check: ['De graça? Então passa.', 'Vamos ver o que vem.'],
            fold: ['Não vou pagar capricho.', 'Você venceu essa rodada.', 'Fora. Sem drama.']
        },
        beto: {
            raise: ['Tá com medo? Aumenta!', 'Fumaça na mesa!', 'Vou botar pressão.'],
            bluff: ['Isso aqui é blefe? Só pagando pra saber.', 'Relaxa, é presente.'],
            call: ['Gostei. Vou pagar.', 'Calma que eu acompanho.', 'Quero ver essa história.'],
            check: ['Passo, mas fica esperto.', 'Tô só observando.'],
            fold: ['Essa foi boa demais.', 'Recuo. Dessa vez.', 'Não caio no conto.']
        },
        lurdes: {
            raise: ['Ai, meu filho, agora vou aumentar.', 'Esse eu gostei.', 'Tá na hora de botar mais fichas.'],
            bluff: ['Você não vai apostar tudo isso, né?', 'Tô desconfiada, mas vou testar.'],
            call: ['Eu pago, sempre pago.', 'Deixa eu ver mais uma cartinha.', 'Tá bom, vai.'],
            check: ['Tá calminho, né?', 'Vou dar um check.', 'Passo, mas tô aqui.'],
            fold: ['Ai não, dessa vez passo.', 'Tá muito caro, meu filho.', 'Essa eu deixo.']
        },
        rafa: {
            raise: ['Bora pro caos!', 'Coragem é moeda.', 'Vamos apimentar isso.'],
            bluff: ['Confia no caos.', 'Se eu tô calmo, o perigo é maior.'],
            call: ['Só uma coisinha… eu pago.', 'Tô dentro.', 'Aceito o desafio.'],
            check: ['Tô deixando você achar que tô fraco.', 'Check pra esconder o jogo.'],
            fold: ['Opa, segura aí.', 'Nem o Coringa paga isso.', 'Recuo, mas volto.']
        },
        tadeu: {
            raise: ['Armadilha aberta.', 'O lobo acorda.', 'Agora o preço mudou.'],
            bluff: ['Você ouviu algum barulho?', 'A floresta está silenciosa demais.'],
            call: ['Vou deixar você confortável.', 'Ainda não mostro as garras.', 'Pago e observo.'],
            check: ['Fique à vontade.', 'Silêncio na floresta.', 'Check. Continue.'],
            fold: ['O lobo sabe a hora de recuar.', 'Não hoje.', 'Recolho as garras.']
        },
        nanda: {
            raise: ['EV positivo. Aumento.', 'Os números pedem aposta.', 'Pressão na frequência certa.'],
            bluff: ['A matemática também blefa.', 'Frequência balanceada.'],
            call: ['Pot odds justificam.', 'Call equilibrado.', 'Preço aceitável.'],
            check: ['Check para controle de pote.', 'Sem valor extra aqui.', 'Observo a resposta.'],
            fold: ['EV negativo. Fold.', 'Fora do preço.', 'Não pago essa.']
        },
        arnaldo: {
            raise: ['Nos meus tempos era assim: aumento.', 'Isso não é blefe, é respeito.', 'Mini-raise de veterano.'],
            bluff: ['Já vi essa cena antes.', 'Garoto, você não engana um velho.'],
            call: ['Antigamente ninguém pagava isso.', 'Tá bom, eu vejo.', 'Respeito seu raise.'],
            check: ['Já vi essa cena.', 'Passo e espero.', 'Calma, garoto.'],
            fold: ['Opa, respeito.', 'Essa carta não me ajuda.', 'Fico de fora.']
        }
    };

    function clampLocal(v, min, max) {
        return Math.max(min, Math.min(max, v));
    }

    function localPreflopStrength(hole) {
        const v1 = RANK_VALUE[hole[0][0]] || 2;
        const v2 = RANK_VALUE[hole[1][0]] || 2;
        const hi = Math.max(v1, v2);
        const lo = Math.min(v1, v2);
        if (hi === lo) return clampLocal(0.46 + (hi - 2) * (0.44 / 12), 0.46, 0.92);
        let score = 0.11 + (hi - 2) * 0.027 + (lo - 2) * 0.0115;
        if (hole[0][1] === hole[1][1]) score += 0.06;
        const gap = hi - lo - 1;
        if (gap === 0) score += 0.045;
        else if (gap === 1) score += 0.018;
        else if (gap >= 3) score -= 0.025;
        if (hi === 14 && lo >= 10) score += 0.035;
        return clampLocal(score, 0.12, 0.9);
    }

    // Equity aproximada: fórmula pré-flop e simulação de Monte Carlo no pós-flop.
    function localEstimateEquity(player) {
        const hole = Array.isArray(player.holeCards) ? player.holeCards : [];
        if (hole.length < 2) return 0.32;
        const board = game.communityCards || [];
        const opponents = Math.max(1, game.players.filter(p => !p.folded && p.id !== player.id).length);
        if (board.length === 0) {
            return clampLocal(localPreflopStrength(hole) - Math.min(0.18, (opponents - 1) * 0.025), 0.08, 0.96);
        }
        const known = new Set([...hole, ...board]);
        const deck = [];
        for (const s of SUITS) {
            for (const r of RANKS) {
                const c = r + s;
                if (!known.has(c)) deck.push(c);
            }
        }
        const boardNeed = Math.max(0, 5 - board.length);
        const drawCount = boardNeed + opponents * 2;
        const sims = board.length >= 5 ? 60 : board.length === 4 ? 80 : 100;
        let points = 0;
        for (let n = 0; n < sims; n++) {
            for (let i = 0; i < drawCount; i++) {
                const j = i + Math.floor(Math.random() * (deck.length - i));
                const tmp = deck[i]; deck[i] = deck[j]; deck[j] = tmp;
            }
            const runout = boardNeed ? board.concat(deck.slice(0, boardNeed)) : board;
            const myScore = evaluateBestHand([...hole, ...runout]).score;
            let cursor = boardNeed;
            let beaten = false;
            let tied = 0;
            for (let o = 0; o < opponents; o++) {
                const oppHole = [deck[cursor++], deck[cursor++]];
                const oppScore = evaluateBestHand([...oppHole, ...runout]).score;
                if (oppScore > myScore) { beaten = true; break; }
                if (oppScore === myScore) tied++;
            }
            if (!beaten) points += 1 / (tied + 1);
        }
        return points / sims;
    }

    function localTableTalk(charInfo, action, isBluff) {
        const table = LOCAL_TALK[charInfo.id];
        if (!table) return '';
        const stats = charInfo.stats || { agg: 50, bluff: 50, risk: 50 };
        let chance = action === 'raise' ? 0.42 : action === 'call' ? 0.24 : action === 'check' ? 0.16 : 0.12;
        chance += ((Number(stats.agg) || 50) - 50) / 100 * 0.12;
        if (isBluff) chance += 0.12;
        if (Math.random() > clampLocal(chance, 0.04, 0.72)) return '';
        let key = action;
        if (isBluff && table.bluff && table.bluff.length && Math.random() < 0.55) key = 'bluff';
        const lines = table[key] || table[action] || [];
        if (!lines.length) return '';
        const recent = (game.talkHistory || []).join(' ');
        const fresh = lines.filter(line => !recent.includes(line));
        const pool = fresh.length ? fresh : lines;
        return pool[Math.floor(Math.random() * pool.length)];
    }

    // Decisão da IA Local: equity simulada, pot odds e ajustes por personagem.
    function localHeuristicDecision(player, charInfo, toCall, minRaiseTotal) {
        const stats = charInfo.stats || { agg: 50, bluff: 50, risk: 50 };
        const agg = clampLocal((Number(stats.agg) || 50) / 100, 0, 1);
        const bluff = clampLocal((Number(stats.bluff) || 50) / 100, 0, 1);
        const risk = clampLocal((Number(stats.risk) || 50) / 100, 0, 1);
        const activeOpp = Math.max(1, game.players.filter(p => !p.folded && p.id !== player.id).length);
        const equity = localEstimateEquity(player);
        const eff = clampLocal(equity + (Math.random() - 0.5) * 0.045, 0.02, 0.99);
        const pot = Math.max(1, game.pot);
        const boardCount = (game.communityCards || []).length;
        const isPreflop = boardCount === 0;
        const canCheck = toCall === 0;
        const maxTotal = player.stack + player.bet;
        const minRaise = Math.min(maxTotal, Math.max(minRaiseTotal, game.currentBet + game.minRaise));
        const canRaise = player.stack > toCall && maxTotal > game.currentBet;
        const potOdds = toCall > 0 ? toCall / (pot + toCall) : 0;
        const stackPressure = player.stack > 0 ? toCall / (player.stack + toCall) : 1;

        let callAdjust = 0;
        let valueAdj = 0;
        let bluffMult = 1;
        let sizingBoost = 0;
        switch (charInfo.id) {
            case 'valdir': callAdjust = -0.045; valueAdj = 0.05; bluffMult = 0.35; sizingBoost = -0.08; break;
            case 'camila': callAdjust = -0.005; valueAdj = 0.015; bluffMult = 0.85; sizingBoost = 0.04; break;
            case 'beto': callAdjust = 0.02; valueAdj = -0.035; bluffMult = 1.45; sizingBoost = 0.12; break;
            case 'lurdes': callAdjust = 0.10; valueAdj = 0.08; bluffMult = 0.15; sizingBoost = -0.12; break;
            case 'rafa': callAdjust = 0.025; valueAdj = -0.055; bluffMult = 1.55; sizingBoost = 0.22; break;
            case 'tadeu': callAdjust = 0.0; valueAdj = 0.02; bluffMult = 1.0; break;
            case 'nanda': callAdjust = -0.015; valueAdj = 0.0; bluffMult = 0.8; sizingBoost = 0.02; break;
            case 'arnaldo': callAdjust = 0.01; valueAdj = 0.02; bluffMult = 0.7; sizingBoost = -0.05; break;
        }

        const clampRaise = value => {
            const rounded = Math.round(value / 10) * 10;
            return Math.max(minRaise, Math.min(maxTotal, Math.max(minRaise, rounded)));
        };
        const valueThreshold = (isPreflop ? 0.56 : 0.60) + valueAdj + (activeOpp >= 3 ? 0.03 : 0);
        const strongThreshold = (isPreflop ? 0.65 : 0.71) + valueAdj + (activeOpp >= 3 ? 0.035 : 0);
        const slowplay = charInfo.id === 'tadeu' && !isPreflop && boardCount < 5 && eff >= strongThreshold && Math.random() < 0.45;
        const streetBluff = isPreflop ? 0.55 : (boardCount === 3 ? 0.95 : boardCount === 4 ? 1 : 0.78);
        const oppBluff = activeOpp <= 1 ? 1.35 : (activeOpp >= 3 ? 0.55 : 1);
        const wantsBluff = eff < 0.46 && Math.random() < bluff * 0.24 * bluffMult * streetBluff * oppBluff;

        const raiseToValue = tier => {
            if (isPreflop) {
                if (game.currentBet <= clubData.bigBlind + 1) {
                    const mult = 2.3 + risk * 0.65 + sizingBoost + (charInfo.id === 'arnaldo' ? -0.25 : 0);
                    return clampRaise(clubData.bigBlind * mult);
                }
                const mult = 2.4 + risk * 0.55 + sizingBoost;
                return clampRaise(game.currentBet * mult + Math.round(pot * 0.1));
            }
            let frac = 0.42 + risk * 0.28 + sizingBoost;
            if (tier === 'strong') frac += 0.12;
            if (charInfo.id === 'arnaldo') frac = Math.min(frac, 0.48);
            if (charInfo.id === 'rafa' && Math.random() < 0.26) frac += 0.5;
            return clampRaise(game.currentBet + Math.round((pot + toCall) * Math.max(0.28, frac)));
        };
        const raiseToBluff = () => {
            if (isPreflop) {
                if (game.currentBet <= clubData.bigBlind + 1) {
                    return clampRaise(clubData.bigBlind * (2.2 + risk * 0.35));
                }
                return clampRaise(game.currentBet * (2.35 + risk * 0.45));
            }
            let frac = 0.42 + risk * 0.24;
            if (charInfo.id === 'rafa' && Math.random() < 0.22) frac += 0.4;
            return clampRaise(game.currentBet + Math.round((pot + toCall) * frac));
        };
        const maybeShove = (target, strength) => {
            if (charInfo.id === 'rafa' && strength >= 0.82 && Math.random() < 0.32) return maxTotal;
            if (target >= maxTotal * 0.85) return maxTotal;
            return target;
        };

        let action = 'fold';
        let amount = 0;
        let wasBluff = false;

        if (canCheck) {
            if (!slowplay && canRaise && eff >= valueThreshold) {
                action = 'raise';
                amount = maybeShove(raiseToValue(eff >= strongThreshold ? 'strong' : 'value'), eff);
            } else if (!slowplay && canRaise && wantsBluff) {
                action = 'raise';
                amount = raiseToBluff();
                wasBluff = true;
            } else {
                action = 'check';
            }
        } else if (canRaise && !slowplay && eff >= strongThreshold && Math.random() < 0.62 + agg * 0.33) {
            action = 'raise';
            amount = maybeShove(raiseToValue('strong'), eff);
        } else if (canRaise && wantsBluff && toCall <= pot * (0.45 + 0.4 * risk) && Math.random() < 0.45 + agg * 0.3) {
            action = 'raise';
            amount = raiseToBluff();
            wasBluff = true;
        } else {
            const impliedOdds = !isPreflop && boardCount < 5 && equity > 0.25 ? 0.035 : 0;
            const callThreshold = potOdds + 0.02 + callAdjust - impliedOdds + (stackPressure > 0.5 ? 0.055 : 0);
            const cheapCall = toCall <= Math.max(clubData.bigBlind, pot * 0.08) && equity > 0.22 + callAdjust * 0.5;
            const lurdesCall = charInfo.id === 'lurdes' && equity > 0.16 && stackPressure < 0.35;
            if (eff >= callThreshold || cheapCall || lurdesCall) {
                action = 'call';
                amount = toCall;
            } else {
                action = 'fold';
                amount = 0;
            }
        }

        return {
            action,
            amount,
            table_talk: localTableTalk(charInfo, action, wasBluff)
        };
    }


    // ---------- 8. FLUXO PRINCIPAL DO JOGO (TEXAS HOLD'EM) ----------
    function syncPlayersFromClub() {
        const seated = ['human', ...clubData.seatedIds.slice(0, 5)];
        const prevMap = new Map(game.players.map(p => [p.id, p]));

        game.players = seated.map(id => {
            const prof = clubData.profiles[id];
            const prev = prevMap.get(id);
            return {
                id,
                name: prof.name,
                isHuman: id === 'human',
                stack: prof.bankroll,
                holeCards: [],
                bet: 0,
                totalBet: 0,
                folded: false,
                allIn: false,
                acted: false,
                engine: id === 'human' ? null : (prev?.engine || ''),
                talk: '',
                lastAction: ''
            };
        });
    }

    function startNewHand() {
        // Mesa Viva: chance orgânica de entrada/saída entre mãos
        if (clubData.livingTable && clubData.handCount > 0) {
            runLivingTableEvent();
        }

        syncPlayersFromClub();

        // Verifica se humano ou IAs estão zerados
        if (clubData.profiles.human.bankroll < clubData.bigBlind) {
            showToast('Seu saldo está baixo! Fazendo rebuy automático de $1.000.', 'warn');
            rebuyPlayer('human', true);
            syncPlayersFromClub();
        }
        game.players.forEach(p => {
            if (!p.isHuman && p.stack < clubData.bigBlind) {
                rebuyPlayer(p.id, true);
                p.stack = clubData.profiles[p.id].bankroll;
            }
        });

        if (game.players.length < 2) {
            showToast('Adicione pelo menos 1 jogador de IA no Clube!', 'warn');
            openModal('modal-club');
            return;
        }

        clubData.handCount++;
        saveClubData();

        game.dealerIdx = (game.dealerIdx + 1) % game.players.length;
        game.pot = 0;
        game.currentBet = 0;
        game.minRaise = clubData.bigBlind;
        game.communityCards = [];
        game.usedCards = new Set();
        game.handHistory = [];
        game.talkHistory = [];
        game.turnIdx = -1;
        game.aiThinking = false;
        uiState.commShown = 0;
        uiState.revealedAi = new Set();
        if (window.FX && window.FX.dismissWin) window.FX.dismissWin();

        document.getElementById('table-banner').classList.add('hidden');
        document.getElementById('hand-counter-label').textContent = `Mão #${clubData.handCount}`;

        // Posta Blinds
        const sbIdx = game.players.length === 2 ? game.dealerIdx : (game.dealerIdx + 1) % game.players.length;
        const bbIdx = (sbIdx + 1) % game.players.length;

        postBlind(sbIdx, clubData.smallBlind, 'SB');
        postBlind(bbIdx, clubData.bigBlind, 'BB');
        game.currentBet = clubData.bigBlind;

        addLog(`--- Mão #${clubData.handCount} iniciada (Blinds $${clubData.smallBlind}/$${clubData.bigBlind}) ---`, 'gold');
        playSound('chip');

        // Monta fila de escaneamento cego das cartas das IAs
        game.phase = 'deal_ai';
        game.scanQueue = game.players
            .filter(p => !p.isHuman)
            .map(p => ({
                type: 'ai_hole',
                playerId: p.id,
                count: 2,
                blind: true,
                label: `Cartas ocultas de ${p.name}`
            }));

        advanceScanQueue();
    }

    function postBlind(idx, amount, tag) {
        const p = game.players[idx];
        const actual = Math.min(p.stack, amount);
        p.stack -= actual;
        p.bet += actual;
        p.totalBet += actual;
        if (p.stack === 0) p.allIn = true;
        game.pot += actual;
        p.lastAction = `${tag} $${actual}`;
        clubData.profiles[p.id].bankroll = p.stack;
    }

    function advanceScanQueue() {
        if (game.scanQueue.length > 0) {
            game.currentScanTask = game.scanQueue.shift();
            updateGuideAndControls();
            notifyRemoteScanner(game.currentScanTask);
            renderTable();
            return;
        }

        game.currentScanTask = null;
        notifyRemoteScanner(null);

        if (game.phase === 'deal_ai') {
            game.phase = 'preflop';
            addLog('Todas as IAs receberam suas cartas. Pegue suas 2 cartas físicas!', 'emerald');
            startBettingRound(true);
        } else if (game.phase === 'scan_flop') {
            game.phase = 'flop';
            startBettingRound(false);
        } else if (game.phase === 'scan_turn') {
            game.phase = 'turn';
            startBettingRound(false);
        } else if (game.phase === 'scan_river') {
            game.phase = 'river';
            startBettingRound(false);
        } else if (game.phase === 'scan_human_showdown') {
            resolveShowdown();
        }
    }

    function startBettingRound(isPreflop) {
        if (!isPreflop) {
            game.players.forEach(p => { p.bet = 0; p.acted = false; p.talk = ''; p.lastAction = p.folded ? 'Fold' : ''; });
            game.currentBet = 0;
            game.minRaise = clubData.bigBlind;
        } else {
            game.players.forEach(p => { p.acted = false; p.talk = ''; });
        }

        const activeNotAllIn = game.players.filter(p => !p.folded && !p.allIn);
        if (activeNotAllIn.length <= 1) {
            // Pula direto para próxima street se todos já estão all-in
            proceedToNextStreet();
            return;
        }

        // Define primeiro a agir
        let firstIdx;
        if (isPreflop) {
            const sbIdx = game.players.length === 2 ? game.dealerIdx : (game.dealerIdx + 1) % game.players.length;
            const bbIdx = (sbIdx + 1) % game.players.length;
            firstIdx = (bbIdx + 1) % game.players.length;
        } else {
            firstIdx = (game.dealerIdx + 1) % game.players.length;
        }

        game.turnIdx = findNextActivePlayer(firstIdx - 1);
        renderTable();
        updateGuideAndControls();
        processCurrentTurn();
    }

    function findNextActivePlayer(fromIdx) {
        const n = game.players.length;
        for (let step = 1; step <= n; step++) {
            const idx = (fromIdx + step + n) % n;
            const p = game.players[idx];
            if (!p.folded && !p.allIn) return idx;
        }
        return -1;
    }

    function isBettingRoundComplete() {
        const remaining = game.players.filter(p => !p.folded);
        if (remaining.length <= 1) return true;
        return remaining.every(p => p.allIn || (p.acted && p.bet === game.currentBet));
    }

    async function processCurrentTurn() {
        const remaining = game.players.filter(p => !p.folded);
        if (remaining.length === 1) {
            awardPotWithoutShowdown(remaining[0]);
            return;
        }

        if (isBettingRoundComplete()) {
            proceedToNextStreet();
            return;
        }

        const current = game.players[game.turnIdx];
        if (!current || current.folded || current.allIn) {
            game.turnIdx = findNextActivePlayer(game.turnIdx);
            if (game.turnIdx === -1) {
                proceedToNextStreet();
            } else {
                processCurrentTurn();
            }
            return;
        }

        renderTable();
        updateGuideAndControls();

        if (!current.isHuman) {
            game.aiThinking = true;
            renderTable();
            await new Promise(r => setTimeout(r, 650));
            const decision = await getAIPokerDecision(current);
            game.aiThinking = false;
            applyPlayerAction(current, decision.action, decision.amount, decision.table_talk);
        }
    }

    function humanAction(action) {
        const human = game.players[game.turnIdx];
        if (!human || !human.isHuman) return;
        const sliderVal = Number(document.getElementById('raise-slider').value);
        applyPlayerAction(human, action, sliderVal, '');
    }

    function applyPlayerAction(player, action, amount, talk) {
        const toCall = Math.max(0, game.currentBet - player.bet);

        // Fala opcional: só existe se o modelo gerou algo nesta jogada; silêncio limpa o balão anterior.
        const cleanTalk = sanitizeTableTalk(talk);
        player.talk = cleanTalk;
        if (cleanTalk) {
            game.talkHistory.push(`${player.name}: "${cleanTalk}"`);
            if (game.talkHistory.length > 12) game.talkHistory.shift();
            addLog(`${player.name}: "${cleanTalk}"`, 'talk');
        }

        if (action === 'fold') {
            player.folded = true;
            player.acted = true;
            player.lastAction = 'Fold';
            addLog(`${player.name} deu Fold.`);
            game.handHistory.push(`${player.name}:Fold`);
        } else if (action === 'check' || (action === 'call' && toCall === 0)) {
            player.acted = true;
            player.lastAction = 'Check';
            addLog(`${player.name} deu Check.`);
            game.handHistory.push(`${player.name}:Check`);
        } else if (action === 'call') {
            const paid = Math.min(player.stack, toCall);
            player.stack -= paid;
            player.bet += paid;
            player.totalBet += paid;
            game.pot += paid;
            if (player.stack === 0) player.allIn = true;
            player.acted = true;
            player.lastAction = player.allIn ? `All-In $${player.bet}` : `Call $${paid}`;
            clubData.profiles[player.id].bankroll = player.stack;
            playSound('chip');
            addLog(`${player.name} pagou $${paid}${player.allIn ? ' (ALL-IN!)' : ''}.`);
            game.handHistory.push(`${player.name}:Call(${paid})`);
        } else if (action === 'raise') {
            const targetBet = Math.min(player.stack + player.bet, Math.max(amount, game.currentBet + game.minRaise));
            const diff = targetBet - player.bet;
            const raiseDelta = targetBet - game.currentBet;
            if (raiseDelta > game.minRaise) game.minRaise = raiseDelta;
            player.stack -= diff;
            player.bet = targetBet;
            player.totalBet += diff;
            game.pot += diff;
            game.currentBet = targetBet;
            if (player.stack === 0) player.allIn = true;
            // Outros jogadores precisam agir novamente
            game.players.forEach(p => { if (p.id !== player.id && !p.folded && !p.allIn) p.acted = false; });
            player.acted = true;
            player.lastAction = player.allIn ? `All-In $${targetBet}` : `Raise $${targetBet}`;
            clubData.profiles[player.id].bankroll = player.stack;
            playSound('chip');
            addLog(`${player.name} aumentou para $${targetBet}${player.allIn ? ' (ALL-IN!)' : ''}.`, 'emerald');
            game.handHistory.push(`${player.name}:Raise(${targetBet})`);
        }

        saveClubData();
        game.turnIdx = findNextActivePlayer(game.turnIdx);
        processCurrentTurn();
    }

    function proceedToNextStreet() {
        game.turnIdx = -1;
        if (game.phase === 'preflop') {
            game.phase = 'scan_flop';
            game.scanQueue = [{ type: 'board', count: 3, blind: false, label: 'Flop (3 cartas da mesa)' }];
            advanceScanQueue();
        } else if (game.phase === 'flop') {
            game.phase = 'scan_turn';
            game.scanQueue = [{ type: 'board', count: 1, blind: false, label: 'Turn (4ª carta da mesa)' }];
            advanceScanQueue();
        } else if (game.phase === 'turn') {
            game.phase = 'scan_river';
            game.scanQueue = [{ type: 'board', count: 1, blind: false, label: 'River (5ª carta da mesa)' }];
            advanceScanQueue();
        } else if (game.phase === 'river') {
            const human = game.players.find(p => p.isHuman);
            if (human && !human.folded && human.holeCards.length < 2) {
                game.phase = 'scan_human_showdown';
                game.scanQueue = [{ type: 'human_showdown', playerId: 'human', count: 2, blind: false, label: 'Showdown: Suas 2 cartas' }];
                advanceScanQueue();
            } else {
                resolveShowdown();
            }
        }
    }

    function awardPotWithoutShowdown(winner) {
        game.phase = 'showdown';
        winner.stack += game.pot;
        clubData.profiles[winner.id].bankroll = winner.stack;
        clubData.profiles[winner.id].wins++;
        game.players.forEach(p => clubData.profiles[p.id].hands++);

        if (game.pot > clubData.profiles[winner.id].biggestPot) {
            clubData.profiles[winner.id].biggestPot = game.pot;
        }
        if (game.pot > clubData.records.biggestPot.value) {
            clubData.records.biggestPot = { value: game.pot, winner: winner.name };
        }
        if (game.pot > clubData.records.biggestBluff.value) {
            clubData.records.biggestBluff = { value: game.pot, winner: winner.name };
        }

        updateStreaksAndAchievements(winner, null);
        saveClubData();
        playSound(winner.isHuman ? 'win' : 'lose');

        const banner = document.getElementById('table-banner');
        banner.textContent = `${winner.name} levou o pote de $${game.pot} sem showdown.`;
        banner.classList.remove('hidden');
        addLog(`${winner.name} ganhou $${game.pot} (todos os outros deram fold).`, 'gold');

        renderTable();
        updateGuideAndControls();

        if (winner.isHuman && window.FX) {
            window.FX.celebrate({
                title: 'Vitória',
                hand: 'Pote levado sem showdown',
                amount: `+$${game.pot}`,
                sub: 'Todos os adversários deram fold'
            });
        }
    }

    function resolveShowdown() {
        game.phase = 'showdown';
        const contenders = game.players.filter(p => !p.folded);
        const evals = contenders.map(p => ({
            player: p,
            eval: evaluateBestHand([...p.holeCards, ...game.communityCards])
        }));

        evals.sort((a, b) => b.eval.score - a.eval.score);
        const topScore = evals[0].eval.score;
        const winners = evals.filter(e => e.eval.score === topScore);
        const share = Math.floor(game.pot / winners.length);
        const remainder = game.pot - share * winners.length;

        game.players.forEach(p => clubData.profiles[p.id].hands++);

        let humanTotal = 0;
        winners.forEach((w, idx) => {
            const gain = share + (idx === 0 ? remainder : 0);
            if (w.player.isHuman) humanTotal += gain;
            w.player.stack += gain;
            clubData.profiles[w.player.id].bankroll = w.player.stack;
            clubData.profiles[w.player.id].wins++;
            if (gain > clubData.profiles[w.player.id].biggestPot) {
                clubData.profiles[w.player.id].biggestPot = gain;
            }
            if (w.eval.category > clubData.records.bestHand.rank) {
                clubData.records.bestHand = { rank: w.eval.category, name: w.eval.name, winner: w.player.name };
            }
            updateStreaksAndAchievements(w.player, w.eval);
        });

        if (game.pot > clubData.records.biggestPot.value) {
            clubData.records.biggestPot = { value: game.pot, winner: winners.map(w => w.player.name).join(' & ') };
        }

        saveClubData();
        const humanWon = humanTotal > 0;
        playSound(humanWon ? 'win' : 'lose');

        const winnerNames = winners.map(w => w.player.name).join(' & ');
        const handName = winners[0].eval.name;
        const banner = document.getElementById('table-banner');
        banner.textContent = humanWon
            ? `Showdown — você levou $${humanTotal} com ${handName}.`
            : `Showdown — ${winnerNames} venceu $${game.pot} com ${handName}.`;
        banner.classList.remove('hidden');
        addLog(`SHOWDOWN: ${winnerNames} levou $${game.pot} (${handName}).`, 'gold');

        renderTable();
        updateGuideAndControls();

        if (humanWon && window.FX) {
            window.FX.celebrate({
                title: winners.length > 1 ? 'Vitória dividida' : 'Vitória',
                hand: `com ${handName}`,
                amount: `+$${humanTotal}`,
                sub: `Pote de $${game.pot} · Mão #${clubData.handCount}`
            });
        }
    }

    function updateStreaksAndAchievements(winner, handEval) {
        if (winner.isHuman) {
            clubData.winStreak++;
            if (clubData.winStreak > clubData.records.bestStreak.value) {
                clubData.records.bestStreak = { value: clubData.winStreak, winner: 'Você' };
            }
            unlockAchievement('first_win');
            if (clubData.winStreak >= 3) unlockAchievement('hot_streak');
            if (game.pot >= 500) unlockAchievement('whale_pot');
            if (handEval && handEval.category >= 6) unlockAchievement('monster_hand');
            if (winner.allIn) unlockAchievement('allin_survivor');

            // Checa se é líder do clube
            const maxOther = Math.max(...DEFAULT_ROSTER.map(c => clubData.profiles[c.id].bankroll));
            if (clubData.profiles.human.bankroll > maxOther) unlockAchievement('club_leader');
        } else {
            clubData.winStreak = 0;
        }
    }

    function unlockAchievement(id) {
        if (clubData.achievements.includes(id)) return;
        clubData.achievements.push(id);
        const def = ACHIEVEMENTS_DEF.find(a => a.id === id);
        if (def) showToast(`Conquista desbloqueada: ${def.name}!`, 'success');
    }

    // ---------- 9. MESA VIVA (ENTRADAS/SAÍDAS ALEATÓRIAS) ----------
    function runLivingTableEvent() {
        const roll = Math.random();
        const available = DEFAULT_ROSTER.filter(c => !clubData.seatedIds.includes(c.id));

        // 28% de chance de alguém puxar cadeira se houver vaga
        if (roll < 0.28 && clubData.seatedIds.length < 5 && available.length > 0) {
            const newcomer = available[Math.floor(Math.random() * available.length)];
            clubData.seatedIds.push(newcomer.id);
            const bal = clubData.profiles[newcomer.id].bankroll;
            showToast(`${newcomer.name} puxou uma cadeira com $${bal}!`, 'info');
            addLog(`Mesa Viva: ${newcomer.name} entrou na mesa trazendo $${bal}.`, 'emerald');
            saveClubData();
        } else if (roll > 0.85 && clubData.seatedIds.length > 2) {
            // 15% de chance de alguém levantar guardando o saldo
            const leaveIdx = Math.floor(Math.random() * clubData.seatedIds.length);
            const leaverId = clubData.seatedIds.splice(leaveIdx, 1)[0];
            const prof = clubData.profiles[leaverId];
            showToast(`${prof.name} levantou da mesa levando $${prof.bankroll}.`, 'info');
            addLog(`Mesa Viva: ${prof.name} saiu da mesa com $${prof.bankroll} salvos.`);
            saveClubData();
        }
    }

    function triggerRandomArrival() {
        if (game.phase !== 'idle' && game.phase !== 'showdown') {
            showToast('Aguarde o fim da mão atual para chamar alguém.', 'warn');
            return;
        }
        const available = DEFAULT_ROSTER.filter(c => !clubData.seatedIds.includes(c.id));
        if (clubData.seatedIds.length >= 5) {
            showToast('A mesa já está cheia (máximo 6 jogadores).', 'warn');
            return;
        }
        if (available.length === 0) {
            showToast('Todos os jogadores do clube já estão na mesa!', 'info');
            return;
        }
        const pick = available[Math.floor(Math.random() * available.length)];
        clubData.seatedIds.push(pick.id);
        saveClubData();
        syncPlayersFromClub();
        renderTable();
        showToast(`${pick.name} sentou na mesa com $${clubData.profiles[pick.id].bankroll}!`, 'success');
        updateGuideAndControls();
    }

    // ---------- 10. CÂMERA PIXELADA ANTI-SPOILER & LEITURA ----------
    let localStream = null;
    let localAnimId = null;
    let localBlindPreview = false;
    let localCurtainOn = false;
    let calibrating = false;
    let calibrationFromSettings = false;
    let calibrationLastCard = null;
    let calibrationBusy = false;
    let manualPickedCards = [];
    let manualSelectedRank = 'A';

    function applyScanTaskUI(task, resetManual) {
        calibrating = false;
        document.getElementById('cam-modal-title').textContent = task.label;
        document.getElementById('cam-modal-sub').textContent = task.blind
            ? 'Modo Cego: a imagem fica pixelada para você não ver as cartas da IA.'
            : `Enquadre ${task.count} carta(s) física(s) e tire a foto.`;

        document.getElementById('cam-mode-pill').textContent = task.blind ? 'Modo cego · pixelado' : 'Câmera normal';
        document.getElementById('btn-local-curtain').classList.toggle('hidden', !task.blind);
        const loadingText = document.querySelector('#cam-loading p');
        if (loadingText) {
            loadingText.textContent = (clubData.aiConfig.visionMode || 'local') === 'gemini'
                ? 'Gemini Flash lendo as cartas...'
                : 'Leitor local analisando a foto...';
        }

        localCurtainOn = false;
        document.getElementById('local-curtain').classList.add('hidden');
        document.getElementById('calibrate-area').classList.add('hidden');
        document.getElementById('camera-footer-calibrate').classList.add('hidden');
        document.getElementById('camera-footer-scan').classList.remove('hidden');

        // Área manual só existe para mesa / showdown (nunca para cartas ocultas da IA)
        const manualArea = document.getElementById('manual-confirm-area');
        if (!task.blind) {
            if (resetManual) manualPickedCards = [];
            renderManualPicker(task.count);
            manualArea.classList.remove('hidden');
        } else {
            manualArea.classList.add('hidden');
        }
    }

    function openCameraForCurrentStep() {
        const task = game.currentScanTask;
        if (!task) return;

        calibrationFromSettings = false;
        applyScanTaskUI(task, true);

        document.getElementById('modal-camera').classList.remove('hidden');
        Array.from(document.querySelectorAll('.modal')).forEach(m => { if (m.id !== 'modal-camera') m.classList.add('hidden'); });
        syncScrollLock();
        startLocalCamera(task.blind);
    }

    async function startLocalCamera(isBlind) {
        stopLocalCamera();
        localBlindPreview = Boolean(isBlind);
        const video = document.getElementById('local-video');
        const canvas = document.getElementById('local-canvas');
        const ctx = canvas.getContext('2d');

        try {
            localStream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
                audio: false
            });
            video.srcObject = localStream;
            await video.play();

            const drawLoop = () => {
                if (!localStream) return;
                const w = canvas.clientWidth || 640;
                const h = canvas.clientHeight || 480;
                if (canvas.width !== w || canvas.height !== h) {
                    canvas.width = w;
                    canvas.height = h;
                }

                if (localBlindPreview) {
                    // Forte pixelização (blocos de ~32px) + escurecimento
                    const smallW = Math.max(10, Math.floor(w / 32));
                    const smallH = Math.max(8, Math.floor(h / 32));
                    ctx.imageSmoothingEnabled = false;
                    ctx.drawImage(video, 0, 0, smallW, smallH);
                    ctx.drawImage(canvas, 0, 0, smallW, smallH, 0, 0, w, h);
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
                    ctx.fillRect(0, 0, w, h);
                } else {
                    ctx.imageSmoothingEnabled = true;
                    ctx.drawImage(video, 0, 0, w, h);
                }
                localAnimId = requestAnimationFrame(drawLoop);
            };
            drawLoop();
        } catch (err) {
            const cw = canvas.width || 480, ch = canvas.height || 360;
            canvas.width = cw; canvas.height = ch;
            ctx.fillStyle = '#07130f';
            ctx.fillRect(0, 0, cw, ch);
            ctx.fillStyle = '#e5bc5b';
            ctx.font = '700 14px Manrope, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Câmera indisponível', cw / 2, ch / 2 - 18);
            ctx.fillStyle = '#9fb5aa';
            ctx.font = '600 11px Manrope, sans-serif';
            ctx.fillText('Use "Escolher foto" ou "Simular leitura"', cw / 2, ch / 2 + 8);
            ctx.fillText('ou pareie o celular por QR Code', cw / 2, ch / 2 + 26);
        }
    }

    function stopLocalCamera() {
        if (localAnimId) cancelAnimationFrame(localAnimId);
        localAnimId = null;
        if (localStream) {
            localStream.getTracks().forEach(t => t.stop());
            localStream = null;
        }
    }

    function closeCameraModal() {
        stopLocalCamera();
        calibrating = false;
        calibrationFromSettings = false;
        calibrationLastCard = null;
        document.getElementById('modal-camera').classList.add('hidden');
        document.getElementById('cam-loading').classList.add('hidden');
        syncScrollLock();
    }

    function toggleLocalCurtain() {
        localCurtainOn = !localCurtainOn;
        document.getElementById('local-curtain').classList.toggle('hidden', !localCurtainOn);
    }

    function captureLocalVideoBase64() {
        const video = document.getElementById('local-video');
        if (!localStream || !video.videoWidth) return null;
        // Captura frame LIMPO direto do elemento <video> oculto, em resolução alta
        const off = document.createElement('canvas');
        off.width = Math.min(1920, video.videoWidth);
        off.height = Math.round(off.width * (video.videoHeight / video.videoWidth));
        off.getContext('2d').drawImage(video, 0, 0, off.width, off.height);
        return off.toDataURL('image/jpeg', 0.88).split(',')[1];
    }

    async function captureLocalFrame() {
        const base64 = captureLocalVideoBase64();
        if (!base64) {
            showToast('Câmera não ativa. Use "Simular Leitura" para testar.', 'warn');
            return;
        }
        await processCapturedImage(base64, false);
    }

    // ---------- 10b. CALIBRADOR DO LEITOR LOCAL (CARTA DE TESTE) ----------
    function renderCalibrationIdle() {
        calibrationLastCard = null;
        document.getElementById('cal-result').innerHTML = '<span class="cal-hint">Enquadre 1 carta (fundo escuro ajuda) e toque em “Ler carta de teste”.</span>';
        document.getElementById('cal-ms').textContent = '';
        document.getElementById('btn-cal-continue').classList.add('hidden');
    }

    function renderCalibrationResult(cards, confidence, ms, errMessage) {
        const result = document.getElementById('cal-result');
        const msEl = document.getElementById('cal-ms');
        const continueBtn = document.getElementById('btn-cal-continue');
        if (cards && cards.length) {
            const code = cards[0];
            const rankTxt = code[0] === 'T' ? '10' : code[0];
            const sym = SUIT_SYMBOL[code[1]] || '?';
            const conf = confidence && confidence.length ? Math.round(confidence[0] * 100) : null;
            calibrationLastCard = code;
            result.innerHTML = `<div class="cal-preview">${renderCardHTML(code, 'lg')}<div class="cal-preview__copy"><span class="cal-preview__eyebrow">Leitor local reconheceu</span><strong class="cal-preview__code">${rankTxt}${sym}</strong><span class="cal-preview__meta">${conf !== null ? `Confiança ${conf}%` : 'Boa leitura'}${ms ? ` · ${ms} ms` : ''}</span></div></div>`;
            msEl.textContent = 'Confira se é a mesma carta que está na frente da câmera.';
            continueBtn.classList.remove('hidden');
            playSound('beep');
        } else {
            calibrationLastCard = null;
            const msg = errMessage || 'Aproxime a câmera, deixe a carta inteira visível, evite sombra/reflexo e tente de novo.';
            result.innerHTML = `<div class="cal-fail"><strong>Não reconheci a carta</strong><span>${escapeHtml(msg)}</span></div>`;
            msEl.textContent = '';
            continueBtn.classList.add('hidden');
        }
    }

    function openCalibrator(fromSettings) {
        if (scanBusy || calibrationBusy) return;
        calibrationFromSettings = Boolean(fromSettings);
        calibrating = true;
        calibrationLastCard = null;
        localBlindPreview = false;
        localCurtainOn = false;
        document.getElementById('local-curtain').classList.add('hidden');
        document.getElementById('manual-confirm-area').classList.add('hidden');
        document.getElementById('calibrate-area').classList.remove('hidden');
        document.getElementById('camera-footer-scan').classList.add('hidden');
        document.getElementById('camera-footer-calibrate').classList.remove('hidden');
        document.getElementById('cam-modal-title').textContent = 'Calibrar leitor de cartas';
        document.getElementById('cam-modal-sub').textContent = game.currentScanTask
            ? 'Mostre 1 carta conhecida para o leitor local. Se ele acertar, siga para o modo cego e distribua as cartas.'
            : 'Mostre 1 carta conhecida para o leitor local. Se ele acertar, o leitor está pronto para a mesa.';
        document.getElementById('cam-mode-pill').textContent = 'Calibração · 1 carta';
        const loadingText = document.querySelector('#cam-loading p');
        if (loadingText) loadingText.textContent = 'Leitor local analisando a carta...';
        renderCalibrationIdle();
        const btn = document.getElementById('btn-cal-capture');
        btn.disabled = false;
        btn.innerHTML = '<svg class="icon"><use href="#i-camera"/></svg> Ler carta de teste';

        document.getElementById('modal-camera').classList.remove('hidden');
        Array.from(document.querySelectorAll('.modal')).forEach(m => { if (m.id !== 'modal-camera') m.classList.add('hidden'); });
        syncScrollLock();
        if (!localStream) startLocalCamera(false);
    }

    function openCalibratorFromSettings() {
        closeModal('modal-settings');
        openCalibrator(true);
    }

    async function processCalibrationImage(base64Jpeg) {
        if (!calibrating || calibrationBusy) return;
        calibrationBusy = true;
        const btn = document.getElementById('btn-cal-capture');
        const loading = document.getElementById('cam-loading');
        const loadingText = document.querySelector('#cam-loading p');
        if (loadingText) loadingText.textContent = 'Leitor local analisando a carta...';
        btn.disabled = true;
        btn.textContent = 'Analisando...';
        loading.classList.remove('hidden');
        try {
            // Calibração usa sempre o leitor local (mesmo que a leitura da mesa esteja no Gemini)
            const res = await readCardsLocally(base64Jpeg, 1);
            loading.classList.add('hidden');
            renderCalibrationResult(res.cards || [], res.confidence || [], res.ms || 0);
        } catch (err) {
            loading.classList.add('hidden');
            renderCalibrationResult([], [], 0, err && err.message ? err.message : 'Não foi possível analisar a foto.');
        } finally {
            calibrationBusy = false;
            btn.disabled = false;
            btn.innerHTML = '<svg class="icon"><use href="#i-camera"/></svg> Ler carta de teste';
        }
    }

    async function captureCalibrationCard() {
        if (!calibrating || calibrationBusy) return;
        const base64 = captureLocalVideoBase64();
        if (!base64) {
            showToast('Câmera não ativa. Use "Escolher foto" para testar com uma imagem.', 'warn');
            return;
        }
        await processCalibrationImage(base64);
    }

    function handleCalibrationFile(event) {
        const file = event.target.files && event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            const dataUrl = String(e.target.result || '');
            const idx = dataUrl.indexOf(',');
            if (idx >= 0) processCalibrationImage(dataUrl.slice(idx + 1));
        };
        reader.readAsDataURL(file);
        event.target.value = '';
    }

    function finishCalibration() {
        if (!calibrationLastCard || !calibrating || calibrationBusy) return;
        const task = game.currentScanTask;
        if (task) {
            // Segue em frente para o modo de leitura da etapa atual (pixelado se for carta oculta da IA)
            applyScanTaskUI(task, false);
            localBlindPreview = Boolean(task.blind);
            showToast(task.blind
                ? 'Leitor calibrado! Modo cego ativo — distribua e leia as cartas das IAs.'
                : 'Leitor calibrado! Pronto para ler as cartas.', 'success');
            playSound('beep');
        } else {
            closeCameraModal();
            showToast('Leitor calibrado com sucesso! O leitor local está pronto para a mesa.', 'success');
            playSound('beep');
        }
    }

    function exitCalibration() {
        if (calibrationBusy) return;
        const task = game.currentScanTask;
        const reopenSettings = calibrationFromSettings;
        calibrationFromSettings = false;
        if (reopenSettings) {
            closeCameraModal();
            openModal('modal-settings');
            return;
        }
        if (task) {
            applyScanTaskUI(task, false);
            localBlindPreview = Boolean(task.blind);
        } else {
            closeCameraModal();
        }
    }

    let scanBusy = false;
    async function processCapturedImage(base64Jpeg, fromRemote) {
        const task = game.currentScanTask;
        if (!task || scanBusy) return;
        scanBusy = true;
        const loading = document.getElementById('cam-loading');
        const loadingText = document.querySelector('#cam-loading p');
        if (loadingText) {
            loadingText.textContent = (clubData.aiConfig.visionMode || 'local') === 'gemini'
                ? 'Gemini Flash lendo as cartas...'
                : 'Leitor local analisando a foto...';
        }
        loading.classList.remove('hidden');
        try {
            const { cards, source } = await readCardsFromPhoto(base64Jpeg, task.count);
            const readerLabel = source === 'gemini' ? 'Gemini' : 'leitor local';
            loading.classList.add('hidden');

            if (cards.length !== task.count) {
                const msg = task.blind
                    ? `Não consegui ler as ${task.count} cartas com clareza. Deixe as cartas separadas (sem sobrepor), melhore a luz e aproxime a câmera.`
                    : `Li ${cards.length} de ${task.count} carta(s). Deixe as cartas separadas (sem sobrepor), tire outra foto ou ajuste manualmente abaixo.`;
                showToast(msg, 'warn');
                if (fromRemote) sendRemoteFeedback(false, msg);
                if (!task.blind) {
                    manualPickedCards = cards.filter(c => !game.usedCards.has(c)).slice(0, task.count);
                    renderManualPicker(task.count);
                }
                return;
            }

            // Validação de duplicata no baralho físico
            const dup = cards.some(c => game.usedCards.has(c));
            if (dup) {
                const msg = task.blind
                    ? 'Carta repetida detectada no baralho desta mão! Troque/reposicione e escaneie novamente.'
                    : 'Uma das cartas lidas já está em uso nesta mão. Corrija abaixo ou escaneie novamente.';
                showToast(msg, 'error');
                if (fromRemote) sendRemoteFeedback(false, msg);
                return;
            }

            if (task.blind) {
                // Aceita direto sem mostrar ao humano
                applyScannedCards(cards);
                closeCameraModal();
                playSound('beep');
                const okMsg = `${task.count} cartas lidas (${readerLabel})! Pode virar para baixo.`;
                showToast(`${task.label}: ${okMsg}`, 'success');
                if (fromRemote) sendRemoteFeedback(true, okMsg);
            } else {
                // Para Mesa / Showdown: preenche confirmação rápida (ou aplica direto se veio do remoto)
                if (fromRemote) {
                    applyScannedCards(cards);
                    playSound('beep');
                    sendRemoteFeedback(true, `Mesa atualizada: ${cards.join(' ')}`);
                    showToast(`Cartas lidas via celular: ${cards.join(' ')}`, 'success');
                } else {
                    manualPickedCards = [...cards];
                    renderManualPicker(task.count);
                    playSound('beep');
                    showToast(`Cartas detectadas pelo ${readerLabel}! Confira e confirme.`, 'success');
                }
            }
        } catch (err) {
            loading.classList.add('hidden');
            const errMsg = 'Não foi possível ler a foto. Deixe as cartas separadas, ajuste o enquadramento e a luz, ou use o seletor manual.';
            showToast(errMsg, 'error');
            if (fromRemote) sendRemoteFeedback(false, errMsg);
        } finally {
            scanBusy = false;
        }
    }

    function applyScannedCards(cards) {
        const task = game.currentScanTask;
        if (!task) return;
        cards.forEach(c => game.usedCards.add(c));

        if (task.type === 'ai_hole') {
            const p = game.players.find(pl => pl.id === task.playerId);
            if (p) p.holeCards = cards;
            addLog(`${p.name} recebeu 2 cartas ocultas.`);
        } else if (task.type === 'board') {
            game.communityCards.push(...cards);
            addLog(`Mesa: ${cards.map(c => c[0] + SUIT_SYMBOL[c[1]]).join(' ')}`, 'emerald');
        } else if (task.type === 'human_showdown') {
            const h = game.players.find(pl => pl.isHuman);
            if (h) h.holeCards = cards;
            addLog(`Suas cartas reveladas: ${cards.map(c => c[0] + SUIT_SYMBOL[c[1]]).join(' ')}`, 'emerald');
        }
        playSound('card');
        advanceScanQueue();
    }

    // Modo Teste / Simular Leitura (sorteia do baralho físico restante)
    function simulateScanForCurrentStep() {
        const task = game.currentScanTask;
        if (!task) return;
        const deck = [];
        for (const r of RANKS) for (const s of SUITS) {
            const code = r + s;
            if (!game.usedCards.has(code)) deck.push(code);
        }
        const picked = [];
        for (let i = 0; i < task.count; i++) {
            const idx = Math.floor(Math.random() * deck.length);
            picked.push(deck.splice(idx, 1)[0]);
        }
        applyScannedCards(picked);
        closeCameraModal();
        playSound('beep');
        showToast(task.blind ? `Simulado: ${task.label} lidas em segredo.` : `Simulado: ${picked.join(' ')}`, 'info');
    }

    // Seletor Manual Rápido (para Mesa / Showdown)
    function renderManualPicker(expectedCount) {
        document.getElementById('manual-count-hint').textContent = `${manualPickedCards.length}/${expectedCount} selecionadas`;

        const selBox = document.getElementById('manual-selected-cards');
        selBox.innerHTML = manualPickedCards.map((c, i) => `
            <button type="button" onclick="removeManualCard(${i})" class="manual-card" title="Remover carta" aria-label="Remover ${escapeHtml(c)}">
                ${renderCardHTML(c, 'md')}
                <span class="manual-card__x" aria-hidden="true">✕</span>
            </button>
        `).join('') || '<span class="manual-placeholder">Toque em um valor e naipe abaixo…</span>';

        const ranksBox = document.getElementById('picker-ranks');
        ranksBox.innerHTML = RANKS.map(r => `
            <button type="button" onclick="selectManualRank('${r}')" class="pick-rank ${manualSelectedRank === r ? 'is-active' : ''}" aria-pressed="${manualSelectedRank === r}">
                ${r === 'T' ? '10' : r}
            </button>
        `).join('');

        const suitsBox = document.getElementById('picker-suits');
        suitsBox.innerHTML = SUITS.map(s => `
            <button type="button" onclick="addManualCard('${s}')" class="pick-suit ${(s === 'h' || s === 'd') ? 'pick-suit--red' : 'pick-suit--black'}">
                ${manualSelectedRank === 'T' ? '10' : manualSelectedRank}${SUIT_SYMBOL[s]}
            </button>
        `).join('');

        document.getElementById('btn-confirm-manual').disabled = manualPickedCards.length !== expectedCount;
    }

    function selectManualRank(r) {
        manualSelectedRank = r;
        renderManualPicker(game.currentScanTask?.count || 3);
    }

    function addManualCard(suit) {
        const task = game.currentScanTask;
        if (!task) return;
        const code = manualSelectedRank + suit;
        if (game.usedCards.has(code) || manualPickedCards.includes(code)) {
            showToast('Essa carta já saiu nesta mão!', 'warn');
            return;
        }
        if (manualPickedCards.length >= task.count) manualPickedCards.shift();
        manualPickedCards.push(code);
        renderManualPicker(task.count);
    }

    function removeManualCard(idx) {
        manualPickedCards.splice(idx, 1);
        renderManualPicker(game.currentScanTask?.count || 3);
    }

    function confirmManualCards() {
        const task = game.currentScanTask;
        if (!task || manualPickedCards.length !== task.count) return;
        applyScannedCards([...manualPickedCards]);
        closeCameraModal();
    }

    // ---------- 11. PAREAMENTO PC <-> CELULAR VIA WEBRTC (PEERJS) ----------
    let hostPeer = null;
    let hostConn = null;
    let hostRoomId = null;

    let remotePeer = null;
    let remoteConn = null;
    let remoteStream = null;
    let remoteAnimId = null;
    let remoteBlindMode = true;
    let remoteCurtainOn = false;

    function initHostPeerIfNeeded() {
        if (hostPeer) return;
        hostRoomId = 'mc-' + Math.random().toString(36).substring(2, 8);
        document.getElementById('host-room-code').textContent = hostRoomId;

        const baseUrl = window.location.href.split('?')[0];
        const scanUrl = `${baseUrl}?scanner=${hostRoomId}`;

        const qrBox = document.getElementById('qrcode-box');
        qrBox.innerHTML = '';
        if (typeof QRCode !== 'undefined') {
            new QRCode(qrBox, { text: scanUrl, width: 170, height: 170, colorDark: '#041610', colorLight: '#ffffff' });
        }

        if (typeof Peer === 'undefined') {
            document.getElementById('host-peer-status').textContent = 'PeerJS indisponível offline.';
            return;
        }

        hostPeer = new Peer(hostRoomId);
        const statusEl = document.getElementById('host-peer-status');
        hostPeer.on('open', () => {
            statusEl.textContent = 'Sala pronta! Escaneie o QR Code no celular.';
            statusEl.classList.remove('is-error', 'is-online');
        });
        hostPeer.on('error', (err) => {
            console.warn('PeerJS host error:', err);
            statusEl.textContent = 'Não foi possível abrir a sala P2P. Verifique a internet e reabra o pareamento.';
            statusEl.classList.add('is-error');
        });
        hostPeer.on('connection', (conn) => {
            hostConn = conn;
            conn.on('open', () => {
                document.getElementById('pair-dot').className = 'status-dot is-online';
                document.getElementById('pair-label').textContent = 'Celular Pareado';
                statusEl.textContent = 'Celular conectado e pronto!';
                statusEl.classList.add('is-online');
                statusEl.classList.remove('is-error');
                showToast('Celular scanner conectado à mesa!', 'success');
                notifyRemoteScanner(game.currentScanTask);
            });
            conn.on('data', (data) => {
                if (data && data.type === 'frame' && data.image) {
                    processCapturedImage(data.image, true);
                }
            });
            conn.on('close', () => {
                hostConn = null;
                document.getElementById('pair-dot').className = 'status-dot';
                document.getElementById('pair-label').textContent = 'Parear Celular';
                statusEl.textContent = 'Celular desconectado. Escaneie o QR Code novamente.';
                statusEl.classList.remove('is-online');
                showToast('Celular scanner desconectado.', 'warn');
            });
        });
    }

    function notifyRemoteScanner(task) {
        if (!hostConn || !hostConn.open) return;
        hostConn.send({ type: 'task', task });
    }

    function sendRemoteFeedback(ok, message) {
        if (!hostConn || !hostConn.open) return;
        hostConn.send({ type: 'feedback', ok, message });
    }

    async function copyRoomLink() {
        if (!hostRoomId) return;
        const baseUrl = window.location.href.split('?')[0];
        const scanUrl = `${baseUrl}?scanner=${hostRoomId}`;
        try {
            await navigator.clipboard.writeText(scanUrl);
        } catch (e) {
            const tmp = document.createElement('textarea');
            tmp.value = scanUrl;
            tmp.style.position = 'fixed';
            tmp.style.opacity = '0';
            document.body.appendChild(tmp);
            tmp.select();
            try { document.execCommand('copy'); } catch (err) {}
            tmp.remove();
        }
        showToast('Link de pareamento copiado!', 'success');
    }

    function joinAsScannerManual() {
        const code = document.getElementById('input-join-code').value.trim();
        if (!code) return;
        closeModal('modal-pair');
        enterRemoteScannerMode(code);
    }

    function enterRemoteScannerMode(roomId) {
        document.getElementById('main-header').classList.add('hidden');
        document.getElementById('table-main-view').classList.add('hidden');
        document.getElementById('scanner-remote-view').classList.remove('hidden');
        document.getElementById('btn-remote-capture').disabled = true;

        initRemoteCamera();

        const connDot = document.getElementById('remote-conn-dot');
        const connText = document.getElementById('remote-conn-text');
        if (typeof Peer === 'undefined') {
            connDot.className = 'status-dot is-offline';
            connText.textContent = 'PeerJS indisponível. Verifique a conexão.';
            return;
        }
        try {
            remotePeer = new Peer();
        } catch (err) {
            connDot.className = 'status-dot is-offline';
            connText.textContent = 'Falha ao iniciar o WebRTC neste navegador.';
            return;
        }
        remotePeer.on('error', (err) => {
            console.warn('PeerJS scanner error:', err);
            connDot.className = 'status-dot is-offline';
            connText.textContent = 'Não foi possível conectar. Confira o código e a internet.';
            showToast('Falha ao conectar ao PC. Tente novamente.', 'error');
        });
        remotePeer.on('open', () => {
            remoteConn = remotePeer.connect(roomId);
            remoteConn.on('open', () => {
                connDot.className = 'status-dot is-online';
                connText.textContent = `Conectado à sala ${roomId}`;
                playSound('beep');
            });
            remoteConn.on('close', () => {
                connDot.className = 'status-dot is-offline';
                connText.textContent = 'Conexão encerrada.';
                document.getElementById('btn-remote-capture').disabled = true;
            });
            remoteConn.on('data', (data) => {
                if (data.type === 'task') {
                    if (!data.task) {
                        document.getElementById('remote-instruction-title').textContent = 'Aguardando próxima jogada...';
                        document.getElementById('remote-instruction-sub').textContent = 'Acompanhe as apostas na tela do PC.';
                        document.getElementById('btn-remote-capture').disabled = true;
                    } else {
                        remoteBlindMode = Boolean(data.task.blind);
                        document.getElementById('remote-instruction-title').textContent = data.task.label;
                        document.getElementById('remote-instruction-sub').textContent = remoteBlindMode
                            ? `Modo cego ativo: posicione as ${data.task.count} cartas e toque no botão.`
                            : `Enquadre ${data.task.count} carta(s) da mesa dentro das marcas.`;
                        document.getElementById('remote-mode-badge').textContent = remoteBlindMode ? 'Modo cego · pixelado' : 'Câmera normal';
                        document.getElementById('btn-remote-capture').disabled = false;
                        playSound('card');
                    }
                } else if (data.type === 'feedback') {
                    showToast(data.message, data.ok ? 'success' : 'warn');
                    if (data.ok) {
                        playSound('beep');
                        if (navigator.vibrate) navigator.vibrate([80, 50, 80]);
                    }
                }
            });
        });
    }

    async function initRemoteCamera() {
        if (remoteStream) remoteStream.getTracks().forEach(t => t.stop());
        const video = document.getElementById('remote-video');
        const canvas = document.getElementById('remote-canvas');
        const ctx = canvas.getContext('2d');

        try {
            remoteStream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
                audio: false
            });
            video.srcObject = remoteStream;
            await video.play();

            const loop = () => {
                if (!remoteStream) return;
                const w = canvas.clientWidth || 400;
                const h = canvas.clientHeight || 300;
                if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }

                if (remoteBlindMode) {
                    const sw = Math.max(8, Math.floor(w / 34));
                    const sh = Math.max(8, Math.floor(h / 34));
                    ctx.imageSmoothingEnabled = false;
                    ctx.drawImage(video, 0, 0, sw, sh);
                    ctx.drawImage(canvas, 0, 0, sw, sh, 0, 0, w, h);
                    ctx.fillStyle = 'rgba(0,0,0,0.4)';
                    ctx.fillRect(0, 0, w, h);
                } else {
                    ctx.imageSmoothingEnabled = true;
                    ctx.drawImage(video, 0, 0, w, h);
                }
                remoteAnimId = requestAnimationFrame(loop);
            };
            loop();
        } catch (e) {
            showToast('Permita o acesso à câmera para usar o Scanner.', 'error');
        }
    }

    function toggleRemoteCurtain() {
        remoteCurtainOn = !remoteCurtainOn;
        document.getElementById('remote-curtain').classList.toggle('hidden', !remoteCurtainOn);
    }

    function captureAndSendRemote() {
        const video = document.getElementById('remote-video');
        if (!remoteConn || !remoteConn.open || !video.videoWidth) {
            showToast('Aguarde a conexão com o PC e a câmera.', 'warn');
            return;
        }
        const off = document.createElement('canvas');
        off.width = Math.min(1440, video.videoWidth);
        off.height = Math.round(off.width * (video.videoHeight / video.videoWidth));
        off.getContext('2d').drawImage(video, 0, 0, off.width, off.height);
        const base64 = off.toDataURL('image/jpeg', 0.86).split(',')[1];
        remoteConn.send({ type: 'frame', image: base64 });
        showToast('Foto enviada para a mesa...', 'info');
    }

    function exitScannerMode() {
        if (remoteStream) remoteStream.getTracks().forEach(t => t.stop());
        if (remotePeer) remotePeer.destroy();
        window.location.href = window.location.href.split('?')[0];
    }

    // ---------- 12. RENDERIZAÇÃO DA MESA E MODAIS ----------
    function renderTable() {
        document.getElementById('pot-display').textContent = `$${game.pot}`;
        document.getElementById('blinds-display').textContent = `${clubData.smallBlind} / ${clubData.bigBlind}`;

        // Cartas Comunitárias (animação apenas nas cartas recém-reveladas)
        const commBox = document.getElementById('community-cards');
        let commHtml = '';
        const prevShown = uiState.commShown;
        for (let i = 0; i < 5; i++) {
            if (game.communityCards[i]) {
                const isNew = i >= prevShown;
                commHtml += renderCardHTML(game.communityCards[i], 'md', isNew ? 'pcard--deal' : '');
            } else {
                commHtml += `<div class="pcard-slot" aria-hidden="true"></div>`;
            }
        }
        commBox.innerHTML = commHtml;
        uiState.commShown = game.communityCards.length;

        // Assentos das IAs
        const aiBox = document.getElementById('ai-seats-container');
        const aiPlayers = game.players.filter(p => !p.isHuman);
        aiBox.innerHTML = aiPlayers.map(p => {
            const pIdx = game.players.indexOf(p);
            const charInfo = DEFAULT_ROSTER.find(c => c.id === p.id) || DEFAULT_ROSTER[0];
            const isTurn = pIdx === game.turnIdx && game.phase !== 'idle' && game.phase !== 'showdown';
            const isDealer = pIdx === game.dealerIdx;
            const revealCards = game.phase === 'showdown' && !p.folded;
            const isThinking = isTurn && game.aiThinking;
            const engineBadge = clubData.aiConfig.showEngines && p.engine
                ? `<span class="seat__engine">${escapeHtml(p.engine)}</span>` : '';

            // Balão: apenas o que a IA realmente falou (table_talk do modelo) ou o indicador de "pensando"
            let bubble = '';
            if (isThinking) {
                bubble = `<div class="seat__talk seat__talk--thinking" role="status"><span>pensando</span><span class="typing-dots" aria-hidden="true"><i></i><i></i><i></i></span></div>`;
            } else if (p.talk) {
                bubble = `<div class="seat__talk">${escapeHtml(p.talk)}</div>`;
            }

            let revealClass = '';
            if (revealCards && p.holeCards.length === 2 && !uiState.revealedAi.has(p.id)) {
                uiState.revealedAi.add(p.id);
                revealClass = 'pcard--reveal';
            }

            const actionText = isThinking ? 'Pensando…' : (p.lastAction || charInfo.style);

            return `
                <div class="seat ${isTurn ? 'seat--turn' : ''} ${p.folded ? 'seat--folded' : ''} ${bubble ? 'seat--talking' : ''}">
                    ${bubble}
                    ${isDealer ? `<span class="seat__dealer" title="Dealer">D</span>` : ''}
                    <div class="seat__head">
                        <div class="seat__avatar" style="background:${charInfo.color}2b;border-color:${charInfo.color}99">${charInfo.emoji}</div>
                        <div class="seat__info">
                            <p class="seat__name">${escapeHtml(p.name)}</p>
                            <div class="seat__meta">
                                <span class="seat__stack">$${p.stack}</span>
                                ${engineBadge}
                            </div>
                        </div>
                    </div>
                    <div class="seat__cards">
                        ${p.holeCards.length === 2
                            ? (revealCards
                                ? renderCardHTML(p.holeCards[0], 'sm', revealClass) + renderCardHTML(p.holeCards[1], 'sm', revealClass)
                                : renderCardHTML('BACK', 'sm') + renderCardHTML('BACK', 'sm'))
                            : `<span class="seat__empty">${game.phase === 'deal_ai' ? 'Aguardando cartas…' : 'Sem cartas'}</span>`}
                    </div>
                    <div class="seat__action ${isThinking ? 'is-thinking' : ''} ${!p.lastAction && !isThinking ? 'is-idle' : ''}">${escapeHtml(actionText)}</div>
                </div>
            `;
        }).join('');

        // Assento do Humano
        const human = game.players.find(p => p.isHuman);
        if (human) {
            const hIdx = game.players.indexOf(human);
            const isTurn = hIdx === game.turnIdx && game.phase !== 'idle' && game.phase !== 'showdown';
            const isDealer = hIdx === game.dealerIdx;
            const handHtml = human.holeCards.length === 2
                ? renderCardHTML(human.holeCards[0], 'sm', 'pcard--deal') + renderCardHTML(human.holeCards[1], 'sm', 'pcard--deal')
                : `<span class="you__physical">Baralho físico</span>`;
            document.getElementById('human-seat-container').innerHTML = `
                <div class="you ${isTurn ? 'you--turn' : ''} ${human.folded ? 'you--folded' : ''}">
                    ${isDealer ? `<span class="seat__dealer" title="Dealer">D</span>` : ''}
                    <div class="you__id">
                        <div class="you__avatar"><svg class="icon"><use href="#i-spade"/></svg></div>
                        <div>
                            <p class="you__name">Você ${isTurn ? '<span class="you__turn">Sua vez</span>' : ''}</p>
                            <p class="you__stack">$${human.stack}${human.bet > 0 ? ` <span class="you__bet">· na mesa $${human.bet}</span>` : ''}</p>
                        </div>
                    </div>
                    <div class="you__hand">${handHtml}</div>
                </div>
            `;
        }
    }

    const PHASE_STEP = { deal_ai: 0, preflop: 0, scan_flop: 1, flop: 1, scan_turn: 2, turn: 2, scan_river: 3, river: 3, scan_human_showdown: 4, showdown: 5, idle: -1 };

    function updateStepper() {
        const phase = game.phase === 'showdown' ? 5 : (PHASE_STEP[game.phase] ?? -1);
        document.querySelectorAll('#phase-stepper li').forEach((li, i) => {
            li.classList.toggle('is-done', phase > i);
            li.classList.toggle('is-active', phase === i);
        });
    }

    function updateGuideAndControls() {
        const phaseEl = document.getElementById('guide-phase');
        const textEl = document.getElementById('guide-text');
        const btnStart = document.getElementById('btn-start-hand');
        const btnQuickScan = document.getElementById('btn-quick-scan');
        const waitBox = document.getElementById('action-waiting');
        const waitText = document.getElementById('action-waiting-text');
        const ctrlBox = document.getElementById('action-controls');

        updateStepper();

        const isIdleOrEnd = game.phase === 'idle' || game.phase === 'showdown';
        btnStart.classList.toggle('hidden', !isIdleOrEnd);

        if (game.currentScanTask) {
            phaseEl.textContent = 'Leitura de cartas físicas';
            textEl.textContent = `Escaneie: ${game.currentScanTask.label}`;
            btnQuickScan.classList.remove('hidden');
            waitBox.classList.remove('hidden');
            ctrlBox.classList.add('hidden');
            waitText.textContent = hostConn?.open
                ? `Celular pareado pronto. Tire a foto de "${game.currentScanTask.label}" no celular ou use o botão ao lado.`
                : `Clique em "Abrir câmera" para ler: ${game.currentScanTask.label}.`;
            return;
        }

        btnQuickScan.classList.add('hidden');

        if (isIdleOrEnd) {
            phaseEl.textContent = game.phase === 'showdown' ? 'Fim da mão' : 'Mesa pronta';
            textEl.textContent = 'Embaralhe o baralho físico e clique em "Nova Mão" para começar.';
            waitBox.classList.remove('hidden');
            ctrlBox.classList.add('hidden');
            waitText.textContent = 'Todos os saldos são salvos automaticamente.';
            return;
        }

        const current = game.players[game.turnIdx];
        phaseEl.textContent = `Rodada · ${game.phase.replace('scan_', '').toUpperCase()}`;

        if (current && current.isHuman) {
            textEl.textContent = 'Sua vez de agir. Escolha sua jogada abaixo.';
            waitBox.classList.add('hidden');
            ctrlBox.classList.remove('hidden');

            const toCall = Math.max(0, game.currentBet - current.bet);
            document.getElementById('btn-call-check').textContent = toCall === 0 ? 'Check' : `Call $${Math.min(toCall, current.stack)}`;

            const minR = Math.min(current.stack + current.bet, Math.max(game.currentBet + game.minRaise, clubData.bigBlind * 2));
            const maxR = current.stack + current.bet;
            const slider = document.getElementById('raise-slider');
            slider.min = minR;
            slider.max = Math.max(minR, maxR);
            slider.value = minR;
            updateRaiseLabel(minR);
            const cannotRaise = current.stack <= toCall;
            document.getElementById('raise-box').classList.toggle('hidden', cannotRaise);
            document.getElementById('btn-raise-submit').disabled = cannotRaise;
        } else {
            textEl.textContent = current ? `Vez de ${current.name}…` : 'Avançando rodada…';
            waitBox.classList.remove('hidden');
            ctrlBox.classList.add('hidden');
            waitText.textContent = current ? `Aguardando a decisão de ${current.name}…` : 'Processando mesa…';
        }
    }

    function syncRaiseFill(val) {
        const slider = document.getElementById('raise-slider');
        const min = Number(slider.min), max = Number(slider.max);
        const pct = max > min ? Math.max(0, Math.min(100, ((Number(val) - min) / (max - min)) * 100)) : 0;
        slider.style.setProperty('--fill', pct + '%');
    }

    function updateRaiseLabel(val) {
        const num = Number(val);
        document.getElementById('raise-value-badge').textContent = `$${num}`;
        document.getElementById('btn-raise-submit').textContent = game.currentBet === 0 ? `Bet $${num}` : `Raise $${num}`;
        syncRaiseFill(num);
    }

    function setRaisePreset(type) {
        const human = game.players.find(p => p.isHuman);
        if (!human) return;
        const slider = document.getElementById('raise-slider');
        const minR = Number(slider.min);
        const maxR = Number(slider.max);
        let target = minR;
        if (type === 'half') target = Math.round((game.currentBet + game.pot * 0.5) / 10) * 10;
        if (type === 'pot') target = Math.round((game.currentBet + game.pot) / 10) * 10;
        if (type === 'allin') target = maxR;
        target = Math.max(minR, Math.min(maxR, target));
        slider.value = target;
        updateRaiseLabel(target);
    }

    // ---------- 13. MODAIS: CLUBE, RECORDES & CONFIGURAÇÕES ----------
    function renderClubModal() {
        document.getElementById('toggle-living-table').checked = clubData.livingTable;
        document.getElementById('select-blinds').value = `${clubData.smallBlind},${clubData.bigBlind}`;
        document.getElementById('club-human-stack').textContent = `$${clubData.profiles.human.bankroll}`;

        const grid = document.getElementById('club-roster-grid');
        grid.innerHTML = DEFAULT_ROSTER.map(c => {
            const prof = clubData.profiles[c.id];
            const seated = clubData.seatedIds.includes(c.id);
            return `
                <div class="roster-card ${seated ? 'roster-card--seated' : ''}">
                    <div class="roster-card__top">
                        <div class="roster-card__id">
                            <div class="avatar" style="background:${c.color}2b;border-color:${c.color}99">${c.emoji}</div>
                            <div style="min-width:0">
                                <p class="roster-card__name">${escapeHtml(c.name)}</p>
                                <p class="roster-card__style">${escapeHtml(c.style)}</p>
                            </div>
                        </div>
                        <button onclick="toggleSeat('${c.id}')" class="seat-toggle ${seated ? 'seat-toggle--on' : 'seat-toggle--off'}">
                            ${seated ? 'Levantar' : 'Sentar'}
                        </button>
                    </div>
                    <div class="stat-bars">
                        <div class="stat">Agressividade<div class="stat__track"><div class="stat__fill stat__fill--agg" style="width:${c.stats.agg}%"></div></div></div>
                        <div class="stat">Blefe<div class="stat__track"><div class="stat__fill stat__fill--bluff" style="width:${c.stats.bluff}%"></div></div></div>
                        <div class="stat">Risco<div class="stat__track"><div class="stat__fill stat__fill--risk" style="width:${c.stats.risk}%"></div></div></div>
                    </div>
                    <div class="roster-card__foot">
                        <span class="roster-card__bank">Saldo: $${prof.bankroll}</span>
                        <button onclick="rebuyPlayer('${c.id}')" class="link-btn">+ Rebuy $1k</button>
                    </div>
                </div>
            `;
        }).join('');
    }

    function toggleSeat(id) {
        if (game.phase !== 'idle' && game.phase !== 'showdown') {
            showToast('Termine a mão atual antes de mudar os assentos.', 'warn');
            return;
        }
        const idx = clubData.seatedIds.indexOf(id);
        if (idx >= 0) {
            clubData.seatedIds.splice(idx, 1);
        } else {
            if (clubData.seatedIds.length >= 5) {
                showToast('Máximo de 5 IAs na mesa (6 jogadores no total).', 'warn');
                return;
            }
            clubData.seatedIds.push(id);
        }
        saveClubData();
        syncPlayersFromClub();
        renderClubModal();
        renderTable();
        updateGuideAndControls();
    }

    function rebuyPlayer(id, silent = false) {
        clubData.profiles[id].bankroll += 1000;
        clubData.profiles[id].rebuys++;
        saveClubData();
        const active = game.players.find(p => p.id === id);
        if (active && (game.phase === 'idle' || game.phase === 'showdown')) {
            active.stack = clubData.profiles[id].bankroll;
        }
        if (!silent) {
            showToast(`Rebuy de $1.000 para ${clubData.profiles[id].name}!`, 'success');
            renderClubModal();
            renderTable();
        }
    }

    function saveClubSettings() {
        clubData.livingTable = document.getElementById('toggle-living-table').checked;
        const [sb, bb] = document.getElementById('select-blinds').value.split(',').map(Number);
        clubData.smallBlind = sb;
        clubData.bigBlind = bb;
        saveClubData();
        renderTable();
    }

    function renderRecordsModal() {
        const r = clubData.records;
        document.getElementById('records-hall-grid').innerHTML = [
            { title: 'Maior pote', val: `$${r.biggestPot.value}`, sub: r.biggestPot.winner },
            { title: 'Melhor mão', val: r.bestHand.name, sub: r.bestHand.winner },
            { title: 'Maior sequência', val: `${r.bestStreak.value} vit.`, sub: r.bestStreak.winner },
            { title: 'Maior blefe', val: `$${r.biggestBluff.value}`, sub: r.biggestBluff.winner }
        ].map(item => `
            <div class="record-card">
                <p class="record-card__label">${escapeHtml(item.title)}</p>
                <p class="record-card__value">${escapeHtml(item.val)}</p>
                <p class="record-card__sub">${escapeHtml(item.sub || '-')}</p>
            </div>
        `).join('');

        const ranked = Object.values(clubData.profiles).sort((a, b) => b.bankroll - a.bankroll);
        document.getElementById('ranking-tbody').innerHTML = ranked.map((p, i) => `
            <tr class="${p.id === 'human' ? 'is-you' : ''}">
                <td class="rank-pos">#${i + 1}</td>
                <td>${escapeHtml(p.name)}</td>
                <td class="ta-r cell-bank">$${p.bankroll}</td>
                <td class="ta-r cell-wins">${p.wins}</td>
                <td class="ta-r cell-bank hide-sm">$${p.biggestPot}</td>
                <td class="ta-r hide-sm">${p.rebuys}</td>
            </tr>
        `).join('');

        document.getElementById('achievements-grid').innerHTML = ACHIEVEMENTS_DEF.map(a => {
            const unlocked = clubData.achievements.includes(a.id);
            return `
                <div class="achievement ${unlocked ? 'achievement--unlocked' : ''}">
                    <span class="achievement__icon">${a.icon}</span>
                    <div style="min-width:0">
                        <p class="achievement__name">${escapeHtml(a.name)}</p>
                        <p class="achievement__desc">${escapeHtml(a.desc)}</p>
                    </div>
                </div>
            `;
        }).join('');
    }

    // ---------- 13b. PROVEDORES DE IA (UI + PERSISTÊNCIA) ----------
    let settingsDraftProviders = null;

    function providerStatusInfo(p) {
        if (p.enabled === false) return { key: 'off', text: 'Desativado' };
        const isLocal = isLocalProvider(p) || (getProviderMeta(p).kind === 'local');
        if (isLocal) {
            return { key: 'ready', text: 'Sempre disponível · offline' };
        }
        if (!isProviderConfigured(p)) {
            let text = 'Sem chave';
            if (p.kind === 'openai' && !(p.baseUrl || '').trim()) text = 'Informe a Base URL';
            else if (p.kind === 'openai' && !(p.model || '').trim()) text = 'Informe o modelo';
            return { key: 'empty', text };
        }
        const h = providerHealth[p.id];
        if (h && h.cooldownUntil && h.cooldownUntil > Date.now()) {
            return { key: 'cooldown', text: `Em descanso (${h.reason || 'limite'}) · volta ${formatProviderClock(h.cooldownUntil)}` };
        }
        return { key: 'ready', text: 'Pronto para o ciclo' };
    }

    function renderSettingsProviders() {
        const box = document.getElementById('providers-list');
        if (!box) return;
        const list = settingsDraftProviders || clubData.aiConfig.providers || [];
        box.innerHTML = list.map(p => {
            const meta = getProviderMeta(p);
            const st = providerStatusInfo(p);
            const isLocal = isLocalProvider(p) || meta.kind === 'local';
            const isGemini = !isLocal && (p.kind === 'gemini' || meta.kind === 'gemini');
            const keyPlaceholder = meta.keyPlaceholder || 'cole sua chave';
            const showUrlField = !isGemini && !isLocal;
            const safeId = escapeHtml(p.id);
            const modelPlaceholder = (meta.modelHint || '').replace(/^Ex\.:\s*|^Modelos grátis:\s*/, '').split('·')[0].trim() || 'modelo';
            const fieldsHtml = isLocal ? `
                    <p class="provider-card__hint">Não requer chave, internet ou cota. Entra por último no ciclo como reserva garantida e também fala na mesa.</p>` : `
                    ${p.custom ? `
                    <label class="field">
                        <span class="field-label">Nome do provedor</span>
                        <input data-field="label" type="text" class="input" value="${escapeHtml(p.label || '')}" placeholder="Meu provedor" autocomplete="off">
                    </label>` : ''}
                    <div class="field-grid">
                        <label class="field">
                            <span class="field-label">${isGemini ? 'API Key (Google AI Studio)' : 'API Key'}</span>
                            <input data-field="apiKey" type="password" class="input" value="${escapeHtml(p.apiKey || '')}" placeholder="${escapeHtml(keyPlaceholder)}" autocomplete="off">
                        </label>
                        <label class="field">
                            <span class="field-label">Modelo</span>
                            <input data-field="model" type="text" class="input" value="${escapeHtml(p.model || '')}" placeholder="${escapeHtml(modelPlaceholder)}" autocomplete="off">
                        </label>
                    </div>
                    ${showUrlField ? `
                    <label class="field">
                        <span class="field-label">Base URL (compatível com OpenAI)</span>
                        <input data-field="baseUrl" type="url" class="input" value="${escapeHtml(p.baseUrl || (meta.baseUrl || ''))}" placeholder="https://.../v1/chat/completions" autocomplete="off">
                    </label>` : ''}`;
            return `
                <div class="engine-card provider-card${isLocal ? ' engine-card--local' : ''}" data-provider-id="${safeId}">
                    <div class="engine-card__head">
                        <div class="provider-card__headline">
                            <span class="engine-card__title">${escapeHtml(meta.label || p.label)}</span>
                            <span class="badge badge--${meta.tone || 'indigo'}">${escapeHtml(meta.badge || 'Personalizado')}</span>
                        </div>
                        <label class="check-row check-row--compact">
                            <input type="checkbox" class="switch" data-field="enabled" ${p.enabled !== false ? 'checked' : ''}>
                            <span>Ativo</span>
                        </label>
                    </div>
                    <p class="modal-text">${escapeHtml(meta.desc || '')}${meta.keyUrl ? ` <a class="text-link" href="${meta.keyUrl}" target="_blank" rel="noopener">${escapeHtml(meta.keyCta || 'Obter chave')}</a>` : ''}</p>
                    ${fieldsHtml}
                    <div class="provider-card__foot">
                        <span class="provider-status provider-status--${st.key}"><i></i>${escapeHtml(st.text)}</span>
                        ${st.key === 'cooldown' ? `<button type="button" class="link-btn" onclick="resetProviderCooldown('${safeId}')">Reativar agora</button>` : ''}
                        ${p.custom ? `<button type="button" class="link-btn link-btn--danger" onclick="removeCustomProvider('${safeId}')">Remover</button>` : ''}
                    </div>
                    ${!isLocal && meta.modelHint ? `<p class="provider-card__hint">${escapeHtml(meta.modelHint)}</p>` : ''}
                </div>
            `;
        }).join('');
    }

    function updateProviderCardStatus(card) {
        if (!card) return;
        const id = card.getAttribute('data-provider-id');
        const baseList = settingsDraftProviders || clubData.aiConfig.providers || [];
        const prev = baseList.find(p => p.id === id) || { id };
        const meta = getProviderMeta(prev);
        const read = (field) => {
            const el = card.querySelector('[data-field="' + field + '"]');
            if (!el) return null;
            return el.type === 'checkbox' ? el.checked : el.value.trim();
        };
        const baseVal = read('baseUrl');
        const resolvedKind = (prev.kind === 'local' || meta.kind === 'local') ? 'local'
            : (prev.kind === 'gemini' || meta.kind === 'gemini') ? 'gemini' : 'openai';
        const draft = {
            ...prev,
            kind: resolvedKind,
            apiKey: resolvedKind === 'local' ? '' : (read('apiKey') || ''),
            baseUrl: resolvedKind === 'local' ? '' : (baseVal !== null ? baseVal : (prev.baseUrl || meta.baseUrl || '')),
            model: resolvedKind === 'local' ? (prev.model || meta.model || 'mesa-cega-local-v2') : (read('model') || ''),
            enabled: Boolean(read('enabled'))
        };
        const st = providerStatusInfo(draft);
        const el = card.querySelector('.provider-status');
        if (el) {
            el.className = 'provider-status provider-status--' + st.key;
            el.innerHTML = '<i></i>' + escapeHtml(st.text);
        }
    }

    function collectProvidersFromForm() {
        const box = document.getElementById('providers-list');
        const baseList = settingsDraftProviders || clubData.aiConfig.providers || [];
        if (!box) return baseList;
        const existing = new Map(baseList.map(p => [p.id, p]));
        const out = [];
        box.querySelectorAll('.provider-card[data-provider-id]').forEach(card => {
            const id = card.getAttribute('data-provider-id');
            const prev = existing.get(id) || { id };
            const meta = getProviderMeta(prev);
            const read = (field) => {
                const el = card.querySelector('[data-field="' + field + '"]');
                if (!el) return null;
                return el.type === 'checkbox' ? el.checked : el.value.trim();
            };
            const isBuiltin = Boolean(PROVIDER_PRESETS.find(x => x.id === id));
            const labelVal = read('label');
            const baseVal = read('baseUrl');
            const resolvedKind = (prev.kind === 'local' || meta.kind === 'local') ? 'local'
                : (prev.kind === 'gemini' || meta.kind === 'gemini') ? 'gemini' : 'openai';
            out.push({
                id,
                label: String(labelVal || meta.label || prev.label || 'Provedor').trim() || 'Provedor',
                kind: resolvedKind,
                baseUrl: resolvedKind === 'local' ? '' : (baseVal !== null ? baseVal : (prev.baseUrl || meta.baseUrl || '')),
                model: resolvedKind === 'local' ? (prev.model || meta.model || 'mesa-cega-local-v2') : (read('model') || ''),
                apiKey: resolvedKind === 'local' ? '' : (read('apiKey') || ''),
                enabled: Boolean(read('enabled')),
                builtin: isBuiltin,
                custom: !isBuiltin
            });
        });
        settingsDraftProviders = out;
        return out;
    }

    function addCustomProviderCard() {
        collectProvidersFromForm();
        const id = 'custom-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
        settingsDraftProviders.push({
            id, label: 'Provedor personalizado', kind: 'openai',
            baseUrl: '', model: '', apiKey: '', enabled: true, builtin: false, custom: true
        });
        renderSettingsProviders();
        setTimeout(() => {
            const card = document.querySelector('.provider-card[data-provider-id="' + id + '"]');
            if (card) {
                card.scrollIntoView({ behavior: 'smooth', block: 'center' });
                const inp = card.querySelector('[data-field="label"]');
                if (inp) inp.focus();
            }
        }, 40);
    }

    function removeCustomProvider(id) {
        collectProvidersFromForm();
        settingsDraftProviders = settingsDraftProviders.filter(p => p.id !== id || p.builtin);
        delete providerHealth[id];
        savePoolHealth();
        renderSettingsProviders();
        showToast('Provedor removido da lista. Clique em salvar para confirmar.', 'info');
    }

    function resetProviderCooldown(id) {
        collectProvidersFromForm();
        delete providerHealth[id];
        savePoolHealth();
        renderSettingsProviders();
        showToast('Provedor liberado para o ciclo novamente.', 'success');
    }

    function loadSettingsIntoForm() {
        const c = clubData.aiConfig;
        document.getElementById('cfg-vision-mode').value = c.visionMode || 'local';
        document.getElementById('cfg-show-engines').checked = Boolean(c.showEngines);
        settingsDraftProviders = JSON.parse(JSON.stringify(c.providers || normalizeProviders(c)));
        renderSettingsProviders();
    }

    function saveAISettings() {
        const oldMap = new Map((clubData.aiConfig.providers || []).map(p => [p.id, p]));
        const providers = collectProvidersFromForm().map(p => ({ ...p }));
        // Se a chave/URL/modelo mudou, limpa o descanso daquele provedor
        providers.forEach(p => {
            const old = oldMap.get(p.id);
            if (!old || old.apiKey !== p.apiKey || old.baseUrl !== p.baseUrl || old.model !== p.model || old.kind !== p.kind) {
                delete providerHealth[p.id];
            }
        });
        clubData.aiConfig = {
            ...clubData.aiConfig,
            providers,
            visionMode: document.getElementById('cfg-vision-mode').value,
            showEngines: document.getElementById('cfg-show-engines').checked,
            engineMode: 'pool'
        };
        syncLegacyAIConfig();
        savePoolHealth();
        settingsDraftProviders = null;
        saveClubData();
        renderTable();
        closeModal('modal-settings');
        const active = getActiveProviders().length;
        if (active) showToast(`Provedores salvos: ${active} ativo(s) no ciclo.`, 'success');
        else showToast('Salvo. Nenhum provedor ativo: a IA local de emergência assume as jogadas.', 'warn');
    }

    function exportClubBackup() {
        const blob = new Blob([JSON.stringify(clubData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `mesa-cega-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
    }

    function importClubBackup(event) {
        const file = event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const parsed = JSON.parse(e.target.result);
                if (!parsed.profiles) throw new Error('Formato inválido');
                const def = createDefaultClubData();
                const mergedAi = { ...def.aiConfig, ...(parsed.aiConfig || {}) };
                mergedAi.providers = normalizeProviders(mergedAi);
                mergedAi.engineMode = 'pool';
                clubData = {
                    ...def,
                    ...parsed,
                    profiles: { ...def.profiles, ...(parsed.profiles || {}) },
                    records: { ...def.records, ...(parsed.records || {}) },
                    aiConfig: mergedAi
                };
                syncLegacyAIConfig();
                providerHealth = {};
                savePoolHealth();
                poolCursor = 0;
                uiState.lastEngineLabel = undefined;
                saveClubData();
                syncPlayersFromClub();
                renderTable();
                renderRecordsModal();
                updateGuideAndControls();
                showToast('Backup importado com sucesso!', 'success');
            } catch (err) {
                showToast('Arquivo de backup inválido.', 'error');
            }
        };
        reader.readAsText(file);
        event.target.value = '';
    }

    // ---------- 14. PWA (service worker + instalação) ----------
    let deferredInstallPrompt = null;

    async function promptInstall() {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        try { await deferredInstallPrompt.userChoice; } catch (e) {}
        deferredInstallPrompt = null;
        const btn = document.getElementById('btn-install');
        if (btn) btn.hidden = true;
    }

    function initPWA() {
        if ('serviceWorker' in navigator && location.protocol !== 'file:') {
            navigator.serviceWorker.register('./sw.js').catch((err) => {
                console.warn('Service worker não registrado:', err);
            });
        }
        const standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            deferredInstallPrompt = e;
            const btn = document.getElementById('btn-install');
            if (btn && !standalone) btn.hidden = false;
        });
        window.addEventListener('appinstalled', () => {
            deferredInstallPrompt = null;
            const btn = document.getElementById('btn-install');
            if (btn) btn.hidden = true;
            showToast('Aplicativo instalado! Já pode abrir pela tela inicial.', 'success');
        });
    }

    // ---------- 15. INICIALIZAÇÃO ----------
    function initUI() {
        applyMuteUI();

        // Fechar modais clicando no fundo
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target !== modal) return;
                if (modal.id === 'modal-camera') closeCameraModal();
                else closeModal(modal.id);
            });
        });

        // Fechar modais com ESC
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;
            const open = Array.from(document.querySelectorAll('.modal')).filter(m => !m.classList.contains('hidden'));
            if (!open.length) return;
            const top = open[open.length - 1];
            if (top.id === 'modal-camera') closeCameraModal();
            else closeModal(top.id);
        });

        // Status dos provedores atualiza ao vivo enquanto o usuário digita/troca o toggle
        const provBox = document.getElementById('providers-list');
        if (provBox) {
            const onEdit = (e) => {
                const card = e.target && e.target.closest ? e.target.closest('.provider-card') : null;
                if (card) updateProviderCardStatus(card);
            };
            provBox.addEventListener('input', onEdit);
            provBox.addEventListener('change', onEdit);
        }

        initPWA();

        // Pré-gera os modelos locais de leitura de cartas sem travar a primeira pintura
        setTimeout(() => {
            try { if (window.YoloCardReader) window.YoloCardReader.warmup(); } catch (e) {}
        }, 700);
    }

    window.onload = function () {
        const params = new URLSearchParams(window.location.search);
        const scannerRoom = params.get('scanner');
        if (scannerRoom) {
            enterRemoteScannerMode(scannerRoom);
            return;
        }
        syncPlayersFromClub();
        renderTable();
        updateGuideAndControls();
        initUI();
    };
