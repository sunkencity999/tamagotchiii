// Tamagotchi III - Pet Brain
// Local LLM personality via Ollama. Falls back to canned lines when Ollama
// isn't reachable, so the game always works standalone.

class PetBrain {
    constructor() {
        this.available = null;       // null = unknown, true/false after probe
        this.status = 'unknown';     // 'ok' | 'blocked' (Ollama up, CORS closed) | 'offline' | 'nomodels'
        this.endpoint = null;        // resolved Ollama base URL / proxy
        this.model = null;
        this.busy = false;
        this.probing = null;         // in-flight probe promise
        this.lastProbeAt = 0;
        this.reprobeMs = 120000;     // re-check a failed probe every 2 min
        this.lastCallAt = 0;
        this.minIntervalMs = 20000;  // ambient chatter shouldn't spam the GPU
        // Substring-matched in order — small/fast models make a snappier pet
        this.preferredModels = [
            'llama3.2:1b', 'llama3.2:3b', 'llama3.2', 'qwen2.5:3b',
            'gemma2:2b', 'phi3', 'flash', 'fast', 'mini', 'llama3.1',
            'gemma', 'qwen', 'mistral', 'llama3'
        ];
    }

    // Rank models: preferred substrings first (in order), then everything else
    rankModels(models) {
        const score = (name) => {
            const i = this.preferredModels.findIndex(p => name.toLowerCase().includes(p));
            return i === -1 ? this.preferredModels.length : i;
        };
        return [...models].sort((a, b) => score(a) - score(b));
    }

    // Find a working Ollama endpoint AND a model that actually responds.
    // Custom/broken models can return empty strings — validate before trusting.
    // A failed probe is retried automatically after reprobeMs (or force=true),
    // so starting/fixing Ollama works without a page reload.
    async probe(force = false) {
        if (this.available === true) return true;
        if (this.probing) return this.probing;
        if (this.available === false && !force && (Date.now() - this.lastProbeAt) < this.reprobeMs) {
            return false;
        }
        this.probing = this._probe();
        const result = await this.probing;
        this.probing = null;
        return result;
    }

    // Is *something* listening on the default Ollama port? A no-cors request
    // resolves (opaque) if a server is up — even one that blocks our origin —
    // and rejects if the connection is refused. That's how we tell
    // "Ollama running but CORS-blocked" apart from "Ollama not running".
    async _serverUpNoCors() {
        try {
            await fetch('http://localhost:11434/', { mode: 'no-cors', signal: AbortSignal.timeout(2500) });
            return true;
        } catch (e) {
            return false;
        }
    }

    async _probe() {
        this.lastProbeAt = Date.now();
        const candidates = [];
        if (location.protocol.startsWith('http')) {
            candidates.push('/api/ollama');           // server.js proxy
            candidates.push('http://localhost:11434'); // direct (needs our origin in OLLAMA_ORIGINS)
        } else {
            // file:// — direct call will likely be blocked by CORS, but try anyway
            candidates.push('http://localhost:11434');
        }

        let sawModels = false;
        for (const base of candidates) {
            let models;
            try {
                const res = await fetch(`${base}/api/tags`, { signal: AbortSignal.timeout(2500) });
                if (!res.ok) continue;
                const data = await res.json();
                models = (data.models || []).map(m => m.name);
                if (models.length === 0) { sawModels = false; this.status = 'nomodels'; continue; }
                sawModels = true;
            } catch (e) { continue; }

            // Validate ranked candidates with a tiny test generation
            for (const model of this.rankModels(models).slice(0, 8)) {
                try {
                    const reply = await this._chat(base, model, [
                        { role: 'user', content: 'Say the word: beep' }
                    ], 10, 20000);
                    if (reply) {
                        this.endpoint = base;
                        this.model = model;
                        this.available = true;
                        this.status = 'ok';
                        console.log(`[brain] Ollama online via ${base}, model: ${model}`);
                        return true;
                    }
                    console.log(`[brain] model ${model} returned empty — trying next`);
                } catch (e) { /* try next model */ }
            }
        }

        // Nothing usable. Figure out WHY so the pet can give real advice.
        this.available = false;
        const isRemoteOrigin = location.protocol === 'https:' &&
            !['localhost', '127.0.0.1'].includes(location.hostname);

        if (sawModels) {
            this.status = 'nomodels'; // reachable but no model produced output
        } else if (isRemoteOrigin) {
            // From a hosted https page, browsers gate ALL localhost requests
            // (Chrome's Local Network Access permission) before CORS is even
            // considered — we can't probe past it, so we can't tell blocked
            // from offline. Give combined instructions.
            this.status = 'hosted';
            console.log(`[brain] hosted page can't reach local Ollama — browser local-network permission + OLLAMA_ORIGINS needed`);
        } else if (await this._serverUpNoCors()) {
            this.status = 'blocked';  // Ollama is up but rejecting this origin (CORS)
            console.log(`[brain] Ollama is running but blocks origin ${location.origin} — set OLLAMA_ORIGINS`);
        } else {
            this.status = 'offline';
            console.log('[brain] Ollama not reachable — using canned personality');
        }
        return false;
    }

    // Human-readable fix-it instructions for the current failure mode
    hint() {
        const origin = location.origin;
        switch (this.status) {
            case 'hosted':
                return `To give me a brain on the hosted version, two things must allow it:\n\n` +
                    `1) YOUR BROWSER — if it asks to let this site access your local network (icon near the address bar), click Allow. Chrome: Site settings → Local network access.\n\n` +
                    `2) OLLAMA — allow this site's origin, then restart it:\nOLLAMA_ORIGINS="${origin}" ollama serve\n(macOS app: launchctl setenv OLLAMA_ORIGINS "${origin}", then quit & reopen Ollama)\n\n` +
                    `GUARANTEED PATH — run me locally, zero setup fights:\ngit clone https://github.com/sunkencity999/tamagotchiii\ncd tamagotchiii && node server.js  →  localhost:3111\n\n` +
                    `I re-check every couple of minutes — no reload needed.`;
            case 'blocked':
                return `Ollama is running but only accepts requests from its default origins. Allow this site, then restart Ollama:\n\n` +
                    `OLLAMA_ORIGINS="${origin}" ollama serve\n\n` +
                    `macOS menu-bar app instead:\nlaunchctl setenv OLLAMA_ORIGINS "${origin}"\n(then quit & reopen Ollama)\n\n` +
                    `I re-check every couple of minutes — no reload needed.`;
            case 'nomodels':
                return 'Ollama is reachable but no model gave me a voice. Try: ollama pull llama3.2';
            case 'offline':
                return 'Ollama isn\'t running. Install it from ollama.ai and start it — I re-check automatically.';
            default:
                return null;
        }
    }

    // Raw chat call. Returns cleaned single-line string or null.
    async _chat(base, model, messages, numPredict, timeoutMs) {
        const res = await fetch(`${base}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: model,
                messages: messages,
                stream: false,
                options: { temperature: 1.0, num_predict: numPredict }
            }),
            signal: AbortSignal.timeout(timeoutMs)
        });
        if (!res.ok) return null;
        const data = await res.json();
        let line = ((data.message && data.message.content) || '').trim()
            .replace(/<think>[\s\S]*?<\/think>/g, '')   // strip reasoning-model thinking
            .replace(/^["'\s]+|["'\s]+$/g, '')
            .replace(/\n[\s\S]*$/, '');                  // first line only
        return line || null;
    }

    personaFor(pet) {
        const info = (typeof VARIANT_INFO !== 'undefined' && pet.variant && VARIANT_INFO[pet.variant]) || null;
        return info ? info.personality
            : pet.stage === 'baby' ? 'a wide-eyed baby creature discovering everything for the first time'
            : pet.stage === 'child' ? 'a curious, playful kid creature full of questions'
            : 'a friendly little creature';
    }

    systemFor(pet) {
        const s = pet.stats;
        const mood = s.happiness > 70 ? 'happy' : s.happiness > 40 ? 'okay' : 'grumpy';
        const hour = new Date().getHours();
        const tod = hour < 6 ? 'the middle of the night' : hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
        return `You are ${pet.name}, a tiny pixel-art virtual pet living on an LCD screen. ` +
            `You are ${this.personaFor(pet)}. ` +
            `You are ${pet.day} day(s) old (stage: ${pet.stage}, generation ${pet.generation || 1}). It is ${tod}. Your mood: ${mood}.` +
            `${s.hunger < 30 ? ' You are very hungry.' : ''}${s.energy < 30 ? ' You are exhausted.' : ''}` +
            `${pet.isSick ? ' You are SICK and dramatic about it.' : ''} ` +
            `Always reply with ONE short in-character line. No quotes, no emoji, no asterisk actions.`;
    }

    // Ambient one-liner. Rate-limited. Returns string or null (caller falls back).
    async speak(pet, context) {
        const now = Date.now();
        if (this.busy || (now - this.lastCallAt) < this.minIntervalMs) return null;
        if (!(await this.probe())) return null;

        this.busy = true;
        this.lastCallAt = now;
        try {
            const recentEvents = (pet.journalLogs || []).slice(0, 3).map(l => l.msg).join('; ') || 'nothing yet';
            let line = await this._chat(this.endpoint, this.model, [
                { role: 'system', content: this.systemFor(pet) },
                { role: 'user', content: `Recent diary entries: ${recentEvents}. Situation: ${context}. Say your one line (max 90 characters) to your human caretaker.` }
            ], 60, 20000);
            if (line && line.length > 110) line = line.slice(0, 107) + '...';
            return line;
        } catch (e) {
            return null;
        } finally {
            this.busy = false;
        }
    }

    // Direct conversation. User-driven, so no rate limit — just the busy flag.
    async chat(pet, history, userMsg) {
        if (this.busy || !(await this.probe())) return null;
        this.busy = true;
        try {
            const messages = [
                { role: 'system', content: this.systemFor(pet) + ' You are chatting with your human caretaker. Max 140 characters per reply.' },
                ...history.slice(-6).map(m => ({
                    role: m.who === 'user' ? 'user' : 'assistant',
                    text: undefined,
                    content: m.text
                })),
                { role: 'user', content: userMsg }
            ];
            let line = await this._chat(this.endpoint, this.model, messages, 80, 25000);
            if (line) {
                line = line.replace(new RegExp(`^${pet.name}\\s*:\\s*`, 'i'), '');
                if (line.length > 160) line = line.slice(0, 157) + '...';
            }
            return line;
        } catch (e) {
            return null;
        } finally {
            this.busy = false;
        }
    }
}

window.petBrain = new PetBrain();
