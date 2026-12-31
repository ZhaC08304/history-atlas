// Registers sw.js, which sits next to this file, so the map reopens with no connection.
if (location.protocol.startsWith('http') && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(new URL('sw.js', document.currentScript.src)).catch(() => {});
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data !== 'newer-map' || document.getElementById('newer')) return;
    const b = document.createElement('button');
    b.id = 'newer';
    b.className = 'btn go';
    b.textContent = 'A newer map is ready. Reload';
    b.style.cssText = 'position:absolute;z-index:1100;right:70px;top:10px';
    b.addEventListener('click', () => location.reload());
    document.body.append(b);
  });
}
