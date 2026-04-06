export class LinksManager {
  constructor(containerEl, { links = [], onChange }) {
    this.container = containerEl;
    this.links = links.map(l => ({ ...l }));
    this.onChange = onChange;
    this._render();
  }

  _render() {
    this.container.innerHTML = '';

    const wrapper = document.createElement('div');
    wrapper.className = 'links-list';

    this.links.forEach((link, idx) => {
      const item = document.createElement('div');
      item.className = 'link-item';

      // Label input
      const labelInput = document.createElement('input');
      labelInput.className = 'input';
      labelInput.type = 'text';
      labelInput.placeholder = 'Label...';
      labelInput.value = link.label || '';
      labelInput.style.maxWidth = '140px';
      labelInput.addEventListener('input', () => {
        this.links[idx].label = labelInput.value;
        this._emit();
      });

      // URL input
      const urlInput = document.createElement('input');
      urlInput.className = 'input';
      urlInput.type = 'url';
      urlInput.placeholder = 'https://...';
      urlInput.value = link.url || '';
      urlInput.addEventListener('input', () => {
        this.links[idx].url = urlInput.value;
        this._emit();
      });

      // Remove button
      const removeBtn = document.createElement('button');
      removeBtn.className = 'link-remove';
      removeBtn.type = 'button';
      removeBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
      removeBtn.addEventListener('click', () => {
        this.links.splice(idx, 1);
        this._render();
        this._emit();
      });

      item.appendChild(labelInput);
      item.appendChild(urlInput);
      item.appendChild(removeBtn);
      wrapper.appendChild(item);
    });

    // Add button
    const addBtn = document.createElement('button');
    addBtn.className = 'btn btn-sm';
    addBtn.type = 'button';
    addBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"/></svg> Add Link';
    addBtn.style.marginTop = 'var(--space-sm)';
    addBtn.addEventListener('click', () => {
      this.links.push({ id: 'l' + Date.now(), url: '', label: '' });
      this._render();
      this._emit();
      // Focus the new URL input
      const inputs = this.container.querySelectorAll('.link-item:last-child input[type="url"]');
      if (inputs.length) inputs[0].focus();
    });

    this.container.appendChild(wrapper);
    this.container.appendChild(addBtn);
  }

  _emit() {
    if (this.onChange) this.onChange(this.links);
  }

  getLinks() {
    return this.links.filter(l => l.url);
  }

  destroy() {
    this.container.innerHTML = '';
  }
}
