// assets/js/skills.js

// Maximal 3 Nutzungen pro Arena
const MAX_SKILL_USES_PER_ARENA = 3;
const SKILL_ICON_PATHS = {
    'Mutige Abwehr': 'assets/images/icons/shield_ability.png',
    'Akute Stärke': 'assets/images/icons/strength_ability.png',
    'Intuitive Agilität': 'assets/images/icons/speed_ability.png',
    'Ewige Macht': 'assets/images/icons/skill_ewige_macht.png'
};

/** Rohwert aus Snapshot/Config zu einer Zahl (Komma ok). */
function __parseVersusNumeric(raw) {
    if (raw === null || raw === undefined || raw === '') return NaN;
    if (typeof raw === 'number' && isFinite(raw)) return raw;
    const s = String(raw).trim().replace(/\s/g, '').replace(/,/g, '.');
    if (s === '') return NaN;
    const n = parseFloat(s);
    return isFinite(n) ? n : NaN;
}

const IA_SKILL_LABEL = 'Intuitive Agilität';

function __normSkillLabel(s) {
    return String(s || '')
        .normalize('NFC')
        .replace(/\u00a0/g, ' ')
        .trim();
}

/** Gleicher Name wie in PHP/API (Umlaute, NFC, keine NBSP-Unterschiede). */
function __isIntuitiveAgilitaetSkillName(name) {
    const raw = __normSkillLabel(name);
    if (!raw) return false;
    if (raw === __normSkillLabel(IA_SKILL_LABEL)) return true;
    // Robuster Match für Encoding-/Umlaut-Varianten (z. B. Agilitaet / AgilitÃ¤t)
    const s = raw.toLowerCase();
    return s.indexOf('intuitive') !== -1 && s.indexOf('agilit') !== -1;
}

/** Mutige Abwehr: robuster Name-Match (Umlaut/Encoding), kein Malus auf ausgehenden Schaden. */
function __isMutigeAbwehrSkillName(name) {
    try {
        const s = __normSkillLabel(name).toLowerCase();
        if (!s) return false;
        if (s === 'mutige abwehr') return true;
        return s.indexOf('mutige') !== -1 && s.indexOf('abwehr') !== -1;
    } catch (_) {
        return false;
    }
}

/** Akute Stärke: robuster Name-Match — kein erhöhter eingehender Schaden (Defense-Faktor immer 1). */
function __isAkuteStaerkeSkillName(name) {
    try {
        const s = __normSkillLabel(name).toLowerCase();
        if (!s) return false;
        if (s === __normSkillLabel('Akute Stärke').toLowerCase()) return true;
        if (s.indexOf('akute') === -1) return false;
        return s.indexOf('stärk') !== -1 || s.indexOf('starke') !== -1 || s.indexOf('staerke') !== -1;
    } catch (_) {
        return false;
    }
}

/** Himmlische Kraft entfernt — immer false, damit nur die Gladiator-Fähigkeit gilt. */
function __isHimmlischeKraftSkillName(name) {
    return false;
}
try {
    if (typeof window !== 'undefined') {
        window.__isHimmlischeKraftSkillName = __isHimmlischeKraftSkillName;
    }
} catch (_) {}

/** Shallow-Merge ohne Object.assign — vermeidet Abbruch bei Zirkelbezügen/Gettern in Arena/MissionConfig. */
function __mergeArenaConfigsSafe() {
    const merged = {};
    try {
        const sources = [typeof window !== 'undefined' ? window.MissionConfig : null, typeof window !== 'undefined' ? window.ArenaConfig : null];
        for (let si = 0; si < sources.length; si++) {
            const src = sources[si];
            if (!src || typeof src !== 'object') continue;
            let keys = [];
            try {
                keys = Object.keys(src);
            } catch (_) {
                continue;
            }
            for (let ki = 0; ki < keys.length; ki++) {
                const k = keys[ki];
                try {
                    merged[k] = src[k];
                } catch (_) {
                    /* Getter o. Ä. — ignorieren */
                }
            }
        }
    } catch (_) {}
    return merged;
}

/**
 * Versus-Zahlen: zuerst nicht-leerer Wert aus Snapshot, sonst Arena/Mission (einzelner Key kann im Snapshot fehlen).
 * Auf window für arena_game / Overlay.
 */
function __resolveVersusCfgNumber(key) {
    try {
        const w = typeof window !== 'undefined' ? window : null;
        const snapRaw = w && w.__gloryVersusSkillFromSettings;
        const snapOk = snapRaw && typeof snapRaw === 'object' && !Array.isArray(snapRaw);
        const live = w ? (window.ArenaConfig || window.MissionConfig || {}) : {};
        let raw = undefined;
        if (snapOk) {
            const sv = snapRaw[key];
            if (sv !== undefined && sv !== null && sv !== '') raw = sv;
        }
        if ((raw === undefined || raw === null || raw === '') && live) {
            const lv = live[key];
            if (lv !== undefined && lv !== null && lv !== '') raw = lv;
        }
        return __parseVersusNumeric(raw);
    } catch (_) {
        return NaN;
    }
}

if (typeof window !== 'undefined') {
    window.__resolveVersusCfgNumber = __resolveVersusCfgNumber;
    window.__isIntuitiveAgilitaetSkillName = __isIntuitiveAgilitaetSkillName;
    window.__isAkuteStaerkeSkillName = __isAkuteStaerkeSkillName;
}

function __versusGameplayMultiplier(key) {
    const n = __resolveVersusCfgNumber(key);
    return isFinite(n) ? n : 1;
}

/** Skill aktiv + IA. Arena-Pickups ueberschreiben den Klassen-Skill strikt. */
const EWIGE_MACHT_ROLLS = ['Akute Stärke', 'Mutige Abwehr', 'Intuitive Agilität'];

function __isEwigeMachtSkillName(name) {
    return __normSkillLabel(name) === 'Ewige Macht';
}

/** Alle Fähigkeiten 60s, auch Pickups. Nur Intuitive Agilität: 21s, Premium 42s. Ewige Macht bleibt 60s. Blutrausch-Bonus kommt dazu. */
export function arenaResolveSkillDurationSec(skillName, cfg) {
    cfg = cfg || ((typeof window !== 'undefined' && window.ArenaConfig) ? window.ArenaConfig : {});
    const n = String(skillName || '');
    const premium = !!(cfg && cfg.premiumActive === true);
    const shortSkill = __isIntuitiveAgilitaetSkillName(n) && !__isEwigeMachtSkillName(n);
    const base = shortSkill ? (premium ? 42 : 21) : 60;
    let bonus = Number(cfg && cfg.skillTreeSkillDurationBonusSec);
    if (!isFinite(bonus) || bonus < 0) bonus = 0;
    return Math.max(1, base + bonus);
}
if (typeof window !== 'undefined') {
    window.arenaResolveSkillDurationSec = arenaResolveSkillDurationSec;
}

function __rollEwigeMachtEffect() {
    return EWIGE_MACHT_ROLLS[Math.floor(Math.random() * EWIGE_MACHT_ROLLS.length)];
}

function __skillManagerUsesVersusMultipliers(self) {
    if (!self) return false;
    if (self.pickupBuffActive && self.pickupBuffTimer > 0) {
        if (self.ewigeMachtRoll && __isIntuitiveAgilitaetSkillName(self.ewigeMachtRoll)) return true;
        return __isIntuitiveAgilitaetSkillName(self.pickupBuffName);
    }
    if (self.active) {
        if (self.ewigeMachtRoll && __isIntuitiveAgilitaetSkillName(self.ewigeMachtRoll)) return true;
        return __isIntuitiveAgilitaetSkillName(self.skillName || self.classSkillName);
    }
    return false;
}

function __getSkillCfg() {
    try {
        if (typeof window === 'undefined') return {};
        let merged = __mergeArenaConfigsSafe();
        const vk = ['skillCdVersusSec', 'skillVersusSpeedMult', 'skillVersusAttackSpeedMult', 'skillVersusAttackMult'];
        const snap = typeof window !== 'undefined' ? window.__gloryVersusSkillFromSettings : null;
        if (snap && typeof snap === 'object') {
            for (let i = 0; i < vk.length; i++) {
                const k = vk[i];
                const n = __parseVersusNumeric(snap[k]);
                if (isFinite(n)) merged[k] = n;
            }
        }
        for (let i = 0; i < vk.length; i++) {
            const k = vk[i];
            const num = __skillCfgNumFromWindow(k);
            if (isFinite(num)) merged[k] = num;
        }
        return merged;
    } catch (_) {
        return {};
    }
}

function __num(val, fallback, min, max) {
    const n = Number(val);
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
}

/**
 * Liest numerische Werte direkt aus window.ArenaConfig / window.MissionConfig (inline aus site_settings),
 * bevor ein gemergtes Config-Objekt genutzt wird. So greifen die im Admin gesetzten Versus-Skill-Multiplikatoren zuverlässig.
 */
function __skillCfgNumFromWindow(key) {
    const readFrom = (obj) => {
        if (!obj || typeof obj !== 'object') return NaN;
        const raw = obj[key];
        if (raw === null || raw === undefined) return NaN;
        if (typeof raw === 'number' && isFinite(raw)) return raw;
        const s = String(raw).trim().replace(/\s/g, '').replace(/,/g, '.');
        if (s === '') return NaN;
        const n = parseFloat(s);
        return isFinite(n) ? n : NaN;
    };
    try {
        if (typeof window !== 'undefined' && window.__gloryVersusSkillFromSettings && typeof window.__gloryVersusSkillFromSettings === 'object') {
            const nSnap = readFrom(window.__gloryVersusSkillFromSettings);
            if (isFinite(nSnap)) return nSnap;
        }
        if (typeof window === 'undefined') return NaN;
        let n = readFrom(window.ArenaConfig);
        if (isFinite(n)) return n;
        n = readFrom(window.MissionConfig);
        if (isFinite(n)) return n;
    } catch (_) {}
    return NaN;
}

export class SkillManager {
    constructor() {
        this.active = false;
        this.timer = 0;
        this.duration = 21.0; // Skill hält 21 Sekunden (Premium: 42s via ArenaConfig)
        this.cooldownTimer = 0;
        this.cooldownDuration = 60.0; // Abklingzeit 60 Sekunden
        this.skillName = null; // Aktive Spezialfähigkeit (Klassen-Skill nach Leertaste)
        this.classSkillName = null; // Klassen-Skill aus DB – wird vom Pickup nicht überschrieben
        this.usesRemaining = MAX_SKILL_USES_PER_ARENA; // Pro Arenabesuch max 3 Nutzungen
        this._lastSaveMs = 0;
        // Temporärer Arena-Pickup (sofort, ohne Lager/Server); wird bei Leertaste-Spezialfähigkeit beendet
        this.pickupBuffActive = false;
        this.pickupBuffName = null;
        this.pickupBuffTimer = 0;
        this.pickupBuffDuration = 21.0;
        this.ewigeMachtRoll = null;
    }

    _assignEwigeMachtRoll() {
        this.ewigeMachtRoll = __rollEwigeMachtEffect();
        return this.ewigeMachtRoll;
    }

    _clearEwigeMachtRoll() {
        this.ewigeMachtRoll = null;
    }

    _storageKey() {
        try {
            const cfg = (typeof window !== 'undefined' && window.ArenaConfig) ? window.ArenaConfig : {};
            const userId = cfg.playerUserId || cfg.userId || 'u';
            const charName = (cfg.playerCharName || cfg.playerCharNameOriginal || cfg.charName || 'char').toString().toLowerCase();
            return 'arena_skill_state_' + userId + '_' + charName;
        } catch (_) {
            return 'arena_skill_state_default';
        }
    }

    _saveState(force) {
        try {
            const nameKey = this.skillName || this.classSkillName;
            if (!nameKey) return;
            const nowMs = Date.now();
            // nicht bei jedem Frame in localStorage schreiben (activate/Kill nutzen force)
            if (!force && this._lastSaveMs && (nowMs - this._lastSaveMs) < 500) return;
            this._lastSaveMs = nowMs;
            const payload = {
                skillName: nameKey,
                active: this.active,
                timer: this.timer,
                cooldownTimer: this.cooldownTimer,
                usesRemaining: this.usesRemaining,
                savedAtMs: nowMs
            };
            const key = this._storageKey();
            window.localStorage && window.localStorage.setItem(key, JSON.stringify(payload));
        } catch (_) {}
    }

    clearPersistedState() {
        try {
            const key = this._storageKey();
            if (window.localStorage) window.localStorage.removeItem(key);
        } catch (_) {}
    }

    /**
     * Nur lesen: verbleibende Nutzungen aus localStorage (gleicher Key wie _saveState).
     * @param {string|null} skillFromDB wenn gesetzt, muss data.skillName übereinstimmen
     * @returns {number|null} geklemmt 0..MAX oder null
     */
    readPersistedUsesRemaining(skillFromDB) {
        try {
            if (typeof window === 'undefined' || !window.localStorage) return null;
            const key = this._storageKey();
            const raw = window.localStorage.getItem(key);
            if (!raw) return null;
            let data;
            try {
                data = JSON.parse(raw);
            } catch (_) {
                return null;
            }
            if (!data || typeof data.usesRemaining !== 'number' || !isFinite(data.usesRemaining)) return null;
            if (skillFromDB && data.skillName && String(data.skillName) !== String(skillFromDB)) return null;
            return Math.max(0, Math.min(MAX_SKILL_USES_PER_ARENA, data.usesRemaining));
        } catch (_) {
            return null;
        }
    }

    /** Rest-Nutzungen immer 0..MAX (verhindert >3 durch Sync-Bugs oder Race). */
    _clampUsesRemaining() {
        const m = MAX_SKILL_USES_PER_ARENA;
        let u = this.usesRemaining;
        if (typeof u !== 'number' || !isFinite(u)) {
            this.usesRemaining = m;
            return;
        }
        u = Math.floor(u);
        this.usesRemaining = Math.max(0, Math.min(m, u));
    }

    /**
     * Aus localStorage nur noch verbleibende Nutzungen übernehmen (Arena-Wechsel = voller Reload).
     * Aktiver Skill, Cooldown und Pickup-Buff werden nie wiederhergestellt — sonst „läuft“ der Skill in der nächsten Arena weiter.
     */
    _restoreState(skillFromDB) {
        try {
            const key = this._storageKey();
            if (!window.localStorage) return false;
            const raw = window.localStorage.getItem(key);
            if (!raw) return false;
            let data;
            try { data = JSON.parse(raw); } catch (_) { return false; }
            if (!data || !data.skillName || data.skillName !== skillFromDB) return false;
            this.skillName = skillFromDB;
            this.classSkillName = skillFromDB;
            this.active = false;
            this.timer = 0;
            this.cooldownTimer = 0;
            if (__isHimmlischeKraftSkillName(skillFromDB)) {
                this.duration = 90.0;
                this.cooldownDuration = 30.0;
            }
            this.clearArenaPickupBuff();
            let ur = (typeof data.usesRemaining === 'number') ? data.usesRemaining : MAX_SKILL_USES_PER_ARENA;
            if (!isFinite(ur)) ur = MAX_SKILL_USES_PER_ARENA;
            this.usesRemaining = Math.max(0, Math.min(MAX_SKILL_USES_PER_ARENA, ur));
            this._clampUsesRemaining();
            setTimeout(() => this.updateSkillBar(), 100);
            this._saveState(true);
            return true;
        } catch (e) {
            console.warn("SkillSystem Zustand konnte nicht wiederhergestellt werden:", e);
            return false;
        }
    }

    /**
     * Klassen-Cooldown + Skillbaum-Senkung (z. B. Versus Blitzschritt).
     * Muss auch nach localStorage-Restore laufen — sonst bleibt 60s.
     */
    _applyCooldownSettings(skillFromDB) {
        if (!skillFromDB) return;
        const cfg = __getSkillCfg();
        if (__isHimmlischeKraftSkillName(skillFromDB)) {
            this.cooldownDuration = 30.0;
        } else if (skillFromDB === 'Akute Stärke') {
            this.cooldownDuration = __num(cfg.skillCdPriscusSec, this.cooldownDuration, 1, 3600);
        } else if (skillFromDB === 'Mutige Abwehr') {
            this.cooldownDuration = __num(cfg.skillCdMagnusSec, this.cooldownDuration, 1, 3600);
        } else if (skillFromDB === 'Intuitive Agilität') {
            const nCd = __resolveVersusCfgNumber('skillCdVersusSec');
            if (isFinite(nCd)) {
                this.cooldownDuration = Math.max(1, Math.min(3600, Math.round(nCd)));
            }
        }
        try {
            const cdMult = cfg && cfg.skillTreeSkillCooldownMult != null ? Number(cfg.skillTreeSkillCooldownMult) : 1;
            if (isFinite(cdMult) && cdMult > 0 && cdMult < 1) {
                this.cooldownDuration = Math.max(1, Math.min(3600, Math.round(this.cooldownDuration * cdMult)));
            }
        } catch (_) {}
    }

    /**
     * Server meldet nach skill_try_use die effektive Abklingzeit (inkl. Skillbaum).
     */
    applyServerCooldownSec(sec) {
        const n = parseInt(String(sec), 10);
        if (!isFinite(n) || n <= 0) return;
        this.cooldownDuration = Math.max(1, Math.min(3600, n));
    }

    /**
     * @param {string|null} skillFromDB
     * @param {{ skipPersistedUses?: boolean }|undefined} opts Bei Arena-Wechsel (voller Reload): keine usesRemaining aus localStorage
     *        und nicht auf MAX zurücksetzen — Wert kommt vorher von mark_arena_entered / Server.
     */
    init(skillFromDB, opts) {
        const skipPersistedUses = !!(opts && opts.skipPersistedUses);
        // Dauer: alle Fähigkeiten 60s, nur Intuitive Agilität 21/42, plus Blutrausch.
        try {
            const cfg = (typeof window !== 'undefined' && window.ArenaConfig) ? window.ArenaConfig : {};
            if (__isHimmlischeKraftSkillName(skillFromDB)) {
                this.duration = 90.0;
            } else if (skillFromDB) {
                this.duration = arenaResolveSkillDurationSec(skillFromDB, cfg);
            } else {
                const fromCfg = (cfg && cfg.skillDuration != null) ? Number(cfg.skillDuration) : NaN;
                if (isFinite(fromCfg) && fromCfg >= 1) {
                    this.duration = fromCfg;
                } else if (cfg && cfg.premiumActive === true) {
                    this.duration = 42.0;
                } else {
                    this.duration = 21.0;
                }
            }
        } catch (_) {
            this.duration = 21.0;
        }

        if (!skillFromDB) {
            this.skillName = null;
            this.classSkillName = null;
            this.active = false;
            this.timer = 0;
            this.cooldownTimer = 0;
            this.clearArenaPickupBuff();
            if (!skipPersistedUses) {
                this.usesRemaining = MAX_SKILL_USES_PER_ARENA;
            }
            this._clampUsesRemaining();
            setTimeout(() => this.updateSkillBar(), 100);
            this._saveState(true);
            return;
        }

        // Versuche zuerst, einen bestehenden Zustand (Arena-Wechsel) zu laden — nicht wenn Server-Nutzungen schon gesetzt wurden
        if (!skipPersistedUses && this._restoreState(skillFromDB)) {
            // Restore setzt Cooldown-Dauer nicht korrekt — Klassen-CD + Skillbaum nachziehen
            this._applyCooldownSettings(skillFromDB);
            return;
        }
        this.skillName = skillFromDB;
        this.classSkillName = skillFromDB;
        this._applyCooldownSettings(skillFromDB);
        this.active = false;
        this.timer = 0;
        this.cooldownTimer = 0;
        if (!skipPersistedUses) {
            this.usesRemaining = MAX_SKILL_USES_PER_ARENA; // Standard: 3 Nutzungen
        } else if (typeof this.usesRemaining !== 'number' || !isFinite(this.usesRemaining)) {
            // Arena-Wechsel: Wert kommt von mark_arena_entered / syncArenaSkillUsesFromServerResponse — nicht auf 0 setzen.
            const lsUr = this.readPersistedUsesRemaining(skillFromDB);
            this.usesRemaining = lsUr != null ? lsUr : MAX_SKILL_USES_PER_ARENA;
        } else if (skillFromDB) {
            const lsUr = this.readPersistedUsesRemaining(skillFromDB);
            if (lsUr != null && lsUr < this.usesRemaining) {
                this.usesRemaining = lsUr;
            }
        }
        this.clearArenaPickupBuff();
        this._clampUsesRemaining();
        // Balken initialisieren
        setTimeout(() => this.updateSkillBar(), 100);
        this._saveState(true);
    }

    hasSkill() {
        return !!(this.classSkillName || this.skillName);
    }

    noteServerCooldownRemaining(sec) {
        const s = Number(sec);
        if (!isFinite(s) || s <= 0) {
            this._serverCooldownUntilMs = 0;
            return;
        }
        this._serverCooldownUntilMs = Date.now() + s * 1000;
    }

    _armCooldownFromDuration() {
        this._serverCooldownUntilMs = 0;
    }

    _remainingServerCooldown() {
        if (!this._serverCooldownUntilMs) return 0;
        const left = (this._serverCooldownUntilMs - Date.now()) / 1000;
        return left > 0.05 ? left : 0;
    }

    canActivate() {
        this._clampUsesRemaining();
        const cn = this.classSkillName || this.skillName;
        const serverLeft = this._remainingServerCooldown();
        const can = !!cn && !this.active && this.cooldownTimer <= 0 && serverLeft <= 0 && this.usesRemaining > 0;
        return can;
    }

    activate() {
        if (!this.canActivate()) {
            console.warn("activate() fehlgeschlagen: canActivate() = false");
            return false;
        }
        this.clearArenaPickupBuff();
        this.skillName = this.classSkillName || this.skillName;
        if (__isEwigeMachtSkillName(this.skillName)) this._assignEwigeMachtRoll();
        else this._clearEwigeMachtRoll();
        // Pro Arena: 3 feste Nutzungen herunterzählen
        this.usesRemaining -= 1;
        this._clampUsesRemaining();
        this.active = true;
        if (!__isHimmlischeKraftSkillName(this.skillName)) {
            this.duration = arenaResolveSkillDurationSec(this.skillName);
        }
        this.timer = this.duration;
        this.cooldownTimer = 0;
        this._armCooldownFromDuration();
        this.updateUI();
        // Balken sofort aktualisieren (startet bei 100% und läuft auf 0%)
        this.updateSkillBar();
        try {
            if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
                window.dispatchEvent(new CustomEvent('arena-skill-used', {
                    detail: { skill_name: this.skillName || '', skill_roll: this.ewigeMachtRoll || '' }
                }));
            }
        } catch (_) {}
        this._saveState(true);
        return true;
    }

    /**
     * Nach erfolgreichem skill_try_use: Server hat Nutzung/Lager schon gezählt – kein usesRemaining-- clientseitig.
     */
    applyServerApprovedActivation() {
        this._clampUsesRemaining();
        this.clearArenaPickupBuff();
        this.skillName = this.classSkillName || this.skillName;
        if (!this.skillName) return false;
        if (__isEwigeMachtSkillName(this.skillName)) this._assignEwigeMachtRoll();
        else this._clearEwigeMachtRoll();
        this.active = true;
        if (!__isHimmlischeKraftSkillName(this.skillName)) {
            this.duration = arenaResolveSkillDurationSec(this.skillName);
        }
        this.timer = this.duration;
        this.cooldownTimer = 0;
        this._armCooldownFromDuration();
        this.updateUI();
        this.updateSkillBar();
        try {
            if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
                window.dispatchEvent(new CustomEvent('arena-skill-used', {
                    detail: { skill_name: this.skillName || '', skill_roll: this.ewigeMachtRoll || '' }
                }));
            }
        } catch (_) {}
        this._saveState(true);
        return true;
    }

    update(dt) {
        if (this.pickupBuffActive && this.pickupBuffTimer > 0) {
            this.pickupBuffTimer -= dt;
            if (this.pickupBuffTimer <= 0) {
                this.pickupBuffTimer = 0;
                this.pickupBuffActive = false;
                this._clearEwigeMachtRoll();
                this._saveState(true);
            }
            this.updateUI();
            this.updateSkillBar();
        }

        // Cooldown aktualisieren
        if (this.cooldownTimer > 0) {
            const cdPrev = this.cooldownTimer;
            this.cooldownTimer -= dt;
            if (this.cooldownTimer < 0) this.cooldownTimer = 0;
            this.updateSkillBar(); // Balken während Cooldown aktualisieren
            if (cdPrev > 0 && this.cooldownTimer <= 0 && !this.active) {
                this._saveState(true);
            }
        }
        
        // Skill-Timer aktualisieren
        if (this.active) {
            this.timer -= dt;
            if (this.timer < 0) this.timer = 0;
            this.updateUI();
            this.updateSkillBar(); // Balken während Skill aktiv aktualisieren
            
            if (this.timer <= 0) {
                this.active = false;
                this._clearEwigeMachtRoll();
                this.cooldownTimer = this._remainingServerCooldown();
                if (this.cooldownTimer <= 0) this._serverCooldownUntilMs = 0;
                this.updateSkillBar();
                this._saveState(true);
            }
        } else if (this.cooldownTimer <= 0 && !this.active) {
            // Bereit: Balken voll
            this.updateSkillBar();
        }
        // Kein _saveState() pro Frame: konnte localStorage mit veraltetem usesRemaining überschreiben (Race mit skill_try_use).
    }

    updateUI() {
        // Anzeige nur über HUD-Balken (.aog-bar-fill-sp), kein zusätzliches Overlay
    }

    updateSkillBar() {
        try {
            const skillBar = document.querySelector('.aog-bar-fill-sp');
            if (!skillBar) {
                console.warn("updateSkillBar: Balken nicht gefunden!");
                return;
            }
            
            // Finde den Text im selben Container
            const skillBarTrack = skillBar.parentElement;
            const skillBarText = skillBarTrack ? skillBarTrack.querySelector('.aog-bar-text') : null;
            const skillIcon = skillBarTrack ? this.ensureSkillIconElement(skillBarTrack) : null;
            const iconPath = this.getSkillIconPath();
            if (skillIcon) {
                if (iconPath) {
                    skillIcon.src = iconPath;
                    skillIcon.style.display = 'block';
                    const ilab = this._hudIconSkillName();
                    skillIcon.alt = ilab || 'Skill';
                    skillIcon.title = ilab || 'Skill';
                } else {
                    skillIcon.style.display = 'none';
                    skillIcon.removeAttribute('src');
                }
            }
            
            if (this.active) {
                // Skill aktiv: Balken läuft von 100% auf 0% ab (30 Sekunden)
                const progress = Math.max(0, Math.min(1, this.timer / this.duration));
                const widthPercent = (progress * 100);
                skillBar.style.width = widthPercent + '%';
                skillBar.style.transition = 'width 0.1s linear';
                if (skillBarText) {
                    const seconds = Math.ceil(this.timer);
                    skillBarText.innerText = seconds > 0 ? seconds.toString() : '0';
                }
            } else if (this.pickupBuffActive && this.pickupBuffTimer > 0) {
                const d = this.pickupBuffDuration || 21.0;
                const progress = Math.max(0, Math.min(1, this.pickupBuffTimer / d));
                const widthPercent = progress * 100;
                skillBar.style.width = widthPercent + '%';
                skillBar.style.transition = 'width 0.1s linear';
                if (skillBarText) {
                    const seconds = Math.ceil(this.pickupBuffTimer);
                    skillBarText.innerText = seconds > 0 ? ('P ' + seconds) : '0';
                }
            } else if (this.cooldownTimer > 0) {
                // Cooldown: Balken läuft von 0% auf 100% (60 Sekunden)
                const progress = Math.max(0, Math.min(1, 1 - (this.cooldownTimer / this.cooldownDuration)));
                const widthPercent = (progress * 100);
                skillBar.style.width = widthPercent + '%';
                skillBar.style.transition = 'width 0.1s linear';
                if (skillBarText) {
                    const seconds = Math.ceil(this.cooldownTimer);
                    skillBarText.innerText = seconds > 0 ? seconds.toString() : 'Bereit';
                }
                } else {
                // Bereit: Balken voll (zeige Nutzungen übrig)
                skillBar.style.width = '100%';
                skillBar.style.transition = 'width 0.3s ease';
                if (skillBarText) skillBarText.innerText = this.usesRemaining <= 0 ? '0' : ('Bereit (' + this.usesRemaining + ')');
            }
        } catch (e) {
            console.error("Fehler in updateSkillBar:", e);
        }
    }

    /** Anzeige-Name: während Ewige Macht die gewürfelte Fähigkeit, sonst ihr eigenes Icon. */
    _hudIconSkillName() {
        if (this.pickupBuffActive && this.pickupBuffName) {
            if (__isEwigeMachtSkillName(this.pickupBuffName) && this.ewigeMachtRoll) return this.ewigeMachtRoll;
            return this.pickupBuffName;
        }
        if (this.active && this.skillName) {
            if (__isEwigeMachtSkillName(this.skillName) && this.ewigeMachtRoll) return this.ewigeMachtRoll;
            return this.skillName;
        }
        return this.classSkillName || this.skillName || '';
    }

    getSkillIconPath() {
        const name = this._hudIconSkillName();
        return name ? (SKILL_ICON_PATHS[name] || '') : '';
    }

    ensureSkillIconElement(skillBarTrack) {
        let icon = skillBarTrack.querySelector('.aog-skill-icon');
        if (icon) return icon;
        icon = document.createElement('img');
        icon.className = 'aog-skill-icon';
        icon.style.position = 'absolute';
        icon.style.left = '4px';
        icon.style.top = '50%';
        icon.style.width = '14px';
        icon.style.height = '14px';
        icon.style.transform = 'translateY(-50%)';
        icon.style.objectFit = 'contain';
        icon.style.pointerEvents = 'none';
        icon.style.filter = 'drop-shadow(0 0 2px rgba(0,0,0,0.8))';
        skillBarTrack.appendChild(icon);
        return icon;
    }

    refillUses() {
        try {
            this.usesRemaining = MAX_SKILL_USES_PER_ARENA;
            this._clampUsesRemaining();
            if (!this.active && this.cooldownTimer <= 0) {
                this.updateSkillBar();
            }
            this._saveState(true);
        } catch (e) {
            console.error("Fehler bei refillUses:", e);
        }
    }

    clearArenaPickupBuff() {
        this.pickupBuffActive = false;
        this.pickupBuffTimer = 0;
        this.pickupBuffName = null;
        if (!this.active) this._clearEwigeMachtRoll();
    }

    /**
     * Arena-Wechsel (Soft-Switch ohne Reload): laufenden Skill/Pickup und lokalen Cooldown beenden.
     * Nutzungen bleiben erhalten; Server-Cooldown wird separat per reset_skill_cooldown zurückgesetzt.
     */
    clearActiveOnArenaSwitch() {
        this.active = false;
        this.timer = 0;
        this.cooldownTimer = 0;
        this._clearEwigeMachtRoll();
        this.clearArenaPickupBuff();
        try { this.updateUI(); } catch (_) {}
        try { this.updateSkillBar(); } catch (_) {}
        this._saveState(true);
    }

    /**
     * Arena-Pickup: Buff sofort aktiv (ohne Lager, ohne Arena-Nutzungszähler der Leertaste-Spezialfähigkeit).
     * Leertaste nutzt weiter die echte Spezialfähigkeit aus dem Lager (clearArenaPickupBuff in activate).
     */
    applyArenaPickupBuff(skillName, durationSeconds) {
        try {
            const raw = (skillName && String(skillName).trim()) ? String(skillName).trim() : 'Spezialfähigkeit';
            const d = (durationSeconds != null && isFinite(Number(durationSeconds)) && Number(durationSeconds) > 0)
                ? Number(durationSeconds)
                : this.duration;
            this.active = false;
            this.timer = 0;
            this.pickupBuffName = raw;
            this.pickupBuffDuration = d;
            this.pickupBuffTimer = d;
            this.pickupBuffActive = true;
            if (__isEwigeMachtSkillName(raw)) this._assignEwigeMachtRoll();
            else this._clearEwigeMachtRoll();
            this.updateUI();
            this.updateSkillBar();
            this._saveState();
        } catch (e) {
            console.error("applyArenaPickupBuff:", e);
        }
    }

    /** Für PvP-Sync: Pickup überschreibt einen zuvor aktivierten Lager-Skill. */
    getNetworkSkillPayload() {
        const roll = this.ewigeMachtRoll || '';
        if (this.pickupBuffActive && this.pickupBuffName) {
            return { skill_name: this.pickupBuffName, skill_active: true, skill_roll: __isEwigeMachtSkillName(this.pickupBuffName) ? roll : '' };
        }
        if (this.active && this.skillName) {
            return { skill_name: this.skillName, skill_active: true, skill_roll: __isEwigeMachtSkillName(this.skillName) ? roll : '' };
        }
        return { skill_name: '', skill_active: false, skill_roll: '' };
    }

    _effectiveModifierSkillName() {
        if (this.pickupBuffActive && this.pickupBuffTimer > 0 && this.pickupBuffName) {
            if (__isEwigeMachtSkillName(this.pickupBuffName) && this.ewigeMachtRoll) return this.ewigeMachtRoll;
            return this.pickupBuffName;
        }
        if (this.active && this.skillName) {
            if (__isEwigeMachtSkillName(this.skillName) && this.ewigeMachtRoll) return this.ewigeMachtRoll;
            return this.skillName;
        }
        return null;
    }

    /** Früher: Slow-Aura. Radius entfällt — Ewige Macht würfelt jetzt eine der drei Wirkungen. */
    appliesEwigeMachtSlow() {
        return false;
    }

    // --- MODIFIER FUNCTIONS ---

    getDamageModifier(activeAlloy, targetEnemy) {
        if (__skillManagerUsesVersusMultipliers(this)) {
            return __versusGameplayMultiplier('skillVersusAttackMult');
        }
        const sn = this._effectiveModifierSkillName();
        if (!sn) return 1.0;
        const cfg = __getSkillCfg();

        if (__isMutigeAbwehrSkillName(sn)) return 1.0;
        if (__isAkuteStaerkeSkillName(sn)) return 2.0;
        if (__isHimmlischeKraftSkillName(sn)) {
            let isEvent = false;
            try {
                if (targetEnemy && typeof targetEnemy === 'object') {
                    isEvent = !!(targetEnemy.isEventEnemy
                        || targetEnemy.event_enemy === 1
                        || targetEnemy.event_enemy === true
                        || targetEnemy.event_enemy === '1');
                    if (!isEvent && typeof enemyIsEventEnemyFromAnySource === 'function') {
                        isEvent = !!enemyIsEventEnemyFromAnySource({
                            id: targetEnemy.db_id || targetEnemy.id,
                            event_enemy: targetEnemy.isEventEnemy ? 1 : (targetEnemy.event_enemy || 0)
                        });
                    }
                }
            } catch (_) {}
            return isEvent ? 1.5 : 1.0;
        }
        if (sn === 'Ewige Macht') return 1.0;
        return 1.0;
    }

    getDefenseModifier() {
        const sn = this._effectiveModifierSkillName();
        if (!sn) return 1.0;
        const cfg = __getSkillCfg();

        if (__isAkuteStaerkeSkillName(sn)) return 1.0;
        if (__isMutigeAbwehrSkillName(sn)) return __num(cfg.skillMagnusDefenseMult, 0.5, 0.1, 10.0);
        return 1.0;
    }

    getSpeedModifier() {
        const sn = this._effectiveModifierSkillName();
        if (!sn && !this.active && !this.pickupBuffActive) return 1.0;

        if (__skillManagerUsesVersusMultipliers(this)) {
            return __versusGameplayMultiplier('skillVersusSpeedMult');
        }
        return 1.0;
    }

    getAttackSpeedModifier() {
        const sn = this._effectiveModifierSkillName();
        if (!sn && !this.active && !this.pickupBuffActive) return 1.0;

        if (__skillManagerUsesVersusMultipliers(this)) {
            return __versusGameplayMultiplier('skillVersusAttackSpeedMult');
        }
        return 1.0;
    }

    /**
     * Valerias „Ewige Macht“: Wenn der Spieler an Gegnern vorbeiläuft (Skill aktiv),
     * werden Gegner in der Nähe stark verlangsamt.
     * @param {number} distanceToPlayer - Abstand Gegner–Spieler
     * @returns {number} Faktor für Gegner-Bewegung (1.0 = normal, 0.25 = stark verlangsamt)
     */
    getEnemySlowFactor(_distanceToPlayer) {
        return 1.0;
    }
}
