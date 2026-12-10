// One source, three editions. An element may carry data-ed="e", "p", "d" or a mix ("pd", "ep", ...):
// the editions (Explorer, Practitioner, Developer) it belongs to. No attribute = all three.
// pick(html, 'e' | 'p' | 'd') drops the elements that do not belong, removes the attribute from the rest,
// and unwraps a bare <span data-ed>, which exists only to mark a run of text.
'use strict';
const VOID = /^(br|hr|img|wbr|col)$/;
module.exports = function pick(html, ed) {
  let out = '', skip = 0; const stack = [];
  for (const t of html.split(/(<[^>]+>)/)) {
    const m = /^<(\/?)([a-zA-Z][a-zA-Z0-9]*)/.exec(t);
    if (!m) { if (!skip) out += t; continue; }               // text or a comment
    if (m[1]) {                                               // closing tag
      const top = stack.pop();
      if (top === undefined) throw new Error('unbalanced ' + t);
      if (top === 'drop') skip--; else if (!skip && top !== 'unwrap') out += t;
      continue;
    }
    const isVoid = VOID.test(m[2].toLowerCase()), a = /\sdata-ed="([^"]*)"/.exec(t);
    if (a && !/^[epd]{1,3}$/.test(a[1])) throw new Error('bad data-ed in ' + t);
    if (skip) { if (!isVoid) stack.push('in'); continue; }
    if (a && !a[1].includes(ed)) { if (!isVoid) { stack.push('drop'); skip++; } continue; }
    const tag = a ? t.replace(a[0], '') : t;
    if (a && tag === '<span>') { stack.push('unwrap'); continue; }
    if (!isVoid) stack.push('keep');
    out += tag;
  }
  if (stack.length) throw new Error('unclosed element');
  return out;
};
