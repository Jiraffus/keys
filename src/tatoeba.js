const endpoint = 'https://api.tatoeba.org/v1/sentences';
const languageCodes = { ru: 'rus', en: 'eng' };
const sentenceCount = 5;
const typeable = {
  ru: /^[а-яё0-9 .,!?:;"()№%+=*-]+$/iu,
  en: /^[a-z0-9 .,!?;:'"()#%+=*&/@$-]+$/iu,
};
export const licenses = {
  'CC BY 2.0 FR': 'https://creativecommons.org/licenses/by/2.0/fr/',
  'CC0 1.0': 'https://creativecommons.org/publicdomain/zero/1.0/',
};

export function normalizePunctuation(text) {
  return text.replace(/[–—−‑‐]/g, '-').replace(/[«»„“”]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, '...');
}

export async function nextTatoebaRound(language, previousSentences, signal) {
  const code = languageCodes[language];
  const url = new URL(endpoint);
  url.search = new URLSearchParams({ sort: 'random', lang: code, limit: '20', is_unapproved: 'no', showtrans: 'none' });
  const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(6000)]);
  const seen = new Set(previousSentences);
  const sentences = [];

  for (let attempt = 0; attempt < 2 && sentences.length < sentenceCount; attempt++) {
    const response = await fetch(url, { cache: 'no-store', signal: requestSignal });
    if (!response.ok) throw new Error(`Tatoeba HTTP ${response.status}`);
    const payload = await response.json();
    requestSignal.throwIfAborted();
    if (!Array.isArray(payload?.data)) throw new Error('Invalid Tatoeba response');

    for (const item of payload.data) {
      if (item?.lang !== code || item.is_unapproved || typeof item.text !== 'string' ||
          !Number.isSafeInteger(item.id) || !Object.hasOwn(licenses, item.license)) continue;
      const text = normalizePunctuation(item.text.normalize('NFC')).replace(/\s+/gu, ' ').trim();
      if (!text || text.length > 120 || !typeable[language].test(text) || seen.has(text)) continue;
      seen.add(text);
      sentences.push({ text, id: item.id, owner: item.owner, license: item.license, adapted: text !== item.text });
      if (sentences.length === sentenceCount) break;
    }
  }
  if (sentences.length < sentenceCount) throw new Error('Too few typeable Tatoeba sentences');
  return { text: sentences.map(({ text }) => text).join(' '), sentences };
}
