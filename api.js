// Порт mts-balance.mjs: неофициальный API moj.mts.rs. Хранилище — browser.storage.local.
const BASE = 'https://moj.mts.rs/hybris';
const API = `${BASE}/mtscommercewebservices/v2/mtsB2CSelfcare`;
const CLIENT_ID = 'origami_web_client';
// доступ к сайту: в Firefox пользователь может его не выдать или отключить
const ACCESS = { origins: [`${BASE.split('/').slice(0, 3).join('/').replace(/:\d+$/, '')}/*`] };
// Константы веб-клиента moj.mts.rs (из run.sh)
const BASIC = 'b3JpZ2FtaV9hdXRoX2NsaWVudDo1TkpAWVdVWnBtMjM=';
const VERIFIER = 'Agk0KWTDyz8JuNWtBb0UfrvXyqdfgUPHll9xWOyRsp0';

// 064…, 64…, +381 64…, 00381 64… → 064…
const local = (n) => n.replace(/\D/g, '').replace(/^00/, '').replace(/^381/, '').replace(/^0?/, '0');
const intl = (n) => '381' + local(n).replace(/^0/, '');

async function load() {
  const { state } = await browser.storage.local.get('state');
  return state || { deviceId: null, numbers: {}, pending: null };
}
const save = (state) => browser.storage.local.set({ state });
// Любое изменение state — только здесь: читаем свежее и пишем под блокировкой
const update = (change) => navigator.locks.request('state', async () => {
  const s = await load();
  change(s);
  await save(s);
});

async function call(url, opts = {}) {
  const res = await fetch(url, { ...opts, headers: { Accept: 'application/json', ...opts.headers } });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status}: ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

const token = (params, headers = {}) =>
  call(`${BASE}/authorizationserver/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...headers },
    body: new URLSearchParams(params),
  });

const access = (res) => ({ access_token: res.access_token, expires: Date.now() + res.expires_in * 1000 });

// Шаг 1: отправить SMS
async function requestOtp(number) {
  if (!/^06\d{6,8}$/.test(local(number))) throw new Error(t('badNumber'));
  const s = await load();
  const deviceId = s.deviceId || btoa('xjLvBb-w-' + crypto.randomUUID());
  const anon = await token({ grant_type: 'client_credentials' }, { Authorization: `Basic ${BASIC}` });
  const q = new URLSearchParams({ msisdn: local(number), platform: 'WEB', clientId: CLIENT_ID });
  await call(`${API}/otp?${q}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${anon.access_token}`, 'Client-Id': deviceId },
  });
  // popup может закрыться, пока приходит SMS
  await update((s) => { s.deviceId = deviceId; s.pending = local(number); });
}

// Шаг 2: подтвердить код
async function confirmOtp(otp, name = '') {
  const s = await load();
  if (!s.pending) throw new Error(t('noPending'));
  const q = new URLSearchParams({ otp: otp.trim(), msisdn: s.pending, clientId: CLIENT_ID });
  const { code } = await call(`${API}/auth/login/otp?${q}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Client-Id': s.deviceId },
  });
  const res = await token({ grant_type: 'authorization_code', code, code_verifier: VERIFIER, client_id: CLIENT_ID });
  await update((fresh) => {
    const msisdn = intl(s.pending);
    // при повторном входе без имени прежнее остаётся
    fresh.numbers[msisdn] = {
      name: name.trim() || fresh.numbers[msisdn]?.name,
      refresh_token: res.refresh_token, ...access(res), saved: new Date().toISOString(),
    };
    fresh.pending = null;
  });
}

const cancelPending = () => update((s) => { s.pending = null; });
const removeNumber = (msisdn) => update((s) => { delete s.numbers[msisdn]; });
const renameNumber = (msisdn, name) => update((s) => { if (s.numbers[msisdn]) s.numbers[msisdn].name = name; });

// Обновляем access-токен только после истечения: на обновление сразу после входа сервер
// возвращает тот же токен, уже отозванный. Обмены одного номера идут по очереди,
// новые токены сохраняются сразу: popup может закрыться в любой момент.
const accessToken = (msisdn) => navigator.locks.request(`token:${msisdn}`, async () => {
  const n = (await load()).numbers[msisdn];
  if (!n) return null;   // номер успели удалить
  if (n.access_token && Date.now() < n.expires - 60000) return n.access_token;
  const used = n.refresh_token;
  const res = await token({ grant_type: 'refresh_token', refresh_token: used, client_id: CLIENT_ID });
  await update((s) => {
    // повторный вход во время обмена важнее: его токены не трогаем
    if (s.numbers[msisdn]?.refresh_token !== used) return;
    Object.assign(s.numbers[msisdn], access(res), { refresh_token: res.refresh_token || used });
  });
  return res.access_token;
});

const dropAccessToken = (msisdn) => update((s) => { delete s.numbers[msisdn]?.access_token; });

const get = (url, at) => call(url, { headers: { Authorization: `Bearer ${at}` } });

// Выполняет fn для каждого номера параллельно; возвращает [{msisdn, data|error}]
async function forEachNumber(fn) {
  const s = await load();
  const one = async (msisdn) => {
    try {
      const at = await accessToken(msisdn);
      return { msisdn, data: await fn(msisdn, at) };
    } catch (e) {
      return { msisdn, error: e.message };
    }
  };
  const numbers = Object.keys(s.numbers);
  const out = await Promise.all(numbers.map(one));
  // Сразу после входа сервер может отвечать «token was invalidated», а через несколько секунд уже нет.
  // Ждём, забываем токен и повторяем по одному номеру.
  for (const pause of [1000, 3000, 5000]) {
    const failed = [...out.keys()].filter((i) => out[i].error?.includes('InvalidBearerTokenError'));
    if (!failed.length) break;
    await new Promise((done) => setTimeout(done, pause));
    for (const i of failed) {
      await dropAccessToken(numbers[i]);
      out[i] = await one(numbers[i]);
    }
  }
  return out;
}

const fetchBalances = () => forEachNumber(async (msisdn, at) => {
  const [d, a] = await Promise.all([
    get(`${API}/selfcare/mobileservices/users/current/details?msisdn=${msisdn}&scv2=true`, at),
    get(`${API}/selfcare/users/current/addons/active?msisdn=${msisdn}`, at),
  ]);
  return { details: d, addons: (a?.categories || []).flatMap((c) => c.activated || []) };
});

// удачный ответ запоминаем: при следующем открытии он показывается сразу
async function getBalances() {
  const out = await fetchBalances();
  await update((s) => {
    for (const { msisdn, data } of out) {
      if (data && s.numbers[msisdn]) s.numbers[msisdn].balance = { data, at: Date.now() };
    }
  });
  return out;
}

// month: 1–12; API считает с 0
const getTotals = (month) => forEachNumber((msisdn, at) =>
  call(`${API}/selfcare/mobileservices/users/current/statistics/total`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${at}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ msisdn, month: month - 1 }),
  }));
