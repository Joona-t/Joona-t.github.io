// Direct links and repeat clicks should reveal the same disclosure, even after it was closed.
(() => {
  const panel = document.getElementById('walking-atlas');
  if (!panel) return;
  const reveal = () => { panel.open = true; };
  document.querySelectorAll('a[href="#walking-atlas"]').forEach(link => { link.addEventListener('click', reveal); });
  const openFragment = () => {
    if (location.hash === '#walking-atlas') reveal();
  };
  window.addEventListener('hashchange', openFragment);
  openFragment();
})();
