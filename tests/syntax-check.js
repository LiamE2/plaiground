if (!/[?&]ns=/.test(location.search)) { location.replace(location.pathname + '?ns=syntax'); }
window.__errs = [];
window.addEventListener('error', function (e) { window.__errs.push((e.filename || '').split('/').slice(-2).join('/') + ':' + e.lineno + ':' + e.colno + ' ' + e.message); });
fetch('../index.html').then(function (r) { return r.text(); }).then(function (t) {
  var list = [], re = /<script(?: defer)? src="(js\/[^"]+)"/g, m;
  while ((m = re.exec(t))) list.push(m[1]);
  var i = 0;
  (function next() {
    if (i >= list.length) { document.getElementById('out').textContent = JSON.stringify(window.__errs, null, 1); window.__done = true; return; }
    var f = list[i++];
    if (/99-app\.js$/.test(f)) { next(); return; }
    var s = document.createElement('script'); s.src = '../' + f;
    s.onload = next; s.onerror = next;
    document.head.appendChild(s);
  })();
});