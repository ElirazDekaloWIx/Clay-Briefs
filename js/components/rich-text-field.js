import { detectDirection } from '../utils/rtl-detect.js';
import { store } from '../store.js';

const RTL_REGEX = /[\u0590-\u05FF\u0600-\u06FF]/;

// SVG icons
const ICONS = {
  bold: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 4h8a4 4 0 014 4 4 4 0 01-4 4H6zM6 12h9a4 4 0 014 4 4 4 0 01-4 4H6z"/></svg>',
  italic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/></svg>',
  ul: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/></svg>',
  ol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="10" y1="6" x2="21" y2="6"/><line x1="10" y1="12" x2="21" y2="12"/><line x1="10" y1="18" x2="21" y2="18"/><text x="4" y="7" font-size="6" fill="currentColor" stroke="none" font-weight="700">1</text><text x="4" y="13" font-size="6" fill="currentColor" stroke="none" font-weight="700">2</text><text x="4" y="19" font-size="6" fill="currentColor" stroke="none" font-weight="700">3</text></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/></svg>',
  indent: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="8" x2="21" y2="8"/><line x1="3" y1="16" x2="21" y2="16"/><polyline points="9 4 13 4"/><line x1="9" y1="12" x2="21" y2="12"/></svg>',
  outdent: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="8" x2="21" y2="8"/><line x1="3" y1="16" x2="21" y2="16"/><line x1="3" y1="12" x2="15" y2="12"/></svg>',
  translate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 5h12M9 3v2m1.048 3.5A18.024 18.024 0 016 13.823M9 17l.228-.338M12.758 17.868l-3.53-5.043M15 5l-3 10m5-7h4m-2 0v2m0 0a14 14 0 01-3 5.264M18 13a14 14 0 01-5 3.656"/></svg>'
};

export class RichTextField {
  constructor(containerEl, { fieldName, placeholder, initialHTML = '', onChange, onTranslate }) {
    this.container = containerEl;
    this.fieldName = fieldName;
    this.onChange = onChange;
    this.onTranslate = onTranslate;
    this.placeholder = placeholder || '';
    this._translating = false;

    this._render();
    this.setHTML(initialHTML);
  }

  _render() {
    this.container.innerHTML = '';
    this.container.className = 'rt-field';

    // Toolbar
    const toolbar = document.createElement('div');
    toolbar.className = 'rt-toolbar';

    const addBtn = (icon, title, action) => {
      const btn = document.createElement('button');
      btn.className = 'rt-toolbar-btn';
      btn.type = 'button';
      btn.title = title;
      btn.innerHTML = icon;
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault(); // keep focus in editor
        action(btn);
      });
      toolbar.appendChild(btn);
      return btn;
    };

    this._boldBtn = addBtn(ICONS.bold, 'Bold', () => document.execCommand('bold'));
    this._italicBtn = addBtn(ICONS.italic, 'Italic', () => document.execCommand('italic'));

    const sep1 = document.createElement('span');
    sep1.className = 'rt-toolbar-sep';
    toolbar.appendChild(sep1);

    this._ulBtn = addBtn(ICONS.ul, 'Bullet List', () => document.execCommand('insertUnorderedList'));
    this._olBtn = addBtn(ICONS.ol, 'Numbered List', () => document.execCommand('insertOrderedList'));
    addBtn(ICONS.indent, 'Indent (Sub-bullet)', () => document.execCommand('indent'));
    addBtn(ICONS.outdent, 'Outdent', () => document.execCommand('outdent'));

    const sep2 = document.createElement('span');
    sep2.className = 'rt-toolbar-sep';
    toolbar.appendChild(sep2);

    this._linkBtn = addBtn(ICONS.link, 'Insert Link', () => this._insertLink());

    // Translate button (pushed to end)
    if (this.onTranslate) {
      this._translateBtn = document.createElement('button');
      this._translateBtn.className = 'rt-toolbar-btn translate-btn';
      this._translateBtn.type = 'button';
      const lang = store.getLanguage();
      this._translateBtn.innerHTML = `${ICONS.translate} ${lang === 'he' ? 'EN' : 'HE'}`;
      this._translateBtn.title = lang === 'he' ? 'Translate to English' : 'Translate to Hebrew';
      this._translateBtn.addEventListener('click', () => this._handleTranslate());
      toolbar.appendChild(this._translateBtn);
    }

    // Editor area
    this.editorEl = document.createElement('div');
    this.editorEl.className = 'rt-editor';
    this.editorEl.contentEditable = 'true';
    this.editorEl.setAttribute('data-placeholder', this.placeholder);

    // RTL auto-detect on input
    this.editorEl.addEventListener('input', () => {
      this._autoDetectDirection();
      this._updateToolbarState();
      if (this.onChange) this.onChange(this.getHTML());
    });

    this.editorEl.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        // Tab = indent, Shift+Tab = outdent (for sub-bullets)
        if (e.shiftKey) {
          document.execCommand('outdent');
        } else {
          document.execCommand('indent');
        }
        if (this.onChange) this.onChange(this.getHTML());
      }
      // Ctrl+B, Ctrl+I
      if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
        e.preventDefault();
        document.execCommand('bold');
        this._updateToolbarState();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'i') {
        e.preventDefault();
        document.execCommand('italic');
        this._updateToolbarState();
      }
    });

    this.editorEl.addEventListener('mouseup', () => this._updateToolbarState());
    this.editorEl.addEventListener('keyup', () => this._updateToolbarState());

    // Paste handler - clean up pasted HTML
    this.editorEl.addEventListener('paste', (e) => {
      const html = e.clipboardData.getData('text/html');
      const text = e.clipboardData.getData('text/plain');
      if (html) {
        e.preventDefault();
        // Clean the HTML - keep only basic formatting
        const cleaned = this._cleanPastedHTML(html);
        document.execCommand('insertHTML', false, cleaned);
      }
    });

    this.container.appendChild(toolbar);
    this.container.appendChild(this.editorEl);
  }

  _cleanPastedHTML(html) {
    const div = document.createElement('div');
    div.innerHTML = html;
    // Remove all styles and classes except dir
    div.querySelectorAll('*').forEach(el => {
      const dir = el.getAttribute('dir');
      el.removeAttribute('style');
      el.removeAttribute('class');
      if (dir) el.setAttribute('dir', dir);
    });
    // Remove scripts, iframes, etc
    div.querySelectorAll('script, iframe, object, embed, form').forEach(el => el.remove());
    return div.innerHTML;
  }

  _autoDetectDirection() {
    // Set direction on the editor based on first character
    const text = this.editorEl.innerText.trim();
    if (text) {
      const dir = detectDirection(text);
      this.editorEl.setAttribute('dir', dir);
    }
  }

  _updateToolbarState() {
    if (this._boldBtn) this._boldBtn.classList.toggle('active', document.queryCommandState('bold'));
    if (this._italicBtn) this._italicBtn.classList.toggle('active', document.queryCommandState('italic'));
    if (this._ulBtn) this._ulBtn.classList.toggle('active', document.queryCommandState('insertUnorderedList'));
    if (this._olBtn) this._olBtn.classList.toggle('active', document.queryCommandState('insertOrderedList'));
  }

  _insertLink() {
    const sel = window.getSelection();
    const selectedText = sel.toString();
    const url = prompt('URL:', 'https://');
    if (url) {
      if (selectedText) {
        document.execCommand('createLink', false, url);
      } else {
        const a = `<a href="${url}" target="_blank">${url}</a>`;
        document.execCommand('insertHTML', false, a);
      }
      if (this.onChange) this.onChange(this.getHTML());
    }
  }

  async _handleTranslate() {
    if (this._translating || !this.onTranslate) return;
    this._translating = true;
    this._translateBtn.classList.add('translating');
    this._translateBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" class="spin"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2" fill="none" stroke-dasharray="30 70"/></svg>`;
    try {
      await this.onTranslate(this.getHTML(), this.fieldName);
    } catch (e) {
      console.error('Translation failed:', e);
    }
    this._translating = false;
    this._translateBtn.classList.remove('translating');
    const lang = store.getLanguage();
    this._translateBtn.innerHTML = `${ICONS.translate} ${lang === 'he' ? 'EN' : 'HE'}`;
  }

  getHTML() {
    return this.editorEl.innerHTML;
  }

  setHTML(html) {
    this.editorEl.innerHTML = html || '';
    this._autoDetectDirection();
  }

  getText() {
    return this.editorEl.innerText;
  }

  focus() {
    this.editorEl.focus();
  }

  destroy() {
    this.container.innerHTML = '';
  }
}
