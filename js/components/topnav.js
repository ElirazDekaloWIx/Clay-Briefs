import { createLanguageToggle } from './language-toggle.js';

export function renderTopnav(containerEl, onLangChange) {
  containerEl.innerHTML = '';

  const nav = document.createElement('nav');
  nav.className = 'topnav';

  const inner = document.createElement('div');
  inner.className = 'container';

  // Logo
  const logo = document.createElement('a');
  logo.className = 'topnav-logo';
  logo.href = '#';
  logo.innerHTML = 'CLAY <span>Briefs</span>';

  // Actions
  const actions = document.createElement('div');
  actions.className = 'topnav-actions';

  // Settings button
  const settingsBtn = document.createElement('button');
  settingsBtn.className = 'btn btn-icon';
  settingsBtn.title = 'Settings';
  settingsBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>`;
  settingsBtn.addEventListener('click', () => { location.hash = '#settings'; });

  // Lang toggle
  const langToggle = createLanguageToggle(onLangChange);

  actions.appendChild(settingsBtn);
  actions.appendChild(langToggle);

  inner.appendChild(logo);
  inner.appendChild(actions);
  nav.appendChild(inner);
  containerEl.appendChild(nav);
}
