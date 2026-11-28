// NEO fork — Settings control types (adr-026)
//
// One registry entry per control type: a new control is a map entry, not
// another branch in the dialog. The dialog keeps groups, tabs, and saving.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoSettingsRender = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function create({ x }) {
    function renderPath({ wrap, id, control, values, x }) {
      const line = document.createElement('div');
      line.className = 'neo-ext-pathline';
      const input = document.createElement('input');
      input.type = 'text';
      input.id = id;
      input.className = 'neo-ext-path';
      input.spellcheck = false;
      input.value = values[control.key] || control.defaultValue || '';
      input.placeholder = control.defaultValue || '';
      input.addEventListener('input', () => {
        values[control.key] = input.value.trim();
        values.__useDefault = false;
      });
      const choose = document.createElement('button');
      choose.type = 'button';
      choose.className = 'neo-ext-choose';
      choose.textContent = x('Choose…');
      choose.addEventListener('click', async () => {
        const bridge = window.NeoForkNative;
        if (!bridge || !bridge.pickBackupFolder) return;
        const picked = await bridge.pickBackupFolder(values[control.key] || control.defaultValue || '');
        if (typeof picked === 'string' && picked) {
          values[control.key] = picked;
          values.__useDefault = false;
          input.value = picked;
        }
      });
      line.append(input, choose);
      wrap.appendChild(line);

      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'neo-ext-reset';
      reset.textContent = x('Use Default');
      reset.addEventListener('click', () => {
        values[control.key] = '';
        values.__useDefault = true;
        input.value = control.defaultValue || '';
      });
      wrap.appendChild(reset);

      const hint = document.createElement('p');
      hint.className = 'neo-ext-hint';
      hint.textContent = x('Default: {path}', { path: control.defaultValue || '' });
      wrap.appendChild(hint);
      return wrap;
    }

    function renderText({ wrap, id, control, values }) {
      const input = document.createElement('input');
      input.type = 'text';
      input.id = id;
      input.className = 'neo-ext-path';
      input.value = values[control.key] || control.defaultValue || '';
      if (control.placeholder) input.placeholder = control.placeholder;
      input.addEventListener('input', () => { values[control.key] = input.value; });
      wrap.appendChild(input);
      return wrap;
    }

    function renderCheckbox({ wrap, id, control, values }) {
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.id = id;
      input.checked = !!values[control.key];
      input.addEventListener('change', () => { values[control.key] = input.checked; });
      wrap.appendChild(input);
      return wrap;
    }

    function renderSelect({ wrap, id, control, values, x }) {
      const select = document.createElement('select');
      select.id = id;
      select.className = 'neo-ext-select';
      for (const option of control.options || []) {
        const el = document.createElement('option');
        el.value = String(option.value);
        el.textContent = x(option.label);
        if (String(values[control.key]) === String(option.value)) el.selected = true;
        select.appendChild(el);
      }
      select.addEventListener('change', () => { values[control.key] = select.value; });
      wrap.appendChild(select);
      return wrap;
    }

    function renderTextarea({ wrap, id, control, values, x }) {
      const area = document.createElement('textarea');
      area.id = id;
      area.className = 'neo-ext-textarea';
      area.rows = control.rows || 4;
      area.value = values[control.key] || control.defaultValue || '';
      area.addEventListener('input', () => { values[control.key] = area.value; });
      wrap.appendChild(area);
      // A prompt can be put back to the text NEO ships without hunting for it.
      if (control.reset) {
        const reset = document.createElement('button');
        reset.type = 'button';
        reset.className = 'neo-ext-reset';
        reset.textContent = x(control.reset);
        reset.addEventListener('click', () => {
          const value = typeof control.resetValue === 'function'
            ? String(control.resetValue(values) || '')
            : String(control.defaultValue || '');
          area.value = value;
          values[control.key] = value;
          area.focus();
        });
        wrap.appendChild(reset);
      }
      return wrap;
    }

    function renderSecret({ wrap, id, control, values, x }) {
      const line = document.createElement('div');
      line.className = 'neo-ext-pathline';
      const input = document.createElement('input');
      input.type = 'password';
      input.id = id;
      input.className = 'neo-ext-path';
      input.autocomplete = 'off';
      input.value = '';
      input.placeholder = values.__hasKey ? x('key saved') : x('API key');
      input.addEventListener('input', () => { values[control.key] = input.value; values.__keyTouched = true; });
      const replace = document.createElement('button');
      replace.type = 'button';
      replace.className = 'neo-ext-choose';
      replace.textContent = x('Replace…');
      replace.addEventListener('click', () => { input.value = ''; values[control.key] = ''; values.__keyTouched = true; input.focus(); });
      line.append(input, replace);
      wrap.appendChild(line);
      if (!values.__secure) {
        const warn = document.createElement('p');
        warn.className = 'neo-ext-hint';
        warn.textContent = x('This computer offers no encrypted secret storage; the key is stored without encryption.');
        wrap.appendChild(warn);
      }
      return wrap;
    }

    function renderProfiles({ wrap, control, values, x }) {
      const holder = document.createElement('div');
      holder.className = 'neo-ext-profiles';
      const list = () => (Array.isArray(values[control.key]) ? values[control.key] : []);
      const paint = () => {
        holder.textContent = '';
        const rows = list();
        rows.forEach((profile, index) => {
          const row = document.createElement('div');
          row.className = 'neo-ext-profile';
          const label = document.createElement('input');
          label.type = 'text';
          label.className = 'neo-ext-profile-label';
          label.placeholder = x('Label');
          label.value = profile.label || '';
          label.addEventListener('input', () => { profile.label = label.value; });
          const instruction = document.createElement('input');
          instruction.type = 'text';
          instruction.className = 'neo-ext-profile-instruction';
          instruction.placeholder = x('Instruction');
          instruction.value = profile.instruction || '';
          instruction.addEventListener('input', () => { profile.instruction = instruction.value; });
          const remove = document.createElement('button');
          remove.type = 'button';
          remove.className = 'neo-ext-profile-remove';
          remove.textContent = '×';
          remove.setAttribute('aria-label', x('Remove profile'));
          remove.disabled = rows.length <= 2;
          remove.addEventListener('click', () => { rows.splice(index, 1); paint(); });
          row.append(label, instruction, remove);
          holder.appendChild(row);
        });
        // Putting the shipped profiles back saves retyping them after an experiment.
        if (control.reset) {
          const reset = document.createElement('button');
          reset.type = 'button';
          reset.className = 'neo-ext-profile-add neo-ext-profiles-reset';
          reset.textContent = x(control.reset);
          reset.addEventListener('click', () => {
            const next = typeof control.resetValue === 'function' ? control.resetValue(values) : [];
            values[control.key] = (Array.isArray(next) ? next : []).map((p) => ({ ...p }));
            paint();
          });
          holder.appendChild(reset);
        }
        const add = document.createElement('button');
        add.type = 'button';
        add.className = 'neo-ext-profile-add';
        add.textContent = '+ ' + x('Profile');
        add.disabled = rows.length >= (control.max || 8);
        add.addEventListener('click', () => {
          rows.push({ label: '', instruction: '' });
          paint();
          const inputs = holder.querySelectorAll('.neo-ext-profile-label');
          inputs[inputs.length - 1]?.focus();
        });
        holder.appendChild(add);
      };
      values[control.key] = list();
      paint();
      wrap.appendChild(holder);
      return wrap;
    }

    function renderZoom({ wrap, id, control, values, x }) {
      const line = document.createElement('div');
      line.className = 'neo-ext-zoombar';
      const value = document.createElement('output');
      value.className = 'neo-ext-zoom-value';
      value.id = id;
      value.setAttribute('aria-live', 'polite');
      const format = typeof control.format === 'function' ? control.format : (v) => String(v);
      const buttons = [];
      const refresh = () => {
        const held = values[control.key];
        value.textContent = format(held);
        const down = typeof control.step === 'function' ? control.step(held, -1) : held;
        const up = typeof control.step === 'function' ? control.step(held, 1) : held;
        buttons[0].disabled = down === held;
        buttons[1].disabled = up === held;
        buttons[2].disabled = held === 1;
      };
      const make = (label, dir) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'neo-ext-zoom-step';
        button.dataset.dir = String(dir);
        button.textContent = x(label);
        button.setAttribute('aria-label', x('{label}: {action}', { label: x(control.label), action: x(label) }));
        button.addEventListener('click', () => {
          values['__touched_' + control.key] = true;
          values[control.key] = typeof control.step === 'function' ? control.step(values[control.key], dir) : values[control.key];
          refresh();
          try { if (control.preview) control.preview(values[control.key]); } catch { /* preview is a nicety */ }
        });
        buttons.push(button);
        return button;
      };
      const smaller = make('Smaller', -1);
      const larger = make('Larger', 1);
      const reset = make('Reset', 0);
      line.append(smaller, value, larger, reset);
      refresh();
      wrap.appendChild(line);
      return wrap;
    }

    function renderButton({ wrap, control, values, x }) {
      const line = document.createElement('div');
      line.className = 'neo-ext-pathline';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'neo-ext-choose';
      button.textContent = x(control.label);
      const status = document.createElement('span');
      status.className = 'neo-ext-hint';
      status.setAttribute('role', 'status');
      button.addEventListener('click', async () => {
        button.disabled = true;
        status.textContent = x('Checking…');
        let res = null;
        try { res = control.run ? await control.run(values) : null; } catch (err) { res = { ok: false, reason: String(err && err.message || err) }; }
        button.disabled = false;
        status.textContent = res && res.ok ? x('Reachable') : (res && res.reason) || x('Could not connect');
      });
      line.append(button, status);
      wrap.appendChild(line);
      return wrap;
    }

    function renderNote({ wrap, control, info, x }) {
      const note = document.createElement('p');
      note.className = 'neo-ext-hint';
      note.textContent = x(control.text, { default: (info && info.defaultFolder) || '' });
      wrap.appendChild(note);
    }

    const types = { path: renderPath, text: renderText, checkbox: renderCheckbox, select: renderSelect, textarea: renderTextarea, secret: renderSecret, profiles: renderProfiles, zoom: renderZoom, button: renderButton, note: renderNote };

    function controlRow(group, control, values, info) {
      const id = `neo-ext-${group.id}-${control.key}`;
      const wrap = document.createElement('div');
      wrap.className = 'neo-ext-row';
      if (control.key) wrap.dataset.key = control.key;
      const label = document.createElement('label');
      label.htmlFor = id;
      label.textContent = x(control.label);
      wrap.appendChild(label);
      const render = types[control.type];
      if (render) render({ wrap, id, control, values, info, x });
      return wrap;
    }

    return { controlRow, types };
  }

  return { create };
});
