import { store } from '../store.js';
import { router } from '../router.js';
import { debounce } from '../utils/debounce.js';
import { RichTextField } from './rich-text-field.js';
import { LinksManager } from './links-manager.js';
import { InspirationsBoard } from './inspirations-board.js';
import { showModal, showToast } from './modal.js';
import { translate } from '../services/translation.js';

export function renderBriefEditor(containerEl, briefId, editMode = false) {
  const cl = store.getLanguage(); // content language for brief display
  const settings = store.getSettings();
  let brief = store.getBrief(briefId);

  if (!brief) {
    containerEl.innerHTML = '<div class="page"><div class="container"><div class="empty-state"><div class="empty-state-title">Brief not found</div></div></div></div>';
    return;
  }

  if (!brief.name && !brief.nameEn) editMode = true;

  containerEl.innerHTML = '';

  const page = document.createElement('div');
  page.className = 'editor-page';
  if (!editMode) page.classList.add('view-mode');

  const container = document.createElement('div');
  container.className = 'editor-container';

  let richFields = [];
  let linksManager = null;
  let inspoBoard = null;

  // --- Top bar ---
  const topBar = document.createElement('div');
  topBar.className = 'editor-topbar';

  const backBtn = document.createElement('button');
  backBtn.className = 'editor-back';
  backBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg> Back';
  backBtn.addEventListener('click', () => router.navigate('#'));

  const topActions = document.createElement('div');
  topActions.className = 'editor-topbar-actions';

  if (editMode) {
    const saveBtn = document.createElement('button');
    saveBtn.className = 'btn btn-primary';
    saveBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg> Save';
    saveBtn.addEventListener('click', () => {
      if (Object.keys(pendingUpdates).length) {
        store.updateBrief(briefId, pendingUpdates);
        pendingUpdates = {};
      }
      showToast('Saved successfully');
      router.navigate(`#view/${briefId}`);
    });
    topActions.appendChild(saveBtn);
  } else {
    const editBtn = document.createElement('button');
    editBtn.className = 'btn btn-primary';
    editBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg> Edit';
    editBtn.addEventListener('click', () => router.navigate(`#edit/${briefId}`));
    topActions.appendChild(editBtn);
  }

  topBar.appendChild(backBtn);
  topBar.appendChild(topActions);

  // --- Header ---
  const header = document.createElement('div');
  header.className = 'editor-header';

  const briefIdEl = document.createElement('div');
  briefIdEl.className = 'editor-brief-id';
  briefIdEl.textContent = `Brief #${brief.displayId}`;
  header.appendChild(briefIdEl);

  if (editMode) {
    const nameInput = document.createElement('input');
    nameInput.className = 'editor-name-input';
    nameInput.type = 'text';
    nameInput.placeholder = 'Brief name...';
    nameInput.value = (cl === 'he' ? brief.name : brief.nameEn) || brief.name || '';
    nameInput.addEventListener('input', () => {
      update(cl === 'he' ? 'name' : 'nameEn', nameInput.value);
    });
    header.appendChild(nameInput);
    if (!brief.name && !brief.nameEn) setTimeout(() => nameInput.focus(), 100);
  } else {
    const nameDisplay = document.createElement('h1');
    nameDisplay.className = 'editor-name-display';
    const name = (cl === 'he' ? brief.name : brief.nameEn) || brief.name || brief.nameEn || '';
    nameDisplay.textContent = name || '(Untitled)';
    if (!name) nameDisplay.style.color = 'var(--text-muted)';
    header.appendChild(nameDisplay);
  }

  const family = settings.families.find(f => f.id === brief.familyId);
  if (family) {
    const familyTag = document.createElement('div');
    familyTag.className = 'editor-family';
    familyTag.textContent = family.name;
    header.appendChild(familyTag);
  }

  // --- Autosave (edit mode) ---
  let saveIndicator = null;
  let pendingUpdates = {};
  let autoSave = null;

  if (editMode) {
    saveIndicator = document.createElement('div');
    saveIndicator.className = 'save-indicator';
    saveIndicator.textContent = 'Saved';
    autoSave = debounce(() => {
      store.updateBrief(briefId, pendingUpdates);
      pendingUpdates = {};
      saveIndicator.classList.add('show');
      setTimeout(() => saveIndicator.classList.remove('show'), 1500);
    }, 600);
  }

  function update(field, value) {
    pendingUpdates[field] = value;
    if (autoSave) autoSave();
  }

  // --- Meta row ---
  const meta = document.createElement('div');
  meta.className = 'editor-meta';

  if (editMode) {
    meta.appendChild(createDropdownGroup('Family',
      [{ value: '', label: 'None' }, ...settings.families.map(f => ({ value: f.id, label: f.name }))],
      brief.familyId || '', (v) => update('familyId', v || null)));
    meta.appendChild(createDropdownGroup('Status',
      settings.statuses.map(s => ({ value: s.id, label: s.labelEn })),
      brief.statusId, (v) => update('statusId', v)));
    meta.appendChild(createDropdownGroup('Designer',
      [{ value: '', label: 'Unassigned' }, ...settings.designers.map(d => ({ value: d.id, label: d.nameEn }))],
      brief.designerId || '', (v) => update('designerId', v || null)));
  } else {
    const status = settings.statuses.find(s => s.id === brief.statusId);
    const designer = settings.designers.find(d => d.id === brief.designerId);
    if (status) meta.appendChild(createMetaItem('Status', `<span class="badge badge-${status.id}"><span class="badge-dot"></span>${status.labelEn}</span>`));
    if (designer) meta.appendChild(createMetaItem('Designer', designer.nameEn));
    if (family) meta.appendChild(createMetaItem('Family', family.name));
  }

  // --- Translation ---
  async function handleTranslate(html, fieldName) {
    const targetLang = cl === 'he' ? 'en' : 'he';
    try {
      const result = await translate(html, cl, targetLang);
      const targetField = targetLang === 'en' ? fieldName + 'En' : fieldName.replace('En', '');
      update(targetField, result);
      showToast('Translation complete');
    } catch (e) {
      showToast(e.message, 'error', 5000);
      throw e;
    }
  }

  // --- Sections ---
  function createSection(title) {
    const section = document.createElement('div');
    section.className = 'editor-section';
    const titleEl = document.createElement('div');
    titleEl.className = 'editor-section-title';
    titleEl.textContent = title;
    section.appendChild(titleEl);
    return section;
  }

  // Rich text fields
  const rtFields = [
    { key: 'concept', label: 'Concept', placeholder: 'Describe the concept...' },
    { key: 'requirements', label: 'Requirements', placeholder: 'List the requirements...' },
    { key: 'specialContent', label: 'Special Content, Technology, Keywords', placeholder: 'Keywords, technologies, terms...' },
  ];

  const rtSections = [];
  for (const f of rtFields) {
    const section = createSection(f.label);
    const htmlContent = (cl === 'he' ? brief[f.key] : brief[f.key + 'En']) || brief[f.key] || '';

    if (editMode) {
      const c = document.createElement('div');
      const field = new RichTextField(c, {
        fieldName: f.key,
        placeholder: f.placeholder,
        initialHTML: htmlContent,
        onChange: (html) => update(cl === 'he' ? f.key : f.key + 'En', html),
        onTranslate: handleTranslate
      });
      richFields.push(field);
      section.appendChild(c);
    } else {
      if (!htmlContent || htmlContent === '<p></p>' || htmlContent === '<br>') {
        continue; // skip empty sections in view mode
      }
      const display = document.createElement('div');
      display.className = 'rt-display';
      display.innerHTML = htmlContent;
      section.appendChild(display);
    }
    rtSections.push(section);
  }

  // --- Links ---
  const linksSection = createSection('Ready Tool Links');
  if (editMode) {
    const linksContainer = document.createElement('div');
    linksManager = new LinksManager(linksContainer, {
      links: brief.links || [],
      onChange: (links) => update('links', links)
    });
    linksSection.appendChild(linksContainer);
  } else {
    const links = (brief.links || []).filter(l => l.url);
    if (links.length === 0) {
      linksSection.style.display = 'none';
    } else {
      const linksList = document.createElement('div');
      linksList.className = 'view-links';
      links.forEach(l => {
        const a = document.createElement('a');
        a.href = l.url;
        a.target = '_blank';
        a.className = 'view-link-item';
        a.textContent = l.label || l.url;
        linksList.appendChild(a);
      });
      linksSection.appendChild(linksList);
    }
  }

  // --- Inspirations ---
  const inspoSection = createSection('Inspirations');
  if (editMode) {
    const inspoContainer = document.createElement('div');
    inspoBoard = new InspirationsBoard(inspoContainer, {
      briefId: brief.id,
      inspirations: brief.inspirations || [],
      onChange: (items) => update('inspirations', items)
    });
    inspoSection.appendChild(inspoContainer);
  } else {
    const viewGrid = document.createElement('div');
    viewGrid.className = 'inspo-grid';
    const items = (brief.inspirations || []).sort((a, b) => (a.order || 0) - (b.order || 0));
    if (items.length === 0) {
      inspoSection.style.display = 'none';
    } else {
      items.forEach(item => {
        const card = document.createElement('div');
        card.className = 'inspo-card';
        if (item.type === 'image') {
          const img = document.createElement('img');
          img.className = 'inspo-image';
          img.src = item.thumbnail || '';
          img.alt = item.caption || '';
          card.appendChild(img);
          if (item.caption) {
            const cap = document.createElement('div');
            cap.className = 'inspo-caption';
            cap.textContent = item.caption;
            cap.style.padding = '6px 8px';
            card.appendChild(cap);
          }
        } else if (item.type === 'link') {
          const lc = document.createElement('div');
          lc.className = 'inspo-link-card';
          const a = document.createElement('a');
          a.href = item.url;
          a.target = '_blank';
          a.className = 'inspo-link-url';
          a.textContent = item.title || item.url;
          lc.appendChild(a);
          card.appendChild(lc);
        } else if (item.type === 'note') {
          const nc = document.createElement('div');
          nc.className = 'inspo-note-card';
          nc.textContent = item.content || '';
          card.appendChild(nc);
        }
        viewGrid.appendChild(card);
      });
    }
    inspoSection.appendChild(viewGrid);
  }

  // --- Notes ---
  const notesSection = createSection('Notes');
  const notesHtml = (cl === 'he' ? brief.notes : brief.notesEn) || brief.notes || '';
  if (editMode) {
    const notesContainer = document.createElement('div');
    const notesField = new RichTextField(notesContainer, {
      fieldName: 'notes',
      placeholder: 'Additional notes...',
      initialHTML: notesHtml,
      onChange: (html) => update(cl === 'he' ? 'notes' : 'notesEn', html),
      onTranslate: handleTranslate
    });
    richFields.push(notesField);
    notesSection.appendChild(notesContainer);
  } else {
    if (!notesHtml || notesHtml === '<p></p>' || notesHtml === '<br>') {
      notesSection.style.display = 'none';
    } else {
      const display = document.createElement('div');
      display.className = 'rt-display';
      display.innerHTML = notesHtml;
      notesSection.appendChild(display);
    }
  }

  // --- Delete (edit only) ---
  let dangerZone = null;
  if (editMode) {
    dangerZone = document.createElement('div');
    dangerZone.className = 'editor-danger-zone';
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn btn-danger';
    deleteBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg> Delete Brief';
    deleteBtn.addEventListener('click', () => {
      showModal({
        title: 'Delete Brief',
        body: 'Are you sure? This cannot be undone.',
        confirmText: 'Delete',
        cancelText: 'Cancel',
        danger: true,
        onConfirm: () => {
          store.deleteBrief(briefId);
          router.navigate('#');
        }
      });
    });
    dangerZone.appendChild(deleteBtn);
  }

  // --- Assemble ---
  container.appendChild(topBar);
  container.appendChild(header);
  container.appendChild(meta);
  rtSections.forEach(s => container.appendChild(s));
  container.appendChild(linksSection);
  container.appendChild(inspoSection);
  container.appendChild(notesSection);
  if (dangerZone) container.appendChild(dangerZone);

  page.appendChild(container);
  containerEl.appendChild(page);
  if (saveIndicator) containerEl.appendChild(saveIndicator);

  return function destroy() {
    richFields.forEach(f => f.destroy());
    if (linksManager) linksManager.destroy();
    if (inspoBoard) inspoBoard.destroy();
  };
}

function createDropdownGroup(label, options, selected, onChange) {
  const group = document.createElement('div');
  group.className = 'form-group';
  const lbl = document.createElement('label');
  lbl.className = 'form-label';
  lbl.textContent = label;
  const sel = document.createElement('select');
  sel.className = 'select';
  options.forEach(o => {
    const opt = document.createElement('option');
    opt.value = o.value;
    opt.textContent = o.label;
    if (o.value === selected) opt.selected = true;
    sel.appendChild(opt);
  });
  sel.addEventListener('change', () => onChange(sel.value));
  group.appendChild(lbl);
  group.appendChild(sel);
  return group;
}

function createMetaItem(label, valueHtml) {
  const group = document.createElement('div');
  group.className = 'form-group';
  const lbl = document.createElement('div');
  lbl.className = 'form-label';
  lbl.textContent = label;
  const val = document.createElement('div');
  val.className = 'meta-value';
  val.innerHTML = valueHtml;
  group.appendChild(lbl);
  group.appendChild(val);
  return group;
}
