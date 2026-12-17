const testConfig = "# Основные настройки сервера\nNODE_ENV=production\nPORT=3000\nappName=MyService\nBACKUP_PORT=70000\n\n# Сеть и контакты\nAPI_URL=https://api.myapp.ru\nWRONG_URL=ftp://files.local\nADMIN_EMAIL=dev@company.ru\nSUPPORT_EMAIL=broken-mail@site\n\n# Секреты и ключи\nJWT_SECRET=Str0ng!Pass99\nDB_PASSWORD=qwerty\nSTRIPE_API_KEY=\"Sk_Live_987654321\"\nNODE_ENV=staging\nBROKEN LINE WITHOUT EQUALS";
const input = document.getElementById('source');
const filtering = document.getElementById('errors');
const table = document.getElementById('results');
const template = document.getElementById('result-text');
const note = document.getElementById('message');

const portInRange = value => /^[0-9]+$/.test(value) && +value >= 1 && +value <= 65535;
const isEmail = value => /^[^\s@]+@[a-z\d-]+(?:\.[a-z\d-]+)*\.[a-z]{2,}$/i.test(value);
const isSecret = value => /^(?=.*\d)(?=.*[A-Z])(?=.*[a-z])[^\s]{10,}$/.test(value);

function isUrl(value) {
  if (!/^https?:\/\/[^\s]+$/i.test(value)) return false;
  try {
    const url = new URL(value);
    if (url.username || url.password) return false;
    return /^(localhost|(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z]{2,})$/i.test(url.hostname);
  } catch {
    return false;
  }
}

const rules = [
  [/PORT$/, portInRange, 'Порт вне диапазона 1–65535 или содержит посторонние символы'],
  [/URL$/, isUrl, 'Адрес должен начинаться с http:// или https:// и содержать домен'],
  [/EMAIL/, isEmail, 'Отсутствует корректный адрес почты'],
  [/(SECRET|PASSWORD|TOKEN|KEY)$/, isSecret, 'Слишком простой секрет'],
];

function readConfig(text) {
  const declared = new Map();
  return text.split(/\r\n|[\r\n]/).flatMap((raw, index) => {
    if (/^\s*(#|$)/.test(raw)) return [];
    const line = index + 1;
    const parsed = /^\s*(?<key>[^=]+?)\s*=\s*(?<value>.*)$/.exec(raw);
    if (!parsed || !parsed.groups.key.trim()) {
      return [{ line, key: '—', value: raw, issues: ['Синтаксическая ошибка'], parseFailed: true }];
    }

    const key = parsed.groups.key.trim();
    const value = parsed.groups.value.trim().replace(/^(?:"(.*)"|'(.*)')$/, '$1$2').trim();
    const issues = [];
    if (!/^[A-Z][A-Z_\d]*$/.test(key)) issues.push('Используйте заглавные латинские буквы');
    if (declared.has(key)) issues.push(`Дубликат ключа. Первое объявление: строка ${declared.get(key)}`);
    else declared.set(key, line);
    if (value === '') issues.push('Значение обязательно');
    else for (const [pattern, passes, reason] of rules) {
      if (pattern.test(key) && !passes(value)) issues.push(reason);
    }
    return [{ line, key, value, issues }];
  });
}

function createResult(item) {
  const tr = document.createElement('tr');
  if (item.issues.length) tr.classList.add('problem');
  for (const value of [item.line, item.key, item.value || '—', item.issues.join(' · ') || 'OK']) {
    tr.insertCell().textContent = value;
  }
  return tr;
}

function makeExample(text) {
  return text
    .replace(/^((?![ \t]*#)[^=\r\n]*(?:SECRET|PASSWORD|TOKEN|KEY)[ \t]*=).*$/gim, '$1CHANGE_ME')
    .replace(/^((?![ \t]*#|[^=\r\n]*(?:SECRET|PASSWORD|TOKEN|KEY)[ \t]*=)[^=\r\n]*EMAIL[^=\r\n]*=).*$/gim, '$1admin@example.com');
}

let lastReport = [];
function report() {
  const issues = lastReport.filter(row => row.issues.length);
  const metrics = {
    total: lastReport.length,
    valid: lastReport.length - issues.length,
    bad: issues.length,
    syntax: issues.filter(row => row.parseFailed).length,
  };
  for (const [name, count] of Object.entries(metrics)) {
    document.querySelector(`[data-count="${name}"]`).textContent = count;
  }
  table.replaceChildren(...(filtering.value === 'all' ? lastReport : issues).map(createResult));
}

function getButton(id, handler) {
  document.getElementById(id).addEventListener('click', handler);
}

getButton('sample', () => { input.value = testConfig; });
getButton('inspect', () => {
  lastReport = readConfig(input.value);
  report();
});
filtering.addEventListener('change', report);
getButton('build', () => {
  template.textContent = makeExample(input.value);
  note.textContent = '';
  document.getElementById('export').hidden = false;
});
getButton('copy', async () => {
  try {
    await navigator.clipboard.writeText(template.textContent);
    note.textContent = 'Текст в буфере обмена';
  } catch {
    note.textContent = 'Копирование запрещено браузером';
  }
});
getButton('download', () => {
  const url = URL.createObjectURL(new Blob([template.textContent], { type: 'text/plain' }));
  const file = Object.assign(document.createElement('a'), { href: url, download: '.env.example' });
  file.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
