(() => {
const $ = id => document.getElementById(id);
let toastTimer;
function notify(msg) {
$('toast').textContent = msg;
clearTimeout(toastTimer);
toastTimer = setTimeout(() => $('toast').textContent = '', 2200);
}
function escapeHtml(str) {
return String(str).replace(/[&<>'"]/g, t => ({
'&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
}[t] || t));
}
const NAV_ITEMS = [
{ id: 'home',      label: '首頁',           badge: '每日經文', icon: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' },
{ id: 'calendar',  label: '行事曆',         badge: '私有',     icon: 'M7 3v3M17 3v3M4 9h16M5 6h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z' },
{ id: 'interest',  label: '利息計算',       badge: '試算',     icon: 'M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM8 7h8M8 12h2M14 12h2M8 16h2M14 16h2' },
{ id: 'research',  label: '個人研究',       badge: '',   icon: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5zM8 7h8M8 11h8M8 15h5' },
{ id: 'photos',    label: '照片分享',       badge: '相簿',     icon: 'M4 6h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM8.5 10.5a1.5 1.5 0 1 0 0 .01M21 15l-5-5-6 6-3-3-4 4' },
{ id: 'youtube',   label: '影片分享',       badge: '影音',     icon: 'M3 8a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM10 9.5l5 2.5-5 2.5z' },
{ id: 'games', label: '遊戲集合', badge: '', icon: 'M7 6h10q3 0 4 5l1 6a2.5 2.5 0 0 1-4.3 2L15 16H9l-2.7 3A2.5 2.5 0 0 1 2 17l1-6q1-5 4-5ZM6 11h4M8 9v4M15 12h.1M18 10h.1' },
{ id: 'media', label: '影音下載', badge: 'MP3', icon: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5' },
{ id: 'guestbook', label: '留言區',         badge: '互動',     icon: 'M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z' },
{ id: 'yts-api',   label: 'YTS API',        badge: '電影',     icon: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM7 5v14M17 5v14M3 9h4M17 9h4M3 15h4M17 15h4M10.5 9.8 14.5 12l-4 2.2z' }
];
const ADMIN_NAV_ITEM = { id: 'admin', label: '管理後台', badge: 'Admin', icon: 'M12 3l8 4v5c0 5-3.5 8.5-8 9-4.5-.5-8-4-8-9V7l8-4zm-2 9 2 2 4-4' };
let currentUser = null;
let turnstileSitekey = '0x4AAAAAAGtdYqB02ar9DTOV';
function getVisibleNavItems() {
return currentUser && currentUser.role === 'admin' ? [...NAV_ITEMS, ADMIN_NAV_ITEM] : NAV_ITEMS;
}
const gameLinks = Array.from(document.querySelectorAll('.game-grid article'), card => ({
id: card.id.slice('game-'.length),
label: card.querySelector('h2').textContent
}));
let activeView = 'home';
const forecastPlaces = {
  臺北市:[25.04,121.56], 新北市:[25.01,121.46], 基隆市:[25.13,121.74],
  桃園市:[24.99,121.30], 新竹市:[24.81,120.97], 新竹縣:[24.84,121.01],
  苗栗縣:[24.56,120.82], 臺中市:[24.16,120.65], 彰化縣:[24.08,120.54],
  南投縣:[23.91,120.69], 雲林縣:[23.71,120.54], 嘉義市:[23.48,120.45],
  嘉義縣:[23.46,120.29], 臺南市:[22.99,120.19], 高雄市:[22.62,120.30],
  屏東縣:[22.67,120.49], 宜蘭縣:[24.75,121.75], 花蓮縣:[23.98,121.61],
  臺東縣:[22.76,121.15], 澎湖縣:[23.57,119.57], 金門縣:[24.43,118.32], 連江縣:[26.16,119.95]
};
const cwPlace = $('cwPlace'), cwHours = $('cwHours'), cwSummary = $('cwSummary');
for (const name of Object.keys(forecastPlaces)) cwPlace.add(new Option(name,name));
try {
  const saved = localStorage.getItem('calendar.weather.place');
  if (Object.hasOwn(forecastPlaces,saved)) cwPlace.value = saved;
} catch {}
function skyDescription(code) {
  if (code === 0) return ['☀️','晴'];
  if (code === 1) return ['🌤️','晴時多雲'];
  if (code === 2) return ['⛅','多雲'];
  if (code === 3) return ['☁️','陰'];
  if (code >= 45 && code <= 48) return ['🌫️','霧'];
  if (code >= 51 && code <= 57) return ['🌦️','毛毛雨'];
  if (code >= 61 && code <= 67) return ['🌧️','雨'];
  if (code >= 80 && code <= 82) return ['🌦️','陣雨'];
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ['❄️','雪'];
  if (code >= 95) return ['⛈️','雷雨'];
  return ['—','未知'];
}
let cwRequest, cwKey, cwNext = 0;
async function updateForecast(force = false) {
  if (activeView !== 'calendar' || document.hidden) return;
  const now = new Date(Date.now()+8*3600000);
  const day = now.toISOString().slice(0,10);
  const key = day + cwPlace.value;
  const hour = now.getUTCHours();
  if (key === cwKey && !force && (cwRequest || Date.now() < cwNext)) {
    for (const tile of cwHours.children) (+tile.dataset.hour === hour ? tile.setAttribute('aria-current','time') : tile.removeAttribute('aria-current'));
    return;
  }
  cwRequest?.abort();
  const request = cwRequest = new AbortController();
  const timer = setTimeout(()=>request.abort(),12000);
  if (key !== cwKey) {
    cwHours.replaceChildren();
    $('cwOfficial').hidden = $('cwBackup').hidden = true;
  }
  cwKey = key;
  cwSummary.textContent = '正在取得 07:00–19:00 預報…';
  const [latitude,longitude] = forecastPlaces[cwPlace.value];
  const query = new URLSearchParams({latitude, longitude, timezone:'Asia/Taipei',
    start_date:day, end_date:day, hourly:'temperature_2m,precipitation_probability,weather_code'});
  try {
    let official = {}, town;
    if (location.protocol !== 'file:') {
      try {
        const res = await fetch('/api/calendar/weather?city='+encodeURIComponent(cwPlace.value),
          {signal:AbortSignal.any([request.signal,AbortSignal.timeout(6000)])});
        if (res.ok) {
          const data = await res.json();
          if (data.day === day) {
            official = data.hours || {};
            town = data.town;
          }
        }
      } catch { /* The backup also works when the Worker is unavailable. */ }
    }
    if (request !== cwRequest) return;
    const forecastHours = [7, 10, 13, 16, 19];
    const complete = row => Number.isFinite(row.temp) && Number.isFinite(row.rain) && row.sky;
    let h;
    if (!forecastHours.every(i => complete(official[i] || {}))) {
      try {
        const res = await fetch('https://api.open-meteo.com/v1/forecast?' + query,
          {signal:request.signal,referrerPolicy:'no-referrer'});
        if (res.ok) h = (await res.json()).hourly;
      } catch { /* Retain available CWA data even if backup fails. */ }
    }
    if (request !== cwRequest) return;
    const tiles = [], temps = [];
    let usedCwa = false, usedBackup = false;
    for (const i of forecastHours) {
      const time = String(i).padStart(2,'0') + ':00';
      const row = official[i] || {};
      const index = h?.time?.indexOf(day+'T'+time) ?? -1;
      const temp = row.temp ?? h?.temperature_2m?.[index];
      const rain = row.rain ?? h?.precipitation_probability?.[index];
      const [fallbackIcon,fallbackSky] = skyDescription(h?.weather_code?.[index]);
      const sky = row.sky || fallbackSky;
      const icon = !row.sky ? fallbackIcon : /雷/.test(sky) ? '⛈️' : /雪/.test(sky) ? '❄️' :
        /雨/.test(sky) ? '🌧️' : /霧/.test(sky) ? '🌫️' : /陰/.test(sky) ? '☁️' :
        /雲/.test(sky) ? '⛅' : '☀️';
      const cwa = !!row.sky || row.temp != null || row.rain != null;
      const backup = (!row.sky && fallbackSky !== '未知') || (row.temp == null && temp != null) ||
        (row.rain == null && rain != null);
      usedCwa ||= cwa;
      usedBackup ||= backup;
      const tile = document.createElement('div');
      tile.className = 'cw-hour';
      tile.dataset.hour = i;
      if (i === hour) tile.setAttribute('aria-current','time');
      if (Number.isFinite(temp)) temps.push(Math.round(temp));
      tile.title = [cwa && '中央氣象署（天氣與降雨為三小時預報）',backup && 'Open-Meteo'].filter(Boolean).join(' + ');
      tile.innerHTML = `<time>${time}${backup?'*':''}</time><i aria-hidden="true">${icon}</i><div></div>
        <b>${Number.isFinite(temp)?Math.round(temp)+'°':'—'}</b>
        <span aria-label="降雨機率">${Number.isFinite(rain)?Math.round(rain)+'%':'—'}</span>`;
      tile.querySelector('div').textContent = sky;
      tiles.push(tile);
    }
    if (!temps.length) throw Error();
    $('cwOfficial').hidden = !usedCwa;
    $('cwOfficial').href = 'https://www.cwa.gov.tw/V8/C/W/Town/Town.html?TID='+encodeURIComponent(town);
    $('cwBackup').hidden = !usedBackup;
    cwHours.replaceChildren(...tiles);

    cwSummary.textContent = day.slice(5).replace('-','/')+' · 07:00–19:00 · '+Math.min(...temps)+'–'+Math.max(...temps)+'°C · 降雨機率（%）'+(usedCwa?' · 氣象署天氣與降雨每 3 小時一段':'');
    cwNext = Date.now() + 60 * 60 * 1000;
  } catch {
    if (request !== cwRequest) return;
    cwSummary.textContent = cwHours.childElementCount ? '更新失敗，暫時顯示上次預報' : '暫時無法取得天氣，請按「更新」重試';
    cwNext = Date.now()+300000;
  } finally {
    clearTimeout(timer);
    if (request === cwRequest) cwRequest = null;
  }
}
cwPlace.onchange = () => {
  try { localStorage.setItem('calendar.weather.place',cwPlace.value); } catch {}
  updateForecast(true);
};
$('cwRefresh').onclick = () => updateForecast(true);
setInterval(()=>updateForecast(),60000);
document.addEventListener('visibilitychange',()=>updateForecast());
function renderNav() {
const items = getVisibleNavItems();
$('navList').innerHTML = items.map(item => `
<button class="nav-item ${item.id === activeView ? 'active' : ''}" data-view="${item.id}" title="${item.label}">
<svg class="ico" viewBox="0 0 24 24"><path d="${item.icon}"/></svg>
<span class="nav-label">${item.label}</span>
${item.badge ? `<span class="nav-badge">${item.badge}</span>` : ''}
</button>
`).join('');
$('navList').querySelectorAll('.nav-item').forEach(btn => {
btn.onclick = () => {
  if (btn.dataset.view === 'media' && location.pathname !== '/media') {
    window.open('/media', '_blank', 'noopener');
    return;
  }
  switchView(btn.dataset.view);
};
});
}
let redrawInterestCharts = () => {};
let ensureGuestbookLoaded = () => {};
let reloadGuestbook = () => {};
let ensureAdminLoaded = () => {};
let syncCalendarForAuth = () => {};
let reloadVerses = () => {};
let onTurnstileReadyHook = () => {};
let ensureYtsLoaded = () => {};
let openYtsDetail = () => {};
let getYtsSearchPool = () => [];
let syncYtsFavoritesForAuth = () => {};
let syncVerseFavoritesForAuth = () => {};
function switchView(viewId, preserveInterestHash = false) {
if (location.pathname === '/media' && viewId !== 'media') {
  location.assign('/#' + encodeURIComponent(viewId));
  return;
}
if (viewId === 'admin' && (!currentUser || currentUser.role !== 'admin')) {
notify('請先以管理員身分登入');
viewId = 'home';
}
const items = getVisibleNavItems();
const game = gameLinks.find(item => item.id === viewId);
const found = items.find(n => n.id === (game ? 'games' : viewId)) || items[0];
activeView = found.id;
document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
const target = $('view-' + activeView);
if (target) target.classList.add('active');
$('pageCrumb').textContent = found.label;
renderNav();
closeMobileDrawer();
const tip = $('ilTip');
if (tip) tip.hidden = true;
if (activeView === 'home') {
syncVerseFavoritesForAuth(false);
}
if (activeView === 'calendar') {
updateForecast();
syncCalendarForAuth(false);
}
if (activeView === 'guestbook') {
ensureGuestbookLoaded();
onTurnstileReadyHook('guestbook');
}
if (activeView === 'yts-api') {
ensureYtsLoaded();
syncYtsFavoritesForAuth(false);
}
if (activeView === 'admin') {
ensureAdminLoaded();
}
if (activeView === 'interest') {
requestAnimationFrame(() => redrawInterestCharts());
if (!preserveInterestHash && !location.hash.startsWith('#interest') && !location.hash.startsWith('#p=')) {
history.replaceState(null, '', '#interest');
}
} else if (activeView === 'games') {
history.replaceState(null, '', '#' + viewId);
if (game) $('game-' + game.id).scrollIntoView();
else window.scrollTo(0, 0);
} else if (location.pathname !== '/media' && location.hash !== '#' + activeView) {
history.replaceState(null, '', '#' + activeView);
}
}
const sidebar = $('sidebar');
const backdrop = $('drawerBackdrop');
const isMobile = () => window.innerWidth <= 760;
let sidebarCollapsed = localStorage.getItem('mysite-sidebar-collapsed') === '1';
function applySidebarState() {
sidebar.classList.toggle('collapsed', sidebarCollapsed);
$('collapseBtn').querySelector('.collapse-label').textContent = sidebarCollapsed ? '展開導覽欄' : '收回導覽欄';
$('collapseIco').innerHTML = sidebarCollapsed
? '<path d="M9 6l6 6-6 6M15 12H4"/>'
: '<path d="M15 6l-6 6 6 6M9 12h11"/>';
if (activeView === 'interest') {
setTimeout(() => redrawInterestCharts(), 240);
}
}
function closeMobileDrawer() {
sidebar.classList.remove('mobile-open');
backdrop.classList.remove('open');
}
$('menuToggle').onclick = () => {
if (isMobile()) {
const willOpen = !sidebar.classList.contains('mobile-open');
sidebar.classList.toggle('mobile-open', willOpen);
backdrop.classList.toggle('open', willOpen);
} else {
sidebarCollapsed = !sidebarCollapsed;
localStorage.setItem('mysite-sidebar-collapsed', sidebarCollapsed ? '1' : '0');
applySidebarState();
}
};
$('collapseBtn').onclick = () => {
sidebarCollapsed = !sidebarCollapsed;
localStorage.setItem('mysite-sidebar-collapsed', sidebarCollapsed ? '1' : '0');
applySidebarState();
};
backdrop.onclick = closeMobileDrawer;
$('brandHome').onclick = () => switchView('home');
applySidebarState();
let theme = localStorage.getItem('mysite-theme') || 'light';
function applyTheme() {
document.documentElement.dataset.theme = theme;
const isDark = theme === 'dark';
$('themeIcon').innerHTML = isDark
? '<svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
: '<svg class="ico" viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/></svg>';
$('themeText').textContent = isDark ? '淺色' : '深色';
const metaTheme = document.querySelector('meta[name="theme-color"]');
if (metaTheme) metaTheme.content = isDark ? '#111a16' : '#f7f6ef';
const siteIcon = $('siteIcon');
if (siteIcon) siteIcon.href = isDark ? 'logo.png' : 'logo-light.png';
drawMountains(isDark);
if (activeView === 'interest') redrawInterestCharts();
}
$('themeToggle').onclick = () => {
theme = theme === 'dark' ? 'light' : 'dark';
localStorage.setItem('mysite-theme', theme);
applyTheme();
};
let turnstileApiReady = !!window.turnstile?.render;
const tsState = {
login: { id: null, token: '', selector: '#loginTurnstile', action: 'login' },
guestbook: { id: null, token: '', selector: '#gbTurnstile', action: 'guestbook' }
};
function renderTurnstile(kind) {
if (location.protocol === 'file:' || !turnstileSitekey) return;
if (!turnstileApiReady || !window.turnstile) return;
const entry = tsState[kind];
if (!entry) return;
const container = document.querySelector(entry.selector);
if (!container) return;
if (entry.id !== null) return;
entry.id = window.turnstile.render(entry.selector, {
sitekey: turnstileSitekey,
action: entry.action,
theme: theme === 'dark' ? 'dark' : 'light',
callback: token => { entry.token = token || ''; },
'expired-callback': () => { entry.token = ''; },
'error-callback': () => { entry.token = ''; }
});
}
function resetTurnstile(kind) {
const entry = tsState[kind];
if (!entry) return;
entry.token = '';
if (entry.id !== null && window.turnstile) {
try { window.turnstile.reset(entry.id); } catch {}
}
}
onTurnstileReadyHook = kind => renderTurnstile(kind);
window.onTurnstileApiLoad = () => {
turnstileApiReady = true;
if ($('loginDialog').open) renderTurnstile('login');
if (activeView === 'guestbook') renderTurnstile('guestbook');
};
function openLoginModal() {
$('loginErr').textContent = '';
$('loginForm').reset();
$('loginDialog').showModal();
renderTurnstile('login');
}
let resetGuide = () => {};
let guideUser = null;
function renderAuth() {
window.mediaAuth(currentUser, openLoginModal);
if (guideUser !== currentUser) {
  resetGuide();
  guideUser = currentUser;
}
const area = $('authArea');
if (currentUser && currentUser.username) {
const isAdmin = currentUser.role === 'admin';
area.innerHTML = `
<span class="user-chip" title="${escapeHtml(currentUser.note || currentUser.role)}">
<span class="user-dot"></span>
<span>${escapeHtml(currentUser.username)}</span>
${isAdmin ? '<span class="gb-admin-badge">Admin</span>' : ''}
</span>
${isAdmin ? `<button class="pill-btn" id="adminQuickBtn" title="前往管理後台"><svg class="ico" viewBox="0 0 24 24"><path d="${ADMIN_NAV_ITEM.icon}"/></svg><span class="btn-txt">管理</span></button>` : ''}
<button class="pill-btn" id="logoutBtn">
<svg class="ico" viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>
<span class="btn-txt">登出</span>
</button>
`;
if (isAdmin && $('adminQuickBtn')) {
$('adminQuickBtn').onclick = () => switchView('admin');
}
$('logoutBtn').onclick = async () => {
try {
if (location.protocol !== 'file:') {
await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
}
} catch {}
currentUser = null;
if (activeView === 'admin') switchView('home');
renderAuth();
renderNav();
syncCalendarForAuth(true);
syncYtsFavoritesForAuth(true);
syncVerseFavoritesForAuth(true);
notify('已登出');
};
} else {
area.innerHTML = `
<button class="pill-btn primary" id="loginBtn">
<svg class="ico" viewBox="0 0 24 24"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/></svg>
<span class="btn-txt">登入</span>
</button>
`;
$('loginBtn').onclick = openLoginModal;
}
}
$('closeLoginBtn').onclick = () => $('loginDialog').close();
$('cancelLoginBtn').onclick = () => $('loginDialog').close();
$('loginForm').addEventListener('submit', async e => {
e.preventDefault();
const errEl = $('loginErr');
const submitBtn = $('loginSubmitBtn');
errEl.textContent = '';
const username = $('loginUsername').value.trim();
const password = $('loginPassword').value;
if (!username || !password) {
errEl.textContent = '請輸入帳號與密碼。';
return;
}
if (location.protocol !== 'file:' && !tsState.login.token) {
errEl.textContent = '請先完成 Turnstile 安全驗證。';
return;
}
submitBtn.disabled = true;
try {
const res = await fetch('/api/auth/login', {
method: 'POST',
credentials: 'same-origin',
headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
body: JSON.stringify({
username,
password,
turnstileToken: tsState.login.token
})
});
const data = await res.json();
if (!res.ok || !data.user) {
throw new Error(data?.error || '登入失敗');
}
currentUser = data.user;
$('loginDialog').close();
$('loginForm').reset();
renderAuth();
renderNav();
syncCalendarForAuth(true);
syncYtsFavoritesForAuth(true);
syncVerseFavoritesForAuth(true);
if ($('gbAuthor') && !$('gbAuthor').value.trim()) {
$('gbAuthor').value = currentUser.username;
}
if (currentUser.role === 'admin') {
notify(`歡迎管理員 ${currentUser.username} 登入`);
} else {
notify(`歡迎 ${currentUser.username} 登入`);
}
} catch (err) {
errEl.textContent = err.message || '登入失敗，請稍後再試。';
} finally {
resetTurnstile('login');
submitBtn.disabled = false;
}
});
const FALLBACK_VERSES = [
{ ref: '詩篇 23:1', text: '耶和華是我的牧者，我必不至缺乏。', category: '平安安慰' },
{ ref: '約翰一書 4:19', text: '我們愛，因為神先愛我們。', category: '愛與喜樂' },
{ ref: '詩篇 119:105', text: '你的話是我腳前的燈，是我路上的光。', category: '智慧引導' },
{ ref: '帖撒羅尼迦前書 5:16', text: '要常常喜樂。', category: '愛與喜樂' },
{ ref: '詩篇 56:3', text: '我懼怕的時候要倚靠你。', category: '力量信心' },
{ ref: '馬太福音 5:8', text: '清心的人有福了！因為他們必得見神。', category: '智慧引導' },
{ ref: '箴言 16:3', text: '你所做的，要交託耶和華，你所謀的，就必成立。', category: '禱告交託' },
{ ref: '詩篇 121:2', text: '我的幫助從造天地的耶和華而來。', category: '力量信心' },
{ ref: '帖撒羅尼迦前書 5:17', text: '不住的禱告。', category: '禱告交託' },
{ ref: '腓立比書 4:4', text: '你們要靠主常常喜樂。我再說，你們要喜樂。', category: '愛與喜樂' },
{ ref: '詩篇 46:1', text: '神是我們的避難所，是我們的力量，是我們在患難中隨時的幫助。', category: '力量信心' },
{ ref: '馬太福音 5:9', text: '使人和睦的人有福了！因為他們必稱為神的兒子。', category: '愛與喜樂' },
{ ref: '詩篇 19:1', text: '諸天述說神的榮耀，穹蒼傳揚他的手段。', category: '感恩讚美' },
{ ref: '哥林多前書 16:14', text: '凡你們所做的都要憑愛心而做。', category: '愛與喜樂' },
{ ref: '箴言 3:5', text: '你要專心仰賴耶和華，不可倚靠自己的聰明。', category: '智慧引導' },
{ ref: '詩篇 118:24', text: '這是耶和華所定的日子，我們在其中要高興歡喜！', category: '感恩讚美' },
{ ref: '希伯來書 13:8', text: '耶穌基督昨日、今日、一直到永遠，是一樣的。', category: '力量信心' },
{ ref: '詩篇 37:5', text: '當將你的事交託耶和華，並倚靠他，他就必成全。', category: '禱告交託' },
{ ref: '腓立比書 4:13', text: '我靠著那加給我力量的，凡事都能做。', category: '力量信心' },
{ ref: '馬太福音 5:7', text: '憐恤人的人有福了！因為他們必蒙憐恤。', category: '愛與喜樂' },
{ ref: '詩篇 150:6', text: '凡有氣息的都要讚美耶和華！你們要讚美耶和華！', category: '感恩讚美' }
];
let VERSES = FALLBACK_VERSES.slice();
let randomOverrideVerse = null;
const localDay = (d = new Date()) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
let todayDay = localDay();
let selectedDay = todayDay;
let savedVerses = [];
let verseFavLoaded = false;
let verseFavLoading = false;
let verseFavError = '';

function updateVerseSavedCount() {
const el = $('verseSavedCount');
if (!el) return;
el.hidden = !currentUser;
el.textContent = String(savedVerses.length);
}

async function loadVerseFavoritesFromApi(force = false) {
if (!currentUser) {
savedVerses = [];
verseFavLoaded = false;
verseFavLoading = false;
verseFavError = '';
updateVerseSavedCount();
renderScripture();
if ($('savedDialog') && $('savedDialog').open) renderSavedDialog();
return;
}
if (location.protocol === 'file:') {
savedVerses = [];
verseFavLoaded = true;
verseFavLoading = false;
verseFavError = '目前為本機預覽模式，請連線至 Cloudflare Workers 後讀取資料庫。';
updateVerseSavedCount();
renderScripture();
if ($('savedDialog') && $('savedDialog').open) renderSavedDialog();
return;
}
if (!force && (verseFavLoaded || verseFavLoading)) {
updateVerseSavedCount();
renderScripture();
if ($('savedDialog') && $('savedDialog').open) renderSavedDialog();
return;
}
verseFavLoading = true;
verseFavError = '';
if ($('savedDialog') && $('savedDialog').open) renderSavedDialog();
try {
const res = await fetch('/api/verses/favorites', {
credentials: 'same-origin',
headers: { 'Accept': 'application/json' }
});
const data = await res.json().catch(() => ({}));
if (res.status === 401) {
savedVerses = [];
verseFavLoaded = false;
verseFavError = data?.error || '請先登入帳號後再檢視收藏經文';
} else if (!res.ok) {
throw new Error(data?.error || '無法讀取收藏經文');
} else {
savedVerses = Array.isArray(data.favorites) ? data.favorites : [];
verseFavLoaded = true;
}
} catch (err) {
verseFavError = err.message || '無法讀取收藏經文';
} finally {
verseFavLoading = false;
updateVerseSavedCount();
renderScripture();
if ($('savedDialog') && $('savedDialog').open) renderSavedDialog();
}
}

syncVerseFavoritesForAuth = (force = false) => {
loadVerseFavoritesFromApi(force);
};
const weekChars = '日一二三四五六';
const asUtcDate = n => new Date(n * 86400000);
function getVerseForDay(dayNum) {
if (!VERSES.length) return FALLBACK_VERSES[0];
const d = asUtcDate(dayNum);
const y = d.getUTCFullYear();
const m = String(d.getUTCMonth() + 1).padStart(2, '0');
const dd = String(d.getUTCDate()).padStart(2, '0');
const fullDate = `${y}-${m}-${dd}`;
const monthDay = `${m}-${dd}`;
const pinnedExact = VERSES.find(v => v.pinned_date === fullDate);
if (pinnedExact) return { ...pinnedExact, _pinned: true };
const pinnedAnnual = VERSES.find(v => v.pinned_date === monthDay);
if (pinnedAnnual) return { ...pinnedAnnual, _pinned: true };
const idx = ((dayNum % VERSES.length) + VERSES.length) % VERSES.length;
return VERSES[idx];
}
function getCurrentDisplayedVerse() {
return randomOverrideVerse || getVerseForDay(selectedDay);
}
function renderScripture() {
const d = asUtcDate(selectedDay);
const v = getCurrentDisplayedVerse();
$('verseDate').textContent = d.toLocaleDateString('zh-TW', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
const baseStamp = d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric', timeZone: 'UTC' }).toUpperCase() + '   /   星期' + weekChars[d.getUTCDay()];
const catLabel = v.category ? '   /   ' + v.category : '';
const modeLabel = randomOverrideVerse ? '   ·   隨機精選' : v._pinned ? '   ·   指定節日經文' : '';
$('verseStamp').textContent = baseStamp + catLabel + modeLabel;
$('verseText').textContent = v.text;
$('verseRef').textContent = '— ' + v.ref;
const isSaved = Boolean(currentUser) && savedVerses.some(x => x.ref === v.ref);
$('saveVerseBtn').innerHTML = (isSaved
? '<svg class="ico" viewBox="0 0 24 24"><path d="m4 12 5 5L20 6"/></svg><span>已收藏</span>'
: '<svg class="ico" viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z"/></svg><span>收藏經文</span>');
$('saveVerseBtn').setAttribute('aria-pressed', isSaved);
const strip = $('weekStrip');
strip.replaceChildren();
const start = selectedDay - (d.getUTCDay() + 6) % 7;
for (let j = 0; j < 7; j++) {
const n = start + j;
const t = asUtcDate(n);
const dayVerse = getVerseForDay(n);
const btn = document.createElement('button');
btn.className = 'day-card';
btn.setAttribute('aria-pressed', n === selectedDay);
btn.innerHTML = `
<span>週${weekChars[t.getUTCDay()]}</span>
<strong>${String(t.getUTCDate()).padStart(2, '0')}</strong>
<small>${n === todayDay ? '今日' : dayVerse.ref.split(' ')[0]}</small>
`;
btn.onclick = () => { randomOverrideVerse = null; selectedDay = n; renderScripture(); };
strip.append(btn);
}
}
async function deleteVerseFavorite(item) {
if (!currentUser) {
if ($('savedDialog').open) $('savedDialog').close();
notify('請先登入帳號後再刪除收藏經文');
openLoginModal();
return false;
}
if (!item || !item.id) {
await loadVerseFavoritesFromApi(true);
return false;
}
try {
const res = await fetch(`/api/verses/favorites/${item.id}`, {
method: 'DELETE',
credentials: 'same-origin',
headers: { 'Accept': 'application/json' }
});
const data = await res.json().catch(() => ({}));
if (res.status === 401) {
if ($('savedDialog').open) $('savedDialog').close();
notify(data?.error || '請先登入帳號後再刪除收藏經文');
openLoginModal();
return false;
}
if (!res.ok) {
throw new Error(data?.error || '刪除收藏經文失敗');
}
savedVerses = savedVerses.filter(x => x.id !== item.id);
updateVerseSavedCount();
renderScripture();
if ($('savedDialog').open) renderSavedDialog();
notify(`已取消收藏：${item.ref}`);
return true;
} catch (err) {
notify(err.message || '刪除收藏經文失敗');
return false;
}
}

$('saveVerseBtn').onclick = async () => {
if (!currentUser) {
notify('請先登入帳號後再收藏經文');
openLoginModal();
return;
}
const btn = $('saveVerseBtn');
const v = getCurrentDisplayedVerse();
const existing = savedVerses.find(x => x.ref === v.ref);
btn.disabled = true;
try {
if (existing) {
await deleteVerseFavorite(existing);
return;
}
const res = await fetch('/api/verses/favorites', {
method: 'POST',
credentials: 'same-origin',
headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
body: JSON.stringify({
ref: v.ref,
text: v.text,
category: v.category || ''
})
});
const data = await res.json().catch(() => ({}));
if (res.status === 401) {
notify(data?.error || '請先登入帳號後再收藏經文');
openLoginModal();
return;
}
if (!res.ok || !data.favorite) {
throw new Error(data?.error || '收藏經文失敗');
}
savedVerses = [data.favorite, ...savedVerses.filter(x => x.ref !== data.favorite.ref)];
verseFavLoaded = true;
updateVerseSavedCount();
renderScripture();
if ($('savedDialog').open) renderSavedDialog();
notify(data.alreadySaved ? '此經文已在您的收藏清單中' : '已將經文收藏至資料庫');
} catch (err) {
notify(err.message || '收藏經文失敗');
} finally {
btn.disabled = false;
}
};
$('copyVerseBtn').onclick = async () => {
const v = getCurrentDisplayedVerse();
try {
await navigator.clipboard.writeText(`${v.text}　— ${v.ref}`);
notify('已複製經文');
} catch {
notify('請手動選取經文複製');
}
};
if ($('randomVerseBtn')) {
$('randomVerseBtn').onclick = () => {
if (VERSES.length <= 1) {
notify('目前只有一節經文');
return;
}
const cur = getCurrentDisplayedVerse();
const candidates = VERSES.filter(x => x.ref !== cur.ref);
const picked = candidates[Math.floor(Math.random() * candidates.length)];
randomOverrideVerse = picked;
renderScripture();
notify(`已隨機切換：${picked.ref}`);
};
}
function renderSavedDialog() {
const box = $('savedList');
const metaEl = $('savedVerseMeta');
const refreshBtn = $('refreshSavedVerseBtn');
box.replaceChildren();

if (refreshBtn) refreshBtn.hidden = !currentUser;

if (!currentUser) {
if (metaEl) metaEl.textContent = '請先登入帳號，即可檢視與管理您的雲端經文收藏';
box.innerHTML = `
<div class="yts-fav-empty" style="padding:28px 16px;">
<h4>需要登入才能使用我的收藏</h4>
<p>每日經文收藏已連接 Cloudflare D1 資料庫，登入帳號後即可跨裝置儲存與管理喜愛的經節。</p>
<button type="button" class="pill-btn primary" id="savedVerseLoginBtn">前往登入</button>
</div>
`;
$('savedVerseLoginBtn').onclick = () => {
$('savedDialog').close();
openLoginModal();
};
return;
}

if (metaEl) {
metaEl.textContent = `帳號：${currentUser.username} · 共 ${savedVerses.length} 節經文（同步於 Cloudflare D1）`;
}

if (verseFavLoading) {
box.innerHTML = '<p style="color:var(--text-muted);font-size:14px;text-align:center;padding:24px 0;">載入收藏經文中…</p>';
return;
}

if (verseFavError) {
box.innerHTML = `
<div class="yts-fav-empty" style="padding:24px 16px;">
<p>${escapeHtml(verseFavError)}</p>
<button type="button" class="pill-btn" id="savedVerseRetryBtn">重新載入</button>
</div>
`;
$('savedVerseRetryBtn').onclick = () => loadVerseFavoritesFromApi(true);
return;
}

if (!savedVerses.length) {
box.innerHTML = '<p style="color:var(--text-muted);font-size:14px;padding:12px 0;">目前尚無收藏經文。閱讀時可按「收藏經文」將喜愛的經節儲存至您的帳號。</p>';
return;
}

savedVerses.forEach(item => {
const row = document.createElement('div');
row.className = 'saved-item';
const cardDiv = document.createElement('div');
cardDiv.className = 'saved-verse-card';
cardDiv.title = '點擊切換至此節經文';
cardDiv.innerHTML = `
<div class="saved-verse-text">${escapeHtml(item.text)}</div>
<div class="saved-verse-sub">
<span>— ${escapeHtml(item.ref)}</span>
${item.category ? `<span class="saved-verse-cat">${escapeHtml(item.category)}</span>` : ''}
${item.created_at ? `<span>收藏於 ${escapeHtml(item.created_at)}</span>` : ''}
</div>
`;
cardDiv.onclick = () => {
randomOverrideVerse = { ref: item.ref, text: item.text, category: item.category || '' };
renderScripture();
$('savedDialog').close();
notify(`已顯示收藏經文：${item.ref}`);
};

const delBtn = document.createElement('button');
delBtn.type = 'button';
delBtn.className = 'btn-sm danger';
delBtn.style.flexShrink = '0';
delBtn.textContent = '刪除';
delBtn.onclick = async () => {
delBtn.disabled = true;
delBtn.textContent = '刪除中…';
const ok = await deleteVerseFavorite(item);
if (!ok && delBtn.isConnected) {
delBtn.disabled = false;
delBtn.textContent = '刪除';
}
};

row.append(cardDiv, delBtn);
box.append(row);
});
}
$('openSavedBtn').onclick = () => {
if (!currentUser) {
notify('請先登入帳號後再使用我的收藏');
openLoginModal();
return;
}
if (!verseFavLoaded && !verseFavLoading) {
loadVerseFavoritesFromApi(false);
}
renderSavedDialog();
$('savedDialog').showModal();
};
if ($('refreshSavedVerseBtn')) {
$('refreshSavedVerseBtn').onclick = () => loadVerseFavoritesFromApi(true);
}
$('savedDialog').addEventListener('click', e => {
if (e.target === $('savedDialog')) $('savedDialog').close();
});
$('closeSavedBtn').onclick = () => $('savedDialog').close();
$('prevWeekBtn').onclick = () => { randomOverrideVerse = null; selectedDay -= 7; renderScripture(); };
$('nextWeekBtn').onclick = () => { randomOverrideVerse = null; selectedDay += 7; renderScripture(); };
function tickDay() {
const now = localDay();
if (now !== todayDay) {
if (selectedDay === todayDay) {
selectedDay = now;
randomOverrideVerse = null;
}
todayDay = now;
renderScripture();
}
}
async function loadVersesFromApi() {
if (location.protocol === 'file:') return;
try {
const res = await fetch('/api/verses', { headers: { 'Accept': 'application/json' } });
if (!res.ok) return;
const data = await res.json();
if (Array.isArray(data.verses) && data.verses.length) {
VERSES = data.verses.map(v => ({
id: v.id,
ref: v.ref,
text: v.text,
category: v.category || '平安安慰',
pinned_date: v.pinned_date || null
}));
if (randomOverrideVerse) {
const updated = VERSES.find(x => x.ref === randomOverrideVerse.ref);
randomOverrideVerse = updated || null;
}
renderScripture();
}
} catch {}
}
reloadVerses = () => loadVersesFromApi();
setInterval(tickDay, 1000);
document.addEventListener('visibilitychange', tickDay);
function drawMountains(isDark) {
const canvas = $('mountainArt');
const c = canvas.getContext('2d');
const w = 1600, h = 540;
c.clearRect(0, 0, w, h);
const sky = c.createLinearGradient(0, 0, w, 190);
if (isDark) {
sky.addColorStop(0, '#0d1a1c');
sky.addColorStop(1, '#253f42');
} else {
sky.addColorStop(0, '#385a47');
sky.addColorStop(1, '#a3af89');
}
c.fillStyle = sky;
c.fillRect(0, 0, w, h);
if (isDark) {
const halo = c.createRadialGradient(1330, 105, 18, 1330, 105, 95);
halo.addColorStop(0, 'rgba(233, 229, 201, 0.32)');
halo.addColorStop(1, 'rgba(233, 229, 201, 0)');
c.fillStyle = halo;
c.beginPath();
c.arc(1330, 105, 95, 0, Math.PI * 2);
c.fill();
c.fillStyle = '#ede8cc';
} else {
c.fillStyle = '#dfd6a6';
}
c.beginPath();
c.arc(1330, 105, 37, 0, Math.PI * 2);
c.fill();
let seed = 516;
const rand = () => {
seed = (seed * 1664525 + 1013904223) >>> 0;
return seed / 4294967296;
};
const palette = isDark
? ['#35514e', '#2a4442', '#213837', '#192d2c', '#132322', '#0d1a19']
: ['#879b7c', '#728e73', '#5d7d65', '#466b55', '#345943', '#244734'];
for (let l = 0; l < 6; l++) {
const a = [];
let noise = 0;
for (let x = 0; x <= w + 3; x += 3) {
noise = noise * 0.87 + (rand() - 0.5) * 4;
a.push(202 + l * 55 + Math.sin(x * 0.005 + l * 1.7) * (45 + l * 4) + Math.sin(x * 0.013 + l) * 14 + Math.sin(x * 0.029 + l) * 5 + noise);
}
c.beginPath();
c.moveTo(0, h);
a.forEach((y, j) => c.lineTo(j * 3, y));
c.lineTo(w, h);
c.closePath();
c.fillStyle = palette[l];
c.fill();
c.strokeStyle = isDark ? 'rgba(220, 228, 212, 0.11)' : 'rgba(238, 231, 188, 0.16)';
c.lineWidth = 0.8;
for (let k = 1; k < 23; k++) {
c.beginPath();
a.forEach((y, j) => {
const yy = y + k * 4 + Math.sin(j * 0.026 + k * 0.09) * k * 0.35;
j ? c.lineTo(j * 3, yy) : c.moveTo(j * 3, yy);
});
c.stroke();
}
}
for (let j = 0; j < 45000; j++) {
c.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
c.fillRect(rand() * w, rand() * h, 1, 1);
}
}
const LEGACY_COLOR_MAP = {
indigo: 'pine',
rose: 'terra',
amber: 'gold',
emerald: 'slate',
pine: 'pine',
terra: 'terra',
gold: 'gold',
slate: 'slate'
};
function formatDateKey(d) {
return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const todayKey = formatDateKey(new Date());
let calEvents = [];
let calLoading = false;
let calLoadedUserId = null;
function calendarRecord(ev) {
  return { id: ev.id, title: ev.title, start: ev.event_date, end: ev.end_date || ev.event_date,
    time: ev.event_time, until: ev.end_time || '', color: normColor(ev.color) };
}
function calRange(e) {
  const multi = e.start !== e.end;
  const label = date => e.start.slice(0,4) === e.end.slice(0,4) ? date.slice(5).replace('-', '/') : date.replaceAll('-', '/');
  return [(multi ? label(e.start) : ''), e.time, (multi || e.until ? '–' : ''),
    (multi ? label(e.end) : ''), e.time ? e.until : '全天'].filter(Boolean).join(' ');
}
const calDays = (a,b) => 1 + (Date.parse(b)-Date.parse(a))/86400000;
const calShift = (key,n) => new Date(Date.parse(key)+n*86400000).toISOString().slice(0,10);
let calSelected = todayKey;
function normColor(c) {
return LEGACY_COLOR_MAP[c] || 'pine';
}
function updateCalStorageHint() {
if (calLoading && currentUser) {
$('calStorageHint').textContent = `⏳ 正在載入 ${currentUser.username} 的雲端行事曆…`;
return;
}
$('calStorageHint').textContent = currentUser
? `☁️ 雲端同步：${currentUser.username} 的 D1 私有行事曆`
: '🔒 請先登入資料庫帳號以檢視及編輯個人行事曆';
}
function renderWatchlist(data,today){
 const box=$('watchList');
 box.replaceChildren();
 const companies=[...(data.companies||[])];
 if(data.settings.kinds.length)companies.unshift({symbol:'2330',name:'台積電',market:'sii',kinds:data.settings.kinds});
 for(const company of companies){
   const {symbol,name,market}=company;
   const row=document.createElement('div');
   row.className='watch-row';
   const label=document.createElement('strong');
   label.textContent=name+' '+symbol+(market==='US'?' · 美股':'');
   const events=data.items.filter(e=>e.symbol===symbol);
   const next=events.find(e=>e.day>=today),last=events.at(-1);
   const date=document.createElement(next||last?'button':'span');
   const e=next||last;
   date.textContent=e?(next?'':'等待公告 · 上次 ')+e.day+' '+e.title.split('｜').pop():'等待公告';
   if(e){date.type='button';date.onclick=()=>selectCalDate(e.day)}
   const remove=document.createElement('button');
   remove.type='button';remove.className='pill-btn';remove.textContent='取消追蹤';
   remove.setAttribute('aria-label','取消追蹤 '+name+' '+symbol);
   remove.onclick=()=>changeStocks(false,{action:'remove',symbol});
   const settings=document.createElement('details');
   settings.className='watch-settings';
   const summary=document.createElement('summary');
   summary.textContent='顯示項目 · '+(company.kinds||[]).length+(market==='US'?'/3':'/4');
   const controls=document.createElement('form');
   controls.className='stock-line';
   for(const [value,title] of Object.entries(market==='US'?{report:'季度財報',ex:'除息交易日',pay:'股息發放日'}:{report:'財報與法說會',ex:'除權息交易日',pay:'股息發放日',monthly:'每月營收'})){
     const field=document.createElement('label'),input=document.createElement('input');
     input.type='checkbox';input.name='kinds';input.value=value;
     input.checked=company.kinds?.includes(value)??true;
     field.append(input,title);controls.append(field);
   }
   const save=document.createElement('button');
   save.type='submit';save.className='pill-btn primary';save.textContent='儲存顯示項目';
   controls.append(save);
   controls.onsubmit=event=>{
     event.preventDefault();
     changeStocks(false,{action:'configure',symbol,kinds:new FormData(controls).getAll('kinds')});
   };
   settings.append(summary,controls);
   const upcoming=document.createElement('div');
   upcoming.className='watch-dates';
   for(const item of events.filter(x=>x.day>=today&&x!==next).slice(0,4)){
     const link=document.createElement('button');
     link.type='button';
     link.textContent=item.day+' '+item.title.split('｜').pop();
     link.onclick=()=>selectCalDate(item.day);
     upcoming.append(link);
   }
   row.append(label,date,remove,upcoming,settings);box.append(row);
 }
}
$('watchForm').onsubmit=e=>{
 e.preventDefault();
 const symbol=$('watchCode').value.trim().toUpperCase().replace('-','.');
 if(/^(?:\d{4}|[A-Z]{1,6}(?:\.[A-Z]{1,2})?)$/.test(symbol))changeStocks(false,{action:'add',symbol});
};
let stockBusy=false;
const stockColors={filing:'terra',board:'terra',estimate:'terra',report:'terra',monthly:'slate',ex:'gold',pay:'pine'};
function displayStocks(data,reset=true){
 $('watchList').replaceChildren();
 calEvents=calEvents.filter(e=>!e.stock);
 $('stockPanel').hidden=!currentUser||!data;
 $('stockNext').replaceChildren();
 $('stockNote').textContent='';
 if(!currentUser||!data)return;
 const {settings,items,checked,status}=data;
 if(reset)for(const input of $('stockForm').querySelectorAll('input')){
   input.checked=settings[input.name].map(String).includes(input.value);
 }
 $('stockSummary').textContent='提醒與同步設定';
 const stamp=checked?new Date(checked).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false}):'等待首次排程';
 const failures=Object.entries(status||{}).filter(([,n])=>n===false).map(([key])=>({news:'重大訊息',ex:'除權息預告',ir:'營運報告',div:'股利分派'}[key]));
 $('stockTime').textContent='每天 04:30（台灣時間）更新 · 上次檢查 '+stamp+(failures.length?' · '+failures.join('、')+' 暫時無法讀取，已保留日期並比對備援來源':'');
 const today=new Date(Date.now()+28800000).toISOString().slice(0,10);
 renderWatchlist(data,today);
 const count=(data.companies?.length||0)+(settings.kinds.length?1:0);
 $('watchStatus').textContent=(count?'已追蹤 '+count+' 家公司 · 每天 04:30（台灣時間）分批更新'+(data.marketChecked?' · '+new Date(data.marketChecked).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'}):''):'')+(data.warnings?.length?' · '+data.warnings.join('、')+' 暫時無法讀取，保留既有日期':'');
 let shown=0;
 for(const e of items){
   calEvents.push({symbol:e.symbol||'2330',id:(e.symbol||'2330')+'-'+e.kind+e.period,stock:e.kind,title:e.title,start:e.day,end:e.day,time:'',until:'',color:stockColors[e.kind],source:e.source});
   const n=calDays(today,e.day)-1;
   if(n<0)continue;
   const remind=settings.days.includes(n);
   if(shown++>=4&&!remind)continue;
   const b=document.createElement('button');
   b.type='button';
   b.textContent=(remind?'🔔 '+n+' 天後 · ':n===0?'今天 · ':'')+e.day.replaceAll('-','/')+' '+e.title;
   b.onclick=()=>selectCalDate(e.day);
   $('stockNext').append(b);
 }
 if(!shown)$('stockNext').textContent='等待下一次公告';
}
async function changeStocks(sync,action=null){
 if(stockBusy||!currentUser)return;
 const uid=currentUser.id,form=$('stockForm'),values=new FormData(form);
 stockBusy=true;
 for(const b of $('stockPanel').querySelectorAll('input,button,fieldset'))b.disabled=true;
 $('stockNote').textContent=sync||action?.action==='add'?'正在查詢公告…':'儲存中…';
 try{
   const r=await fetch('/api/calendar/stocks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action|| (sync?{sync:true}:{days:values.getAll('days').map(Number)}))});
   const data=await r.json();
   if(!r.ok)throw Error(data.error||'操作失敗');
   if(uid!==currentUser?.id)return;
   displayStocks(data.stock,!sync&&!action);
   renderCalendar();renderCalEvents();
   if(action){
     $('watchCode').value='';
     $('stockNote').textContent=action.action==='configure'?'已更新 '+action.symbol+' 顯示項目':action.action==='remove'?'已取消追蹤 '+action.symbol:action.symbol+' 已在追蹤清單中';
     return;
   }
   $('stockNote').textContent=sync?(data.refreshed?'已檢查資料來源，詳情見上方。':'五分鐘內已執行同步，請稍後再試。'):'已儲存訂閱設定';
 }catch(e){if(uid===currentUser?.id)$('stockNote').textContent=e.message}
 finally{stockBusy=false;for(const b of $('stockPanel').querySelectorAll('input,button,fieldset'))b.disabled=false}
}
$('stockForm').onsubmit=e=>{e.preventDefault();changeStocks(false)};
$('stockSync').onclick=()=>changeStocks(true);
setInterval(()=>{
 if(currentUser&&activeView==='calendar'&&!document.hidden&&!stockBusy&&!$('watchCode').value&&!$('stockPanel').querySelector('details[open]'))loadCloudCalendarEvents(true);
},300000);

async function loadCloudCalendarEvents(force = false) {
if (!currentUser || location.protocol === 'file:') {
calEvents = [];
displayStocks(null);
calLoadedUserId = null;
calLoading = false;
updateCalStorageHint();
renderCalendar();
renderCalEvents();
return;
}
if ((!force && calLoadedUserId === currentUser.id) || calLoading) {
return;
}
const loadingUser=currentUser.id;
calLoading = true;
updateCalStorageHint();
try {
const res = await fetch('/api/calendar/events', {
credentials: 'same-origin',
headers: { 'Accept': 'application/json' }
});
if (res.status === 401) {
currentUser = null;
calEvents = [];
displayStocks(null);
calLoadedUserId = null;
renderAuth();
renderNav();
notify('登入工作階段已過期，請重新登入');
return;
}
const data = await res.json();
if (!res.ok) throw new Error(data?.error || '讀取行事曆失敗');
if(loadingUser!==currentUser?.id)return;
calEvents = (data.events || []).map(calendarRecord);
displayStocks(data.stock);
calLoadedUserId = currentUser.id;
} catch (err) {
notify(err.message || '讀取雲端行事曆失敗');
} finally {
calLoading = false;
updateCalStorageHint();
renderCalendar();
renderCalEvents();
}
}
syncCalendarForAuth = (force = false) => loadCloudCalendarEvents(force);
function selectCalDate(key) {
  calSelected = key;
  renderCalendar();
  renderCalEvents();
}
function renderCalendar() {
 const key = calSelected;
 const [y,m,d]=key.split('-').map(Number)
 $('calMonthYear').textContent=y+'年 '+m+'月'
 $('calSelectedTitle').textContent=y+'年'+m+'月'+d+'日'
 const first=key.slice(0,8)+'01', offset=new Date(first).getUTCDay()
 const grid=$('calDaysGrid'), count=offset+new Date(Date.UTC(y,m,0)).getUTCDate()>35?42:35
 grid.replaceChildren()
 const sorted=calEvents.slice().sort((a,b)=>(a.start+a.time).localeCompare(b.start+b.time))
 const on=k=>sorted.filter(e=>e.start<=k&&e.end>=k)
 for(let i=0;i<count;i+=7){
   const from=calShift(first,i-offset),to=calShift(from,6),row=i/7+1
   const lanes=[]
   for(const e of sorted.filter(e=>e.start!==e.end&&e.start<=to&&e.end>=from)){
     let lane=lanes.findIndex(last=>last<e.start)
     if(lane<0)lane=lanes.length
     lanes[lane]=e.end
     const bar=document.createElement('span')
     bar.className='cal-band dot-'+e.color+(e.start<from?' left':'')+(e.end>to?' right':'')
     bar.style.gridRow=row
     bar.style.gridColumn=Math.max(1,calDays(from,e.start))+' / '+Math.min(8,calDays(from,e.end)+1)
     bar.style.marginTop=49+lane*24+'px'
     bar.textContent=(e.start<from?'‹ ':'')+e.title+(e.end>to?' ›':'')
     bar.setAttribute('aria-hidden','true')
     grid.append(bar)
   }
   for(let j=0;j<7;j++){
     const k=calShift(from,j),list=on(k),btn=document.createElement('button')
     btn.className='cal-cell'+(k.slice(0,7)!==key.slice(0,7)?' muted':'')+(k===key?' selected':'')+(k===todayKey?' today':'')
     btn.style.gridRow=row
     btn.style.gridColumn=j+1
     if(lanes.length)btn.style.minHeight=52+24*lanes.length+'px'
     btn.dataset.date=k
     btn.title=k+' '+list.map(e=>e.title).join('、')
     btn.setAttribute('aria-label',btn.title)
     btn.setAttribute('aria-pressed',k===key)
     btn.innerHTML='<span class="num">'+Number(k.slice(-2))+'</span><span class="cal-dots">'+list.filter(e=>e.start===e.end).slice(0,3).map(e=>'<span class="cal-dot dot-'+e.color+(e.stock?' stock-'+e.stock:'')+'"></span>').join('')+'</span>'
     btn.onclick=()=>selectCalDate(k)
     grid.append(btn)
   }
 }
}
function renderCalEvents() {
const box = $('calEventList');
if (!currentUser) {
box.innerHTML = `
<div class="event-empty">
<svg class="ico" style="width:28px;height:28px;opacity:.55;" viewBox="0 0 24 24"><path d="M7 11V7a5 5 0 0 1 10 0v4M5 11h14a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1z"/></svg>
<div>登入帳號後即可檢視、新增與編輯專屬於您的雲端行事曆</div>
<button type="button" class="pill-btn primary" id="calLoginPromptBtn" style="margin-top:8px;">立即登入</button>
</div>
`;
if ($('calLoginPromptBtn')) $('calLoginPromptBtn').onclick = openLoginModal;
return;
}
if (calLoading) {
box.innerHTML = '<div class="event-empty"><div>載入行事曆中…</div></div>';
return;
}
const list = calEvents.filter(e => e.start <= calSelected && calSelected <= e.end)
  .sort((a,b) => (a.start+a.time).localeCompare(b.start+b.time));
if (!list.length) {
box.innerHTML = `
<div class="event-empty">
<svg class="ico" style="width:28px;height:28px;opacity:.55;" viewBox="0 0 24 24"><path d="M7 3v3M17 3v3M4 9h16M5 6h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z"/></svg>
<div>這天還沒有安排行程</div>
</div>
`;
return;
}
box.innerHTML = list.map(ev => {
const c = normColor(ev.color);
if(ev.stock)return `<div class="event-card c-${c}"><div><span class="event-time">${escapeHtml(ev.symbol)} · 自動訂閱</span><h4 class="event-title">${escapeHtml(ev.title)}</h4><a class="stock-link" href="${escapeHtml(ev.source)}" target="_blank" rel="noopener noreferrer">查看資料來源 ↗</a></div></div>`;
return `
<div class="event-card c-${c}">
<div>
<span class="event-time">${escapeHtml(calRange(ev))}</span>
<h4 class="event-title">${escapeHtml(ev.title)}</h4>
${ev.start !== ev.end ? `<small>第 ${calDays(ev.start,calSelected)} 天 ／ 共 ${calDays(ev.start,ev.end)} 天</small>` : ''}
</div>
<div class="event-actions">
<button class="mini-btn edit" data-id="${escapeHtml(ev.id)}" title="編輯行程" aria-label="編輯行程">
<svg class="ico" viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
</button>
<button class="mini-btn del" data-id="${escapeHtml(ev.id)}" title="刪除行程" aria-label="刪除行程">
<svg class="ico" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>
</button>
</div>
</div>
`;
}).join('');
box.querySelectorAll('.edit').forEach(btn => {
btn.onclick = () => openEventModal(btn.dataset.id);
});
box.querySelectorAll('.del').forEach(btn => {
btn.onclick = async () => {
const id = btn.dataset.id;
const ev = calEvents.find(e=>e.id===id);
if (!ev || !confirm('確定刪除「'+ev.title+'」'+(ev.start!==ev.end?'整段 '+calDays(ev.start,ev.end)+' 天的行程':'')+'？')) return;
btn.disabled = true;
try {
const res = await fetch(`/api/calendar/events/${encodeURIComponent(id)}`, {
method: 'DELETE',
credentials: 'same-origin',
headers: { 'Accept': 'application/json' }
});
if (res.status === 401) {
currentUser = null;
calEvents = [];
displayStocks(null);
calLoadedUserId = null;
renderAuth();
renderNav();
updateCalStorageHint();
renderCalendar();
renderCalEvents();
notify('請先重新登入帳號');
return;
}
const data = await res.json();
if (!res.ok) throw new Error(data?.error || '刪除行程失敗');
calEvents = calEvents.filter(e=>e.id!==id);
renderCalendar();
renderCalEvents();
notify('已刪除行程');
} catch (err) {
notify(err.message || '刪除行程失敗');
btn.disabled = false;
}
};
});
}
let openEventModal;
{
const start=$('evDate'),end=$('end'),time=$('evTime'),until=$('until'),all=$('all'),form=$('eventForm')
function update(){
 end.min=start.value
 $('times').hidden=time.disabled=until.disabled=all.checked
 const n=calDays(start.value,end.value)
 const bad=!(n>=1)||(!all.checked&&n===1&&until.value&&until.value<=time.value)
 $('summary').textContent=bad?(n>=1?'結束時間須晚於開始時間':'請選擇有效的起訖日期，結束日不可早於開始日'):(n===1?'單日行程':formatShort(start.value)+' 至 '+formatShort(end.value)+'，共 '+n+' 天（含首尾）')+(all.checked?' · 全天':'')
 $('summary').classList.toggle('error',!!bad)
 form.querySelector('[type=submit]').disabled=!!bad
 form.querySelectorAll('[data-n]').forEach(b=>b.classList.toggle('chosen',+b.dataset.n===n))
}
openEventModal = (id=null) => {
 if (!currentUser) { openLoginModal(); return; }
 const e = calEvents.find(item=>item.id===id);
 if (id && !e) return;
 $('eventDlgTitle').textContent=e?'編輯行程':'新增行程'
 $('evId').value=e?.id||''
 $('evTitle').value=e?.title||''
 start.value=e?.start||calSelected
 end.value=e?.end||calSelected
 all.checked=e?!e.time:false
 time.value=e?.time||'10:00'
 until.value=e?.until||''
 form.elements.evColor.value=e?.color||'pine'
 update()
 $('eventDialog').showModal()
}
const formatShort = k=>k.slice(5).replace('-','/');
start.onchange=()=>{if(start.value&&end.value<start.value)end.value=start.value;update()}
form.oninput=update
form.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{if(start.value)end.value=calShift(start.value,+b.dataset.n-1);update()})
}
$('addEventBtn').onclick = () => openEventModal();
$('closeEventBtn').onclick = () => $('eventDialog').close();
$('cancelEventBtn').onclick = () => $('eventDialog').close();
$('eventForm').onsubmit = async e => {
e.preventDefault();
if (!currentUser) {
$('eventDialog').close();
openLoginModal();
return;
}
const id = $('evId').value;
const title = $('evTitle').value.trim();
const date = $('evDate').value;
const end_date = $('end').value;
const time = $('all').checked ? '' : $('evTime').value;
const end_time = $('all').checked ? '' : $('until').value;
const color = document.querySelector('input[name="evColor"]:checked').value;
if (!title || !date || !end_date) return;
const submitBtn = $('eventForm').querySelector('button[type="submit"]');
if (submitBtn) submitBtn.disabled = true;
try {
const url = id ? `/api/calendar/events/${encodeURIComponent(id)}` : '/api/calendar/events';
const method = id ? 'PUT' : 'POST';
const res = await fetch(url, {
method,
credentials: 'same-origin',
headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
body: JSON.stringify({ title, date, time, color, end_date, end_time })
});
if (res.status === 401) {
$('eventDialog').close();
currentUser = null;
calEvents = [];
displayStocks(null);
calLoadedUserId = null;
renderAuth();
renderNav();
updateCalStorageHint();
renderCalendar();
renderCalEvents();
notify('登入工作階段已過期，請重新登入');
return;
}
const data = await res.json();
if (!res.ok || !data.event) throw new Error(data?.error || '儲存行程失敗');
const saved = calendarRecord(data.event);
calEvents = calEvents.filter(e=>e.id!==saved.id);
calEvents.push(saved);
$('eventDialog').close();
selectCalDate(saved.start<=calSelected && calSelected<=saved.end ? calSelected : saved.start);
notify(id ? '已更新行程' : '已新增行程');
} catch (err) {
notify(err.message || '儲存行程失敗');
} finally {
if (submitBtn) submitBtn.disabled = false;
}
};
$('calPrevBtn').onclick=()=>selectCalDate(calShift(calSelected.slice(0,8)+'01',-1).slice(0,8)+'01')
$('calNextBtn').onclick=()=>selectCalDate(calShift(calSelected.slice(0,8)+'01',32).slice(0,8)+'01')
$('calTodayBtn').onclick = () => selectCalDate(formatDateKey(new Date()));
const LoanEngine = (() => {
function annuityPayment(principal, monthlyRate, months) {
if (months <= 0) return 0;
if (monthlyRate === 0) return principal / months;
return (principal * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months));
}
function schedule(o) {
const P = o.principal;
const r = o.annualRate / 100 / 12;
const N = Math.max(1, Math.round(o.years * 12));
const method = o.method || 'annuity';
const g = method === 'interestOnly' ? 0 : Math.min(Math.round((o.graceYears || 0) * 12), N - 1);
const extra = method === 'interestOnly' ? 0 : Math.max(0, o.extra || 0);
const n = N - g;
const level = method === 'annuity' ? annuityPayment(P, r, n) : 0;
const fixedPrincipal = method === 'equalPrincipal' ? P / n : 0;
const rows = [];
let bal = P, cumInterest = 0, cumPaid = 0;
for (let m = 1; m <= N && bal > 0.005; m++) {
const interest = bal * r;
const grace = m <= g;
let principalPaid;
if (method === 'interestOnly') {
principalPaid = m === N ? bal : 0;
} else if (grace) {
principalPaid = 0;
} else {
principalPaid = (method === 'annuity' ? level - interest : fixedPrincipal) + extra;
if (principalPaid > bal || m === N) principalPaid = bal;
}
const payment = interest + principalPaid;
bal = Math.max(0, bal - principalPaid);
cumInterest += interest;
cumPaid += payment;
rows.push({
m,
year: Math.ceil(m / 12),
payment,
principal: principalPaid,
interest,
balance: bal,
cumInterest,
cumPaid,
grace
});
}
const graceRow = g > 0 ? rows[0] : null;
const amortRow = rows[Math.min(g, rows.length - 1)];
return {
rows,
months: rows.length,
scheduledMonths: N,
graceMonths: g,
totalInterest: cumInterest,
totalPaid: cumPaid,
gracePayment: graceRow ? graceRow.payment : 0,
firstAmortPayment: amortRow ? amortRow.payment : 0,
lastPayment: rows.length ? rows[rows.length - 1].payment : 0
};
}
function apr(principal, fee, rows) {
if (!rows.length) return 0;
const net = principal - (fee || 0);
if (net <= 0) return NaN;
function pv(i) {
let s = 0, d = 1;
for (let k = 0; k < rows.length; k++) {
d /= 1 + i;
s += rows[k].payment * d;
}
return s;
}
let lo = 0, hi = 1;
if (pv(lo) < net) return 0;
for (let it = 0; it < 200; it++) {
const mid = (lo + hi) / 2;
if (pv(mid) > net) lo = mid; else hi = mid;
}
return ((lo + hi) / 2) * 12 * 100;
}
function byYear(rows) {
const out = [];
let cur = null;
rows.forEach(r => {
if (!cur || cur.year !== r.year) {
cur = { year: r.year, payment: 0, principal: 0, interest: 0, balance: 0, grace: true };
out.push(cur);
}
cur.payment += r.payment;
cur.principal += r.principal;
cur.interest += r.interest;
cur.balance = r.balance;
if (!r.grace) cur.grace = false;
});
return out;
}
function toHundred(parts) {
const total = parts.reduce((s, p) => s + p.value, 0);
if (total <= 0) return parts.map(p => ({ key: p.key, cells: 0, share: 0 }));
const withShare = parts.map(p => {
const raw = (p.value / total) * 100;
return { key: p.key, share: raw / 100, cells: Math.floor(raw), rem: raw - Math.floor(raw) };
});
let left = 100 - withShare.reduce((s, p) => s + p.cells, 0);
withShare.slice().sort((a, b) => b.rem - a.rem).forEach(p => {
if (left > 0) { p.cells += 1; left -= 1; }
});
return withShare.map(p => ({ key: p.key, cells: p.cells, share: p.share }));
}
function pledge(collateral, loan, opts = {}) {
const call = opts.callRatio || 1.3;
const maxLtv = opts.maxLtv || 0.6;
if (!(collateral > 0) || !(loan > 0)) return null;
const ratio = collateral / loan;
return {
ratio,
callValue: loan * call,
dropRoom: 1 - (loan * call) / collateral,
ltv: loan / collateral,
overLimit: loan / collateral > maxLtv,
ratioAfterDrop: dropPct => (collateral * (1 - dropPct)) / loan
};
}
return { annuityPayment, schedule, apr, byYear, toHundred, pledge };
})();
const IL_DATA = {
presets: {
mortgage: { label: '房貸',     principalWan: 1000, rate: 2.2, years: 30, grace: 3, fee: 0,    extra: 0, method: 'annuity',      collateralWan: 0 },
car:      { label: '車貸',     principalWan: 75,   rate: 3.8, years: 5,  grace: 0, fee: 3500, extra: 0, method: 'annuity',      collateralWan: 0 },
credit:   { label: '信貸',     principalWan: 60,   rate: 4.8, years: 7,  grace: 0, fee: 3000, extra: 0, method: 'annuity',      collateralWan: 0 },
consumer: { label: '消費貸',   principalWan: 10,   rate: 12,  years: 1,  grace: 0, fee: 0,    extra: 0, method: 'annuity',      collateralWan: 0 },
pledge:   { label: '股票質押', principalWan: 100,  rate: 2.6, years: 1,  grace: 0, fee: 0,    extra: 0, method: 'interestOnly', collateralWan: 200 }
},
cases: [
{
key: 'mortgage', name: '房屋貸款', collateral: '不動產（房屋與土地）', rate: '約 2.1%～2.8%', term: '20～40 年',
structure: '多數是「指數型房貸」：利率＝指標利率＋個人加碼。指標利率多參考大型行庫的定儲利率指數，調整頻率依合約約定；加碼幅度由你的收入、職業與成數決定。',
context: '參考：五大銀行 2025 年 11 月新承做購屋貸款平均利率約 2.30%（中央社）；央行 2026 年 9 月理監事會維持重貼現率 2%。',
watch: [
'寬限期結束後，月付會明顯跳升：因為同樣的本金要在更短的時間內攤完。',
'綁約期（常見 1～3 年）內提前清償，合約可能收違約金，簽約前先問清楚計算方式。',
'浮動利率的月付會跟著指標利率變動，可在上方試算機把利率調高 0.5 個百分點，看影響有多大。'
]
},
{
key: 'car', name: '汽車貸款', collateral: '車輛動產擔保設定', rate: '約 3%～12%', term: '3～7 年',
structure: '銀行新車貸款利率較低；融資公司與中古車貸款利率較高。分期付款幾乎都是本息平均攤還。',
watch: [
'「分期零利率」通常是把利息先算進車價，等於放棄現金購車折扣；把折扣金額換算成隱含利息，才能和銀行貸款比較。',
'動產擔保設定費、開辦費會拉高實質 APR，比價時看「總費用年百分率」，不要只看名目利率。',
'車子會折舊，貸款年限越長，越容易出現「車值低於貸款餘額」的情況。'
]
},
{
key: 'credit', name: '個人信用貸款', collateral: '無（憑信用與收入）', rate: '約 2.5%～12%', term: '1～7 年',
structure: '銀行依收入、職業與聯徵信用評分核定額度與利率。無擔保貸款總額原則上不得超過月所得的 22 倍（DBR 22），2026 年 7 月報導指出銀行局要求更嚴格落實。',
watch: [
'小心多段式利率：前幾期特別低（例如 0.01%），之後跳升。唯一能跨銀行比價的是「總費用年百分率」。',
'開辦費不論內扣或外加，都會讓 APR 高於名目利率，借得越短越明顯。',
'同時申貸多家，會增加聯徵查詢紀錄，可能影響核貸條件。'
]
},
{
key: 'consumer', name: '消費貸與信用卡循環', collateral: '無（信用卡／購物分期）', rate: '約 6%～15%', term: '3 個月～3 年',
structure: '包含信用卡循環信用、帳單分期、預借現金與先買後付。信用卡循環利率法定上限為 15%，按日計息，從各筆消費入帳日起算。',
watch: [
'只繳最低應繳金額，本金幾乎不會減少，利息會不斷累積。',
'消費貸款買的是消耗性支出，沒有資產增值來抵利息，有餘裕時應優先還清高利率的這類負債。',
'帳單分期看起來「每期只要幾千元」，把期數乘起來才是真正的總成本。'
]
},
{
key: 'pledge', name: '股票質押借款', collateral: '上市櫃股票或 ETF', rate: '約 2.2%～3.5%', term: '半年～1 年，可展延',
structure: '把持股放進擔保專戶，不賣股票也能借錢，保留股息與股東權益。借款成數通常不超過市值 6 成。期間按月繳息，到期還本或申請展延。',
watch: [
'核心指標是整戶擔保維持率＝擔保品市值 ÷ 借款金額。多數券商以 130% 為追繳線，低於時須在限期內補錢或補股票，否則可能被強制處分（斷頭）。',
'股價大跌時，通常也是最難籌到錢的時候；借款成數越高，緩衝越薄。',
'展延時利率可能重新議定，不保證維持原本的價格。'
]
}
],
termCats: ['基礎計息', '還款結構', '銀行定價', '風險控管'],
terms: [
['本金', '基礎計息', '實際借到手的金額。還掉一部分後，剩下的稱為「本金餘額」，利息是用本金餘額計算的。'],
['年利率', '基礎計息', '以一年為單位報價的利率。本金 100 萬、年利率 3%，維持一整年的利息是 3 萬元。'],
['月利率', '基礎計息', '年利率 ÷ 12。分期還款的公式用月利率，因為多數貸款是按月繳款。'],
['單利與複利', '基礎計息', '單利只對本金算利息；複利連「已經產生但沒繳的利息」也一起算利息。信用卡循環欠款沒繳的利息會滾入本金，就是複利的效果。'],
['名目利率', '基礎計息', '合約上報價的利率，不含費用，也不反映還款頻率與手續費。'],
['總費用年百分率（APR）', '銀行定價', '把利息與開辦費等費用一起考慮後，換算成年利率。是跨銀行比較貸款成本最公平的數字。本頁以月內部報酬率 × 12 計算。'],
['開辦費／手續費', '銀行定價', '貸款撥款時收取的一次性費用，常見內扣（從撥款中扣除）。借得越短，攤到每年的成本越高。'],
['指標利率', '銀行定價', '銀行用來訂定浮動利率貸款的基準，多半參考定儲利率指數；調整時，你的利率會跟著變動。'],
['加碼利率', '銀行定價', '在指標利率上，依你的信用條件加上去的利差。指數型房貸利率＝指標利率＋加碼。'],
['固定利率與浮動利率', '銀行定價', '固定利率在約定期間內不變，月付好預估；浮動利率隨指標調整，利率下降時受惠，上升時月付增加。'],
['多段式利率', '銀行定價', '不同期間適用不同利率，例如前 3 期很低、之後跳升。只看第一段容易低估成本，請看 APR。'],
['本息平均攤還', '還款結構', '每月繳固定總額，其中利息逐月減少、本金逐月增加。最常見，也最容易規劃現金流。'],
['本金平均攤還', '還款結構', '每月還固定本金，加上當月利息，所以月付逐月遞減。起初負擔較重，但總利息比本息平均攤還少。'],
['寬限期', '還款結構', '一段期間內只繳利息、不還本金。月付先變低，但本金沒有減少，之後的月付會升高，全期利息也較多。'],
['到期還本', '還款結構', '期間只繳利息，到期一次還清本金。股票質押與短期週轉貸款常見。'],
['提前還款與違約金', '還款結構', '提前清償或大額還本。綁約期內可能收違約金，期滿後多半免費。多還本金能直接減少後續利息。'],
['貸款成數', '風險控管', '借款金額 ÷ 擔保品價值。成數越高，銀行承擔的風險越大，通常利率也越高。'],
['DBR 22 倍', '風險控管', '個人無擔保債務（信用卡、信貸等）原則上不得超過月所得的 22 倍。目的在避免過度負債。'],
['聯徵（JCIC）', '風險控管', '金融機構共用的信用紀錄資料庫。還款紀錄、負債與查詢次數都會影響貸款核准與利率。'],
['動產擔保設定', '風險控管', '以車輛等動產當擔保品，向主管機關登記設定。貸款清償前，不能任意處分該動產。'],
['循環信用與最低應繳', '風險控管', '信用卡只繳最低應繳金額，其餘餘額轉為循環欠款並按日計息。法定循環利率上限為 15%。'],
['整戶擔保維持率', '風險控管', '股票質押的風險指標：擔保品總市值 ÷ 借款總金額。多數券商以 130% 作為追繳線。'],
['追繳（Margin Call）', '風險控管', '維持率低於追繳線時，券商通知須在限期內補繳現金或擔保品，以把維持率拉回安全水位。'],
['斷頭（強制處分）', '風險控管', '追繳後仍未補足，或維持率跌破處分線時，券商可賣出擔保股票還款，賣出價格不一定理想。'],
['內部報酬率（IRR）', '銀行定價', '讓「實拿金額」等於「所有未來繳款折現值」的利率。APR 就是用它推算的。']
]
};
let focusGlossaryTerm = () => {};
let focusCaseByKey = () => {};
(() => {
const E = LoanEngine, D = IL_DATA;
const fmt = n => Math.round(n).toLocaleString('en-US');
const trim = (n, d) => String(+Number(n).toFixed(d == null ? 3 : d));
const wan = v => v >= 10000 ? trim(v / 10000, 2) + ' 億' : trim(v, 2) + ' 萬';
const compact = v => {
if (v >= 1e8) return trim(v / 1e8, 1) + '億';
if (v >= 1e4) return trim(v / 1e4, 1) + '萬';
return fmt(v);
};
const parseNum = s => { const t = String(s).replace(/[,\s，]/g, ''); return t === '' ? NaN : Number(t); };
const niceMax = v => {
if (v <= 0) return 1;
const p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p;
const m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
return m * p;
};
const METHOD_NAME = {
annuity: '本息平均攤還',
equalPrincipal: '本金平均攤還',
interestOnly: '按月繳息、到期還本'
};
let state = {}, lastPreset = 'mortgage', tblView = 'year', currentPreset = 'mortgage', curCalc = null;
function loadPreset(key) {
const p = D.presets[key];
state = {
principalWan: p.principalWan,
rate: p.rate,
years: p.years,
grace: p.grace,
fee: p.fee,
extra: p.extra,
method: p.method,
collateralWan: p.collateralWan
};
}
const FIELDS = {
principalWan:  { input: 'ilInPrincipal',  slider: 'ilRgPrincipal', min: 0.1,  max: 100000,    label: '借款本金' },
rate:          { input: 'ilInRate',       slider: 'ilRgRate',      min: 0,    max: 30,        label: '年利率' },
years:         { input: 'ilInYears',      slider: 'ilRgYears',     min: 0.25, max: 50,        label: '總年限' },
grace:         { input: 'ilInGrace',      slider: 'ilRgGrace',     min: 0,    max: 49,        label: '寬限期' },
fee:           { input: 'ilInFee',                                 min: 0,    max: 10000000,  label: '開辦費' },
extra:         { input: 'ilInExtra',                               min: 0,    max: 100000000, label: '每月多還本金' },
collateralWan: { input: 'ilInCollateral',                          min: 0,    max: 1000000,   label: '擔保品市值' }
};
const SL_MAX = 1000, P_MIN = 1, P_MAX = 3000;
const niceP = v => v < 10 ? Math.max(1, Math.round(v * 2) / 2) : v < 100 ? Math.round(v) : v < 1000 ? Math.round(v / 5) * 5 : Math.round(v / 10) * 10;
const pToPos = v => { const c = Math.min(P_MAX, Math.max(P_MIN, v)); return Math.round(Math.log(c / P_MIN) / Math.log(P_MAX / P_MIN) * SL_MAX); };
const posToP = pos => niceP(P_MIN * Math.pow(P_MAX / P_MIN, pos / SL_MAX));
const setMsg = t => { $('ilFormMsg').textContent = t || ''; };
function writeInputs() {
Object.keys(FIELDS).forEach(k => {
const f = FIELDS[k], v = state[k], el = $(f.input);
if (document.activeElement !== el) el.value = (k === 'fee' || k === 'extra') ? fmt(v) : trim(v);
if (f.slider) {
const s = $(f.slider);
s.value = k === 'principalWan' ? pToPos(v) : Math.min(+s.max, v);
}
});
document.querySelectorAll('input[name="ilMethod"]').forEach(r => { r.checked = r.value === state.method; });
const io = state.method === 'interestOnly';
$('ilInGrace').disabled = io;
$('ilRgGrace').disabled = io;
$('ilInExtra').disabled = io;
const N = Math.round(state.years * 12);
$('ilHintPrincipal').textContent = '＝ ' + fmt(state.principalWan * 10000) + ' 元';
$('ilHintRate').textContent = '月利率 ' + trim(state.rate / 12, 4) + '%';
$('ilHintYears').textContent = '共 ' + N + ' 期（月）';
$('ilHintGrace').textContent = io ? '按月繳息時不適用' : (state.grace > 0 ? '前 ' + Math.round(state.grace * 12) + ' 個月只繳利息' : '無寬限期');
$('ilHintExtra').textContent = io ? '按月繳息、到期還本時不適用。' : '試算提早還清能省多少利息。';
$('ilRgGrace').max = Math.max(0, Math.min(10, Math.ceil(state.years) - 1));
document.querySelectorAll('#ilPresetRow button').forEach(b => {
b.setAttribute('aria-pressed', String(b.dataset.preset === currentPreset));
});
}
function onField(k, raw) {
const f = FIELDS[k], v = parseNum(raw);
if (!isFinite(v)) { setMsg(f.label + '請輸入數字。'); return; }
if (v < f.min || v > f.max) { setMsg(f.label + '請輸入 ' + f.min + ' 到 ' + f.max + ' 之間的數字。'); return; }
if (k === 'grace' && v >= state.years) { setMsg('寬限期必須小於總年限（' + trim(state.years) + ' 年）。'); return; }
setMsg('');
state[k] = v;
if (k === 'years' && state.grace >= v) {
state.grace = Math.max(0, Math.ceil(v) - 1);
setMsg('總年限縮短了，已把寬限期調整為 ' + state.grace + ' 年。');
}
currentPreset = null;
writeInputs();
update();
}
function applyPreset(key) {
lastPreset = key;
currentPreset = key;
loadPreset(key);
setMsg('');
if (key === 'pledge' || state.fee > 0 || state.collateralWan > 0) $('ilMoreOpts').open = true;
writeInputs();
update();
}
function toInterestHash() {
return '#interest&' + [
'p=' + state.principalWan,
'r=' + state.rate,
'y=' + state.years,
'g=' + state.grace,
'f=' + state.fee,
'x=' + state.extra,
'c=' + state.collateralWan,
'm=' + state.method
].join('&');
}
function parseHashParams() {
let h = location.hash.slice(1);
if (h.startsWith('interest&')) h = h.slice('interest&'.length);
if (!h.startsWith('p=')) return false;
const o = {};
h.split('&').forEach(kv => { const a = kv.split('='); o[a[0]] = a[1]; });
const map = { p: 'principalWan', r: 'rate', y: 'years', g: 'grace', f: 'fee', x: 'extra', c: 'collateralWan' };
let ok = false;
Object.keys(map).forEach(k => {
const v = Number(o[k]), key = map[k], f = FIELDS[key];
if (isFinite(v) && v >= f.min && v <= f.max) { state[key] = v; ok = true; }
});
if (METHOD_NAME[o.m]) state.method = o.m;
if (state.grace >= state.years) state.grace = 0;
return ok;
}
async function shareLink() {
const url = location.href.split('#')[0] + toInterestHash();
try {
await navigator.clipboard.writeText(url);
notify('已複製試算條件連結');
} catch {
window.prompt('複製這個連結：', url);
}
}
const params = extra => ({
principal: state.principalWan * 10000,
annualRate: state.rate,
years: state.years,
graceYears: state.grace,
method: state.method,
extra: extra == null ? state.extra : extra
});
let liveTimer;
function update() {
const P = state.principalWan * 10000;
const base = E.schedule(params());
const aprV = E.apr(P, state.fee, base.rows);
const outlay = P + base.totalInterest + state.fee;
const parts = E.toHundred([
{ key: 'p', value: P },
{ key: 'i', value: base.totalInterest },
{ key: 'f', value: state.fee }
]);
const iShare = (base.totalInterest / outlay) * 100;
curCalc = { base, apr: aprV, P, parts, outlay, iShare, years: E.byYear(base.rows) };
renderHero(curCalc);
renderLedger(curCalc);
renderInsights(curCalc);
renderCharts(curCalc);
renderTable();
renderPledge(curCalc);
if (activeView === 'interest') {
try { history.replaceState(null, '', toInterestHash()); } catch {}
}
}
function renderHero(c) {
const x = c.iShare >= 10 ? Math.round(c.iShare) : trim(c.iShare, 1);
$('ilLiveNum').textContent = x;
const n = state.grace > 0 && state.method !== 'interestOnly' ? '（前 ' + trim(state.grace) + ' 年只繳利息）' : '';
const b = c.base;
let pay;
if (state.method === 'interestOnly') pay = '每月利息 ' + fmt(b.firstAmortPayment) + ' 元，到期還本';
else if (state.method === 'equalPrincipal') pay = '首月 ' + fmt(b.firstAmortPayment) + ' 元、逐月遞減';
else pay = '每月 ' + fmt(b.firstAmortPayment) + ' 元';
$('ilHeroSub').textContent = wan(state.principalWan) + '元、' + trim(state.years) + ' 年、年利率 ' + trim(state.rate) + '%，' + METHOD_NAME[state.method] + n + '：' + pay + '，全期利息 ' + fmt(b.totalInterest) + ' 元。';
clearTimeout(liveTimer);
liveTimer = setTimeout(() => {
$('ilLiveSr').textContent = '付給銀行的每 100 元，有 ' + x + ' 元是利息。';
}, 700);
const wf = $('ilWaffle'), cells = wf.children;
const cls = [];
c.parts.forEach(p => { for (let k = 0; k < p.cells; k++) cls.push(p.key); });
for (let j = 0; j < 100; j++) cells[j].className = cls[j] || '';
const names = { p: '本金', i: '利息', f: '開辦費' };
const amt = { p: c.P, i: b.totalInterest, f: state.fee };
$('ilWafLegend').innerHTML = c.parts
.filter(p => p.key !== 'f' || state.fee > 0)
.map(p => `<li><i class="il-sw ${p.key}"></i><span>${names[p.key]}<br><span class="amt">${fmt(amt[p.key])} 元</span></span><b>${p.share * 100 >= 10 ? Math.round(p.share * 100) : trim(p.share * 100, 1)}%</b></li>`)
.join('');
wf.setAttribute('aria-label', '總支出 100 格：本金 ' + c.parts[0].cells + ' 格、利息 ' + c.parts[1].cells + ' 格' + (state.fee > 0 ? '、開辦費 ' + c.parts[2].cells + ' 格' : ''));
}
const ledgerRow = (label, value, small, cls = '') =>
`<div class="il-row ${cls}"><dt>${label}</dt><span class="il-lead" aria-hidden="true"></span><dd>${value}${small ? `<small>${small}</small>` : ''}</dd></div>`;
function renderLedger(c) {
const b = c.base, g = b.graceMonths;
let h = '';
if (state.method === 'annuity') {
if (g > 0) h += ledgerRow('寬限期內每月（前 ' + trim(g / 12, 2) + ' 年）', fmt(b.gracePayment) + ' 元', '只繳利息，本金不變');
h += ledgerRow(g > 0 ? '攤還期每月（第 ' + (g + 1) + ' 期起）' : '每月應繳', fmt(b.firstAmortPayment) + ' 元', g > 0 ? '本金與利息同步攤還' : '');
} else if (state.method === 'equalPrincipal') {
if (g > 0) h += ledgerRow('寬限期內每月（前 ' + trim(g / 12, 2) + ' 年）', fmt(b.gracePayment) + ' 元', '只繳利息，本金不變');
h += ledgerRow('攤還期首月', fmt(b.firstAmortPayment) + ' 元', '之後每月遞減');
h += ledgerRow('最後一個月', fmt(b.lastPayment) + ' 元');
} else {
h += ledgerRow('每月利息', fmt(b.firstAmortPayment) + ' 元', '本金維持不變');
h += ledgerRow('到期一次還本', fmt(c.P) + ' 元', '加上最後一期利息，共 ' + fmt(b.lastPayment) + ' 元');
}
h += ledgerRow('全期總利息', fmt(b.totalInterest) + ' 元', '利息佔本金 ' + trim(b.totalInterest / c.P * 100, 2) + '%', 'big interest');
h += ledgerRow('本金加利息總繳金額', fmt(b.totalPaid) + ' 元', state.fee > 0 ? '另有開辦費 ' + fmt(state.fee) + ' 元，總支出 ' + fmt(c.outlay) + ' 元' : '');
const aprTxt = isFinite(c.apr) ? trim(c.apr, 3) + '%' : '無法計算';
const gap = isFinite(c.apr) ? c.apr - state.rate : 0;
h += ledgerRow('總費用年百分率（APR）', aprTxt, gap > 0.0005 ? '比名目年利率 ' + trim(state.rate) + '% 高出 ' + trim(gap, 3) + ' 個百分點' : '與名目年利率相同（沒有額外費用）', 'big');
if (state.extra > 0 && state.method !== 'interestOnly') {
const b0 = E.schedule(params(0));
h += ledgerRow('提早還清', (b0.months - b.months) + ' 個月', '實際 ' + b.months + ' 期還清，原定 ' + b0.months + ' 期');
h += ledgerRow('多還本金省下的利息', fmt(b0.totalInterest - b.totalInterest) + ' 元', '', 'big');
}
$('ilLedger').innerHTML = h;
}
function renderInsights(c) {
const b = c.base, out = [];
const up = E.schedule({ principal: c.P, annualRate: state.rate + 0.5, years: state.years, graceYears: state.grace, method: state.method, extra: state.extra });
let rateLine = `<div class="il-insight i">若利率調升 0.5 個百分點（${trim(state.rate + 0.5)}%），全期利息會多 <b>${fmt(up.totalInterest - b.totalInterest)} 元</b>。`;
if (state.rate >= 0.5) {
const dn = E.schedule({ principal: c.P, annualRate: state.rate - 0.5, years: state.years, graceYears: state.grace, method: state.method, extra: state.extra });
rateLine += `調降 0.5 個百分點則少 <b>${fmt(b.totalInterest - dn.totalInterest)} 元</b>。`;
}
rateLine += '</div>';
out.push(rateLine);
if (b.graceMonths > 0 && state.method !== 'interestOnly') {
const ng = E.schedule({ principal: c.P, annualRate: state.rate, years: state.years, graceYears: 0, method: state.method, extra: state.extra });
out.push(`<div class="il-insight">寬限期讓前 ${trim(b.graceMonths / 12, 2)} 年每月少繳約 <b>${fmt(ng.firstAmortPayment - b.gracePayment)} 元</b>，但全期要多付 <b>${fmt(b.totalInterest - ng.totalInterest)} 元</b>利息，之後月付升到 ${fmt(b.firstAmortPayment)} 元。</div>`);
}
const y1 = c.years[0], yLast = c.years[c.years.length - 1];
if (y1 && y1.payment > 0) {
out.push(`<div class="il-insight">第一年繳出的 ${fmt(y1.payment)} 元裡，<b>${trim(y1.interest / y1.payment * 100, 1)}%</b> 是利息；到最後一年，這個比例只剩 ${trim(yLast.interest / Math.max(1, yLast.payment) * 100, 1)}%。</div>`);
}
if (state.fee > 0 && isFinite(c.apr)) {
out.push(`<div class="il-insight f">開辦費 ${fmt(state.fee)} 元讓實質成本從 ${trim(state.rate)}% 升到 APR <b>${trim(c.apr, 3)}%</b>。比價時請用 APR，不要只比名目利率。</div>`);
}
$('ilInsights').innerHTML = out.join('');
}
const tip = $('ilTip');
function showTip(html, x, y) {
tip.innerHTML = html;
tip.hidden = false;
const w = tip.offsetWidth, h = tip.offsetHeight;
const left = Math.min(window.innerWidth - w - 10, Math.max(10, x + 14));
const top = y - h - 12 < 10 ? y + 18 : y - h - 12;
tip.style.left = left + 'px';
tip.style.top = top + 'px';
}
function hideTip() { tip.hidden = true; }
const ticksY = (max, n) => Array.from({ length: n + 1 }, (_, i) => max * i / n);
function spread(items, minGap, lo, hi) {
items.sort((a, b) => a.y - b.y);
for (let i = 1; i < items.length; i++) {
if (items[i].y - items[i - 1].y < minGap) items[i].y = items[i - 1].y + minGap;
}
if (items.length && items[items.length - 1].y > hi) {
const d = items[items.length - 1].y - hi;
items.forEach(it => { it.y -= d; });
}
items.forEach(it => { if (it.y < lo) it.y = lo; });
return items;
}
const H = 280;
function drawChartA(c) {
const el = $('ilChartA');
if (!el) return;
const W = el.clientWidth || 720;
const rows = c.base.rows, monthly = rows.length <= 36;
const pts = monthly
? rows.map(r => ({ label: '第 ' + r.m + ' 期', short: r.m + '期', payment: r.payment, principal: r.principal, interest: r.interest, grace: r.grace }))
: c.years.map(y => ({ label: '第 ' + y.year + ' 年', short: y.year + '年', payment: y.payment, principal: y.principal, interest: y.interest, grace: y.grace }));
const m = { l: 54, r: 10, t: 12, b: 30 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
const max = niceMax(Math.max(...pts.map(p => p.payment)) * 1.02);
const n = pts.length, bw = pw / n, gap = bw > 8 ? 2 : bw > 4 ? 1 : 0;
const y = v => m.t + ph - (v / max) * ph;
let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${monthly ? '逐期' : '逐年'}繳款組成長條圖">`;
ticksY(max, 4).forEach(t => {
s += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}"/><text x="${m.l - 8}" y="${y(t) + 4}" text-anchor="end">${compact(t)}</text>`;
});
const gb = c.base.graceMonths;
if (gb > 0) {
const gw = (monthly ? gb : gb / 12) * bw;
s += `<rect class="band" x="${m.l}" y="${m.t}" width="${Math.min(pw, gw)}" height="${ph}"/><text x="${m.l + 6}" y="${m.t + 14}">寬限期</text>`;
}
pts.forEach((p, i) => {
const x = m.l + i * bw + gap / 2, w = Math.max(1, bw - gap);
const hp = (p.principal / max) * ph, hi = (p.interest / max) * ph;
const sg = (hp > 3 && hi > 3 && gap) ? 1.5 : 0;
if (hp > 0) s += `<rect x="${x}" y="${y(0) - hp}" width="${w}" height="${hp}" fill="var(--il-p)" rx="1.5"/>`;
if (hi > 0) s += `<rect x="${x}" y="${y(0) - hp - hi}" width="${w}" height="${Math.max(0, hi - sg)}" fill="var(--il-i)" rx="1.5"/>`;
});
const every = Math.max(1, Math.ceil(n / Math.max(3, Math.floor(pw / 80))));
pts.forEach((p, i) => {
if (i % every === 0 || (i === n - 1 && n - 1 - Math.floor((n - 1) / every) * every >= every * 0.6)) {
s += `<text x="${m.l + i * bw + bw / 2}" y="${H - 8}" text-anchor="middle">${p.short}</text>`;
}
});
s += `<line class="axis" x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}"/>`;
s += `<rect id="ilHlA" style="fill:var(--text);opacity:.08" width="${bw}" y="${m.t}" height="${ph}" display="none"/></svg>`;
el.innerHTML = s;
const svg = el.firstChild, hl = svg.querySelector('#ilHlA');
let kb = 0;
function show(i, cx, cy) {
const p = pts[i];
hl.setAttribute('x', m.l + i * bw);
hl.removeAttribute('display');
showTip(`<b>${p.label}${p.grace ? '（寬限期）' : ''}</b><div class="tr"><span>當期繳款</span><span>${fmt(p.payment)} 元</span></div><div class="tr"><span>其中本金</span><span>${fmt(p.principal)} 元</span></div><div class="tr"><span>其中利息</span><span>${fmt(p.interest)} 元</span></div>`, cx, cy);
}
function leave() { hideTip(); hl.setAttribute('display', 'none'); }
svg.addEventListener('pointermove', e => {
const r = svg.getBoundingClientRect(), i = Math.floor((e.clientX - r.left - m.l) / bw);
if (i >= 0 && i < n) show(i, e.clientX, e.clientY); else leave();
});
svg.addEventListener('pointerleave', leave);
el.onkeydown = e => {
if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
e.preventDefault();
kb = Math.min(n - 1, Math.max(0, kb + (e.key === 'ArrowRight' ? 1 : -1)));
const r = svg.getBoundingClientRect();
show(kb, r.left + m.l + kb * bw + bw / 2, r.top + y(pts[kb].payment));
};
el.onblur = leave;
}
function drawChartB(c) {
const el = $('ilChartB');
if (!el) return;
const W = el.clientWidth || 720;
const rows = c.base.rows, M = rows.length;
const pts = [{ m: 0, balance: c.P, cumInterest: 0 }].concat(rows);
const m = { l: 54, r: 72, t: 12, b: 30 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
const max = niceMax(Math.max(c.P, c.base.totalInterest) * 1.02);
const x = k => m.l + (k / M) * pw;
const y = v => m.t + ph - (v / max) * ph;
let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="剩餘本金與累積利息折線圖">`;
ticksY(max, 4).forEach(t => {
s += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}"/><text x="${m.l - 8}" y="${y(t) + 4}" text-anchor="end">${compact(t)}</text>`;
});
const gb = c.base.graceMonths;
if (gb > 0) {
s += `<rect class="band" x="${m.l}" y="${m.t}" width="${x(gb) - m.l}" height="${ph}"/><text x="${m.l + 6}" y="${m.t + 14}">寬限期</text>`;
}
const unitYear = M > 36, step = unitYear ? 12 : 1;
const nt = Math.max(3, Math.floor(pw / 80)), every = Math.max(1, Math.ceil((M / step) / nt));
for (let k = 0; k <= M; k += step * every) {
s += `<text x="${x(k)}" y="${H - 8}" text-anchor="middle">${unitYear ? k / 12 + '年' : k + '期'}</text>`;
}
s += `<line class="axis" x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}"/>`;
const path = key => pts.map((p, i) => (i ? 'L' : 'M') + x(p.m).toFixed(1) + ' ' + y(p[key]).toFixed(1)).join('');
s += `<path d="${path('balance')}" fill="none" stroke="var(--il-p)" stroke-width="2.4" stroke-linejoin="round"/>`;
s += `<path d="${path('cumInterest')}" fill="none" stroke="var(--il-i)" stroke-width="2.4" stroke-linejoin="round"/>`;
const lab = spread([
{ y: y(pts[M].cumInterest) + 4, t: '累積利息' },
{ y: y(pts[M].balance) + 4, t: '剩餘本金' }
], 16, m.t + 8, m.t + ph);
lab.forEach(l => { s += `<text x="${W - m.r + 8}" y="${l.y}">${l.t}</text>`; });
s += `<g id="ilCurB" display="none"><line class="cross" y1="${m.t}" y2="${y(0)}" id="ilXB"/><circle id="ilC1" r="4.5" fill="var(--il-p)" stroke="var(--surface)" stroke-width="2"/><circle id="ilC2" r="4.5" fill="var(--il-i)" stroke="var(--surface)" stroke-width="2"/></g></svg>`;
el.innerHTML = s;
const svg = el.firstChild, g = svg.querySelector('#ilCurB');
let kb = 0;
function show(k, cx, cy) {
const p = pts[k];
g.removeAttribute('display');
svg.querySelector('#ilXB').setAttribute('x1', x(k));
svg.querySelector('#ilXB').setAttribute('x2', x(k));
svg.querySelector('#ilC1').setAttribute('cx', x(k));
svg.querySelector('#ilC1').setAttribute('cy', y(p.balance));
svg.querySelector('#ilC2').setAttribute('cx', x(k));
svg.querySelector('#ilC2').setAttribute('cy', y(p.cumInterest));
const title = k === 0 ? '撥款當下' : `第 ${Math.ceil(k / 12)} 年第 ${((k - 1) % 12) + 1} 個月（第 ${k} 期）`;
showTip(`<b>${title}</b><div class="tr"><span>剩餘本金</span><span>${fmt(p.balance)} 元</span></div><div class="tr"><span>累積利息</span><span>${fmt(p.cumInterest)} 元</span></div>`, cx, cy);
}
function leave() { hideTip(); g.setAttribute('display', 'none'); }
svg.addEventListener('pointermove', e => {
const r = svg.getBoundingClientRect(), k = Math.round(((e.clientX - r.left - m.l) / pw) * M);
if (k >= 0 && k <= M) show(k, e.clientX, e.clientY); else leave();
});
svg.addEventListener('pointerleave', leave);
el.onkeydown = e => {
if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
e.preventDefault();
const jump = M > 36 ? 12 : 1;
kb = Math.min(M, Math.max(0, kb + (e.key === 'ArrowRight' ? jump : -jump)));
const r = svg.getBoundingClientRect();
show(kb, r.left + x(kb), r.top + y(pts[kb].balance));
};
el.onblur = leave;
}
function renderCharts(c) {
drawChartA(c);
drawChartB(c);
}
redrawInterestCharts = () => {
if (!curCalc) return;
renderCharts(curCalc);
renderStress();
};
function tableData() {
const c = curCalc, r = c.base.rows;
if (tblView === 'year') {
return {
head: ['年度', '當年度繳款', '償還本金', '支付利息', '年底本金餘額'],
rows: c.years.map(y => ({ a: '第 ' + y.year + ' 年', tag: y.grace ? '寬限' : '', v: [y.payment, y.principal, y.interest, y.balance] }))
};
}
return {
head: ['期數', '當期繳款', '償還本金', '支付利息', '期末本金餘額'],
rows: r.map(x => ({ a: '第 ' + x.m + ' 期', tag: x.grace ? '寬限' : '', v: [x.payment, x.principal, x.interest, x.balance] }))
};
}
function renderTable() {
if (!curCalc) return;
const t = tableData(), c = curCalc, b = c.base;
let h = `<caption class="il-sr">${tblView === 'year' ? '按年度彙總' : '逐月'}還款明細，單位：元</caption><thead><tr>` +
t.head.map(x => `<th scope="col">${x}</th>`).join('') + '</tr></thead><tbody>';
t.rows.forEach(r => {
h += `<tr><th scope="row" style="font-weight:500;text-align:left">${r.a}${r.tag ? `<span class="il-tag">${r.tag}</span>` : ''}</th>` +
r.v.map(v => `<td>${fmt(v)}</td>`).join('') + '</tr>';
});
h += `</tbody><tfoot><tr><td>合計</td><td>${fmt(b.totalPaid)}</td><td>${fmt(c.P)}</td><td>${fmt(b.totalInterest)}</td><td></td></tr></tfoot>`;
$('ilTbl').innerHTML = h;
}
function exportCsv() {
const t = tableData();
const lines = [t.head.join(',')].concat(
t.rows.map(r => [r.a + (r.tag ? '（' + r.tag + '）' : '')].concat(r.v.map(v => Math.round(v))).join(','))
);
const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
const a = document.createElement('a');
a.href = URL.createObjectURL(blob);
a.download = 'loan-schedule-' + (tblView === 'year' ? 'yearly' : 'monthly') + '.csv';
document.body.appendChild(a);
a.click();
a.remove();
setTimeout(() => URL.revokeObjectURL(a.href), 500);
notify('已匯出還款明細 CSV');
}
function renderPledge(c) {
const sec = $('il-pledge'), nav = $('ilNavPledge');
const coll = state.collateralWan * 10000, pl = E.pledge(coll, c.P);
const show = !!pl;
sec.hidden = !show;
nav.hidden = !show;
if (!show) return;
let h = '';
h += ledgerRow('擔保品市值', fmt(coll) + ' 元');
h += ledgerRow('借款金額', fmt(c.P) + ' 元', '借款成數 ' + trim(pl.ltv * 100, 1) + '%' + (pl.overLimit ? '，超過常見上限 6 成，需增加擔保品或降低借款' : '，在常見上限 6 成以內'));
h += ledgerRow('目前整戶維持率', trim(pl.ratio * 100, 1) + '%', '', 'big');
h += ledgerRow('追繳市值線（130%）', fmt(pl.callValue) + ' 元', pl.dropRoom > 0 ? '市值再跌 ' + trim(pl.dropRoom * 100, 1) + '% 就會到達' : '目前已低於追繳線');
if (state.method === 'interestOnly') h += ledgerRow('每月利息', fmt(c.base.firstAmortPayment) + ' 元');
$('ilPledgeLedger').innerHTML = h;
renderStress();
}
function renderStress() {
if (!curCalc) return;
const coll = state.collateralWan * 10000, pl = E.pledge(coll, curCalc.P);
if (!pl) return;
const d = +$('ilRgStress').value / 100, r = pl.ratioAfterDrop(d) * 100;
$('ilStressVal').textContent = Math.round(d * 100) + '%';
const st = $('ilStressStatus');
let cls = '', txt;
if (r < 130) {
cls = 'bad';
txt = '✖ 維持率 ' + trim(r, 1) + '%，已低於 130%。會收到追繳通知，須補錢或補股票，否則可能被強制處分。';
} else if (r < 160) {
cls = 'warn';
txt = '！ 維持率 ' + trim(r, 1) + '%，離追繳線很近。股價再下跌一點就會觸發追繳。';
} else {
txt = '✔ 維持率 ' + trim(r, 1) + '%，目前離追繳線還有緩衝（市值約 ' + fmt(coll * (1 - d)) + ' 元）。';
}
st.className = 'il-status ' + cls;
st.textContent = txt + '（分級僅為本頁提示，非券商標準）';
drawGauge(r);
}
function drawGauge(r) {
const el = $('ilGauge');
if (!el) return;
const W = el.clientWidth || 560, m = 14, lo = 100, hi = 300, pw = W - 2 * m;
const x = v => m + ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * pw;
let s = `<svg viewBox="0 0 ${W} 84" width="${W}" height="84">`;
s += `<rect x="${x(100)}" y="30" width="${x(130) - x(100) - 2}" height="18" rx="3" fill="var(--il-bad)" opacity=".88"/>`;
s += `<rect x="${x(130)}" y="30" width="${x(160) - x(130) - 2}" height="18" rx="3" fill="var(--il-warn)" opacity=".88"/>`;
s += `<rect x="${x(160)}" y="30" width="${x(300) - x(160)}" height="18" rx="3" fill="var(--il-ok)" opacity=".88"/>`;
[100, 130, 160, 200, 250, 300].forEach(t => {
s += `<text x="${x(t)}" y="68" text-anchor="${t === 100 ? 'start' : t === 300 ? 'end' : 'middle'}">${t}%</text>`;
});
const px = x(r), anchor = px > W - 70 ? 'end' : px < 70 ? 'start' : 'middle';
s += `<path d="M${px - 7} 18 L${px + 7} 18 L${px} 29 Z" fill="var(--text)"/>`;
s += `<text x="${px}" y="13" text-anchor="${anchor}" style="fill:var(--text);font-weight:700">${trim(r, 1)}%${r > hi ? '（超出量尺）' : ''}</text></svg>`;
el.innerHTML = s;
el.setAttribute('aria-label', '維持率量尺：目前 ' + trim(r, 1) + '%，追繳線 130%');
}
function renderCompare() {
const P = parseNum($('ilCmpP').value) * 10000, r = parseNum($('ilCmpR').value);
if (!(P > 0) || !(r >= 0)) {
$('ilCmpNote').textContent = '請輸入大於 0 的本金與不小於 0 的年利率。';
return;
}
const plans = [
{ n: '20 年，無寬限期', o: { years: 20, graceYears: 0 } },
{ n: '20 年，前 2 年寬限', o: { years: 20, graceYears: 2 } },
{ n: '30 年，無寬限期', o: { years: 30, graceYears: 0 } }
].map(p => {
p.s = E.schedule({ principal: P, annualRate: r, years: p.o.years, graceYears: p.o.graceYears, method: 'annuity' });
return p;
});
const mx = Math.max(...plans.map(p => p.s.totalInterest), 1);
let h = '<thead><tr><th scope="col">方案</th><th scope="col">每月應繳</th><th scope="col">全期總利息</th></tr></thead><tbody>';
plans.forEach(p => {
const pay = p.s.graceMonths > 0
? '前 2 年 ' + fmt(p.s.gracePayment) + ' → 之後 ' + fmt(p.s.firstAmortPayment)
: fmt(p.s.firstAmortPayment);
h += `<tr><th scope="row" style="font-weight:500;text-align:left">${p.n}</th><td>${pay} 元</td><td class="bar"><div class="bar-in"><i style="width:${Math.max(2, (p.s.totalInterest / mx) * 150)}px"></i><span>${fmt(p.s.totalInterest)} 元</span></div></td></tr>`;
});
$('ilCmpTbl').innerHTML = h + '</tbody>';
const A = plans[0].s, B = plans[1].s, C = plans[2].s;
$('ilCmpNote').innerHTML = `寬限期不是省利息，是把還本金往後延：方案二前 2 年每月少繳 <b>${fmt(A.firstAmortPayment - B.gracePayment)} 元</b>，全期卻多付 <b>${fmt(B.totalInterest - A.totalInterest)} 元</b>利息。拉長到 30 年則每月少繳 <b>${fmt(A.firstAmortPayment - C.firstAmortPayment)} 元</b>，利息多付 <b>${fmt(C.totalInterest - A.totalInterest)} 元</b>。`;
}
function caseExample(key) {
const p = D.presets[key], P = p.principalWan * 10000;
const s = E.schedule({ principal: P, annualRate: p.rate, years: p.years, graceYears: p.grace, method: p.method });
const a = E.apr(P, p.fee, s.rows);
if (key === 'mortgage') {
const ng = E.schedule({ principal: P, annualRate: p.rate, years: p.years, graceYears: 0, method: 'annuity' });
return `貸款 ${wan(p.principalWan)}元、年利率 ${p.rate}%、${p.years} 年。無寬限期，月付 <b>${fmt(ng.firstAmortPayment)} 元</b>；搭配 ${p.grace} 年寬限期，前 ${p.grace} 年每月只繳利息 <b>${fmt(s.gracePayment)} 元</b>，第 ${p.grace + 1} 年起升到 <b>${fmt(s.firstAmortPayment)} 元</b>，全期利息多出 ${fmt(s.totalInterest - ng.totalInterest)} 元。`;
}
if (key === 'car' || key === 'credit') {
return `貸款 ${wan(p.principalWan)}元、${p.years * 12} 期、年利率 ${p.rate}%：月付 <b>${fmt(s.firstAmortPayment)} 元</b>，總利息 ${fmt(s.totalInterest)} 元。加計 ${fmt(p.fee)} 元${key === 'car' ? '設定費' : '開辦費'}後，APR 約 <b>${trim(a, 2)}%</b>（名目 ${p.rate}%）。`;
}
if (key === 'consumer') {
const s15 = E.schedule({ principal: P, annualRate: 15, years: 1, graceYears: 0, method: 'annuity' });
return `${wan(p.principalWan)}元分 12 期、年利率 ${p.rate}%：月付 <b>${fmt(s.firstAmortPayment)} 元</b>，一年利息 ${fmt(s.totalInterest)} 元。若利率是 15% 上限，利息變成 ${fmt(s15.totalInterest)} 元；只繳最低應繳則更久、更貴。`;
}
const pl = E.pledge(p.collateralWan * 10000, P);
return `市值 ${wan(p.collateralWan)}元的股票，借 ${wan(p.principalWan)}元、年利率 ${p.rate}%：每月只繳利息 <b>${fmt(s.firstAmortPayment)} 元</b>。起始維持率 ${trim(pl.ratio * 100, 0)}%；市值跌到 ${fmt(pl.callValue / 10000)} 萬元（跌 ${trim(pl.dropRoom * 100, 0)}%）就會到達 130% 追繳線。`;
}
function renderCases() {
$('ilCaseList').innerHTML = D.cases.map((c, i) => {
const p = D.presets[c.key];
return `<details class="il-case" data-case-key="${c.key}"${i === 0 ? ' open' : ''}>
<summary>
<span class="nm">${c.name}</span>
<span data-l="擔保品">${c.collateral}</span>
<span data-l="常見年利率">${c.rate}</span>
<span data-l="常見期限">${c.term}</span>
</summary>
<div class="il-case-body">
<div><h3>計息結構</h3><p>${c.structure}</p></div>
${c.context ? `<p class="il-fine" style="margin:0">${c.context}</p>` : ''}
<div class="ex"><h3>實務案例（即時計算）</h3><p>${caseExample(c.key)}</p></div>
<div><h3>觀察重點</h3><ul>${c.watch.map(w => `<li>${w}</li>`).join('')}</ul></div>
<div><button type="button" class="pill-btn primary" data-load="${c.key}">把「${p.label}」條件帶入試算機</button></div>
</div>
</details>`;
}).join('');
$('ilCaseList').addEventListener('click', e => {
const b = e.target.closest('[data-load]');
if (!b) return;
applyPreset(b.dataset.load);
$('il-lab').scrollIntoView({ behavior: 'smooth', block: 'start' });
notify(`已載入「${D.presets[b.dataset.load].label}」預設條件`);
});
}
focusCaseByKey = key => {
switchView('interest');
requestAnimationFrame(() => {
const det = $('ilCaseList').querySelector(`[data-case-key="${key}"]`);
if (det) {
det.open = true;
det.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
});
};
let glCat = '全部';
function renderGlossary() {
const q = $('ilGlSearch').value.trim().toLowerCase();
const list = D.terms.filter(t => (glCat === '全部' || t[1] === glCat) && (!q || (t[0] + t[2]).toLowerCase().includes(q)));
const hl = s => {
const e = escapeHtml(s);
if (!q) return e;
const qe = escapeHtml(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
return e.replace(new RegExp('(' + qe + ')', 'ig'), '<mark>$1</mark>');
};
$('ilGlList').innerHTML = list.map(t => `<div><dt>${hl(t[0])}<small>${t[1]}</small></dt><dd>${hl(t[2])}</dd></div>`).join('');
$('ilGlCount').textContent = list.length ? `共 ${list.length} 個名詞` : '找不到符合的名詞。試試別的關鍵字，或按「全部」。';
}
function initGlossary() {
const cats = ['全部'].concat(D.termCats);
$('ilGlChips').innerHTML = cats.map(c => `<button type="button" aria-pressed="${c === glCat}">${c}</button>`).join('');
$('ilGlChips').addEventListener('click', e => {
const b = e.target.closest('button');
if (!b) return;
glCat = b.textContent;
$('ilGlChips').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
renderGlossary();
});
$('ilGlSearch').addEventListener('input', renderGlossary);
renderGlossary();
}
focusGlossaryTerm = termName => {
switchView('interest');
glCat = '全部';
$('ilGlChips').querySelectorAll('button').forEach((x, i) => x.setAttribute('aria-pressed', String(i === 0)));
$('ilGlSearch').value = termName;
renderGlossary();
requestAnimationFrame(() => {
$('il-glossary').scrollIntoView({ behavior: 'smooth', block: 'start' });
});
};
const wf = $('ilWaffle');
let wfHtml = '';
for (let i = 0; i < 100; i++) wfHtml += `<i style="--n:${i}"></i>`;
wf.innerHTML = wfHtml;
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
wf.classList.add('intro');
setTimeout(() => wf.classList.remove('intro'), 1600);
}
loadPreset('mortgage');
currentPreset = 'mortgage';
const hasLoanHash = parseHashParams();
if (hasLoanHash) {
currentPreset = null;
lastPreset = 'mortgage';
$('ilMoreOpts').open = state.fee > 0 || state.extra > 0 || state.collateralWan > 0;
}
Object.keys(FIELDS).forEach(k => {
const f = FIELDS[k], el = $(f.input);
el.addEventListener('input', () => onField(k, el.value));
el.addEventListener('blur', () => writeInputs());
if (f.slider) {
$(f.slider).addEventListener('input', e => {
const s = +e.target.value;
const v = k === 'principalWan' ? posToP(s) : s;
onField(k, String(v));
});
}
});
document.querySelectorAll('input[name="ilMethod"]').forEach(r => {
r.addEventListener('change', () => {
state.method = r.value;
currentPreset = null;
setMsg('');
writeInputs();
update();
});
});
$('ilPresetRow').addEventListener('click', e => {
const b = e.target.closest('button');
if (b) applyPreset(b.dataset.preset);
});
$('ilResetBtn').addEventListener('click', () => applyPreset(lastPreset));
$('ilShareBtn').addEventListener('click', shareLink);
$('ilForm').addEventListener('submit', e => e.preventDefault());
document.querySelectorAll('[data-il-jump]').forEach(btn => {
btn.addEventListener('click', () => {
const sec = $(btn.dataset.ilJump);
if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
});
writeInputs();
renderCases();
initGlossary();
['ilCmpP', 'ilCmpR'].forEach(id => $(id).addEventListener('input', renderCompare));
renderCompare();
$('ilViewYear').addEventListener('click', () => {
tblView = 'year';
$('ilViewYear').setAttribute('aria-pressed', 'true');
$('ilViewMonth').setAttribute('aria-pressed', 'false');
renderTable();
});
$('ilViewMonth').addEventListener('click', () => {
tblView = 'month';
$('ilViewYear').setAttribute('aria-pressed', 'false');
$('ilViewMonth').setAttribute('aria-pressed', 'true');
renderTable();
});
$('ilCsvBtn').addEventListener('click', exportCsv);
$('ilRgStress').addEventListener('input', renderStress);
update();
let rt;
window.addEventListener('resize', () => {
clearTimeout(rt);
rt = setTimeout(() => {
if (activeView === 'interest') redrawInterestCharts();
}, 120);
});
})();
const ALBUMS = [
{
title: '相簿連結 1',
desc: 'Wyc珍惜回憶 · 在 Google 相簿中查看',
url: 'https://photos.google.com/share/AF1QipNoMIJuMFxwymwXhs6IT0_N_ZlUlAAYOHAX3yB338iFITvgGDGp8ZYOVTFGZidrDA?key=MFJvNmkwTzBrdUcxUXNvUVctc21BcjNxMkRFRFFB',
cover: '/wyc-memories.jpg'
},
{
title: '相簿連結 2',
desc: '待填入 Google Photos 相簿連結與封面圖',
url: '',
cover: ''
},
{
title: '相簿連結 3',
desc: '待填入 Google Photos 相簿連結與封面圖',
url: '',
cover: ''
},
{
title: '相簿連結 4',
desc: '教會活動與義工服務',
url: 'https://photos.google.com/share/AF1QipPrUqIZ--MG4i4vTPwY5PVegavHsacXTEBPawq8H8PC3ba1vAfeQmZJ_leiXjmttg?key=bkM0eVRyUktIZk0wYXRNUHg2YmlIY3JnaFBmZ3ZB',
cover: '/church-service.png',
// Show only the illustration in the supplied 678 × 639 card.
coverViewBox: '11 39 631 394'
}
];
function renderAlbums() {
$('phAlbumGrid').innerHTML = ALBUMS.map((album, idx) => {
const coverHtml = album.coverViewBox
? `<svg width="100%" height="100%" viewBox="${album.coverViewBox}" role="img" aria-label="${escapeHtml(album.desc)}" style="background:#e1f5d4">
<svg width="631" height="394" x="11" y="39" overflow="hidden"><image href="${escapeHtml(album.cover)}" x="-11" y="-39" width="678" height="639"/></svg>
</svg>`
: album.cover
? `<img src="${escapeHtml(album.cover)}" alt="${escapeHtml(album.title)}" loading="lazy">`
: `<span class="ph-album-icon"><svg class="ico" viewBox="0 0 24 24"><path d="M4 6h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM8.5 10.5a1.5 1.5 0 1 0 0 .01M21 15l-5-5-6 6-3-3-4 4"/></svg></span><span style="font-size:12px;">相簿封面 ${idx + 1}</span>`;
const inner = `
<div class="ph-album-cover">${coverHtml}</div>
<div class="ph-album-head">
<h3 class="ph-album-title">${escapeHtml(album.title)}</h3>
<span class="ph-album-arrow">${album.url ? '開啟 ↗' : '預留'}</span>
</div>
<p class="ph-album-desc">${escapeHtml(album.desc)}</p>
`;
if (album.url) {
return `<a class="ph-album-card" href="${escapeHtml(album.url)}" target="_blank" rel="noopener">${inner}</a>`;
}
return `<button type="button" class="ph-album-card" data-album-idx="${idx}">${inner}</button>`;
}).join('');
$('phAlbumGrid').querySelectorAll('button[data-album-idx]').forEach(btn => {
btn.onclick = () => notify(`「${ALBUMS[Number(btn.dataset.albumIdx)].title}」尚未設定連結，之後提供網址即可直接開啟`);
});
}
const VIDEOS = {
featured: {
title: '由於 Facebook 和 Line 廣告都太多了，所以設立自己的免費網站',
subtitle: '主推精選影片（待填入 YouTube 影片 ID 即可直接嵌入播放）',
youtubeId: ''
},
items: [
{
title: '精選影片 1',
desc: '點擊上方播放器直接觀看，或前往 YouTube 開啟完整頁面。',
youtubeId: 'MHySJbIe_wo'
},
{
title: '精選影片 2',
desc: '點擊上方播放器直接觀看，或前往 YouTube 開啟完整頁面。',
youtubeId: 'H7UFmr7TGH0'
},
{
title: '精選影片 3',
desc: '點擊上方播放器直接觀看，或前往 YouTube 開啟完整頁面。',
youtubeId: 'fu5sbqyn7F8'
}
]
};
function renderVideoFrame(video, isMini = false) {
if (video.youtubeId) {
return `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.youtubeId)}" title="${escapeHtml(video.title)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
}
return `
<div class="yt-slot">
<span class="yt-play-badge ${isMini ? 'sm' : ''}">
<svg class="ico" viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/></svg>
</span>
<div class="yt-slot-title">${escapeHtml(video.title)}</div>
${!isMini && video.subtitle ? `<div class="yt-slot-sub">${escapeHtml(video.subtitle)}</div>` : ''}
</div>
`;
}
function renderVideos() {
$('ytFeatured').innerHTML = renderVideoFrame(VIDEOS.featured, false);
$('ytMiniGrid').innerHTML = VIDEOS.items.map(item => `
<article class="yt-mini-card">
<div class="yt-frame">${renderVideoFrame(item, true)}</div>
<div class="yt-mini-foot">
<h3 class="yt-mini-title">${escapeHtml(item.title)}</h3>
${item.youtubeId ? `<a class="yt-mini-link" href="https://youtu.be/${encodeURIComponent(item.youtubeId)}" target="_blank" rel="noopener">YouTube ↗</a>` : ''}
</div>
${item.desc ? `<p class="yt-mini-desc">${escapeHtml(item.desc)}</p>` : ''}
</article>
`).join('');
}
let gbCachedMessages = [];
(() => {
const isLocalFile = location.protocol === 'file:';
const form = $('gbForm');
const authorInput = $('gbAuthor');
const contentInput = $('gbContent');
const charCount = $('gbCharCount');
const errEl = $('gbErr');
const submitBtn = $('gbSubmitBtn');
const listEl = $('gbList');
const moreWrap = $('gbMoreWrap');
const moreBtn = $('gbMoreBtn');
const connBadge = $('gbConnBadge');
let selectedTopic = '一般交流';
let filterTopic = '';
let nextBefore = null;
let loadedOnce = false;
let loading = false;
if (isLocalFile) {
connBadge.textContent = '本機預覽模式（部署後連線 Cloudflare D1）';
} else {
connBadge.textContent = 'Cloudflare D1 雲端即時留言板';
}
function getLocalFallbackMessages() {
try {
const raw = JSON.parse(localStorage.getItem('mysite-local-gb') || 'null');
if (Array.isArray(raw) && raw.length) return raw;
} catch {}
return [
{
id: 1,
author: '阿揚',
topic: '一般交流',
content: '歡迎來到阿揚世界！這裡是全新改版的原生留言板，部署到 Cloudflare 後所有留言都會即時寫入 D1 資料庫。歡迎留下你的想法！',
is_admin: 1,
created_at: '2026-12-13 17:00'
}
];
}
function renderMessageCard(m) {
const author = m.author || '訪客';
const initial = Array.from(author.trim())[0] || '訪';
const isAdmin = Number(m.is_admin) === 1;
return `
<article class="gb-msg ${isAdmin ? 'admin' : ''}">
<div class="gb-msg-top">
<div class="gb-author-wrap">
<span class="gb-avatar" aria-hidden="true">${escapeHtml(initial)}</span>
<span class="gb-author">${escapeHtml(author)}</span>
${isAdmin ? '<span class="gb-admin-badge">站長</span>' : ''}
<span class="gb-topic-tag">${escapeHtml(m.topic || '一般交流')}</span>
</div>
<time class="gb-time">${escapeHtml(m.created_at || '')}</time>
</div>
<p class="gb-body">${escapeHtml(m.content || '')}</p>
</article>
`;
}
function renderList() {
if (!gbCachedMessages.length) {
listEl.innerHTML = `<div class="gb-empty">${filterTopic ? `目前「${escapeHtml(filterTopic)}」分類還沒有留言，搶先寫下第一則吧！` : '目前還沒有留言，搶先寫下第一則吧！'}</div>`;
return;
}
listEl.innerHTML = gbCachedMessages.map(renderMessageCard).join('');
}
async function loadMessages(append = false) {
if (loading) return;
loading = true;
if (!append) {
nextBefore = null;
if (!loadedOnce) listEl.innerHTML = '<div class="gb-empty">載入留言中…</div>';
} else {
moreBtn.disabled = true;
moreBtn.textContent = '載入中…';
}
try {
if (isLocalFile) {
const all = getLocalFallbackMessages().filter(m => !filterTopic || m.topic === filterTopic);
gbCachedMessages = all;
moreWrap.hidden = true;
loadedOnce = true;
renderList();
return;
}
const qs = new URLSearchParams();
if (filterTopic) qs.set('topic', filterTopic);
if (append && nextBefore) qs.set('before', String(nextBefore));
const res = await fetch('/api/messages' + (qs.toString() ? '?' + qs.toString() : ''), {
headers: { 'Accept': 'application/json' }
});
const data = await res.json();
if (!res.ok) throw new Error(data?.error || '讀取留言失敗');
const incoming = Array.isArray(data.messages) ? data.messages : [];
gbCachedMessages = append ? gbCachedMessages.concat(incoming) : incoming;
nextBefore = data.hasMore ? data.nextBefore : null;
moreWrap.hidden = !data.hasMore;
loadedOnce = true;
renderList();
} catch (e) {
if (!append) {
listEl.innerHTML = `<div class="gb-empty">暫時無法讀取留言：${escapeHtml(e.message || '請稍後再試')}</div>`;
} else {
notify(e.message || '載入更多留言失敗');
}
} finally {
loading = false;
moreBtn.disabled = false;
moreBtn.textContent = '載入更多留言';
}
}
ensureGuestbookLoaded = () => {
if (currentUser && currentUser.username && !authorInput.value.trim()) {
authorInput.value = currentUser.username;
}
if (!loadedOnce) loadMessages(false);
renderTurnstile('guestbook');
};
reloadGuestbook = () => loadMessages(false);
$('gbTopicPicks').addEventListener('click', e => {
const btn = e.target.closest('button[data-topic]');
if (!btn) return;
selectedTopic = btn.dataset.topic;
$('gbTopicPicks').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
});
$('gbFilterBar').addEventListener('click', e => {
const btn = e.target.closest('button[data-filter]');
if (!btn) return;
filterTopic = btn.dataset.filter;
$('gbFilterBar').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
loadMessages(false);
});
$('gbRefreshBtn').addEventListener('click', () => {
loadMessages(false);
notify('已重新整理留言列表');
});
moreBtn.addEventListener('click', () => loadMessages(true));
contentInput.addEventListener('input', () => {
charCount.textContent = `${contentInput.value.length} / 1000`;
if (errEl.textContent) errEl.textContent = '';
});
contentInput.addEventListener('keydown', e => {
if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
e.preventDefault();
form.requestSubmit();
}
});
form.addEventListener('submit', async e => {
e.preventDefault();
errEl.textContent = '';
const author = authorInput.value.trim() || (currentUser && currentUser.username ? currentUser.username : '訪客');
const content = contentInput.value.trim();
if (!content) {
errEl.textContent = '請輸入留言內容。';
contentInput.focus();
return;
}
if (author.length > 32) {
errEl.textContent = '稱呼請控制在 32 字以內。';
return;
}
if (!isLocalFile && !tsState.guestbook.token) {
errEl.textContent = '請先完成 Turnstile 安全驗證。';
return;
}
submitBtn.disabled = true;
try {
if (isLocalFile) {
const all = getLocalFallbackMessages();
const now = new Date();
const pad = n => String(n).padStart(2, '0');
const item = {
id: (all[0]?.id || 0) + 1,
author,
topic: selectedTopic,
content,
is_admin: 0,
created_at: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`
};
all.unshift(item);
try { localStorage.setItem('mysite-local-gb', JSON.stringify(all)); } catch {}
contentInput.value = '';
charCount.textContent = '0 / 1000';
loadMessages(false);
notify('已新增本機預覽留言');
return;
}
const res = await fetch('/api/messages', {
method: 'POST',
credentials: 'same-origin',
headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
body: JSON.stringify({
author,
topic: selectedTopic,
content,
turnstileToken: tsState.guestbook.token
})
});
const data = await res.json();
if (!res.ok) throw new Error(data?.error || '送出留言失敗');
contentInput.value = '';
charCount.textContent = '0 / 1000';
if (!filterTopic || filterTopic === selectedTopic) {
if (data.message) {
gbCachedMessages.unshift(data.message);
renderList();
} else {
await loadMessages(false);
}
} else {
filterTopic = '';
$('gbFilterBar').querySelectorAll('button').forEach((b, idx) => b.setAttribute('aria-pressed', String(idx === 0)));
await loadMessages(false);
}
notify('留言已送出！');
} catch (err) {
errEl.textContent = err.message || '送出留言時發生錯誤，請稍後再試。';
} finally {
if (!isLocalFile) resetTurnstile('guestbook');
submitBtn.disabled = false;
}
});
if (!isLocalFile) {
loadMessages(false);
}
})();

// ==================== MODULE 10: YTS API (CINEPICK) ====================
(() => {
  const genres = {
    Action: '動作', Adventure: '冒險', Animation: '動畫', Biography: '傳記',
    Comedy: '喜劇', Crime: '犯罪', Documentary: '紀錄片', Drama: '劇情',
    Family: '家庭', Fantasy: '奇幻', History: '歷史', Horror: '恐怖',
    Music: '音樂', Musical: '歌舞', Mystery: '懸疑', Romance: '愛情',
    'Sci-Fi': '科幻', Sport: '運動', Thriller: '驚悚', War: '戰爭', Western: '西部'
  };
  const translated = {
    '动作': '動作', '冒险': '冒險', '动画': '動畫', '传记': '傳記', '喜剧': '喜劇',
    '纪录片': '紀錄片', '剧情': '劇情', '奇幻': '奇幻', '历史': '歷史', '音乐': '音樂',
    '悬疑': '懸疑', '爱情': '愛情', '运动': '運動', '惊悚': '驚悚', '战争': '戰爭'
  };

  const genreSelect = $('ytsGenre');
  for (const [k, v] of Object.entries(genres)) {
    genreSelect.add(new Option(v, k));
  }

  const picks = [
    ['星際效應', 'Interstellar', 2014, 8.7, 169, ['Sci-Fi', 'Adventure', 'Drama'], 'interstellar_2014', '在地球逐漸失去生機之際，前飛行員庫柏告別女兒，穿越蟲洞，為人類尋找下一個家園。'],
    ['蜘蛛人：無家日', 'Spider-Man: No Way Home', 2021, 8.1, 148, ['Action', 'Adventure'], 'spider_man_no_way_home_2021', '彼得的身分曝光後，他向奇異博士求助。一場失控的咒語，讓不同宇宙的訪客闖進他的世界。'],
    ['大英雄天團', 'Big Hero 6', 2014, 7.8, 102, ['Animation', 'Adventure'], 'big_hero_6_2014', '少年發明家阿廣與醫療機器人杯麵攜手，召集好友追查一場神祕事故的真相。']
  ].map(([zh, title, year, rating, runtime, gList, slug, summary]) => ({
    zh, title, year, rating, runtime, genres: gList, slug, summary,
    medium_cover_image: 'https://yts.pw/assets/images/movies/' + slug + '/medium-cover.jpg'
  }));

  const grid = $('ytsGrid');
  const more = $('ytsMore');
  const statusBox = $('ytsStatus');
  const cache = new Map();
  let library = false;
  let query = '';
  let page = 0;
  let request = 0;
  let loadedOnce = false;
  let saved = [];
  let favLoaded = false;
  let favLoading = false;
  let favError = '';
  let activeDialogMovie = null;
  let activeDialogSaveBtn = null;

  const key = m => m.movie_key || ((m.title || '') + '|' + (m.year ?? ''));
  const types = m => (m.genres || []).map(g => genres[g] || translated[g] || g);
  const score = m => m.rating ? '★ ' + Number(m.rating).toFixed(1) : '尚無評分';

  function updateSavedCount() {
    $('ytsSavedCount').textContent = String(saved.length);
  }

  function addEl(parent, tag, value = '', cls = '') {
    const el = document.createElement(tag);
    el.textContent = value;
    el.className = cls;
    parent.append(el);
    return el;
  }

  function makeBookmarkSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'ico');
    svg.innerHTML = '<path d="M5 4q0-2 2-2h10q2 0 2 2v18l-7-5-7 5z"/>';
    return svg;
  }

  function renderMeta(el, m) {
    el.replaceChildren();
    addEl(el, 'span', score(m), 'yts-score');
    if (m.year) addEl(el, 'span', String(m.year));
    if (m.runtime) addEl(el, 'span', m.runtime + ' 分鐘');
    if (types(m).length) addEl(el, 'span', types(m).slice(0, 3).join('、'));
  }

  function refreshAllBookmarkButtons() {
    if ($('ytsDialog').open && activeDialogMovie && activeDialogSaveBtn) {
      bindBookmark(activeDialogSaveBtn, activeDialogMovie, 'yts-btn yts-dlg-save');
    }
  }

  async function loadFavoritesFromApi(force = false) {
    if (!currentUser) {
      saved = [];
      favLoaded = false;
      favLoading = false;
      favError = '';
      updateSavedCount();
      refreshAllBookmarkButtons();
      if (library) renderFavoritesPanel();
      return;
    }
    if (location.protocol === 'file:') {
      saved = [];
      favLoaded = true;
      favLoading = false;
      favError = '目前為本機靜態預覽模式，請透過 Cloudflare Workers 連線後讀取 D1 收藏資料庫。';
      updateSavedCount();
      refreshAllBookmarkButtons();
      if (library) renderFavoritesPanel();
      return;
    }
    if (!force && (favLoaded || favLoading)) {
      if (library) renderFavoritesPanel();
      return;
    }
    favLoading = true;
    favError = '';
    if (library) renderFavoritesPanel();
    try {
      const res = await fetch('/api/yts/favorites', {
        credentials: 'same-origin',
        headers: { 'Accept': 'application/json' }
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        saved = [];
        favLoaded = false;
        favError = data?.error || '請先登入帳號後再檢視電影收藏';
      } else if (!res.ok) {
        throw new Error(data?.error || '無法讀取電影收藏');
      } else {
        saved = Array.isArray(data.favorites) ? data.favorites : [];
        favLoaded = true;
      }
    } catch (err) {
      favError = err.message || '無法讀取電影收藏';
    } finally {
      favLoading = false;
      updateSavedCount();
      refreshAllBookmarkButtons();
      if (library) renderFavoritesPanel();
    }
  }

  async function addFavorite(m) {
    if (!currentUser) {
      if ($('ytsDialog').open) $('ytsDialog').close();
      notify('請先登入帳號後再加入收藏');
      openLoginModal();
      return false;
    }
    if (location.protocol === 'file:') {
      notify('目前為本機預覽模式，請於 Cloudflare Workers 連線後寫入資料庫');
      return false;
    }
    try {
      const res = await fetch('/api/yts/favorites', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          title: m.title,
          zh: m.zh || '',
          year: m.year ?? null,
          rating: m.rating ?? null,
          runtime: m.runtime ?? null,
          genres: Array.isArray(m.genres) ? m.genres : [],
          slug: m.slug || '',
          summary: m.summary || m.description_full || '',
          medium_cover_image: m.medium_cover_image || ''
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        if ($('ytsDialog').open) $('ytsDialog').close();
        notify(data?.error || '請先登入帳號後再加入收藏');
        openLoginModal();
        return false;
      }
      if (!res.ok || !data.favorite) {
        throw new Error(data?.error || '加入電影收藏失敗');
      }
      const k = key(data.favorite);
      saved = [data.favorite, ...saved.filter(x => key(x) !== k)];
      favLoaded = true;
      updateSavedCount();
      refreshAllBookmarkButtons();
      if (library) renderFavoritesPanel();
      notify(data.alreadySaved ? '此電影已在您的收藏清單中' : '已加入電影收藏');
      return true;
    } catch (err) {
      notify(err.message || '加入電影收藏失敗');
      return false;
    }
  }

  async function removeFavorite(fav) {
    if (!currentUser) {
      if ($('ytsDialog').open) $('ytsDialog').close();
      notify('請先登入帳號後再刪除收藏');
      openLoginModal();
      return false;
    }
    const target = saved.find(x => (fav.id && x.id === fav.id) || key(x) === key(fav));
    if (!target || !target.id) {
      await loadFavoritesFromApi(true);
      return false;
    }
    if (location.protocol === 'file:') {
      notify('目前為本機預覽模式，請於 Cloudflare Workers 連線後操作資料庫');
      return false;
    }
    try {
      const res = await fetch(`/api/yts/favorites/${target.id}`, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: { 'Accept': 'application/json' }
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        if ($('ytsDialog').open) $('ytsDialog').close();
        notify(data?.error || '請先登入帳號後再刪除收藏');
        openLoginModal();
        return false;
      }
      if (!res.ok) {
        throw new Error(data?.error || '刪除電影收藏失敗');
      }
      saved = saved.filter(x => x.id !== target.id);
      updateSavedCount();
      refreshAllBookmarkButtons();
      if (library) renderFavoritesPanel();
      notify(`已刪除收藏：「${target.zh || target.title}」`);
      return true;
    } catch (err) {
      notify(err.message || '刪除電影收藏失敗');
      return false;
    }
  }

  function bindBookmark(btn, m, baseClass) {
    const existing = currentUser ? saved.find(x => key(x) === key(m)) : null;
    const on = Boolean(existing);
    btn.textContent = on ? '已收藏' : '加入收藏';
    btn.className = baseClass + (on ? ' saved' : '');
    btn.setAttribute('aria-pressed', String(on));
    btn.prepend(makeBookmarkSvg());
    btn.onclick = async () => {
      if (!currentUser) {
        if ($('ytsDialog').open) $('ytsDialog').close();
        notify('請先登入帳號後再加入收藏');
        openLoginModal();
        return;
      }
      btn.disabled = true;
      try {
        if (existing) {
          await removeFavorite(existing);
        } else {
          await addFavorite(m);
        }
      } finally {
        btn.disabled = false;
      }
    };
  }

  function renderFavoritesPanel() {
    const body = $('ytsFavBody');
    const metaEl = $('ytsFavMeta');
    const refreshBtn = $('ytsFavRefreshBtn');
    refreshBtn.hidden = !currentUser;

    if (!currentUser) {
      metaEl.textContent = '請先登入帳號，即可檢視與管理您的個人電影收藏';
      body.innerHTML = `
        <div class="yts-fav-empty">
          <svg class="ico" viewBox="0 0 24 24" style="width:28px;height:28px;color:var(--gold);"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
          <h4>需要登入才能使用我的收藏</h4>
          <p>電影收藏清單已綁定個人帳號並儲存於 Cloudflare D1 資料庫，登入後可檢視收藏並刪除項目。</p>
          <button type="button" class="pill-btn primary" id="ytsFavLoginBtn">前往登入</button>
        </div>
      `;
      $('ytsFavLoginBtn').onclick = openLoginModal;
      return;
    }

    metaEl.textContent = `帳號：${currentUser.username} · 共 ${saved.length} 部電影（同步於 Cloudflare D1）`;

    if (favLoading) {
      body.innerHTML = '<div class="yts-fav-empty"><p style="margin:0;">載入我的收藏中…</p></div>';
      return;
    }

    if (favError) {
      body.innerHTML = `
        <div class="yts-fav-empty">
          <h4>無法讀取收藏清單</h4>
          <p>${escapeHtml(favError)}</p>
          <button type="button" class="pill-btn" id="ytsFavRetryBtn">重新載入</button>
        </div>
      `;
      $('ytsFavRetryBtn').onclick = () => loadFavoritesFromApi(true);
      return;
    }

    if (!saved.length) {
      body.innerHTML = `
        <div class="yts-fav-empty">
          <h4>目前尚未收藏任何電影</h4>
          <p>前往探索電影，開啟任一部電影詳情，點擊「加入收藏」即可儲存到此區域。</p>
          <button type="button" class="pill-btn primary" id="ytsFavExploreBtn">探索熱門電影</button>
        </div>
      `;
      $('ytsFavExploreBtn').onclick = () => reset(false);
      return;
    }

    const list = document.createElement('div');
    list.className = 'yts-fav-list';
    saved.forEach(m => {
      const cardEl = document.createElement('article');
      cardEl.className = 'yts-fav-item';

      const thumbBtn = addEl(cardEl, 'button', '', 'yts-fav-thumb');
      thumbBtn.type = 'button';
      thumbBtn.setAttribute('aria-label', `查看 ${m.zh || m.title} 詳情`);
      const img = addEl(thumbBtn, 'img');
      img.alt = m.zh || m.title;
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => { img.remove(); thumbBtn.textContent = '暫無海報'; };
      img.src = m.medium_cover_image || '';
      thumbBtn.onclick = () => showDetails(m);

      const info = addEl(cardEl, 'div', '', 'yts-fav-info');
      const titleEl = addEl(info, 'h4', m.zh || m.title, 'yts-fav-title');
      titleEl.onclick = () => showDetails(m);
      if (m.zh && m.title) addEl(info, 'div', m.title, 'yts-fav-orig');
      renderMeta(addEl(info, 'div', '', 'yts-meta'), m);
      addEl(info, 'p', m.summary || '目前沒有電影簡介。', 'yts-fav-summary');

      const foot = addEl(info, 'div', '', 'yts-fav-foot');
      addEl(foot, 'span', m.created_at ? `收藏於 ${m.created_at}` : '已儲存於雲端', 'yts-fav-time');
      const actions = addEl(foot, 'div', '', 'yts-fav-actions');

      const detailBtn = addEl(actions, 'button', '查看詳情', 'btn-sm');
      detailBtn.type = 'button';
      detailBtn.onclick = () => showDetails(m);

      const delBtn = addEl(actions, 'button', '刪除收藏', 'btn-sm danger');
      delBtn.type = 'button';
      delBtn.onclick = async () => {
        delBtn.disabled = true;
        delBtn.textContent = '刪除中…';
        const ok = await removeFavorite(m);
        if (!ok && delBtn.isConnected) {
          delBtn.disabled = false;
          delBtn.textContent = '刪除收藏';
        }
      };

      list.append(cardEl);
    });
    body.replaceChildren(list);
  }

  function showDetails(m) {
    activeDialogMovie = m;
    const box = $('ytsDetails');
    box.replaceChildren();
    const img = addEl(box, 'img');
    img.alt = m.zh || m.title;
    img.referrerPolicy = 'no-referrer';
    img.onerror = () => { img.hidden = true; };
    img.src = m.medium_cover_image || '';
    const col = addEl(box, 'div');
    addEl(col, 'h4', m.zh || m.title);
    if (m.zh) addEl(col, 'small', m.title, 'yts-details-orig');
    renderMeta(addEl(col, 'div', '', 'yts-meta'), m);
    addEl(col, 'p', m.summary || m.description_full || '目前沒有電影簡介。');
    const acts = addEl(col, 'div', '', 'yts-actions');
    const saveBtn = addEl(acts, 'button', '', 'yts-btn yts-dlg-save');
    saveBtn.type = 'button';
    activeDialogSaveBtn = saveBtn;
    bindBookmark(saveBtn, m, 'yts-btn yts-dlg-save');
    $('ytsDialog').showModal();
  }

  $('ytsCloseBtn').onclick = () => $('ytsDialog').close();
  $('ytsDialog').addEventListener('click', e => {
    if (e.target === $('ytsDialog')) $('ytsDialog').close();
  });

  updateSavedCount();

  function card(m) {
    const b = addEl(grid, 'button', '', 'yts-film');
    b.type = 'button';
    const poster = addEl(b, 'div', '', 'yts-poster');
    const img = addEl(poster, 'img');
    img.alt = '';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.onerror = () => { img.remove(); poster.prepend('暫無海報'); };
    img.src = m.medium_cover_image || '';
    if (m.rating) addEl(poster, 'span', score(m), 'yts-badge-score');
    addEl(b, 'b', m.zh || m.title);
    b.title = m.title;
    addEl(b, 'small', [m.year, ...types(m).slice(0, 2)].filter(Boolean).join(' · '));
    b.onclick = () => showDetails(m);
  }

  function syncTabUi() {
    $('ytsDiscoverArea').hidden = library;
    $('ytsFavSection').hidden = !library;
    $('ytsLibrary').classList.toggle('active', library);
    $('ytsLibrary').setAttribute('aria-selected', String(library));
    $('ytsDiscover').classList.toggle('active', !library);
    $('ytsDiscover').setAttribute('aria-selected', String(!library));
  }

  async function load(append = false) {
    syncTabUi();
    if (library) {
      renderFavoritesPanel();
      if (currentUser && !favLoaded && !favLoading) {
        loadFavoritesFromApi(false);
      }
      return;
    }

    const id = ++request;
    const genre = genreSelect.value;
    const sort = $('ytsSort').value;
    $('ytsFilters').hidden = false;
    $('ytsHeading').textContent = query
      ? '搜尋結果'
      : ({ download_count: '熱門電影', rating: '高分電影', date_added: '最新上架', year: '最新電影' })[sort];
    more.hidden = true;
    if (!append) {
      grid.replaceChildren();
      page = 0;
    }
    statusBox.textContent = '電影載入中…';

    const params = new URLSearchParams({ limit: '18', page: String(page + 1), sort_by: sort });
    if (query) params.set('query_term', query);
    if (genre) params.set('genre', genre);
    const url = 'https://movies-api.accel.li/api/v2/list_movies.json?' + params;
    try {
      let data = cache.get(url);
      if (!data) {
        const res = await fetch(url, {
          referrerPolicy: 'no-referrer',
          signal: AbortSignal.timeout(15000)
        });
        if (!res.ok) throw Error();
        const json = await res.json();
        if (json.status !== 'ok' || !json.data) throw Error();
        data = json.data;
        if (cache.size >= 32) cache.delete(cache.keys().next().value);
        cache.set(url, data);
      }
      if (id !== request) return;
      const movies = data.movies || [];
      movies.forEach(card);
      page++;
      loadedOnce = true;
      statusBox.textContent = grid.children.length ? '' : '找不到電影，請換個英文片名或調整篩選條件。';
      more.hidden = !movies.length || page * 18 >= data.movie_count;
      more.textContent = '載入更多';
    } catch {
      if (id !== request) return;
      statusBox.textContent = '無法取得電影資料，請檢查網路連線後重試。';
      more.hidden = false;
      more.textContent = '重新載入';
    }
  }

  more.onclick = () => load(true);
  genreSelect.onchange = $('ytsSort').onchange = () => load();

  function reset(favorites) {
    library = favorites;
    query = $('ytsSearchInput').value = genreSelect.value = '';
    $('ytsSort').selectedIndex = 0;
    load();
  }

  $('ytsDiscover').onclick = () => reset(false);
  $('ytsLibrary').onclick = () => reset(true);
  $('ytsFavBackBtn').onclick = () => reset(false);
  $('ytsFavRefreshBtn').onclick = () => loadFavoritesFromApi(true);
  $('ytsSearchForm').onsubmit = e => {
    e.preventDefault();
    library = false;
    query = $('ytsSearchInput').value.trim();
    load();
  };
  $('ytsSearchInput').oninput = e => {
    if (!e.target.value && query) {
      query = '';
      load();
    }
  };

  ensureYtsLoaded = () => {
    if (!loadedOnce && !library) load();
  };
  syncYtsFavoritesForAuth = (force = false) => {
    loadFavoritesFromApi(force);
  };
  openYtsDetail = m => {
    switchView('yts-api');
    showDetails(m);
  };
  getYtsSearchPool = () => {
    const seen = new Set();
    const out = [];
    [...picks, ...saved].forEach(m => {
      const k = key(m);
      if (!seen.has(k)) {
        seen.add(k);
        out.push(m);
      }
    });
    return out;
  };
})();

const papers = Array.from(document.querySelectorAll('.paper-card'), card => {
 const template = card.querySelector('template');
 const title = card.querySelector('h3').textContent;
 const sub = card.querySelector('b').textContent;
 const index = (title + sub + card.querySelector('p').textContent + template.content.textContent).replace(/\s/g, '').toLowerCase();
 function read() {
  $('paperLabel').textContent = title;
  $('paperText').replaceChildren(template.content.cloneNode(true));
  $('paperReader').showModal();
  $('paperText').scrollTop = 0;
 }
 card.querySelector('button').addEventListener('click', read);
 return {card, title, sub, read, index};
});
function filterPapers() {
 const q = $('paperQuery').value.replace(/\s/g, '').toLowerCase();
 let count = 0;
 for (const paper of papers) {
  paper.card.hidden = !paper.index.includes(q);
  if (!paper.card.hidden) count++;
 }
 $('paperCount').textContent = count + ' 篇';
 $('paperEmpty').hidden = count > 0;
}
$('paperQuery').addEventListener('input', filterPapers);
filterPapers();

const searchInput = $('globalSearch');
const searchBox = $('searchResults');
function runSearch(query) {
const q = query.trim().toLowerCase();
if (!q) {
searchBox.classList.remove('open');
return;
}
const hits = [];
getVisibleNavItems().concat(gameLinks).forEach(item => {
if (item.label.toLowerCase().includes(q) || (item.badge && item.badge.toLowerCase().includes(q))) {
hits.push({
title: item.label,
sub: '切換至站內模組',
tag: '導覽',
action: () => switchView(item.id)
});
}
});
papers.forEach(paper => {
 if (paper.index.includes(q.replace(/\s/g, ''))) {
  hits.push({title: paper.title, sub: paper.sub, tag: '研究報告',
   action: () => { switchView('research'); paper.read(); }});
 }
});
calEvents.forEach(ev => {
const matchDay = /^\d{4}-\d{2}-\d{2}$/.test(q) && ev.start<=q && q<=ev.end && !isNaN(Date.parse(q));
if (ev.title.toLowerCase().includes(q) || ev.start.includes(q) || ev.end.includes(q) || matchDay) {
hits.push({
title: ev.title,
sub: ev.start===ev.end ? ev.start+' '+calRange(ev) : calRange(ev),
tag: '行事曆',
action: () => { switchView('calendar'); selectCalDate(matchDay ? q : ev.start); }
});
}
});
VERSES.forEach(v => {
if (
(v.ref && v.ref.toLowerCase().includes(q)) ||
(v.text && v.text.toLowerCase().includes(q)) ||
(v.category && v.category.toLowerCase().includes(q))
) {
hits.push({
title: v.text,
sub: `${v.ref}${v.category ? ' · ' + v.category : ''}`,
tag: '每日經文',
action: () => {
randomOverrideVerse = v;
renderScripture();
switchView('home');
}
});
}
});
IL_DATA.cases.forEach(c => {
if (c.name.toLowerCase().includes(q) || c.collateral.toLowerCase().includes(q) || c.structure.toLowerCase().includes(q)) {
hits.push({
title: c.name,
sub: `${c.collateral} · ${c.rate}`,
tag: '利息計算',
action: () => focusCaseByKey(c.key)
});
}
});
IL_DATA.terms.forEach(t => {
if (t[0].toLowerCase().includes(q) || t[2].toLowerCase().includes(q)) {
hits.push({
title: t[0],
sub: t[2].slice(0, 38) + (t[2].length > 38 ? '…' : ''),
tag: '貸款名詞',
action: () => focusGlossaryTerm(t[0])
});
}
});
gbCachedMessages.forEach(m => {
if ((m.author && m.author.toLowerCase().includes(q)) || (m.content && m.content.toLowerCase().includes(q))) {
hits.push({
title: `${m.author || '訪客'}：${(m.content || '').slice(0, 28)}${(m.content || '').length > 28 ? '…' : ''}`,
sub: `${m.topic || '一般交流'} · ${m.created_at || ''}`,
tag: '留言區',
action: () => switchView('guestbook')
});
}
});
getYtsSearchPool().forEach(m => {
const titleText = `${m.zh || ''} ${m.title || ''} ${m.year || ''}`.toLowerCase();
if (titleText.includes(q)) {
hits.push({
title: m.zh || m.title,
sub: `${m.title}${m.year ? ' · ' + m.year : ''}`,
tag: 'YTS API',
action: () => openYtsDetail(m)
});
}
});
if (!hits.length) {
searchBox.innerHTML = `<div class="search-empty">找不到與「${escapeHtml(query)}」相關的項目</div>`;
} else {
searchBox.innerHTML = hits.slice(0, 8).map((h, i) => `
<button class="search-item" data-idx="${i}">
<div>
<div class="search-item-title">${escapeHtml(h.title)}</div>
<div class="search-item-sub">${escapeHtml(h.sub)}</div>
</div>
<span class="search-tag">${escapeHtml(h.tag)}</span>
</button>
`).join('');
searchBox.querySelectorAll('.search-item').forEach(btn => {
btn.onclick = () => {
hits[Number(btn.dataset.idx)].action();
searchBox.classList.remove('open');
searchInput.value = '';
};
});
}
searchBox.classList.add('open');
}
searchInput.addEventListener('input', e => runSearch(e.target.value));
searchInput.addEventListener('focus', e => { if (e.target.value.trim()) runSearch(e.target.value); });
document.addEventListener('click', e => {
if (!e.target.closest('.search-wrap')) searchBox.classList.remove('open');
});
(() => {
let adminUsers = [];
let adminVerses = [];
let versePage = 1;
const VERSE_PAGE_SIZE = 40;
let activeTab = 'users';

function setAdminTab(tab) {
activeTab = tab;
$('admTabUsers').setAttribute('aria-selected', String(tab === 'users'));
$('admTabMsgs').setAttribute('aria-selected', String(tab === 'messages'));
$('admTabVerses').setAttribute('aria-selected', String(tab === 'verses'));
$('admPanelUsers').hidden = tab !== 'users';
$('admPanelMsgs').hidden = tab !== 'messages';
$('admPanelVerses').hidden = tab !== 'verses';
if (tab === 'messages') loadAdminMessages();
if (tab === 'verses') loadAdminVerses();
}

async function loadAdminUsers() {
const tbody = $('admUsersBody');
try {
const res = await fetch('/api/admin/users', { credentials: 'same-origin', headers: { 'Accept': 'application/json' } });
const data = await res.json();
if (!res.ok) throw new Error(data?.error || '無法讀取帳號列表');
adminUsers = Array.isArray(data.users) ? data.users : [];
const st = data.stats || {};
$('admStatUsers').textContent = st.totalUsers ?? adminUsers.length;
$('admStatAdmins').textContent = st.adminCount ?? adminUsers.filter(u => u.role === 'admin').length;
$('admStatMsgs').textContent = st.messageCount ?? '-';
$('admStatSessions').textContent = st.activeSessionCount ?? '-';
if ($('admStatVerses')) $('admStatVerses').textContent = st.enabledVerseCount ?? '-';

if (!adminUsers.length) {
tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);">尚無帳號</td></tr>';
return;
}

tbody.innerHTML = adminUsers.map(u => {
const isSelf = currentUser && u.id === currentUser.id;
return `
<tr>
<td>${u.id}</td>
<td><strong>${escapeHtml(u.username)}</strong>${isSelf ? ' <span class="gb-topic-tag">目前登入</span>' : ''}</td>
<td><span class="role-badge ${u.role === 'admin' ? 'admin' : 'member'}">${escapeHtml(u.role)}</span></td>
<td>${escapeHtml(u.account_id || '-')}</td>
<td>${escapeHtml(u.note || '-')}</td>
<td>${escapeHtml(u.updated_at || '')}</td>
<td>
<div class="admin-actions">
<button type="button" class="btn-sm adm-edit-user" data-id="${u.id}">編輯</button>
${isSelf ? '' : `<button type="button" class="btn-sm danger adm-del-user" data-id="${u.id}">刪除</button>`}
</div>
</td>
</tr>
`;
}).join('');

tbody.querySelectorAll('.adm-edit-user').forEach(btn => {
btn.onclick = () => {
const u = adminUsers.find(x => x.id === Number(btn.dataset.id));
if (!u) return;
$('admEditId').value = String(u.id);
$('admEditUsername').value = u.username;
$('admEditRole').value = u.role || 'member';
$('admEditAccId').value = u.account_id || '';
$('admEditNote').value = u.note || '';
$('admEditPass').value = '';
$('admEditErr').textContent = '';
$('adminEditUserDialog').showModal();
};
});

tbody.querySelectorAll('.adm-del-user').forEach(btn => {
btn.onclick = async () => {
const u = adminUsers.find(x => x.id === Number(btn.dataset.id));
if (!u) return;
if (!confirm(`確定要刪除帳號「${u.username}」嗎？此動作無法復原。`)) return;
try {
const res = await fetch(`/api/admin/users/${u.id}`, { method: 'DELETE', credentials: 'same-origin' });
const data = await res.json();
if (!res.ok) throw new Error(data?.error || '刪除帳號失敗');
notify(`已刪除帳號 ${u.username}`);
loadAdminUsers();
} catch (err) {
notify(err.message || '刪除帳號失敗');
}
};
});
adminLoaded = true;
} catch (err) {
tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--danger);">${escapeHtml(err.message || '讀取失敗')}</td></tr>`;
}
}

async function loadAdminMessages() {
const tbody = $('admMsgsBody');
try {
const res = await fetch('/api/admin/messages', { credentials: 'same-origin', headers: { 'Accept': 'application/json' } });
const data = await res.json();
if (!res.ok) throw new Error(data?.error || '無法讀取留言列表');
const msgs = Array.isArray(data.messages) ? data.messages : [];
if (!msgs.length) {
tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);">目前尚無留言</td></tr>';
return;
}
tbody.innerHTML = msgs.map(m => {
const snippet = (m.content || '').slice(0, 48) + ((m.content || '').length > 48 ? '…' : '');
return `
<tr>
<td>${m.id}</td>
<td>${escapeHtml(m.author || '訪客')}${Number(m.is_admin) === 1 ? ' <span class="gb-admin-badge">站長</span>' : ''}</td>
<td><span class="gb-topic-tag">${escapeHtml(m.topic || '一般交流')}</span></td>
<td>${escapeHtml(snippet)}</td>
<td>${escapeHtml(m.created_at || '')}</td>
<td>
<div class="admin-actions">
<button type="button" class="btn-sm danger adm-del-msg" data-id="${m.id}">刪除</button>
</div>
</td>
</tr>
`;
}).join('');

tbody.querySelectorAll('.adm-del-msg').forEach(btn => {
btn.onclick = async () => {
const id = Number(btn.dataset.id);
if (!confirm(`確定要刪除留言 #${id} 嗎？`)) return;
try {
const res = await fetch(`/api/admin/messages/${id}`, { method: 'DELETE', credentials: 'same-origin' });
const data = await res.json();
if (!res.ok) throw new Error(data?.error || '刪除留言失敗');
notify(`已刪除留言 #${id}`);
loadAdminMessages();
loadAdminUsers();
reloadGuestbook();
} catch (err) {
notify(err.message || '刪除留言失敗');
}
};
});
} catch (err) {
tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--danger);">${escapeHtml(err.message || '讀取失敗')}</td></tr>`;
}
}

function getFilteredAdminVerses() {
const q = ($('admVerseSearch')?.value || '').trim().toLowerCase();
const cat = $('admVerseCatFilter')?.value || '';
const st = $('admVerseStatusFilter')?.value || 'all';
return adminVerses.filter(v => {
if (cat && v.category !== cat) return false;
if (st === '1' && Number(v.enabled) !== 1) return false;
if (st === '0' && Number(v.enabled) !== 0) return false;
if (q) {
const hay = `${v.ref || ''} ${v.text || ''} ${v.pinned_date || ''} ${v.category || ''}`.toLowerCase();
if (!hay.includes(q)) return false;
}
return true;
});
}

function renderAdminVersesTable() {
const tbody = $('admVersesBody');
const filtered = getFilteredAdminVerses();
const totalPages = Math.max(1, Math.ceil(filtered.length / VERSE_PAGE_SIZE));
if (versePage > totalPages) versePage = totalPages;
if (versePage < 1) versePage = 1;
const start = (versePage - 1) * VERSE_PAGE_SIZE;
const pageItems = filtered.slice(start, start + VERSE_PAGE_SIZE);

$('admVerseCount').textContent = `共 ${filtered.length} / ${adminVerses.length} 節`;
$('admVersePageInfo').textContent = `第 ${versePage} / ${totalPages} 頁`;
$('admVersePrevBtn').disabled = versePage <= 1;
$('admVerseNextBtn').disabled = versePage >= totalPages;

if (!pageItems.length) {
tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);">沒有符合條件的經文</td></tr>';
return;
}

tbody.innerHTML = pageItems.map(v => {
const isOn = Number(v.enabled) === 1;
const snippet = (v.text || '').slice(0, 42) + ((v.text || '').length > 42 ? '…' : '');
return `
<tr>
<td>${v.id}</td>
<td><strong>${escapeHtml(v.ref)}</strong></td>
<td><span class="gb-topic-tag">${escapeHtml(v.category || '平安安慰')}</span></td>
<td>${escapeHtml(snippet)}</td>
<td>${escapeHtml(v.pinned_date || '-')}</td>
<td><span class="verse-status-badge ${isOn ? 'on' : 'off'}">${isOn ? '啟用' : '停用'}</span></td>
<td>
<div class="admin-actions">
<button type="button" class="btn-sm adm-edit-verse" data-id="${v.id}">編輯</button>
<button type="button" class="btn-sm danger adm-del-verse" data-id="${v.id}">刪除</button>
</div>
</td>
</tr>
`;
}).join('');

tbody.querySelectorAll('.adm-edit-verse').forEach(btn => {
btn.onclick = () => {
const v = adminVerses.find(x => x.id === Number(btn.dataset.id));
if (!v) return;
$('admEditVerseId').value = String(v.id);
$('admEditVerseRef').value = v.ref || '';
$('admEditVerseCat').value = v.category || '平安安慰';
$('admEditVersePinned').value = v.pinned_date || '';
$('admEditVerseEnabled').value = Number(v.enabled) === 1 ? '1' : '0';
$('admEditVerseText').value = v.text || '';
$('admEditVerseErr').textContent = '';
$('adminEditVerseDialog').showModal();
};
});

tbody.querySelectorAll('.adm-del-verse').forEach(btn => {
btn.onclick = async () => {
const v = adminVerses.find(x => x.id === Number(btn.dataset.id));
if (!v) return;
if (!confirm(`確定要刪除經文「${v.ref}」嗎？此動作無法復原。`)) return;
try {
const res = await fetch(`/api/admin/verses/${v.id}`, { method: 'DELETE', credentials: 'same-origin' });
const data = await res.json();
if (!res.ok) throw new Error(data?.error || '刪除經文失敗');
notify(`已刪除經文 ${v.ref}`);
await loadAdminVerses();
loadAdminUsers();
reloadVerses();
} catch (err) {
notify(err.message || '刪除經文失敗');
}
};
});
}

async function loadAdminVerses() {
const tbody = $('admVersesBody');
try {
const res = await fetch('/api/admin/verses', { credentials: 'same-origin', headers: { 'Accept': 'application/json' } });
const data = await res.json();
if (!res.ok) throw new Error(data?.error || '無法讀取經文列表');
adminVerses = Array.isArray(data.verses) ? data.verses : [];
renderAdminVersesTable();
} catch (err) {
tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--danger);">${escapeHtml(err.message || '讀取失敗')}</td></tr>`;
}
}

ensureAdminLoaded = () => {
if (!currentUser || currentUser.role !== 'admin') return;
loadAdminUsers();
if (activeTab === 'messages') loadAdminMessages();
if (activeTab === 'verses') loadAdminVerses();
};

$('admTabUsers').addEventListener('click', () => setAdminTab('users'));
$('admTabMsgs').addEventListener('click', () => setAdminTab('messages'));
$('admTabVerses').addEventListener('click', () => setAdminTab('verses'));
$('adminRefreshBtn').addEventListener('click', () => {
loadAdminUsers();
if (activeTab === 'messages') loadAdminMessages();
if (activeTab === 'verses') loadAdminVerses();
notify('已重新整理管理資料');
});
$('admVerseSearch').addEventListener('input', () => { versePage = 1; renderAdminVersesTable(); });
$('admVerseCatFilter').addEventListener('change', () => { versePage = 1; renderAdminVersesTable(); });
$('admVerseStatusFilter').addEventListener('change', () => { versePage = 1; renderAdminVersesTable(); });
$('admVersePrevBtn').addEventListener('click', () => { if (versePage > 1) { versePage -= 1; renderAdminVersesTable(); } });
$('admVerseNextBtn').addEventListener('click', () => { versePage += 1; renderAdminVersesTable(); });

$('admCreateVerseForm').addEventListener('submit', async e => {
e.preventDefault();
const errEl = $('admCreateVerseErr');
const btn = $('admCreateVerseBtn');
errEl.textContent = '';
const ref = $('admNewVerseRef').value.trim();
const category = $('admNewVerseCat').value;
const pinned_date = $('admNewVersePinned').value.trim();
const enabled = Number($('admNewVerseEnabled').value);
const text = $('admNewVerseText').value.trim();
btn.disabled = true;
try {
const res = await fetch('/api/admin/verses', {
method: 'POST',
credentials: 'same-origin',
headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
body: JSON.stringify({ ref, category, pinned_date, enabled, text })
});
const data = await res.json();
if (!res.ok) throw new Error(data?.error || '新增經文失敗');
$('admCreateVerseForm').reset();
notify(`已新增經文 ${ref}`);
versePage = 1;
await loadAdminVerses();
loadAdminUsers();
reloadVerses();
} catch (err) {
errEl.textContent = err.message || '新增經文失敗';
} finally {
btn.disabled = false;
}
});

$('closeAdmEditVerseBtn').onclick = () => $('adminEditVerseDialog').close();
$('cancelAdmEditVerseBtn').onclick = () => $('adminEditVerseDialog').close();
$('admEditVerseForm').addEventListener('submit', async e => {
e.preventDefault();
const errEl = $('admEditVerseErr');
const btn = $('admEditVerseSubmitBtn');
errEl.textContent = '';
const id = Number($('admEditVerseId').value);
const ref = $('admEditVerseRef').value.trim();
const category = $('admEditVerseCat').value;
const pinned_date = $('admEditVersePinned').value.trim();
const enabled = Number($('admEditVerseEnabled').value);
const text = $('admEditVerseText').value.trim();
btn.disabled = true;
try {
const res = await fetch(`/api/admin/verses/${id}`, {
method: 'PUT',
credentials: 'same-origin',
headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
body: JSON.stringify({ ref, category, pinned_date, enabled, text })
});
const data = await res.json();
if (!res.ok) throw new Error(data?.error || '更新經文失敗');
$('adminEditVerseDialog').close();
notify('已儲存經文變更');
await loadAdminVerses();
loadAdminUsers();
reloadVerses();
} catch (err) {
errEl.textContent = err.message || '更新經文失敗';
} finally {
btn.disabled = false;
}
});

$('admCreateUserForm').addEventListener('submit', async e => {
e.preventDefault();
const errEl = $('admCreateErr');
const btn = $('admCreateSubmitBtn');
errEl.textContent = '';
const username = $('admNewUser').value.trim();
const password = $('admNewPass').value;
const role = $('admNewRole').value;
const account_id = $('admNewAccId').value.trim();
const note = $('admNewNote').value.trim();
btn.disabled = true;
try {
const res = await fetch('/api/admin/users', {
method: 'POST',
credentials: 'same-origin',
headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
body: JSON.stringify({ username, password, role, account_id, note })
});
const data = await res.json();
if (!res.ok) throw new Error(data?.error || '新增帳號失敗');
$('admCreateUserForm').reset();
notify(`已新增帳號 ${username}`);
loadAdminUsers();
} catch (err) {
errEl.textContent = err.message || '新增帳號失敗';
} finally {
btn.disabled = false;
}
});

$('closeAdmEditBtn').onclick = () => $('adminEditUserDialog').close();
$('cancelAdmEditBtn').onclick = () => $('adminEditUserDialog').close();
$('admEditUserForm').addEventListener('submit', async e => {
e.preventDefault();
const errEl = $('admEditErr');
const btn = $('admEditSubmitBtn');
errEl.textContent = '';
const id = Number($('admEditId').value);
const role = $('admEditRole').value;
const account_id = $('admEditAccId').value.trim();
const note = $('admEditNote').value.trim();
const password = $('admEditPass').value;
btn.disabled = true;
try {
const res = await fetch(`/api/admin/users/${id}`, {
method: 'PUT',
credentials: 'same-origin',
headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
body: JSON.stringify({ role, account_id, note, password })
});
const data = await res.json();
if (!res.ok) throw new Error(data?.error || '更新帳號失敗');
$('adminEditUserDialog').close();
notify('已儲存帳號變更');
loadAdminUsers();
} catch (err) {
errEl.textContent = err.message || '更新帳號失敗';
} finally {
btn.disabled = false;
}
});
})();

async function initAuthAndRoute() {
if (location.protocol !== 'file:') {
try {
const res = await fetch('/api/auth/me', { credentials: 'same-origin', headers: { 'Accept': 'application/json' } });
if (res.ok) {
const data = await res.json();
currentUser = data.user || null;
if (data.turnstileSitekey) turnstileSitekey = data.turnstileSitekey;
if (data.mediaAvailable === false) {
  $('mediaActions').hidden = true;
  $('mediaOffline').hidden = false;
}
}
} catch {}
}
renderAuth();
renderNav();
syncCalendarForAuth(true);
syncYtsFavoritesForAuth(true);
syncVerseFavoritesForAuth(true);
if (location.pathname === '/media') document.title = '影音下載｜阿揚世界';
const rawHash = location.pathname === '/media' ? 'media' : location.hash.replace('#', '');
if (rawHash.startsWith('p=') || rawHash.startsWith('interest&')) {
switchView('interest', true);
} else if (getVisibleNavItems().concat(gameLinks).some(n => n.id === rawHash)) {
switchView(rawHash);
} else if (rawHash === 'admin') {
switchView('home');
}
}

renderNav();
renderAuth();
applyTheme();
renderScripture();
renderAlbums();
renderVideos();
updateCalStorageHint();
selectCalDate(todayKey);
loadVersesFromApi();
initAuthAndRoute();

function initGuide() {
  const toggle = $('guideToggle'), panel = $('guidePanel'), input = $('guideInput');
  const topics = [
    [/經文|首頁|聖經/, 'home', '哪裡可以看每日經文？', '首頁每天都有一節經文。想多讀一節，點「隨機換一節」就可以了。'],
    [/留言|意見|建議/, 'guestbook', '我想留言給站長', '到留言區選擇主題，寫下想說的話，稱呼可留空。完成驗證後，點「送出留言」。請勿公開個資。'],
    [/唬爛|化裝舞會|化妝舞會|bcard/i, 'bcard', '', '到「唬爛王」看玩法，按上方「進入遊戲」即可另開分頁遊玩。'],
    [/海島飛行|海島|穿環|金環|skyloop|3D飛行/i, 'skyloop', '海島飛行怎麼玩？', '跟著箭頭飛過 12 道金環。方向鍵或拖曳調整方向，按住空白鍵或雙指按住加速。'],
    [/遊戲集合|有什麼.*遊戲|有哪些.*遊戲|^遊戲$|^玩$/i, 'games', '有什麼小遊戲可以玩？', '遊戲集合裡有唬爛王、海島飛行和月光郵差。點卡片進入遊戲，或展開卡片下方的玩法說明。'],
    [/月光郵差|moonpost/i, 'moonpost', '', '「月光郵差」限時 60 秒，拖曳或用方向鍵收信，衝刺可撞破浮雷。'],
    [/行事曆|行程|日曆/, 'calendar', '怎麼新增行程？', '先登入，再到行事曆選取日期，填寫行程並儲存。只有你能看到自己的行程。'],
    [/電影|片單|yts/i, 'yts-api', '', '到 YTS API 搜尋片名，點電影海報查看詳情。登入後可以收藏電影。'],
    [/利息|貸款|房貸/, 'interest', '', '在「利息計算」選擇貸款類型，輸入金額、利率與期限，就能查看還款明細。'],
    [/影片|youtube/i, 'youtube', '', '到「影片分享」選一支精選影片來看。'],
    [/照片|相簿/, 'photos', '', '「照片分享」裡有相簿列表，照片還在整理中。'],
    [/研究|文章/, 'research', '', '在個人研究可搜尋報告、閱讀全文，也可前往 Blogger 查詢原文。'],
    [/小羊/, null, '', '點右下角的「問小羊」就能詢問網站操作。'],
    [/登入|帳號|密碼|註冊|會員/, 'login', '', '按右上角「登入」並完成驗證。開通帳號或重設密碼請洽站長，請勿在聊天或留言區提供密碼。'],
    [/深色|淺色|主題|夜間/, null, '', '點右上角的月亮或太陽按鈕，就能切換深色和淺色模式。']
  ];
  function show(open) {
    panel.hidden = !open;
    toggle.hidden = open;
    if (open && !local) ensureGuidePass();
    toggle.setAttribute('aria-expanded', String(open));
    (open ? $('guideClose') : toggle).focus({preventScroll:true});
  }
  toggle.onclick = () => show(true);
  $('guideClose').onclick = () => show(false);
  panel.onkeydown = e => {
    if (e.key === 'Escape' && !e.isComposing) show(false);
  };
  function message(value, mine) {
    const el = document.createElement('div');
    el.className = mine ? 'guide-msg mine' : 'guide-msg';
    el.textContent = value;
    $('guideLog').append(el);
    return el;
  }
  const local = location.protocol === 'file:';
  let verification, passUntil = 0;
  async function exchangePass(token) {
    const res = await fetch('/api/guide/pass', {
      method:'POST', credentials:'same-origin', signal:AbortSignal.timeout(13000),
      headers:{'Content-Type':'application/json'}, body:JSON.stringify({token})
    });
    if (!token && res.status === 403) return false;
    if (!res.ok) throw new Error('verification');
    const {expires} = await res.json();
    passUntil = expires - 2000;
    return true;
  }
  async function verifyVisitor() {
    const box = $('guideVerify'), status = $('guideStatus');
    let widget, timer, poll;
    try {
      if (await exchangePass()) return true;
      box.hidden = false;
      status.textContent = '正在進行安全驗證…';
      const token = await new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), 45000);
        function mount() {
          if (!window.turnstile?.render) return;
          clearInterval(poll);
          try {
            widget = window.turnstile.render('#guideTurnstile', {
              sitekey:turnstileSitekey, action:'guide', appearance:'interaction-only',
              theme:'auto', size:panel.clientWidth < 316 ? 'compact' : 'normal',
              callback:resolve, 'error-callback':() => { reject(new Error('challenge')); return true; },
              'before-interactive-callback':() => { status.textContent = '請完成下方驗證，再繼續聊天。'; }
            });
          } catch (err) { reject(err); }
        }
        poll = setInterval(mount, 200);
        mount();
      });
      return await exchangePass(token);
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
      clearInterval(poll);
      box.hidden = true;
      if (widget != null) window.turnstile.remove(widget);
    }
  }
  function ensureGuidePass() {
    if (passUntil > Date.now()) return Promise.resolve(true);
    if (!verification) verification = verifyVisitor().finally(() => { verification = null; });
    return verification;
  }
  if (local) $('guideNotice').textContent = '本機檔案模式 · 僅提供預設回答';
  const history = [];
  let pending;
  function setBusy(busy) {
    panel.querySelectorAll('#guideTopics button, #guideForm button').forEach(b => b.disabled = busy);
  }
  resetGuide = () => {
    pending?.abort();
    pending = null;
    history.length = 0;
    $('guideLog').replaceChildren();
    input.value = '';
    setBusy(false);
  };
  $('guideClear').onclick = resetGuide;
  function addDestination(reply, page) {
    const login = page === 'login' && !currentUser;
    const target = NAV_ITEMS.concat(gameLinks).find(item => item.id === page);
    if (login || target) {
      const link = document.createElement('button');
      link.textContent = login ? '前往登入 →' : '前往' + target.label + ' →';
      link.onclick = () => {
        show(false);
        if (login) openLoginModal();
        else {
          switchView(target.id);
          if (activeView !== 'games') window.scrollTo(0, 0);
        }
      };
      reply.append(link);
    }
  }
  async function ask(value) {
    if (!value || pending) return;
    const controller = pending = new AbortController();
    let timeout;
    setBusy(true);
    message(value, true);
    const reply = message('小羊正在想…');
    $('guideScroll').scrollTop = $('guideScroll').scrollHeight;
    let reason = 'Gemini 暫時無法連線';
    try {
      if (local) throw new Error('offline');
      const send = () => fetch('/api/guide', {
        method: 'POST', credentials: 'same-origin', signal: controller.signal,
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({question:value, page:activeView, history})
      });
      let res;
      for (let attempt = 0; attempt < 2; attempt++) {
        reason = '驗證未完成，請稍後再試';
        if (!await ensureGuidePass() || controller.signal.aborted) throw new Error('verification');
        reason = 'Gemini 暫時無法連線';
        timeout = setTimeout(() => controller.abort(), 20000);
        res = await send();
        if (res.status !== 403) break;
        clearTimeout(timeout);
        passUntil = 0;
        reason = '驗證已失效，請重新開啟小羊';
      }
      if (res.status === 429) {
        reason = (await res.json()).code === 'daily'
          ? '今日 AI 額度已用完，台灣時間午夜重置' : '提問較頻繁，請稍後再試';
      }
      if (!res.ok) throw new Error('unavailable');
      const {answer, page} = await res.json();
      if (pending !== controller) return;
      if (typeof answer !== 'string' || !answer.trim()) throw new Error('empty');
      reply.textContent = answer;
      addDestination(reply, page);
      history.push({question:value, answer});
      if (history.length > 3) history.shift();
    } catch {
      if (pending !== controller) return;
      const topic = topics.find(([pattern]) => pattern.test(value));
      reply.textContent = topic ? topic[3] : '請試試上面的常見問題，或在頂部搜尋框輸入功能名稱。';
      addDestination(reply, topic?.[1]);
      const note = document.createElement('small');
      note.textContent = local ? '預設回答' : reason + ' · 預設回答';
      reply.append(note);
    } finally {
      clearTimeout(timeout);
      if (pending === controller) {
        pending = null;
        setBusy(false);
        $('guideScroll').scrollTop = $('guideScroll').scrollHeight;
      }
    }
  }
  for (const [, , question] of topics) {
    if (!question) continue;
    const option = document.createElement('button');
    option.textContent = question;
    option.onclick = () => ask(question);
    $('guideTopics').append(option);
  }
  $('guideForm').onsubmit = e => {
    e.preventDefault();
    if (pending) return;
    ask(input.value.trim());
    input.value = '';
  };
}
initGuide();
})();
