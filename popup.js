const $ = (s) => document.querySelector(s);
const content = $('#content');
let tab = 'balance';

// DOM-хелпер: все значения попадают в textContent/атрибуты.
const h = (tag, props = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el[k] = v;
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
};
const setContent = (...nodes) => content.replaceChildren(...nodes.flat());
const ul = (items) => (items.length ? h('ul', {}, items) : null);

let names = {}; // msisdn → имя, заполняется в render()
const label = (msisdn) => (names[msisdn] ? `${names[msisdn]} (${local(msisdn)})` : local(msisdn));

// заголовок карточки: имя и номер; ✎ меняет имя на месте, без перезагрузки данных
function heading(msisdn) {
  const name = names[msisdn];
  const edit = () => {
    const input = h('input', { class: 'name', maxlength: '30', placeholder: t('namePlaceholder') });
    input.value = name || '';
    let done = false;
    const finish = async (keep) => {
      if (done) return;
      done = true;
      if (keep) {
        names[msisdn] = input.value.trim();
        await renameNumber(msisdn, names[msisdn]);
      }
      input.parentNode.replaceWith(heading(msisdn));
    };
    input.onblur = () => finish(true);
    input.onkeydown = (e) => {
      if (e.key !== 'Enter' && e.key !== 'Escape') return;
      e.preventDefault(); // иначе Escape закроет popup
      finish(e.key === 'Enter');
    };
    title.parentNode.replaceChildren(input);
    input.focus();
  };
  const title = h('span', {}, name || local(msisdn), name ? h('span', { class: 'muted number', text: local(msisdn) }) : null);
  return h('h3', {}, title,
    h('span', {},
      h('span', { class: 'x', title: t('renameTitle'), text: '✎', onclick: edit }),
      h('span', { class: 'x', title: t('removeTitle'), 'data-rm': msisdn, text: '✕' })));
}

// отказ во входе: 401 на любом запросе или отклонённый refresh-токен (OAuth invalid_grant)
const isAuthError = (err) => /^401:|invalid_grant/.test(err);
const errorBlock = (err) => h('div', { class: 'err' }, err,
  isAuthError(err) ? [h('br'), h('span', { class: 'muted', text: t('sessionExpired') })] : null);
const card = (msisdn, body, err) => h('div', { class: 'card', 'data-n': msisdn },
  heading(msisdn),
  err ? errorBlock(err) : body ?? null);
// меняем всё под заголовком: сам заголовок не трогаем, чтобы не прервать ввод имени
function setBody(el, nodes) {
  while (el.children.length > 1) el.lastChild.remove();
  el.append(...nodes.flat(Infinity).filter(Boolean));
}

// месяцы
const sel = $('#month');
sel.value = new Date().getMonth() + 1;
sel.onchange = render;
function applyLang() {
  const cur = sel.value || new Date().getMonth() + 1;
  sel.length = 0;
  I18N[LANG].months.forEach((n, i) => sel.add(new Option(n, i + 1)));
  sel.value = cur;
  document.querySelectorAll('[data-i]').forEach((el) => (el.textContent = t(el.dataset.i)));
  $('#refresh').title = t('refresh');
  document.documentElement.lang = LANG;
  $('#lang').value = LANG;
}
$('#lang').onchange = async (e) => { await setLang(e.target.value); applyLang(); render(); };

const setTab = (name) => {
  tab = name;
  document.querySelectorAll('nav [data-tab]').forEach((x) => x.classList.toggle('active', x.dataset.tab === name));
  render();
};
document.querySelectorAll('nav [data-tab]').forEach((b) => (b.onclick = () => setTab(b.dataset.tab)));
$('#refresh').onclick = render;
content.onclick = async (e) => {
  const m = e.target.dataset?.rm;
  if (m && confirm(t('removeConfirm', { n: label(m) }))) { await removeNumber(m); render(); }
};

// API отдаёт даты как «14.03.2027.» и «2027-03-14»: показываем ДД.ММ.ГГГГ, незнакомый формат — как есть
function parseDate(value) {
  const iso = /^(\d{4})-(\d\d)-(\d\d)/.exec(value);
  const sr = /^(\d\d)\.(\d\d)\.(\d{4})/.exec(value);
  const [y, m, d] = iso ? iso.slice(1) : sr ? sr.slice(1).reverse() : [];
  return y ? { y, m, d } : null;
}
const formatDate = (value) => {
  const p = parseDate(value);
  return p ? `${p.d}.${p.m}.${p.y}` : String(value ?? '');
};
// дата окончания: подсвечиваем, если осталось меньше недели или срок уже прошёл
function expiry(value) {
  const p = parseDate(value);
  const now = new Date();
  const days = p && (Date.UTC(p.y, p.m - 1, p.d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5;
  return h('span', { class: p && days < 7 ? 'soon' : 'muted', text: formatDate(value) });
}

function balanceBody(d) {
  const bonuses = (d.details.bonuses || []).map((b) =>
    h('li', { text: `${b.description}: ${b.totalFormatted} ${b.unit === 'MIN' && b.totalFormatted === 'Neograničeno' ? '' : b.unit}`.trimEnd() }));
  const addons = d.addons.map((x) =>
    h('li', {}, `${x.name}: `, h('span', { class: 'muted', text: `${formatDate(x.startDate)} → ` }), expiry(x.endDate)));
  return [
    h('div', {}, h('b', { text: `${d.details.balanceFormatted} RSD` }), ' ',
      h('span', { class: 'muted', text: `(${t('creditUntil')} ` }),
      expiry(d.details.creditExpireDate),
      h('span', { class: 'muted', text: ')' })),
    ul(bonuses),
    h('div', { class: 'muted', text: `${t('activeAddons')}: ${addons.length ? '' : '—'}`.trimEnd() }),
    ul(addons),
  ];
}

// когда получены данные: сегодня — только время, иначе дата и время
function stamp(at) {
  const d = new Date(at);
  const two = (n) => String(n).padStart(2, '0');
  const time = `${two(d.getHours())}:${two(d.getMinutes())}`;
  const day = `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()}`;
  return d.toDateString() === new Date().toDateString() ? time : `${day} ${time}`;
}
const note = (text) => h('div', { class: 'muted stamp', text });

// prev — прошлый удачный ответ: его показываем во время загрузки и при ошибке
function balanceContent({ data, error }, prev) {
  if (data) return [balanceBody(data), note(t('updatedAt', { time: stamp(Date.now()) }))];
  const old = prev ? [balanceBody(prev.data), note(t('updatedAt', { time: stamp(prev.at) }))] : [];
  if (error) return [old, errorBlock(error)];
  return prev ? [old, note(t('updating'))] : [note(t('loading'))];
}

function totalCard({ msisdn, data: d, error }) {
  if (error) return card(msisdn, null, error);
  const stats = (d?.stats || []).map((x) => {
    const desc = x.description && x.description !== '/' ? ` (${x.description})` : '';
    return h('li', { text: `${x.title}${desc}: ${x.costFormatted} RSD` });
  });
  return card(msisdn, [
    h('div', {}, `${t('totalLabel')}: `, h('b', { text: `${d?.totalPriceFormatted ?? '0,00'} RSD` })),
    ul(stats),
  ]);
}

let renderId = 0;
async function render() {
  const id = ++renderId;
  $('#monthbar').hidden = tab !== 'total';
  const allowed = await browser.permissions.contains(ACCESS);
  if (id !== renderId) return;
  if (!allowed) return renderNoAccess();
  if (tab === 'login') return renderLogin();
  const s = await load();
  if (!Object.keys(s.numbers).length) return setContent(h('p', { class: 'muted', text: t('noNumbers') }));
  names = Object.fromEntries(Object.entries(s.numbers).map(([m, x]) => [m, x.name]));
  if (tab === 'balance') return renderBalances(id, s.numbers);
  setContent(h('p', { class: 'muted', text: t('loading') }));
  const res = await getTotals(Number(sel.value));
  if (id !== renderId) return; // пока грузилось, запущен более новый render
  setContent(res.map(totalCard));
}

async function renderBalances(id, numbers) {
  const cards = Object.fromEntries(Object.entries(numbers).map(([msisdn, n]) => {
    const el = card(msisdn);
    setBody(el, balanceContent({}, n.balance));
    return [msisdn, el];
  }));
  setContent(Object.values(cards));
  const res = await getBalances();
  if (id !== renderId) return;
  for (const r of res) if (cards[r.msisdn]) setBody(cards[r.msisdn], balanceContent(r, numbers[r.msisdn].balance));
}

function renderNoAccess() {
  $('#monthbar').hidden = true;
  setContent(h('form', { onsubmit: (ev) => ev.preventDefault() },
    h('div', { text: t('noAccess') }),
    // request() работает только прямо из клика, поэтому без await перед ним
    h('button', { type: 'button', text: t('grantAccess'), onclick: () => browser.permissions.request(ACCESS).then(render) })));
}

async function renderLogin() {
  const s = await load();
  const err = h('div', { class: 'err' });
  if (s.pending) {
    const cancel = h('button', { type: 'button', text: t('cancel'), onclick: async () => { await cancelPending(); renderLogin(); } });
    setContent(h('form', {
      onsubmit: async (ev) => {
        ev.preventDefault();
        try {
          const data = new FormData(ev.target);
          await confirmOtp(data.get('otp'), data.get('name'));
          setTab('balance');
        }
        catch (e) { err.textContent = e.message; }
      },
    },
    h('div', {}, `${t('smsCodeFor')} `, h('b', { text: s.pending })),
    h('input', { name: 'otp', inputmode: 'numeric', autocomplete: 'one-time-code', required: '' }),
    h('input', { name: 'name', maxlength: '30', placeholder: t('namePlaceholder') }),
    h('button', { text: t('confirm') }), cancel, err));
  } else {
    const send = h('button', { text: t('sendSms') });
    setContent(h('form', {
      onsubmit: async (ev) => {
        ev.preventDefault();
        if (send.disabled) return; // повторный клик не должен отправить вторую SMS
        const number = new FormData(ev.target).get('n');
        send.disabled = true;
        send.textContent = t('sending');
        err.textContent = '';
        try { await requestOtp(number); renderLogin(); }
        catch (e) {
          err.textContent = e.message;
          send.disabled = false;
          send.textContent = t('sendSms');
        }
      },
    },
    h('div', { text: t('enterNumber') }),
    h('input', { name: 'n', type: 'tel', required: '' }),
    send, err));
  }
  content.querySelector('input')?.focus();
}

initLang().then(() => { applyLang(); render(); });
