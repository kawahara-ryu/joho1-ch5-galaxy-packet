/**
 * shared_components/lego-deep-learn.js (v1.0)
 * 新作5本(#117-#121)ほか全アプリ対応：共通6大・理解深化モジュール
 *  1. S4「1問集中 ⇔ 一覧切替」＆「誤答だけリベンジ再挑戦」＆「引っかけ語強調」
 *  2. 解答前「1行自力ヒント（見る場所）」
 *  3. キャラ先生「たとえ話で聞く（＋9割ワナ）」
 *  4. S4末尾「無限ランダム数値おかわり」パネル
 *  5. S1〜S3上部「やることミニチェック」進捗ストリップ
 *  6. クリア画面「今日手に入れた3つの必殺公式カード」
 */
(function () {
    'use strict';

    const TRAP_RE = /(誤っている|適切でない|正しくない|該当しない|以上|未満|以下|非営利|暗号化|署名|改ざん|すべて|必ず|最大|最小|偶数|奇数|反転|更新)/g;

    let dlCfg = null;
    let focusMode = false;
    let focusIdx = 0;
    let trapOn = true;
    let retryOnly = false;
    const wrongSet = new Set();
    const todoState = {};
    let okaCur = null;
    let okaAnswered = false;
    let okaStreak = 0;
    let okaOk = 0;
    let okaTry = 0;

    function esc(s) {
        return String(s || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/\x22/g, '&quot;');
    }

    function play(kind) {
        const s = dlCfg && dlCfg.sound;
        if (!s) return;
        try {
            if (kind === 'ok' && s.playSuccess) s.playSuccess();
            else if (kind === 'ng' && s.playAlert) s.playAlert();
            else if (s.playClick) s.playClick();
        } catch (_) {}
    }

    function getCards() {
        return Array.from(document.querySelectorAll('#quiz-list .quiz-card'));
    }

    function highlightTextNodes(el, on) {
        if (!el) return;
        if (el.dataset.dlOrigHtml === undefined) {
            el.dataset.dlOrigHtml = el.innerHTML;
        }
        if (!on) {
            el.innerHTML = el.dataset.dlOrigHtml;
            return;
        }
        el.innerHTML = el.dataset.dlOrigHtml;
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
        const nodes = [];
        let cur;
        while ((cur = walker.nextNode())) {
            if (cur.nodeValue && TRAP_RE.test(cur.nodeValue)) {
                nodes.push(cur);
            }
            TRAP_RE.lastIndex = 0;
        }
        nodes.forEach((tn) => {
            const frag = document.createDocumentFragment();
            const text = tn.nodeValue;
            let last = 0;
            text.replace(TRAP_RE, (m, _g, off) => {
                if (off > last) frag.appendChild(document.createTextNode(text.slice(last, off)));
                const mk = document.createElement('mark');
                mk.className = 'dl-trap';
                mk.textContent = m;
                frag.appendChild(mk);
                last = off + m.length;
                return m;
            });
            if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
            if (tn.parentNode) tn.parentNode.replaceChild(frag, tn);
        });
    }

    function applyTrapAll() {
        document.querySelectorAll('#quiz-list .q-text').forEach((el) => highlightTextNodes(el, trapOn));
        const tb = document.getElementById('dl-btn-trap');
        if (tb) {
            tb.classList.toggle('on', trapOn);
            tb.textContent = trapOn ? '⚡ 引っかけ語: ON' : '⚡ 引っかけ語: OFF';
        }
    }

    function applyFocusAndFilter() {
        const cards = getCards();
        if (!cards.length) return;
        const visibleIndices = [];
        cards.forEach((c, idx) => {
            const showByRetry = !retryOnly || wrongSet.has(idx);
            if (showByRetry) visibleIndices.push(idx);
        });

        if (focusMode && visibleIndices.length > 0) {
            if (!visibleIndices.includes(focusIdx)) focusIdx = visibleIndices[0];
        }

        cards.forEach((c, idx) => {
            const inRetry = !retryOnly || wrongSet.has(idx);
            const inFocus = !focusMode || idx === focusIdx;
            c.classList.toggle('dl-hidden', !(inRetry && inFocus));
        });

        const fBtn = document.getElementById('dl-btn-focus');
        if (fBtn) {
            fBtn.classList.toggle('on', focusMode);
            fBtn.textContent = focusMode ? '📋 一覧表示へ' : '🎯 1問集中';
        }
        const rBtn = document.getElementById('dl-btn-retry');
        if (rBtn) {
            const cnt = wrongSet.size;
            rBtn.disabled = !retryOnly && cnt === 0;
            rBtn.classList.toggle('on', retryOnly);
            rBtn.textContent = retryOnly ? '📋 全問へ戻す' : `🔥 誤答だけ再挑戦 (${cnt})`;
        }

        const nav = document.getElementById('dl-focus-nav');
        if (nav) {
            if (focusMode && visibleIndices.length > 0) {
                nav.classList.add('show');
                const pos = Math.max(0, visibleIndices.indexOf(focusIdx));
                const dots = visibleIndices.map((vi) => {
                    const isCur = vi === focusIdx ? 'active' : '';
                    const isW = wrongSet.has(vi) ? 'wrong' : '';
                    return `<button type="button" class="dl-dot ${isCur} ${isW}" data-vi="${vi}">${vi + 1}</button>`;
                }).join('');
                nav.innerHTML = `<button type="button" class="dl-nav-btn" id="dl-prev" ${pos === 0 ? 'disabled' : ''}>◀ 前</button><div class="dl-dots">${dots}</div><button type="button" class="dl-nav-btn" id="dl-next" ${pos === visibleIndices.length - 1 ? 'disabled' : ''}>次 ▶</button>`;
                const prev = document.getElementById('dl-prev');
                const next = document.getElementById('dl-next');
                if (prev) prev.onclick = () => { play('click'); focusIdx = visibleIndices[Math.max(0, pos - 1)]; applyFocusAndFilter(); };
                if (next) next.onclick = () => { play('click'); focusIdx = visibleIndices[Math.min(visibleIndices.length - 1, pos + 1)]; applyFocusAndFilter(); };
                nav.querySelectorAll('.dl-dot').forEach((db) => {
                    db.onclick = () => { play('click'); focusIdx = Number(db.dataset.vi); applyFocusAndFilter(); };
                });
            } else {
                nav.classList.remove('show');
                nav.innerHTML = '';
            }
        }
    }

    function resetWrongCardsForRetry() {
        wrongSet.forEach((qi) => {
            const card = document.getElementById(`qcard-${qi}`);
            if (!card) return;
            card.querySelectorAll('.opt-btn').forEach((b) => b.classList.remove('correct', 'wrong'));
            card.querySelectorAll('.quiz-opt-row').forEach((r) => r.classList.remove('elim'));
            const exp = document.getElementById(`qexp-${qi}`);
            if (exp) { exp.classList.remove('show'); exp.innerHTML = ''; }
            const gd = document.getElementById(`qguide-${qi}`);
            if (gd) { gd.classList.remove('show'); gd.innerHTML = ''; }
        });
    }

    function mountQuizBar() {
        const list = document.getElementById('quiz-list');
        if (!list || !list.parentElement || document.getElementById('dl-quiz-bar')) return;
        const bar = document.createElement('div');
        bar.id = 'dl-quiz-bar';
        bar.className = 'dl-quiz-bar';
        bar.innerHTML = `
            <div class="dl-bar-btns">
                <button type="button" id="dl-btn-focus" class="dl-pill-btn">🎯 1問集中</button>
                <button type="button" id="dl-btn-retry" class="dl-pill-btn retry" disabled>🔥 誤答だけ再挑戦 (0)</button>
                <button type="button" id="dl-btn-trap" class="dl-pill-btn on">⚡ 引っかけ語: ON</button>
            </div>
            <div class="dl-focus-nav" id="dl-focus-nav"></div>
        `;
        list.parentElement.insertBefore(bar, list);

        document.getElementById('dl-btn-focus')?.addEventListener('click', () => {
            play('click');
            focusMode = !focusMode;
            applyFocusAndFilter();
        });
        document.getElementById('dl-btn-retry')?.addEventListener('click', () => {
            play('click');
            if (!retryOnly && wrongSet.size === 0) return;
            retryOnly = !retryOnly;
            if (retryOnly) {
                resetWrongCardsForRetry();
                focusIdx = Array.from(wrongSet)[0] || 0;
            }
            applyFocusAndFilter();
        });
        document.getElementById('dl-btn-trap')?.addEventListener('click', () => {
            play('click');
            trapOn = !trapOn;
            applyTrapAll();
        });
    }

    function decorateQuizCards() {
        if (!dlCfg) return;
        const cards = getCards();
        const charName = dlCfg.charName || '先生';
        cards.forEach((card, qi) => {
            if (card.dataset.dlDecorated === '1') return;
            const headSpan = card.querySelector('.q-head span');
            const title = headSpan ? headSpan.textContent.trim() : '';
            const hint = (dlCfg.hintsByTitle && dlCfg.hintsByTitle[title]) || '図や表の数値・条件語を1つずつ照合しよう！';
            const ana = (dlCfg.analogyByTitle && dlCfg.analogyByTitle[title]) || null;
            const cutBtn = card.querySelector('.guide-cut-btn');
            if (!cutBtn) return;

            const tools = document.createElement('div');
            tools.className = 'dl-q-tools';
            const panels = document.createElement('div');
            panels.className = 'dl-q-panels';

            const hintBtn = document.createElement('button');
            hintBtn.type = 'button';
            hintBtn.className = 'dl-hint-btn';
            hintBtn.textContent = '💡 1行ヒント';
            const hintBox = document.createElement('div');
            hintBox.className = 'dl-hint-box';
            hintBox.innerHTML = `<strong>👀 見る場所：</strong>${esc(hint)}`;
            hintBtn.addEventListener('click', () => {
                play('click');
                const open = hintBox.classList.toggle('show');
                hintBtn.classList.toggle('active', open);
            });

            const anaBtn = document.createElement('button');
            anaBtn.type = 'button';
            anaBtn.className = 'dl-analogy-btn';
            anaBtn.textContent = `🙋 ${charName}のたとえ話`;
            const anaBox = document.createElement('div');
            anaBox.className = 'dl-analogy-box';
            if (ana) {
                anaBox.innerHTML = `<div class="dl-ana-main"><strong>🧸 たとえ話：</strong>${esc(ana.story)}</div><div class="dl-ana-trap"><strong>🕳️ 9割ワナ：</strong>${esc(ana.trap)}</div>`;
            } else {
                anaBox.innerHTML = `<div class="dl-ana-main"><strong>🧸 たとえ話：</strong>問題のルールを身近な日常（お店・鍵・ルール表）に置き換えると一気に整理できるよ！</div>`;
            }
            anaBtn.addEventListener('click', () => {
                play('click');
                const open = anaBox.classList.toggle('show');
                anaBtn.classList.toggle('active', open);
            });

            cutBtn.parentNode.insertBefore(tools, cutBtn);
            tools.appendChild(cutBtn);
            tools.appendChild(hintBtn);
            tools.appendChild(anaBtn);
            tools.insertAdjacentElement('afterend', panels);
            panels.appendChild(hintBox);
            panels.appendChild(anaBox);

            card.dataset.dlDecorated = '1';
        });
    }

    function renderOkawariQuestion() {
        if (!dlCfg || typeof dlCfg.okawariGen !== 'function') return;
        okaCur = dlCfg.okawariGen();
        okaAnswered = false;
        const stat = document.getElementById('dl-oka-stat');
        if (stat) stat.textContent = `連続 ${okaStreak} ／ 累計 ${okaOk}/${okaTry}`;
        const qEl = document.getElementById('dl-oka-q');
        const oEl = document.getElementById('dl-oka-opts');
        const eEl = document.getElementById('dl-oka-exp');
        if (qEl) qEl.innerHTML = okaCur.qHtml;
        if (eEl) { eEl.className = 'dl-oka-exp'; eEl.innerHTML = ''; }
        if (oEl) {
            const marks = ['①', '②', '③', '④'];
            oEl.innerHTML = okaCur.opts.map((o, i) => `<button type="button" class="dl-oka-opt" data-oi="${i}"><span>${marks[i]}</span> ${esc(o)}</button>`).join('');
            oEl.querySelectorAll('.dl-oka-opt').forEach((btn) => {
                btn.addEventListener('click', () => {
                    if (okaAnswered) return;
                    okaAnswered = true;
                    const pick = Number(btn.dataset.oi);
                    const ok = pick === okaCur.ansIdx;
                    okaTry += 1;
                    if (ok) { okaOk += 1; okaStreak += 1; play('ok'); }
                    else { okaStreak = 0; play('ng'); }
                    oEl.querySelectorAll('.dl-oka-opt').forEach((b, idx) => {
                        b.disabled = true;
                        if (idx === okaCur.ansIdx) b.classList.add('ok');
                        else if (idx === pick) b.classList.add('ng');
                    });
                    if (stat) stat.textContent = `連続 ${okaStreak} ／ 累計 ${okaOk}/${okaTry}`;
                    if (eEl) {
                        eEl.className = `dl-oka-exp show ${ok ? 'ok' : 'ng'}`;
                        eEl.innerHTML = `<strong>${ok ? `⭕ 正解！（${okaStreak}連続）` : '❌ 惜しい！下の解説を見てリベンジ！'}</strong> ${okaCur.exp}`;
                    }
                });
            });
        }
    }

    function mountOkawariPanel() {
        if (!dlCfg || typeof dlCfg.okawariGen !== 'function') return;
        const list = document.getElementById('quiz-list');
        if (!list || !list.parentElement || document.getElementById('dl-okawari-box')) return;
        const box = document.createElement('div');
        box.id = 'dl-okawari-box';
        box.className = 'dl-okawari-box';
        box.innerHTML = `
            <div class="dl-oka-head">
                <span class="dl-oka-title">♾️ ランダムおかわり特訓（毎回ちがう問題！）</span>
                <span class="dl-oka-stat" id="dl-oka-stat">連続 0 ／ 累計 0/0</span>
            </div>
            <div class="dl-oka-q" id="dl-oka-q"></div>
            <div class="dl-oka-opts" id="dl-oka-opts"></div>
            <div class="dl-oka-exp" id="dl-oka-exp"></div>
            <div class="dl-oka-foot"><button type="button" class="dl-oka-next" id="dl-oka-next">▶ もう1問おかわり！</button></div>
        `;
        list.insertAdjacentElement('afterend', box);
        document.getElementById('dl-oka-next')?.addEventListener('click', () => {
            play('click');
            renderOkawariQuestion();
        });
        renderOkawariQuestion();
    }

    function mountStageTodos() {
        if (!dlCfg || !dlCfg.stageTodos) return;
        Object.keys(dlCfg.stageTodos).forEach((sKey) => {
            const stNum = Number(sKey);
            const items = dlCfg.stageTodos[sKey];
            if (!Array.isArray(items) || !items.length) return;
            const head = document.querySelector(`#stage-${stNum} .stage-head`);
            if (!head || document.getElementById(`dl-todo-${stNum}`)) return;
            todoState[stNum] = items.map(() => false);
            const strip = document.createElement('div');
            strip.id = `dl-todo-${stNum}`;
            strip.className = 'dl-todo-strip';
            head.insertAdjacentElement('afterend', strip);
            renderStageTodo(stNum);
        });
    }

    function renderStageTodo(stNum) {
        if (!dlCfg || !dlCfg.stageTodos || !dlCfg.stageTodos[stNum]) return;
        const strip = document.getElementById(`dl-todo-${stNum}`);
        if (!strip) return;
        const items = dlCfg.stageTodos[stNum];
        const doneArr = todoState[stNum] || [];
        strip.innerHTML = items.map((label, idx) => {
            const done = Boolean(doneArr[idx]);
            return `<span class="dl-todo-item ${done ? 'done' : ''}">${done ? '☑' : '☐'} ${esc(label)}</span>`;
        }).join('');
    }

    function mountWeaponsBox() {
        if (!dlCfg || !Array.isArray(dlCfg.weapons) || !dlCfg.weapons.length) return;
        const slot = document.getElementById('passcode-slot');
        if (!slot || !slot.parentElement || document.getElementById('dl-weapons-box')) return;
        const box = document.createElement('div');
        box.id = 'dl-weapons-box';
        box.className = 'dl-weapons-box';
        box.innerHTML = `
            <div class="dl-wep-head">🎒 今日手に入れた ${dlCfg.weapons.length}つの必殺公式カード</div>
            <div class="dl-wep-grid">
                ${dlCfg.weapons.map((w, i) => `
                    <div class="dl-wep-card">
                        <div class="dl-wep-tag">武器 ${i + 1}｜${esc(w.title)}</div>
                        <div class="dl-wep-formula">${w.formula}</div>
                        <div class="dl-wep-tip">${esc(w.tip)}</div>
                    </div>
                `).join('')}
            </div>
        `;
        slot.parentElement.insertBefore(box, slot);
    }

    const LegoDeepLearn = {
        init(cfg) {
            dlCfg = cfg || {};
            mountStageTodos();
            mountQuizBar();
            decorateQuizCards();
            applyTrapAll();
            applyFocusAndFilter();
            mountOkawariPanel();
            mountWeaponsBox();
        },

        onAnswer(qi, isCorrect) {
            if (isCorrect) wrongSet.delete(qi);
            else wrongSet.add(qi);
            const card = document.getElementById(`qcard-${qi}`);
            const st = card ? card.querySelector('.q-head span:last-child') : null;
            if (st) st.textContent = isCorrect ? '正解 ✓' : '要復習';
            applyFocusAndFilter();
        },

        markTodo(stageNum, idx) {
            if (!todoState[stageNum]) return;
            if (idx >= 0 && idx < todoState[stageNum].length && !todoState[stageNum][idx]) {
                todoState[stageNum][idx] = true;
                renderStageTodo(stageNum);
            }
        },

        _debugOkawari(n = 20) {
            if (!dlCfg || typeof dlCfg.okawariGen !== 'function') return [];
            const out = [];
            for (let i = 0; i < n; i++) {
                const q = dlCfg.okawariGen();
                out.push({
                    len: Array.isArray(q.opts) ? q.opts.length : 0,
                    uniq: Array.isArray(q.opts) ? new Set(q.opts).size : 0,
                    ansIdx: q.ansIdx,
                    hasBad: /NaN|undefined|null|\$/.test(String(q.qHtml || '') + String(q.exp || '') + (q.opts || []).join('')),
                    expLen: String(q.exp || '').length
                });
            }
            return out;
        }
    };

    window.LegoDeepLearn = LegoDeepLearn;
})();
