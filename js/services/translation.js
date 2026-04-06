import { store } from '../store.js';

export async function translate(htmlContent, sourceLang, targetLang) {
  const settings = store.getSettings();
  const apiKey = settings.translationApiKey;
  const provider = settings.translationProvider || 'gemini';

  if (!apiKey) {
    throw new Error(sourceLang === 'he'
      ? '\u05D9\u05E9 \u05DC\u05D4\u05D2\u05D3\u05D9\u05E8 \u05DE\u05E4\u05EA\u05D7 API \u05D1\u05D4\u05D2\u05D3\u05E8\u05D5\u05EA'
      : 'Please set your API key in Settings');
  }

  // Strip HTML to plain text, preserving line breaks
  const plainText = htmlToPlain(htmlContent);
  if (!plainText.trim()) return '';

  const fromName = sourceLang === 'he' ? 'Hebrew' : 'English';
  const toName = targetLang === 'he' ? 'Hebrew' : 'English';

  const systemPrompt = `You are a professional translator for a design tool platform called CLAY. Translate accurately from ${fromName} to ${toName}. Preserve technical design terminology. Keep the same paragraph structure. Return ONLY the translated text, no explanations.`;

  let translatedText;

  if (provider === 'gemini') {
    translatedText = await translateWithGemini(apiKey, systemPrompt, plainText);
  } else {
    translatedText = await translateWithClaude(apiKey, systemPrompt, plainText);
  }

  // Re-wrap into HTML paragraphs
  return plainToHtml(translatedText);
}

async function translateWithGemini(apiKey, systemPrompt, text) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent?key=${apiKey}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents: [{ parts: [{ text }] }]
    })
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Gemini API error: ${response.status} - ${err}`);
  }

  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

async function translateWithClaude(apiKey, systemPrompt, text) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true'
    },
    body: JSON.stringify({
      model: 'claude-opus-4-6',
      max_tokens: 4096,
      system: systemPrompt,
      messages: [{ role: 'user', content: text }]
    })
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Claude API error: ${response.status} - ${err}`);
  }

  const data = await response.json();
  return data.content?.[0]?.text || '';
}

function htmlToPlain(html) {
  const div = document.createElement('div');
  div.innerHTML = html;
  // Replace block elements with newlines
  div.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
  div.querySelectorAll('p, div, li').forEach(el => {
    el.prepend(document.createTextNode('\n'));
  });
  return div.textContent.trim();
}

function plainToHtml(text) {
  return text.split('\n')
    .filter(line => line.trim())
    .map(line => `<p>${line.trim()}</p>`)
    .join('');
}
