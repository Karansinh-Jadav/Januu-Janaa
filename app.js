const $ = s => document.querySelector(s);
let peer, conn, local, isHost = false, myTurn = false, card = [], called = new Set(), over = false;
const show = id => document.querySelectorAll('.s').forEach(e => e.classList.toggle('on', e.id == id));
const rnd = () => [...Array(6)].map(() => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random() * 32 | 0]).join('');
async function mic() { local = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }) }
function tm() { const t = local.getAudioTracks()[0]; t.enabled = !t.enabled; $('#mic').textContent = t.enabled ? 'Mic on' : 'Mic off' }
function ts() { const a = $('#aud'); a.muted = !a.muted; $('#spk').textContent = a.muted ? 'Speaker off' : 'Speaker on' }
function end() { if (local) local.getTracks().forEach(t => t.stop()); if (peer) peer.destroy(); location.reload() }
function cut() { tx({ t: 'bye' }); setTimeout(end, 300) }
function gotCall(c) { c.on('stream', s => { $('#aud').srcObject = s }) }
async function host() {
    isHost = true; await mic(); const id = rnd(); peer = new Peer('bingo' + id);
    peer.on('open', () => { $('#code').textContent = id; show('wait') });
    peer.on('connection', c => { conn = c; wire() });
    peer.on('call', c => { c.answer(local); gotCall(c) });
    peer.on('error', e => alert(e.type));
}
async function join() {
    const id = $('#j').value.trim().toUpperCase(); if (id.length < 6) return;
    await mic(); peer = new Peer();
    peer.on('open', () => { conn = peer.connect('bingo' + id, { reliable: true }); wire(); gotCall(peer.call('bingo' + id, local)) });
    peer.on('error', e => alert(e.type));
}
function wire() { conn.on('open', () => { show('game'); newGame(0) }); conn.on('data', handle); conn.on('close', () => log('Partner left.')) }
const tx = o => conn && conn.open && conn.send(o);
function log(t, me) { const d = document.createElement('div'); d.textContent = t; if (me) d.className = 'me'; $('#log').appendChild(d); $('#log').scrollTop = 1e9 }
function send() { const t = $('#msg').value.trim(); if (!t) return; tx({ t: 'chat', text: t }); log('Me: ' + t, 1); $('#msg').value = '' }
function deal() { card = [...Array(25).keys()].map(i => i + 1).sort(() => Math.random() - .5); called = new Set(); over = false; myTurn = isHost; render() }
function newGame(tell) { deal(); if (tell) tx({ t: 'reset' }) }

// every possible line, as [type, index]
const ALL = [];
for (let i = 0; i < 5; i++) { ALL.push({ k: 'r', i, cells: [0, 1, 2, 3, 4].map(c => i * 5 + c), l: [3, 10 + i * 20, 97, 10 + i * 20] }); }
for (let i = 0; i < 5; i++) { ALL.push({ k: 'c', i, cells: [0, 1, 2, 3, 4].map(r => r * 5 + i), l: [10 + i * 20, 3, 10 + i * 20, 97] }); }
ALL.push({ k: 'd', i: 0, cells: [0, 6, 12, 18, 24], l: [4, 4, 96, 96] });
ALL.push({ k: 'd', i: 1, cells: [4, 8, 12, 16, 20], l: [96, 4, 4, 96] });
const done = () => ALL.filter(L => L.cells.every(i => called.has(card[i])));
const lines = () => done().length;

function render() {
    $('#grid').innerHTML = '';
    card.forEach(n => { const c = document.createElement('div'); c.className = 'c' + (called.has(n) ? ' m' : ''); c.textContent = n; c.onclick = () => pick(n); $('#grid').appendChild(c) });
    const D = done(), L = Math.min(D.length, 5);
    $('#strike').innerHTML = D.map(x => `<line x1="${x.l[0]}" y1="${x.l[1]}" x2="${x.l[2]}" y2="${x.l[3]}"/>`).join('');
    $('#lines').innerHTML = 'BINGO'.split('').map((ch, i) => `<span style="opacity:${i < L ? 1 : .25}">${ch}</span>`).join('');
    if (!over) $('#st').textContent = myTurn ? 'Your turn: tap a number' : "Partner's turn..."
}
function pick(n) { if (over || !myTurn || called.has(n)) return; tx({ t: 'call', n }); apply(n, true) }
function apply(n, mine) {
    called.add(n); myTurn = !mine; if (navigator.vibrate) navigator.vibrate(30); log((mine ? 'You' : 'Partner') + ' called ' + n); render();
    if (lines() >= 5 && !over) { over = true; tx({ t: 'win' }); $('#st').textContent = 'BINGO! You win!' }
}
function handle(m) {
    if (m.t == 'chat') log('Partner: ' + m.text); else if (m.t == 'call') apply(m.n, false);
    else if (m.t == 'reset') { deal(); log('New game started.') }
    else if (m.t == 'bye') end();
    else if (m.t == 'win' && !over) { over = true; $('#st').textContent = 'Partner got BINGO. You lose!' }
}