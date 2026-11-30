// Small DOM helpers shared by the ui/ modules.

export const $ = (id) => document.getElementById(id);

/**
 * Create an element.
 *   el('a', { class: 'action', href, text: 'Visit', onclick: handler }, child1, child2)
 * `class` and `text` are shorthands, `on…` keys add listeners, known DOM properties are
 * assigned, and anything else becomes an attribute. Null, false and empty-string children are skipped.
 * Text is always set with textContent, never parsed as HTML.
 */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.filter((child) => child != null && child !== false && child !== ''));
  return node;
}

let toastTimer;

/** Show a short message in the corner of the page. */
export function toast(message) {
  const box = $('toast');
  box.textContent = message;
  box.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('show'), 2300);
}
