document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href]');
  if (link && link.host !== location.host) {
    link.target = '_blank';
    link.rel = 'noopener';
  }
});

// Replaces a <select> with a styled list; the select stays in the page and keeps its value and change events.
function dropdown(select) {
  const wrap = document.createElement('div');
  const button = document.createElement('button');
  const list = document.createElement('ul');
  wrap.className = 'dropdown';
  button.type = 'button';
  button.className = 'control';
  button.setAttribute('aria-haspopup', 'listbox');
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-label', select.getAttribute('aria-label'));
  list.className = 'dropdown-list';
  list.setAttribute('role', 'listbox');
  list.hidden = true;
  select.replaceWith(wrap);
  wrap.append(select, button, list);

  const label = () => { button.textContent = select.selectedOptions[0]?.text || ''; };
  const close = () => {
    list.hidden = true;
    button.setAttribute('aria-expanded', 'false');
  };
  const choose = (value) => {
    close();
    button.focus();
    if (select.value === value) return;
    select.value = value;
    label();
    select.dispatchEvent(new Event('change'));
  };

  button.onclick = () => {
    if (!list.hidden) return close();
    list.replaceChildren(...[...select.options].map((option) => {
      const item = document.createElement('li');
      item.setAttribute('role', 'option');
      item.tabIndex = -1;
      item.textContent = option.text;
      item.setAttribute('aria-selected', option.selected);
      item.onclick = () => choose(option.value);
      return item;
    }));
    list.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    list.querySelector('[aria-selected="true"]')?.focus();
  };

  list.onkeydown = (e) => {
    const items = [...list.children];
    const i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') items[Math.min(i + 1, items.length - 1)].focus();
    else if (e.key === 'ArrowUp') items[Math.max(i - 1, 0)].focus();
    else if (e.key === 'Enter' && i >= 0) choose(select.options[i].value);
    else if (e.key === 'Escape') { close(); button.focus(); }
    else return;
    e.preventDefault();
  };

  document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) close(); });
  label();
}
