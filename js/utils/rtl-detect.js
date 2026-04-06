const RTL_REGEX = /[\u0590-\u05FF\u0600-\u06FF\u0700-\u074F]/;

export function detectDirection(text) {
  if (!text) return 'ltr';
  const stripped = text.replace(/<[^>]*>/g, '').trim();
  if (!stripped) return 'ltr';
  for (const char of stripped) {
    if (RTL_REGEX.test(char)) return 'rtl';
    if (/[a-zA-Z]/.test(char)) return 'ltr';
  }
  return 'ltr';
}

export function setDocumentDirection(lang) {
  const dir = lang === 'he' ? 'rtl' : 'ltr';
  document.documentElement.setAttribute('dir', dir);
  document.documentElement.setAttribute('lang', lang);
  document.body.setAttribute('dir', dir);
}
