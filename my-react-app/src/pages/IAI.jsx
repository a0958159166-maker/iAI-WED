import React, { useEffect, useState, useCallback, useLayoutEffect, useRef } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import './IAI.css';
import { Link, useNavigate } from 'react-router-dom';
import FAQPage from './FAQ';

const ADMIN_EMAILS = [
  'c113118128@nkust.edu.tw', 
  'teacher-mail@nkust.edu.tw'
];

const API_BASE_URL = '/iaibackend/api/announcements';
const AUTH_API_URL = '/iaibackend/api/auth/google';
const VIDEOS_API_URL = '/iaibackend/api/videos';
const VIDEOS_AUTH_TOKEN = 'GlsuZvU7H9ZEo7HPH56iWz7PoTldCG4b'; // 與教學中心頁面（Setting.jsx）共用同一組後端認證 token

function IAI() {
  const navigate = useNavigate();

  const [user, setUser] = useState({
    isLoggedIn: false,
    name: '',
    email: '',
    picture: ''
  });
  
  // ✅ 【新增】登入跳頁 loading 狀態
  const [isRedirecting, setIsRedirecting] = useState(false);

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const [announcements, setAnnouncements] = useState([]);
  const [annLoading, setAnnLoading] = useState(true);

  // 🎬 教學中心卡片：最新影片（取自後端 /api/videos，id 最大者視為最新）
  const [latestVideo, setLatestVideo] = useState(null);
  const [videoLoading, setVideoLoading] = useState(true);

  // 🧭 新手教學引導（Onboarding Tour）狀態
  const [isTourActive, setIsTourActive] = useState(false);
  const [currentTourStep, setCurrentTourStep] = useState(0);
  const [spotlightRect, setSpotlightRect] = useState(null); // { top, left, width, height }
  const [tourCardStyle, setTourCardStyle] = useState(null); // 卡片定位，null 時不渲染
  const featureStepsRef = useRef(null); // 🎯「取得 API KEY / 教學中心」雙卡片區 ref
  const tourCardRef = useRef(null); // 🎯 教學卡片本體 ref，用來量測其真實渲染高度，避免用猜測值導致卡片溢出視窗

  // 🚌 新手引導步驟定義
  const tourSteps = [
    {
      title: '👋 歡迎來到高科 iAI',
      content: '這裡是高科大專屬的智慧校園入口！讓我們花一點時間，快速認識首頁的幾個重要功能。',
      position: 'center'
    },
    {
      element: '#globalNavbar .logo-container',
      title: '🏠 隨時回到首頁',
      content: '點擊左上角的 Logo，無論瀏覽到哪個頁面都能快速返回首頁。',
      position: 'bottom'
    },
    {
      element: '#searchContainer',
      title: '🔍 智慧搜尋與語音輸入',
      content: '輸入關鍵字即可快速搜尋頁面內容與公告，點擊右側麥克風還能直接用語音查詢！',
      position: 'bottom'
    },
    {
      element: '.btn-google-login, .user-avatar-container-dropdown',
      title: '👤 Google 帳號登入',
      content: '使用高科大 Google 帳號登入後，即可一鍵申請 API KEY、同步個人頭像並使用完整服務。',
      position: 'left'
    },
    {
      elementRef: 'featureSteps', // 使用 ref 精準定位，避免 CSS selector 失效
      title: '🚀 兩步驟快速上手',
      content: '只要「取得 API KEY」並前往「教學中心」閱讀圖文指南，就能立即串接強大的 AI 算力資源。',
      position: 'top'
    },
    {
      element: '.footer-nav',
      title: '📎 頁尾快速連結',
      content: '頁尾整理了如何開始、資源連結、服務入口與公告中心等捷徑，需要時隨時可以回來查看。',
      position: 'top'
    }
  ];

  const fetchAnnouncements = useCallback(async () => {
    try {
      setAnnLoading(true);
      const res = await fetch(API_BASE_URL);
      if (!res.ok) throw new Error('無法取得公告');
      const data = await res.json();
      const sortedData = data.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      setAnnouncements(sortedData);
    } catch (error) {
      console.error('取得公告 API 失敗，詳細原因：', error.message, error);
    } finally {
      setAnnLoading(false);
    }
  }, []);

  // 🎬 從後端取得影片清單，挑出 id 最大（最新新增）的一支顯示在教學中心卡片
  const fetchLatestVideo = useCallback(async () => {
    try {
      setVideoLoading(true);
      const res = await fetch(VIDEOS_API_URL, {
        method: 'GET',
        headers: {
          'accept': 'application/json',
          'authentication': VIDEOS_AUTH_TOKEN
        }
      });
      if (!res.ok) throw new Error(`HTTP 錯誤狀態碼: ${res.status}`);
      const data = await res.json();

      if (Array.isArray(data) && data.length > 0) {
        const newest = data.reduce((a, b) => (Number(b.id) > Number(a.id) ? b : a));

        const ytId =
          newest.youtube_id ||
          newest.youtube_url?.match(
            /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([^\s&?/]+)/
          )?.[1] ||
          null;

        setLatestVideo({
          title: newest.title || '未命名教學影片',
          cover: ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : null,
          url: newest.youtube_url || (ytId ? `https://www.youtube.com/watch?v=${ytId}` : '/setting')
        });
      } else {
        setLatestVideo(null);
      }
    } catch (error) {
      console.error('取得最新影片失敗，詳細原因：', error.message, error);
      setLatestVideo(null);
    } finally {
      setVideoLoading(false);
    }
  }, []);

  useEffect(() => {
    const storedLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
    const storedName = localStorage.getItem('userName');
    const storedEmail = localStorage.getItem('userEmail');
    const storedPicture = localStorage.getItem('userPicture');

    if (storedLoggedIn && storedName) {
      setUser({
        isLoggedIn: true,
        name: storedName,
        email: storedEmail || '',
        picture: storedPicture || ''
      });
    }

    fetchAnnouncements();
    fetchLatestVideo();

    // 🧭 自動偵測是否需要啟動新手教學（僅首次訪問時）
    const isTourCompleted = localStorage.getItem('iai_home_tour_completed');
    if (!isTourCompleted) {
      setTimeout(() => {
        setCurrentTourStep(0);
        setIsTourActive(true);
      }, 1200); // 延遲等待首頁進場動畫與滾動還原後再優雅滑入
    }
  }, [fetchAnnouncements, fetchLatestVideo]);

  // 🔒 教學啟動時鎖定整頁畫面，避免使用者捲動造成 spotlight 與目標元素錯位
  useEffect(() => {
    if (isTourActive) {
      const originalOverflow = document.body.style.overflow;
      const originalPaddingRight = document.body.style.paddingRight;

      const scrollBarWidth = window.innerWidth - document.documentElement.clientWidth;
      document.body.style.overflow = 'hidden';
      if (scrollBarWidth > 0) {
        document.body.style.paddingRight = `${scrollBarWidth}px`;
      }

      return () => {
        document.body.style.overflow = originalOverflow;
        document.body.style.paddingRight = originalPaddingRight;
      };
    }
  }, [isTourActive]);

  // 🎛️ 步驟切換時，等畫面捲動靜止後量測目標位置 → 暫時隱藏渲染卡片量出真實高度 → 算出不會溢出視窗的最終位置
  useLayoutEffect(() => {
    if (!isTourActive) return;

    const CARD_W = 380;
    const GAP = 16;
    const PAD = 10;
    const EDGE = 12; // 卡片與視窗邊緣的最小安全距離
    const refMap = { featureSteps: featureStepsRef };

    // 切換步驟先清空，舊卡片消失
    setSpotlightRect(null);
    setTourCardStyle(null);

    const step = tourSteps[currentTourStep];
    if (!step) return;

    // 🌟 整體歡迎畫面：不聚焦任何元素，卡片置中顯示，沒有聚光燈挖洞
    if (step.position === 'center') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const timer = setTimeout(() => {
        setTourCardStyle({
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: CARD_W,
        });
      }, 300);
      return () => clearTimeout(timer);
    }

    let element = null;
    if (step.elementRef && refMap[step.elementRef]?.current) {
      element = refMap[step.elementRef].current;
    } else if (step.element) {
      element = document.querySelector(step.element);
    }

    if (!element) {
      setTourCardStyle({ bottom: 36, left: '50%', transform: 'translateX(-50%)', width: CARD_W });
      return;
    }

    element.scrollIntoView({ behavior: 'smooth', block: 'center' });

    // 不用固定的猜測等待時間（不同瀏覽器/頁面高度耗時不同），
    // 改成監聽 scroll 事件，偵測到真正停止捲動（一段時間內沒有新的 scroll 事件）才量測。
    let settleTimer = null;
    let safetyTimer = null;
    let rafId = null;
    let measured = false;

    const finalizePosition = (sRect, pos) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const cx = sRect.left + sRect.width / 2;

      // 🎯 用卡片的真實渲染高度（量到的，不是猜測值）來決定是否放得下、放哪裡
      const cardEl = tourCardRef.current;
      const realCardH = cardEl ? cardEl.getBoundingClientRect().height : 0;

      let card = { width: CARD_W };

      const placeHorizontal = () => Math.max(EDGE, Math.min(cx - CARD_W / 2, vw - CARD_W - EDGE));

      if (pos === 'bottom') {
        let top = sRect.top + sRect.height + GAP;
        // 若放下方會超出視窗底部，往上收（clamp），確保卡片完整可見
        top = Math.min(top, vh - realCardH - EDGE);
        top = Math.max(top, EDGE);
        card = { ...card, top, left: placeHorizontal() };
      } else if (pos === 'top') {
        const availableAbove = sRect.top - GAP;
        const availableBelow = vh - (sRect.top + sRect.height) - GAP;
        // 上方空間足夠放下真實高度的卡片 → 貼在上方；否則改放下方
        if (realCardH > 0 && availableAbove >= realCardH + EDGE) {
          let top = sRect.top - GAP - realCardH;
          top = Math.max(top, EDGE);
          card = { ...card, top, left: placeHorizontal() };
        } else if (realCardH > 0 && availableBelow >= realCardH + EDGE) {
          card = { ...card, top: sRect.top + sRect.height + GAP, left: placeHorizontal() };
        } else {
          // 上下都不夠完整放下：選空間較大的一側，並 clamp 在視窗內，確保至少不溢出
          if (availableAbove >= availableBelow) {
            let top = Math.max(EDGE, sRect.top - GAP - realCardH);
            card = { ...card, top, left: placeHorizontal() };
          } else {
            let top = Math.min(sRect.top + sRect.height + GAP, vh - realCardH - EDGE);
            top = Math.max(top, EDGE);
            card = { ...card, top, left: placeHorizontal() };
          }
        }
      } else if (pos === 'right') {
        let top = Math.max(EDGE, Math.min(sRect.top + sRect.height / 2 - realCardH / 2, vh - realCardH - EDGE));
        card = { ...card, top, left: sRect.left + sRect.width + GAP };
      } else if (pos === 'left') {
        let top = Math.max(EDGE, Math.min(sRect.top + sRect.height / 2 - realCardH / 2, vh - realCardH - EDGE));
        let left = sRect.left - CARD_W - GAP;
        if (left < EDGE) {
          card = { ...card, top: Math.min(sRect.top + sRect.height + GAP, vh - realCardH - EDGE), left: placeHorizontal() };
        } else {
          card = { ...card, top, left };
        }
      }

      setTourCardStyle(card);
    };

    const measure = () => {
      if (measured) return;
      measured = true;
      window.removeEventListener('scroll', onScroll, true);
      clearTimeout(settleTimer);
      clearTimeout(safetyTimer);

      const rect = element.getBoundingClientRect();
      const pos = step.position;

      const sRect = {
        top:    rect.top    - PAD,
        left:   rect.left   - PAD,
        width:  rect.width  + PAD * 2,
        height: rect.height + PAD * 2,
      };

      setSpotlightRect(sRect);

      // 第一階段：先把卡片渲染在視窗內但隱藏，純粹是為了量出真實高度
      // （fixed 定位 + visibility:hidden 不影響佈局流，可放心拿任意暫定座標）
      setTourCardStyle({ width: CARD_W, top: 0, left: 0, visibility: 'hidden' });

      // 第二階段：等隱藏卡片完成渲染後（下一個 frame）量測真實高度，再算出最終位置並顯示
      rafId = requestAnimationFrame(() => {
        rafId = requestAnimationFrame(() => {
          finalizePosition(sRect, pos);
        });
      });
    };

    const onScroll = () => {
      clearTimeout(settleTimer);
      // 持續捲動中，每次捲動事件都重新倒數；停止捲動 150ms 後才視為靜止
      settleTimer = setTimeout(measure, 150);
    };

    window.addEventListener('scroll', onScroll, true);
    // 初始也排一次倒數，因為 smooth scroll 開始時可能尚未觸發第一個 scroll 事件
    settleTimer = setTimeout(measure, 150);
    // 安全網：萬一完全沒有捲動（元素已在可視範圍內、不會觸發 scroll 事件），最長 1000ms 後強制量測一次
    safetyTimer = setTimeout(measure, 1000);

    return () => {
      window.removeEventListener('scroll', onScroll, true);
      clearTimeout(settleTimer);
      clearTimeout(safetyTimer);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [currentTourStep, isTourActive]);

  const handleNextTour = () => {
    if (currentTourStep < tourSteps.length - 1) {
      setCurrentTourStep(prev => prev + 1);
    } else {
      handleCloseTour();
    }
  };

  const handlePrevTour = () => {
    if (currentTourStep > 0) {
      setCurrentTourStep(prev => prev - 1);
    }
  };

  const handleCloseTour = () => {
    setIsTourActive(false);
    localStorage.setItem('iai_home_tour_completed', 'true');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // 🔄「重新觀看導覽」：先平滑捲回頁面最上方，待捲動完成後再啟動導覽
  const handleRestartTour = () => {
    setIsMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => {
      setCurrentTourStep(0);
      setIsTourActive(true);
    }, 500);
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    try {
      const idToken = credentialResponse.credential;

      console.log('[Auth] Google idToken 取得：', idToken ? '✅ 有值' : '❌ 空值');
      if (!idToken) {
        alert('無法取得 Google Token，請重新登入');
        return;
      }

      console.log('[Auth] 正在呼叫後端 API：', AUTH_API_URL);

      const authRes = await fetch(AUTH_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ Token: idToken }),
      });

      console.log('[Auth] 後端回應狀態碼：', authRes.status);

      if (!authRes.ok) {
        let errMsg = `HTTP ${authRes.status}`;
        try {
          const errData = await authRes.json();
          console.error('[Auth] 後端錯誤回應：', errData);
          errMsg = errData.message || errData.error || errMsg;
        } catch (_) {}

        if (authRes.status === 401) {
          alert(`登入失敗：帳號未授權。\n請確認使用 @nkust.edu.tw 網域信箱登入。\n（${errMsg}）`);
        } else {
          alert(`登入失敗（${errMsg}），請稍後再試`);
        }
        return;
      }

      const authData = await authRes.json();
      console.log('[Auth] 後端成功回應：', authData);

      if (authData.success) {
        localStorage.setItem("jwtToken", authData.token);

        // ✅ 【修正1】把後端回傳的使用者資料存進 localStorage & 同步更新 state，頭像立即顯示
        const userInfo = authData.user || {};
        localStorage.setItem('isLoggedIn', 'true');
        localStorage.setItem('userName', userInfo.name || '已登入用戶');
        localStorage.setItem('userEmail', userInfo.email || '');
        localStorage.setItem('userPicture', userInfo.picture || userInfo.pict || '');

        setUser({
          isLoggedIn: true,
          name: userInfo.name || '已登入用戶',
          email: userInfo.email || '',
          picture: userInfo.picture || userInfo.pict || ''
        });

        // ✅ 【修正2】顯示跳頁 loading，讓使用者知道正在跳轉
        setIsRedirecting(true);

        // 短暫延遲讓畫面更新後再跳頁，視覺上更流暢
        setTimeout(() => {
          window.location.href = 'https://www.iai.nkust.edu.tw/portal/check';
        }, 800);

      } else {
        alert(`登入驗證失敗：${authData.message || '請稍後再試'}`);
      }
    } catch (error) {
      console.error("呼叫登入 API 失敗:", error);
      alert('登入驗證失敗，請稍後再試');
    }
  };

  const handleGoogleError = () => {
    console.error('Google 登入失敗');
    alert('Google 登入失敗，請稍後再試');
  };

  const logout = () => {
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("userName");
    localStorage.removeItem("userEmail");
    localStorage.removeItem("userPicture");
    localStorage.removeItem("jwtToken");
    setUser({ isLoggedIn: false, name: '', email: '', picture: '' });
    setIsUserMenuOpen(false);
    alert('已成功登出');
  };

  const isAdmin = ADMIN_EMAILS.includes(user.email);

  useEffect(() => {
    let hasInteracted = false;
    const handleInteraction = () => { hasInteracted = true; };
    ['click', 'touchstart'].forEach(e => window.addEventListener(e, handleInteraction, { once: true, passive: true }));

    const $ = id => document.getElementById(id);
    const els = {
        card: $('heroCard'), navbar: $('globalNavbar'), reveal: $('revealContainer'),
        vContainer: $('heroVideoContainer'), video: $('heroVideo'), content: $('heroContent'),
        hintLine: $('scrollHintLine'), caption: $('zoomCaptionSide'),
        searchIn: $('searchInput'), searchSugg: $('searchSuggestions'), searchIcon: document.querySelector('.search-icon'), voiceBtn: $('voiceBtn'),
    };
    const cards = document.querySelectorAll('.result-card');
    const allLinks = Array.from(document.querySelectorAll('a'));

    const handleGlobalClick = (e) => {
      if (!e.target.closest('.user-avatar-container-dropdown')) {
        setIsUserMenuOpen(false);
      }
      if (!e.target.closest('#globalNavbar')) {
        setIsMobileMenuOpen(false);
      }
    };
    document.removeEventListener('click', handleGlobalClick);
    document.addEventListener('click', handleGlobalClick);

    const mouse = { x: null, y: null };
    const handleMouseMove = e => { mouse.x = e.clientX; mouse.y = e.clientY; };
    const handleMouseLeave = () => { mouse.x = mouse.y = null; };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mouseleave', handleMouseLeave);

    cards.forEach(card => {
        card.addEventListener('mousemove', e => {
            const rect = card.getBoundingClientRect();
            card.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
            card.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
        });
    });

    let animationFrameId;
    let isActiveNetwork = false;
    const canvas = $('darkNetworkCanvas');
    let ctx = canvas ? canvas.getContext('2d') : null;
    let nodes = [];
    let width = 0, height = 0;

    const resize = () => {
        if (!canvas) return;
        width = canvas.width = window.innerWidth;
        const secondSection = document.querySelector('.second-section');
        height = canvas.height = secondSection ? secondSection.offsetHeight : window.innerHeight;
    };

    if (canvas && ctx) {
        resize();
        window.addEventListener('resize', resize, { passive: true });
        
        for (let i = 0; i < 35; i++) {
            const r = Math.random() * 2 + 0.6;
            nodes.push({
                x: Math.random() * width, y: Math.random() * height,
                vx: (Math.random() - 0.5) * 0.2, vy: (Math.random() - 0.5) * 0.2,
                r, alpha: Math.max(0.12, r / 2.6), color: Math.random() > 0.4 ? '255, 255, 255' : '211, 84, 0'
            });
        }

        const animateNetwork = () => {
            if (!isActiveNetwork) return;
            ctx.clearRect(0, 0, width, height);
            ctx.globalCompositeOperation = 'screen';
            const rect = canvas.getBoundingClientRect();

            nodes.forEach((n, i) => {
                n.x += n.vx; n.y += n.vy;
                if (mouse.x !== null) {
                    const dx = (mouse.x - rect.left) - n.x, dy = (mouse.y - rect.top) - n.y, dist = Math.hypot(dx, dy);
                    if (dist < 180) {
                        const force = Math.pow((180 - dist) / 180, 2) * 1.3;
                        n.x -= (dx / dist) * force; n.y -= (dy / dist) * force;
                    }
                }
                if (n.x < 0 || n.x > width) n.vx *= -1;
                if (n.y < 0 || n.y > height) n.vy *= -1;

                ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(${n.color}, ${n.alpha * 0.5})`; ctx.fill();

                for (let j = i + 1; j < nodes.length; j++) {
                    const n2 = nodes[j], dist = Math.hypot(n.x - n2.x, n.y - n2.y);
                    if (dist < 160) {
                        ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(n2.x, n2.y);
                        ctx.strokeStyle = `rgba(${n.color}, ${Math.pow(1 - (dist / 160), 1.5) * 0.25})`;
                        ctx.lineWidth = 0.6; ctx.stroke();
                    }
                }
            });
            ctx.globalCompositeOperation = 'source-over';
            animationFrameId = requestAnimationFrame(animateNetwork);
        };

        const observer = new IntersectionObserver(entries => {
            entries.forEach(e => {
                const wasActive = isActiveNetwork; 
                isActiveNetwork = e.isIntersecting;
                if (isActiveNetwork && !wasActive) animateNetwork();
            });
        }, { threshold: 0.01 });
        observer.observe(canvas);
    }

    const trackEl = $('zoomTrack');
    let cacheH = window.innerHeight, cacheTop = trackEl?.offsetTop || 0, cacheTrackH = trackEl?.offsetHeight || 0;
    let lastNavDark = null, lastReveal = null, targetP = 0, currP = 0, isSnapping = false, snapTid, prevY = window.scrollY;

    if (els.video) { els.video.muted = true; els.video.play().catch(()=>{}); }

    const handleResizeScroll = () => {
        cacheH = window.innerHeight;
        if (trackEl) { cacheTop = trackEl.offsetTop; cacheTrackH = trackEl.offsetHeight; }
    };
    window.addEventListener('resize', handleResizeScroll, { passive: true });

    const handleScrollSnap = () => {
        const curY = window.scrollY, isDown = curY > prevY; prevY = curY;
        if (!isSnapping && trackEl) {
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
    };
    window.addEventListener('scroll', handleScrollSnap, { passive: true });

    const handleScrollDataFetch = () => {
        if (!trackEl) return;
        targetP = Math.max(0, Math.min(1, (window.scrollY - cacheTop) / (cacheTrackH - cacheH)));
        if (window.scrollY <= 0) targetP = 0;
    };
    window.addEventListener('scroll', handleScrollDataFetch, { passive: true });

    let aniFrameIdScroll;
    const renderScrollAni = () => {
        currP += (targetP - currP) * 0.035;
        if (Math.abs(currP - targetP) < 0.0001) currP = targetP;

        const p = currP;
        const isMobile = window.innerWidth <= 767;

        const isNavDark = p >= 0.18, isReveal = p > 0.65;
        if (isNavDark !== lastNavDark) { els.navbar?.classList.toggle('scrolled-dark', isNavDark); lastNavDark = isNavDark; }
        if (isReveal !== lastReveal) { els.reveal?.classList.toggle('active', isReveal); lastReveal = isReveal; }

        if (els.content) {
            const op = Math.max(0, 1 - (p / 0.14));
            els.content.style.setProperty('opacity', op, 'important');
            els.content.style.setProperty('transform', `translate3d(-50%, calc(-50% + ${p * 100}px), 0)`, 'important');
            els.content.style.visibility = op === 0 ? 'hidden' : 'visible';
        }

        if (els.vContainer) {
            const vProg = Math.min(1, p / 0.3);
            els.vContainer.style.setProperty('--overlay-alpha', Math.max(0, 1 - vProg), 'important');
            const blurVal = Math.max(0, 20 * (1 - vProg));
            const brightnessVal = 0.9 + vProg * 0.1;
            els.vContainer.style.filter = `blur(${blurVal}px) brightness(${brightnessVal})`;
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
        
        aniFrameIdScroll = requestAnimationFrame(renderScrollAni);
    };
    aniFrameIdScroll = requestAnimationFrame(renderScrollAni);

    const escapeRegExp = str => str.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    const getKws = () => Array.from(new Set(['取得API KEY','設定教學','資源入口','服務狀態','可用模型','GPU 算力申請','資料隱私','一鍵快速審查', 
        ...allLinks.concat(Array.from(document.querySelectorAll('.result-card h3'))).map(el => el.innerText.trim()).filter(t => t.length > 1 && t !== '首頁')]));

    const doSearch = kw => {
        if (els.searchSugg) els.searchSugg.classList.remove('active');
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

    const handleSearchInput = e => {
        const val = e.target.value.trim();
        if (val && els.searchSugg) {
            const filtered = getKws().filter(k => k.toLowerCase().includes(val.toLowerCase()));
            const esc = escapeRegExp(val);
            els.searchSugg.innerHTML = filtered.length 
                ? filtered.map(item => `<li data-value="${item}">${item.replace(new RegExp(esc, 'gi'), m => `<span class="highlight">${m}</span>`)}</li>`).join('') 
                : `<li class="no-result">搜尋："${val}" (按 Enter 搜尋)</li>`;
            els.searchSugg.classList.add('active');
        } else { els.searchSugg?.classList.remove('active'); doSearch(''); }
    };

    const handleSearchKeyDown = e => { if (e.key === 'Enter') { e.preventDefault(); doSearch(els.searchIn.value.trim()); els.searchIn.blur(); } };

    if (els.searchIn) {
        els.searchIn.addEventListener('input', handleSearchInput);
        els.searchIn.addEventListener('keydown', handleSearchKeyDown);
    }

    const handleSuggClick = e => {
        const li = e.target.closest('li');
        if (li && !li.classList.contains('no-result')) doSearch(els.searchIn.value = li.dataset.value);
    };
    if (els.searchSugg) els.searchSugg.addEventListener('click', handleSuggClick);

    const handleSearchIconClick = () => doSearch(els.searchIn?.value.trim());
    if (els.searchIcon) { els.searchIcon.style.cursor = 'pointer'; els.searchIcon.addEventListener('click', handleSearchIconClick); }

    const handleGlobalClickSearch = e => { if(els.searchIn && !$('searchContainer')?.contains(e.target)) els.searchSugg?.classList.remove('active'); };
    document.addEventListener('click', handleGlobalClickSearch);

    const SpeechRec = window.SpeechRecognition || window.webkitRecognition || window.webkitSpeechRecognition;
    let rec = null;
    if (SpeechRec && els.voiceBtn) {
        rec = new SpeechRec(); rec.lang = 'zh-TW'; rec.continuous = false;
        const toggleL = (isL, txt) => { els.voiceBtn.classList.toggle('listening', isL); els.searchIn.placeholder = txt; };
        els.voiceBtn.addEventListener('click', () => els.voiceBtn.classList.contains('listening') ? rec.stop() : rec.start());
        rec.onstart = () => toggleL(true, "聆聽中...");
        rec.onend = rec.onerror = () => toggleL(false, "搜尋高科 iAI");
        rec.onresult = e => doSearch(els.searchIn.value = e.results[0][0].transcript);
    }

    fetch('https://api.counterapi.dev/v1/ray-shop-5566/visits/up')
        .then(r => r.ok ? r.json() : Promise.reject())
        .then(d => {
            const el = $('visitorCount');
            if (el) el.innerText = (d.value || d.count || 0).toLocaleString();
        })
        .catch(() => {
            const el = $('visitorCount');
            if (el) el.innerText = '系統維護中';
        });

    return () => {
        ['click', 'touchstart'].forEach(e => window.removeEventListener(e, handleInteraction));
        document.removeEventListener('click', handleGlobalClick);
        window.removeMouseMove = window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseleave', handleMouseLeave);
        window.removeEventListener('resize', resize);
        window.removeEventListener('resize', handleResizeScroll);
        window.removeEventListener('scroll', handleScrollSnap);
        window.removeEventListener('scroll', handleScrollDataFetch);
        document.removeEventListener('click', handleGlobalClickSearch);
        cancelAnimationFrame(animationFrameId);
        cancelAnimationFrame(aniFrameIdScroll);
        clearTimeout(snapTid);
    };
  }, []);

  const featuredAnnouncement = announcements[0];

  return (
    <div style={{ overscrollBehavior: 'none' }}>

      {/* ✅ 【新增】登入跳頁 loading 遮罩 */}
      {isRedirecting && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 9999,
          background: 'rgba(10, 10, 12, 0.95)',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: '20px',
          backdropFilter: 'blur(8px)',
        }}>
          {/* 顯示 Google 頭像（若有） */}
          {user.picture && (
            <img
              src={user.picture}
              alt={user.name}
              referrerPolicy="no-referrer"
              style={{
                width: '60px', height: '60px', borderRadius: '50%',
                border: '2px solid #FF6B00', objectFit: 'cover',
                marginBottom: '4px',
              }}
            />
          )}
          {user.name && (
            <p style={{ color: '#aaa', fontSize: '14px', margin: 0 }}>
              歡迎，<span style={{ color: '#fff', fontWeight: 600 }}>{user.name}</span>
            </p>
          )}
          <div style={{
            width: '40px', height: '40px', border: '3px solid rgba(255,107,0,0.3)',
            borderTop: '3px solid #FF6B00', borderRadius: '50%',
            animation: 'spin 0.8s linear infinite'
          }} />
          <p style={{ color: '#fff', fontSize: '15px', letterSpacing: '0.05em', margin: 0 }}>
            登入成功，正在為您導向...
          </p>
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      )}

      <style>{`
        .user-avatar-container-dropdown { position: relative; display: flex; align-items: center; margin-left: 10px; cursor: pointer; }
        .user-round-avatar { width: 34px; height: 34px; border-radius: 50%; border: 2px solid #FF6B00; object-fit: cover; transition: transform 0.2s; }
        .user-round-avatar:hover { transform: scale(1.05); }
        .user-dropdown-menu { position: absolute; top: calc(100% + 10px); right: 0; background: rgba(22, 22, 24, 0.98); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 12px; padding: 12px; min-width: 170px; box-shadow: 0 10px 30px rgba(0,0,0,0.6); z-index: 999; display: flex; flex-direction: column; gap: 8px; text-align: left; }
        .user-dropdown-info { font-size: 13px; color: #aaaaab; padding-bottom: 6px; border-bottom: 1px solid rgba(255,255,255,0.06); white-space: nowrap; }
        .user-dropdown-info span { color: #fff; font-weight: 600; display: block; margin-bottom: 2px; }
        .btn-user-logout { background: transparent; border: none; color: #EA4335; font-size: 13px; font-weight: 600; padding: 6px 4px; text-align: left; border-radius: 6px; cursor: pointer; transition: background 0.2s; width: 100%; }
        .btn-user-logout:hover { background: rgba(234, 67, 53, 0.1); }
        .specs-marquee-wrapper { overflow: hidden; width: 100%; margin-bottom: 20px; padding: 10px 0; border-top: 1px solid rgba(255,255,255,0.07); border-bottom: 1px solid rgba(255,255,255,0.07); }
        .specs-marquee-track { display: flex; white-space: nowrap; width: max-content; animation: specsMarquee 36s linear infinite; }
        .specs-marquee-set { display: inline-block; font-size: 20px; font-weight: 500; letter-spacing: 0.05em; color: rgba(255, 180, 100, 0.8); }
        @keyframes specsMarquee { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }

        .iai-tour-overlay { position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; z-index: 99998; pointer-events: none; }
        .iai-tour-mask-svg { position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; z-index: 99999; pointer-events: auto; cursor: default; }
        .iai-tour-spotlight-border { position: fixed; border-radius: 14px; border: 2.5px solid #FF6B00; box-shadow: 0 0 0 1px rgba(255,107,0,0.2), 0 0 20px rgba(255,107,0,0.3); z-index: 100000; transition: all 0.45s cubic-bezier(0.25, 1, 0.5, 1); pointer-events: none; }
        .iai-tour-card { position: fixed; z-index: 100001; width: 420px; max-width: calc(100vw - 32px); background: linear-gradient(145deg, #1e1e22 0%, #17171a 100%); border: 1px solid rgba(255, 107, 0, 0.5); border-radius: 20px; padding: 0; box-shadow: 0 24px 60px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,107,0,0.1); color: #f5f5f7; font-family: 'Inter', 'Noto Sans TC', sans-serif; animation: tourCardIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards; pointer-events: auto; overflow: hidden; }
        @keyframes tourCardIn { from { opacity: 0; } to { opacity: 1; } }
        .iai-tour-card-header { background: linear-gradient(90deg, rgba(255,107,0,0.15) 0%, transparent 100%); border-bottom: 1px solid rgba(255,107,0,0.15); padding: 18px 20px 14px 20px; display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
        .iai-tour-card-header h4 { margin: 0; font-size: 16px; font-weight: 700; color: #fff; line-height: 1.3; flex: 1; }
        .iai-tour-close-btn { background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1); color: #aaaaab; width: 28px; height: 28px; border-radius: 8px; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 16px; line-height: 1; transition: all 0.2s; flex-shrink: 0; padding: 0; }
        .iai-tour-close-btn:hover { background: rgba(255,74,74,0.15); border-color: rgba(255,74,74,0.3); color: #ff4a4a; }
        .iai-tour-card-body { padding: 16px 20px 18px 20px; }
        .iai-tour-card-body p { margin: 0; font-size: 14px; color: #c0c0c6; line-height: 1.6; text-align: left; }
        .iai-tour-dots { display: flex; gap: 6px; justify-content: center; margin-bottom: 16px; }
        .iai-tour-dot { width: 7px; height: 7px; border-radius: 50%; background: rgba(255,255,255,0.15); transition: all 0.3s; cursor: pointer; border: none; padding: 0; }
        .iai-tour-dot.active { background: #FF6B00; width: 20px; border-radius: 4px; }
        .iai-tour-dot:hover:not(.active) { background: rgba(255,255,255,0.35); }
        .iai-tour-card-footer { padding: 0 20px 18px 20px; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
        .iai-tour-step-label { font-size: 11px; color: #666; font-weight: 600; letter-spacing: 0.5px; text-transform: uppercase; }
        .iai-tour-btn-group { display: flex; gap: 8px; }
        .iai-tour-btn { background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1); color: #ccc; font-size: 12px; font-weight: 600; padding: 8px 16px; border-radius: 10px; cursor: pointer; transition: all 0.2s; white-space: nowrap; }
        .iai-tour-btn:hover { background: rgba(255,255,255,0.12); color: #fff; }
        .iai-tour-btn.primary { background: linear-gradient(135deg, #FF6B00 0%, #D35400 100%); border: none; color: #fff; }
        .iai-tour-btn.primary:hover { transform: translateY(-1px); box-shadow: 0 6px 18px rgba(211,84,0,0.4); }
        @media(max-width: 480px){ .iai-tour-card { width: calc(100vw - 32px); } }

        .footer-restart-tour-btn { display: inline-flex; align-items: center; gap: 6px; color: #FF8A3D; background: none; border: none; font-size: 15px; cursor: pointer; padding: 0; transition: color var(--t-fast); font-family: inherit; }
        .footer-restart-tour-btn:hover { color: #fff; }
        .footer-restart-tour-btn svg { width: 15px; height: 15px; flex-shrink: 0; }
      `}</style>

      {/* 🧭 新手引導核心 DOM 渲染節點區 */}
      {isTourActive && tourSteps[currentTourStep] && (
        <div className="iai-tour-overlay">
          <svg
            className="iai-tour-mask-svg"
            style={{ cursor: 'default' }}
            onClick={(e) => e.stopPropagation()}
          >
            <defs>
              <mask id="iai-home-spotlight-mask">
                <rect x="0" y="0" width="100%" height="100%" fill="white" />
                {spotlightRect && (
                  <rect
                    x={spotlightRect.left}
                    y={spotlightRect.top}
                    width={spotlightRect.width}
                    height={spotlightRect.height}
                    rx="14"
                    ry="14"
                    fill="black"
                  />
                )}
              </mask>
            </defs>
            <rect
              x="0" y="0"
              width="100%" height="100%"
              fill="rgba(0,0,0,0.75)"
              mask="url(#iai-home-spotlight-mask)"
            />
          </svg>

          {spotlightRect && (
            <div
              className="iai-tour-spotlight-border"
              style={{
                top: spotlightRect.top,
                left: spotlightRect.left,
                width: spotlightRect.width,
                height: spotlightRect.height,
              }}
            />
          )}

          {tourCardStyle && (
          <div ref={tourCardRef} className="iai-tour-card" style={tourCardStyle} onClick={(e) => e.stopPropagation()}>
            <div className="iai-tour-card-header">
              <h4>{tourSteps[currentTourStep].title}</h4>
              <button className="iai-tour-close-btn" onClick={handleCloseTour} title="跳過教學">✕</button>
            </div>
            <div className="iai-tour-card-body">
              <p>{tourSteps[currentTourStep].content}</p>
            </div>
            <div className="iai-tour-dots">
              {tourSteps.map((_, idx) => (
                <button
                  key={idx}
                  className={`iai-tour-dot ${idx === currentTourStep ? 'active' : ''}`}
                  onClick={() => setCurrentTourStep(idx)}
                  title={`跳至步驟 ${idx + 1}`}
                />
              ))}
            </div>
            <div className="iai-tour-card-footer">
              <span className="iai-tour-step-label">{currentTourStep + 1} / {tourSteps.length}</span>
              <div className="iai-tour-btn-group">
                {currentTourStep > 0 && (
                  <button className="iai-tour-btn" onClick={handlePrevTour}>← 上一步</button>
                )}
                <button className="iai-tour-btn primary" onClick={handleNextTour}>
                  {currentTourStep === tourSteps.length - 1 ? '🎉 完成體驗' : '下一步 →'}
                </button>
              </div>
            </div>
          </div>
          )}
        </div>
      )}

      <nav className="navbar" id="globalNavbar">
          <div className="nav-left">
              <a href="/" className="logo-container"><img src="/Logo.jpeg" alt="NKUST-iAI Logo" /></a>
              <ul className={`nav-links ${isMobileMenuOpen ? 'active' : ''}`} id="navLinks">
                  <li>
                    <a
                      href={user.isLoggedIn ? "https://www.iai.nkust.edu.tw/portal/check" : undefined}
                      target={user.isLoggedIn ? "_blank" : undefined}
                      rel={user.isLoggedIn ? "noreferrer" : undefined}
                      style={{ cursor: 'pointer' }}
                      onClick={(e) => {
                        if (!user.isLoggedIn) {
                          e.preventDefault();
                          setIsMobileMenuOpen(false);
                          alert('⚠️ 請先登入 Google 帳號，才能申請 API KEY。');
                          document.querySelector('#google-login-hidden div[role="button"]')?.click();
                        } else {
                          setIsMobileMenuOpen(false);
                        }
                      }}
                    >
                      取得API KEY
                    </a>
                  </li>
                  <li><a href="/setting" onClick={() => setIsMobileMenuOpen(false)}>教學中心</a></li>
                  <li><Link to="/models" onClick={() => setIsMobileMenuOpen(false)}>可用模型</Link></li>
                  <li><Link to="/announcement" onClick={() => setIsMobileMenuOpen(false)}>公告中心</Link></li>
                  <li><Link to="/FAQ" onClick={() => setIsMobileMenuOpen(false)}>常見問題</Link></li>
              </ul>
          </div>
          <div className="nav-right">
              <div className="nav-search-container" id="searchContainer">
                  <svg className="search-icon" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                  <input type="text" id="searchInput" placeholder="搜尋高科 iAI" autoComplete="off" />
                  <div className="dock-divider"></div>
                  <button id="voiceBtn" className="voice-btn" title="語音輸入"><svg viewBox="0 0 24 24"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/><path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/></svg></button>
                  <ul className="search-suggestions" id="searchSuggestions"></ul>
              </div>
              <a href="#" className="btn-primary">首頁</a> 

              {!user.isLoggedIn ? (
                <div style={{ position: 'relative', marginLeft: '10px' }}>
                  {/* 隱藏的 GoogleLogin 元件，觸發真正的 Google OAuth 流程 */}
                  <div style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 0, height: 0, overflow: 'hidden' }}>
                    <GoogleLogin
                      onSuccess={handleGoogleSuccess}
                      onError={handleGoogleError}
                      useOneTap
                      containerProps={{ id: 'google-login-hidden' }}
                    />
                  </div>
                  {/* Google 圖示登入按鈕 */}
                  <button
                    onClick={() => document.querySelector('#google-login-hidden div[role="button"]')?.click()}
                    className="btn-google-login"
                    title="使用 Google 帳號登入"
                    style={{
                      display: 'flex', alignItems: 'center',
                      background: 'none', border: 'none', padding: '4px',
                      cursor: 'pointer', borderRadius: '50%',
                      transition: 'background 0.2s',
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'none'}
                  >
                    <svg viewBox="0 0 24 24" width="22" height="22" style={{display: 'block'}}>
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                    </svg>
                  </button>
                </div>
              ) : (
                /* 已登入：顯示 Google 頭像 + 下拉選單 */
                <div className="user-avatar-container-dropdown" onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}>
                    <img 
                      src={user.picture || "https://www.w3schools.com/howto/img_avatar.png"} 
                      alt={user.name || 'Avatar'}
                      className="user-round-avatar"
                      referrerPolicy="no-referrer"
                      onError={e => { e.currentTarget.src = "https://www.w3schools.com/howto/img_avatar.png"; }}
                    />
                    {isUserMenuOpen && (
                      <div className="user-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                        <div className="user-dropdown-info">
                          <span>{user.name}</span>
                          {isAdmin ? "👑 高級管理員" : "👤 已認證用戶"}
                        </div>
                        <button className="btn-user-logout" onClick={logout}>
                          🚪 登出帳號
                        </button>
                      </div>
                    )}
                </div>
              )}

              <button 
                className={`menu-toggle ${isMobileMenuOpen ? 'active' : ''}`} 
                id="menuToggle" 
                aria-label="切換選單"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMobileMenuOpen(!isMobileMenuOpen);
                }}
              >
                <span></span><span></span><span></span>
              </button>
          </div>
      </nav>

      <div className="hero-scroll-track" id="zoomTrack">
          <div className="hero-sticky-window">
              <div className="stage-center-wrapper">
                  <main className="hero-zoom-card" id="heroCard">
                      <div className="hero-video" id="heroVideoContainer">
                          <video id="heroVideo" src="/高科iAI 打造全新智慧校園.mp4" muted autoPlay loop playsInline></video>
                      </div>
                      <div className="hero-content" id="heroContent">
                          <div className="hero-logo-wrapper"><img src="/Logo.jpeg" alt="NKUST iAI" /></div>
                          <h1 className="hero-title">校園核心<br />展現全新躍升</h1>
                          <p className="hero-subtitle">高科 iAI 致力於打造全校普惠的智慧校園，提供學生與研究人員便捷的運算資源，推動次世代 AI 技術的廣泛應用與突破。</p>
                          <div className="hero-actions">
                              <a
                                href={user.isLoggedIn ? "https://www.iai.nkust.edu.tw/portal/check" : undefined}
                                target={user.isLoggedIn ? "_blank" : undefined}
                                className="btn-action-main"
                                rel={user.isLoggedIn ? "noreferrer" : undefined}
                                style={{ cursor: 'pointer' }}
                                onClick={(e) => {
                                  if (!user.isLoggedIn) {
                                    e.preventDefault();
                                    alert('⚠️ 請先登入 Google 帳號，才能申請 API KEY。');
                                    document.querySelector('#google-login-hidden div[role="button"]')?.click();
                                  }
                                }}
                              >開始申請API</a>
                              <a href="#revealContainer" className="btn-secondary">了解其他資源</a>
                          </div>
                      </div>
                  </main>
              </div>
              <div className="zoom-caption-bottom" id="zoomCaptionSide">
                  <span className="caption-overline">Next Gen Computing</span>
                  <h3>引領校園運算 翻開全新篇章</h3>
                  <p>整合頂尖 GPU 叢集，為高校研究與開發注入前所未有的強大動能，讓 AI 創新無所不在。</p>
              </div>
              <div className="scroll-down-hint-line" id="scrollHintLine"><div className="scroll-line-track"><div className="scroll-line-dot"></div></div></div>
          </div>
      </div>

      <div className="custom-shape-divider-wrapper">
          <svg data-name="Layer 1" viewBox="0 0 1200 120" preserveAspectRatio="none">
              <path d="M321.39,56.44c58-10.79,114.16-30.13,172-41.86,82.39-16.72,168.19-17.73,250.45-.39C823.78,31,906.67,72,985.66,92.83c70.05,18.48,146.53,26.09,214.34,3V0H0V27.35A600.21,600.21,0,0,0,321.39,56.44Z" className="shape-fill"></path>
          </svg>
      </div>

      <div className="bottom-wrapper">
          <section className="second-section" id="bento-explore">
              <canvas id="darkNetworkCanvas" style={{position:'absolute', top:0, left:0, width:'100%', height:'100%', zIndex:1, pointerEvents:'none'}}></canvas>
              <div className="section-container reveal-element" id="revealContainer">
                  
                  <div className="specs-marquee-wrapper">
                    <div className="specs-marquee-track" aria-hidden="true">
                      {[...Array(2)].map((_, i) => (
                        <span key={i} className="specs-marquee-set">
                          感謝鄭富仁大手慨捐贈經費，指定採購搭載 NVIDIA GPU 的協同運算伺服器！&nbsp;&nbsp;&nbsp;✦&nbsp;&nbsp;&nbsp;
                          感謝鄭富仁大手慨捐贈經費，指定採購搭載 NVIDIA GPU 的協同運算伺服器！&nbsp;&nbsp;&nbsp;✦&nbsp;&nbsp;&nbsp;
                          感謝鄭富仁大手慨捐贈經費，指定採購搭載 NVIDIA GPU 的協同運算伺服器！&nbsp;&nbsp;&nbsp;✦&nbsp;&nbsp;&nbsp;
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="specs-banner">
                      <div className="specs-main-side">
                          <span className="specs-eyebrow">// CLUSTER HARDWARE SPECS</span>
                          <h2 className="specs-headline"><span className="highlight-number">16+</span> H200</h2>
                          <h3 className="specs-subtitle">NVIDIA HBM3e · Tensor Core 架構</h3>
                          <p className="specs-text">提供無可挑剔的極致算力，完美支援超大規模深度學習與次世代生成式模型訓練。</p>
                      </div>
                      <div className="specs-metrics-side">
                          <div className="specs-metric-chip">
                              <span className="metric-val">50<span className="metric-unit">+</span></span>
                              <span className="metric-lbl">註冊用戶</span>
                          </div>
                          <div className="specs-metric-chip">
                              <span className="metric-val">7<span className="metric-unit">+</span></span>
                              <span className="metric-lbl">可用模型</span>
                          </div>
                          <div className="specs-metric-chip">
                              <span className="metric-val">多模態<span className="metric-unit"></span></span>
                              <span className="metric-lbl">極致算力</span>
                          </div>
                          <div className="specs-metric-chip">
                              <span className="metric-val">低延遲<span className="metric-unit"></span></span>
                              <span className="metric-lbl">多模態支援</span>
                          </div>
                      </div>
                  </div>

                  <div className="section-header">
                      <div className="header-left">
                          <span className="section-eyebrow">EXPLORE // RESOURCES</span>
                          <h2>最新公告<br />與各項資源</h2>
                      </div>
                      <div className="header-right"><p>探索高科 iAI 強大算力核心。全面對接尖端語言大模型（LLM）、語音轉譯、多模態影像解析與高維度特徵向量嵌入，為您的校園研究與自動化智慧應用提供即時在線的 AI 節點支援。</p></div>
                  </div>

<div className="bento-outer-frame">
<div className="bento-grid-container" style={{ display: 'flex', flexDirection: 'column', gap: '24px', width: '100%' }}>
  
  <div className="bento-item news-dashboard" style={{ width: '100%', gridColumn: 'span 12' }}>
    {annLoading ? (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', color: '#666', minHeight: '200px' }}>
        正在對接 IAI 公告系統運算資源...
      </div>
    ) : (
      <>
        <div 
          className="news-banner-side" 
          style={{ cursor: featuredAnnouncement ? 'pointer' : 'default' }}
          onClick={() => featuredAnnouncement && navigate(`/announcement/${featuredAnnouncement.id}`)}
        >
          <div className="banner-footer">
            <p className="system-tag">NKUST // CLUSTER // {featuredAnnouncement?.tag.toUpperCase() || 'LATEST'}</p>
            <h3>{featuredAnnouncement?.title || "目前暫無重要公告"}</h3>
          </div>
        </div>
        
        <div className="news-list-side">
          {announcements.slice(0, 3).map((ann) => {
            const isOrangeTag = ['公告', '重要', '測試'].includes(ann.tag);
            const tagClass = isOrangeTag ? 'row-tag tag-orange' : 'row-tag tag-gray';
            const displayDate = new Date(ann.created_at).toLocaleDateString('zh-TW', { month: '2-digit', day: '2-digit' });
            return (
              <div 
                className="news-row" 
                key={ann.id} 
                onClick={() => navigate(`/announcement/${ann.id}`)} 
                style={{ cursor: 'pointer' }}
              >
                <span className={tagClass}>{ann.tag}</span>
                <p className="row-msg">{ann.title}</p>
                <span className="row-date">{displayDate}</span>
              </div>
            );
          })}
          
          {announcements.length === 0 && (
            <p style={{ color: '#666', fontSize: '13px', padding: '20px 0' }}>平台運作正常，目前無公告資訊。</p>
          )}

          <a 
            href="#" 
            className="view-more-btn" 
            onClick={(e) => {
              e.preventDefault();
              navigate('/announcement');
            }}
          >
            查看更多公告 ➔
          </a>
        </div>
      </>
    )}
  </div>

  <div ref={featureStepsRef} style={{ display: 'flex', gap: '24px', width: '100%', flexWrap: 'wrap' }}>
    
    <div className="bento-item feature-box" style={{ flex: 1, minWidth: '280px' }}>
      <div className="feature-card-top">
        <div className="glow-icon-wrapper orange-glow">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"></path>
          </svg>
        </div>
        <span className="feature-kicker">STEP 01</span>
      </div>
      <div className="feature-content">
        <h3>取得 API KEY</h3>
        <p>快速獲取專屬驗證金鑰，安全對接強大算力環境與各項自動化智慧服務。</p>
        <a
          href={user.isLoggedIn ? "https://www.iai.nkust.edu.tw/portal/check" : undefined}
          target={user.isLoggedIn ? "_blank" : undefined}
          rel={user.isLoggedIn ? "noreferrer" : undefined}
          className="action-link"
          style={{ cursor: 'pointer' }}
          onClick={(e) => {
            if (!user.isLoggedIn) {
              e.preventDefault();
              alert('⚠️ 請先登入 Google 帳號，才能申請 API KEY。');
              document.querySelector('#google-login-hidden div[role="button"]')?.click();
            }
          }}
        >
          立即申請 <span className="action-arrow">→</span>
        </a>
      </div>
    </div>

    <div className="bento-item feature-box" style={{ flex: 1, minWidth: '280px' }}>
      <div className="feature-card-top">
        <div className="glow-icon-wrapper blue-glow">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 17V4.5A2.5 2.5 0 0 1 6.5 2z"></path>
          </svg>
        </div>
        <span className="feature-kicker">STEP 02</span>
      </div>
      <div className="feature-content">
        <h3>教學中心</h3>
        <p>完整詳細的圖文指南與代碼串接範例，從零開始引導您快速配置環境。</p>

        {videoLoading ? (
          <div className="latest-video-block">
            <span className="latest-video-eyebrow">最新影片</span>
            <div className="latest-video-skeleton"></div>
          </div>
        ) : latestVideo ? (
          <div className="latest-video-block">
            <span className="latest-video-eyebrow">最新影片</span>
            <a
              href={latestVideo.url}
              target="_blank"
              rel="noreferrer"
              className="latest-video-preview"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="latest-video-thumb-wrap">
                {latestVideo.cover ? (
                  <img src={latestVideo.cover} alt={latestVideo.title} className="latest-video-thumb" loading="lazy" />
                ) : (
                  <div className="latest-video-thumb-fallback"></div>
                )}
                <span className="latest-video-play-icon">
                  <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"></path></svg>
                </span>
              </div>
              <span className="latest-video-title">{latestVideo.title}</span>
            </a>
          </div>
        ) : null}

        <a href="/setting" className="action-link">
          觀看教學 <span className="action-arrow">→</span>
        </a>
      </div>
    </div>

  </div>
</div>

<div className="section-actions-flagship">
  <p className="flagship-caption">準備好開始了嗎？申請帳號後即可立即串接所有模型服務。</p>
  <div className="flagship-btn-group">
    <a
      href={user.isLoggedIn ? "https://www.iai.nkust.edu.tw/portal/check" : undefined}
      target={user.isLoggedIn ? "_blank" : undefined}
      className="btn-flagship-primary"
      rel={user.isLoggedIn ? "noreferrer" : undefined}
      style={{ cursor: 'pointer' }}
      onClick={(e) => {
        if (!user.isLoggedIn) {
          e.preventDefault();
          alert('⚠️ 請先登入 Google 帳號，才能申請 API KEY。');
          document.querySelector('#google-login-hidden div[role="button"]')?.click();
        }
      }}
    >立即申請 API KEY</a>
    <a href="/models" className="btn-flagship-secondary">瀏覽可用模型 →</a>
  </div>
</div>
</div>
</div>
</section>

<footer className="site-footer">
<div className="footer-glow"></div>
<div className="footer-container">
  <div className="footer-left">
    <div className="footer-brand">高科 iAI</div>
    <div className="footer-sub">Nkust API server | Next Gen AI</div>
  </div>
<nav className="footer-nav">
  <button className="footer-restart-tour-btn" onClick={handleRestartTour} title="重新觀看新手導覽">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" strokeLinecap="round" strokeLinejoin="round"/></svg>
    如何開始
  </button>
  <a href="#">資源連結</a>
  <a href="#">服務入口</a>
  <Link to="/announcement">公告中心</Link>
  <a 
    href="https://docs.google.com/forms/d/e/1FAIpQLScto9z_su4YHTTE0RFR1FhhRXsWn4BZBkvkcFHAgYxvS2q77g/viewform" 
    target="_blank" 
    rel="noreferrer"
  >
    問題回報
  </a>
  <Link to="/faq" className="nav-faq-link">
    常見問題
  </Link>
</nav>
  <div className="footer-right">
    <div className="visitor-counter">
      <span className="counter-label">打造全校普惠 AI 體驗。</span>
      <div className="counter-badge">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
          <circle cx="12" cy="12" r="3"></circle>
        </svg>
        瀏覽人次：<span id="visitorCount">計算中...</span>
      </div>
    </div>
  </div>
</div>
</footer>
      </div>
    </div>
  );
}

export default IAI;