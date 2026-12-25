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
    // Opens upwards when there isn't room below, and focusing the current option mustn't scroll the page
    const box = button.getBoundingClientRect();
    list.classList.toggle('up', innerHeight - box.bottom < list.offsetHeight + 8 && box.top > innerHeight - box.bottom);
    button.setAttribute('aria-expanded', 'true');
    list.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true });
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

// Typing only digits fills in the punctuation, like osrsrecords.com: 12546 becomes 12:54.6.
// Times are kept with tenths (12:45.0); on the page a whole second drops the .0
const showTime = (t) => (t ? t.replace(/\.0$/, '') : t);

function timeInput(input) {
  input.inputMode = 'numeric';
  input.addEventListener('input', () => {
    const digits = input.value.replace(/\D/g, '').slice(0, 6);
    if (digits.length < 2) return void (input.value = digits);
    const whole = digits.slice(0, -1);
    input.value = `${whole.length > 2 ? `${whole.slice(0, -2)}:${whole.slice(-2)}` : whole}.${digits.slice(-1)}`;
  });
}

const DISCORD_ICON = `
<svg width="18" height="18" viewBox="0 0 24 24"
     xmlns="http://www.w3.org/2000/svg"
     aria-hidden="true">
  <path fill="#be6535" d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057.1 18.082.114 18.1.128 18.11a19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z"/>

  <path fill="#0b0b0b" d="M8.02 15.331c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.175 1.096 2.157 2.419 0 1.334-.956 2.419-2.157 2.419zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.175 1.096 2.157 2.419 0 1.334-.947 2.419-2.157 2.419z"/>
</svg>
`;

const RANK_ICONS = {
  Trial: 'recruit', 'New Member': 'corporal', 'Full Member': 'sergeant', 'Senior Member': 'colonel',
  Veteran: 'marshal', Elder: 'lieutenant', Champion: 'captain',
};

// Who's signed in is remembered for a few minutes so each page can draw the header straight away
// without asking the server again. Signing out clears it.
const ME_KEY = 'vintage-me';
const ME_FOR = 5 * 60 * 1000;

function rememberedMe() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(ME_KEY));
    return saved && Date.now() - saved.at < ME_FOR ? saved.me : null;
  } catch {
    return null;
  }
}

function forgetMe() {
  try { sessionStorage.removeItem(ME_KEY); } catch {}
}

async function fetchMe() {
  const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
  if (!res.ok) return null;
  const me = await res.json();
  try { sessionStorage.setItem(ME_KEY, JSON.stringify({ at: Date.now(), me })); } catch {}
  return me;
}

const savedMe = rememberedMe();
const currentMe = savedMe ? Promise.resolve(savedMe) : fetchMe();

function account() {
  const slot = document.querySelector('.site-header > span');
  if (!slot) return;
  slot.className = 'account';

  const error = new URLSearchParams(location.search).get('error');
  if (error === 'not_member') {
    const note = document.createElement('div');
    note.className = 'wrap';
    note.append(Object.assign(document.createElement('p'), { className: 'signin-note fact', textContent: 'You need to be ranked in the Vintage Discord to sign in.' }));
    slot.closest('header').after(note);
  }

  if (savedMe) return showAccount(slot, savedMe);
  return currentMe.then((me) => showAccount(slot, me));
}

function showAccount(slot, me) {
  if (!me) {
    const signin = document.createElement('a');
    signin.className = 'signin';
    signin.href = `/api/auth/login?next=${encodeURIComponent(location.pathname)}`;
    signin.innerHTML = `${DISCORD_ICON}<span>Sign in</span>`;
    slot.replaceChildren(signin);
    return;
  }

  const avatar = document.createElement('img');
  avatar.alt = '';
  avatar.src = me.avatar
    ? `https://cdn.discordapp.com/avatars/${me.discord_id}/${me.avatar}.png?size=64`
    : `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(me.discord_id) >> 22n) % 6}.png`;

  const button = document.createElement('button');
  button.className = 'account-button fact';
  button.setAttribute('aria-expanded', 'false');
  button.append(avatar, Object.assign(document.createElement('span'), { textContent: me.name }));
  const notice = () => Object.assign(document.createElement('b'), { className: 'waiting rejected-notice', textContent: me.rejected, title: 'Diary rejected' });
  if (me.rejected) button.append(notice());

  const menu = document.createElement('div');
  menu.className = 'account-menu';
  menu.hidden = true;
  const rank = document.createElement('span');
  rank.className = 'fact muted';
  const rankIcon = document.createElement('img');
  rankIcon.src = `/icons/ranks/${RANK_ICONS[me.rank]}.png`;
  rankIcon.alt = '';
  rank.append(rankIcon, me.rank);
  menu.append(rank);
  if (me.rsn) {
    const mine = document.createElement('a');
    mine.className = 'fact';
    mine.href = `/player/${encodeURIComponent(me.rsn)}`;
    mine.textContent = 'Profile';
    if (me.rejected) mine.append(notice());
    menu.append(mine);
  }
  const signout = document.createElement('button');
  signout.className = 'fact';
  signout.textContent = 'Sign out';
  signout.onclick = () => {
    forgetMe();
    fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).then(() => location.reload());
  };
  menu.append(signout);

  button.onclick = () => {
    menu.hidden = !menu.hidden;
    button.setAttribute('aria-expanded', !menu.hidden);
  };
  document.addEventListener('click', (e) => {
    if (!slot.contains(e.target)) {
      menu.hidden = true;
      button.setAttribute('aria-expanded', 'false');
    }
  });
  slot.replaceChildren(button, menu);

  if (me.is_staff) {
    const admin = document.createElement('a');
    admin.className = 'fact';
    admin.href = '/admin';
    admin.textContent = 'Admin';
    if (location.pathname.startsWith('/admin')) admin.setAttribute('aria-current', 'page');
    if (me.waiting) admin.append(Object.assign(document.createElement('b'), { className: 'waiting', textContent: me.waiting }));
    slot.closest('header').querySelector('nav').append(admin);
  }
}

// Resources opens its menu just under the button: on hover with a mouse, on tap on a touch screen
function resourcesMenu() {
  const button = document.querySelector('.nav-group');
  const menu = document.getElementById('resources');
  if (!button || !menu) return;
  const header = button.closest('header');
  let timer;
  const close = () => { menu.hidden = true; button.setAttribute('aria-expanded', 'false'); };
  const open = () => {
    clearTimeout(timer);
    if (!menu.hidden) return;
    menu.hidden = false;
    const b = button.getBoundingClientRect();
    const h = header.getBoundingClientRect();
    const left = Math.min(Math.max(b.left + b.width / 2 - menu.offsetWidth / 2, h.left + 8), h.right - menu.offsetWidth - 8);
    menu.style.left = `${left - h.left}px`;
    menu.style.top = `${b.bottom - h.top}px`;
    button.setAttribute('aria-expanded', 'true');
  };
  if (matchMedia('(hover: hover)').matches) {
    const later = () => { timer = setTimeout(close, 150); };   // a short grace period to move the mouse from the button to the menu
    [button, menu].forEach((node) => {
      node.addEventListener('mouseenter', open);
      node.addEventListener('mouseleave', later);
    });
    button.addEventListener('focus', open);
    menu.addEventListener('focusout', (e) => { if (!menu.contains(e.relatedTarget) && e.relatedTarget !== button) close(); });
  } else {
    button.onclick = () => (menu.hidden ? open() : close());
    document.addEventListener('pointerdown', (e) => { if (!button.contains(e.target) && !menu.contains(e.target)) close(); });
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  window.addEventListener('resize', close);
}
resourcesMenu();

// On phones the menu shows one link at a time; the arrows step to the previous or next one.
function navArrows() {
  const nav = document.querySelector('.site-header nav');
  if (!nav) return () => {};
  const wrap = document.createElement('div');
  wrap.className = 'nav-wrap';
  nav.replaceWith(wrap);
  const arrow = (dir) => {
    const b = document.createElement('button');
    b.className = 'nav-arrow';
    b.type = 'button';
    b.textContent = dir < 0 ? '‹' : '›';
    b.setAttribute('aria-label', dir < 0 ? 'Scroll menu left' : 'Scroll menu right');
    b.onclick = () => nav.scrollBy({ left: dir * nav.clientWidth, behavior: 'smooth' });
    return b;
  };
  const prev = arrow(-1);
  const next = arrow(1);
  wrap.append(prev, nav, next);
  const update = () => {
    prev.disabled = nav.scrollLeft <= 1;
    next.disabled = nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 1;
  };
  nav.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  const settle = () => {
    nav.querySelector('[aria-current="page"], [data-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    update();
  };
  settle();
  return settle;
}

const settleNav = navArrows();
Promise.resolve(account()).then(settleNav);
