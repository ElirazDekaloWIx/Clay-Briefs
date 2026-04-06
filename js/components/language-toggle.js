import { store } from '../store.js';
import { setDocumentDirection } from '../utils/rtl-detect.js';

export function createLanguageToggle(onChange) {
  const el = document.createElement('div');
  el.className = 'lang-toggle';

  const btnHe = document.createElement('button');
  btnHe.textContent = 'HE';
  btnHe.setAttribute('data-lang', 'he');

  const btnEn = document.createElement('button');
  btnEn.textContent = 'EN';
  btnEn.setAttribute('data-lang', 'en');

  el.appendChild(btnHe);
  el.appendChild(btnEn);

  function setActive(lang, notify = true) {
    btnHe.classList.toggle('active', lang === 'he');
    btnEn.classList.toggle('active', lang === 'en');
    store.setLanguage(lang);
    setDocumentDirection(lang);
    if (notify && onChange) onChange(lang);
  }

  btnHe.addEventListener('click', () => setActive('he'));
  btnEn.addEventListener('click', () => setActive('en'));

  // Init without triggering onChange
  setActive(store.getLanguage(), false);

  return el;
}
