  document.addEventListener("DOMContentLoaded", () => {
        let hasInteracted = false;
        ['click', 'touchstart'].forEach(e => window.addEventListener(e, () => hasInteracted = true, { once: true, passive: true }));

        // 0. DOM 元素快取 (優化：統一快取，避免重複查詢 DOM 消耗效能)
        const $ = id => document.getElementById(id);
        const els = {
            menuToggle: $('menuToggle'), navLinks: $('navLinks'), 
            track: $('zoomTrack'), card: $('heroCard'), navbar: $('globalNavbar'), reveal: $('revealContainer'),
            vContainer: $('heroVideoContainer'), video: $('heroVideo'), content: $('heroContent'),
            hintLine: $('scrollHintLine'), caption: $('zoomCaptionSide'),
            searchIn: $('searchInput'), searchSugg: $('searchSuggestions'), searchIcon: document.querySelector('.search-icon'), voiceBtn: $('voiceBtn')
        };
        const cards = document.querySelectorAll('.result-card');
        const allLinks = Array.from(document.querySelectorAll('a'));

        // 1. 漢堡選單控制
        if (els.menuToggle && els.navLinks) {
            const toggleMenu = (forceClose = false) => {
                const isActive = !forceClose && els.menuToggle.classList.toggle('active');
                els.navLinks.classList.toggle('active', isActive);
            };
            els.menuToggle.addEventListener('click', e => { e.stopPropagation(); toggleMenu(); });
            els.navLinks.querySelectorAll('a').forEach(link => link.addEventListener('click', () => toggleMenu(true)));
            document.addEventListener('click', e => { if (!els.navLinks.contains(e.target) && !els.menuToggle.contains(e.target)) toggleMenu(true); });
        }

        // 2. 探照燈流光卡片交互 (CSS 變數追蹤)
        const mouse = { x: null, y: null };
        window.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
        window.addEventListener('mouseleave', () => { mouse.x = mouse.y = null; });

        cards.forEach(card => {
            card.addEventListener('mousemove', e => {
                const rect = card.getBoundingClientRect();
                card.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
                card.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
            });
        });

        // 3. 背景粒子背景群 (Canvas 動畫)
        class NetworkCanvas {
            constructor(id, isDark, count) {
                this.canvas = $(id);
                if (!this.canvas) return;
                this.ctx = this.canvas.getContext('2d');
                this.isDark = isDark; this.nodes = []; this.isActive = false;
                
                const resize = () => {
                    this.width = this.canvas.width = window.innerWidth;
                    this.height = this.canvas.height = this.isDark ? (document.querySelector('.second-section')?.offsetHeight || window.innerHeight) : window.innerHeight;
                };
                resize(); window.addEventListener('resize', resize, { passive: true });
                
                for (let i = 0; i < count; i++) {
                    const r = Math.random() * 2 + 0.6;
                    this.nodes.push({
                        x: Math.random() * this.width, y: Math.random() * this.height,
                        vx: (Math.random() - 0.5) * 0.2, vy: (Math.random() - 0.5) * 0.2,
                        r, alpha: Math.max(0.12, r / 2.6), color: Math.random() > 0.4 ? '255, 255, 255' : '211, 84, 0'
                    });
                }
                
                new IntersectionObserver(entries => {
                    entries.forEach(e => {
                        const wasActive = this.isActive; this.isActive = e.isIntersecting;
                        if (this.isActive && !wasActive) this.animate();
                    });
                }, { threshold: 0.01 }).observe(this.canvas);
            }

            animate() {
                if (!this.isActive) return;
                this.ctx.clearRect(0, 0, this.width, this.height);
                this.ctx.globalCompositeOperation = 'screen';
                const rect = this.canvas.getBoundingClientRect();

                this.nodes.forEach((n, i) => {
                    n.x += n.vx; n.y += n.vy;
                    if (mouse.x !== null) {
                        const dx = (mouse.x - rect.left) - n.x, dy = (mouse.y - rect.top) - n.y, dist = Math.hypot(dx, dy);
                        if (dist < 180) {
                            const force = Math.pow((180 - dist) / 180, 2) * 1.3;
                            n.x -= (dx / dist) * force; n.y -= (dy / dist) * force;
                        }
                    }
                    if (n.x < 0 || n.x > this.width) n.vx *= -1;
                    if (n.y < 0 || n.y > this.height) n.vy *= -1;

                    this.ctx.beginPath(); this.ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
                    this.ctx.fillStyle = `rgba(${n.color}, ${n.alpha * 0.5})`; this.ctx.fill();

                    for (let j = i + 1; j < this.nodes.length; j++) {
                        const n2 = this.nodes[j], dist = Math.hypot(n.x - n2.x, n.y - n2.y);
                        if (dist < 160) {
                            this.ctx.beginPath(); this.ctx.moveTo(n.x, n.y); this.ctx.lineTo(n2.x, n2.y);
                            this.ctx.strokeStyle = `rgba(${n.color}, ${Math.pow(1 - (dist / 160), 1.5) * 0.25})`;
                            this.ctx.lineWidth = 0.6; this.ctx.stroke();
                        }
                    }
                });
                this.ctx.globalCompositeOperation = 'source-over';
                requestAnimationFrame(() => this.animate());
            }
        }
        new NetworkCanvas('darkNetworkCanvas', true, 35);

        // 4. Apple 滾動縮放卡片核心動畫
        let cacheH = window.innerHeight, cacheTop = els.track?.offsetTop || 0, cacheTrackH = els.track?.offsetHeight || 0;
        let lastNavDark = null, lastReveal = null, targetP = 0, currP = 0, isSnapping = false, snapTid, prevY = window.scrollY;

        if (els.video) { els.video.muted = true; els.video.play().catch(()=>{}); }

        window.addEventListener('resize', () => {
            cacheH = window.innerHeight;
            if (els.track) { cacheTop = els.track.offsetTop; cacheTrackH = els.track.offsetHeight; }
        }, { passive: true });

        window.addEventListener('scroll', () => {
            const curY = window.scrollY, isDown = curY > prevY; prevY = curY;
            if (!isSnapping && els.track) {
                clearTimeout(snapTid);
                snapTid = setTimeout(() => {
                    const range = cacheTrackH - cacheH;
                    if (range > 0) {
                        const p = (curY - cacheTop) / range;
                        if (p > 0.05 && p < 0.45) {
                            isSnapping = true;
                            window.scrollTo({ top: cacheTop + (isDown ? 0.55 : 0) * range, behavior: 'smooth' });
                            setTimeout(() => isSnapping = false, 800);
                        }
                    }
                }, 150);
            }
        }, { passive: true });

        const renderScrollAni = () => {
            if (els.track) targetP = Math.max(0, Math.min(1, (window.scrollY - cacheTop) / (cacheTrackH - cacheH)));
            currP += (targetP - currP) * 0.035;
            if (window.scrollY <= 0) currP = targetP = 0;
            const p = currP, isMobile = window.innerWidth <= 767;

            const isNavDark = p >= 0.18, isReveal = p > 0.65;
            if (isNavDark !== lastNavDark) { els.navbar?.classList.toggle('scrolled-dark', isNavDark); lastNavDark = isNavDark; }
            if (isReveal !== lastReveal) { els.reveal?.classList.toggle('active', isReveal); lastReveal = isReveal; }

            if (els.content) {
                const op = Math.max(0, 1 - (p / 0.14));
                els.content.style.setProperty('opacity', op, 'important');
                els.content.style.setProperty('transform', `translate(-50%, calc(-50% + ${p * 100}px))`, 'important');
                els.content.style.visibility = op === 0 ? 'hidden' : 'visible';
            }

            if (els.vContainer) {
                const vProg = Math.min(1, p / 0.3);
                els.vContainer.style.setProperty('--overlay-alpha', Math.max(0, 1 - vProg), 'important');
                els.vContainer.style.filter = `blur(${Math.max(0, 20 * (1 - vProg))}px) brightness(${0.9 + vProg * 0.1})`;
            }

            if (els.video) {
                const targetMuted = !(p > 0.12 && p < 0.9 && hasInteracted);
                const targetVol = targetMuted ? 0 : (p <= 0.6 ? 1 : Math.max(0, 1 - ((p - 0.6) / 0.3)));
                if (els.video.muted !== targetMuted) els.video.muted = targetMuted;
                if (Math.abs(els.video.volume - targetVol) > 0.02) els.video.volume = targetVol;
            }

            if (els.hintLine) {
                const op = Math.max(0, 1 - (p / 0.1));
                els.hintLine.style.opacity = op;
                els.hintLine.style.transform = `translate3d(-50%, ${p * -20}px, 0)`;
                els.hintLine.style.visibility = op === 0 ? 'hidden' : 'visible';
            }

            if (els.card) {
                let s = els.card.style;
                let ease = p <= 0.18 ? 0 : (p <= 0.55 ? -(Math.cos(Math.PI * ((p - 0.18) / 0.37)) - 1) / 2 : 1);
                
                s.opacity = 1;
                s.border = p > 0.18 ? `1px solid rgba(255, 255, 255, ${isMobile ? 0.1 : 0.12 * ease})` : '1px solid transparent';
                
                if (isMobile) {
                    s.height = p <= 0.18 ? '100vh' : `calc(100vh - (100vh - 56.25vw) * ${ease})`;
                    s.transform = `translate3d(0px, ${-(cacheH * 0.15) * ease}px, 0px)`;
                    s.borderRadius = p > 0.18 ? `${16 * ease}px` : '0px'; 
                    s.boxShadow = p > 0.18 ? `0 20px 50px rgba(0,0,0,0.5), 0 0 40px rgba(211,84,0, ${0.12 * ease})` : 'none';
                } else {
                    let scale = 1 - (0.4 * ease);
                    s.height = '100vh'; 
                    s.borderRadius = `${(24 * ease) / scale}px`;
                    s.transform = `scale(${scale}) translate3d(0px, ${-6 * ease}vh, 0px)`;
                    s.boxShadow = p > 0.18 ? `0 30px 60px rgba(0,0,0,0.6), 0 0 50px rgba(211,84,0, ${0.15 * ease})` : 'none';
                }
            }

            if (els.caption) {
                let ease = p <= 0.35 ? 0 : (p <= 0.55 ? -(Math.cos(Math.PI * ((p - 0.35) / 0.2)) - 1) / 2 : 1);
                els.caption.style.opacity = ease;
                els.caption.style.visibility = ease === 0 ? 'hidden' : 'visible';
                els.caption.style.transform = `translateX(-50%) translate3d(0, ${20 * (1 - ease)}px, 0)`;
            }
            requestAnimationFrame(renderScrollAni);
        };
        requestAnimationFrame(renderScrollAni);

        // 5. 搜尋與語音核心邏輯
        const escapeRegExp = str => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const getKws = () => Array.from(new Set(['取得API KEY','設定教學','資源入口','服務狀態','可用模型','GPU 算力申請','資料隱私','一鍵快速審查', 
            ...allLinks.concat(Array.from(document.querySelectorAll('.result-card h3'))).map(el => el.innerText.trim()).filter(t => t.length > 1 && t !== '首頁')]));

        const doSearch = kw => {
            els.searchSugg?.classList.remove('active');
            if (!kw) return cards.forEach(c => c.style.display = 'flex');
            
            const lkw = kw.toLowerCase();
            const link = allLinks.find(el => el.innerText.trim() === kw);
            if (link) return link.click();

            let hasMatch = false;
            cards.forEach(c => {
                const match = [c.querySelector('h3'), c.querySelector('p')].some(el => el?.innerText.toLowerCase().includes(lkw));
                c.style.display = match ? 'flex' : 'none';
                if (match) hasMatch = true;
            });
            if (hasMatch) document.querySelector('.second-section')?.scrollIntoView({ behavior: 'smooth' });
        };

        if (els.searchIn) {
            els.searchIn.addEventListener('input', e => {
                const val = e.target.value.trim();
                if (val && els.searchSugg) {
                    const filtered = getKws().filter(k => k.toLowerCase().includes(val.toLowerCase()));
                    const esc = escapeRegExp(val);
                    els.searchSugg.innerHTML = filtered.length 
                        ? filtered.map(item => `<li data-value="${item}">${item.replace(new RegExp(esc, 'gi'), m => `<span class="highlight">${m}</span>`)}</li>`).join('') 
                        : `<li class="no-result">搜尋："${val}" (按 Enter 搜尋)</li>`;
                    els.searchSugg.classList.add('active');
                } else { els.searchSugg?.classList.remove('active'); doSearch(''); }
            });
            els.searchIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doSearch(els.searchIn.value.trim()); els.searchIn.blur(); } });
        }

        if (els.searchSugg) els.searchSugg.addEventListener('click', e => {
            const li = e.target.closest('li');
            if (li && !li.classList.contains('no-result')) doSearch(els.searchIn.value = li.dataset.value);
        });

        if (els.searchIcon) { els.searchIcon.style.cursor = 'pointer'; els.searchIcon.addEventListener('click', () => doSearch(els.searchIn?.value.trim())); }
        document.addEventListener('click', e => { if(!$('searchContainer')?.contains(e.target)) els.searchSugg?.classList.remove('active'); });

        // 語音輸入
        if (els.voiceBtn && els.searchIn) {
            const SpeechRec = window.SpeechRecognition || window.webkitRecognition || window.webkitSpeechRecognition;
            if (SpeechRec) {
                const rec = new SpeechRec(); rec.lang = 'zh-TW'; rec.continuous = false;
                const toggleL = (isL, txt) => { els.voiceBtn.classList.toggle('listening', isL); els.searchIn.placeholder = txt; };
                els.voiceBtn.addEventListener('click', () => els.voiceBtn.classList.contains('listening') ? rec.stop() : rec.start());
                rec.onstart = () => toggleL(true, "聆聽中...");
                rec.onend = rec.onerror = () => toggleL(false, "搜尋高科 iAI");
                rec.onresult = e => doSearch(els.searchIn.value = e.results[0][0].transcript);
            } else els.voiceBtn.addEventListener('click', () => alert('您的瀏覽器不支援語音搜尋。'));
        }

        // 6. 訪客計數器
        fetch('https://api.counterapi.dev/v1/ray-shop-5566/visits/up')
            .then(r => r.ok ? r.json() : Promise.reject())
            .then(d => $('visitorCount').innerText = (d.value || d.count || 0).toLocaleString())
            .catch(() => $('visitorCount').innerText = '系統維護中');
    });
    let tokenClient;

window.onload = function () {
    // 初始化 Google 登入客戶端
    tokenClient = google.accounts.oauth2.initTokenClient({
        // ⚠️ 請把下面這行換成你在 Google 申請到的 Client ID
        client_id: '1037890145846-92t34jtt5dcvts8il88mi1fb9mqg59bb.apps.googleusercontent.com', 
        scope: 'https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email',
        callback: async (tokenResponse) => {
            if (tokenResponse && tokenResponse.access_token) {
                // 登入成功，拿 access_token 向 Google 請求使用者資料
                try {
                    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                        headers: { Authorization: `Bearer ${tokenResponse.access_token}` }
                    });
                    const userData = await res.json();
                    
                    // 【紀錄狀態】把資料存入 localStorage，切換頁面就不會掉了！
                    localStorage.setItem("isLoggedIn", "true");
                    localStorage.setItem("userName", userData.name);
                    localStorage.setItem("userPicture", userData.picture);

                    alert(`登入成功！歡迎 ${userData.name}`);
                    
                    // 登入成功後，看你要跳轉到哪一頁（例如：Alcoding.html）
                    window.location.href = "Alcoding.html"; 
                } catch (error) {
                    console.error("取得 Google 使用者資料失敗:", error);
                }
            }
        },
    });

    // 幫你的自訂按鈕綁定點擊事件
    document.getElementById('google-login-btn').addEventListener('click', () => {
        tokenClient.requestAccessToken(); // 觸發 Google 登入彈出視窗
    });
};