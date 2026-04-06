import { store } from '../store.js';
import { processImage, saveImageToIDB, loadImageFromIDB, deleteImageFromIDB } from '../services/image-handler.js';

const HANDLE_ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="5" r="1.5"/><circle cx="15" cy="5" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="19" r="1.5"/><circle cx="15" cy="19" r="1.5"/></svg>';
const DELETE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
const LINK_ICON = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/></svg>';

// Social media detection - YouTube only for thumbnails
const YOUTUBE_REGEX = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/;

function getSocialPlatform(url) {
  const m = url.match(YOUTUBE_REGEX);
  if (m) {
    return { platform: 'youtube', id: m[1], thumbnailUrl: `https://img.youtube.com/vi/${m[1]}/hqdefault.jpg` };
  }
  return null;
}

function isUrl(text) {
  try {
    const t = text.trim();
    if (t.match(/^https?:\/\//i) || t.match(/^www\./i)) {
      new URL(t.startsWith('www.') ? 'https://' + t : t);
      return true;
    }
  } catch {}
  return false;
}

export class InspirationsBoard {
  constructor(containerEl, { briefId, inspirations = [], onChange }) {
    this.container = containerEl;
    this.briefId = briefId;
    this.items = inspirations.map(i => ({ ...i }));
    this.onChange = onChange;
    this._sortable = null;
    this._render();
  }

  async _render() {
    // Clean up previous state before re-rendering
    if (this._sortable) {
      this._sortable.destroy();
      this._sortable = null;
    }

    this.container.innerHTML = '';
    this.container.className = 'inspo-board';

    // Grid - flex row for equal height
    this.gridEl = document.createElement('div');
    this.gridEl.className = 'inspo-grid';

    // Sort items by order
    const sorted = [...this.items].sort((a, b) => (a.order || 0) - (b.order || 0));

    for (const item of sorted) {
      const card = await this._createCard(item);
      this.gridEl.appendChild(card);
    }

    this.container.appendChild(this.gridEl);

    // Init SortableJS
    this._initSortable();

    // Paste zone - a focusable area that captures Ctrl+V
    // Uses a hidden contenteditable div so it receives paste events even without visible focus
    const pasteZone = document.createElement('div');
    pasteZone.className = 'inspo-paste-zone';
    pasteZone.tabIndex = 0;
    pasteZone.setAttribute('contenteditable', 'true');
    pasteZone.innerHTML = `<span class="inspo-paste-zone-text">Click here and paste image or link (Ctrl+V)</span>`;

    // Prevent typing text into the paste zone
    pasteZone.addEventListener('keydown', (e) => {
      if (!(e.ctrlKey || e.metaKey)) {
        if (e.key.length === 1 && !e.ctrlKey) e.preventDefault();
      }
    });
    pasteZone.addEventListener('input', () => {
      // Clear any accidentally typed text
      const hasCards = pasteZone.querySelector('.inspo-paste-zone-text');
      if (!hasCards) {
        pasteZone.innerHTML = `<span class="inspo-paste-zone-text">Click here and paste image or link (Ctrl+V)</span>`;
      }
    });

    // Paste handler - directly on the paste zone
    this._processing = false;
    pasteZone.addEventListener('paste', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (this._processing) return;
      this._processing = true;

      const clipItems = e.clipboardData?.items;
      if (clipItems) {
        // Check for image
        for (const item of clipItems) {
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) {
              this._handleFileDrop([file]);
            }
            this._processing = false;
            return;
          }
        }
      }

      // Check for URL text
      const text = e.clipboardData?.getData('text/plain')?.trim();
      if (text && isUrl(text)) {
        this._addLinkFromUrl(text);
      }

      this._processing = false;
    });

    this.container.appendChild(pasteZone);

    // Drop zone (for drag & drop files)
    const dropzone = document.createElement('div');
    dropzone.className = 'inspo-dropzone';
    dropzone.innerHTML = `
      <div class="inspo-dropzone-icon">\u{1F4E5}</div>
      <div>Drag images here or click to browse</div>
    `;

    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('drag-over');
    });
    dropzone.addEventListener('dragleave', () => {
      dropzone.classList.remove('drag-over');
    });
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('drag-over');
      this._handleFileDrop(e.dataTransfer.files);
    });
    dropzone.addEventListener('click', () => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.multiple = true;
      input.addEventListener('change', () => {
        if (input.files.length) this._handleFileDrop(input.files);
      });
      input.click();
    });

    this.container.appendChild(dropzone);

    // Action buttons
    const actions = document.createElement('div');
    actions.className = 'inspo-actions';

    const addLinkBtn = document.createElement('button');
    addLinkBtn.className = 'btn btn-sm';
    addLinkBtn.type = 'button';
    addLinkBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/></svg> Add Link`;
    addLinkBtn.addEventListener('click', () => this._addLink());

    const addNoteBtn = document.createElement('button');
    addNoteBtn.className = 'btn btn-sm';
    addNoteBtn.type = 'button';
    addNoteBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/></svg> Add Note`;
    addNoteBtn.addEventListener('click', () => this._addNote());

    actions.appendChild(addLinkBtn);
    actions.appendChild(addNoteBtn);
    this.container.appendChild(actions);
  }

  _initSortable() {
    if (typeof Sortable === 'undefined') return;
    if (this._sortable) this._sortable.destroy();
    this._sortable = new Sortable(this.gridEl, {
      handle: '.inspo-handle',
      animation: 200,
      ghostClass: 'sortable-ghost',
      chosenClass: 'sortable-chosen',
      filter: 'textarea, input, [contenteditable]',
      preventOnFilter: false,
      onEnd: () => {
        const cards = this.gridEl.querySelectorAll('.inspo-card');
        cards.forEach((card, i) => {
          const id = card.dataset.id;
          const item = this.items.find(it => it.id === id);
          if (item) item.order = i;
        });
        this._emit();
      }
    });
  }

  async _createCard(item) {
    const card = document.createElement('div');
    card.className = 'inspo-card';
    card.dataset.id = item.id;

    // Handle
    const handle = document.createElement('div');
    handle.className = 'inspo-handle';
    handle.innerHTML = HANDLE_ICON;
    card.appendChild(handle);

    // Delete
    const del = document.createElement('button');
    del.className = 'inspo-delete';
    del.type = 'button';
    del.innerHTML = DELETE_ICON;
    del.addEventListener('click', (e) => {
      e.stopPropagation();
      this._deleteItem(item.id);
    });
    card.appendChild(del);

    if (item.type === 'image') {
      const imgWrap = document.createElement('div');
      imgWrap.className = 'inspo-image-wrap';

      const img = document.createElement('img');
      img.className = 'inspo-image';
      img.alt = item.caption || '';
      if (item.thumbnail) {
        img.src = item.thumbnail;
      } else if (item.data && item.data.startsWith('idb:')) {
        const url = await loadImageFromIDB(item.data.replace('idb:', ''));
        img.src = url || '';
      }

      // Click to enlarge
      img.addEventListener('click', (e) => {
        e.stopPropagation();
        this._showLightbox(img.src, item.caption, item.link);
      });

      imgWrap.appendChild(img);

      // Link indicator on image
      if (item.link) {
        const linkBadge = document.createElement('a');
        linkBadge.className = 'inspo-image-link-badge';
        linkBadge.href = item.link;
        linkBadge.target = '_blank';
        linkBadge.innerHTML = LINK_ICON;
        linkBadge.title = item.link;
        linkBadge.addEventListener('click', (e) => e.stopPropagation());
        imgWrap.appendChild(linkBadge);
      }

      card.appendChild(imgWrap);

      // Caption + link row
      const footer = document.createElement('div');
      footer.className = 'inspo-image-footer';

      const caption = document.createElement('input');
      caption.className = 'inspo-caption';
      caption.type = 'text';
      caption.placeholder = 'Caption...';
      caption.value = item.caption || '';
      caption.addEventListener('input', () => {
        item.caption = caption.value;
        this._emit();
      });

      const linkBtn = document.createElement('button');
      linkBtn.className = 'inspo-add-link-btn';
      linkBtn.type = 'button';
      linkBtn.title = 'Add link';
      linkBtn.innerHTML = LINK_ICON;
      if (item.link) linkBtn.classList.add('has-link');
      linkBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const url = prompt('Link for image:', item.link || 'https://');
        if (url !== null) {
          item.link = url || null;
          this._emit();
          this._render();
        }
      });

      footer.appendChild(caption);
      footer.appendChild(linkBtn);
      card.appendChild(footer);

    } else if (item.type === 'link') {
      const social = getSocialPlatform(item.url);

      // Show thumbnail if available (YouTube)
      if (item.thumbnail || social?.thumbnailUrl) {
        const imgWrap = document.createElement('div');
        imgWrap.className = 'inspo-image-wrap';
        const img = document.createElement('img');
        img.className = 'inspo-image';
        img.src = item.thumbnail || social.thumbnailUrl;
        img.alt = item.title || social?.platform || '';
        img.addEventListener('error', () => imgWrap.style.display = 'none');
        img.addEventListener('click', (e) => {
          e.stopPropagation();
          window.open(item.url, '_blank');
        });
        img.style.cursor = 'pointer';

        if (social) {
          const platformBadge = document.createElement('div');
          platformBadge.className = 'inspo-platform-badge';
          platformBadge.textContent = social.platform;
          imgWrap.appendChild(platformBadge);
        }

        // Save thumbnail for future renders
        if (!item.thumbnail && social?.thumbnailUrl) {
          img.addEventListener('load', () => {
            item.thumbnail = social.thumbnailUrl;
            this._emit();
          });
        }

        imgWrap.appendChild(img);
        card.appendChild(imgWrap);
      }

      const linkCard = document.createElement('div');
      linkCard.className = 'inspo-link-card';

      const titleInput = document.createElement('input');
      titleInput.className = 'inspo-caption';
      titleInput.type = 'text';
      titleInput.placeholder = 'Title...';
      titleInput.value = item.title || '';
      titleInput.addEventListener('input', () => {
        item.title = titleInput.value;
        this._emit();
      });

      const urlEl = document.createElement('div');
      urlEl.className = 'inspo-link-url';
      const a = document.createElement('a');
      a.href = item.url || '#';
      a.target = '_blank';
      a.textContent = item.url || '';
      urlEl.appendChild(a);

      linkCard.appendChild(titleInput);
      linkCard.appendChild(urlEl);
      card.appendChild(linkCard);

    } else if (item.type === 'note') {
      const noteCard = document.createElement('div');
      noteCard.className = 'inspo-note-card';
      const textarea = document.createElement('textarea');
      textarea.className = 'inspo-note-content';
      textarea.placeholder = 'Note...';
      textarea.value = item.content || '';
      textarea.addEventListener('input', () => {
        item.content = textarea.value;
        this._emit();
      });
      noteCard.appendChild(textarea);
      card.appendChild(noteCard);
    }

    return card;
  }

  // Lightbox - click image to enlarge
  _showLightbox(src, caption, link) {
    const overlay = document.createElement('div');
    overlay.className = 'lightbox-overlay';

    const content = document.createElement('div');
    content.className = 'lightbox-content';

    const img = document.createElement('img');
    img.className = 'lightbox-image';
    img.src = src;
    img.alt = caption || '';

    content.appendChild(img);

    if (caption) {
      const cap = document.createElement('div');
      cap.className = 'lightbox-caption';
      cap.textContent = caption;
      content.appendChild(cap);
    }

    if (link) {
      const linkEl = document.createElement('a');
      linkEl.className = 'lightbox-link';
      linkEl.href = link;
      linkEl.target = '_blank';
      linkEl.textContent = link;
      content.appendChild(linkEl);
    }

    const closeBtn = document.createElement('button');
    closeBtn.className = 'lightbox-close';
    closeBtn.innerHTML = DELETE_ICON;
    closeBtn.addEventListener('click', close);

    overlay.appendChild(closeBtn);
    overlay.appendChild(content);
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('active'));

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });

    document.addEventListener('keydown', onKey);

    function onKey(e) {
      if (e.key === 'Escape') close();
    }

    function close() {
      document.removeEventListener('keydown', onKey);
      overlay.classList.remove('active');
      setTimeout(() => overlay.remove(), 200);
    }
  }

  async _handleFileDrop(files) {
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      const id = 'i' + Date.now() + Math.random().toString(36).slice(2, 6);
      const { fullBlob, thumbDataUrl } = await processImage(file);
      const idbKey = await saveImageToIDB(this.briefId, id, fullBlob);

      this.items.push({
        id,
        type: 'image',
        data: `idb:${idbKey}`,
        thumbnail: thumbDataUrl,
        caption: '',
        link: null,
        order: this.items.length
      });
    }
    this._emit();
    this._render();
  }

  _addLink() {
    const url = prompt('URL:', 'https://');
    if (!url) return;
    this._addLinkFromUrl(url);
  }

  _addLinkFromUrl(url) {
    // Normalize URL
    let normalizedUrl = url.trim();
    if (normalizedUrl.startsWith('www.')) normalizedUrl = 'https://' + normalizedUrl;

    const social = getSocialPlatform(normalizedUrl);

    this.items.push({
      id: 'i' + Date.now(),
      type: 'link',
      url: normalizedUrl,
      title: social ? social.platform : '',
      thumbnail: social?.thumbnailUrl || null, // YouTube has instant thumbs, others fetched async
      order: this.items.length
    });
    this._emit();
    this._render();
  }

  _addNote() {
    this.items.push({
      id: 'i' + Date.now(),
      type: 'note',
      content: '',
      order: this.items.length
    });
    this._emit();
    this._render();
  }

  async _deleteItem(id) {
    const item = this.items.find(i => i.id === id);
    if (item && item.type === 'image' && item.data && item.data.startsWith('idb:')) {
      await deleteImageFromIDB(item.data.replace('idb:', ''));
    }
    this.items = this.items.filter(i => i.id !== id);
    this._emit();
    this._render();
  }

  _emit() {
    if (this.onChange) this.onChange(this.items);
  }

  getItems() {
    return this.items;
  }

  destroy() {
    if (this._sortable) this._sortable.destroy();
    this.container.innerHTML = '';
  }
}
