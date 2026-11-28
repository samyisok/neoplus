// NEO fork — the AI Dictionary tab in Settings (adr-020)
//
// AI Dictionary keeps its own endpoint, model, key, and prompt. An empty field
// falls back to AI Grammar (which already follows Rewrite), and an empty prompt
// keeps the prompt NEO ships.

'use strict';

(function () {
  const bridge = () => window.NeoForkNative || null;
  const reasons = window.NeoRephraseReasons;
  const config = window.NeoDictionaryConfig || null;
  const x = (s, vars) => (window.NeoExt && typeof window.NeoExt.x === 'function' ? window.NeoExt.x(s, vars) : s);

  function reasonText(reason) {
    return reasons && reasons.reasonText ? reasons.reasonText(reason, x) : x('That setting could not be saved.');
  }

  const compareForm = (text) => String(text === undefined || text === null ? '' : text).replace(/\r\n?/g, '\n').trim();

  function payload(values) {
    const prompt = String(values.dictionaryPrompt === undefined ? '' : values.dictionaryPrompt);
    const key = String(values.dictionaryKey || '').trim();
    // Replace… with an empty field clears a key that existed; when no key
    // existed there is nothing to clear and the fallback chain stays intact.
    const keyCleared = values.__keyTouched
      ? (!key && (!!values.__hasOwnKey || !!values.__keyCleared))
      : !!values.__keyCleared;
    return {
      // An empty field is stored empty, so the fallback to AI Grammar keeps
      // working after a save instead of being pinned to today's value.
      endpoint: String(values.dictionaryEndpoint || '').trim(),
      model: String(values.dictionaryModel || '').trim(),
      // An untouched default is stored as empty, so a later improvement to NEO's
      // prompt reaches this writer instead of being pinned by the save.
      prompt: compareForm(prompt) === compareForm(values.__dictionaryDefaultPrompt) ? '' : prompt,
      // A key cleared earlier stays cleared through an unrelated save; only a
      // typed key on this visit brings back the Grammar/Rewrite fallback chain.
      keyCleared
    };
  }

  function register() {
    if (!window.NeoSettings || typeof window.NeoSettings.registerGroup !== 'function') return;
    window.NeoSettings.registerGroup({
      id: 'ai-dictionary',
      tab: 'AI Dictionary',
      title: 'Looking up words with a local model',
      show: () => {
        try { return !!(window.NeoExtApi && window.NeoExtApi.moreFeatures()); } catch { return false; }
      },
      load: async () => {
        const api = bridge();
        if (!api || typeof api.getAiDictionarySettings !== 'function') {
          return { __loadNote: x('These settings could not be loaded; showing the defaults.') };
        }
        let res = null;
        try { res = await api.getAiDictionarySettings(); } catch { res = null; }
        if (res && res.ok === false) res = null;
        const stored = (res && res.stored) || {};
        const resolved = (res && res.settings) || (config ? config.defaultSettings() : {
          endpoint: 'http://127.0.0.1:8080/v1', model: 'qwen3.5-4b', prompt: ''
        });
        return {
          // The fields show what the file holds; the inherited value is the
          // placeholder, so an empty field keeps following AI Grammar.
          dictionaryEndpoint: stored.endpoint || '',
          dictionaryModel: stored.model || '',
          __inheritedEndpoint: resolved.endpoint || '',
          __inheritedModel: resolved.model || '',
          // The field shows the prompt in force, so the writer can edit it; the
          // default text is kept apart so an untouched field still follows NEO.
          dictionaryPrompt: stored.prompt || (res && res.defaultPrompt) || '',
          __dictionaryDefaultPrompt: (res && res.defaultPrompt) || '',
          dictionaryKey: '',
          __hasKey: !!(res && res.hasKey),
          __hasOwnKey: !!(res && res.hasOwnKey),
          __secure: res ? res.secureStorage !== false : true,
          __secretName: (res && res.secret) || (config ? config.SECRET : ''),
          __loadNote: res ? '' : x('These settings could not be loaded; showing the defaults.'),
          __keyCleared: !!stored.keyCleared,
          __keyTouched: false
        };
      },
      controls: (info, values) => [
        ...(values.__loadNote ? [{ type: 'note', text: values.__loadNote }] : []),
        { type: 'note', text: x('AI Dictionary asks this model for the closest words and their senses. An empty endpoint or model follows AI Grammar.') },
        { key: 'dictionaryEndpoint', type: 'text', label: 'Endpoint', placeholder: values.__inheritedEndpoint || '' },
        { key: 'dictionaryModel', type: 'text', label: 'Model', placeholder: values.__inheritedModel || '' },
        { key: 'dictionaryKey', type: 'secret', label: 'API key' },
        { type: 'note', text: x('Leave the prompt empty to use the prompt that ships with NEO. A key typed here is used only by AI Dictionary.') },
        {
          key: 'dictionaryPrompt', type: 'textarea', label: 'Prompt', rows: 10,
          reset: 'Restore default prompt',
          resetValue: (state) => state.__dictionaryDefaultPrompt || ''
        },
        {
          type: 'button', label: 'Test connection', run: async (state) => {
            let res = null;
            try {
              res = await bridge().testAiDictionary({ endpoint: state.dictionaryEndpoint, key: state.dictionaryKey });
            } catch { res = null; }
            return res && res.ok ? { ok: true } : { ok: false, reason: reasonText(res && res.reason) };
          }
        }
      ],
      validate: async (values) => {
        const api = bridge();
        if (!api || typeof api.validateAiDictionarySettings !== 'function') {
          return { ok: false, reason: x('Settings are not available in this build') };
        }
        let res = null;
        try { res = await api.validateAiDictionarySettings(payload(values)); } catch { res = null; }
        return res && res.ok ? { ok: true } : { ok: false, reason: reasonText(res && res.reason) };
      },
      save: async (values) => {
        // A failed load leaves every field blank; saving then would erase what the
        // file still holds, so it refuses instead.
        if (values.__loadNote) return { ok: false, reason: x('These settings could not be loaded, so nothing was saved.') };
        const key = String(values.dictionaryKey || '').trim();
        // The main process owns the secret name. Never invent one: a save under a
        // guessed name would leave the lookup reading an inactive key.
        if ((key || values.__keyTouched) && !values.__secretName) {
          return { ok: false, reason: x('The key could not be stored.') };
        }
        const api = bridge();
        let res = null;
        try { res = await api.saveAiDictionarySettings(payload(values)); } catch { res = null; }
        if (!res || !res.ok) return { ok: false, reason: reasonText(res && res.reason) };
        if (key || values.__keyTouched) {
          try {
            const stored = await window.neo.setSecret(values.__secretName, key);
            if (!stored) return { ok: false, reason: x('The settings were saved, but the key could not be stored.') };
          } catch {
            return { ok: false, reason: x('The settings were saved, but the key could not be stored.') };
          }
        }
        return { ok: true };
      }
    });
  }

  register();
  window.NeoAiDictionarySettings = { register };
})();
