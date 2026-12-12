import { languages, randomWords } from './content.js';
import { Session, sprintDuration } from './session.js';
import { licenses, nextTatoebaRound, normalizePunctuation } from './tatoeba.js';

const byId = (id) => document.getElementById(id);
const languageButtons = [...document.querySelectorAll('[data-language]')];
const modeButtons = [...document.querySelectorAll('[data-mode]')];
const languageKeys = ['ru', 'en'];
const modeNames = { lesson: 'Урок', text: 'Текст', sprint: 'Спринт' };
const input = byId('typing-input');
const panel = byId('typing-panel');
const exercise = byId('exercise-text');
const picker = byId('lesson-picker');
const dialog = byId('progress-dialog');
const meter = byId('meter');
const repairToggle = byId('repair-errors');
// Keep one removable character in the textarea so mobile keyboards send Backspace.
const inputMarker = '\u200b';
const storageKey = 'kontur-typing-v1';
const recentSentenceLimit = 12;
const defaults = () => ({ lesson: 0, completed: {}, total: 0, best: 0, recent: [] });

let saved;
try {
  saved = JSON.parse(localStorage.getItem(storageKey));
} catch {
  saved = null;
}
const progress = Object.fromEntries(languageKeys.map((key) => [key, { ...defaults(), ...saved?.progress?.[key] }]));
let language = languageKeys.includes(saved?.language) ? saved.language : 'ru';
let mode = 'text';
repairToggle.checked = saved?.repairErrors !== false;
const textRounds = { ru: null, en: null };
const textHistory = Object.fromEntries(languageKeys.map((key) => {
  const history = saved?.textHistory?.[key];
  const index = history?.fallbackIndex;
  return [key, {
    recentSentences: Array.isArray(history?.recentSentences) ? history.recentSentences.slice(-recentSentenceLimit) : [],
    fallbackIndex: Number.isInteger(index) && index >= 0 && index < languages[key].texts.length ? index : 0,
  }];
}));
let textRequest;
let session;
let letterNodes;
let composing = false;
let flash = () => {};

// Keep typing available if WebGL or the optional visual module cannot load.
import('./scene.js').then(({ createScene }) => {
  flash = createScene(byId('scene'));
}).catch(() => byId('scene').classList.add('scene-fallback'));

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ language, progress, repairErrors: repairToggle.checked, textHistory }));
  } catch {
    // The session remains usable when browser storage is unavailable.
  }
}

function lessonIndex() {
  return progress[language].lesson;
}

function timeLabel(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function updateMetrics(now = performance.now()) {
  const { speed, wordsPerMinute, accuracy, errors, elapsed } = session?.stats(now)
    ?? { speed: 0, wordsPerMinute: 0, accuracy: null, errors: 0, elapsed: 0 };
  byId('speed').textContent = speed;
  byId('words-per-minute').textContent = wordsPerMinute;
  byId('accuracy').textContent = accuracy ?? '—';
  byId('percent').textContent = accuracy === null ? '' : '%';
  byId('errors').textContent = errors;
  const seconds = mode === 'sprint'
    ? Math.max(0, Math.ceil((sprintDuration - elapsed) / 1000))
    : Math.floor(elapsed / 1000);
  byId('time').textContent = timeLabel(seconds);
  const completion = mode === 'sprint' ? elapsed / sprintDuration : session ? session.correct / session.text.length : 0;
  const percent = Math.floor(Math.min(1, completion) * 100);
  meter.firstElementChild.style.width = `${percent}%`;
  meter.setAttribute('aria-valuenow', percent);
}

function renderText() {
  const fragment = document.createDocumentFragment();
  letterNodes = [];
  for (const part of session.text.match(/[^ ]+ */g)) {
    const word = document.createElement('span');
    word.className = 'word';
    for (const character of part) {
      const letter = document.createElement('span');
      letter.textContent = character;
      if (character === ' ') letter.classList.add('space');
      letterNodes.push(letter);
      word.append(letter);
    }
    fragment.append(word);
  }
  const end = document.createElement('span');
  end.textContent = inputMarker;
  letterNodes.push(end);
  fragment.lastElementChild.append(end);
  exercise.replaceChildren(fragment);
  byId('typing-description').textContent = session.text;
  letterNodes[0].classList.add('current');
}

function focusInput() {
  input.focus({ preventScroll: true });
}

function resetInput() {
  input.value = inputMarker;
  input.setSelectionRange(inputMarker.length, inputMarker.length);
}

function setHint(message, warning = false) {
  const hint = byId('typing-hint');
  if (hint.textContent !== message) hint.textContent = message;
  byId('hint-dot').classList.toggle('warning', warning);
}

function defaultHint() {
  if (mode === 'lesson') return languages[language].lessons[lessonIndex()][1];
  if (mode === 'sprint') return 'Таймер запустится с первого символа. Печатай слова через пробел.';
  return 'Набирай текст как есть. В нём есть заглавные буквы и знаки препинания.';
}

function sprintText() {
  return randomWords(languages[language].words, 12) + ' ';
}

function showTextSource(round) {
  const source = byId('text-source');
  source.replaceChildren();
  source.hidden = !round;
  if (!round) return;
  if (!round.sentences) {
    source.textContent = 'Не удалось получить предложения из Tatoeba. Загружен встроенный текст.';
    return;
  }
  source.append('Tatoeba · ');
  const licensesUsed = new Set();
  round.sentences.forEach(({ id, owner, license }, index) => {
    if (index) source.append(', ');
    const link = document.createElement('a');
    link.href = `https://tatoeba.org/en/sentences/show/${id}`;
    link.textContent = `${index + 1}. ${owner || 'Предложение'}`;
    source.append(link);
    licensesUsed.add(license);
  });
  for (const license of licensesUsed) {
    const link = document.createElement('a');
    link.href = licenses[license];
    link.textContent = license;
    source.append(' · ', link);
  }
  if (round.sentences.some(({ adapted }) => adapted)) source.append(' · Типографика адаптирована');
}

async function loadText() {
  const selectedLanguage = language;
  const history = textHistory[selectedLanguage];
  const request = new AbortController();
  textRequest = request;
  let round = await nextTatoebaRound(selectedLanguage, history.recentSentences, request.signal).catch(() => null);
  if (textRequest !== request || request.signal.aborted) return;

  if (round) {
    history.recentSentences = [...history.recentSentences, ...round.sentences.map(({ text }) => text)].slice(-recentSentenceLimit);
  } else {
    const texts = languages[selectedLanguage].texts;
    round = { text: texts[history.fallbackIndex] };
    history.fallbackIndex = (history.fallbackIndex + 1) % texts.length;
  }
  textRounds[selectedLanguage] = round;
  textRequest = null;
  save();
  start();
}

function start() {
  textRequest?.abort();
  textRequest = null;
  const content = languages[language];
  const round = mode === 'text' ? textRounds[language] : null;
  const loading = mode === 'text' && !round;
  const index = lessonIndex();
  byId('exercise-label').textContent = {
    lesson: `УРОК ${String(index + 1).padStart(2, '0')} / ${String(content.lessons.length).padStart(2, '0')}`,
    text: 'СВОБОДНАЯ ПЕЧАТЬ',
    sprint: 'ИСПЫТАНИЕ НА СКОРОСТЬ',
  }[mode];
  byId('exercise-name').textContent = {
    lesson: content.lessons[index][0],
    text: 'Текст целиком',
    sprint: 'Спринт · 30 секунд',
  }[mode];
  byId('exercise-controls').hidden = mode !== 'lesson';
  byId('change-text').hidden = mode !== 'text';
  byId('change-text').disabled = loading;
  byId('restart').disabled = loading;
  picker.replaceChildren(...content.lessons.map(([title], lesson) => {
    const option = new Option(`Урок ${lesson + 1}`, lesson);
    option.title = title;
    return option;
  }));
  picker.value = index;
  byId('previous').disabled = index === 0;
  byId('next').disabled = index === content.lessons.length - 1;
  byId('result').hidden = true;
  resetInput();
  input.lang = language;
  input.disabled = loading;
  panel.setAttribute('aria-busy', loading);
  showTextSource(round);
  if (loading) {
    session = null;
    byId('typing-description').textContent = '';
    exercise.textContent = 'Загрузка предложений…';
    setHint('Загружаем предложения из Tatoeba.');
    void loadText();
  } else {
    const text = mode === 'lesson' ? content.lessons[index][2] : mode === 'text' ? round.text : sprintText();
    session = new Session(text, mode, repairToggle.checked);
    renderText();
    setHint(defaultHint());
  }
  updateMetrics();
  languageButtons.forEach((button) => button.setAttribute('aria-pressed', button.dataset.language === language));
  modeButtons.forEach((button) => button.setAttribute('aria-pressed', button.dataset.mode === mode));
}

function changeLesson(index) {
  if (!languages[language].lessons[index] || index === lessonIndex()) return;
  progress[language].lesson = index;
  save();
  start();
}

function changeText() {
  textRounds[language] = null;
  start();
}

function finish(now) {
  const stats = session.stats(now);
  const data = progress[language];
  const title = byId('exercise-name').textContent;
  const passed = mode === 'lesson' && stats.accuracy >= 90;
  const record = stats.speed > data.best;
  data.total++;
  data.best = Math.max(data.best, stats.speed);
  data.recent.unshift({ title, mode, speed: stats.speed, accuracy: stats.accuracy });
  data.recent.length = Math.min(6, data.recent.length);
  if (passed) data.completed[lessonIndex()] = Math.max(data.completed[lessonIndex()] || 0, stats.accuracy);
  save();

  byId('result-title').textContent = passed ? 'Урок пройден!' : mode === 'sprint' ? 'Время вышло!' : 'Упражнение завершено!';
  byId('result-detail').textContent = mode === 'lesson' && !passed
    ? 'Для зачёта урока нужна точность 90%. Попробуй печатать чуть медленнее.'
    : `${session.correct} верных знаков · ${stats.accuracy ?? 0}% точности${record ? ' · Новый рекорд' : ''}`;
  byId('continue').textContent = mode === 'lesson' && passed && lessonIndex() < languages[language].lessons.length - 1
    ? 'Следующий урок' : mode === 'text' ? 'Другой текст' : 'Ещё раз';
  byId('continue').dataset.next = String(mode === 'lesson' && passed && lessonIndex() < languages[language].lessons.length - 1);
  byId('result').hidden = false;
  letterNodes[session.position]?.classList.remove('current', 'error');
  setHint('Результат сохранён в прогрессе.');
  updateMetrics(now);
  if (document.activeElement === input) byId('continue').focus({ preventScroll: true });
  flash(1.3);
}

const repairHint = 'Удали неверные символы клавишей Backspace и набери их заново.';

function moveCaret(previous) {
  previous.classList.remove('current');
  const next = letterNodes[session.position];
  next.classList.add('current');
  next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function typeCharacter(character) {
  if (!session || session.ended !== null) return;
  if (mode === 'text') character = normalizePunctuation(character);
  const now = performance.now();
  const current = letterNodes[session.position];
  const outcome = session.type(character, now);
  if (outcome === 'finished') {
    finish(now);
    return;
  }
  if (outcome === 'blocked') {
    setHint(repairHint, true);
    return;
  }
  if (outcome === 'error') {
    const wrongLayout = language === 'ru' ? /^[a-z]$/i.test(character) : /^[а-яё]$/i.test(character);
    if (session.repairErrors) {
      current.textContent = character === ' ' ? '·' : character;
      current.classList.add('mistake');
      moveCaret(current);
    } else {
      current.classList.add('error');
    }
    const layoutHint = `Переключи системную раскладку на ${language === 'ru' ? 'русскую' : 'английскую'}.`;
    const errorHint = session.repairErrors ? repairHint : 'Попробуй ещё раз. Продолжай с выделенного символа.';
    setHint(wrongLayout ? `${layoutHint} ${errorHint}` : errorHint, true);
  } else {
    current.classList.remove('current', 'error');
    current.classList.add('done');
    if (session.ended !== null) {
      finish(now);
      return;
    }
    if (mode === 'sprint' && session.textComplete) {
      session.replaceText(sprintText());
      renderText();
    } else {
      moveCaret(current);
    }
    if (session.mistakes.size) setHint(repairHint, true);
    else setHint(mode === 'sprint' ? 'Держи ровный темп. Новые слова появятся автоматически.' : defaultHint());
    flash(.17);
  }
  updateMetrics(now);
}

function backspace() {
  if (!session || session.ended !== null) return;
  const now = performance.now();
  if (session.expire(now)) {
    finish(now);
    return;
  }
  const current = letterNodes[session.position];
  if (session.erase()) {
    const restored = letterNodes[session.position];
    restored.textContent = session.text[session.position];
    restored.classList.remove('done', 'mistake');
    moveCaret(current);
    updateMetrics(now);
  } else {
    current.classList.remove('error');
  }
  if (session.mistakes.size) setHint(repairHint, true);
  else setHint(defaultHint());
}

function renderProgress() {
  const data = progress[language];
  byId('progress-language').textContent = languages[language].name.toUpperCase();
  const stats = [
    ['ТРЕНИРОВОК', data.total],
    ['УРОКИ', `${Object.keys(data.completed).length}/${languages[language].lessons.length}`],
    ['РЕКОРД, ЗН/МИН', data.best],
  ];
  byId('progress-metrics').replaceChildren(...stats.map(([name, value]) => {
    const item = document.createElement('div');
    const label = document.createElement('small');
    const number = document.createElement('strong');
    label.textContent = name;
    number.textContent = value;
    item.append(label, number);
    return item;
  }));
  byId('progress-lessons').replaceChildren(...languages[language].lessons.map(([title], index) => {
    const item = document.createElement('li');
    const name = document.createElement('span');
    const score = document.createElement('span');
    name.textContent = `${index + 1}. ${title}`;
    const result = data.completed[index];
    score.textContent = result ? `${result}%` : '—';
    score.classList.toggle('passed', Boolean(result));
    item.append(name, score);
    return item;
  }));
  const recent = byId('recent-results');
  if (!data.recent.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'Заверши первую тренировку, чтобы увидеть результат.';
    recent.replaceChildren(empty);
    return;
  }
  recent.replaceChildren(...data.recent.map(({ title, mode: resultMode, speed, accuracy }) => {
    const row = document.createElement('div');
    row.className = 'recent-result';
    const label = document.createElement('span');
    const score = document.createElement('strong');
    label.textContent = `${modeNames[resultMode]} · ${title}`;
    score.textContent = `${speed} зн/мин · ${accuracy ?? 0}%`;
    row.append(label, score);
    return row;
  }));
}

for (const button of languageButtons) {
  button.addEventListener('click', () => {
    if (language === button.dataset.language) return;
    language = button.dataset.language;
    save();
    start();
  });
}
for (const button of modeButtons) {
  button.addEventListener('click', () => {
    if (mode === button.dataset.mode) return;
    mode = button.dataset.mode;
    start();
  });
}
byId('previous').addEventListener('click', () => changeLesson(lessonIndex() - 1));
byId('next').addEventListener('click', () => changeLesson(lessonIndex() + 1));
picker.addEventListener('change', () => changeLesson(Number(picker.value)));
byId('change-text').addEventListener('click', changeText);
repairToggle.addEventListener('change', () => {
  save();
  if (session) start();
});
byId('restart').addEventListener('click', () => { start(); focusInput(); });
byId('continue').addEventListener('click', (event) => {
  if (event.currentTarget.dataset.next === 'true') changeLesson(lessonIndex() + 1);
  else if (mode === 'text') changeText();
  else start();
  focusInput();
});
byId('open-progress').addEventListener('click', () => {
  renderProgress();
  dialog.showModal();
});
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) {
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  }
});
panel.addEventListener('click', () => {
  if (session?.ended === null) focusInput();
});
input.addEventListener('paste', (event) => event.preventDefault());
input.addEventListener('drop', (event) => event.preventDefault());
input.addEventListener('compositionstart', () => { composing = true; });
input.addEventListener('compositionend', () => {
  composing = false;
  consumeInput();
});
function consumeInput() {
  const value = input.value.replace(/[\u200b\r\n]/g, '').normalize('NFC');
  resetInput();
  for (const character of value) typeCharacter(character);
}
input.addEventListener('input', (event) => {
  if (composing || event.isComposing) return;
  if (event.inputType === 'deleteContentBackward') {
    resetInput();
    backspace();
  } else if (event.inputType === 'insertFromPaste' || event.inputType === 'insertFromDrop') {
    resetInput();
  } else {
    consumeInput();
  }
});
document.addEventListener('keydown', (event) => {
  if (!session || dialog.open || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    start();
    focusInput();
    return;
  }
  if (session.ended !== null) return;
  if (event.target !== input && event.target instanceof Element) {
    if (event.target.closest('input:not([type="checkbox"]), textarea, select, [contenteditable]')) return;
    if (event.key === ' ' && event.target.closest('button, input[type="checkbox"]')) return;
  }
  if (event.key === 'Backspace' && event.target === input) {
    event.preventDefault();
    backspace();
    return;
  }
  if (event.key === 'Enter' && event.target === input) {
    event.preventDefault();
    return;
  }
  if (event.key.length === 1 && event.target !== input) {
    event.preventDefault();
    focusInput();
    typeCharacter(event.key);
  }
});

setInterval(() => {
  if (!session || session.started === null || session.ended !== null) return;
  const now = performance.now();
  if (session.expire(now)) finish(now);
  else updateMetrics(now);
}, 160);
start();
