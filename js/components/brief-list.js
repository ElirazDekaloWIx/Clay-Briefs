import { store } from '../store.js';
import { router } from '../router.js';

export function renderBriefList(containerEl) {
  const contentLang = store.getLanguage(); // for brief content display
  const settings = store.getSettings();
  const briefs = store.getAllBriefs();

  containerEl.innerHTML = '';

  const page = document.createElement('div');
  page.className = 'page';

  const container = document.createElement('div');
  container.className = 'container';

  // Header
  const header = document.createElement('div');
  header.className = 'list-header';

  const title = document.createElement('h1');
  title.textContent = 'Briefs';

  const toolbar = document.createElement('div');
  toolbar.className = 'list-toolbar';

  // Search
  const searchWrap = document.createElement('div');
  searchWrap.className = 'search-input';
  searchWrap.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>`;
  const searchInput = document.createElement('input');
  searchInput.className = 'input';
  searchInput.type = 'text';
  searchInput.placeholder = 'Search...';
  searchWrap.appendChild(searchInput);

  // Status filter
  const statusWrap = document.createElement('div');
  statusWrap.className = 'filter-select';
  const statusSelect = document.createElement('select');
  statusSelect.className = 'select';
  statusSelect.innerHTML = `<option value="">All Statuses</option>`;
  settings.statuses.forEach(s => {
    const opt = document.createElement('option');
    opt.value = s.id;
    opt.textContent = s.labelEn;
    statusSelect.appendChild(opt);
  });
  statusWrap.appendChild(statusSelect);

  // New button
  const newBtn = document.createElement('button');
  newBtn.className = 'btn btn-primary';
  newBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"/></svg> New Brief`;
  newBtn.addEventListener('click', () => {
    const brief = store.createBrief();
    router.navigate(`#edit/${brief.id}`);
  });

  toolbar.appendChild(searchWrap);
  toolbar.appendChild(statusWrap);
  toolbar.appendChild(newBtn);

  header.appendChild(title);
  header.appendChild(toolbar);
  container.appendChild(header);

  // Table area
  const tableWrap = document.createElement('div');
  tableWrap.style.overflowX = 'auto';

  function renderTable(filter = '', statusFilter = '') {
    const filtered = briefs.filter(b => {
      const name = (contentLang === 'he' ? b.name : b.nameEn) || b.name || b.nameEn || '';
      const matchSearch = !filter || name.toLowerCase().includes(filter.toLowerCase()) ||
                          (b.concept || '').toLowerCase().includes(filter.toLowerCase()) ||
                          (b.displayId || '').includes(filter);
      const matchStatus = !statusFilter || b.statusId === statusFilter;
      return matchSearch && matchStatus;
    });

    if (filtered.length === 0) {
      tableWrap.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">\u{1F4CB}</div>
          <div class="empty-state-title">${briefs.length === 0 ? 'No briefs yet' : 'No results found'}</div>
          <div class="empty-state-text">${briefs.length === 0 ? 'Click "New Brief" to get started' : 'Try adjusting your search'}</div>
        </div>`;
      return;
    }

    const table = document.createElement('table');
    table.className = 'briefs-table';

    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    ['ID', 'Name', 'Family', 'Status', 'Designer', 'Updated'].forEach(label => {
      const th = document.createElement('th');
      th.textContent = label;
      headerRow.appendChild(th);
    });
    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    filtered.forEach(brief => {
      const tr = document.createElement('tr');
      tr.addEventListener('click', () => router.navigate(`#view/${brief.id}`));

      // ID
      const tdId = document.createElement('td');
      tdId.className = 'brief-id-cell';
      tdId.textContent = `#${brief.displayId}`;

      // Name
      const tdName = document.createElement('td');
      tdName.className = 'brief-name-cell';
      const name = (contentLang === 'he' ? brief.name : brief.nameEn) || brief.name || brief.nameEn || '';
      tdName.textContent = name || '(Untitled)';
      if (!name) tdName.style.color = 'var(--text-muted)';

      // Family
      const tdFamily = document.createElement('td');
      tdFamily.className = 'brief-family-cell';
      const family = settings.families.find(f => f.id === brief.familyId);
      tdFamily.textContent = family ? family.name : '\u2014';

      // Status
      const tdStatus = document.createElement('td');
      const status = settings.statuses.find(s => s.id === brief.statusId);
      if (status) {
        const badge = document.createElement('span');
        badge.className = `badge badge-${status.id}`;
        badge.innerHTML = `<span class="badge-dot"></span>${status.labelEn}`;
        tdStatus.appendChild(badge);
      }

      // Designer
      const tdDesigner = document.createElement('td');
      tdDesigner.className = 'brief-designer-cell';
      const designer = settings.designers.find(d => d.id === brief.designerId);
      tdDesigner.textContent = designer ? designer.nameEn : '\u2014';

      // Updated
      const tdDate = document.createElement('td');
      tdDate.className = 'brief-date-cell';
      tdDate.textContent = formatDate(brief.updatedAt);

      tr.appendChild(tdId);
      tr.appendChild(tdName);
      tr.appendChild(tdFamily);
      tr.appendChild(tdStatus);
      tr.appendChild(tdDesigner);
      tr.appendChild(tdDate);
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);

    tableWrap.innerHTML = '';
    tableWrap.appendChild(table);

    const count = document.createElement('div');
    count.className = 'list-count';
    count.textContent = `${filtered.length} brief${filtered.length !== 1 ? 's' : ''}`;
    tableWrap.appendChild(count);
  }

  renderTable();

  searchInput.addEventListener('input', () => {
    renderTable(searchInput.value, statusSelect.value);
  });
  statusSelect.addEventListener('change', () => {
    renderTable(searchInput.value, statusSelect.value);
  });

  container.appendChild(tableWrap);
  page.appendChild(container);
  containerEl.appendChild(page);
}

function formatDate(iso) {
  if (!iso) return '\u2014';
  const d = new Date(iso);
  const now = new Date();
  const diff = now - d;
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}
