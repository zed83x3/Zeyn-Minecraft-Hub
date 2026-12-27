const API = 'https://zeyn-minecraft-api.zeynnsyr.workers.dev';

const $ = s => document.querySelector(s);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  `&#${c.charCodeAt(0)};`
);

const show = id => {
  ['gate', 'menu', 'lib'].forEach(x => {
    $('#' + x).hidden = x !== id;
  });
};

let data;

const catName = c =>
  (c.parent_id
    ? (data.categories.find(p => p.id === c.parent_id)?.name || '') + ' / '
    : '') + c.name;

function list() {
  const id = +$('#cat').value;

  const ids = data.categories
    .filter(c => c.id === id || c.parent_id === id)
    .map(c => c.id);

  const items = data.entries.filter(e =>
    !id || ids.includes(e.category_id)
  );

  $('#list').innerHTML = items.map(e => `
    <button class="card stone" data-id="${e.id}">
      ${e.image ? `<img src="${esc(e.image)}" alt="">` : ''}
      <b>${esc(e.name)}</b>
      ${e.label ? `<span class="label">${esc(e.label)}</span>` : ''}
    </button>
  `).join('') || '<p>No downloads here yet.</p>';
}

$('#list').onclick = ev => {
  const e = data.entries.find(
    x => x.id == ev.target.closest('[data-id]')?.dataset.id
  );

  if (!e) return;

  $('#dlg').innerHTML = `
    <h2>${esc(e.name)}</h2>
    <pre>${esc(e.description)}</pre>
    ${e.update_info
      ? `<p><b>Update:</b> ${esc(e.update_info)}</p>`
      : ''}
    <a class="btn" href="${esc(e.url)}" target="_blank" rel="noopener">
      Download
    </a>
    <form method="dialog">
      <button class="stone">Close</button>
    </form>
  `;

  $('#dlg').showModal();
};

const pass = () => {
  try {
    localStorage.setItem('confirmed', data.settings.username);
  } catch {}
  show('menu');
};

$('#follow').onclick = () => {
  $('#after').hidden = false;
};

$('#go').onclick = $('#already').onclick = pass;

$('#open').onclick = () => show('lib');
$('#back').onclick = () => show('menu');
$('#cat').onchange = list;

fetch(`${API}/api/data`)
  .then(r => {
    if (!r.ok) throw new Error('API request failed');
    return r.json();
  })
  .then(d => {
    data = d;

    const s = d.settings;

    document.title = s.title;

    document.querySelectorAll('.t').forEach(x => {
      x.textContent = s.title;
    });

    document.querySelectorAll('.d').forEach(x => {
      x.textContent = s.description;
    });

    $('#user').textContent = s.username;
    $('#follow').href = s.profile;

    $('#cat').innerHTML =
      '<option value="0">All categories</option>' +
      d.categories.map(c =>
        `<option value="${c.id}">${esc(catName(c))}</option>`
      ).join('');

    list();

    let ok;

    try {
      ok = localStorage.getItem('confirmed') === s.username;
    } catch {}

    show(ok ? 'menu' : 'gate');
  })
  .catch(error => {
    console.error(error);
    document.querySelector('main').textContent =
      'Could not load. Refresh to try again.';
  });
