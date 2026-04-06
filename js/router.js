class Router {
  constructor() {
    this._routes = [];
    this._currentDestroy = null;
    window.addEventListener('hashchange', () => this._resolve());
  }

  on(pattern, handler) {
    // pattern: '#edit/:id' or '#' or '#new' or '#settings'
    const regex = new RegExp(
      '^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'
    );
    this._routes.push({ pattern, regex, handler });
    return this;
  }

  start() {
    this._resolve();
  }

  navigate(path) {
    location.hash = path;
  }

  _resolve() {
    const hash = location.hash || '#';
    for (const route of this._routes) {
      const match = hash.match(route.regex);
      if (match) {
        if (this._currentDestroy) {
          this._currentDestroy();
          this._currentDestroy = null;
        }
        const params = match.groups || {};
        const destroy = route.handler(params);
        if (typeof destroy === 'function') {
          this._currentDestroy = destroy;
        }
        return;
      }
    }
    // Fallback to home
    if (hash !== '#') {
      location.hash = '#';
    }
  }
}

export const router = new Router();
