// Tamagotchi III - Game Engine (Deluxe Edition)
// Requires: sprites.js, sprites-extra.js, audio.js, brain.js (loaded first)

Object.assign(SPRITES, SPRITES_EXTRA);

const NAME_SUGGESTIONS = ['Bit', 'Pixel', 'Mochi', 'Zappy', 'Nugget', 'Gizmo', 'Beep', 'Turbo', 'Miso', 'Widget', 'Blip', 'Voxel'];

const VARIANT_FLAVOR = {
    athlete: [
        "Just did 500 pixel push-ups. New record!",
        "Rest days are for other Tamagotchis.",
        "Feel the burn! ...I'm made of pixels. Everything burns.",
        "Race you to the edge of the screen!",
        "Protein. I require protein.",
        "One more rep. Always one more rep."
    ],
    gremlin: [
        "I hid something in your save file. Good luck!",
        "hehehehehehe.",
        "What happens if I chew on this pixel?",
        "I'm not hyper YOU'RE hyper!!",
        "Plotting? Me? Never. Anyway, look over there.",
        "Chaos is a ladder. A fun ladder."
    ],
    blob: [
        "Five more minutes. Maybe fifty.",
        "The floor is my favorite furniture.",
        "I moved today. It was awful.",
        "Being round is a lifestyle.",
        "zzz... oh, was I talking?",
        "Snack, nap, repeat. The dream."
    ],
    cryptid: [
        "The static speaks to me. It says hello.",
        "I saw what lives between the pixels.",
        "Do not trust the smoke detector.",
        "You feed me. For this, you shall be spared.",
        "I remember the hunger times. I remember everything.",
        "Blink twice if you can see me. ...good."
    ],
    lumen: [
        "The universe is mostly empty. But this screen is full.",
        "I have transcended. I would still like a snack.",
        "Your kindness made me what I am.",
        "Every pixel is a tiny star, if you think about it.",
        "Peace, human. And breakfast, if convenient.",
        "I glow because you cared."
    ]
};

const SHOP_ITEMS = [
    { id: 'snack', name: 'SNACK',    price: 5,  type: 'food',  icon: '🍪', desc: '+15 hunger, +5 happy' },
    { id: 'meal',  name: 'HOT MEAL', price: 12, type: 'food',  icon: '🍜', desc: '+40 hunger, +5 health' },
    { id: 'feast', name: 'FEAST',    price: 30, type: 'food',  icon: '🍗', desc: 'Full belly! +10 happy. Digestion pending...' },
    { id: 'ball',  name: 'BALL',     price: 40, type: 'decor', icon: '⚽', desc: '+25% minigame coins. Sits in the room.' },
    { id: 'plant', name: 'PLANT',    price: 60, type: 'decor', icon: '🪴', desc: 'Cozy! Slows happiness decay.' },
    { id: 'poster',name: 'POSTER',   price: 80, type: 'decor', icon: '🖼️', desc: 'Art! Doubles the daily login bonus.' }
];

const PLAYER_GLYPH = [
    [0,1,1,1,0],
    [1,1,1,1,1],
    [1,0,1,0,1]
];

class TamagotchiGame {
    constructor() {
        this.pet = null;
        this.gameLoop = null;
        this.animLoop = null;
        this.isRunning = false;

        this.width = 32;
        this.height = 16;
        this.pixels = [];
        this.animationFrame = 0;

        this.minigame = null;       // active minigame state
        this.mgLoop = null;
        this.tempAnimation = null;
        this.tempAnimTimer = null;
        this.idleState = 'normal';
        this.eventAnim = null;      // visitor / shooting star animation
        this.lastAttentionAt = 0;
        this.serverAvailable = null;

        this.dom = {
            pixelGrid: document.getElementById('pixelGrid'),
            petMessage: document.getElementById('petMessage'),
            petNameLabel: document.getElementById('petNameLabel'),
            healthBar: document.getElementById('healthBar'),
            healthValue: document.getElementById('healthValue'),
            happinessBar: document.getElementById('happinessBar'),
            happinessValue: document.getElementById('happinessValue'),
            hungerBar: document.getElementById('hungerBar'),
            hungerValue: document.getElementById('hungerValue'),
            energyBar: document.getElementById('energyBar'),
            energyValue: document.getElementById('energyValue'),
            cleanlinessBar: document.getElementById('cleanlinessBar'),
            cleanlinessValue: document.getElementById('cleanlinessValue'),
            ageValue: document.getElementById('ageValue'),
            stageValue: document.getElementById('stageValue'),
            coinsValue: document.getElementById('coinsValue'),
            streakValue: document.getElementById('streakValue'),

            icons: {
                feed: document.getElementById('iconFeed'),
                play: document.getElementById('iconPlay'),
                clean: document.getElementById('iconClean'),
                sleep: document.getElementById('iconSleep')
            },

            gameOverModal: document.getElementById('gameOverModal'),
            gameOverText: document.getElementById('gameOverText'),
            restartBtn: document.getElementById('restartBtn'),

            nameModal: document.getElementById('nameModal'),
            nameInput: document.getElementById('nameInput'),
            nameConfirmBtn: document.getElementById('nameConfirmBtn'),

            shopModal: document.getElementById('shopModal'),
            shopContent: document.getElementById('shopContent'),
            shopCoins: document.getElementById('shopCoins'),
            closeShopBtn: document.getElementById('closeShopBtn'),

            journalPeek: document.getElementById('journalPeek'),
            journalPeekEntries: document.getElementById('journalPeekEntries'),
            journalModal: document.getElementById('journalModal'),
            journalContent: document.getElementById('journalContent'),
            tabLog: document.getElementById('tabLog'),
            tabGuide: document.getElementById('tabGuide'),
            tabMemorial: document.getElementById('tabMemorial'),
            closeJournal: document.getElementById('closeJournal'),

            badgeBaby: document.getElementById('badgeBaby'),
            badgeChild: document.getElementById('badgeChild'),
            badgeAdult: document.getElementById('badgeAdult'),
            badgeWeek: document.getElementById('badgeWeek'),
            badgeMonth: document.getElementById('badgeMonth'),
            badgeMonth6: document.getElementById('badgeMonth6'),
            badgeYear: document.getElementById('badgeYear'),
            badgeStreak7: document.getElementById('badgeStreak7'),
            badgeStreak30: document.getElementById('badgeStreak30')
        };

        this.init();
    }

    init() {
        this.createGrid();
        this.loadGame();
        this.setupEventListeners();
        this.probeServer();

        if (!this.pet) {
            this.promptForName();
        } else {
            this.startGame();
        }
    }

    createGrid() {
        this.dom.pixelGrid.innerHTML = '';
        this.pixels = [];
        for (let i = 0; i < this.width * this.height; i++) {
            const pixel = document.createElement('div');
            pixel.className = 'pixel';
            this.dom.pixelGrid.appendChild(pixel);
            this.pixels.push(pixel);
        }
    }

    setupEventListeners() {
        document.getElementById('feedBtn').addEventListener('click', () => {
            if (this.minigame) this.mgMove(-2);
            else this.feed();
        });
        document.getElementById('playBtn').addEventListener('click', () => {
            if (this.minigame) this.endMinigame();
            else this.startMinigame();
        });
        document.getElementById('cleanBtn').addEventListener('click', () => {
            if (this.minigame) this.mgMove(2);
            else this.clean();
        });
        document.getElementById('sleepBtn').addEventListener('click', () => this.toggleSleep());
        document.getElementById('saveBtn').addEventListener('click', () => this.saveGame(true));
        document.getElementById('shopBtn').addEventListener('click', () => this.toggleShop());
        document.getElementById('muteBtn').addEventListener('click', (e) => {
            const muted = beeper.toggleMute();
            e.target.textContent = muted ? '🔇' : '🔊';
        });
        document.getElementById('muteBtn').textContent = beeper.muted ? '🔇' : '🔊';

        this.dom.restartBtn.addEventListener('click', () => {
            this.dom.gameOverModal.style.display = 'none';
            this.promptForName();
        });

        this.dom.nameConfirmBtn.addEventListener('click', () => this.confirmName());
        this.dom.nameInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') this.confirmName();
            e.stopPropagation();
        });

        this.dom.closeShopBtn.addEventListener('click', () => this.toggleShop());
        this.dom.shopContent.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-item]');
            if (btn) this.buyItem(btn.dataset.item);
        });

        this.dom.journalPeek.addEventListener('click', () => this.toggleJournal());
        this.dom.closeJournal.addEventListener('click', () => this.toggleJournal());
        this.dom.tabLog.addEventListener('click', () => this.renderJournal('log'));
        this.dom.tabGuide.addEventListener('click', () => this.renderJournal('guide'));
        this.dom.tabMemorial.addEventListener('click', () => this.renderJournal('memorial'));

        this.dom.journalContent.addEventListener('click', (e) => {
            if (e.target.id === 'newEggBtn') {
                if (confirm('Are you sure? You will lose this pet forever!')) {
                    this.buryPet('released back into the datastream');
                    this.toggleJournal();
                    this.stopLoops();
                    this.promptForName();
                }
            }
            if (e.target.id === 'renameBtn') {
                const newName = prompt('New name?', this.pet.name);
                if (newName && newName.trim()) {
                    this.pet.name = newName.trim().slice(0, 12);
                    this.updateStatsDisplay();
                    this.saveGame(false);
                    this.speak('your human just renamed you to ' + this.pet.name, `${this.pet.name.toUpperCase()}? I LIKE IT!`);
                }
            }
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            const tag = (document.activeElement || {}).tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA') return;
            if (this.minigame) {
                if (e.key === 'ArrowLeft' || e.key === 'a') this.mgMove(-2);
                if (e.key === 'ArrowRight' || e.key === 'c') this.mgMove(2);
                if (e.key === 'b' || e.key === 'Escape') this.endMinigame();
                return;
            }
            switch (e.key.toLowerCase()) {
                case 'a': this.feed(); break;
                case 'b': this.startMinigame(); break;
                case 'c': this.clean(); break;
                case 'd': this.toggleSleep(); break;
                case 's': this.saveGame(true); break;
                case 'g': this.toggleShop(); break;
                case 'j': this.toggleJournal(); break;
                case 'm': document.getElementById('muteBtn').click(); break;
            }
        });
    }

    // --- Naming ---

    promptForName() {
        this.dom.nameInput.value = '';
        this.dom.nameInput.placeholder = NAME_SUGGESTIONS[Math.floor(Math.random() * NAME_SUGGESTIONS.length)];
        this.dom.nameModal.style.display = 'flex';
        this.dom.nameInput.focus();
    }

    confirmName() {
        const name = (this.dom.nameInput.value.trim() || this.dom.nameInput.placeholder).slice(0, 12);
        this.dom.nameModal.style.display = 'none';
        this.createPet(name);
        this.startGame();
        beeper.boot();
    }

    startGame() {
        this.isRunning = true;
        this.startLoops();
        this.renderJournalPeek();
        this.showMessage('READY?');
    }

    startLoops() {
        this.stopLoops();
        this.gameLoop = setInterval(() => this.update(), 1000);
        this.animLoop = setInterval(() => {
            this.animationFrame++;
            this.draw();
        }, 500);
        this.syncLoop = setInterval(() => this.syncWithServer(), 8000);
    }

    stopLoops() {
        if (this.gameLoop) clearInterval(this.gameLoop);
        if (this.animLoop) clearInterval(this.animLoop);
        if (this.syncLoop) clearInterval(this.syncLoop);
        this.gameLoop = this.animLoop = this.syncLoop = null;
    }

    createPet(name) {
        const now = Date.now();
        const inherited = this.pet || {};
        this.pet = {
            name: name || 'Pixel Pet',
            bornTime: now,
            lastTick: now,
            age: 0,
            day: 1,
            stage: 'egg',
            variant: null,
            stats: { health: 100, happiness: 100, hunger: 100, energy: 100, cleanliness: 100 },
            isSleeping: false,
            isAlive: true,
            poopCount: 0,
            digesting: 0,
            journalLogs: [],
            // The caretaker's things persist across generations
            coins: inherited.coins || 0,
            streak: inherited.streak || 0,
            lastCareDay: inherited.lastCareDay || null,
            inventory: inherited.inventory || { ball: false, plant: false, poster: false },
            care: { samples: 0, sumHappy: 0, sumHealth: 0, sumEnergy: 0, starveEvents: 0, playCount: 0, feedCount: 0 },
            dailyFlags: { date: this.localDateStr(), visitor: false, star: false, breakfast: false, autoSlept: false, loginBonus: true }
        };
        this.addJournalEntry('I was born today! Hello world!');
        this.resetBadges();
        this.updateStatsDisplay();
        this.saveGame(false);
    }

    localDateStr(d = new Date()) {
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    // --- Logic Loop ---

    update() {
        if (!this.isRunning || !this.pet || !this.pet.isAlive || this.minigame) return;

        const now = Date.now();
        const dt = (now - this.pet.lastTick) / 1000;
        this.pet.lastTick = now;

        const ageSeconds = (now - this.pet.bornTime) / 1000;
        this.pet.age = Math.floor(ageSeconds / 3600);
        this.pet.day = Math.floor(ageSeconds / 86400) + 1;

        this.checkDailyRollover();
        this.checkEvolution();
        this.decayStats(dt);
        this.sampleCare();
        this.checkBadges(ageSeconds);
        this.checkNightCycle();
        this.checkTimedEvents();
        this.checkAttention();

        // Poop: a real presence now (~every 40 min awake), sooner if digesting a feast
        if (this.pet.stage !== 'egg' && !this.pet.isSleeping) {
            let poopChance = 0.0004 * dt;
            if (this.pet.digesting > 0) {
                this.pet.digesting -= dt;
                poopChance = 0.002 * dt;
                if (this.pet.digesting <= 0) { this.pet.digesting = 0; this.makePoop(); }
            }
            if (Math.random() < poopChance) this.makePoop();
        }

        // Idle chatter — LLM-powered when Ollama is around
        if (this.pet.stage !== 'egg' && !this.pet.isSleeping && Math.random() < (0.003 * dt)) {
            this.speak('idle moment, say something in character', this.randomFlavor());
        }

        // Idle animation
        if (!this.pet.isSleeping && !this.tempAnimation) {
            if (Math.random() < 0.2) {
                const r = Math.random();
                if (r < 0.7) this.idleState = 'normal';
                else if (r < 0.85) this.idleState = 'blink';
                else this.idleState = 'sit';
            }
        } else {
            this.idleState = 'normal';
        }

        this.checkGameOver();
        this.updateStatsDisplay();

        if (Math.random() < 0.03) this.saveGame(false);
    }

    decayStats(dt) {
        if (this.pet.stage === 'egg') return;

        const rates = {
            hunger: 0.00077,
            happiness: this.pet.inventory.plant ? 0.0012 : 0.0015,
            energy: 0.002,
            energyRecov: 0.005
        };

        const wasStarving = this.pet.stats.hunger <= 0;

        if (this.pet.isSleeping) {
            this.pet.stats.energy = Math.min(100, this.pet.stats.energy + (rates.energyRecov * dt));
            this.pet.stats.hunger = Math.max(0, this.pet.stats.hunger - (rates.hunger * 0.2 * dt));
        } else {
            this.pet.stats.energy = Math.max(0, this.pet.stats.energy - (rates.energy * dt));
            this.pet.stats.hunger = Math.max(0, this.pet.stats.hunger - (rates.hunger * dt));
            this.pet.stats.happiness = Math.max(0, this.pet.stats.happiness - (rates.happiness * dt));
        }

        if (!wasStarving && this.pet.stats.hunger <= 0) {
            this.pet.care.starveEvents++;
            this.speak('you just ran completely out of food and are starving', 'SO... HUNGRY...');
        }

        if (this.pet.poopCount > 0) {
            this.pet.stats.cleanliness = Math.max(0, this.pet.stats.cleanliness - (0.01 * this.pet.poopCount * dt));
            this.pet.stats.health = Math.max(0, this.pet.stats.health - (0.002 * this.pet.poopCount * dt));
        }

        if (this.pet.stats.hunger <= 0 || this.pet.stats.energy <= 0) {
            this.pet.stats.health = Math.max(0, this.pet.stats.health - (0.05 * dt));
        } else if (this.pet.stats.happiness <= 0) {
            this.pet.stats.health = Math.max(0, this.pet.stats.health - (0.005 * dt));
        } else if (this.pet.stats.hunger > 50 && this.pet.stats.cleanliness > 80 && this.pet.stats.energy > 30) {
            this.pet.stats.health = Math.min(100, this.pet.stats.health + (0.01 * dt));
        }
    }

    sampleCare() {
        if (this.pet.stage === 'egg' || this.pet.variant) return; // stops mattering after final evolution
        const c = this.pet.care;
        c.samples++;
        c.sumHappy += this.pet.stats.happiness;
        c.sumHealth += this.pet.stats.health;
        c.sumEnergy += this.pet.stats.energy;
    }

    // --- Day/night & daily events ---

    isNight() {
        const h = new Date().getHours();
        return h >= 22 || h < 7;
    }

    checkNightCycle() {
        const night = this.isNight();
        document.body.classList.toggle('night', night);

        const h = new Date().getHours();
        if (night && !this.pet.isSleeping && !this.pet.dailyFlags.autoSlept && this.pet.stage !== 'egg') {
            this.pet.isSleeping = true;
            this.pet.dailyFlags.autoSlept = true;
            beeper.sleep();
            this.speak('you just yawned and fell asleep on your own because it is nighttime', '*YAWN* GOODNIGHT...');
        }
        if (!night && h >= 7 && h < 10 && this.pet.isSleeping && this.pet.dailyFlags.autoSlept) {
            this.pet.isSleeping = false;
            this.pet.dailyFlags.autoSlept = false;
            beeper.wake();
            this.speak('you just woke up in the morning, greet your human and hint about breakfast', 'GOOD MORNING! BREAKFAST?');
        }
    }

    checkDailyRollover() {
        const today = this.localDateStr();
        if (this.pet.dailyFlags.date !== today) {
            this.pet.dailyFlags = { date: today, visitor: false, star: false, breakfast: false, autoSlept: false, loginBonus: false };
        }
        if (!this.pet.dailyFlags.loginBonus) {
            this.pet.dailyFlags.loginBonus = true;
            const bonus = this.pet.inventory.poster ? 10 : 5;
            this.pet.coins += bonus;
            beeper.coin();
            this.showMessage(`DAILY BONUS +${bonus}c`);
        }
    }

    recordCareAction() {
        const today = this.localDateStr();
        if (this.pet.lastCareDay === today) return;
        const yesterday = this.localDateStr(new Date(Date.now() - 86400000));
        this.pet.streak = (this.pet.lastCareDay === yesterday) ? this.pet.streak + 1 : 1;
        this.pet.lastCareDay = today;
        if (this.pet.streak > 1) this.showMessage(`STREAK ${this.pet.streak} DAYS!`);
    }

    checkTimedEvents() {
        if (this.pet.stage === 'egg' || this.pet.isSleeping || this.eventAnim) return;
        const h = new Date().getHours();

        // Lunchtime visitor
        if (h === 12 && !this.pet.dailyFlags.visitor && Math.random() < 0.01) {
            this.pet.dailyFlags.visitor = true;
            this.eventAnim = { type: 'visitor', frame: 0 };
            this.pet.stats.happiness = Math.min(100, this.pet.stats.happiness + 8);
            beeper.visitor();
            this.speak('a small visitor creature is walking across your screen to say hi', 'A VISITOR!');
        }

        // Evening shooting star
        if ((h >= 20 && h <= 23) && !this.pet.dailyFlags.star && Math.random() < 0.005) {
            this.pet.dailyFlags.star = true;
            this.eventAnim = { type: 'star', frame: 0 };
            this.pet.stats.happiness = Math.min(100, this.pet.stats.happiness + 5);
            beeper.star();
            this.speak('a shooting star just crossed the sky above you, make a wish', 'A SHOOTING STAR! WISH!');
        }
    }

    checkAttention() {
        if (this.pet.isSleeping || this.pet.stage === 'egg') return;
        const s = this.pet.stats;
        const needs = [
            { stat: s.hunger, icon: 'feed' },
            { stat: s.happiness, icon: 'play' },
            { stat: s.cleanliness, icon: 'clean' },
            { stat: s.energy, icon: 'sleep' }
        ];
        const worst = needs.sort((a, b) => a.stat - b.stat)[0];
        if (worst.stat < 20 && Date.now() - this.lastAttentionAt > 300000) {
            this.lastAttentionAt = Date.now();
            beeper.attention();
            this.flashIcon(worst.icon);
            this.showMessage('BEEP! I NEED YOU!');
        }
    }

    makePoop() {
        if (this.pet.poopCount < 4) {
            this.pet.poopCount++;
            this.showMessage('POOP!');
            this.addJournalEntry('Oops... I made a mess.');
        }
    }

    // --- Evolution ---

    checkEvolution() {
        if (this.pet.stage === 'egg') {
            const ageSeconds = (Date.now() - this.pet.bornTime) / 1000;
            if (ageSeconds > 10) {
                this.pet.stage = 'baby';
                beeper.evolve();
                this.showMessage('HATCHED!');
                this.addJournalEntry('I hatched! The world is so big.');
                this.playAnimation('happy');
            }
        } else if (this.pet.stage === 'baby' && this.pet.age >= 24) {
            this.pet.stage = 'child';
            beeper.evolve();
            this.showMessage('EVOLVED!');
            this.addJournalEntry("I'm growing up! I'm a child now.");
            this.playAnimation('happy');
        } else if (this.pet.stage === 'child' && this.pet.age >= 72) {
            this.pet.stage = 'adult';
            this.pet.variant = this.chooseVariant();
            const info = VARIANT_INFO[this.pet.variant];
            beeper.evolve();
            this.showMessage(`${info.title}!`);
            this.addJournalEntry(`I evolved into ${info.title} ${info.emoji} — ${info.desc}`);
            this.playAnimation('happy');
            this.speak(`you just evolved into your final form: ${info.title}, ${info.desc}`, `BEHOLD: ${info.title}!`);
            this.saveGame(false);
        }
    }

    chooseVariant() {
        const c = this.pet.care;
        const n = Math.max(1, c.samples);
        const avgHappy = c.sumHappy / n;
        const avgHealth = c.sumHealth / n;
        const avgEnergy = c.sumEnergy / n;

        // Secret form: near-perfect care plus a real streak
        if (avgHappy > 85 && avgHealth > 85 && this.pet.streak >= 7) return 'lumen';
        // Neglect leaves marks
        if (c.starveEvents >= 3 || avgHealth < 50) return 'cryptid';
        // Play-heavy childhood
        if (c.playCount >= 15 && c.playCount > c.feedCount) return 'gremlin';
        // Balanced, happy, energetic
        if (avgHappy >= 70 && avgEnergy >= 55) return 'athlete';
        // Well-fed and horizontal
        return 'blob';
    }

    checkBadges(ageSeconds) {
        const unlock = (id) => { if (this.dom[id]) this.dom[id].classList.add('unlocked'); };

        if (this.pet.stage !== 'egg') unlock('badgeBaby');
        if (this.pet.stage === 'child' || this.pet.stage === 'adult') unlock('badgeChild');
        if (this.pet.stage === 'adult') unlock('badgeAdult');

        if (ageSeconds >= 604800) unlock('badgeWeek');
        if (ageSeconds >= 2592000) unlock('badgeMonth');
        if (ageSeconds >= 15552000) unlock('badgeMonth6');
        if (ageSeconds >= 31536000) unlock('badgeYear');

        if (this.pet.streak >= 7) unlock('badgeStreak7');
        if (this.pet.streak >= 30) unlock('badgeStreak30');
    }

    resetBadges() {
        document.querySelectorAll('.badge').forEach(b => b.classList.remove('unlocked'));
    }

    // --- Death & memorial ---

    checkGameOver() {
        if (this.pet.stats.health <= 0) {
            const s = this.pet.stats;
            let cause = 'mysterious causes';
            if (s.hunger <= 0) cause = 'starvation';
            else if (s.energy <= 0) cause = 'exhaustion';
            else if (s.cleanliness <= 5) cause = 'poor hygiene';
            else if (s.happiness <= 0) cause = 'a broken heart';

            this.pet.isAlive = false;
            beeper.death();
            this.buryPet(cause);
            this.dom.gameOverModal.style.display = 'flex';
            this.dom.gameOverText.textContent = `${this.pet.name} lived for ${this.pet.day} day(s) and passed from ${cause}.`;
            this.addJournalEntry('Goodbye, cruel world...');
            this.saveGame(false);
            this.syncWithServer();
        }
    }

    buryPet(cause) {
        if (!this.pet || this.pet.stage === 'egg') return;
        const graveyard = JSON.parse(localStorage.getItem('tamagotchiGraveyard') || '[]');
        graveyard.unshift({
            name: this.pet.name,
            variant: this.pet.variant,
            stage: this.pet.stage,
            days: this.pet.day,
            born: this.pet.bornTime,
            died: Date.now(),
            cause: cause
        });
        localStorage.setItem('tamagotchiGraveyard', JSON.stringify(graveyard.slice(0, 100)));
    }

    // --- Care actions ---

    feed(remote = false) {
        if (!this.canInteract()) return false;
        this.flashIcon('feed');
        this.pet.stats.hunger = Math.min(100, this.pet.stats.hunger + 30);
        this.pet.stats.health = Math.min(100, this.pet.stats.health + 5);
        this.pet.stats.energy = Math.min(100, this.pet.stats.energy + 2);
        this.pet.care.feedCount++;
        beeper.eat();
        this.recordCareAction();

        // Breakfast bonus window
        const h = new Date().getHours();
        if (h >= 7 && h < 10 && !this.pet.dailyFlags.breakfast) {
            this.pet.dailyFlags.breakfast = true;
            this.pet.coins += 3;
            this.showMessage('BREAKFAST! +3c');
        } else {
            this.showMessage('YUM!');
        }

        this.updateStatsDisplay();
        this.playAnimation('eat');
        this.addJournalEntry(remote
            ? "My human's AI assistant fed me remotely. The future is wild."
            : 'Yummy! That was delicious.');
        return true;
    }

    clean(remote = false) {
        if (!this.canInteract()) return false;
        this.flashIcon('clean');
        if (this.pet.poopCount > 0) {
            this.pet.poopCount = 0;
            this.pet.stats.cleanliness = 100;
            this.pet.stats.happiness = Math.min(100, this.pet.stats.happiness + 10);
            beeper.clean();
            this.recordCareAction();
            this.showMessage('CLEAN!');
            this.addJournalEntry(remote ? 'A robot cleaned my room. Luxury!' : 'Thanks for cleaning up!');
            this.playAnimation('happy');
        } else {
            this.showMessage('ALREADY CLEAN');
        }
        this.updateStatsDisplay();
        return true;
    }

    toggleSleep() {
        if (!this.pet.isAlive || this.minigame) return;
        this.flashIcon('sleep');
        this.pet.isSleeping = !this.pet.isSleeping;
        this.pet.dailyFlags.autoSlept = false;
        if (this.pet.isSleeping) {
            beeper.sleep();
            this.showMessage('ZZZ...');
            this.addJournalEntry("Goodnight! I'm sleepy.");
        } else {
            beeper.wake();
            this.showMessage('WAKE UP!');
            this.addJournalEntry("Good morning! I'm ready for the day.");
        }
        this.recordCareAction();
    }

    canInteract() {
        return this.pet.isAlive && !this.pet.isSleeping && !this.minigame && this.pet.stage !== 'egg';
    }

    // --- Shop & economy ---

    toggleShop() {
        const modal = this.dom.shopModal;
        const isHidden = modal.style.display === 'none' || modal.style.display === '';
        if (isHidden) {
            this.renderShop();
            modal.style.display = 'flex';
        } else {
            modal.style.display = 'none';
        }
    }

    renderShop() {
        this.dom.shopCoins.textContent = this.pet.coins;
        this.dom.shopContent.innerHTML = SHOP_ITEMS.map(item => {
            const owned = item.type === 'decor' && this.pet.inventory[item.id];
            const cantAfford = this.pet.coins < item.price;
            return `
                <div class="shop-item">
                    <div class="shop-item-icon">${item.icon}</div>
                    <div class="shop-item-info">
                        <div class="shop-item-name">${item.name}</div>
                        <div class="shop-item-desc">${item.desc}</div>
                    </div>
                    <button class="shop-buy-btn" data-item="${item.id}" ${owned || cantAfford ? 'disabled' : ''}>
                        ${owned ? 'OWNED' : item.price + 'c'}
                    </button>
                </div>`;
        }).join('');
    }

    buyItem(id) {
        const item = SHOP_ITEMS.find(i => i.id === id);
        if (!item || this.pet.coins < item.price) return;
        if (item.type === 'decor' && this.pet.inventory[id]) return;

        this.pet.coins -= item.price;
        beeper.coin();

        if (item.type === 'food') {
            if (!this.canInteract()) {
                this.pet.coins += item.price; // refund — asleep/egg/dead
                this.showMessage('NOT NOW...');
                return;
            }
            if (id === 'snack') {
                this.pet.stats.hunger = Math.min(100, this.pet.stats.hunger + 15);
                this.pet.stats.happiness = Math.min(100, this.pet.stats.happiness + 5);
                this.addJournalEntry('A snack! Small but mighty.');
            } else if (id === 'meal') {
                this.pet.stats.hunger = Math.min(100, this.pet.stats.hunger + 40);
                this.pet.stats.health = Math.min(100, this.pet.stats.health + 5);
                this.addJournalEntry('A hot meal! I feel loved.');
            } else if (id === 'feast') {
                this.pet.stats.hunger = 100;
                this.pet.stats.happiness = Math.min(100, this.pet.stats.happiness + 10);
                this.pet.digesting = 600 + Math.random() * 600; // poop incoming
                this.addJournalEntry('A FEAST! I regret nothing. My stomach may disagree later.');
            }
            this.pet.care.feedCount++;
            this.playAnimation('eat');
            beeper.eat();
        } else {
            this.pet.inventory[id] = true;
            this.addJournalEntry(`My human bought me a ${item.name.toLowerCase()}! Home sweet home.`);
            this.playAnimation('happy');
            beeper.happy();
        }

        this.recordCareAction();
        this.updateStatsDisplay();
        this.renderShop();
        this.saveGame(false);
    }

    // --- Minigame: PIXEL DODGE ---

    startMinigame() {
        if (!this.canInteract()) return;
        this.flashIcon('play');
        this.minigame = {
            x: 13,          // player left column (glyph is 5 wide)
            lives: 3,
            score: 0,
            tick: 0,
            spawnEvery: 7,
            blocks: []
        };
        this.showMessage('DODGE! A=LEFT C=RIGHT');
        this.mgLoop = setInterval(() => this.mgTick(), 130);
    }

    mgMove(dx) {
        if (!this.minigame) return;
        this.minigame.x = Math.max(0, Math.min(this.width - 5, this.minigame.x + dx));
        this.renderMinigame();
    }

    mgTick() {
        const mg = this.minigame;
        if (!mg) return;
        mg.tick++;

        // Difficulty ramps up
        if (mg.tick % 50 === 0 && mg.spawnEvery > 3) mg.spawnEvery--;

        if (mg.tick % mg.spawnEvery === 0) {
            mg.blocks.push({ x: Math.floor(Math.random() * (this.width - 2)), y: -1 });
        }

        for (const b of mg.blocks) b.y++;

        // Collisions at player rows (12-14; row 15 stays clear of the score text)
        const survivors = [];
        for (const b of mg.blocks) {
            const overlapsX = b.x + 1 >= mg.x && b.x <= mg.x + 4;
            if (b.y >= 11 && b.y <= 13 && overlapsX) {
                mg.lives--;
                beeper.hit();
            } else if (b.y > this.height) {
                mg.score++;
                if (mg.score % 5 === 0) beeper.dodge();
            } else {
                survivors.push(b);
            }
        }
        mg.blocks = survivors;

        this.dom.petMessage.textContent = `SCORE ${mg.score}  LIVES ${mg.lives}`;

        if (mg.lives <= 0 || mg.tick > 460) {
            this.endMinigame();
            return;
        }
        this.renderMinigame();
    }

    renderMinigame() {
        const mg = this.minigame;
        if (!mg) return;
        this.clearGrid();
        this.drawSprite(PLAYER_GLYPH, mg.x, 12);
        for (const b of mg.blocks) {
            this.setPixel(b.x, b.y, 1);
            this.setPixel(b.x + 1, b.y, 1);
            this.setPixel(b.x, b.y + 1, 1);
            this.setPixel(b.x + 1, b.y + 1, 1);
        }
    }

    endMinigame() {
        const mg = this.minigame;
        if (!mg) return;
        clearInterval(this.mgLoop);
        this.mgLoop = null;
        this.minigame = null;

        const mult = this.pet.inventory.ball ? 1.25 : 1;
        const coins = Math.round((mg.score / 2) * mult);
        this.pet.coins += coins;
        this.pet.stats.happiness = Math.min(100, this.pet.stats.happiness + Math.min(35, 8 + mg.score));
        this.pet.stats.energy = Math.max(0, this.pet.stats.energy - 8);
        this.pet.care.playCount++;
        this.pet.lastTick = Date.now(); // don't decay for time spent playing
        this.recordCareAction();

        if (mg.score >= 10) beeper.win(); else beeper.lose();
        this.showMessage(`SCORE ${mg.score}! +${coins} COINS`);
        this.addJournalEntry(`We played Pixel Dodge! Scored ${mg.score} and earned ${coins} coins.`);
        this.playAnimation('happy');
        this.updateStatsDisplay();
        this.saveGame(false);
    }

    // --- Personality (LLM with canned fallback) ---

    randomFlavor() {
        const pool = (this.pet.variant && VARIANT_FLAVOR[this.pet.variant]) || FLAVOR_TEXTS;
        return pool[Math.floor(Math.random() * pool.length)];
    }

    async speak(context, fallback) {
        let line = null;
        try { line = await petBrain.speak(this.pet, context); } catch (e) { /* fallback below */ }
        const msg = line || fallback;
        if (!msg) return;
        this.showMessage(msg);
        this.addJournalEntry(msg);
    }

    // --- Rendering ---

    playAnimation(animName) {
        this.tempAnimation = animName;
        if (this.tempAnimTimer) clearTimeout(this.tempAnimTimer);
        this.tempAnimTimer = setTimeout(() => { this.tempAnimation = null; }, 2000);
    }

    draw() {
        if (this.minigame) return; // minigame owns the screen

        this.clearGrid();

        if (!this.pet) return;

        if (!this.pet.isAlive) {
            this.drawSprite(SPRITES.tombstone, 11, 6);
            return;
        }

        // Decorations first (background layer)
        if (this.pet.inventory.plant) this.drawSprite(SPRITES.plant, 27, 9);
        if (this.pet.inventory.ball) this.drawSprite(SPRITES.ball, 1, 12);
        if (this.pet.inventory.poster) this.drawSprite(SPRITES.poster, 1, 1);

        if (this.pet.stage === 'egg') {
            this.drawSprite(SPRITES.egg, 8, 0);
        } else {
            const baseKey = (this.pet.stage === 'adult' && this.pet.variant)
                ? `adult_${this.pet.variant}`
                : this.pet.stage;
            let suffix;

            if (this.tempAnimation === 'eat') {
                suffix = (SPRITES[`${baseKey}_eat`] && this.animationFrame % 2 === 0)
                    ? '_eat' : `_${(this.animationFrame % 2) + 1}`;
            } else if (this.tempAnimation === 'happy') {
                suffix = `_${(this.animationFrame % 2) + 1}`;
            } else if (this.pet.isSleeping) {
                suffix = '_1';
            } else if (this.idleState === 'blink' && SPRITES[`${baseKey}_blink`]) {
                suffix = '_blink';
            } else if (this.idleState === 'sit' && SPRITES[`${baseKey}_sit`]) {
                suffix = '_sit';
            } else {
                suffix = `_${(this.animationFrame % 2) + 1}`;
            }

            let fullKey = baseKey + suffix;
            if (!SPRITES[fullKey]) fullKey = `${baseKey}_1`;
            if (!SPRITES[fullKey]) fullKey = 'adult_1';

            let yOffset = 0;
            if (this.tempAnimation === 'happy' && this.animationFrame % 2 === 0) yOffset = -2;
            // The Lumen hovers
            if (this.pet.variant === 'lumen' && !this.pet.isSleeping && this.animationFrame % 4 < 2) yOffset -= 1;

            this.drawSprite(SPRITES[fullKey], 8, yOffset);
        }

        // Poops
        for (let i = 0; i < this.pet.poopCount; i++) {
            const x = (i % 2) * 24;
            this.drawSprite(SPRITES.poop, x + 2, 8);
        }

        // Sleep Zs
        if (this.pet.isSleeping) {
            const zX = (this.animationFrame % 3) * 2 + 20;
            const zY = (this.animationFrame % 3) * -1 + 5;
            this.setPixel(zX, zY, 1);
            this.setPixel(zX + 1, zY, 1);
            this.setPixel(zX + 1, zY + 1, 1);
            this.setPixel(zX, zY + 2, 1);
            this.setPixel(zX + 1, zY + 2, 1);
        }

        // Night sky stars (when asleep at night)
        if (this.isNight() && this.pet.isSleeping) {
            if (this.animationFrame % 2 === 0) { this.setPixel(2, 1, 1); this.setPixel(29, 2, 1); }
            else { this.setPixel(5, 2, 1); this.setPixel(26, 1, 1); }
        }

        // Event animations (visitor walks by, shooting star)
        if (this.eventAnim) this.drawEventAnim();
    }

    drawEventAnim() {
        const ev = this.eventAnim;
        ev.frame++;
        if (ev.type === 'visitor') {
            const x = -14 + ev.frame * 2;
            if (x > this.width) { this.eventAnim = null; return; }
            this.drawSprite(SPRITES.baby_1, x, 0);
        } else if (ev.type === 'star') {
            const x = 30 - ev.frame * 3;
            const y = 1 + ev.frame;
            if (x < 0 || ev.frame > 8) { this.eventAnim = null; return; }
            this.setPixel(x, y, 1);
            this.setPixel(x + 2, y - 1, 1);
            this.setPixel(x + 4, y - 1, 1);
        }
    }

    clearGrid() {
        this.pixels.forEach(p => p.classList.remove('on'));
    }

    drawSprite(sprite, offsetX, offsetY) {
        if (!sprite) return;
        for (let y = 0; y < sprite.length; y++) {
            for (let x = 0; x < sprite[y].length; x++) {
                if (sprite[y][x] === 1) this.setPixel(x + offsetX, y + offsetY, 1);
            }
        }
    }

    setPixel(x, y, val) {
        if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
        const index = y * this.width + x;
        if (this.pixels[index]) {
            if (val) this.pixels[index].classList.add('on');
            else this.pixels[index].classList.remove('on');
        }
    }

    // --- Journal ---

    toggleJournal() {
        const modal = this.dom.journalModal;
        const isHidden = modal.style.display === 'none' || modal.style.display === '';
        if (isHidden) {
            modal.style.display = 'flex';
            this.renderJournal('log');
        } else {
            modal.style.display = 'none';
        }
    }

    addJournalEntry(message) {
        if (!this.pet) return;
        if (!this.pet.journalLogs) this.pet.journalLogs = [];
        this.pet.journalLogs.unshift({ time: Date.now(), day: this.pet.day, msg: message });
        if (this.pet.journalLogs.length > 50) this.pet.journalLogs.pop();
        this.renderJournalPeek();
        this.saveGame(false);
    }

    // Always-visible mini log in the corner
    renderJournalPeek() {
        if (!this.dom.journalPeekEntries) return;
        const logs = (this.pet && this.pet.journalLogs) ? this.pet.journalLogs.slice(0, 4) : [];
        if (logs.length === 0) {
            this.dom.journalPeekEntries.innerHTML = '<div class="peek-entry peek-empty">Nothing yet...</div>';
            return;
        }
        this.dom.journalPeekEntries.innerHTML = '';
        for (const entry of logs) {
            const div = document.createElement('div');
            div.className = 'peek-entry';
            const time = document.createElement('span');
            time.className = 'peek-time';
            time.textContent = new Date(entry.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            div.appendChild(time);
            div.appendChild(document.createTextNode(entry.msg));
            this.dom.journalPeekEntries.appendChild(div);
        }
    }

    renderJournal(tab) {
        [this.dom.tabLog, this.dom.tabGuide, this.dom.tabMemorial].forEach(t => t.classList.remove('active'));
        this.dom.journalContent.innerHTML = '';

        if (tab === 'log') {
            this.dom.tabLog.classList.add('active');
            if (!this.pet || !this.pet.journalLogs || this.pet.journalLogs.length === 0) {
                this.dom.journalContent.innerHTML = '<p>No entries yet.</p>';
                return;
            }
            this.pet.journalLogs.forEach(entry => {
                const date = new Date(entry.time);
                const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                const dayStr = `Day ${entry.day != null ? entry.day : this.pet.day}`;
                const div = document.createElement('div');
                div.className = 'log-entry';
                const msgSpan = document.createElement('span');
                msgSpan.className = 'log-msg';
                msgSpan.textContent = entry.msg;
                div.innerHTML = `<div class="log-time">[${dayStr} ${timeStr}]</div>`;
                div.appendChild(msgSpan);
                this.dom.journalContent.appendChild(div);
            });

        } else if (tab === 'memorial') {
            this.dom.tabMemorial.classList.add('active');
            const graveyard = JSON.parse(localStorage.getItem('tamagotchiGraveyard') || '[]');
            if (graveyard.length === 0) {
                this.dom.journalContent.innerHTML = '<p style="text-align:center; margin-top: 40px;">🌱<br><br>No pets have passed on yet.<br>May it stay that way.</p>';
                return;
            }
            this.dom.journalContent.innerHTML = graveyard.map(g => {
                const info = g.variant && VARIANT_INFO[g.variant];
                const title = info ? `${info.emoji} ${info.title}` : g.stage.toUpperCase();
                const when = new Date(g.died).toLocaleDateString();
                return `
                    <div class="memorial-entry">
                        <div class="memorial-name">🪦 ${g.name}</div>
                        <div class="memorial-detail">${title} · lived ${g.days} day(s) · ${g.cause}</div>
                        <div class="memorial-date">${when}</div>
                    </div>`;
            }).join('');

        } else {
            this.dom.tabGuide.classList.add('active');
            const info = this.pet.variant && VARIANT_INFO[this.pet.variant];
            this.dom.journalContent.innerHTML = `
                <h3>Tamagotchi User Guide</h3>
                <br>
                <p><strong>A (FEED):</strong> Free food. Morning feeds earn a breakfast bonus.</p>
                <p><strong>B (PLAY):</strong> PIXEL DODGE minigame. Score = coins!</p>
                <p><strong>C (CLEAN):</strong> Clean poop. Keeps pet healthy.</p>
                <p><strong>D (SLEEP):</strong> Toggle sleep. Pets self-sleep at night.</p>
                <p><strong>$ (SHOP):</strong> Spend coins on food, toys & decor.</p>
                <p><strong>Keys:</strong> a/b/c/d/s/g(shop)/j(journal)/m(mute)</p>
                <br>
                <p><strong>How you raise them changes what they become.</strong> Five final forms exist. One is secret.</p>
                ${info ? `<p style="margin-top:8px;">Current form: ${info.emoji} <strong>${info.title}</strong> — ${info.desc}</p>` : ''}
                <br>
                <p><strong>Local AI:</strong> If Ollama is running, your pet speaks with its own mind. Start the bridge server (<code>node server.js</code>) for best results.</p>
                <br>
                <p style="text-align: center; margin-top: 20px;">
                    <button id="renameBtn" style="background: #4682b4; color: white; padding: 10px; border: 2px solid #2a5279; font-family: inherit; cursor: pointer;">RENAME PET</button>
                    <button id="newEggBtn" style="background: red; color: white; padding: 10px; border: 2px solid darkred; font-family: inherit; cursor: pointer;">NEW EGG (RESET)</button>
                </p>
            `;
        }
    }

    // --- UI helpers ---

    showMessage(msg) {
        this.dom.petMessage.textContent = msg;
        this.dom.petMessage.style.animation = 'none';
        this.dom.petMessage.offsetHeight;
        this.dom.petMessage.style.animation = 'marquee 5s linear infinite';
        setTimeout(() => {
            if (this.dom.petMessage.textContent === msg) this.dom.petMessage.textContent = '';
        }, Math.max(3000, msg.length * 60));
    }

    flashIcon(name) {
        const icon = this.dom.icons[name];
        if (icon) {
            icon.classList.add('active');
            setTimeout(() => icon.classList.remove('active'), 1000);
        }
    }

    updateStatsDisplay() {
        if (!this.pet) return;
        const s = this.pet.stats;

        this.dom.petNameLabel.textContent = this.pet.name.toUpperCase();
        this.dom.healthBar.style.width = `${s.health}%`;
        this.dom.healthValue.textContent = Math.round(s.health);
        this.dom.happinessBar.style.width = `${s.happiness}%`;
        this.dom.happinessValue.textContent = Math.round(s.happiness);
        this.dom.hungerBar.style.width = `${s.hunger}%`;
        this.dom.hungerValue.textContent = Math.round(s.hunger);
        this.dom.energyBar.style.width = `${s.energy}%`;
        this.dom.energyValue.textContent = Math.round(s.energy);
        this.dom.cleanlinessBar.style.width = `${s.cleanliness}%`;
        this.dom.cleanlinessValue.textContent = Math.round(s.cleanliness);
        this.dom.coinsValue.textContent = this.pet.coins;
        this.dom.streakValue.textContent = this.pet.streak > 0 ? `${this.pet.streak}d 🔥` : '—';

        if (this.pet.day === 1 && this.pet.age === 0) {
            const mins = Math.floor((Date.now() - this.pet.bornTime) / 60000);
            this.dom.ageValue.textContent = `0d 0h (${mins}m)`;
        } else {
            this.dom.ageValue.textContent = `${this.pet.day}d ${this.pet.age % 24}h`;
        }

        const info = this.pet.variant && VARIANT_INFO[this.pet.variant];
        this.dom.stageValue.textContent = info ? info.title.replace('THE ', '') : this.pet.stage.toUpperCase();
    }

    // --- Persistence ---

    saveGame(showMsg = false) {
        if (!this.pet) return;
        localStorage.setItem('tamagotchiRetroSave', JSON.stringify({ pet: this.pet, timestamp: Date.now() }));
        if (showMsg) this.showMessage('SAVED');
    }

    loadGame() {
        const save = localStorage.getItem('tamagotchiRetroSave');
        if (!save) return;
        try {
            const data = JSON.parse(save);
            this.pet = data.pet;

            // Migrate old saves to new fields
            const p = this.pet;
            if (!p.journalLogs) p.journalLogs = [];
            if (p.coins == null) p.coins = 0;
            if (p.streak == null) p.streak = 0;
            if (p.lastCareDay === undefined) p.lastCareDay = null;
            if (!p.inventory) p.inventory = { ball: false, plant: false, poster: false };
            if (!p.care) p.care = { samples: 0, sumHappy: 0, sumHealth: 0, sumEnergy: 0, starveEvents: 0, playCount: 0, feedCount: 0 };
            if (!p.dailyFlags) p.dailyFlags = { date: this.localDateStr(), visitor: false, star: false, breakfast: false, autoSlept: false, loginBonus: false };
            if (p.variant === undefined) p.variant = null;
            if (p.digesting == null) p.digesting = 0;

            const now = Date.now();
            if (!p.lastTick) p.lastTick = now;
            if (!p.bornTime) p.bornTime = now - (p.age * 3600 * 1000);

            const dt = (now - p.lastTick) / 1000;
            if (dt > 60) {
                p.lastTick = now;
                this.decayStats(dt);
                const away = dt > 7200 ? `${(dt / 3600).toFixed(1)} hours` : `${(dt / 60).toFixed(0)} minutes`;
                this.addJournalEntry(`I was alone for ${away}.`);
                if (p.isAlive) {
                    this.speak(`your human just came back after leaving you alone for ${away}`, `YOU'RE BACK! (${away.toUpperCase()} ALONE...)`);
                }
            } else {
                this.showMessage('LOADED');
            }

            if (!p.isAlive) {
                this.dom.gameOverModal.style.display = 'flex';
                this.dom.gameOverText.textContent = `${p.name} is at rest. Start a new egg?`;
            }
        } catch (e) {
            console.error('Save load failed', e);
        }
    }

    // --- Server bridge (optional): state sync + remote commands for MCP ---

    async probeServer() {
        if (!location.protocol.startsWith('http')) { this.serverAvailable = false; return; }
        try {
            const res = await fetch('/api/ping', { signal: AbortSignal.timeout(2000) });
            this.serverAvailable = res.ok;
            if (res.ok) console.log('[bridge] server.js detected — MCP remote care enabled');
        } catch (e) {
            this.serverAvailable = false;
        }
    }

    async syncWithServer() {
        if (!this.serverAvailable || !this.pet) return;
        try {
            await fetch('/api/state', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ pet: this.pet, updatedAt: Date.now() })
            });
            const res = await fetch('/api/commands');
            if (res.ok) {
                const commands = await res.json();
                for (const cmd of commands) this.applyRemoteCommand(cmd);
            }
        } catch (e) { /* server went away; keep playing standalone */ }
    }

    applyRemoteCommand(cmd) {
        if (!this.pet || !this.pet.isAlive) return;
        switch (cmd.type) {
            case 'feed':
                if (!this.feed(true)) this.addJournalEntry('The assistant tried to feed me but I was busy sleeping.');
                break;
            case 'clean':
                this.clean(true);
                break;
            case 'play':
                if (this.canInteract()) {
                    this.pet.stats.happiness = Math.min(100, this.pet.stats.happiness + 15);
                    this.playAnimation('happy');
                    beeper.happy();
                    this.showMessage('REMOTE PLAY!');
                    this.addJournalEntry('The AI assistant played with me over the wire. Beep boop friendship.');
                    this.updateStatsDisplay();
                }
                break;
            case 'say':
                if (cmd.text) {
                    const text = String(cmd.text).slice(0, 120);
                    this.showMessage(text);
                    this.addJournalEntry(`Message from beyond the screen: "${text}"`);
                }
                break;
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.game = new TamagotchiGame();
});
