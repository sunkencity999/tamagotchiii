// Tamagotchi III - Piezo Beeper Engine
// Authentic square-wave beeps via Web Audio. No assets, no dependencies.

class Beeper {
    constructor() {
        this.ctx = null;
        this.muted = localStorage.getItem('tamagotchiMuted') === 'true';
        this.volume = 0.08; // Piezo speakers are quiet-ish and shrill
    }

    // AudioContext must be created after a user gesture
    ensureContext() {
        if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return false;
            this.ctx = new AC();
        }
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return true;
    }

    toggleMute() {
        this.muted = !this.muted;
        localStorage.setItem('tamagotchiMuted', this.muted);
        if (!this.muted) this.click();
        return this.muted;
    }

    // Play a sequence of [freqHz, durationMs] pairs. freq 0 = rest.
    playSequence(notes) {
        if (this.muted || !this.ensureContext()) return;
        let t = this.ctx.currentTime;
        for (const [freq, dur] of notes) {
            if (freq > 0) {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'square';
                osc.frequency.value = freq;
                gain.gain.setValueAtTime(this.volume, t);
                gain.gain.setValueAtTime(this.volume, t + dur / 1000 - 0.005);
                gain.gain.linearRampToValueAtTime(0, t + dur / 1000);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(t);
                osc.stop(t + dur / 1000);
            }
            t += dur / 1000;
        }
    }

    // --- The classic vocabulary ---
    click()     { this.playSequence([[2000, 25]]); }
    boot()      { this.playSequence([[523, 80], [659, 80], [784, 80], [1047, 150]]); }
    eat()       { this.playSequence([[300, 60], [0, 40], [350, 60], [0, 40], [400, 80]]); }
    happy()     { this.playSequence([[784, 70], [988, 70], [1319, 120]]); }
    coin()      { this.playSequence([[988, 50], [1319, 120]]); }
    clean()     { this.playSequence([[1200, 40], [1000, 40], [800, 40], [600, 60]]); }
    sleep()     { this.playSequence([[600, 100], [500, 100], [400, 200]]); }
    wake()      { this.playSequence([[400, 80], [600, 80], [800, 120]]); }
    attention() { this.playSequence([[2400, 90], [0, 60], [2400, 90], [0, 60], [2400, 90]]); }
    evolve()    { this.playSequence([[523, 90], [659, 90], [784, 90], [1047, 90], [1319, 200]]); }
    hit()       { this.playSequence([[150, 120]]); }
    dodge()     { this.playSequence([[1600, 30]]); }
    win()       { this.playSequence([[784, 80], [784, 80], [988, 80], [1319, 200]]); }
    lose()      { this.playSequence([[400, 120], [350, 120], [300, 250]]); }
    sad()       { this.playSequence([[494, 200], [466, 200], [440, 200], [415, 400]]); }
    visitor()   { this.playSequence([[880, 60], [0, 40], [880, 60], [0, 40], [1109, 120]]); }
    star()      { this.playSequence([[2093, 40], [1760, 40], [1568, 40], [1319, 40], [1047, 80]]); }
    death()     { this.playSequence([[523, 300], [494, 300], [440, 300], [392, 300], [330, 600]]); }
}

window.beeper = new Beeper();
