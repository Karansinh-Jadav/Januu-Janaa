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
function lines() {
    const m = i => called.has(card[i]); let n = 0;
    for (let r = 0; r < 5; r++)if ([0, 1, 2, 3, 4].every(c => m(r * 5 + c))) n++;
    for (let c = 0; c < 5; c++)if ([0, 1, 2, 3, 4].every(r => m(r * 5 + c))) n++;
    if ([0, 1, 2, 3, 4].every(i => m(i * 6))) n++; if ([0, 1, 2, 3, 4].every(i => m(i * 4 + 4))) n++; return n
}
function render() {
    $('#grid').innerHTML = '';
    card.forEach(n => { const c = document.createElement('div'); c.className = 'c' + (called.has(n) ? ' m' : ''); c.textContent = n; c.onclick = () => pick(n); $('#grid').appendChild(c) });
    const L = Math.min(lines(), 5);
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