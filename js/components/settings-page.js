import { store } from '../store.js';
import { router } from '../router.js';
import { showToast } from './modal.js';

export function renderSettingsPage(containerEl) {
  const settings = store.getSettings();

  containerEl.innerHTML = '';

  const page = document.createElement('div');
  page.className = 'page';
  const container = document.createElement('div');
  container.className = 'editor-container';

  // Back
  const backBtn = document.createElement('button');
  backBtn.className = 'editor-back';
  backBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg> Back';
  backBtn.addEventListener('click', () => router.navigate('#'));

  const title = document.createElement('h1');
  title.textContent = 'Settings';
  title.style.marginBottom = 'var(--space-xl)';

  container.appendChild(backBtn);
  container.appendChild(title);

  // --- Translation API ---
  const apiSection = createSettingsSection('AI Translation');

  const providerGroup = document.createElement('div');
  providerGroup.className = 'form-group';
  providerGroup.style.marginBottom = 'var(--space-md)';
  providerGroup.innerHTML = '<label class="form-label">Provider</label>';
  const providerSelect = document.createElement('select');
  providerSelect.className = 'select';
  providerSelect.innerHTML = `
    <option value="gemini" ${settings.translationProvider === 'gemini' ? 'selected' : ''}>Google Gemini</option>
    <option value="claude" ${settings.translationProvider === 'claude' ? 'selected' : ''}>Anthropic Claude</option>
  `;
  providerSelect.addEventListener('change', () => {
    store.updateSettings({ translationProvider: providerSelect.value });
  });
  providerGroup.appendChild(providerSelect);

  const keyGroup = document.createElement('div');
  keyGroup.className = 'form-group';
  keyGroup.innerHTML = '<label class="form-label">API Key</label>';
  const keyInput = document.createElement('input');
  keyInput.className = 'input';
  keyInput.type = 'password';
  keyInput.placeholder = 'sk-... / AIza...';
  keyInput.value = settings.translationApiKey || '';
  keyInput.addEventListener('input', () => {
    store.updateSettings({ translationApiKey: keyInput.value });
  });
  keyGroup.appendChild(keyInput);

  apiSection.appendChild(providerGroup);
  apiSection.appendChild(keyGroup);
  container.appendChild(apiSection);

  // --- Designers ---
  const designerSection = createSettingsSection('Designers');
  renderEditableList(designerSection, settings.designers, {
    nameField: 'name',
    nameEnField: 'nameEn',
    namePlaceholder: 'Name (Hebrew)',
    nameEnPlaceholder: 'Name (English)',
    onUpdate: (list) => store.updateSettings({ designers: list })
  });
  container.appendChild(designerSection);

  // --- Families ---
  const familySection = createSettingsSection('Families');
  renderEditableList(familySection, settings.families, {
    nameField: 'nameHe',
    nameEnField: 'name',
    namePlaceholder: 'Name (Hebrew)',
    nameEnPlaceholder: 'Name (English)',
    onUpdate: (list) => store.updateSettings({ families: list })
  });
  container.appendChild(familySection);

  // --- Export / Import ---
  const dataSection = createSettingsSection('Data');

  const exportBtn = document.createElement('button');
  exportBtn.className = 'btn';
  exportBtn.textContent = 'Export JSON';
  exportBtn.style.marginInlineEnd = 'var(--space-sm)';
  exportBtn.addEventListener('click', () => {
    const json = store.exportJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clay-briefs-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Export complete');
  });

  const importBtn = document.createElement('button');
  importBtn.className = 'btn';
  importBtn.textContent = 'Import JSON';
  importBtn.addEventListener('click', () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.addEventListener('change', () => {
      const file = input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const success = store.importJSON(reader.result);
        if (success) {
          showToast('Import complete');
          router.navigate('#');
        } else {
          showToast('Invalid file format', 'error');
        }
      };
      reader.readAsText(file);
    });
    input.click();
  });

  dataSection.appendChild(exportBtn);
  dataSection.appendChild(importBtn);
  container.appendChild(dataSection);

  page.appendChild(container);
  containerEl.appendChild(page);
}

function createSettingsSection(title) {
  const section = document.createElement('div');
  section.className = 'card';
  section.style.marginBottom = 'var(--space-lg)';
  const titleEl = document.createElement('h3');
  titleEl.textContent = title;
  titleEl.style.marginBottom = 'var(--space-md)';
  section.appendChild(titleEl);
  return section;
}

function renderEditableList(container, items, { nameField, nameEnField, namePlaceholder, nameEnPlaceholder, onUpdate }) {
  const listEl = document.createElement('div');
  listEl.style.display = 'flex';
  listEl.style.flexDirection = 'column';
  listEl.style.gap = 'var(--space-sm)';

  function render() {
    listEl.innerHTML = '';
    items.forEach((item, idx) => {
      const row = document.createElement('div');
      row.style.display = 'flex';
      row.style.gap = 'var(--space-sm)';
      row.style.alignItems = 'center';

      const nameInput = document.createElement('input');
      nameInput.className = 'input';
      nameInput.placeholder = namePlaceholder;
      nameInput.value = item[nameField] || '';
      nameInput.addEventListener('input', () => {
        items[idx][nameField] = nameInput.value;
        onUpdate(items);
      });

      const nameEnInput = document.createElement('input');
      nameEnInput.className = 'input';
      nameEnInput.placeholder = nameEnPlaceholder;
      nameEnInput.value = item[nameEnField] || '';
      nameEnInput.addEventListener('input', () => {
        items[idx][nameEnField] = nameEnInput.value;
        onUpdate(items);
      });

      const removeBtn = document.createElement('button');
      removeBtn.className = 'link-remove';
      removeBtn.type = 'button';
      removeBtn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
      removeBtn.addEventListener('click', () => {
        items.splice(idx, 1);
        onUpdate(items);
        render();
      });

      row.appendChild(nameInput);
      row.appendChild(nameEnInput);
      row.appendChild(removeBtn);
      listEl.appendChild(row);
    });

    const addBtn = document.createElement('button');
    addBtn.className = 'btn btn-sm';
    addBtn.type = 'button';
    addBtn.textContent = '+ Add';
    addBtn.style.alignSelf = 'flex-start';
    addBtn.addEventListener('click', () => {
      items.push({ id: 'd' + Date.now(), [nameField]: '', [nameEnField]: '' });
      onUpdate(items);
      render();
    });
    listEl.appendChild(addBtn);
  }

  render();
  container.appendChild(listEl);
}
