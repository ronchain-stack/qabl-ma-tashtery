// The whole front end: one screen, RTL Arabic, no framework, no build step.
// It never sees the Coingecko key - it only calls our own /api/check.

export const page = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>قبل ما تشتري — فحص توكن على سولانا</title>
<meta name="description" content="الصق عنوان توكن على سولانا واحصل على رأي واضح بالمصري: السيولة، عمر البول، الحيتان، صلاحيات السك، وضغط البيع.">
<style>
  :root {
    --bg: #0a0e14;
    --card: #121822;
    --card2: #0e141d;
    --line: #1f2937;
    --text: #e8edf5;
    --muted: #93a1b5;
    --high: #ff5a5f;
    --medium: #ffb020;
    --ok: #22c98a;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: var(--bg); color: var(--text); }
  body {
    font-family: "Segoe UI", Tahoma, "Noto Kufi Arabic", "Cairo", system-ui, sans-serif;
    min-height: 100vh;
    background-image: radial-gradient(1200px 500px at 50% -180px, #16263b 0%, transparent 70%);
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 28px 16px 40px;
  }
  .wrap { width: 100%; max-width: 620px; }
  header { text-align: center; margin-bottom: 22px; }
  .logo { display: inline-flex; align-items: center; gap: 10px; font-weight: 800; font-size: 26px; letter-spacing: 0; }
  .logo .dot { width: 12px; height: 12px; border-radius: 50%; background: var(--ok); box-shadow: 0 0 18px var(--ok); }
  .sub { color: var(--muted); font-size: 15px; line-height: 1.7; margin: 10px auto 0; max-width: 460px; }
  form { display: flex; gap: 8px; margin: 22px 0 6px; }
  input[type=text] {
    flex: 1; min-width: 0; background: var(--card2); color: var(--text);
    border: 1px solid var(--line); border-radius: 14px; padding: 15px 16px;
    font-size: 15px; font-family: inherit; direction: ltr; text-align: left;
  }
  input[type=text]:focus { outline: none; border-color: #2f6df6; box-shadow: 0 0 0 3px rgba(47,109,246,.18); }
  button {
    font-family: inherit; font-size: 15px; font-weight: 700; cursor: pointer;
    border: 0; border-radius: 14px; padding: 15px 22px;
    background: linear-gradient(180deg, #3b82f6, #2563eb); color: #fff;
  }
  button:disabled { opacity: .55; cursor: default; }
  .hint { color: var(--muted); font-size: 13px; text-align: center; margin-bottom: 10px; }
  .examples { display: flex; gap: 8px; align-items: center; justify-content: center; flex-wrap: wrap; margin-bottom: 20px; color: var(--muted); font-size: 12.5px; }
  .examples button { background: var(--card2); border: 1px solid var(--line); color: var(--text); font-weight: 600; padding: 6px 12px; border-radius: 999px; font-size: 12.5px; }
  .card { background: var(--card); border: 1px solid var(--line); border-radius: 20px; padding: 20px; margin-top: 16px; }
  .verdict { display: flex; align-items: flex-start; gap: 14px; }
  .badge {
    flex: 0 0 auto; width: 54px; height: 54px; border-radius: 16px;
    display: grid; place-items: center; font-size: 26px; font-weight: 800;
  }
  .badge.high { background: rgba(255,90,95,.14); color: var(--high); border: 1px solid rgba(255,90,95,.35); }
  .badge.medium { background: rgba(255,176,32,.14); color: var(--medium); border: 1px solid rgba(255,176,32,.35); }
  .badge.ok { background: rgba(34,201,138,.14); color: var(--ok); border: 1px solid rgba(34,201,138,.35); }
  .vtitle { font-size: 21px; font-weight: 800; margin: 0 0 6px; }
  .vtitle.high { color: var(--high); } .vtitle.medium { color: var(--medium); } .vtitle.ok { color: var(--ok); }
  .vsummary { color: #c3cede; font-size: 15px; line-height: 1.8; margin: 0; }
  .token { display: flex; align-items: center; gap: 10px; margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--line); }
  .token img { width: 34px; height: 34px; border-radius: 50%; background: #1b2431; }
  .token .tname { font-weight: 700; }
  .token .tprice { color: var(--muted); font-size: 13px; margin-inline-start: auto; direction: ltr; }
  .up { color: var(--ok); } .down { color: var(--high); }
  .factor { padding: 14px 0; border-top: 1px solid var(--line); }
  .factor:first-of-type { border-top: 0; }
  .frow { display: flex; align-items: baseline; gap: 10px; }
  .fdot { width: 9px; height: 9px; border-radius: 50%; flex: 0 0 auto; position: relative; top: -2px; }
  .fdot.high { background: var(--high); } .fdot.medium { background: var(--medium); } .fdot.ok { background: var(--ok); }
  .flabel { font-weight: 700; font-size: 15px; }
  .fvalue { margin-inline-start: auto; color: var(--muted); font-size: 13px; }
  .fnote { color: #a9b6c8; font-size: 14px; line-height: 1.8; margin: 6px 0 0 19px; }
  .actions { display: flex; gap: 8px; margin-top: 16px; }
  .actions button { background: var(--card2); border: 1px solid var(--line); color: var(--text); font-weight: 600; padding: 12px 16px; font-size: 14px; }
  .actions button.primary { background: linear-gradient(180deg,#3b82f6,#2563eb); border: 0; }
  .err { color: var(--high); font-size: 14px; line-height: 1.7; }
  .spin { display: inline-block; width: 16px; height: 16px; border: 2px solid rgba(255,255,255,.35); border-top-color: #fff; border-radius: 50%; animation: sp .8s linear infinite; vertical-align: -3px; margin-inline-end: 8px; }
  @keyframes sp { to { transform: rotate(360deg); } }
  footer { margin-top: 26px; color: var(--muted); font-size: 12.5px; text-align: center; line-height: 1.9; }
  footer a { color: #7ea6f0; text-decoration: none; }
  .skel { height: 12px; border-radius: 6px; background: linear-gradient(90deg,#151d28,#1d2836,#151d28); background-size: 200% 100%; animation: sh 1.2s infinite; }
  @keyframes sh { to { background-position: -200% 0; } }
  .hidden { display: none !important; }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div class="logo"><span class="dot"></span>قبل ما تشتري</div>
    <p class="sub">الصق عنوان توكن على سولانا، وخد رأي واضح بالمصري في ثانية: سيولة، عمر البول، الحيتان، صلاحيات السك، وضغط البيع. كل رقم معاه سطر بيشرحه.</p>
  </header>

  <form id="f">
    <input id="q" type="text" placeholder="عنوان التوكن على Solana" autocomplete="off" spellcheck="false" aria-label="عنوان التوكن">
    <button id="go" type="submit">افحص</button>
  </form>
  <div class="hint">بيانات حقيقية من Coingecko API · مش نصيحة مالية</div>
  <div class="examples" id="ex">
    <span>جرّب مثال:</span>
    <button type="button" data-token="JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN">JUP</button>
    <button type="button" data-token="DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263">BONK</button>
    <button type="button" data-token="EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm">WIF</button>
  </div>

  <div id="out"></div>

  <footer>
    البيانات من <a href="https://www.coingecko.com/en/api" target="_blank" rel="noopener">Coingecko API</a> · شبكة Solana<br>
    مش نصيحة مالية. السعر بيتحرك في ثواني، وافحص قبل ما تحط فلوسك.
  </footer>
</div>

<script>
(function () {
  var input = document.getElementById('q');
  var out = document.getElementById('out');
  var go = document.getElementById('go');
  var ICON = { high: '✕', medium: '!', ok: '✓' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    if (n == null) return '—';
    var v = Math.abs(n);
    if (v >= 1e9) return '$' + (n / 1e9).toFixed(1) + ' مليار';
    if (v >= 1e6) return '$' + (n / 1e6).toFixed(1) + ' مليون';
    if (v >= 1e3) return '$' + (n / 1e3).toFixed(1) + ' ألف';
    return '$' + n.toFixed(0);
  }
  function loading() {
    out.innerHTML = '<div class="card"><div class="skel" style="width:45%;margin-bottom:14px"></div>' +
      '<div class="skel" style="width:80%;margin-bottom:10px"></div>' +
      '<div class="skel" style="width:65%"></div></div>';
  }
  function fail(msg) {
    out.innerHTML = '<div class="card"><p class="err">' + esc(msg) + '</p></div>';
  }
  function render(d) {
    var v = d.verdict;
    var t = d.token || {};
    var price = d.pool && d.pool.price_usd != null ? '$' + d.pool.price_usd.toPrecision(4) : '';
    var chg = d.pool && d.pool.change_24h != null
      ? '<span class="' + (d.pool.change_24h >= 0 ? 'up' : 'down') + '">' + (d.pool.change_24h >= 0 ? '+' : '') + d.pool.change_24h.toFixed(1) + '% / 24h</span>'
      : '';
    var head = '';
    if (t.name) {
      head = '<div class="token">' +
        (t.image_url ? '<img src="' + esc(t.image_url) + '" alt="">' : '') +
        '<span class="tname">' + esc(t.name) + (t.symbol ? ' <span style="color:#93a1b5;font-weight:400">' + esc(t.symbol) + '</span>' : '') + '</span>' +
        '<span class="tprice" dir="ltr">' + esc(price) + ' · ' + chg + '</span></div>';
    }
    var rows = v.factors.map(function (f) {
      return '<div class="factor"><div class="frow">' +
        '<span class="fdot ' + f.level + '"></span>' +
        '<span class="flabel">' + esc(f.label) + '</span>' +
        '<span class="fvalue">' + esc(f.value) + '</span></div>' +
        '<p class="fnote">' + esc(f.note) + '</p></div>';
    }).join('');
    var share = location.origin + '/?token=' + encodeURIComponent(t.address || input.value.trim());
    out.innerHTML =
      '<div class="card">' +
        '<div class="verdict">' +
          '<div class="badge ' + v.level + '">' + ICON[v.level] + '</div>' +
          '<div><h2 class="vtitle ' + v.level + '">' + esc(v.title) + '</h2>' +
          '<p class="vsummary">' + esc(v.summary) + '</p></div>' +
        '</div>' +
        head +
      '</div>' +
      '<div class="card">' + rows + '</div>' +
      '<div class="actions">' +
        '<button class="primary" id="copy">انسخ لينك الفحص</button>' +
        '<button id="again">افحص توكن تاني</button>' +
      '</div>' +
      '<p class="hint" style="margin-top:14px">' + esc(v.disclaimer) + '</p>';

    document.getElementById('copy').onclick = function () {
      var btn = this;
      navigator.clipboard.writeText(share).then(function () {
        btn.textContent = 'اتنسخ ✓';
        setTimeout(function () { btn.textContent = 'انسخ لينك الفحص'; }, 1600);
      }).catch(function () { btn.textContent = share; });
    };
    document.getElementById('again').onclick = function () {
      input.value = '';
      input.focus();
      out.innerHTML = '';
      history.replaceState(null, '', '/');
    };
  }

  function check(addr) {
    addr = (addr || '').trim();
    if (!addr) { input.focus(); return; }
    loading();
    go.disabled = true;
    fetch('/api/check?token=' + encodeURIComponent(addr))
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok) { fail(res.j.error || 'حصلت مشكلة، جرّب تاني.'); return; }
        render(res.j);
      })
      .catch(function () { fail('مش عارفين نوصل للسيرفر دلوقتي. جرّب تاني بعد شوية.'); })
      .then(function () { go.disabled = false; });
  }

  document.getElementById('f').addEventListener('submit', function (e) {
    e.preventDefault();
    var addr = input.value.trim();
    history.replaceState(null, '', '/?token=' + encodeURIComponent(addr));
    check(addr);
  });

  Array.prototype.forEach.call(document.querySelectorAll('#ex button'), function (b) {
    b.addEventListener('click', function () {
      input.value = b.getAttribute('data-token');
      history.replaceState(null, '', '/?token=' + input.value);
      check(input.value);
    });
  });

  var fromUrl = new URLSearchParams(location.search).get('token');
  if (fromUrl) { input.value = fromUrl; check(fromUrl); }
})();
</script>
</body>
</html>`;
