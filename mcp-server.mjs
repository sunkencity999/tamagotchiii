#!/usr/bin/env node
// Tamagotchi III - MCP Server (zero dependencies)
//
// Lets an AI assistant (Claude Code, Claude Desktop, etc.) check on and care
// for your pet. Speaks MCP over stdio (newline-delimited JSON-RPC 2.0).
//
// Requires the bridge to be running (node server.js) with the game open in a
// browser tab — the browser is where the pet actually lives.
//
// Register in Claude Code:
//   claude mcp add tamagotchi -- node /path/to/tamagotchiii/mcp-server.mjs

import { createInterface } from 'node:readline';

const BRIDGE = process.env.TAMAGOTCHI_BRIDGE || 'http://localhost:3111';

const TOOLS = [
    {
        name: 'pet_status',
        description: 'Get the current status of the Tamagotchi pet: name, life stage, form, stats (health/happiness/hunger/energy/cleanliness), age, coins, care streak, and whether it is sleeping or needs anything.',
        inputSchema: { type: 'object', properties: {}, additionalProperties: false }
    },
    {
        name: 'feed_pet',
        description: 'Feed the Tamagotchi pet remotely (+30 hunger). Fails gracefully if the pet is asleep or still an egg.',
        inputSchema: { type: 'object', properties: {}, additionalProperties: false }
    },
    {
        name: 'play_with_pet',
        description: 'Play with the Tamagotchi pet remotely (+15 happiness).',
        inputSchema: { type: 'object', properties: {}, additionalProperties: false }
    },
    {
        name: 'clean_pet',
        description: 'Clean up after the Tamagotchi pet remotely (removes poop, restores cleanliness).',
        inputSchema: { type: 'object', properties: {}, additionalProperties: false }
    },
    {
        name: 'send_message',
        description: 'Send a short message that scrolls across the pet\'s LCD screen and is recorded in its journal.',
        inputSchema: {
            type: 'object',
            properties: { text: { type: 'string', description: 'Message to display (max 120 chars)' } },
            required: ['text'],
            additionalProperties: false
        }
    },
    {
        name: 'get_pet_journal',
        description: 'Read the pet\'s recent journal/diary entries (its own words about its life).',
        inputSchema: {
            type: 'object',
            properties: { limit: { type: 'number', description: 'Max entries to return (default 10)' } },
            additionalProperties: false
        }
    }
];

async function bridgeGet(path) {
    const res = await fetch(`${BRIDGE}${path}`);
    if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`Bridge returned ${res.status}: ${body}`);
    }
    return res.json();
}

async function enqueue(cmd) {
    const res = await fetch(`${BRIDGE}/api/commands`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cmd)
    });
    if (!res.ok) throw new Error(`Bridge returned ${res.status}`);
    return res.json();
}

function describeStatus(state) {
    const p = state.pet;
    const s = p.stats;
    const staleness = Date.now() - (state.updatedAt || 0);
    const lines = [
        `${p.name} — stage: ${p.stage}${p.variant ? ` (form: ${p.variant})` : ''}, generation ${p.generation || 1}, day ${p.day}, ${p.isAlive ? 'alive' : 'DECEASED'}`,
        `Health ${Math.round(s.health)} | Happiness ${Math.round(s.happiness)} | Hunger ${Math.round(s.hunger)} | Energy ${Math.round(s.energy)} | Cleanliness ${Math.round(s.cleanliness)}`,
        `Sleeping: ${p.isSleeping ? 'yes' : 'no'} | Sick: ${p.isSick ? 'YES — needs medicine!' : 'no'} | Weight: ${p.weight ?? '?'} | Poops on floor: ${p.poopCount}`,
        `Coins: ${p.coins} | Care streak: ${p.streak} day(s) | Care mistakes: ${p.careMistakes || 0}`
    ];
    if (p.adventure) {
        const mins = Math.max(0, Math.ceil((p.adventure.endsAt - Date.now()) / 60000));
        lines.push(`Currently AWAY on an adventure — back in ~${mins} minute(s). Care commands will wait until it returns.`);
    }
    const needs = [];
    if (s.hunger < 30) needs.push('hungry — consider feed_pet');
    if (s.happiness < 30) needs.push('sad — consider play_with_pet');
    if (p.poopCount > 0) needs.push('messy — consider clean_pet');
    if (p.isSick) needs.push('sick — only the human can buy medicine, maybe send_message to remind them');
    if (needs.length) lines.push(`Needs: ${needs.join('; ')}`);
    if (staleness > 60000) {
        lines.push(`NOTE: state is ${Math.round(staleness / 60000)} min old — the game tab may be closed. Commands apply next time it opens.`);
    }
    return lines.join('\n');
}

async function callTool(name, args) {
    switch (name) {
        case 'pet_status': {
            const state = await bridgeGet('/api/state');
            return describeStatus(state);
        }
        case 'feed_pet':
            await enqueue({ type: 'feed' });
            return 'Feed command sent. The pet will be fed within a few seconds (if awake).';
        case 'play_with_pet':
            await enqueue({ type: 'play' });
            return 'Play command sent. +15 happiness incoming.';
        case 'clean_pet':
            await enqueue({ type: 'clean' });
            return 'Clean command sent. The room will be tidied within a few seconds.';
        case 'send_message': {
            const text = String(args?.text || '').slice(0, 120);
            if (!text) throw new Error('text is required');
            await enqueue({ type: 'say', text });
            return `Message queued for the LCD: "${text}"`;
        }
        case 'get_pet_journal': {
            const state = await bridgeGet('/api/state');
            const limit = Math.min(Math.max(1, args?.limit || 10), 50);
            const logs = (state.pet.journalLogs || []).slice(0, limit);
            if (!logs.length) return 'The journal is empty.';
            return logs.map(l => `[Day ${l.day ?? '?'} ${new Date(l.time).toLocaleString()}] ${l.msg}`).join('\n');
        }
        default:
            throw new Error(`Unknown tool: ${name}`);
    }
}

// --- MCP stdio plumbing (newline-delimited JSON-RPC 2.0) ---

function send(msg) {
    process.stdout.write(JSON.stringify(msg) + '\n');
}

const rl = createInterface({ input: process.stdin });
rl.on('line', async (line) => {
    line = line.trim();
    if (!line) return;
    let req;
    try { req = JSON.parse(line); } catch { return; }
    if (req.id === undefined) return; // notification — nothing to do

    try {
        if (req.method === 'initialize') {
            send({
                jsonrpc: '2.0', id: req.id,
                result: {
                    protocolVersion: req.params?.protocolVersion || '2024-11-05',
                    capabilities: { tools: {} },
                    serverInfo: { name: 'tamagotchiii', version: '1.0.0' }
                }
            });
        } else if (req.method === 'tools/list') {
            send({ jsonrpc: '2.0', id: req.id, result: { tools: TOOLS } });
        } else if (req.method === 'tools/call') {
            try {
                const text = await callTool(req.params.name, req.params.arguments || {});
                send({ jsonrpc: '2.0', id: req.id, result: { content: [{ type: 'text', text }] } });
            } catch (e) {
                send({
                    jsonrpc: '2.0', id: req.id,
                    result: { content: [{ type: 'text', text: `Error: ${e.message}. Is the bridge running (node server.js) with the game open in a browser?` }], isError: true }
                });
            }
        } else if (req.method === 'ping') {
            send({ jsonrpc: '2.0', id: req.id, result: {} });
        } else {
            send({ jsonrpc: '2.0', id: req.id, error: { code: -32601, message: `Method not found: ${req.method}` } });
        }
    } catch (e) {
        send({ jsonrpc: '2.0', id: req.id, error: { code: -32603, message: e.message } });
    }
});
