// NEO fork — the AI Dictionary forms request (adr-027)
//
// A stub loopback server stands in for the local model; no request leaves it.

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');

const service = require('../neo-ext/ai-dictionary-main.js');

function stub(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, base: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

function room(endpoint, overrides = {}) {
  const logs = [];
  const deps = {
    readSettings: () => ({ rephrase: { endpoint, model: 'qwen3.5-4b' } }),
    readSecret: () => 'key',
    logError: (kind, err) => logs.push(kind + ':' + (err && err.message)),
    lookup: async () => [{ address: '127.0.0.1', family: 4 }],
    timeoutMs: 2000,
    ...overrides
  };
  service.create(deps);
  return { logs };
}

const FORMS = [
  '{"word":"fall","label":"base","pos":"verb","example":"Leaves fall in October."}',
  '{"word":"fell","label":"past","pos":"verb","example":"She fell on the ice."}'
].join('\n');

async function withServer(handler, fn) {
  const { server, base } = await stub(handler);
  try { return await fn(base); } finally { server.close(); }
}

test('ai-dictionary forms: one request carries the word, pos, and definition only', async () => {
  let body = null;
  await withServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      body = JSON.parse(raw);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: FORMS } }] }));
    });
  }, async (base) => {
    room(base + '/v1');
    const started = await service.start();
    assert.equal(started.ok, true);
    const res = await service.run({
      session: started.session,
      kind: 'forms',
      word: 'fell',
      pos: ['verb'],
      definition: 'To drop down.'
    });
    assert.equal(res.ok, true);
    assert.deepEqual(res.forms.map((form) => form.word), ['fall', 'fell']);
    const user = body.messages.find((m) => m.role === 'user').content;
    assert.match(user, /<word>\nfell\n<\/word>/);
    assert.match(user, /<pos>\nverb\n<\/pos>/);
    assert.match(user, /<definition>\nTo drop down\.\n<\/definition>/);
    assert.equal(user.includes('<context>'), false);
    assert.equal(body.max_tokens, 1000);
  });
});

test('ai-dictionary forms: NONE means no further forms', async () => {
  await withServer((req, res) => {
    req.on('data', () => {});
    req.on('end', () => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: 'NONE' } }] }));
    });
  }, async (base) => {
    room(base + '/v1');
    const started = await service.start();
    const res = await service.run({ session: started.session, kind: 'forms', word: 'however', pos: ['adverb'], definition: 'In whatever way.' });
    assert.deepEqual(res, { ok: true, none: true, forms: [] });
  });
});

test('ai-dictionary forms: the refusals send no request', async () => {
  let hits = 0;
  await withServer((req, res) => {
    hits += 1;
    req.on('data', () => {});
    req.on('end', () => { res.writeHead(200); res.end('{}'); });
  }, async (base) => {
    room(base + '/v1');
    const started = await service.start();
    const cases = [
      [{ word: '', pos: ['verb'], definition: 'x' }, 'empty'],
      [{ word: 'x'.repeat(41), pos: ['verb'], definition: 'x' }, 'limits'],
      [{ word: 'will fall', pos: ['verb'], definition: 'x' }, 'limits'],
      [{ word: 'fall', pos: [], definition: 'x' }, 'limits'],
      [{ word: 'fall', pos: ['verb'], definition: 'x'.repeat(401) }, 'limits']
    ];
    for (const [payload, reason] of cases) {
      const res = await service.run({ session: started.session, kind: 'forms', ...payload });
      assert.equal(res.ok, false, JSON.stringify(payload));
      assert.equal(res.reason, reason, JSON.stringify(payload));
    }
    assert.equal(hits, 0);
  });
});

test('ai-dictionary forms: an unreadable answer retries once, then fails', async () => {
  let hits = 0;
  await withServer((req, res) => {
    hits += 1;
    req.on('data', () => {});
    req.on('end', () => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: 'The past is fell.' } }] }));
    });
  }, async (base) => {
    room(base + '/v1');
    const started = await service.start();
    const res = await service.run({ session: started.session, kind: 'forms', word: 'fall', pos: ['verb'], definition: 'To drop.' });
    assert.deepEqual(res, { ok: false, reason: 'unreadable' });
    assert.equal(hits, 2);
  });
});

test('ai-dictionary forms: failures log a fixed reason and never the payload', async () => {
  await withServer((req, res) => {
    req.on('data', () => {});
    req.on('end', () => { res.writeHead(500); res.end('{}'); });
  }, async (base) => {
    const r = room(base + '/v1');
    const started = await service.start();
    await service.run({ session: started.session, kind: 'forms', word: 'secretword', pos: ['verb'], definition: 'secretdefinition' });
    assert.equal(r.logs.some((line) => line.includes('secretword') || line.includes('secretdefinition')), false);
  });
});
