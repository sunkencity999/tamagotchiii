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
    { id: 'snack', name: 'SNACK',    price: 5,  type: 'food',  icon: '🍪', desc: '+15 hunger, +5 happy, +1 weight' },
    { id: 'meal',  name: 'HOT MEAL', price: 12, type: 'food',  icon: '🍜', desc: '+40 hunger, +5 health, +2 weight' },
    { id: 'feast', name: 'FEAST',    price: 30, type: 'food',  icon: '🍗', desc: 'Full belly! +10 happy, +4 weight. Digestion pending...' },
    { id: 'medicine', name: 'MEDICINE', price: 15, type: 'cure', icon: '💊', desc: 'Cures sickness. Tastes awful.' },
    { id: 'ball',  name: 'BALL',     price: 40, type: 'decor', icon: '⚽', desc: '+25% minigame coins. Sits in the room.' },
    { id: 'plant', name: 'PLANT',    price: 60, type: 'decor', icon: '🪴', desc: 'Cozy! Slows happiness decay.' },
    { id: 'poster',name: 'POSTER',   price: 80, type: 'decor', icon: '🖼️', desc: 'Art! Doubles the daily login bonus.' }
];

const ADVENTURE_TALES = [
    "I found a cave made of dead pixels. Spooky, but great acoustics.",
    "I met a moth. We argued about the porch light. I won.",
    "I climbed the great Scroll Bar. The view from the top was mostly more screen.",
    "A wild cursor chased me for miles. I hid behind a tooltip.",
    "I traded three shiny bits for a slightly shinier bit. Business is booming.",
    "I saw the edge of the screen. I did NOT touch it. You're welcome.",
    "Found a warm spot near the CPU. Took a nap. No regrets.",
    "I befriended a lost packet. Delivered it myself. Hero stuff."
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
        this.pendingMistake = null; // {icon, at} — becomes a care mistake if ignored
        this.serverAvailable = null;
        this.notifyEnabled = localStorage.getItem('tamagotchiNotify') === 'true';
        this.chatHistory = [];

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
            weightValue: document.getElementById('weightValue'),
            condValue: document.getElementById('condValue'),
            dailiesValue: document.getElementById('dailiesValue'),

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

            gameSelectModal: document.getElementById('gameSelectModal'),
            pickDodgeBtn: document.getElementById('pickDodgeBtn'),
            pickSimonBtn: document.getElementById('pickSimonBtn'),
            closeGameSelectBtn: document.getElementById('closeGameSelectBtn'),

            talkModal: document.getElementById('talkModal'),
            talkTitle: document.getElementById('talkTitle'),
            chatLog: document.getElementById('chatLog'),
            chatInput: document.getElementById('chatInput'),
            chatSendBtn: document.getElementById('chatSendBtn'),
            closeTalkBtn: document.getElementById('closeTalkBtn'),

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
            if (this.minigame) {
                if (this.minigame.mode === 'simon') this.simonInput(0);
                else this.mgMove(-2);
            } else this.feed();
        });
        document.getElementById('playBtn').addEventListener('click', () => {
            if (this.minigame) {
                if (this.minigame.mode === 'simon') this.simonInput(1);
                else this.endMinigame();
            } else this.openGameSelect();
        });
        document.getElementById('cleanBtn').addEventListener('click', () => {
            if (this.minigame) {
                if (this.minigame.mode === 'simon') this.simonInput(2);
                else this.mgMove(2);
            } else this.clean();
        });
        document.getElementById('sleepBtn').addEventListener('click', () => {
            if (this.minigame) {
                if (this.minigame.mode === 'simon') this.simonInput(3);
                return;
            }
            this.toggleSleep();
        });
        document.getElementById('saveBtn').addEventListener('click', () => this.saveGame(true));
        document.getElementById('shopBtn').addEventListener('click', () => this.toggleShop());
        document.getElementById('muteBtn').addEventListener('click', (e) => {
            const muted = beeper.toggleMute();
            e.target.textContent = muted ? '🔇' : '🔊';
        });
        document.getElementById('muteBtn').textContent = beeper.muted ? '🔇' : '🔊';

        document.getElementById('talkBtn').addEventListener('click', () => this.openTalk());
        document.getElementById('trekBtn').addEventListener('click', () => this.startAdventure());
        document.getElementById('notifyBtn').addEventListener('click', () => this.toggleNotifications());
        this.updateNotifyButton();

        this.dom.pickDodgeBtn.addEventListener('click', () => { this.dom.gameSelectModal.style.display = 'none'; this.startDodge(); });
        this.dom.pickSimonBtn.addEventListener('click', () => { this.dom.gameSelectModal.style.display = 'none'; this.startSimon(); });
        this.dom.closeGameSelectBtn.addEventListener('click', () => { this.dom.gameSelectModal.style.display = 'none'; });

        this.dom.chatSendBtn.addEventListener('click', () => this.sendChat());
        this.dom.closeTalkBtn.addEventListener('click', () => { this.dom.talkModal.style.display = 'none'; });
        this.dom.chatInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') this.sendChat();
            e.stopPropagation();
        });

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
            if (e.target.id === 'shareCardBtn') {
                this.downloadShareCard();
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
                if (this.minigame.mode === 'simon') {
                    const keys = { a: 0, b: 1, c: 2, d: 3 };
                    if (e.key in keys) this.simonInput(keys[e.key]);
                    if (e.key === 'Escape') this.endMinigame();
                    return;
                }
                if (e.key === 'ArrowLeft' || e.key === 'a') this.mgMove(-2);
                if (e.key === 'ArrowRight' || e.key === 'c') this.mgMove(2);
                if (e.key === 'b' || e.key === 'Escape') this.endMinigame();
                return;
            }
            switch (e.key.toLowerCase()) {
                case 'a': this.feed(); break;
                case 'b': this.openGameSelect(); break;
                case 'c': this.clean(); break;
                case 'd': this.toggleSleep(); break;
                case 's': this.saveGame(true); break;
                case 'g': this.toggleShop(); break;
                case 'j': this.toggleJournal(); break;
                case 't': this.openTalk(); break;
                case 'v': this.startAdventure(); break;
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
            isSick: false,
            sickSince: 0,
            weight: 10,
            careMistakes: 0,
            adventure: null,
            poopCount: 0,
            digesting: 0,
            journalLogs: [],
            chatLog: [],
            // Lineage: each pet is descended from the last
            generation: (inherited.generation || 0) + 1,
            heritage: inherited.variant || null,
            lineage: [
                ...(inherited.lineage || []),
                ...(inherited.name && inherited.stage && inherited.stage !== 'egg'
                    ? [{ name: inherited.name, variant: inherited.variant, days: inherited.day }] : [])
            ].slice(-10),
            // The caretaker's things persist across generations
            coins: inherited.coins || 0,
            streak: inherited.streak || 0,
            lastCareDay: inherited.lastCareDay || null,
            inventory: inherited.inventory || { ball: false, plant: false, poster: false },
            care: { samples: 0, sumHappy: 0, sumHealth: 0, sumEnergy: 0, starveEvents: 0, playCount: 0, feedCount: 0 },
            dailyFlags: { date: this.localDateStr(), visitor: false, star: false, breakfast: false, autoSlept: false, loginBonus: true, played: false, social: false, chest: false }
        };
        this.addJournalEntry(this.pet.generation > 1
            ? `I was born today! Generation ${this.pet.generation} of a proud line. Hello world!`
            : 'I was born today! Hello world!');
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

        // Away on an adventure: time passes, but the world is on hold
        if (this.pet.adventure) {
            if (now >= this.pet.adventure.endsAt) this.resolveAdventure();
            this.updateStatsDisplay();
            if (Math.random() < 0.03) this.saveGame(false);
            return;
        }

        this.decayStats(dt);
        this.sampleCare();
        this.rollSickness(dt);
        this.checkPendingMistake();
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
            energy: this.pet.weight > 50 ? 0.003 : 0.002, // heavy pets tire faster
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

        // Sickness drains health until treated; untreated for 2h counts as a care mistake
        if (this.pet.isSick) {
            this.pet.stats.health = Math.max(0, this.pet.stats.health - (0.008 * dt));
            this.pet.stats.happiness = Math.max(0, this.pet.stats.happiness - (0.002 * dt));
            if (!this.pet.sickMistakeCounted && Date.now() - this.pet.sickSince > 7200000) {
                this.pet.sickMistakeCounted = true;
                this.pet.careMistakes++;
            }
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
            this.pet.dailyFlags = { date: today, visitor: false, star: false, breakfast: false, autoSlept: false, loginBonus: false, played: false, social: false, chest: false };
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
            this.maybeNotify(`${this.pet.name} needs you!`, 'BEEP BEEP! A need is running low.');
            // Ignore the callout for 15 minutes and it goes on the permanent record
            if (!this.pendingMistake) this.pendingMistake = { icon: worst.icon, at: Date.now() };
        }
    }

    checkPendingMistake() {
        if (!this.pendingMistake) return;
        if (Date.now() - this.pendingMistake.at < 900000) return;
        const s = this.pet.stats;
        const current = { feed: s.hunger, play: s.happiness, clean: s.cleanliness, sleep: s.energy }[this.pendingMistake.icon];
        if (current < 20) {
            this.pet.careMistakes++;
            this.addJournalEntry('...I beeped and beeped. Nobody came. I will remember this.');
        }
        this.pendingMistake = null;
    }

    // --- Sickness ---

    rollSickness(dt) {
        if (this.pet.isSick || this.pet.stage === 'egg' || this.pet.isSleeping) return;
        let p = 0;
        if (this.pet.stats.health < 40) p += 0.00005;
        if (this.pet.stats.cleanliness < 30) p += 0.00005;
        if (this.pet.weight > 60) p += 0.00003;
        if (p > 0 && Math.random() < p * dt) this.getSick();
    }

    getSick() {
        this.pet.isSick = true;
        this.pet.sickSince = Date.now();
        this.pet.sickMistakeCounted = false;
        beeper.sad();
        this.maybeNotify(`${this.pet.name} is sick!`, 'It needs medicine from the PIXEL MART.');
        this.speak('you just got sick and feel awful, you need medicine', "I DON'T FEEL SO GOOD...");
        this.updateStatsDisplay();
    }

    cureSickness() {
        this.pet.isSick = false;
        this.pet.sickSince = 0;
        this.pet.stats.health = Math.min(100, this.pet.stats.health + 10);
        beeper.happy();
        this.playAnimation('happy');
        this.speak('your human just gave you medicine and you are cured', 'ALL BETTER! (NEVER AGAIN.)');
    }

    // --- Adventures ---

    startAdventure() {
        if (!this.canInteract()) return;
        if (this.pet.stage === 'baby') { this.showMessage('TOO LITTLE TO TREK!'); return; }
        if (this.pet.isSick) { this.showMessage('TOO SICK TO TREK...'); return; }
        if (this.pet.stats.energy < 40) { this.showMessage('TOO TIRED TO TREK...'); return; }

        const minutes = 30 + Math.floor(Math.random() * 60); // 30-90 min
        this.pet.adventure = { startedAt: Date.now(), endsAt: Date.now() + minutes * 60000 };
        beeper.wake();
        this.showMessage(`OFF ON A TREK! BACK IN ~${minutes}M`);
        this.addJournalEntry(`I packed a tiny bag and set off on an adventure! Back in about ${minutes} minutes.`);
        this.recordCareAction();
        this.updateStatsDisplay();
        this.saveGame(false);
    }

    resolveAdventure() {
        this.pet.adventure = null;

        const coins = 10 + Math.floor(Math.random() * 21); // 10-30
        this.pet.coins += coins;
        this.pet.weight = Math.max(1, this.pet.weight - 2);
        this.pet.stats.happiness = Math.min(100, this.pet.stats.happiness + 10);
        this.pet.stats.energy = Math.max(0, this.pet.stats.energy - 15);
        this.pet.stats.hunger = Math.max(0, this.pet.stats.hunger - 10);

        const tale = ADVENTURE_TALES[Math.floor(Math.random() * ADVENTURE_TALES.length)];
        beeper.win();
        this.playAnimation('happy');
        this.showMessage(`I'M BACK! +${coins} COINS`);
        this.addJournalEntry(`Back from my adventure with ${coins} coins!`);
        this.speak('you just returned from a solo adventure — tell your human ONE short story about what happened out there', tale);
        this.maybeNotify(`${this.pet.name} is back!`, `Returned from an adventure with ${coins} coins and a story.`);

        // Rare souvenir: a free decor item you don't own yet
        if (Math.random() < 0.15) {
            const missing = ['ball', 'plant', 'poster'].filter(d => !this.pet.inventory[d]);
            if (missing.length) {
                const found = missing[Math.floor(Math.random() * missing.length)];
                this.pet.inventory[found] = true;
                this.addJournalEntry(`I also found a ${found} out there and dragged it home. Souvenir!`);
            }
        }

        this.updateStatsDisplay();
        this.saveGame(false);
    }

    // --- Notifications ---

    maybeNotify(title, body) {
        if (!this.notifyEnabled || typeof Notification === 'undefined') return;
        if (Notification.permission !== 'granted' || !document.hidden) return;
        try { new Notification(title, { body, icon: 'favicon.svg' }); } catch (e) { /* unsupported */ }
    }

    updateNotifyButton() {
        const btn = document.getElementById('notifyBtn');
        const on = this.notifyEnabled && typeof Notification !== 'undefined' && Notification.permission === 'granted';
        btn.textContent = on ? '🔔' : '🔕';
    }

    async toggleNotifications() {
        if (typeof Notification === 'undefined') { this.showMessage('NO NOTIFY SUPPORT'); return; }
        if (Notification.permission === 'denied') { this.showMessage('BLOCKED IN BROWSER'); return; }
        if (Notification.permission === 'default') {
            const perm = await Notification.requestPermission();
            if (perm !== 'granted') { this.updateNotifyButton(); return; }
        }
        this.notifyEnabled = !this.notifyEnabled;
        localStorage.setItem('tamagotchiNotify', this.notifyEnabled);
        this.showMessage(this.notifyEnabled ? 'ALERTS ON!' : 'ALERTS OFF');
        this.updateNotifyButton();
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
        const mistakes = this.pet.careMistakes || 0;
        // Blood runs thick: a parent's form gently lowers the bar for the same path
        const kin = (v) => this.pet.heritage === v;

        // Secret form: flawless record, near-perfect care, a real streak
        if (mistakes === 0 && avgHappy > 85 && avgHealth > 85 && this.pet.streak >= (kin('lumen') ? 5 : 7)) return 'lumen';
        // Neglect leaves marks
        if (c.starveEvents >= 3 || avgHealth < 50 || mistakes >= (kin('cryptid') ? 6 : 8)) return 'cryptid';
        // Play-heavy childhood
        if (c.playCount >= (kin('gremlin') ? 10 : 15) && c.playCount > c.feedCount) return 'gremlin';
        // Balanced, happy, energetic — and fit
        if (avgHappy >= 70 && avgEnergy >= 55 && this.pet.weight < (kin('athlete') ? 40 : 30) && mistakes <= 2) return 'athlete';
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

            if (this.pet.isSick) cause = 'a nasty illness';
            this.pet.isAlive = false;
            beeper.death();
            this.maybeNotify(`${this.pet.name} has passed away`, `${this.pet.day} day(s) old. Rest well, little one.`);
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
        this.pet.weight = Math.min(99, this.pet.weight + 1);
        this.pet.care.feedCount++;
        beeper.eat();
        this.recordCareAction();

        // Breakfast bonus window
        const h = new Date().getHours();
        if (h >= 7 && h < 10 && !this.pet.dailyFlags.breakfast) {
            this.pet.dailyFlags.breakfast = true;
            this.pet.coins += 3;
            this.showMessage('BREAKFAST! +3c');
            this.checkDailyChest();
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
        return this.pet.isAlive && !this.pet.isSleeping && !this.minigame && this.pet.stage !== 'egg' && !this.pet.adventure;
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

        if (item.type === 'cure') {
            if (!this.pet.isSick) {
                this.pet.coins += item.price;
                this.showMessage('NOT SICK!');
                return;
            }
            this.cureSickness();
        } else if (item.type === 'food') {
            if (!this.canInteract()) {
                this.pet.coins += item.price; // refund — asleep/egg/dead/away
                this.showMessage('NOT NOW...');
                return;
            }
            if (id === 'snack') {
                this.pet.stats.hunger = Math.min(100, this.pet.stats.hunger + 15);
                this.pet.stats.happiness = Math.min(100, this.pet.stats.happiness + 5);
                this.pet.weight = Math.min(99, this.pet.weight + 1);
                this.addJournalEntry('A snack! Small but mighty.');
            } else if (id === 'meal') {
                this.pet.stats.hunger = Math.min(100, this.pet.stats.hunger + 40);
                this.pet.stats.health = Math.min(100, this.pet.stats.health + 5);
                this.pet.weight = Math.min(99, this.pet.weight + 2);
                this.addJournalEntry('A hot meal! I feel loved.');
            } else if (id === 'feast') {
                this.pet.stats.hunger = 100;
                this.pet.stats.happiness = Math.min(100, this.pet.stats.happiness + 10);
                this.pet.weight = Math.min(99, this.pet.weight + 4);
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

    // --- Minigames ---

    openGameSelect() {
        if (!this.canInteract()) return;
        if (this.pet.isSick) { this.showMessage('TOO SICK TO PLAY...'); return; }
        this.flashIcon('play');
        this.dom.gameSelectModal.style.display = 'flex';
    }

    startDodge() {
        if (!this.canInteract()) return;
        this.minigame = {
            mode: 'dodge',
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

    // SIMON BEEPS: watch the corners flash, repeat with A/B/C/D
    startSimon() {
        if (!this.canInteract()) return;
        this.minigame = {
            mode: 'simon',
            seq: [Math.floor(Math.random() * 4)],
            input: [],
            phase: 'show',
            showIdx: 0,
            flash: -1,
            round: 1
        };
        this.showMessage('WATCH... THEN REPEAT (A B C D)');
        this.renderSimon();
        this.mgLoop = setInterval(() => this.simonTick(), 550);
    }

    simonTick() {
        const mg = this.minigame;
        if (!mg || mg.mode !== 'simon') return;

        if (mg.phase === 'show') {
            if (mg.flash >= 0) {
                // Gap between flashes
                mg.flash = -1;
            } else if (mg.showIdx < mg.seq.length) {
                mg.flash = mg.seq[mg.showIdx];
                beeper.playSequence([[[440, 554, 659, 880][mg.flash], 180]]);
                mg.showIdx++;
            } else {
                mg.phase = 'input';
                mg.input = [];
                this.dom.petMessage.textContent = `YOUR TURN! ROUND ${mg.round}`;
            }
        }
        this.renderSimon();
    }

    simonInput(quadrant) {
        const mg = this.minigame;
        if (!mg || mg.mode !== 'simon' || mg.phase !== 'input') return;

        beeper.playSequence([[[440, 554, 659, 880][quadrant], 120]]);
        mg.flash = quadrant;
        setTimeout(() => { if (this.minigame === mg) { mg.flash = -1; this.renderSimon(); } }, 200);
        mg.input.push(quadrant);

        const i = mg.input.length - 1;
        if (mg.input[i] !== mg.seq[i]) {
            this.endMinigame();
            return;
        }
        if (mg.input.length === mg.seq.length) {
            mg.round++;
            mg.seq.push(Math.floor(Math.random() * 4));
            mg.phase = 'show';
            mg.showIdx = 0;
            mg.flash = -1;
            this.dom.petMessage.textContent = `NICE! ROUND ${mg.round}`;
            beeper.coin();
        }
        this.renderSimon();
    }

    renderSimon() {
        const mg = this.minigame;
        if (!mg) return;
        this.clearGrid();
        // Four corner pads (quadrants: 0=TL/A, 1=TR/B, 2=BL/C, 3=BR/D)
        const pads = [
            { x: 2, y: 2 }, { x: 24, y: 2 }, { x: 2, y: 9 }, { x: 24, y: 9 }
        ];
        pads.forEach((p, i) => {
            const lit = mg.flash === i;
            for (let dy = 0; dy < 5; dy++) {
                for (let dx = 0; dx < 6; dx++) {
                    // Lit pads are solid; idle pads are outlines
                    if (lit || dy === 0 || dy === 4 || dx === 0 || dx === 5) {
                        this.setPixel(p.x + dx, p.y + dy, 1);
                    }
                }
            }
        });
    }

    mgMove(dx) {
        if (!this.minigame) return;
        this.minigame.x = Math.max(0, Math.min(this.width - 5, this.minigame.x + dx));
        this.renderMinigame();
    }

    mgTick() {
        const mg = this.minigame;
        if (!mg || mg.mode !== 'dodge') return;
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
        const isSimon = mg.mode === 'simon';
        const score = isSimon ? mg.round - 1 : mg.score;
        const coins = Math.round((isSimon ? score * 2 : score / 2) * mult);
        const gameName = isSimon ? 'Simon Beeps' : 'Pixel Dodge';

        this.pet.coins += coins;
        this.pet.stats.happiness = Math.min(100, this.pet.stats.happiness + Math.min(35, 8 + score));
        this.pet.stats.energy = Math.max(0, this.pet.stats.energy - 8);
        this.pet.weight = Math.max(1, this.pet.weight - 1); // exercise!
        this.pet.care.playCount++;
        this.pet.dailyFlags.played = true;
        this.pet.lastTick = Date.now(); // don't decay for time spent playing
        this.recordCareAction();
        this.checkDailyChest();

        if (score >= (isSimon ? 4 : 10)) beeper.win(); else beeper.lose();
        this.showMessage(isSimon ? `ROUND ${score}! +${coins} COINS` : `SCORE ${score}! +${coins} COINS`);
        this.addJournalEntry(`We played ${gameName}! ${isSimon ? `Made it to round ${score}` : `Scored ${score}`} and earned ${coins} coins.`);
        this.playAnimation('happy');
        this.updateStatsDisplay();
        this.saveGame(false);
    }

    // --- Talk: chat with your pet (local LLM) ---

    openTalk() {
        if (!this.pet.isAlive) return;
        if (this.pet.adventure) { this.showMessage('OUT ON A TREK!'); return; }
        if (this.pet.stage === 'egg') { this.showMessage('...IT\'S AN EGG.'); return; }
        this.dom.talkTitle.textContent = `TALK TO ${this.pet.name.toUpperCase()}`;
        this.renderChat();
        this.dom.talkModal.style.display = 'flex';
        this.dom.chatInput.focus();
        petBrain.probe(true); // fresh check in the background — Ollama may have just started
    }

    renderChat() {
        const log = this.dom.chatLog;
        log.innerHTML = '';
        const history = this.pet.chatLog || [];
        if (history.length === 0) {
            const hint = document.createElement('div');
            hint.className = 'chat-msg pet';
            hint.textContent = this.pet.isSleeping ? 'zzz... (it\'s asleep, but you can whisper)' : '(say hi!)';
            log.appendChild(hint);
        }
        for (const m of history) {
            const div = document.createElement('div');
            div.className = `chat-msg ${m.who === 'user' ? 'user' : 'pet'}`;
            div.textContent = m.text;
            log.appendChild(div);
        }
        log.scrollTop = log.scrollHeight;
    }

    async sendChat() {
        const text = this.dom.chatInput.value.trim();
        if (!text || this.chatPending) return;
        this.dom.chatInput.value = '';

        if (!this.pet.chatLog) this.pet.chatLog = [];
        this.pet.chatLog.push({ who: 'user', text });
        this.pet.chatLog = this.pet.chatLog.slice(-12);
        this.renderChat();

        // Thinking indicator
        const thinking = document.createElement('div');
        thinking.className = 'chat-msg pet thinking';
        thinking.textContent = '...';
        this.dom.chatLog.appendChild(thinking);
        this.dom.chatLog.scrollTop = this.dom.chatLog.scrollHeight;

        this.chatPending = true;
        let reply = null;
        try {
            reply = await petBrain.chat(this.pet, this.pet.chatLog.slice(0, -1), text);
        } catch (e) { /* fall through */ }
        this.chatPending = false;

        let hint = null;
        if (!reply) {
            if (this.pet.isSleeping) {
                reply = 'zzz... zzz...';
            } else if (petBrain.status === 'blocked') {
                reply = '*muffled beeping through a locked door* (Ollama is running but won\'t talk to this site!)';
                hint = petBrain.hint();
            } else if (petBrain.status === 'hosted') {
                reply = '*beeping from behind two locked doors* (your browser and Ollama both need to allow this site!)';
                hint = petBrain.hint();
            } else if (petBrain.status === 'nomodels') {
                reply = '*beeping in a language with no words yet*';
                hint = petBrain.hint();
            } else {
                reply = '*confused happy beeping* (start Ollama and I can really talk!)';
                hint = petBrain.hint();
            }
        }

        this.pet.chatLog.push({ who: 'pet', text: reply });
        this.pet.chatLog = this.pet.chatLog.slice(-12);
        this.pet.stats.happiness = Math.min(100, this.pet.stats.happiness + 2);
        if (!this.pet.dailyFlags.social) {
            this.pet.dailyFlags.social = true;
            this.addJournalEntry('We had a nice chat today. I like talking to you.');
            this.checkDailyChest();
        }
        this.recordCareAction();
        this.renderChat();

        // Actionable setup help, shown once per failure as a system note (not saved)
        if (hint) {
            const note = document.createElement('div');
            note.className = 'chat-msg system';
            note.textContent = hint;
            this.dom.chatLog.appendChild(note);
            this.dom.chatLog.scrollTop = this.dom.chatLog.scrollHeight;
        }

        this.updateStatsDisplay();
        this.saveGame(false);
    }

    // --- Dailies ---

    checkDailyChest() {
        const f = this.pet.dailyFlags;
        if (f.chest) return;
        if (f.breakfast && f.played && f.social) {
            f.chest = true;
            this.pet.coins += 10;
            beeper.win();
            this.showMessage('DAILIES DONE! +10 COINS');
            this.addJournalEntry('All three daily good deeds done. My human is the best.');
            this.updateStatsDisplay();
        }
    }

    // --- Share card ---

    async downloadShareCard() {
        try { await document.fonts.load('10px "Press Start 2P"'); } catch (e) { /* fallback font */ }

        const canvas = document.createElement('canvas');
        canvas.width = 640; canvas.height = 400;
        const ctx = canvas.getContext('2d');

        // Device-red backdrop with border
        ctx.fillStyle = '#ff6b6b';
        ctx.fillRect(0, 0, 640, 400);
        ctx.strokeStyle = '#c92a2a'; ctx.lineWidth = 12;
        ctx.strokeRect(6, 6, 628, 388);

        // LCD panel on the left with current sprite
        ctx.fillStyle = '#4a4a4a';
        ctx.fillRect(40, 80, 230, 230);
        ctx.fillStyle = '#9ea784';
        ctx.fillRect(52, 92, 206, 206);
        const baseKey = (this.pet.stage === 'adult' && this.pet.variant) ? `adult_${this.pet.variant}` : this.pet.stage;
        const sprite = SPRITES[`${baseKey}_1`] || SPRITES[baseKey] || SPRITES.egg;
        ctx.fillStyle = '#222';
        const px = 12, ox = 52 + (206 - 16 * px) / 2, oy = 92 + (206 - 16 * px) / 2;
        for (let y = 0; y < sprite.length; y++)
            for (let x = 0; x < sprite[y].length; x++)
                if (sprite[y][x]) ctx.fillRect(ox + x * px, oy + y * px, px - 1, px - 1);

        // Text block
        ctx.fillStyle = '#fff';
        ctx.font = '22px "Press Start 2P", monospace';
        ctx.fillText('TAMAGOTCHI III', 300, 70);
        ctx.font = '26px "Press Start 2P", monospace';
        ctx.fillStyle = '#fff9c4';
        ctx.fillText(this.pet.name.toUpperCase(), 300, 140);
        ctx.font = '13px "Press Start 2P", monospace';
        ctx.fillStyle = '#fff';
        const info = this.pet.variant && VARIANT_INFO[this.pet.variant];
        const lines = [
            info ? `${info.emoji} ${info.title}` : `STAGE: ${this.pet.stage.toUpperCase()}`,
            `AGE: ${this.pet.day} DAY(S)`,
            `STREAK: ${this.pet.streak} 🔥`,
            `GEN: ${this.pet.generation || 1}`,
            `COINS: ${this.pet.coins}`
        ];
        lines.forEach((l, i) => ctx.fillText(l, 300, 190 + i * 34));
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.fillStyle = '#ffe3e3';
        ctx.fillText('raise yours: sunkencity999.github.io/tamagotchiii', 40, 370);

        const a = document.createElement('a');
        a.download = `${this.pet.name}-tamagotchiii.png`;
        a.href = canvas.toDataURL('image/png');
        a.click();
        this.showMessage('CARD SAVED!');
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

        // Away on an adventure: wandering footprints instead of a pet
        if (this.pet.adventure) {
            const f = this.animationFrame;
            for (let i = 0; i < 5; i++) {
                const x = ((f * 2 + i * 6) % 34) - 2;
                const y = 7 + ((i + f) % 2) * 2;
                this.setPixel(x, y, 1);
                this.setPixel(x + 1, y + 1, 1);
            }
            const minsLeft = Math.max(0, Math.ceil((this.pet.adventure.endsAt - Date.now()) / 60000));
            if (f % 8 === 0) this.dom.petMessage.textContent = `ON A TREK... ~${minsLeft}M`;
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

        // Sick marker (blinking pill-cross) top-right
        if (this.pet.isSick && this.animationFrame % 2 === 0) {
            this.drawSprite(SPRITES.sick, 26, 1);
        }

        // Night sky stars (when asleep at night)
        if (this.isNight() && this.pet.isSleeping) {
            if (this.animationFrame % 2 === 0) { this.setPixel(2, 1, 1); this.setPixel(29, 2, 1); }
            else { this.setPixel(5, 2, 1); this.setPixel(26, 1, 1); }
        }

        this.drawSeasonal();

        // Event animations (visitor walks by, shooting star)
        if (this.eventAnim) this.drawEventAnim();
    }

    // Real-calendar decorations: the world outside leaks onto the LCD
    drawSeasonal() {
        const now = new Date();
        const month = now.getMonth(); // 0-based
        const f = this.animationFrame;

        if (month === 9) { // October: pumpkin
            this.drawSprite(SPRITES.pumpkin, 25, 10);
        } else if (month === 11) { // December: tree + falling snow
            this.drawSprite(SPRITES.tree, 25, 7);
            for (let i = 0; i < 4; i++) {
                const x = (i * 9 + f * (i + 1)) % this.width;
                const y = (f * (i + 2) + i * 5) % this.height;
                this.setPixel(x, y, 1);
            }
        } else if (month === 1 && now.getDate() === 14) { // Valentine's
            if (f % 2 === 0) this.drawSprite(SPRITES.heart, 25, 2);
        } else if (month === 0 && now.getDate() === 1) { // New Year fireworks
            const cx = 5 + (f % 3) * 10, cy = 2 + (f % 2) * 2;
            this.setPixel(cx, cy, 1); this.setPixel(cx - 2, cy - 1, 1);
            this.setPixel(cx + 2, cy - 1, 1); this.setPixel(cx, cy - 2, 1);
        }

        // Birthday: cake on each yearly anniversary of hatching
        const born = new Date(this.pet.bornTime);
        if (this.pet.day > 300 && born.getMonth() === month && born.getDate() === now.getDate()) {
            this.drawSprite(SPRITES.cake, 1, 9);
            if (!this.pet.dailyFlags.birthdayShown) {
                this.pet.dailyFlags.birthdayShown = true;
                beeper.evolve();
                this.speak('today is your birthday, another whole year alive', 'IT\'S MY BIRTHDAY!!');
            }
        }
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

            let lineageHtml = '';
            if ((this.pet.generation || 1) > 1 && this.pet.lineage && this.pet.lineage.length) {
                const chain = this.pet.lineage.map(a => {
                    const ai = a.variant && VARIANT_INFO[a.variant];
                    return `${a.name}${ai ? ' ' + ai.emoji : ''}`;
                }).join(' → ');
                lineageHtml = `<div class="memorial-entry" style="background:#f5edd6; padding:10px;">
                    <div class="memorial-name">🧬 GENERATION ${this.pet.generation}</div>
                    <div class="memorial-detail">${chain} → <strong>${this.pet.name}</strong></div>
                </div>`;
            }

            if (graveyard.length === 0 && !lineageHtml) {
                this.dom.journalContent.innerHTML = '<p style="text-align:center; margin-top: 40px;">🌱<br><br>No pets have passed on yet.<br>May it stay that way.</p>';
                return;
            }
            this.dom.journalContent.innerHTML = lineageHtml + graveyard.map(g => {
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
                <p><strong>A (FEED):</strong> Free food (+1 weight). Morning feeds earn a breakfast bonus.</p>
                <p><strong>B (PLAY):</strong> PIXEL DODGE or SIMON BEEPS. Score = coins, and playing burns weight.</p>
                <p><strong>C (CLEAN):</strong> Clean poop. Keeps pet healthy.</p>
                <p><strong>D (SLEEP):</strong> Toggle sleep. Pets self-sleep at night.</p>
                <p><strong>$ (SHOP):</strong> Food, toys, decor — and MEDICINE for sickness.</p>
                <p><strong>T (TALK):</strong> Chat with your pet (needs Ollama for real replies).</p>
                <p><strong>V (TREK):</strong> Send it adventuring for 30-90 min. It returns with coins & stories.</p>
                <p><strong>🔔 (ALERT):</strong> Browser notifications when it needs you.</p>
                <p><strong>Keys:</strong> a/b/c/d/s/t/v/g(shop)/j(journal)/m(mute)</p>
                <br>
                <p><strong>Dailies:</strong> Breakfast 🍳 + a game 🕹️ + a chat 🤗 = bonus chest every day.</p>
                <p><strong>Sickness:</strong> Low health, filth, or heavy weight can make your pet ill — cure it fast, or it counts against you.</p>
                <p><strong>How you raise them changes what they become.</strong> Care mistakes, weight, play, and streaks all steer evolution. Five final forms exist. One is secret. Heritage matters: a child walks its parent's path more easily.</p>
                ${info ? `<p style="margin-top:8px;">Current form: ${info.emoji} <strong>${info.title}</strong> — ${info.desc}</p>` : ''}
                <p style="margin-top:8px;"><strong>Care record:</strong> ${this.pet.careMistakes || 0} mistake(s) · weight ${this.pet.weight} · generation ${this.pet.generation || 1}</p>
                <br>
                <p><strong>Local AI:</strong> If Ollama is running, your pet speaks with its own mind. Start the bridge server (<code>node server.js</code>) for best results.</p>
                <br>
                <p style="text-align: center; margin-top: 20px;">
                    <button id="shareCardBtn" style="background: #7048e8; color: white; padding: 10px; border: 2px solid #5f3dc4; font-family: inherit; cursor: pointer;">📸 SHARE CARD</button>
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
        this.dom.weightValue.textContent = this.pet.weight;

        let cond = 'OK 🙂', condColor = '#333';
        if (!this.pet.isAlive) { cond = 'R.I.P. 🪦'; condColor = '#888'; }
        else if (this.pet.adventure) { cond = 'AWAY ⛺'; condColor = '#7048e8'; }
        else if (this.pet.isSick) { cond = 'SICK 🤒'; condColor = '#c00'; }
        else if (this.pet.isSleeping) { cond = 'ASLEEP 💤'; condColor = '#4682b4'; }
        this.dom.condValue.textContent = cond;
        this.dom.condValue.style.color = condColor;

        const f = this.pet.dailyFlags;
        this.dom.dailiesValue.textContent =
            `🍳${f.breakfast ? '✓' : '✗'} 🕹️${f.played ? '✓' : '✗'} 🤗${f.social ? '✓' : '✗'}${f.chest ? ' 🎁' : ''}`;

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
            if (p.dailyFlags.played === undefined) { p.dailyFlags.played = false; p.dailyFlags.social = false; p.dailyFlags.chest = false; }
            if (p.variant === undefined) p.variant = null;
            if (p.digesting == null) p.digesting = 0;
            if (p.weight == null) p.weight = 10;
            if (p.isSick == null) { p.isSick = false; p.sickSince = 0; }
            if (p.careMistakes == null) p.careMistakes = 0;
            if (p.adventure === undefined) p.adventure = null;
            if (!p.chatLog) p.chatLog = [];
            if (p.generation == null) p.generation = 1;
            if (p.heritage === undefined) p.heritage = null;
            if (!p.lineage) p.lineage = [];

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
