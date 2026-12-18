document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href]');
  if (link && link.host !== location.host) {
    link.target = '_blank';
    link.rel = 'noopener';
  }
});
