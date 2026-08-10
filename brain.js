// Tamagotchi III - Pet Brain
// Local LLM personality via Ollama. Falls back to canned lines when Ollama
// isn't reachable, so the game always works standalone.

class PetBrain {
    constructor() {
        this.available = null;       // null = unknown, true/false after probe
        this.endpoint = null;        // resolved Ollama base URL / proxy
        this.model = null;
        this.busy = false;
        this.probing = null;         // in-flight probe promise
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
    async probe() {
        if (this.available !== null) return this.available;
        if (this.probing) return this.probing;
        this.probing = this._probe();
        const result = await this.probing;
        this.probing = null;
        return result;
    }

    async _probe() {
        const candidates = [];
        if (location.protocol.startsWith('http')) {
            candidates.push('/api/ollama');           // server.js proxy
            candidates.push('http://localhost:11434'); // direct (Ollama allows localhost origins)
        } else {
            // file:// — direct call will likely be blocked by CORS, but try anyway
            candidates.push('http://localhost:11434');
        }

        for (const base of candidates) {
            let models;
            try {
                const res = await fetch(`${base}/api/tags`, { signal: AbortSignal.timeout(2500) });
                if (!res.ok) continue;
                const data = await res.json();
                models = (data.models || []).map(m => m.name);
                if (models.length === 0) continue;
            } catch (e) { continue; }

            // Validate ranked candidates with a tiny test generation
            for (const model of this.rankModels(models).slice(0, 5)) {
                try {
                    const reply = await this._chat(base, model, [
                        { role: 'user', content: 'Say the word: beep' }
                    ], 10, 20000);
                    if (reply) {
                        this.endpoint = base;
                        this.model = model;
                        this.available = true;
                        console.log(`[brain] Ollama online via ${base}, model: ${model}`);
                        return true;
                    }
                    console.log(`[brain] model ${model} returned empty — trying next`);
                } catch (e) { /* try next model */ }
            }
        }

        this.available = false;
        console.log('[brain] Ollama not reachable — using canned personality');
        return false;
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
