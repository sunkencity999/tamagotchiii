#!/usr/bin/env node
// Tamagotchi III - Bridge Server (zero dependencies)
//
// Optional but recommended. Run: node server.js
// Provides:
//   - Static hosting at http://localhost:3111 (avoids file:// limitations)
//   - /api/ollama/* -> proxy to local Ollama (dodges CORS for the pet brain)
//   - /api/state    -> pet state bridge (browser pushes, MCP server reads)
//   - /api/commands -> remote-care command queue (MCP pushes, browser drains)

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3111;
const OLLAMA = process.env.OLLAMA_HOST || 'http://localhost:11434';
const STATE_FILE = path.join(__dirname, 'pet-state.json');

let commandQueue = [];

const MIME = {
    '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
    '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
    '.png': 'image/png', '.ico': 'image/x-icon'
};

function json(res, code, data) {
    res.writeHead(code, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
}

function readBody(req) {
    return new Promise((resolve, reject) => {
        let body = '';
        req.on('data', c => { body += c; if (body.length > 1e6) req.destroy(); });
        req.on('end', () => resolve(body));
        req.on('error', reject);
    });
}

function proxyToOllama(req, res, urlPath) {
    const target = new URL(OLLAMA + urlPath);
    const opts = {
        hostname: target.hostname,
        port: target.port,
        path: target.pathname,
        method: req.method,
        headers: { 'Content-Type': 'application/json' }
    };
    const upstream = http.request(opts, (up) => {
        res.writeHead(up.statusCode, { 'Content-Type': up.headers['content-type'] || 'application/json' });
        up.pipe(res);
    });
    upstream.on('error', () => json(res, 502, { error: 'Ollama not reachable at ' + OLLAMA }));
    req.pipe(upstream);
}

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const p = url.pathname;

    // --- API ---
    if (p === '/api/ping') return json(res, 200, { ok: true, service: 'tamagotchiii-bridge' });

    if (p.startsWith('/api/ollama/')) return proxyToOllama(req, res, p.replace('/api/ollama', ''));

    if (p === '/api/state') {
        if (req.method === 'POST') {
            try {
                const body = await readBody(req);
                JSON.parse(body); // validate
                fs.writeFileSync(STATE_FILE, body);
                return json(res, 200, { ok: true });
            } catch (e) {
                return json(res, 400, { error: 'invalid JSON' });
            }
        }
        // GET — used by the MCP server
        try {
            const data = fs.readFileSync(STATE_FILE, 'utf8');
            res.writeHead(200, { 'Content-Type': 'application/json' });
            return res.end(data);
        } catch (e) {
            return json(res, 404, { error: 'no pet state yet — is the game open in a browser?' });
        }
    }

    if (p === '/api/commands') {
        if (req.method === 'POST') {
            // MCP server enqueues a command
            try {
                const cmd = JSON.parse(await readBody(req));
                if (!['feed', 'clean', 'play', 'say'].includes(cmd.type)) {
                    return json(res, 400, { error: 'unknown command type' });
                }
                if (commandQueue.length >= 20) return json(res, 429, { error: 'queue full' });
                commandQueue.push(cmd);
                return json(res, 200, { ok: true, queued: commandQueue.length });
            } catch (e) {
                return json(res, 400, { error: 'invalid JSON' });
            }
        }
        // GET — browser drains the queue
        const out = commandQueue;
        commandQueue = [];
        return json(res, 200, out);
    }

    // --- Static files ---
    let filePath = p === '/' ? '/index.html' : p;
    filePath = path.join(__dirname, path.normalize(filePath));
    if (!filePath.startsWith(__dirname)) return json(res, 403, { error: 'forbidden' });

    fs.readFile(filePath, (err, data) => {
        if (err) return json(res, 404, { error: 'not found' });
        res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
        res.end(data);
    });
});

server.listen(PORT, '127.0.0.1', () => {
    console.log(`Tamagotchi III bridge running:`);
    console.log(`  Game:   http://localhost:${PORT}`);
    console.log(`  Ollama: proxying to ${OLLAMA}`);
    console.log(`  State:  ${STATE_FILE}`);
});
