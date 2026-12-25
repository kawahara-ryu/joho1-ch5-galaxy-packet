/**
 * ギャラクシーパケット防衛隊 〜ペンギン砲台の通信迎撃〜 (main.js)
 */
const sound = new LegoSoundEngine();
const PACKETS = [
    { name: '学校の課題提出', proto: 'HTTPS (443)', src: '203.0.113.5', note: '暗号化・許可済ポート', kind: 'allow' },
    { name: '連続スキャン攻撃', proto: 'PORT SCAN', src: '198.51.100.77', note: '異常な宛先総当たり', kind: 'block' },
    { name: '名前解決の問合せ', proto: 'DNS (53)', src: '192.0.2.10', note: '正規のDNSサーバ通信', kind: 'allow' },
    { name: '未許可の平文侵入', proto: 'HTTP (80) 偽装', src: '198.51.100.99', note: 'FWで拒否対象の送信元', kind: 'block' }
];
let pIdx = 0, shield = 3, score = 0, judged = 0;
const s2Ok = { 1: false, 2: false };
const s3Ok = { 1: false, 2: false };
const customFw = { https: true, http: false, scan: false };
let encapStep = 0;
const clearedStages = { 1: false, 2: false, 3: false, 4: false };

function showScreen(id) { document.querySelectorAll('.screen').forEach(s => s.classList.remove('active')); document.getElementById(id)?.classList.add('active'); }
function toggleAudio() { const btn = document.getElementById('btn-audio'); if (btn) sound.toggleMute(btn, 'main'); }
function startApp() { sound.playClick(); showScreen('screen-play'); switchStage(1); }
function startAtStage(n) { sound.playClick(); showScreen('screen-play'); switchStage(n); }
function restartApp() { sound.playClick(); showScreen('screen-title'); }

function switchStage(num) {
    sound.playClick();
    document.querySelectorAll('.st-tab').forEach(t => t.classList.toggle('active', Number(t.dataset.st) === num));
    document.querySelectorAll('.stage-pane').forEach(p => p.classList.remove('active'));
    document.getElementById(`stage-${num}`)?.classList.add('active');
    if (num === 1) drawSpace();
}

function calcRank() {
    const qCnt = Object.keys(quizAnswers).filter(k => quizAnswers[k] === quizData[k].ans).length;
    const pts = score + (clearedStages[2] ? 200 : 0) + (clearedStages[3] ? 200 : 0) + qCnt * 100;
    if (pts >= 1200) return 'S';
    if (pts >= 900) return 'A';
    if (pts >= 600) return 'B';
    if (pts >= 300) return 'C';
    return 'D';
}

function updateHud() {
    const rank = calcRank();
    document.getElementById('hud-shield') && (document.getElementById('hud-shield').textContent = `${shield}/3`);
    document.getElementById('hud-score') && (document.getElementById('hud-score').textContent = String(score));
    document.getElementById('hud-rank') && (document.getElementById('hud-rank').textContent = rank);
    document.getElementById('clear-rank') && (document.getElementById('clear-rank').textContent = rank);
    document.getElementById('clear-score') && (document.getElementById('clear-score').textContent = String(score));
    for (let i = 1; i <= 4; i++) document.querySelector(`.st-tab[data-st="${i}"]`)?.classList.toggle('done', clearedStages[i]);
}

function drawSpace() {
    const cv = document.getElementById('space-cv'); if (!cv) return;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#02040D'; ctx.fillRect(0, 0, cv.width, cv.height);
    // 星空ドット
    ctx.fillStyle = '#E2E8F0';
    for (let i = 0; i < 36; i++) {
        const sx = (i * 97) % cv.width;
        const sy = (i * 53) % (cv.height - 40);
        ctx.fillRect(sx, sy, (i % 3 === 0) ? 2 : 1.5, (i % 3 === 0) ? 2 : 1.5);
    }
    // 編隊パケット表示
    PACKETS.forEach((p, idx) => {
        const px = 90 + idx * 125;
        const py = idx < pIdx ? 22 : (idx === pIdx ? 72 : 42);
        if (idx < pIdx) {
            ctx.fillStyle = 'rgba(52,211,153,0.35)';
            ctx.font = 'bold 11px Consolas'; ctx.textAlign = 'center';
            ctx.fillText('CLEARED', px, py + 12);
            return;
        }
        const active = idx === pIdx;
        ctx.fillStyle = active ? '#1E3A8A' : '#0F172A';
        ctx.fillRect(px - 42, py - 16, 84, 34);
        ctx.strokeStyle = active ? '#FACC15' : '#38BDF8';
        ctx.lineWidth = active ? 3 : 1.5;
        ctx.strokeRect(px - 42, py - 16, 84, 34);
        if (window.LegoPixelWorld) {
            window.LegoPixelWorld.drawSprite(ctx, p.kind === 'block' ? 'bug_king' : 'packet', px - 12, py - 14, 1.5, 0);
        }
        ctx.fillStyle = active ? '#FEF08A' : '#94A3B8';
        ctx.font = 'bold 10px Consolas'; ctx.textAlign = 'center';
        ctx.fillText(p.proto.split(' ')[0], px, py + 31);
    });
    // 防衛ライン
    ctx.strokeStyle = 'rgba(34,211,238,0.55)'; ctx.setLineDash([6, 4]); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(20, 128); ctx.lineTo(540, 128); ctx.stroke(); ctx.setLineDash([]);
    // ペンギン砲台
    const cannonX = pIdx < PACKETS.length ? 90 + pIdx * 125 : 280;
    if (window.LegoPixelWorld) {
        window.LegoPixelWorld.drawSprite(ctx, 'penguin', cannonX - 20, 134, 2.5, 0, { mood: pIdx >= PACKETS.length ? 'doya' : 'kyomu' });
    }
    ctx.fillStyle = '#7DD3FC'; ctx.font = 'bold 11px Consolas'; ctx.textAlign = 'center';
    ctx.fillText('FIREWALL CANNON', 280, 184);
}

function renderPacketInfo() {
    const el = document.getElementById('s1-packet-info'); if (!el) return;
    const p = PACKETS[pIdx];
    if (!p) {
        el.innerHTML = '🏆 全4機のパケット編隊を完全判定！S2のDNS＆FWルール表へ進もうペン！';
        return;
    }
    el.innerHTML = `接近中 [${pIdx + 1}/4]：<strong>${p.name}</strong> ｜ ${p.proto} ｜ 送信元 <code>${p.src}</code>（${p.note}）`;
}

function judgePacket(choice) {
    const p = PACKETS[pIdx]; if (!p) return;
    const ok = choice === p.kind;
    judged++;
    if (window.LegoDeepLearn) LegoDeepLearn.markTodo(1, 0);
    if (ok) {
        sound.playSuccess();
        score += 150;
        document.getElementById('s1-msg') && (document.getElementById('s1-msg').textContent = `✅ 判定的中！「${p.name}」を正しく${p.kind === 'allow' ? '通過' : '迎撃'}したペン！`);
    } else {
        sound.playAlert();
        shield = Math.max(0, shield - 1);
        document.getElementById('s1-msg') && (document.getElementById('s1-msg').textContent = `⚠️ 誤判定！「${p.name}」は本来「${p.kind === 'allow' ? '通過' : '迎撃'}」が正解ペン…`);
    }
    const curIdx = pIdx;
    document.querySelectorAll('#s1-fw-mini tbody tr').forEach(tr => tr.classList.remove('fw-hit-ok', 'fw-hit-ng'));
    const hitRow = document.getElementById(`fwr-${curIdx}`);
    if (hitRow) hitRow.classList.add(p.kind === 'allow' ? 'fw-hit-ok' : 'fw-hit-ng');
    pIdx++;
    const b1 = document.getElementById('badge-s1');
    if (b1) {
        b1.textContent = `判定 ${Math.min(4, pIdx)}/4`;
        if (pIdx >= PACKETS.length) { b1.classList.add('ok'); clearedStages[1] = true; if (window.LegoDeepLearn) LegoDeepLearn.markTodo(1, 1); }
    }
    renderPacketInfo(); drawSpace(); updateHud();
}

function resetWave() {
    pIdx = 0; shield = 3; judged = 0;
    document.querySelectorAll('#s1-fw-mini tbody tr').forEach(tr => tr.classList.remove('fw-hit-ok', 'fw-hit-ng'));
    document.getElementById('badge-s1')?.classList.remove('ok');
    document.getElementById('badge-s1') && (document.getElementById('badge-s1').textContent = '判定 0/4');
    document.getElementById('s1-msg') && (document.getElementById('s1-msg').textContent = '再出撃！編隊のポート番号と送信元を見て判断しようペン！');
    sound.playClick(); renderPacketInfo(); drawSpace(); updateHud();
}

function traceUrl(url, dnsRowId, fwRowId, isAllow) {
    sound.playClick();
    if (window.LegoDeepLearn) LegoDeepLearn.markTodo(2, 0);
    document.querySelectorAll('#stage-2 tr.tr-dns-hi, #stage-2 tr.tr-fw-ok, #stage-2 tr.tr-fw-ng').forEach(el => el.classList.remove('tr-dns-hi', 'tr-fw-ok', 'tr-fw-ng'));
    document.getElementById(dnsRowId)?.classList.add('tr-dns-hi');
    const msg = document.getElementById('s2-trace-msg');
    if (msg) msg.innerHTML = `① DNS表で <code>${url}</code> を名前解決中…`;
    setTimeout(() => {
        document.getElementById(fwRowId)?.classList.add(isAllow ? 'tr-fw-ok' : 'tr-fw-ng');
        if (msg) msg.innerHTML = `② FW表に一致 → <strong style="color:${isAllow ? '#6EE7B7' : '#FDA4AF'};">${isAllow ? '⭕ 許可（通過OK）' : '❌ 拒否（遮断！）'}</strong>`;
    }, 280);
}

function toggleCustomFw(k) { customFw[k] = !customFw[k]; sound.playClick(); renderCustomFw(''); }
function testCustomFw() {
    let msg = '';
    if (!customFw.https) {
        sound.playAlert();
        msg = '⚠️ 正規の課題提出（HTTPS 443）まで遮断してしまったペン！必要な通信は許可しよう！';
    } else if (customFw.scan || customFw.http) {
        sound.playAlert();
        msg = `⚠️ ${customFw.scan ? '攻撃スキャン' : '平文HTTP(80)'}がすり抜けてしまったペン！危険な通信は拒否しよう！`;
    } else {
        sound.playSuccess();
        if (window.LegoDeepLearn) LegoDeepLearn.markTodo(2, 1);
        msg = '🛡️ 完璧ホワイトリスト防衛！正規HTTPS(443)だけ通して攻撃を完全遮断したペン！';
    }
    renderCustomFw(msg);
}
function renderCustomFw(resMsg) {
    const el = document.getElementById('s2-custom-fw'); if (!el) return;
    el.innerHTML = `<div class="lab-mini-title">🛠️ カスタムFW防衛モード（自分でルールを組もう！）</div>
        <div class="cfw-grid">
            <button type="button" class="cfw-btn ${customFw.https ? 'allow' : 'block'}" onclick="toggleCustomFw('https')">HTTPS (443)：<strong>${customFw.https ? '許可' : '拒否'}</strong></button>
            <button type="button" class="cfw-btn ${customFw.http ? 'allow' : 'block'}" onclick="toggleCustomFw('http')">HTTP (80)：<strong>${customFw.http ? '許可' : '拒否'}</strong></button>
            <button type="button" class="cfw-btn ${customFw.scan ? 'allow' : 'block'}" onclick="toggleCustomFw('scan')">PORT SCAN：<strong>${customFw.scan ? '許可' : '拒否'}</strong></button>
        </div>
        <div class="lab-pills"><button type="button" class="lab-act-btn" onclick="testCustomFw()">▶ 防衛テスト実行</button></div>
        ${resMsg ? `<div class="lab-note" style="margin-top:4px;font-weight:800;">${resMsg}</div>` : ''}`;
}

function renderS2() {
    renderCustomFw('');
    const w = document.getElementById('s2-checks'); if (!w) return;
    w.innerHTML = `
        <div class="chk-card ${s2Ok[1] ? 'ok' : ''}" id="chk-s2-1"><strong>問1：</strong><code>www.gakkou.example.com</code> の宛先IPアドレスは？
            <div class="opts-row"><button type="button" class="opt-btn" onclick="chkS2(1,true,this)">203.0.113.1</button><button type="button" class="opt-btn" onclick="chkS2(1,false,this)">203.0.113.2</button></div>
            <div class="chk-fb" id="chk-s2-fb-1"></div></div>
        <div class="chk-card ${s2Ok[2] ? 'ok' : ''}" id="chk-s2-2"><strong>問2：</strong><code>http://www.gakkou.example.com</code> への通信をFW表で判定すると？
            <div class="opts-row"><button type="button" class="opt-btn" onclick="chkS2(2,false,this)">許可</button><button type="button" class="opt-btn" onclick="chkS2(2,true,this)">拒否</button></div>
            <div class="chk-fb" id="chk-s2-fb-2"></div></div>`;
}
function chkS2(id, ok, btn) {
    const card = document.getElementById(`chk-s2-${id}`);
    card?.querySelectorAll('.opt-btn').forEach(b => b.classList.remove('correct', 'wrong'));
    btn.classList.add(ok ? 'correct' : 'wrong');
    const fb = document.getElementById(`chk-s2-fb-${id}`);
    const msgs = {
        1: ok ? '⭕ 正解！DNS表の1行目で www → 203.0.113.1 に変換されるよ！' : '❌ 惜しい！203.0.113.2 は lms のIPアドレスだよ。',
        2: ok ? '⭕ 正解！IP .1 かつ HTTP(80) はFWルール1行目で「拒否」になっているよ！' : '❌ 惜しい！http(80)とhttps(443)の見間違いに要注意！.1 の HTTP(80) は拒否だよ。'
    };
    if (fb) { fb.textContent = msgs[id]; fb.className = `chk-fb show ${ok ? 'ok' : 'ng'}`; }
    if (ok) { sound.playSuccess(); s2Ok[id] = true; card?.classList.add('ok'); if (s2Ok[1] && s2Ok[2]) { clearedStages[2] = true; const b = document.getElementById('badge-s2'); if (b) { b.textContent = 'クリア済 ✓'; b.classList.add('ok'); } } updateHud(); }
    else sound.playAlert();
}

let tcpUdpMode = 'idle';
function runTcpUdpDemo() {
    sound.playClick();
    tcpUdpMode = 'done';
    const el = document.getElementById('s3-tcp-udp-lab'); if (!el) return;
    el.innerHTML = `<div class="lab-mini-title">📦 TCP vs UDP パケット到達比較（#2が途中で欠損したとき）</div>
        <div class="tu-grid">
            <div class="tu-box ok"><strong>TCP（確実性重視・Web/ファイル）</strong><div class="tu-pkts">[#1✓] [#2×→再送✓] [#3✓]</div><div class="lab-note">到達率 <strong>3/3</strong>（欠損をACKで確認して再送！）</div></div>
            <div class="tu-box warn"><strong>UDP（高速性重視・通話/ライブ）</strong><div class="tu-pkts">[#1✓] [#2×破棄] [#3✓]</div><div class="lab-note">到達率 <strong>2/3</strong>（再送せず低遅延を優先！）</div></div>
        </div>
        <div class="lab-pills"><button type="button" class="lab-act-btn" onclick="runTcpUdpDemo()">🔁 もう一度送信実験</button></div>`;
}

function stepEncap() { encapStep = (encapStep + 1) % 5; sound.playClick(); if (encapStep >= 4 && window.LegoDeepLearn) LegoDeepLearn.markTodo(3, 0); renderEncapLab(); }
function renderEncapLab() {
    const el = document.getElementById('s3-encap-lab'); if (!el) return;
    let inner = '<span class="enc-core">📦 本文データ</span>';
    if (encapStep >= 1) inner = `<div class="enc-l l1"><strong>① アプリ層 (HTTP)</strong>${inner}</div>`;
    if (encapStep >= 2) inner = `<div class="enc-l l2"><strong>② トランスポート層 (TCP:443)</strong>${inner}</div>`;
    if (encapStep >= 3) inner = `<div class="enc-l l3"><strong>③ インターネット層 (IPアドレス)</strong>${inner}</div>`;
    if (encapStep >= 4) inner = `<div class="enc-l l4"><strong>④ NWインタフェース層 (MACアドレス)</strong>${inner}</div>`;
    el.innerHTML = `<div class="lab-mini-title">✉️ TCP/IP 4層カプセル化アニメ（${encapStep}/4 封筒）</div>
        <div class="enc-wrap">${inner}</div>
        <div class="lab-pills"><button type="button" class="lab-act-btn" onclick="stepEncap()">${encapStep < 4 ? '▶ 次の封筒をかぶせる' : '↻ 最初から戻す'}</button></div>`;
}

function renderS3() {
    renderEncapLab();
    const tu = document.getElementById('s3-tcp-udp-lab');
    if (tu) {
        tu.innerHTML = `<div class="lab-mini-title">📦 TCP vs UDP パケット到達比較（#2欠損テスト）</div>
            <div class="lab-note">ボタンを押して、途中でパケットが1つ消えたときの両方式の違いを見比べよう！</div>
            <div class="lab-pills"><button type="button" class="lab-act-btn" onclick="runTcpUdpDemo()">🚀 3パケット送信して比較！</button></div>`;
    }
    const w = document.getElementById('s3-checks'); if (!w) return;
    w.innerHTML = `
        <div class="chk-card ${s3Ok[1] ? 'ok' : ''}" id="chk-s3-1"><strong>問1：</strong>暗号化Web通信（HTTPS）で使われる定番ポート番号は？
            <div class="opts-row"><button type="button" class="opt-btn" onclick="chkS3(1,false,this)">80</button><button type="button" class="opt-btn" onclick="chkS3(1,true,this)">443</button><button type="button" class="opt-btn" onclick="chkS3(1,false,this)">53</button></div>
            <div class="chk-fb" id="chk-s3-fb-1"></div></div>
        <div class="chk-card ${s3Ok[2] ? 'ok' : ''}" id="chk-s3-2"><strong>問2：</strong>大量の要求を送りつけてサーバを停止させる攻撃は？
            <div class="opts-row"><button type="button" class="opt-btn" onclick="chkS3(2,true,this)">DDoS攻撃</button><button type="button" class="opt-btn" onclick="chkS3(2,false,this)">DNS名前解決</button></div>
            <div class="chk-fb" id="chk-s3-fb-2"></div></div>`;
}
function chkS3(id, ok, btn) {
    const card = document.getElementById(`chk-s3-${id}`);
    card?.querySelectorAll('.opt-btn').forEach(b => b.classList.remove('correct', 'wrong'));
    btn.classList.add(ok ? 'correct' : 'wrong');
    const fb = document.getElementById(`chk-s3-fb-${id}`);
    const msgs = {
        1: ok ? '⭕ 正解！443は暗号化HTTPS！80は平文HTTP、53はDNS名前解決だよ！' : '❌ 惜しい！80は暗号化なしのHTTP、53はDNS。暗号化HTTPSは 443 だよ！',
        2: ok ? '⭕ 正解！複数の踏み台端末から同時大量アクセスで過負荷停止させる攻撃がDDoSだよ！' : '❌ 惜しい！DNS名前解決はドメイン名をIPへ変換する正常な仕組みだよ。'
    };
    if (fb) { fb.textContent = msgs[id]; fb.className = `chk-fb show ${ok ? 'ok' : 'ng'}`; }
    if (ok) { sound.playSuccess(); s3Ok[id] = true; card?.classList.add('ok'); if (s3Ok[1] && s3Ok[2]) { clearedStages[3] = true; if (window.LegoDeepLearn) LegoDeepLearn.markTodo(3, 1); const b = document.getElementById('badge-s3'); if (b) { b.textContent = 'クリア済 ✓'; b.classList.add('ok'); } } updateHud(); }
    else sound.playAlert();
}

const toraModal = LegoUI.createToraModal({
    modalId: 'modal-tora', title: '📘 虎の巻：DNS・FWルール・ポート番号', soundEngine: sound,
    tabs: [
        { label: '1. DNSとFW', html: '<p><strong>① DNS</strong>でドメイン名をIPアドレスへ変換 → <strong>② FWルール表</strong>を上から照合して許可/拒否を決定！</p><table class="tora-tbl"><thead><tr><th>方針</th><th>ルール特徴</th><th>安全性</th></tr></thead><tbody><tr><td>ホワイトリスト</td><td>必要だけ許可・他全拒否</td><td><strong>高（推奨）</strong></td></tr><tr><td>ブラックリスト</td><td>危険だけ拒否・他許可</td><td>漏れ注意</td></tr></tbody></table>' },
        { label: '2. 定番ポート', html: '<table class="tora-tbl"><thead><tr><th>ポート</th><th>プロトコル</th><th>役割</th></tr></thead><tbody><tr><td><code>80</code></td><td>HTTP</td><td>平文Web通信</td></tr><tr><td><code>443</code></td><td>HTTPS</td><td><strong>暗号化Web通信</strong></td></tr><tr><td><code>53</code></td><td>DNS</td><td>名前解決</td></tr><tr><td><code>25</code></td><td>SMTP</td><td>メール送信</td></tr></tbody></table>' },
        { label: '3. TCP vs UDP', html: '<table class="tora-tbl"><thead><tr><th>方式</th><th>特徴</th><th>向く用途</th></tr></thead><tbody><tr><td><strong>TCP</strong></td><td>確認応答(ACK)・再送あり／確実</td><td>Web・メール・ファイル</td></tr><tr><td><strong>UDP</strong></td><td>再送なし／軽量・低遅延</td><td>通話・ライブ配信</td></tr></tbody></table>' },
    ]
});

/* S4: 共通テスト実戦演習（6問・中立SVG・バイアス0/6） */
const quizDataRaw = [
    {
        title: 'Q1. DNS名前解決とFW判定（2025進研模試型）',
        text: '図のDNS表とFWルール表に従うと、生徒PCが <code>http://lms.gakkou.example.com</code> へアクセスした際の動作はどれか。',
        guideHint: "① まずDNS表で lms のIP（.2）を確認 → ② URLは http（暗号化なし80番）だからFW表の「.2 / HTTP(80)」行を見よう！",
        svg: `<div class="mock-vis-wrap">
        <div class="mock-vis-cap">📋 表1-A：DNS表 ＆ 表1-B：FWルール表（<code>http://lms.gakkou.example.com</code>）</div>
        <div class="mock-vis-dual">
            <div class="mock-tbl-box">
                <div class="mock-tbl-head">表1-A：DNS名前解決</div>
                <table class="mock-tbl">
                    <thead><tr><th>ホスト名</th><th>IPアドレス</th></tr></thead>
                    <tbody>
                        <tr><td>www</td><td>203.0.113.1</td></tr>
                        <tr><td data-focus="1"><strong>lms</strong></td><td class="q-blank" data-reveal="203.0.113.2">［ ？ ］</td></tr>
                    </tbody>
                </table>
            </div>
            <div class="mock-tbl-box">
                <div class="mock-tbl-head">表1-B：FW判定ルール</div>
                <table class="mock-tbl">
                    <thead><tr><th>宛先 / 方式</th><th>判定</th></tr></thead>
                    <tbody>
                        <tr><td>.1 / HTTP(80)</td><td class="ng-mark">拒否</td></tr>
                        <tr><td>.1 / HTTPS(443)</td><td class="ok-mark">許可</td></tr>
                        <tr><td data-focus="1">.2 / HTTP(80)</td><td class="q-blank" data-reveal="許可">［ ？ ］</td></tr>
                        <tr><td>その他</td><td class="ng-mark">拒否</td></tr>
                    </tbody>
                </table>
            </div>
        </div>
    </div>`,
        opts: ['IP .1 で拒否', 'IP .1 で許可', 'IP .2 で許可', 'IP .2 で拒否'],
        ans: 2, exp: 'lms.gakkou.example.com は DNS表で 203.0.113.2 です。FWルール表の「.2 / HTTP(80)」は許可となっています。',
        elimReasons: { 'IP .1 で拒否': '.1 は www のIPアドレスであり lms ではありません。', 'IP .1 で許可': 'lms のIPは .2 であり .1 ではありません。', 'IP .2 で拒否': 'FWルール表では .2 の HTTP(80) は許可です。' }
    },
    {
        title: 'Q2. ポート番号とプロトコルの対応',
        text: '図の通信のうち、暗号化されてWebページを送受信する際に用いられる標準ポート番号はどれか。',
        guideHint: "HTTPS は暗号化ありの標準Web通信！HTTP(80)とは別の3桁番号だよ。",
        svg: `<div class="mock-vis-wrap">
        <div class="mock-vis-cap">📋 表2：主要プロトコルと標準ポート番号</div>
        <table class="mock-tbl">
            <thead><tr><th>プロトコル</th><th>役割</th><th>ポート番号</th></tr></thead>
            <tbody>
                <tr><td>SMTP</td><td>メール送信</td><td>25</td></tr>
                <tr><td>DNS</td><td>ドメイン名⇔IP変換</td><td>53</td></tr>
                <tr><td>HTTP</td><td>暗号化なしWeb</td><td>80</td></tr>
                <tr><td><strong>HTTPS</strong></td><td>暗号化Web（TLS）</td><td class="q-blank" data-reveal="443" data-focus="1">［ ？ ］</td></tr>
            </tbody>
        </table>
    </div>`,
        opts: ['ポート 25', 'ポート 53', 'ポート 80', 'ポート 443'],
        ans: 3, exp: 'HTTPSの標準ポート番号は 443 です。80は暗号化されないHTTP、53はDNS、25はメール送信(SMTP)です。',
        elimReasons: { 'ポート 25': 'メール送信（SMTP）用のポート番号です。', 'ポート 53': 'DNS名前解決用のポート番号です。', 'ポート 80': '暗号化なしのHTTP用のポート番号です。' }
    },
    {
        title: 'Q3. TCP/IP階層モデルの役割',
        text: '図のように階層化されたTCP/IPのうち、IPアドレスを使って宛先ネットワークまで届ける役割の層はどれか。',
        guideHint: "インターネット層は「IPアドレスを使ってルータで宛先ネットワークまで届ける」層だよ！",
        svg: `<div class="mock-vis-wrap">
        <div class="mock-vis-cap">📊 図3：TCP/IP 4階層モデルと各層のカプセル化役割</div>
        <div class="mock-vis-svg-box">
            <svg viewBox="0 0 560 128" role="img" aria-label="TCP/IP4階層モデル図">
                <rect x="0" y="0" width="560" height="128" rx="6" fill="#0B152B"/>
                <rect x="34" y="10" width="492" height="24" rx="5" fill="#1E3A8A" stroke="#60A5FA"/><text x="280" y="26" fill="#FEF08A" font-size="11.5" font-weight="bold" text-anchor="middle">第4層：アプリケーション層（HTTP / DNS / SMTP）</text>
                <rect x="34" y="38" width="492" height="24" rx="5" fill="#0E7490" stroke="#67E8F9"/><text x="280" y="54" fill="#F8FAFC" font-size="11.5" font-weight="bold" text-anchor="middle">第3層：トランスポート層（TCP / UDP・ポート番号）</text>
                <rect x="34" y="66" width="492" height="24" rx="5" fill="#4338CA" stroke="#FACC15" stroke-width="2" data-focus="1"/><text x="280" y="82" fill="#FEF08A" font-size="11.5" font-weight="bold" text-anchor="middle">第2層：インターネット層（［ ？ ］・IPアドレス・ルータ）</text>
                <rect x="34" y="94" width="492" height="24" rx="5" fill="#334155" stroke="#94A3B8"/><text x="280" y="110" fill="#CBD5E1" font-size="11" font-weight="bold" text-anchor="middle">第1層：ネットワークインタフェース層（LAN・MAC・電気/光信号）</text>
            </svg>
        </div>
    </div>`,
        opts: ['IPアドレス経路制御', '文字コードの変換', '光信号の電圧変更', 'ポート番号の分割'],
        ans: 0, exp: 'インターネット層はIPアドレスをもとにルータを経由して宛先ネットワークへパケットを運びます。',
        elimReasons: { '文字コードの変換': 'アプリケーション層に近い処理です。', '光信号の電圧変更': '最下層の物理・インタフェース層の役割です。', 'ポート番号の分割': 'トランスポート層（TCP/UDP）の役割です。' }
    },
    {
        title: 'Q4. TCPとUDPの通信特性',
        conceptCard: {"img": "./card_tcp_udp.jpg", "title": "📦 1コマ図解：確実なTCP vs 高速なUDP", "caption": "確認ありで丁寧に届けるTCP（Web・ファイル）、爆速で投げるUDP（通話・配信）！"},
        text: '図のように「再送確認ありで確実に届ける」通信と「軽量・高速な」通信の組み合わせはどれか。',
        guideHint: "①が確実・丁寧、②が高速・ライブ向け！順番が逆の選択肢に要注意。",
        svg: `<div class="mock-vis-wrap">
        <div class="mock-vis-cap">📋 表4：TCP と UDP の特徴比較</div>
        <table class="mock-tbl">
            <thead><tr><th>区分</th><th>到達確認・再送</th><th>主な用途</th><th>名称</th></tr></thead>
            <tbody>
                <tr><td>① 確実性重視</td><td>あり（順序も保証）</td><td>Web・ファイル転送</td><td class="q-blank" data-reveal="TCP" data-focus="1">［ ？ ］</td></tr>
                <tr><td>② 低遅延・高速</td><td>なし（軽量）</td><td>音声通話・ライブ配信</td><td class="q-blank" data-reveal="UDP">［ ？ ］</td></tr>
            </tbody>
        </table>
    </div>`,
        opts: ['①UDP ／ ②TCP', '①TCP ／ ②UDP', '①DNS ／ ②TLS', '①ARP ／ ②SSH'],
        ans: 1, exp: 'TCPは到達確認・再送制御を行い確実性が高く、UDPは手順を省いて低遅延・高速な通信に向きます。',
        elimReasons: { '①UDP ／ ②TCP': '確実性と高速性の役割が逆になっています。', '①DNS ／ ②TLS': '名前解決と暗号化の仕組みで転送制御ではありません。', '①ARP ／ ②SSH': 'アドレス解決と遠隔操作の仕組みです。' }
    },
    {
        title: 'Q5. サイバー攻撃の識別',
        text: '図のように複数の踏み台端末から同時一斉に要求を送り、Webサービスを停止させる攻撃はどれか。',
        guideHint: "複数（Distributed）の端末から一斉に負荷をかけてサービス停止に追い込む攻撃だよ！",
        svg: `<div class="mock-vis-wrap">
        <div class="mock-vis-cap">📊 図5：複数の踏み台端末からの分散同時アクセス攻撃</div>
        <div class="mock-vis-svg-box">
            <svg viewBox="0 0 560 116" role="img" aria-label="DDoS攻撃の複数端末集中アクセス図">
                <rect x="0" y="0" width="560" height="116" rx="6" fill="#0B152B"/>
                ${[[56,24],[56,58],[56,92],[146,40],[146,76]].map(([x,y]) => `<circle cx="${x}" cy="${y}" r="12" fill="#7F1D1D" stroke="#FB7185" stroke-width="2"/><text x="${x}" y="${y+4}" fill="#FFE4E6" font-size="9" text-anchor="middle">PC</text><line x1="${x+12}" y1="${y}" x2="368" y2="58" stroke="#FB7185" stroke-width="2" stroke-dasharray="4 3"/>`).join('')}
                <rect x="370" y="30" width="150" height="56" rx="8" fill="#0F172A" stroke="#22D3EE" stroke-width="2" data-focus="1"/>
                <text x="445" y="54" fill="#FEF08A" font-size="13" font-weight="bold" text-anchor="middle">Webサーバ</text>
                <text x="445" y="72" fill="#FCA5A5" font-size="10.5" font-weight="bold" text-anchor="middle">過負荷でダウン！</text>
            </svg>
        </div>
    </div>`,
        opts: ['フィッシング', 'DDoS攻撃', '辞書攻撃', '盗聴攻撃'],
        ans: 1, exp: '複数のコンピュータから分散して大量の通信を送りつけ、過負荷で停止させる手法はDDoS攻撃です。',
        elimReasons: { 'フィッシング': '偽サイトに誘導してIDやパスワードを盗む手口です。', '辞書攻撃': 'よくある単語リストでパスワードを総当たりする手口です。', '盗聴攻撃': '通信経路上のデータを横から盗み見る手口です。' }
    },
    {
        title: 'Q6. FWのホワイトリスト運用',
        text: '図のようなFW設計方針のうち、「原則すべて拒否し、業務に必要な通信だけ許可する」方式はどれか。',
        guideHint: "「安全な通信だけ明示して許可、残りは全部拒否」＝ホワイトリスト方式だよ！",
        svg: `<div class="mock-vis-wrap">
        <div class="mock-vis-cap">📋 表6：FWフィルタリング方針（許可リスト vs 拒否リスト）</div>
        <table class="mock-tbl">
            <thead><tr><th>ルール順</th><th>対象通信</th><th>動作</th></tr></thead>
            <tbody>
                <tr><td>1〜N行</td><td>業務に必要な通信だけ明示</td><td class="ok-mark">許可</td></tr>
                <tr><td>最終行</td><td><strong>それ以外の通信すべて</strong></td><td class="ng-mark" data-focus="1">拒否（全遮断）</td></tr>
            </tbody>
        </table>
    </div>`,
        opts: ['ブラック方式', 'ホワイト方式', 'キャッシュ方式', 'ミラー方式'],
        ans: 1, exp: '必要な通信だけを明示的に許可し、その他を全拒否する方式がホワイトリスト（許可リスト）方式です。',
        elimReasons: { 'ブラック方式': '危険な通信だけ拒否し他は許可する方式です。', 'キャッシュ方式': '通信データを一時保存して高速化する技術です。', 'ミラー方式': '同じデータを別媒体へ複製保存する技術です。' }
    },
];

let quizData = [], quizAnswers = {};
function prepareQuiz() { quizData = quizDataRaw.map(q => { const ord = [0, 1, 2, 3].sort(() => Math.random() - 0.5); return { ...q, opts: ord.map(i => q.opts[i]), ans: ord.indexOf(q.ans) }; }); }
function renderQuiz() {
    const wrap = document.getElementById('quiz-list'); if (!wrap) return;
    wrap.innerHTML = quizData.map((q, qi) => `<div class="quiz-card" id="qcard-${qi}">
        <div class="q-head"><span>${q.title}</span><span>未解答</span></div>
        <div class="q-text">${q.text}</div>
        <div class="quiz-visual">${q.svg}</div>
        <button type="button" class="guide-cut-btn" onclick="applyGuideCut(${qi})">💡 絞込ガイド（誤答カット＆理由）</button>
        <div class="guide-cut-box" id="qguide-${qi}"></div>
        <div class="quiz-opts">${q.opts.map((o, oi) => `<div class="quiz-opt-row" id="qrow-${qi}-${oi}">
            <button type="button" class="opt-btn" onclick="answerQuiz(${qi},${oi},this)">${oi + 1}. ${o}</button>
            <button type="button" class="quiz-elim-btn" onclick="toggleElim(${qi},${oi},this)">✂️</button>
        </div>`).join('')}</div>
        <div class="quiz-exp" id="qexp-${qi}"></div></div>`).join('');
}
function applyGuideCut(qi) {
    const q = quizData[qi]; if (!q) return;
    const cuts = []; q.opts.forEach((o, oi) => { if (oi !== q.ans && cuts.length < 2) cuts.push({ o, oi }); });
    cuts.forEach(c => document.getElementById(`qrow-${qi}-${c.oi}`)?.classList.add('elim'));
    const box = document.getElementById(`qguide-${qi}`);
    if (box) { box.innerHTML = cuts.map(c => `<div>✂️ 「${c.o}」→ ${(q.elimReasons && q.elimReasons[c.o]) || '条件と不一致のため除外！'}</div>`).join(''); box.classList.add('show'); }
    sound.playClick();
}
function toggleElim(qi, oi, btn) { document.getElementById(`qrow-${qi}-${oi}`)?.classList.toggle('elim'); btn.classList.toggle('active'); sound.playClick(); }
function answerQuiz(qi, oi, btn) {
    const q = quizData[qi], card = document.getElementById(`qcard-${qi}`); if (!card) return;
    quizAnswers[qi] = oi;
    card.querySelectorAll('.opt-btn').forEach(b => b.classList.remove('correct', 'wrong'));
    btn.classList.add(oi === q.ans ? 'correct' : 'wrong');
    if (oi === q.ans) sound.playSuccess(); else sound.playAlert();
    const expEl = document.getElementById(`qexp-${qi}`);
    if (expEl) {
        const rows = q.opts.map((o) => {
            const isOk = o === q.opts[q.ans];
            const reason = isOk ? q.exp : ((q.elimReasons && q.elimReasons[o]) || '条件と合わないため除外できます。');
            return `<div class="anat-row ${isOk ? 'ok' : 'ng'}"><strong>${isOk ? '⭕ 正解' : '❌ ×'}「${o}」</strong><span>${reason}</span></div>`;
        }).join('');
        expEl.innerHTML = `${oi === q.ans ? '✅ <strong>正解ペン！</strong>' : '❌ <strong>不正解ペン！</strong>'} ${q.exp}<div class="anat-wrap"><button type="button" class="btn-anat-all" onclick="toggleAnat(${qi})">📋 全4選択肢の○×解剖を見る</button><div class="anat-all-box" id="qanat-${qi}">${rows}</div></div>`;
        expEl.classList.add('show');
    }
    const answered = Object.keys(quizAnswers).length;
    const correct = Object.keys(quizAnswers).filter(k => quizAnswers[k] === quizData[k].ans).length;
    const b4 = document.getElementById('badge-s4');
    if (b4) { b4.textContent = `${correct} / 6 問`; if (answered === 6) { b4.classList.add('ok'); clearedStages[4] = true; updateHud(); } }
    document.getElementById('clear-quiz') && (document.getElementById('clear-quiz').textContent = `${correct}/6`);
    if (window.LegoDeepLearn) LegoDeepLearn.onAnswer(qi, oi === q.ans);
    updateHud();
}
function toggleAnat(qi) {
    document.getElementById(`qanat-${qi}`)?.classList.toggle('show');
    sound.playClick();
}
function showClear() {
    sound.playFanfare(); showScreen('screen-clear');
    const qCnt = Object.keys(quizAnswers).filter(k => quizAnswers[k] === quizData[k].ans).length;
    document.getElementById('clear-quiz') && (document.getElementById('clear-quiz').textContent = `${qCnt}/6`);
    updateHud();
    LegoUI.mountPasscodeBox('passcode-slot', 'FWルール表とポート番号で不正パケットだけを狙撃防衛するペン', sound, {
        badges: qCnt === 6 ? ['★', '👑'] : qCnt >= 4 ? ['★'] : [],
        badgeDefs: [{ icon: '★', label: '共テ演習4問以上', earned: qCnt >= 4 }, { icon: '👑', label: '銀河防衛完全制覇', earned: qCnt === 6 }]
    });
}

prepareQuiz(); renderQuiz(); renderPacketInfo(); renderS2(); renderS3(); drawSpace(); updateHud();
if (window.LegoDeepLearn) {
    LegoDeepLearn.init({
        charName: 'チルペンギン',
        sound,
        stageTodos: {
            1: ['パケットを1機判定', '4機すべて迎撃/通過'],
            2: ['DNS→FWトレース', 'カスタムFW防衛成功'],
            3: ['4層封筒を最後まで実行', '確認2問を正解']
        },
        hintsByTitle: {
            'Q1. DNS名前解決とFW判定（2025進研模試型）': '先に左のDNS表で lms のIP（.1 か .2）を確認してから右のFW表を見よう！',
            'Q2. ポート番号とプロトコルの対応': '暗号化Web通信（HTTPS）は 80 じゃなく大きい番号の方！',
            'Q3. TCP/IP階層モデルの役割': 'IPアドレスとルータで宛先ネットワークまで運ぶ層だよ！',
            'Q4. TCPとUDPの通信特性': 'Webなど欠けたら困る通信はTCP、通話など速さ重視はUDP！',
            'Q5. サイバー攻撃の識別': '複数の端末から一斉に大量アクセスして止める「分散型」攻撃！',
            'Q6. FWのホワイトリスト運用': '「許可リストに載っているものだけ通す」方式の名前だよ！'
        },
        analogyByTitle: {
            'Q1. DNS名前解決とFW判定（2025進研模試型）': { story: '電話帳（DNS）で住所を調べてから、関所の通行証（FW表）に照らす2ステップペン！', trap: 'http と https の1文字違いでFW行を見間違えるミスが激多いよ！' },
            'Q2. ポート番号とプロトコルの対応': { story: 'IPが「建物の住所」、ポート番号が「何号室の窓口か」だよ！', trap: 'HTTP(80)とHTTPS(443)を逆に覚えないように注意！' },
            'Q3. TCP/IP階層モデルの役割': { story: 'インターネット層は「全国の郵便ルートを決める配達局」の役割ペン！', trap: 'ポート番号は1つ上のトランスポート層だよ！' },
            'Q4. TCPとUDPの通信特性': { story: 'TCPは「既読確認ありの丁寧な宅配」、UDPは「どんどん投げるライブ中継」ペン！', trap: '①確実と②高速の順番が逆の選択肢に要注意！' },
            'Q5. サイバー攻撃の識別': { story: '何百人も同時にお店に押し寄せてレジをパンクさせる迷惑行為ペン！', trap: 'パスワード総当たりや偽サイト誘導と混同しないこと！' },
            'Q6. FWのホワイトリスト運用': { story: '会員証がある人だけ入れて、それ以外は全員お断りの最強ガードペン！', trap: 'ブラック方式は「悪い人だけ断る」逆の発想だよ。' }
        },
        weapons: [
            { title: 'DNS → FW 2段階', formula: 'ドメイン → IP → ルール照合', tip: 'http(80) と https(443) の1文字を必ず指差し確認！' },
            { title: '定番ポート番号', formula: '80 HTTP / 443 HTTPS / 53 DNS', tip: 'メール送信(SMTP)は 25 番。' },
            { title: 'TCP vs UDP ＆ 4層', formula: 'TCP=確実再送 / UDP=低遅延', tip: 'IP経路制御はインターネット層、ホワイトリストは原則全拒否！' }
        ],
        okawariGen() {
            const pick = Math.floor(Math.random() * 2);
            if (pick === 0) {
                const items = [
                    { p: 'HTTP（暗号化なしWeb）', ans: '80' },
                    { p: 'HTTPS（暗号化Web）', ans: '443' },
                    { p: 'DNS（名前解決）', ans: '53' },
                    { p: 'SMTP（メール送信）', ans: '25' }
                ];
                const it = items[Math.floor(Math.random() * items.length)];
                const opts = items.map(x => `ポート ${x.ans}`).sort(() => Math.random() - 0.5);
                return { qHtml: `プロトコル「<strong>${it.p}</strong>」で使われる標準ポート番号は？`, opts, ansIdx: opts.indexOf(`ポート ${it.ans}`), exp: `${it.p} = <strong>ポート ${it.ans}</strong> だよ！` };
            }
            const hosts = [{ name: 'www', ip: '.1' }, { name: 'lms', ip: '.2' }];
            const protos = ['HTTP(80)', 'HTTPS(443)'];
            const allowMap = { '.1_HTTP(80)': Math.random() < 0.5, '.1_HTTPS(443)': true, '.2_HTTP(80)': Math.random() < 0.5, '.2_HTTPS(443)': true };
            const th = hosts[Math.floor(Math.random() * hosts.length)];
            const tp = protos[Math.floor(Math.random() * protos.length)];
            const isOk = allowMap[`${th.ip}_${tp}`];
            const ans = `${th.ip} で${isOk ? '許可' : '拒否'}`;
            const opts = ['.1 で許可', '.1 で拒否', '.2 で許可', '.2 で拒否'].sort(() => Math.random() - 0.5);
            return { qHtml: `DNS：<code>www→.1, lms→.2</code> ／ FW：<code>.1 HTTP=${allowMap['.1_HTTP(80)'] ? '許可' : '拒否'}, .1 HTTPS=許可, .2 HTTP=${allowMap['.2_HTTP(80)'] ? '許可' : '拒否'}, .2 HTTPS=許可</code>。<br><strong>${th.name}</strong> へ <strong>${tp}</strong> でアクセスした判定は？`, opts, ansIdx: opts.indexOf(ans), exp: `${th.name} は <code>${th.ip}</code>、${tp} は FW表より <strong>${isOk ? '許可' : '拒否'}</strong>！` };
        }
    });
}
