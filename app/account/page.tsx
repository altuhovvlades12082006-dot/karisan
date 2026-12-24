export const metadata={title:'Особистий кабінет — Kari-San',robots:{index:false,follow:false},referrer:'no-referrer' as const};
export default function Account(){
 return <><link rel="stylesheet" href="/customer-account.css"/>
 <main>
  <a id="home" href="/"><img src="/assets/kari-san-logo-transparent.png" alt="Kari-San" width="72" height="69"/> <span>До магазину</span></a>
  <h1>Особистий кабінет</h1>
  <p id="account-status" role="status">…</p>
  <form id="account-form" hidden>
   <label><span>Email</span><input name="email" type="email" autoComplete="email" maxLength={254} required/></label>
   <label><span id="password-label">Пароль</span><input name="password" type="password" minLength={8} maxLength={128} autoComplete="current-password" required/></label>
   <button id="submit-account">Увійти</button>
   <div id="options"><button type="button" data-mode="register"/><button type="button" data-mode="recover"/><button type="button" data-mode="login"/></div>
   <small id="mail-note"/>
  </form>
  <button id="account-logout" hidden>Вийти</button>
  <section id="account-orders"/>
  <script type="module" src="/customer-account.js"/>
 </main></>
}
