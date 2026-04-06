import { store } from './store.js';
import { router } from './router.js';
import { setDocumentDirection } from './utils/rtl-detect.js';
import { renderTopnav } from './components/topnav.js';
import { renderBriefList } from './components/brief-list.js';
import { renderBriefEditor } from './components/brief-editor.js';
import { renderSettingsPage } from './components/settings-page.js';

async function init() {
  await store.init();

  // UI is always English LTR; language toggle controls brief content display
  setDocumentDirection('en');

  const navEl = document.getElementById('topnav');
  const appEl = document.getElementById('app');

  function onLangChange() {
    // Re-render current page with new brief content language
    router.start();
    renderTopnav(navEl, onLangChange);
  }

  renderTopnav(navEl, onLangChange);

  // Routes
  router
    .on('#', () => {
      renderBriefList(appEl);
    })
    .on('#new', () => {
      const brief = store.createBrief();
      location.hash = `#edit/${brief.id}`;
    })
    .on('#view/:id', ({ id }) => {
      return renderBriefEditor(appEl, parseInt(id, 10), false);
    })
    .on('#edit/:id', ({ id }) => {
      return renderBriefEditor(appEl, parseInt(id, 10), true);
    })
    .on('#settings', () => {
      renderSettingsPage(appEl);
    })
    .start();
}

init().catch(console.error);
