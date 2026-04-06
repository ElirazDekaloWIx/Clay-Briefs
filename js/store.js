const STORAGE_KEY = 'clay-briefs-v2-data';
const IDB_NAME = 'clay-briefs-images';
const IDB_STORE = 'images';

function getDefaultData() {
  return {
    meta: { version: '2.0.0', lastBriefId: 0 },
    settings: {
      language: 'he',
      translationApiKey: '',
      translationProvider: 'gemini',
      designers: [],
      statuses: [
        { id: 'draft', label: '\u05D8\u05D9\u05D5\u05D8\u05D4', labelEn: 'Draft', color: '#999999' },
        { id: 'in-progress', label: '\u05D1\u05E2\u05D1\u05D5\u05D3\u05D4', labelEn: 'In Progress', color: '#E9B444' },
        { id: 'review', label: '\u05D1\u05D1\u05D3\u05D9\u05E7\u05D4', labelEn: 'Review', color: '#5744FF' },
        { id: 'done', label: '\u05D4\u05D5\u05E9\u05DC\u05DD', labelEn: 'Done', color: '#09D37F' }
      ],
      families: []
    },
    briefs: []
  };
}

class Store {
  constructor() {
    this._data = null;
    this._db = null;
  }

  async init() {
    this._data = this._load();
    this._db = await this._openIDB();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (data.meta && data.briefs) return data;
      }
    } catch (e) {
      console.warn('Store: failed to parse localStorage, using defaults', e);
    }
    const defaults = getDefaultData();
    this._persist(defaults);
    return defaults;
  }

  _persist(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  _openIDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        console.warn('Store: IndexedDB not available, images will use fallback');
        resolve(null);
      };
    });
  }

  getData() {
    return this._data;
  }

  save(data) {
    this._data = data;
    this._persist(data);
  }

  // Settings
  getSettings() { return this._data.settings; }

  updateSettings(partial) {
    Object.assign(this._data.settings, partial);
    this._persist(this._data);
  }

  getLanguage() { return this._data.settings.language; }

  setLanguage(lang) {
    this._data.settings.language = lang;
    this._persist(this._data);
  }

  // Briefs CRUD
  getAllBriefs() { return this._data.briefs; }

  getBrief(id) {
    return this._data.briefs.find(b => b.id === id) || null;
  }

  createBrief() {
    this._data.meta.lastBriefId++;
    const id = this._data.meta.lastBriefId;
    const brief = {
      id,
      displayId: String(id).padStart(3, '0'),
      name: '',
      nameEn: '',
      familyId: null,
      statusId: 'draft',
      designerId: null,
      concept: '',
      conceptEn: '',
      requirements: '',
      requirementsEn: '',
      specialContent: '',
      specialContentEn: '',
      links: [],
      inspirations: [],
      notes: '',
      notesEn: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this._data.briefs.push(brief);
    this._persist(this._data);
    return brief;
  }

  updateBrief(id, updates) {
    const idx = this._data.briefs.findIndex(b => b.id === id);
    if (idx === -1) return null;
    Object.assign(this._data.briefs[idx], updates, { updatedAt: new Date().toISOString() });
    this._persist(this._data);
    return this._data.briefs[idx];
  }

  deleteBrief(id) {
    const idx = this._data.briefs.findIndex(b => b.id === id);
    if (idx === -1) return false;
    this._data.briefs.splice(idx, 1);
    this._persist(this._data);
    // Clean up images from IDB
    this._cleanupBriefImages(id);
    return true;
  }

  // IndexedDB Image methods
  async saveImage(key, blob) {
    if (!this._db) return null;
    return new Promise((resolve, reject) => {
      const tx = this._db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(blob, key);
      tx.oncomplete = () => resolve(key);
      tx.onerror = () => reject(tx.error);
    });
  }

  async getImage(key) {
    if (!this._db) return null;
    return new Promise((resolve, reject) => {
      const tx = this._db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async deleteImage(key) {
    if (!this._db) return;
    return new Promise((resolve, reject) => {
      const tx = this._db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async _cleanupBriefImages(briefId) {
    if (!this._db) return;
    const tx = this._db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.getAllKeys();
    req.onsuccess = () => {
      const keys = req.result.filter(k => String(k).startsWith(`img-${briefId}-`));
      keys.forEach(k => store.delete(k));
    };
  }

  // Export / Import
  exportJSON() {
    return JSON.stringify(this._data, null, 2);
  }

  importJSON(json) {
    try {
      const data = JSON.parse(json);
      if (!data.meta || !data.briefs) throw new Error('Invalid format');
      this._data = data;
      this._persist(data);
      return true;
    } catch (e) {
      console.error('Import failed:', e);
      return false;
    }
  }
}

export const store = new Store();
