// Chrome: API расширений доступен как chrome.*, Firefox — как browser.*
globalThis.browser ??= globalThis.chrome;

const I18N = {
  sr: {
    balance: 'Stanje', total: 'Potrošnja', addNumber: '+ Broj', refresh: 'Osveži', month: 'Mesec',
    months: ['Januar','Februar','Mart','April','Maj','Jun','Jul','Avgust','Septembar','Oktobar','Novembar','Decembar'],
    noNumbers: 'Nema sačuvanih brojeva. Otvorite „+ Broj“.', loading: 'Učitavanje…', updating: 'Osvežavanje…', updatedAt: 'Ažurirano: {time}',
    creditUntil: 'kredit do', activeAddons: 'Aktivni dodaci', totalLabel: 'Ukupno',
    removeTitle: 'Ukloni broj', renameTitle: 'Promeni ime', namePlaceholder: 'Ime (nije obavezno)', removeConfirm: 'Ukloniti {n}?',
    sessionExpired: 'Moguće je da je sesija istekla — prijavite se ponovo preko „+ Broj“.',
    enterNumber: 'MTS broj (npr. 0641234567)', sendSms: 'Pošalji SMS', sending: 'Slanje…', badNumber: 'Proverite broj: npr. 0641234567', smsCodeFor: 'Kod iz SMS-a za',
    confirm: 'Potvrdi', cancel: 'Otkaži', noPending: 'Nema prijave na čekanju',
    noAccess: 'Proširenje nema pristup sajtu moj.mts.rs.', grantAccess: 'Dozvoli pristup',
  },
  ru: {
    balance: 'Баланс', total: 'Расходы', addNumber: '+ Номер', refresh: 'Обновить', month: 'Месяц',
    months: ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'],
    noNumbers: 'Нет сохранённых номеров. Откройте «+ Номер».', loading: 'Загрузка…', updating: 'Обновляю…', updatedAt: 'Обновлено: {time}',
    creditUntil: 'кредит до', activeAddons: 'Активные дополнения', totalLabel: 'Всего',
    removeTitle: 'Удалить номер', renameTitle: 'Изменить имя', namePlaceholder: 'Имя (необязательно)', removeConfirm: 'Удалить {n}?',
    sessionExpired: 'Возможно, сессия истекла — войдите заново через «+ Номер».',
    enterNumber: 'Номер MTS (напр. 0641234567)', sendSms: 'Отправить SMS', sending: 'Отправляю…', badNumber: 'Проверьте номер: например, 0641234567', smsCodeFor: 'Код из SMS для',
    confirm: 'Подтвердить', cancel: 'Отмена', noPending: 'Нет ожидающего входа',
    noAccess: 'У расширения нет доступа к сайту moj.mts.rs.', grantAccess: 'Разрешить доступ',
  },
  en: {
    balance: 'Balance', total: 'Spending', addNumber: '+ Number', refresh: 'Refresh', month: 'Month',
    months: ['January','February','March','April','May','June','July','August','September','October','November','December'],
    noNumbers: 'No saved numbers. Open “+ Number”.', loading: 'Loading…', updating: 'Updating…', updatedAt: 'Updated: {time}',
    creditUntil: 'credit until', activeAddons: 'Active add-ons', totalLabel: 'Total',
    removeTitle: 'Remove number', renameTitle: 'Rename', namePlaceholder: 'Name (optional)', removeConfirm: 'Remove {n}?',
    sessionExpired: 'The session may have expired — sign in again via “+ Number”.',
    enterNumber: 'MTS number (e.g. 0641234567)', sendSms: 'Send SMS', sending: 'Sending…', badNumber: 'Check the number, e.g. 0641234567', smsCodeFor: 'SMS code for',
    confirm: 'Confirm', cancel: 'Cancel', noPending: 'No pending sign-in',
    noAccess: 'The extension has no access to moj.mts.rs.', grantAccess: 'Allow access',
  },
};
let LANG = 'en';
const t = (k, vars = {}) => String(I18N[LANG][k] ?? I18N.en[k] ?? k).replace(/\{(\w+)\}/g, (_, v) => vars[v] ?? '');
async function initLang() {
  const { lang } = await browser.storage.local.get('lang');
  const ui = (browser.i18n.getUILanguage() || 'en').slice(0, 2);
  LANG = I18N[lang] ? lang : I18N[ui] ? ui : 'en';
}
const setLang = (l) => { LANG = l; return browser.storage.local.set({ lang: l }); };
