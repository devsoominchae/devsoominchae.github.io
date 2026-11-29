// Microsoft 로그인과 Graph API 호출
// ---------- 인증 ----------
let msalApp, account;
async function initAuth() {
  if (DEMO || LINK) return true;
  if (!window.msal || !window.crypto || !crypto.subtle) { throw new Error('HTTPS(보안 연결)로 접속해야 로그인할 수 있습니다.') }
  msalApp = new window.msal.PublicClientApplication({ auth: { clientId: CFG.clientId, authority: 'https://login.microsoftonline.com/' + CFG.tenantId, redirectUri: location.origin + location.pathname }, cache: { cacheLocation: 'localStorage' } });
  const r = await msalApp.handleRedirectPromise();
  account = (r && r.account) || msalApp.getAllAccounts()[0];
  if (account) msalApp.setActiveAccount(account);
  return !!account;
}
const login = () => { return msalApp.loginRedirect({ scopes: CFG.scopes }) };
async function token() {
  try { return (await msalApp.acquireTokenSilent({ scopes: CFG.scopes, account })).accessToken }
  catch (e) { await msalApp.acquireTokenRedirect({ scopes: CFG.scopes }); throw e }
}
async function g(path, opt = {}, retryCount = 0) {
  if (PREVIEW && opt && opt.method && opt.method !== 'GET' && !path.includes('getSchedule')) throw new Error('미리보기에서는 예약·취소를 할 수 없어요');
  const t = await token();
  if (opt.signal) opt.signal.throwIfAborted();
  const r = await fetch(path.startsWith('http') ? path : 'https://graph.microsoft.com/v1.0' + path, { ...opt, headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json', Prefer: 'outlook.timezone="' + CFG.timeZone + '"', ...(opt.headers || {}) } });
  if (r.status === 204) return null;
  const j = await r.json().catch(() => ({}));
  if (opt.signal) opt.signal.throwIfAborted();
  const message = (j.error && j.error.message) || '';
  const throttled = r.status === 429 || r.status === 503 || /MailboxConcurrency|application.*busy|temporarily unavailable/i.test(message);
  if (throttled && retryCount < 4) {
    const retryAfter = Number(r.headers.get('Retry-After')) || (retryCount + 1);
    await sleep(retryAfter * 1000, opt.signal);
    return g(path, opt, retryCount + 1);
  }
  if (!r.ok) throw new Error(message || ('Graph ' + r.status));
  return j;
}
const sleep = (ms, signal) => new Promise((resolve, reject) => {
  const t = setTimeout(resolve, ms);
  if (signal) signal.addEventListener('abort', () => { clearTimeout(t); reject(signal.reason) }, { once: true });
});
async function gAll(path, opt) { let out = [], u = path; while (u) { const j = await g(u, opt); out = out.concat(j.value || []); u = j['@odata.nextLink'] } return out }
