import messages from './pt-BR.json' with { type: 'json' };

const phrases = Object.keys(messages).sort((a, b) => b.length - a.length);
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pattern = new RegExp(
  '(?<![\\p{L}\\d_])(?:' +
    phrases.map((key) => (/^1 /.test(key) ? '(?<!\\d[.,])' + escape(key) : escape(key))).join('|') +
    ')(?![\\p{L}\\d_])',
  'gu',
);

export function translate(value) {
  if (typeof value !== 'string') return value;
  if (Object.hasOwn(messages, value)) return messages[value];
  return value.replace(pattern, (key) => messages[key]).replace(/(\d)\.(?=\d)/g, '$1,');
}
export function markup(html) {
  return html.replace(/<[^>]*>|[^<]+/g, (part) =>
    part.startsWith('<')
      ? part.replace(
          /(aria-label|title)="([^"]*)"/g,
          (_, key, value) => key + '="' + translate(value) + '"',
        )
      : translate(part),
  );
}
export function localizeShell() {
  document.title = translate(document.title);
  const nodes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = nodes.nextNode(); n; n = nodes.nextNode()) n.data = translate(n.data);
  for (const attr of ['title', 'aria-label']) {
    for (const el of document.querySelectorAll('[' + attr + ']'))
      el.setAttribute(attr, translate(el.getAttribute(attr)));
  }
}
