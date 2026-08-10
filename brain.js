// Tamagotchi III - Pet Brain
// Local LLM personality via Ollama. Falls back to canned lines when Ollama
// isn't reachable, so the game always works standalone.

class PetBrain {
    constructor() {
        this.available = null;       // null = unknown, true/false after probe
        this.endpoint = null;        // resolved generate endpoint
        this.model = null;
        this.busy = false;
        this.lastCallAt = 0;
        this.minIntervalMs = 20000;  // don't spam the GPU
        // Substring-matched in order — small/fast models make a snappier pet
        this.preferredModels = [
            'fast', 'llama3.2:1b', 'llama3.2:3b', 'llama3.2', 'qwen2.5:3b',
            'gemma2:2b', 'phi3', 'flash', 'mini', 'gemma', 'qwen', 'mistral', 'llama3'
        ];
    }

    // Find a working Ollama endpoint. Prefer the server.js proxy (no CORS
    // issues), fall back to direct localhost:11434 when served over http.
    async probe() {
        if (this.available !== null) return this.available;

        const candidates = [];
        if (location.protocol.startsWith('http')) {
            candidates.push('/api/ollama');           // server.js proxy
            candidates.push('http://localhost:11434'); // direct (Ollama allows localhost origins)
        } else {
            // file:// — direct call will likely be blocked by CORS, but try anyway
            candidates.push('http://localhost:11434');
        }

        for (const base of candidates) {
            try {
                const res = await fetch(`${base}/api/tags`, { signal: AbortSignal.timeout(2500) });
                if (!res.ok) continue;
                const data = await res.json();
                const models = (data.models || []).map(m => m.name);
                if (models.length === 0) continue;

                // Pick the best-ranked preferred model if present, else the first one
                let pick = null;
                for (const pref of this.preferredModels) {
                    pick = models.find(name => name.toLowerCase().includes(pref));
                    if (pick) break;
                }
                this.model = pick || models[0];
                this.endpoint = base;
                this.available = true;
                console.log(`[brain] Ollama online via ${base}, model: ${this.model}`);
                return true;
            } catch (e) { /* try next */ }
        }

        this.available = false;
        console.log('[brain] Ollama not reachable — using canned personality');
        return false;
    }

    buildPrompt(pet, context) {
        const info = (typeof VARIANT_INFO !== 'undefined' && pet.variant && VARIANT_INFO[pet.variant]) || null;
        const personality = info ? info.personality
            : pet.stage === 'baby' ? 'a wide-eyed baby creature discovering everything for the first time'
            : pet.stage === 'child' ? 'a curious, playful kid creature full of questions'
            : 'a friendly little creature';

        const s = pet.stats;
        const mood = s.happiness > 70 ? 'happy' : s.happiness > 40 ? 'okay' : 'grumpy';
        const hungry = s.hunger < 30 ? ' You are very hungry.' : '';
        const tired = s.energy < 30 ? ' You are exhausted.' : '';
        const hour = new Date().getHours();
        const tod = hour < 6 ? 'the middle of the night' : hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';

        const recentEvents = (pet.journalLogs || []).slice(0, 3).map(l => l.msg).join('; ') || 'nothing yet';

        return `You are ${pet.name}, a tiny pixel-art virtual pet living on an LCD screen. You are ${personality}. ` +
            `You are ${pet.day} day(s) old (stage: ${pet.stage}). It is ${tod}. Your mood: ${mood}.${hungry}${tired} ` +
            `Recent diary entries: ${recentEvents}. ` +
            `Situation: ${context}. ` +
            `Write ONE short in-character line to your human caretaker (max 90 characters). ` +
            `No quotes, no emoji, no asterisk actions, just the line.`;
    }

    // Returns a string, or null (rate-limited / offline / error). Caller falls back.
    async speak(pet, context) {
        const now = Date.now();
        if (this.busy || (now - this.lastCallAt) < this.minIntervalMs) return null;
        if (!(await this.probe())) return null;

        this.busy = true;
        this.lastCallAt = now;
        try {
            const res = await fetch(`${this.endpoint}/api/generate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: this.model,
                    prompt: this.buildPrompt(pet, context),
                    stream: false,
                    options: { temperature: 1.0, num_predict: 60 }
                }),
                signal: AbortSignal.timeout(20000)
            });
            if (!res.ok) return null;
            const data = await res.json();
            let line = (data.response || '').trim()
                .replace(/<think>[\s\S]*?<\/think>/g, '')   // strip reasoning-model thinking
                .replace(/^["'\s]+|["'\s]+$/g, '')
                .replace(/\n[\s\S]*$/, '');                  // first line only
            if (!line) return null;
            if (line.length > 110) line = line.slice(0, 107) + '...';
            return line;
        } catch (e) {
            return null;
        } finally {
            this.busy = false;
        }
    }
}

window.petBrain = new PetBrain();
