(() => {
  for (const picker of document.querySelectorAll('.trip-picker')) {
    const input = picker.querySelector('input');
    const trigger = picker.querySelector('[role=combobox]');
    const value = trigger.querySelector('.trip-value');
    const menu = picker.querySelector('[role=listbox]');
    const options = [...menu.querySelectorAll('[role=option]')];
    let active = 0;

    function highlight(index) {
      active = Math.max(0, Math.min(options.length - 1, index));
      options.forEach((option, i) => option.classList.toggle('active', i === active));
      trigger.setAttribute('aria-activedescendant', options[active].id);
    }
    function open() {
      menu.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      highlight(options.findIndex(option => option.getAttribute('aria-selected') === 'true'));
    }
    function close() {
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      trigger.removeAttribute('aria-activedescendant');
    }
    function choose(index) {
      input.value = options[index].textContent;
      value.textContent = input.value;
      trigger.classList.add('has-value');
      options.forEach((option, i) => option.setAttribute('aria-selected', String(i === index)));
      close();
      input.dispatchEvent(new Event('change', {bubbles: true}));
      trigger.focus({preventScroll: true});
    }
    trigger.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch') e.preventDefault();
    });
    trigger.addEventListener('click', () => {
      if (menu.hidden) {
        trigger.focus({preventScroll: true});
        open();
      } else {
        close();
      }
    });
    trigger.addEventListener('keydown', event => {
      if (event.key === 'Tab') { close(); return; }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape', 'Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      if (event.key === 'Escape') { close(); return; }
      if (event.key === 'Enter' || event.key === ' ') {
        if (menu.hidden) open(); else choose(active);
        return;
      }
      const wasClosed = menu.hidden;
      if (wasClosed) open();
      if (event.key === 'Home') highlight(0);
      else if (event.key === 'End' || (event.key === 'ArrowUp' && wasClosed && !input.value)) highlight(options.length - 1);
      else if (!wasClosed) highlight(active + (event.key === 'ArrowDown' ? 1 : -1));
    });
    options.forEach((option, index) => {
      option.addEventListener('pointermove', () => highlight(index));
      option.addEventListener('pointerdown', e => e.preventDefault());
      option.addEventListener('click', () => choose(index));
    });
    document.addEventListener('pointerdown', e => { if (!picker.contains(e.target)) close(); });
    picker.addEventListener('focusout', e => { if (!picker.contains(e.relatedTarget)) close(); });
  }
})();
