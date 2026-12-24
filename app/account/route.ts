// Match the storefront's standalone DOM modules. No React hydration races with locale changes.
const html = `<!doctype html><html lang="uk"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Особистий кабінет — Kari-San</title>
<link rel="stylesheet" href="/customer-account.css"/>
 </head><body><main>
  <a id="home" href="/"><img src="/assets/kari-san-logo-transparent.png" alt="Kari-San" width="72" height="69"/> <span>До магазину</span></a>
  <h1>Особистий кабінет</h1>
  <p id="account-status" role="status">…</p>
  <form id="account-form" hidden>
   <label><span>Email</span><input name="email" type="email" autocomplete="email" maxlength="254" required/></label>
   <label><span id="password-label">Пароль</span><input name="password" type="password" minlength="8" maxlength="128" autocomplete="current-password" required/></label>
   <button id="submit-account">Увійти</button>
   <div id="options"><button type="button" data-mode="register"></button><button type="button" data-mode="recover"></button><button type="button" data-mode="login"></button></div>
   <small id="mail-note"></small>
  </form>
  <button id="account-logout" hidden>Вийти</button>
  <section id="account-orders"></section>
  <script type="module" src="/customer-account.js"></script>
 </main></body></html>`;

export function GET(){
 return new Response(html,{headers:{
  'Content-Type':'text/html; charset=utf-8',
  'Cache-Control':'private, no-store',
  'Referrer-Policy':'no-referrer',
  'X-Robots-Tag':'noindex, nofollow',
  'Content-Security-Policy':"default-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'"
 }});
}
