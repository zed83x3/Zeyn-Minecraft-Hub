const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let data;
async function api(path, body, method = body ? 'POST' : 'GET') {
  const r = await fetch('/api/' + path, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok) { alert(d.error); throw new Error(d.error); }
  return d;
}
async function load() {
  data = await api('data');
  $('#login').hidden = true; $('#panel').hidden = false;
  for (const [k, v] of Object.entries(data.settings)) $('#settings').elements[k].value = v;
  const opts = list => '<option value="">None</option>' + list.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  $('[name=parent_id]').innerHTML = opts(data.categories.filter(c => !c.parent_id));
  $('[name=category_id]').innerHTML = opts(data.categories);
  for (const [t, box] of [['categories', '#catrows'], ['entries', '#entryrows']])
    $(box).innerHTML = data[t].map((x, i) => `<div class="row" data-t="${t}" data-i="${i}"><span>${esc(x.name)}</span>${['Up', 'Down', 'Edit', 'Delete'].map(a => `<button class="stone" data-a="${a}">${a}</button>`).join('')}</div>`).join('');
}
$('#panel').addEventListener('click', async ev => {
  const a = ev.target.dataset.a; if (!a) return;
  const { t, i } = ev.target.closest('.row').dataset, n = +i, x = data[t][n];
  if (a === 'Edit') {
    const f = $('#' + t); f.reset();
    for (const el of f.elements) if (el.name) el.value = x[el.name] ?? '';
    return f.scrollIntoView();
  }
  if (a === 'Delete') { if (!confirm('Delete ' + x.name + '?')) return; await api(t + '?id=' + x.id, null, 'DELETE'); }
  else {
    const ids = data[t].map(r => r.id), j = n + (a === 'Up' ? -1 : 1);
    if (j < 0 || j >= ids.length) return;
    [ids[n], ids[j]] = [ids[j], ids[n]];
    await api(t + '/order', { ids });
  }
  load();
});
for (const id of ['settings', 'categories', 'entries']) {
  const f = $('#' + id);
  f.onsubmit = async ev => {
    ev.preventDefault();
    await api(id, Object.fromEntries(new FormData(f)));
    if (id !== 'settings') { f.reset(); f.querySelector('[type=hidden]').value = ''; if (f.elements.image) f.elements.image.value = ''; }
    await load(); alert('Saved');
  };
  f.onreset = () => f.querySelectorAll('[type=hidden]').forEach(e => e.value = '');
}
$('#file').onchange = async ev => {
  const file = ev.target.files[0]; if (!file) return;
  const img = await createImageBitmap(file), c = document.createElement('canvas');
  c.width = c.height = 400;
  const s = Math.min(img.width, img.height);
  c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 400, 400);
  $('[name=image]').value = c.toDataURL('image/jpeg', .8);
};
$('#login').onsubmit = async ev => { ev.preventDefault(); await api('login', Object.fromEntries(new FormData(ev.target))); ev.target.reset(); load(); };
$('#out').onclick = async () => { await api('logout', {}); location.reload(); };
api('data').then(() => fetch('/api/me')).then(r => r.ok && load());
