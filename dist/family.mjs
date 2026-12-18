import { translate, markup } from './language.mjs';
import { relatives } from './lineage.mjs';
import { portrait } from './creature.mjs';
import { organs } from './sim.mjs';

export function family(w, root, dialog, focus) {
  const path = [];
  let up = false,
    living = false;
  const body = dialog.querySelector('#pedigree');
  function open(id) {
    dialog.querySelector('h2').firstChild.textContent = translate('Family tree · #' + id);
    const node = w.tree.get(id);
    const descendants = relatives(w, id);
    const ancestors = relatives(w, id, true);
    const alive = [...descendants.keys()].filter((k) => !w.tree.get(k).death).length;
    const individual = w.animals.find((a) => a.id === id);
    const parts = [...new Set(node.body.flatMap(organs))];
    body.innerHTML = markup(`<div class="relative"><div><strong>#${id} · Gen ${node.generation}</strong>
  <small>Born day ${node.day} · ${node.death ? node.cause + ' on day ' + node.death : 'Alive'} · Form ${node.form}</small>
  <small>${parts.join(' · ') || 'Simple body'}</small></div></div>
  <p class="mutation">${node.change}</p>
  <div class="options"><button id="backBranch" ${path.length ? '' : 'disabled'}>Previous</button><button id="locateKin" ${individual ? '' : 'disabled'}>Inspect on map</button></div>
  <div class="metrics"><div>${node.offspring.length}<small>Children</small></div><div>${descendants.size}<small>Descendants</small></div><div>${alive}<small>Still alive</small></div></div>
  <div class="options"><button id="down" class="${up ? '' : 'active'}">Descendants</button><button id="up" class="${up ? 'active' : ''}">Ancestors</button></div>
  <div class="filters"><select aria-label="Family depth" id="branchDepth"><option value="0">All generations</option></select><label><input type="checkbox" ${living ? 'checked' : ''}> Living only</label></div>
  <div id="branches"></div>`);
    const find = (q) => body.querySelector(q);
    find('.relative').prepend(portrait(node.body));
    find('#backBranch').onclick = () => open(path.pop());
    find('#locateKin').onclick = () => {
      dialog.onclose = null;
      focus(individual);
    };
    find('#up').onclick = () => {
      up = true;
      open(id);
    };
    find('#down').onclick = () => {
      up = false;
      open(id);
    };
    const level = find('select'),
      branch = find('#branches'),
      entries = [...(up ? ancestors : descendants)];
    for (const n of new Set(entries.map((e) => e[1]))) {
      const label =
        n === 1
          ? up
            ? 'Parents'
            : 'Children'
          : n === 2
            ? up
              ? 'Grandparents'
              : 'Grandchildren'
            : (up ? 'Ancestors' : 'Descendants') + ' · ' + n + ' steps';
      level.add(new Option(translate(label), n));
    }
    function list() {
      branch.replaceChildren();
      const rows = entries.filter(
        ([k, n]) => (!living || !w.tree.get(k).death) && (!+level.value || +level.value === n),
      );
      if (!rows.length)
        branch.innerHTML = markup(
          '<p>' +
            (entries.length
              ? 'No relatives match the filters.'
              : up
                ? 'This organism is a founder.'
                : 'No descendants recorded.') +
            '</p>',
        );
      let cursor = 0;
      function page() {
        branch.querySelector('.widebtn')?.remove();
        for (const [k, n] of rows.slice(cursor, cursor + 24)) {
          const r = w.tree.get(k),
            button = document.createElement('button');
          button.className = 'kinRow';
          const role =
            n === 1
              ? up
                ? 'Parent'
                : 'Child'
              : n === 2
                ? up
                  ? 'Grandparent'
                  : 'Grandchild'
                : n + ' steps';
          button.innerHTML = markup(
            `<span><strong>#${k} · Gen ${r.generation}</strong><small>${role} · Form ${r.form} · ${r.offspring.length} offspring</small></span><b class="${r.death ? 'lost' : ''}">${r.death ? 'Died day ' + r.death : 'Alive'}</b>`,
          );
          button.prepend(portrait(r.body));
          button.onclick = () => {
            path.push(id);
            open(k);
          };
          branch.append(button);
        }
        cursor += 24;
        if (cursor < rows.length) {
          const more = document.createElement('button');
          more.className = 'widebtn';
          more.textContent = translate('Show more · ' + (rows.length - cursor) + ' left');
          more.onclick = page;
          branch.append(more);
        }
      }
      page();
    }
    level.onchange = list;
    find('input').onchange = (e) => {
      living = e.target.checked;
      list();
    };
    list();
    dialog.scrollTop = 0;
  }
  open(root.id);
}
