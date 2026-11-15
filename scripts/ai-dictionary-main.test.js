// NEO fork — the AI Dictionary service (adr-020)
//
// Settings, a 15-minute window, one request per attempt, and a parsed answer.
// A stub server stands in for the local model; no request leaves 127.0.0.1.

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');

const service = require('../neo-ext/ai-dictionary-main.js');

const at = 1_700_000_000_000;

function stub(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, base: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

function room(endpoint, overrides = {}) {
  let stored = { rephrase: { endpoint, model: 'qwen3.5-4b' } };
  let clock = at;
  const secrets = {};
  const logs = [];
  const deps = {
    readSettings: () => stored,
    writeSettings: (value) => { stored = value; },
    readSecret: (name) => secrets[name] || '',
    logError: (kind, err) => logs.push(kind + ':' + (err && err.message)),
    lookup: async () => [{ address: '127.0.0.1', family: 4 }],
    timeoutMs: 2000,
    now: () => clock,
    ...overrides
  };
  service.create(deps);
  return {
    deps,
    logs,
    stored: () => stored,
    setStored: (value) => { stored = value; },
    setSecret: (name, value) => { secrets[name] = value; },
    secrets,
    advance: (ms) => { clock += ms; }
  };
}

test('ai-dictionary-main: start snapshots endpoint, model, and prompt but not the key', async () => {
  const { server, base } = await stub((req, res) => { res.writeHead(200); res.end('{}'); });
  try {
    const r = room(base + '/v1');
    r.setStored({
      dictionary: { prompt: 'Custom dictionary prompt.' },
      rephrase: { endpoint: base + '/v1', model: 'qwen3.5-4b' }
    });
    const started = await service.start();
    assert.equal(started.ok, true);
    assert.match(started.session, /^dictionary-/);
    const session = service.sessions.get(started.session);
    assert.equal(session.endpoint, base + '/v1');
    assert.equal(session.model, 'qwen3.5-4b');
    assert.equal(session.system, 'Custom dictionary prompt.');
    assert.equal('key' in session, false);
    assert.equal('secret' in session, false);
  } finally { server.close(); }
});

test('ai-dictionary-main: an empty dictionary block follows the grammar model', async () => {
  const { server, base } = await stub((req, res) => { res.writeHead(200); res.end('{}'); });
  try {
    const r = room(base + '/v1');
    r.setStored({
      dictionary: { endpoint: '', model: '' },
      grammar: { endpoint: base + '/other', model: 'grammar-model' },
      rephrase: { endpoint: base + '/v1', model: 'rewrite-model' }
    });
    const started = await service.start();
    const session = service.sessions.get(started.session);
    assert.equal(session.endpoint, base + '/other');
    assert.equal(session.model, 'grammar-model');
  } finally { server.close(); }
});

test('ai-dictionary-main: the key chain is dictionary, grammar, rewrite, and a cleared key stops it', async () => {
  const seen = [];
  const { server, base } = await stub((req, res) => {
    seen.push(req.headers.authorization || '');
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: 'NONE' } }] }));
    });
  });
  try {
    const r = room(base + '/v1');
    r.setStored({ rephrase: { endpoint: base + '/v1', model: 'm' } });
    r.setSecret('dictionary-key', 'dictionary-secret');
    r.setSecret('grammar-key', 'grammar-secret');
    r.setSecret('rephrase-key', 'rewrite-secret');
    let started = await service.start();
    await service.run({ session: started.session, word: 'x', context: 'x' });
    assert.equal(seen.at(-1), 'Bearer dictionary-secret');

    r.secrets['dictionary-key'] = '';
    started = await service.start();
    await service.run({ session: started.session, word: 'x', context: 'x' });
    assert.equal(seen.at(-1), 'Bearer grammar-secret');

    r.secrets['grammar-key'] = '';
    started = await service.start();
    await service.run({ session: started.session, word: 'x', context: 'x' });
    assert.equal(seen.at(-1), 'Bearer rewrite-secret');

    r.setStored({ dictionary: { keyCleared: true }, rephrase: { endpoint: base + '/v1', model: 'm' } });
    started = await service.start();
    await service.run({ session: started.session, word: 'x', context: 'x' });
    assert.equal(seen.at(-1), '');
  } finally { server.close(); }
});

test('ai-dictionary-main: one request carries the context and returns parsed candidates', async () => {
  let seen = null;
  const { server, base } = await stub((req, res) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      seen = JSON.parse(body);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        choices: [{
          message: {
            content: '{"word":"receive","pos":"verb","definition":"To take.","synonyms":["accept"]}\n'
              + '{"word":"receive","pos":"verb","definition":"To welcome."}\n'
              + '{"word":"relieve","pos":"verb","definition":"To ease."}'
          }
        }]
      }));
    });
  });
  try {
    const r = room(base + '/v1');
    r.setStored({ dictionary: { prompt: 'Use the novel voice.' }, rephrase: { endpoint: base + '/v1', model: 'm' } });
    const started = await service.start();
    const out = await service.run({
      session: started.session, word: 'recieve', context: 'She did not recieve it.',
      before: 'The post was late.', after: 'He waited.'
    });
    assert.equal(out.ok, true);
    assert.equal(out.none, false);
    assert.deepEqual(out.candidates.map((candidate) => candidate.word), ['receive', 'relieve']);
    assert.equal(seen.model, 'm');
    assert.equal(seen.temperature, 0);
    assert.equal(seen.max_tokens, 1200);
    assert.equal(seen.stream, false);
    assert.equal(seen.messages[0].content, 'Use the novel voice.');
    assert.match(seen.messages[1].content, /<word>\nrecieve\n<\/word>/);
    assert.match(seen.messages[1].content, /<context>\nShe did not recieve it\.\n<\/context>/);
    assert.match(seen.messages[1].content, /<before>\nThe post was late\.\n<\/before>/);
    assert.match(seen.messages[1].content, /<after>\nHe waited\.\n<\/after>/);
    assert.equal(r.logs.some((line) => line.includes('recieve')), false);
  } finally { server.close(); }
});

test('ai-dictionary-main: an unreadable answer is retried once, then fails with its reason', async () => {
  let mode = 'retry';
  let hits = 0;
  const { server, base } = await stub((req, res) => {
    hits += 1;
    req.on('data', () => {});
    req.on('end', () => {
      const prose = mode === 'prose' || hits === 1;
      const content = prose ? 'No problems found.' : '{"word":"receive","pos":"verb","definition":"To take."}';
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content } }] }));
    });
  });
  try {
    room(base + '/v1');
    let started = await service.start();
    let out = await service.run({ session: started.session, word: 'recieve', context: 'recieve this.' });
    assert.equal(out.ok, true);
    assert.equal(hits, 2);

    mode = 'prose';
    hits = 0;
    started = await service.start();
    out = await service.run({ session: started.session, word: 'recieve', context: 'recieve this.' });
    assert.deepEqual(out, { ok: false, reason: 'unreadable' });
    assert.equal(hits, 2);
  } finally { server.close(); }
});

test('ai-dictionary-main: NONE is valid and makes one request', async () => {
  let hits = 0;
  const { server, base } = await stub((req, res) => {
    hits += 1;
    req.on('data', () => {});
    req.on('end', () => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: 'NONE' } }] }));
    });
  });
  try {
    room(base + '/v1');
    const started = await service.start();
    const out = await service.run({ session: started.session, word: 'xyzzy', context: 'xyzzy here.' });
    assert.deepEqual(out, { ok: true, none: true, candidates: [] });
    assert.equal(hits, 1);
  } finally { server.close(); }
});

test('ai-dictionary-main: a remote endpoint is refused and no request is made', async () => {
  room('https://api.example.com/v1');
  const started = await service.start();
  assert.deepEqual(started, { ok: false, reason: 'host' });
});

test('ai-dictionary-main: empty or over-cap input makes no request', async () => {
  room('http://127.0.0.1:8080/v1');
  const started = await service.start();
  assert.equal((await service.run({ session: started.session, word: '', context: 'x' })).reason, 'empty');
  assert.equal((await service.run({ session: started.session, word: 'x', context: '' })).reason, 'empty');
  assert.equal((await service.run({ session: started.session, word: 'x'.repeat(200), context: 'x' })).reason, 'limits');
  assert.equal((await service.run({ session: started.session, word: 'x', context: 'c'.repeat(1300) })).reason, 'limits');
});

test('ai-dictionary-main: end releases the window and refuses a later run', async () => {
  room('http://127.0.0.1:8080/v1');
  const started = await service.start();
  assert.deepEqual(service.end({ session: started.session }), { ok: true });
  assert.equal(service.sessions.has(started.session), false);
  assert.deepEqual(await service.run({ session: started.session, word: 'x', context: 'x' }), { ok: false, reason: 'session' });
});

test('ai-dictionary-main: settings validation and saving keep the other blocks', async () => {
  const r = room('http://127.0.0.1:8080/v1');
  assert.equal((await service.validateSettings({ endpoint: 'https://api.example.com/v1' })).reason, 'host');
  assert.equal((await service.validateSettings({ endpoint: 'x'.repeat(250) })).reason, 'limits');
  const checked = await service.validateSettings({ endpoint: '', model: '', prompt: 'p', keyCleared: true });
  assert.equal(checked.ok, true);
  assert.deepEqual(checked.settings, { endpoint: '', model: '', prompt: 'p', keyCleared: true });
  const saved = await service.saveSettings({ endpoint: '', model: '', prompt: 'p' });
  assert.equal(saved.ok, true);
  assert.equal(r.stored().rephrase.model, 'qwen3.5-4b');
  assert.equal(r.stored().dictionary.prompt, 'p');
});

test('ai-dictionary-main: a broken settings.json refuses the save', async () => {
  const r = room('http://127.0.0.1:8080/v1', { settingsBroken: () => true });
  const saved = await service.saveSettings({ model: 'other-model' });
  assert.equal(saved.ok, false);
  assert.equal(saved.reason, 'save');
  assert.equal(r.stored().dictionary, undefined);
});

test('ai-dictionary-main: Test connection sends the stored key only to the stored endpoint', async () => {
  const seen = [];
  const { server, base } = await stub((req, res) => {
    seen.push({ url: req.url, auth: req.headers.authorization || '' });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end('{"data":[]}');
  });
  try {
    const r = room(base + '/v1');
    r.setSecret('dictionary-key', 'stored-secret');
    const ok = await service.testConnection({});
    assert.equal(ok.ok, true);
    assert.equal(seen.at(-1).auth, 'Bearer stored-secret');

    const typed = await service.testConnection({ endpoint: base + '/other', key: 'typed-secret' });
    assert.equal(typed.ok, true);
    assert.equal(seen.at(-1).url, '/other/models');
    assert.equal(seen.at(-1).auth, 'Bearer typed-secret');

    const unknown = await service.testConnection({ endpoint: base + '/third' });
    assert.equal(unknown.ok, true);
    assert.equal(seen.at(-1).url, '/third/models');
    assert.equal(seen.at(-1).auth, '', 'a stored key never follows a different endpoint');

    const padded = await service.testConnection({ endpoint: base + '/v1/' });
    assert.equal(padded.ok, true);
    assert.equal(seen.at(-1).auth, 'Bearer stored-secret', 'a trailing slash is the same endpoint');
  } finally { server.close(); }
});

test('ai-dictionary-main: the service exposes one stable menu item', () => {
  const item = service.menuItem('recieve', (text) => text);
  assert.deepEqual(item, { label: 'AI Dictionary…', action: 'ai-dictionary-open' });
  assert.equal(service.menuItem('', (text) => text), null);
});

test('ai-dictionary-main: init registers every IPC handler', () => {
  const handlers = new Map();
  const ipcMain = { handle: (channel, fn) => handlers.set(channel, fn) };
  service.init({
    readSettings: () => ({}),
    writeSettings: () => {},
    readSecret: () => '',
    logError: () => {}
  }, ipcMain);
  assert.deepEqual([...handlers.keys()].sort(), [
    'neo-ext:ai-dictionary-end',
    'neo-ext:ai-dictionary-run',
    'neo-ext:ai-dictionary-start',
    'neo-ext:get-ai-dictionary-settings',
    'neo-ext:save-ai-dictionary-settings',
    'neo-ext:test-ai-dictionary',
    'neo-ext:validate-ai-dictionary-settings'
  ]);
});

test('ai-dictionary-main: getSettings refuses to present a broken settings file', () => {
  room('http://127.0.0.1:8080/v1', { settingsBroken: () => true });
  const settings = service.getSettings();
  assert.equal(settings.ok, false);
  assert.equal(settings.reason, 'save');
});

test('ai-dictionary-main: Test connection refuses an over-cap endpoint or key', async () => {
  room('http://127.0.0.1:8080/v1');
  assert.equal((await service.testConnection({ endpoint: 'x'.repeat(250) })).reason, 'limits');
  assert.equal((await service.testConnection({ key: 'k'.repeat(4097) })).reason, 'limits');
});

test('ai-dictionary-main: a checker that throws refuses settings writes', async () => {
  room('http://127.0.0.1:8080/v1', { settingsBroken: () => { throw new Error('cannot read'); } });
  assert.equal(service.getSettings().ok, false);
  assert.equal((await service.saveSettings({ model: 'other' })).ok, false);
});

test('ai-dictionary-main: an unreadable settings reader refuses settings access', async () => {
  room('http://127.0.0.1:8080/v1', { readSettings: () => { throw new Error('unreadable'); } });
  assert.equal(service.getSettings().ok, false);
  assert.equal((await service.saveSettings({ model: 'other' })).ok, false);
});

test('ai-dictionary-main: an empty reply is retried once', async () => {
  let hits = 0;
  const { server, base } = await stub((req, res) => {
    hits += 1;
    req.on('data', () => {});
    req.on('end', () => {
      const content = hits === 1 ? '' : '{"word":"receive","pos":"verb","definition":"To take."}';
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content } }] }));
    });
  });
  try {
    room(base + '/v1');
    const started = await service.start();
    const out = await service.run({ session: started.session, word: 'recieve', context: 'recieve this.' });
    assert.equal(out.ok, true);
    assert.equal(hits, 2);
  } finally { server.close(); }
});

test('ai-dictionary-main: an expired session is refused and its controller is dropped', async () => {
  const r = room('http://127.0.0.1:8080/v1');
  const started = await service.start();
  r.advance(service.SESSION_TTL + 1);
  const out = await service.run({ session: started.session, word: 'x', context: 'x' });
  assert.deepEqual(out, { ok: false, reason: 'session' });
  assert.equal(service.sessions.has(started.session), false);
});

test('ai-dictionary-main: a cleared key still uses its own stored secret', async () => {
  const seen = [];
  const { server, base } = await stub((req, res) => {
    seen.push(req.headers.authorization || '');
    req.on('data', () => {});
    req.on('end', () => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: 'NONE' } }] }));
    });
  });
  try {
    const r = room(base + '/v1');
    r.setStored({ dictionary: { keyCleared: true }, rephrase: { endpoint: base + '/v1', model: 'm' } });
    r.setSecret('dictionary-key', 'own-secret');
    r.setSecret('grammar-key', 'grammar-secret');
    const started = await service.start();
    await service.run({ session: started.session, word: 'x', context: 'x' });
    assert.equal(seen.at(-1), 'Bearer own-secret');
  } finally { server.close(); }
});

test('ai-dictionary-main: a selection longer than a candidate cap is a limits error', async () => {
  room('http://127.0.0.1:8080/v1');
  const started = await service.start();
  const out = await service.run({ session: started.session, word: 'a'.repeat(41), context: 'a'.repeat(41) + ' here' });
  assert.deepEqual(out, { ok: false, reason: 'limits' });
});
