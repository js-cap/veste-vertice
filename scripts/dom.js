/**
 * Tiny DOM builder shared by the newer blocks (bag, account, search).
 * Falsy attributes and children (except 0) are skipped, so conditions can be inlined.
 * @param {string} tag element name
 * @param {Object<string, string|boolean>} attrs attributes
 * @param {...(Node|string|Array|null|undefined|false)} children
 * @returns {HTMLElement}
 */
// eslint-disable-next-line import/prefer-default-export
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== false) {
      node.setAttribute(key, value === true ? '' : value);
    }
  });
  children.flat().forEach((child) => {
    if (child !== undefined && child !== null && child !== false) {
      node.append(child instanceof Node ? child : document.createTextNode(child));
    }
  });
  return node;
}
