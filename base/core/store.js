/** Простое хранилище с подпиской. persist пишет в localStorage только то, что вернет pick().
 *  Личные данные покупателя сюда не кладутся никогда. */
export function createStore(initial, { key, pick } = {}) {
  let state = { ...initial };
  const subs = new Set();
  if (key) try { Object.assign(state, JSON.parse(localStorage.getItem(key)) || {}); } catch { /* приватный режим */ }
  return {
    get: () => state,
    /** Перечитать: эти же данные поменяла другая страница сайта */
    sync() { const prev = state; try { state = { ...state, ...JSON.parse(localStorage.getItem(key)) }; } catch { return; } subs.forEach(f => f(state, prev)); },
    set(patch) {
      const prev = state;
      state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
      if (key) try { localStorage.setItem(key, JSON.stringify(pick ? pick(state) : state)); } catch { /* место кончилось */ }
      subs.forEach(f => f(state, prev));
    },
    on(f) { subs.add(f); return () => subs.delete(f); }
  };
}
