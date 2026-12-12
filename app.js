const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pageUrl = new URL(location.href);
const programId = pageUrl.searchParams.get('program');
const validProgramId = value => /^[a-f0-9-]{36}$/.test(value ?? '');
const authorMode = pageUrl.searchParams.get('mode') === 'program-editor';
const recipientMode = !authorMode && validProgramId(programId);
const programMode = authorMode || recipientMode;
const PROGRAM_EDITOR_STORE = 'semion-training-program-editor';
const STORE = authorMode ? PROGRAM_EDITOR_STORE :
  recipientMode ? 'semion-training-program-' + programId : 'semion-training-v3';
const LEGACY_STORE = 'semion-training-v1';
const EXTRA_EXERCISES = [
  { name: 'Low Cable Rope Biceps Curl (Palms Up)', focus: 'Biceps' },
  { name: 'High Cable Rope Triceps Pushdown', focus: 'Triceps' }
];
// Picker suggestions become saved library entries only after use in a template.
const ARM_EXERCISES = [
  { name: 'Overhead Cable Rope Triceps Extension', focus: 'Triceps' },
  { name: 'Single-Arm High Cable Triceps Pushdown (Handle)', focus: 'Triceps' },
  { name: 'Seated Overhead Dumbbell Triceps Extension', focus: 'Triceps' },
  { name: 'Bayesian Single-Arm Cable Biceps Curl', focus: 'Biceps' },
  { name: 'Dumbbell Hammer Curl', focus: 'Biceps' },
  { name: 'EZ-Bar Preacher Curl', focus: 'Biceps' }
];
const GENERAL_EXERCISES = [
  { name: 'Australian Pull-Up (Inverted Row)', focus: 'Back' },
  { name: 'Band-Assisted Pull-Up', focus: 'Back' },
  { name: 'Negative Pull-Up', focus: 'Back' },
  { name: 'Scapular Pull-Up', focus: 'Back' },
  { name: 'Incline Push-Up', focus: 'Chest' },
  { name: 'Bodyweight Squat', focus: 'Legs' },
  { name: 'Bodyweight Reverse Lunge', focus: 'Legs' },
  { name: 'Bodyweight Step-Up', focus: 'Legs' },
  { name: 'Bodyweight Glute Bridge', focus: 'Glutes' },
  { name: 'Side Plank', focus: 'Core' },
  { name: 'Jump Rope Single-Under', focus: 'Cardio' },
  { name: 'Jump Rope Double-Under', focus: 'Cardio' }
];
const EXERCISE_SEARCH_ALIASES = {
  'Australian Pull-Up (Inverted Row)': 'австралийские подтягивания горизонтальная тяга',
  'Jump Rope Double-Under': 'двойные прыжки со скакалкой double unders',
  'Jump Rope Single-Under': 'одинарные прыжки со скакалкой single unders'
};
const EQUIPMENT = [
  ['Jump rope', /jump rope|skipping rope/],
  ['Cable', /cable|pulley/],
  ['Dumbbell', /dumbbell/],
  ['Barbell / EZ-bar', /barbell|ez.bar|trap.bar/],
  ['Kettlebell', /kettlebell/],
  ['Machine', /machine|pec.deck/],
  ['Band', /band/],
  ['Bodyweight', /bodyweight|pull.up|push.up|dip|plank|burpee/]
];
const equipmentFor = item => EQUIPMENT.find(([, pattern]) => pattern.test(item.name.toLowerCase()))?.[0] ?? 'Other';
const pickerExercises = () => buildLibrary(state.library, ARM_EXERCISES, GENERAL_EXERCISES);

const $ = selector => document.querySelector(selector);
const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);

const requestedDay = pageUrl.searchParams.get('day');
let day = authorMode && DAYS.includes(requestedDay) ? requestedDay : DAYS[new Date().getDay()];
let tab = 'week';
let editing = null;
let toastTimer;
let defaults;
let state;

function toast(message) {
  const box = $('#toast');
  box.textContent = message;
  box.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.style.display = 'none'; }, 3200);
}

const isRecord = value => value && typeof value === 'object' && !Array.isArray(value);
const validSets = rows => Array.isArray(rows) && rows.every(row =>
  isRecord(row) && ['load', 'reps', 'note'].every(field =>
    row[field] === undefined || typeof row[field] === 'string'));
const validEntry = entry => isRecord(entry) && (
  entry.workingSets === undefined || validSets(entry.workingSets)
);
const exerciseKey = entry => entry.exerciseKey ?? entry.name;

function buildLibrary(...sources) {
  const entries = new Map();
  for (const source of sources) {
    for (const item of source) {
      const name = item.name.trim();
      if (!name || entries.has(exerciseKey(item))) continue;
      entries.set(exerciseKey(item), {
        exerciseKey: exerciseKey(item), name, focus: item.focus ?? ''
      });
    }
  }
  return [...entries.values()].sort((first, second) => first.name.localeCompare(second.name));
}

function validLibraryItem(item) {
  return isRecord(item) && typeof item.name === 'string' && item.name.trim() &&
    typeof item.exerciseKey === 'string' && item.exerciseKey.trim() && typeof item.focus === 'string';
}


function readBackup(data) {
  if (!isRecord(data) || ![undefined, 1, 3].includes(data.version) ||
      !isRecord(data.draft) || !Object.values(data.draft).every(validEntry) ||
      !Array.isArray(data.history) || !data.history.every(session =>
        isRecord(session) && Array.isArray(session.entries) && session.entries.every(validEntry))) {
    throw new Error('Invalid workout data');
  }
  const templates = data.templates ?? defaults;
  if (!Array.isArray(templates) || !templates.every(item =>
    isRecord(item) && DAYS.includes(item.day) && typeof item.name === 'string' &&
    (typeof item.id === 'string' || Number.isInteger(item.id))) ||
    new Set(templates.map(item => String(item.id))).size !== templates.length) {
    throw new Error('Invalid templates');
  }
  const savedLibrary = data.library ?? [];
  if (!Array.isArray(savedLibrary) || !savedLibrary.every(validLibraryItem)) {
    throw new Error('Invalid exercise library');
  }
  return {
    version: 3, templates, library: buildLibrary(savedLibrary, templates, defaults, EXTRA_EXERCISES),
    draft: data.draft, history: data.history
  };
}

function commit(nextState) {
  try {
    localStorage.setItem(STORE, JSON.stringify(nextState));
    state = nextState;
    return true;
  } catch {
    toast('Could not save. Check available browser storage.');
    return false;
  }
}

const exercisesFor = selectedDay => state.templates.filter(item => item.day === selectedDay);
const hasResult = row => Boolean(row.reps?.trim() || row.load?.trim() || row.note?.trim());
const describe = entry => {
  const aggregate = [entry.sets && entry.sets + ' sets', entry.reps, entry.load && entry.load + ' kg']
    .filter(Boolean).join(' · ');
  if (entry.workingSets?.length) {
    const recorded = entry.workingSets.map(row => {
      const result = [row.load && row.load + ' kg', row.reps].filter(Boolean).join(' × ');
      return [result, row.note].filter(Boolean).join(' · ');
    }).join(' / ');
    return aggregate ? recorded + ' | Earlier draft: ' + aggregate : recorded;
  }
  return aggregate;
};

function rowsFor(exercise, draft) {
  if (draft.workingSets) return draft.workingSets;
  return Array.from({ length: targetCount(exercise, draft) }, () => ({}));
}

function targetCount(exercise, draft = {}) {
  const planned = Number.parseInt(draft.sets ?? exercise.sets, 10);
  const single = /^(Cardio|Recovery)$/.test(exercise.focus) || /\bmin\b/.test(exercise.reps);
  return planned > 0 ? Math.min(planned, 20) : single ? 1 : 2;
}

function workoutCard(exercise, previous) {
  const draft = state.draft[exercise.id] ?? {};
  const legacy = ['sets', 'reps', 'load'].some(field => Object.hasOwn(draft, field));
  const target = [exercise.sets || targetCount(exercise), exercise.reps, exercise.load && exercise.load + ' kg']
    .filter(Boolean).join(' · ');
  const rows = rowsFor(exercise, draft);
  return `<article class="exercise" data-id="${escape(exercise.id)}">
    <div class="exhead"><div><span class="pill">${escape(exercise.focus)}</span>
      <h3>${escape(exercise.name)}</h3></div>
      <label class="check"><input type="checkbox" data-field="done" ${draft.done ? 'checked' : ''}>Done</label></div>
    <p class="notes">Target · ${escape(target)}</p>
    ${exercise.notes ? `<p class="notes">Template note · ${escape(exercise.notes)}</p>` : ''}
    ${previous ? `<p class="previous">Last time · ${escape(describe(previous))}</p>` : ''}
    ${legacy ? `<p class="notes">Previous draft · ${escape(describe(draft))}</p>` : ''}
    ${rows.map((row, index) => `<div class="set-row" data-row="${index}">
      <span class="set-number">${index + 1}</span>
      <div class="fields">
        <label>Load (kg)<input data-field="load" value="${escape(row.load)}"></label>
        <label>Reps / time<input data-field="reps" value="${escape(row.reps)}"></label>
        <label>Set note<input data-field="note" value="${escape(row.note)}"></label>
      </div>
      <button class="ghost compact" data-action="remove-set" aria-label="Remove set ${index + 1}">−</button>
    </div>`).join('')}
    <button class="ghost compact" data-action="add-set">Add set</button>
  </article>`;
}

function renderWorkout() {
  const items = exercisesFor(day);
  const last = new Map();
  for (const session of state.history) {
    for (const entry of session.entries) {
      if (entry.workingSets?.some(hasResult) || (entry.done && describe(entry))) {
        last.set(exerciseKey(entry), entry);
      }
    }
  }
  $('#exerciseList').innerHTML = items.map((item, index) => {
    const group = item.group && item.group !== items[index - 1]?.group
      ? `<h3 class="group-title">${escape(item.group)}</h3>` : '';
    return group + workoutCard(item, last.get(exerciseKey(item)));
  }).join('') || '<p class="notes">No exercises scheduled.</p>';
  $('#saveSession').disabled = !items.length;
  $('#dayCount').textContent = items.length + ' activities';
}

function renderHistory() {
  $('#historyList').innerHTML = state.history.slice().reverse().map(session =>
    `<article class="historyitem">
      <strong>${escape(session.day)} · ${new Date(session.date).toLocaleDateString('en-GB')}</strong>
      <p>${escape(session.completed)} completed of ${escape(session.planned ?? session.entries.length)} activities</p>
      <details><summary>View details</summary>${session.entries.map(entry =>
        `<p>${entry.done ? '✓' : '○'} ${escape(entry.name)}${describe(entry) ? ' · ' + escape(describe(entry)) : ''}</p>`
      ).join('')}</details>
    </article>`
  ).join('') || '<div class="panel"><p>No sessions saved yet.</p></div>';
}

function render() {
  document.querySelectorAll('.tabs button').forEach(button =>
    button.classList.toggle('active', button.dataset.tab === tab));
  for (const name of ['week', 'history', 'settings']) $('#' + name).hidden = name !== tab;
  $('#heroTitle').textContent = { week: day + ' training', history: 'Workout history', settings: 'Settings & data' }[tab];
  $('#heroSub').textContent = tab === 'week' ? 'Log your sets as you train.' : '';
  $('#dayTitle').textContent = day;
  $('#days').innerHTML = DAYS.map(name => `<button data-day="${name}" class="${name === day ? 'active' : ''}">${name.slice(0, 3)}</button>`).join('');
  $('#templateEditor').hidden = !editing;
  $('#exerciseList').hidden = Boolean(editing);
  $('#workoutActions').hidden = Boolean(editing);
  $('#editTemplate').hidden = Boolean(editing);
  const copyTemplate = $('#copyToProgram');
  if ($('#programShareDay')) $('#programShareDay').disabled = Boolean(editing) || !exercisesFor(day).length;
  if ($('#programShare')) $('#programShare').disabled = Boolean(editing);
  if (copyTemplate) copyTemplate.hidden = programMode || Boolean(editing) || !exercisesFor(day).length;
  if (editing) renderEditor();
  else if (tab === 'week') renderWorkout();
  if (tab === 'history') renderHistory();
}

function renderEditor() {
  const exercises = editing.libraryOpen ? pickerExercises() : [];
  const filter = (name, label, options) => `<label>${label}
    <select name="${name}"><option value="">All</option>${options.map(value =>
      `<option value="${escape(value)}" ${value === editing[name] ? 'selected' : ''}>${escape(value)}</option>`
    ).join('')}</select></label>`;
  $('#templateEditor').innerHTML = `
    <div class="panel">
      <label class="select-label">Apply template to
        <select name="targetDay">${DAYS.map(name => `<option ${name === editing.target ? 'selected' : ''}>${name}</option>`).join('')}</select>
      </label>
      <p>Choose another day to copy or move this template there.</p>
    </div>
    ${editing.items.map((item, index) => `<article class="exercise" data-index="${index}">
      <div class="fields template-fields">
        ${editing.target === day ? `<label>Day<select name="day">${DAYS.map(name =>
          `<option ${name === (item.day ?? day) ? 'selected' : ''}>${name}</option>`).join('')}</select></label>` : ''}
        ${Object.entries({ name: 'Exercise', focus: 'Focus', group: 'Superset / triset name',
          sets: 'Target sets', reps: 'Target reps / time', load: 'Target load (kg)', notes: 'Template note' })
          .map(([field, label]) => `<label>${label}<input name="${field}" value="${escape(item[field])}" ${field === 'name' ? 'required' : ''}></label>`).join('')}
      </div>
      <div class="toolbar">
        <button type="button" class="ghost compact" data-edit="up" aria-label="Move up" ${index === 0 ? 'disabled' : ''}>↑</button>
        <button type="button" class="ghost compact" data-edit="down" aria-label="Move down" ${index === editing.items.length - 1 ? 'disabled' : ''}>↓</button>
        <button type="button" class="ghost compact" data-edit="remove">Remove</button>
      </div></article>`).join('')}
    <div class="toolbar">
      <button type="button" class="ghost" data-edit="library" aria-expanded="${Boolean(editing.libraryOpen)}">Exercise library</button>
      <button type="button" class="ghost" data-edit="add">Add custom exercise</button>
      <button type="button" class="ghost" data-edit="cancel">Cancel</button>
      <button class="primary" name="operation" value="save">${editing.target === day ? 'Save template' : 'Copy template'}</button>
      ${editing.target === day ? '' : '<button class="ghost" name="operation" value="move">Move template</button>'}
    </div>
    ${editing.libraryOpen ? `<div class="panel">
      <div class="fields library-search"><label>Search exercises
        <input type="search" name="exerciseSearch" value="${escape(editing.query)}">
      </label></div>
      <div class="fields template-fields library-filters">
        ${filter('libraryFocus', 'Muscle / focus', [...new Set(exercises.map(item => item.focus).filter(Boolean))].sort())}
        ${filter('libraryEquipment', 'Equipment', [...new Set(exercises.map(equipmentFor))].sort())}
      </div>
      <div id="libraryResults" class="library-results"></div>
    </div>` : ''}`;
  if (editing.libraryOpen) renderLibraryResults();
}

function renderLibraryResults() {
  const terms = (editing.query ?? '').trim().toLowerCase().split(/\s+/);
  $('#libraryResults').innerHTML = pickerExercises().map((item, index) => {
    const equipment = equipmentFor(item);
    if (editing.libraryFocus && editing.libraryFocus !== item.focus) return '';
    if (editing.libraryEquipment && editing.libraryEquipment !== equipment) return '';
    const text = [item.name, item.focus, equipment, EXERCISE_SEARCH_ALIASES[item.exerciseKey]]
      .join(' ').toLowerCase();
    if (!terms.every(term => text.includes(term))) return '';
    return `<button type="button" class="ghost library-option" data-edit="select-library" data-library-index="${index}">
      <span>${escape(item.name)}</span><small>${escape([item.focus, equipment].filter(Boolean).join(' · '))}</small>
    </button>`;
  }).join('') || '<p>No matching exercises.</p>';
}

function leaveEditor() {
  if (editing?.dirty && !confirm('Discard unsaved template changes?')) return false;
  editing = null;
  return true;
}

$('#editTemplate').onclick = () => {
  editing = { target: day, items: exercisesFor(day).map(item => ({ ...item })) };
  render();
};

$('#templateEditor').oninput = event => {
  const { name, value } = event.target;
  if (name === 'exerciseSearch') {
    editing.query = value;
    renderLibraryResults();
    return;
  }
  if (name === 'libraryFocus' || name === 'libraryEquipment') {
    editing[name] = value;
    renderLibraryResults();
    return;
  }
  if (name === 'targetDay') {
    editing.target = value;
    renderEditor();
    return;
  }
  const index = Number(event.target.closest('[data-index]').dataset.index);
  editing.items[index][name] = value;
  editing.dirty = true;
};

$('#templateEditor').onclick = event => {
  const button = event.target.closest('[data-edit]');
  if (!button) return;
  const action = button.dataset.edit;
  if (action === 'cancel') {
    if (leaveEditor()) render();
    return;
  }
  if (action === 'library') {
    editing.libraryOpen = !editing.libraryOpen;
    renderEditor();
    if (editing.libraryOpen) $('#templateEditor input[name="exerciseSearch"]').focus();
    else $('#templateEditor [data-edit="library"]').focus();
    return;
  }
  const index = Number(button.closest('[data-index]')?.dataset.index);
  if (action === 'add') editing.items.push({ id: crypto.randomUUID(), name: '' });
  else if (action === 'select-library') {
    const exercise = pickerExercises()[Number(button.dataset.libraryIndex)];
    editing.items.push({ ...exercise, id: crypto.randomUUID() });
    editing.libraryOpen = false;
  } else if (action === 'remove') editing.items.splice(index, 1);
  else {
    const next = index + (action === 'up' ? -1 : 1);
    [editing.items[index], editing.items[next]] = [editing.items[next], editing.items[index]];
  }
  editing.dirty = true;
  renderEditor();
  if (action === 'add' || action === 'select-library') {
    $('#templateEditor article:last-of-type input[name="name"]').focus();
  }
};

$('#templateEditor').onsubmit = event => {
  event.preventDefault();
  const target = editing.target;
  const move = event.submitter?.value === 'move';
  const copy = target !== day && !move;
  const items = editing.items.map(item => ({
    ...item, day: target === day ? (item.day ?? day) : target, name: item.name.trim(), group: item.group?.trim(),
    exerciseKey: exerciseKey(state.templates.find(source => source.id === item.id) ??
      { ...item, name: item.name.trim() }),
    id: copy ? crypto.randomUUID() : item.id
  }));
  if (items.some(item => !item.name)) return toast('Enter an exercise name.');
  const retained = state.templates.filter(item => item.day !== target && (!move || item.day !== day));
  const removed = state.templates.filter(item => !retained.includes(item) &&
    !items.some(replacement => replacement.id === item.id));
  if (target !== day && exercisesFor(target).length && !confirm('Replace the ' + target + ' template?')) return;
  if (removed.some(item => state.draft[item.id]) && !confirm('Discard drafts for removed exercises?')) return;
  const draft = { ...state.draft };
  removed.forEach(item => delete draft[item.id]);
  const library = buildLibrary(state.library, items);
  if (!commit({ ...state, draft, library, templates: [...retained, ...items] })) return;
  editing = null;
  day = target;
  render();
  toast('Template saved');
  syncTemplates();
};

function updateDraft(exercise, update) {
  const draft = { ...state.draft[exercise.id] };
  update(draft);
  return commit({ ...state, draft: { ...state.draft, [exercise.id]: draft } });
}

$('#exerciseList').oninput = event => {
  const input = event.target;
  if (!input.dataset.field) return;
  const exercise = exercisesFor(day).find(item => String(item.id) === input.closest('article').dataset.id);
  updateDraft(exercise, draft => {
    if (input.type === 'checkbox') draft.done = input.checked;
    else {
      const index = Number(input.closest('[data-row]').dataset.row);
      draft.workingSets = rowsFor(exercise, draft).map((row, position) =>
        index === position ? { ...row, [input.dataset.field]: input.value } : row);
    }
  });
};

$('#exerciseList').onclick = event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const exercise = exercisesFor(day).find(item => String(item.id) === button.closest('article').dataset.id);
  if (updateDraft(exercise, draft => {
    const rows = [...rowsFor(exercise, draft)];
    if (button.dataset.action === 'add-set') rows.push({});
    else rows.splice(Number(button.closest('[data-row]').dataset.row), 1);
    draft.workingSets = rows;
  })) renderWorkout();
};

$('#saveSession').onclick = () => {
  const items = exercisesFor(day);
  const entries = items.flatMap(exercise => {
    const draft = state.draft[exercise.id];
    if (!draft) return [];
    const workingSets = (draft.workingSets ?? []).filter(hasResult);
    const legacy = ['reps', 'load', 'sets'].some(field => draft[field]);
    if (!workingSets.length && !legacy && !draft.done) return [];
    return [{
      id: exercise.id, name: exercise.name, exerciseKey: exerciseKey(exercise),
      group: exercise.group, done: Boolean(draft.done || workingSets.length),
      sets: draft.sets, reps: draft.reps, load: draft.load, workingSets
    }];
  });
  if (!entries.length) return toast('Log a set or mark an exercise done first.');
  const session = {
    date: new Date().toISOString(), day,
    completed: entries.filter(entry => entry.done).length, entries, planned: items.length
  };
  const draft = { ...state.draft };
  items.forEach(item => delete draft[item.id]);
  if (commit({ ...state, draft, history: [...state.history, session] })) {
    renderWorkout();
    toast('Workout saved');
  }
};

$('#resetDay').onclick = () => {
  if (!confirm('Clear the draft for ' + day + '?')) return;
  const draft = { ...state.draft };
  exercisesFor(day).forEach(item => delete draft[item.id]);
  if (commit({ ...state, draft })) renderWorkout();
};

$('#days').onclick = event => {
  const nextDay = event.target.dataset.day;
  if (!nextDay || nextDay === day || !leaveEditor()) return;
  day = nextDay;
  render();
};
document.querySelectorAll('.tabs button').forEach(button => {
  button.onclick = () => {
    if (tab === button.dataset.tab || !leaveEditor()) return;
    tab = button.dataset.tab;
    render();
  };
});

$('#export').onclick = () => {
  const exportedAt = new Date().toISOString();
  const blob = new Blob([JSON.stringify({ ...state, exportedAt }, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'semion-training-backup-' + exportedAt.slice(0, 10) + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

$('#import').onchange = async event => {
  const input = event.target;
  try {
    if (!input.files[0]) return;
    const backup = readBackup(JSON.parse(await input.files[0].text()));
    if (!confirm('Replace templates, drafts, and history with this backup?')) return;
    if (commit(backup)) {
      render();
      toast('Backup imported');
    }
  } catch {
    toast('Invalid backup file');
  } finally {
    input.value = '';
  }
};

const SYNC_STORE = 'semion-training-template-sync';
const SYNC_URL = 'https://semion-training-template-sync.burblingblimp66.chatgpt.site/templates';
let sync = null;
let syncBusy = false;
let syncAgain = false;
let syncConflictRevision;

function syncStatus(message, conflict = false) {
  $('#syncConnect').hidden = Boolean(sync);
  $('#syncActions').hidden = !sync;
  $('#syncConflict').hidden = !conflict;
  $('#syncStatus').textContent = message;
}

function saveSync(value) {
  if (value) localStorage.setItem(SYNC_STORE, JSON.stringify(value));
  else localStorage.removeItem(SYNC_STORE);
  sync = value;
}

function templateSnapshot() {
  const fields = ['id', 'day', 'name', 'focus', 'group', 'sets', 'reps', 'load', 'notes', 'exerciseKey'];
  return {
    templates: state.templates.map(item => Object.fromEntries(fields
      .filter(field => Object.hasOwn(item, field)).map(field => [field, item[field]]))),
    library: state.library
  };
}

async function syncRequest(key, payload) {
  const headers = { Authorization: 'Bearer ' + key };
  if (payload) headers['Content-Type'] = 'application/json';
  const response = await fetch(SYNC_URL, {
    method: payload ? 'PUT' : 'GET',
    headers,
    body: payload ? JSON.stringify(payload) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(12000)
  });
  if (response.status === 409) return { conflict: true };
  if (response.status === 401) throw new Error('Connection code was rejected.');
  if (!response.ok) throw new Error('Sync service unavailable. Try again online.');
  return response.json();
}

async function syncTemplates(choice) {
  if (!state || !sync || editing) return;
  if (syncBusy) {
    if (!choice) syncAgain = true;
    return;
  }
  if (!navigator.onLine) return syncStatus('Offline. Template changes are saved on this device.');
  syncBusy = true;
  const selectedRevision = syncConflictRevision;
  const settings = sync;
  syncStatus('Syncing templates…');
  try {
    const remote = await syncRequest(settings.key);
    if (sync !== settings || editing) return;
    const snapshot = templateSnapshot();
    const local = JSON.stringify(snapshot);
    const changedHere = local !== settings.baseline;
    const changedCloud = remote.revision !== settings.revision;
    const matches = remote.snapshot && local === JSON.stringify(remote.snapshot);

    if ((choice && remote.revision !== selectedRevision) ||
        (!choice && remote.snapshot && !matches && changedCloud && changedHere)) {
      syncConflictRevision = remote.revision;
      return syncStatus(settings.baseline === null
        ? 'Cloud templates found. Choose which templates to keep.'
        : 'Templates changed on both devices. Choose which version to keep.', true);
    }

    if (!matches && (!remote.snapshot || choice === 'local' || (changedHere && !changedCloud && !choice))) {
      const result = await syncRequest(settings.key, { ...snapshot, revision: remote.revision });
      if (sync !== settings) return;
      if (result.conflict) return syncStatus('Cloud templates changed during sync. Choose Sync now to review both versions.');
      saveSync({ ...settings, baseline: local, revision: result.revision });
    } else if (!matches && (changedCloud || choice === 'cloud')) {
      if ($('#exerciseList').contains(document.activeElement)) {
        return syncStatus('Cloud templates are ready. Finish editing the set, then sync again.');
      }
      const incoming = readBackup({
        ...state, templates: remote.snapshot.templates, library: remote.snapshot.library
      });
      if (!commit(incoming)) return syncStatus('Could not apply cloud templates on this device.');
      saveSync({ ...settings, baseline: JSON.stringify(templateSnapshot()), revision: remote.revision });
      render();
    } else if (matches) {
      saveSync({ ...settings, baseline: local, revision: remote.revision });
    }
    syncConflictRevision = undefined;
    syncStatus('Templates synced.');
  } catch (error) {
    if (sync === settings) syncStatus(error instanceof TypeError ? 'Could not connect. Try again online.' : error.message);
  } finally {
    syncBusy = false;
    if (syncAgain) {
      syncAgain = false;
      syncTemplates();
    }
  }
}

$('#syncConnect').onsubmit = event => {
  event.preventDefault();
  const input = event.target.elements.code;
  const key = input.value.trim();
  if (!/^[A-Za-z0-9_-]{32}$/.test(key)) return syncStatus('Enter the 32-character connection code.');
  try {
    saveSync({ key, baseline: null, revision: null });
    input.value = '';
    syncTemplates();
  } catch {
    syncStatus('Could not save the connection on this device.');
  }
};

$('#syncDisconnect').onclick = () => {
  saveSync(null);
  syncStatus('Template sync is disconnected.');
};
$('#syncNow').onclick = () => syncTemplates();
$('#syncUseCloud').onclick = () => {
  if (confirm('Replace the templates on this device with the cloud version?')) syncTemplates('cloud');
};
$('#syncUseLocal').onclick = () => {
  if (confirm('Replace the cloud templates with the version on this device?')) syncTemplates('local');
};
$('#checkUpdates').addEventListener('click', () => syncTemplates());
for (const event of ['pageshow', 'focus', 'online']) {
  window.addEventListener(event, () => syncTemplates());
}

function decodeProgram() {
  const fragment = pageUrl.hash.slice(1);
  if (!fragment || fragment.length > 48000) throw new Error('Invalid program link.');
  const bytes = Uint8Array.from(atob(fragment), character => character.charCodeAt(0));
  const program = JSON.parse(new TextDecoder().decode(bytes));
  if (program.version !== 1 || program.id !== programId || !Array.isArray(program.templates) ||
      !program.templates.length) throw new Error('Invalid program link.');
  return readBackup({ ...state, templates: program.templates }).templates;
}

function showProgram() {
  if (!$('#programPanel')) return;
  $('#programPanel').hidden = !programMode;
  $('#programNavigation').hidden = !authorMode;
  $('#programEditorLink').hidden = programMode;
  if (!programMode) return;
  $('#syncPanel').hidden = true;
  $('#programTitle').textContent = authorMode ? 'Program editor' : 'Shared training program';
  $('#programShare').hidden = !authorMode;
  $('#programShareDay').hidden = !authorMode;
  if (!recipientMode || !pageUrl.hash) return;
  try {
    const templates = decodeProgram();
    const counts = DAYS.flatMap(name => {
      const count = templates.filter(item => item.day === name).length;
      return count ? [name + ' (' + count + ')'] : [];
    });
    $('#programStatus').textContent = 'Ready to add: ' + counts.join(', ');
    $('#programAccept').hidden = false;
    $('#programAccept').onclick = () => {
      if (state.templates.length && !confirm('Replace the templates in this shared program?')) return;
      if (!commit({ ...state, templates, library: buildLibrary(state.library, templates) })) return;
      const clean = new URL(location.href);
      clean.hash = '';
      history.replaceState(null, '', clean);
      $('#programAccept').hidden = true;
      $('#programStatus').textContent = 'Program added. Bookmark this page to reopen your tracker.';
      day = templates[0].day;
      render();
    };
  } catch {
    $('#programStatus').textContent = 'This program link could not be read.';
  }
}

$('#backToWorkouts')?.addEventListener('click', event => {
  if (!leaveEditor()) event.preventDefault();
});

$('#copyToProgram')?.addEventListener('click', () => {
  if (programMode || editing) return;
  const templates = templateSnapshot().templates.filter(item => item.day === day);
  if (!templates.length) return;
  try {
    const saved = localStorage.getItem(PROGRAM_EDITOR_STORE);
    const program = readBackup(saved ? JSON.parse(saved) : { templates: [], draft: {}, history: [] });
    const previous = program.templates.filter(item => item.day === day);
    if (previous.length && !confirm('Replace ' + day + ' in the program editor?')) return;
    const retained = program.templates.filter(item => item.day !== day);
    const copies = templates.map(item => ({
      ...item, id: crypto.randomUUID(), exerciseKey: exerciseKey(item)
    }));
    localStorage.setItem(PROGRAM_EDITOR_STORE, JSON.stringify({
      ...program, templates: [...retained, ...copies], library: buildLibrary(program.library, copies)
    }));
    const link = new URL('./', location.href);
    link.searchParams.set('mode', 'program-editor');
    link.searchParams.set('day', day);
    location.assign(link.href);
  } catch {
    toast('Could not copy the template.');
  }
});

async function shareProgram(onlySelectedDay) {
  if (!authorMode || editing) return;
  const templates = templateSnapshot().templates.filter(item => !onlySelectedDay || item.day === day);
  const status = $('#programStatus');
  if (!templates.length) {
    status.textContent = onlySelectedDay ? 'Save a template for this day first.' : 'Save at least one workout template first.';
    return;
  }
  try {
    const idKey = 'semion-training-shared-program-id' + (onlySelectedDay ? '-' + day : '');
    const id = localStorage.getItem(idKey) || crypto.randomUUID();
    localStorage.setItem(idKey, id);
    const program = { version: 1, id, templates };
    const json = new TextEncoder().encode(JSON.stringify(program));
    const fragment = btoa(Array.from(json, byte => String.fromCharCode(byte)).join(''));
    if (fragment.length > 48000) {
      status.textContent = 'This program is too large to share as a link.';
      return;
    }
    const link = new URL(location.pathname, location.origin);
    link.searchParams.set('program', id);
    link.hash = fragment;
    const field = $('#programLink');
    field.value = link.href;
    field.hidden = false;
    status.textContent = 'Copy this link and send it to the person receiving the program.';
    try {
      await navigator.clipboard.writeText(link.href);
      status.textContent = 'Program link copied.';
    } catch {
      field.select();
    }
  } catch {
    status.textContent = 'Could not create a program link.';
  }
}

$('#programShare')?.addEventListener('click', () => shareProgram(false));
$('#programShareDay')?.addEventListener('click', () => shareProgram(true));

async function start() {
  try {
    const response = await fetch('./exercises.json');
    if (!response.ok) throw new Error('Missing default template');
    defaults = await response.json();
    const current = localStorage.getItem(STORE);
    const saved = current ?? (programMode ? null : localStorage.getItem(LEGACY_STORE));
    state = readBackup(saved ? JSON.parse(saved) : { draft: {}, history: [], templates: programMode ? [] : defaults });
    showProgram();
    $('#week').inert = false;
    $('.tabs').inert = false;
    render();
    if (programMode) return;
    try { sync = JSON.parse(localStorage.getItem(SYNC_STORE)); } catch { sync = null; }
    syncStatus(sync ? 'Ready to sync templates.' : 'Connect both devices with the same code.');
    syncTemplates();
  } catch {
    $('main').innerHTML = '<p role="alert">Could not load workout data. Reload to try again.</p>';
  }
}

start();
