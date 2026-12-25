import { Wheel } from './wheel.js';
import { cue } from './audio.js';
import { choice, newSelection, stages } from './catalog.js';
const $ = (id) => document.getElementById(id);
export function freePlay({ show, launch, preview }) {
  const config = newSelection();
  let index = 0,
    editing = false;
  const getConfig = () => ({ ...config });
  function advance() {
    cue('confirm');
    if (editing || index === stages.length - 1) review();
    else open(index + 1);
  }
  function open(i, edit = false) {
    show('select', () => {
      index = i;
      editing = edit;
      const stage = stages[i];
      $('select').dataset.stage = stage.key;
      $('select').querySelector('footer span').textContent =
        stage.items.length === 1 ? 'Tap to select' : 'Swipe · Tap to select';
      $('select-title').textContent = 'Choose ' + stage.name;
      $('steps').textContent = ['I', 'II', 'III'][i] + ' / III';
      $('select-next').textContent = edit || i === 2 ? 'Review' : 'Next';
      function update(item) {
        config[stage.key] = item.id;
        $('option-name').textContent = item.label;
        $('option-desc').textContent = item.description;
        preview(stage.key, getConfig());
      }
      const selected = choice(stage, config);
      update(selected);
      return new Wheel(
        $('select-wheel'),
        stage.items.map((x) => x.label),
        stage.items.indexOf(selected),
        (j) => {
          cue('focus');
          update(stage.items[j]);
        },
        advance,
      );
    });
  }
  function review() {
    show('review', () => {
      const cards = stages.map((stage, i) => {
        const item = choice(stage, config);
        const button = document.createElement('button');
        for (const [tag, text] of [
          ['span', stage.name],
          ['strong', item.label],
          ['p', item.description],
          ['span', 'Edit'],
        ]) {
          const el = document.createElement(tag);
          el.textContent = text;
          button.append(el);
        }
        button.onclick = () => {
          cue('confirm');
          open(i, true);
        };
        return button;
      });
      $('review-items').replaceChildren(...cards);
    });
  }
  function back(screen) {
    if (screen === 'review') open(2);
    else if (editing) review();
    else if (index > 0) open(index - 1);
    else show('main');
  }
  $('select-next').onclick = advance;
  $('launch').onclick = () => launch(getConfig());
  function reset() {
    Object.assign(config, newSelection());
    index = 0;
    editing = false;
  }
  return { open, back, getConfig, reset };
}
