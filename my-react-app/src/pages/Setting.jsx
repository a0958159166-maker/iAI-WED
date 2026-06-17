import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useGoogleLogin } from '@react-oauth/google';

// 👑 後端 API 的認證 Token 與 Base URL
const API_AUTH_TOKEN = "GlsuZvU7H9ZEo7HPH56iWz7PoTldCG4b";
const API_BASE_URL = '/iaibackend/api/videos';

function Setting() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [userName, setUserName] = useState(() => localStorage.getItem('userName') || '');
  const [userEmail, setUserEmail] = useState(() => localStorage.getItem('userEmail') || ''); 
  const [userPicture, setUserPicture] = useState(() => localStorage.getItem('userPicture') || ''); 
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false); 
  
  // ✅ 登入跳頁 loading 狀態
  const [isRedirecting, setIsRedirecting] = useState(false);
  
  // 側邊欄目前選中的項目狀態
  const [activeCategory, setActiveCategory] = useState('core');

  // 🔍 搜尋與語音相關狀態
  const [searchQuery, setSearchQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isListening, setIsListening] = useState(false);

  // 🧭 新手教學引導（Onboarding Tour）狀態
  const [isTourActive, setIsTourActive] = useState(false);
  const [currentTourStep, setCurrentTourStep] = useState(0);
  const [spotlightRect, setSpotlightRect] = useState(null); // { top, left, width, height }
  const [tourCardStyle, setTourCardStyle] = useState(null); // 卡片定位，null 時不渲染

  const [pageLoaded, setPageLoaded] = useState(false);

  const navigate = useNavigate();
  const scrollRef = useRef(null);
  const searchContainerRef = useRef(null);
  const recognitionRef = useRef(null);
  
  // 錨點 Ref 用於點擊側邊欄時平滑滾動
  const coreSectionRef = useRef(null);
  const cloudSectionRef = useRef(null);
  const carouselWrapperRef = useRef(null); // 🎯 新手教學：經典核心教材卡片區 ref

  // 🚌 新手引導步驟定義定義
  const tourSteps = [
    {
      element: '.setting-page-header',
      title: '👋 歡迎來到 iAI 教學中心',
      content: '這裡是高科大專屬的 AI 學習基地！不論是基礎配置、程式開發還是大模型架設，您都可以在這裡找到答案。',
      position: 'bottom'
    },
    {
      element: '.setting-nav-search-container',
      title: '🔍 智慧搜尋與語音輸入',
      content: '輸入關鍵字可以快速高亮與過濾教材。您也可以點擊右側的微型麥克風，直接用語音尋找想要的課程！',
      position: 'bottom'
    },
    {
      element: '.sidebar-menu-group:nth-child(1)',
      title: '📂 教材分類快速導覽',
      content: '透過側邊欄分類，點擊即可平滑滾動到「經典核心教材」或由後端串接的「校端雲端教材庫」。',
      position: 'right'
    },
    {
      elementRef: 'carouselWrapper', // 使用 ref 精準定位，避免 CSS selector 失效
      title: '📦 經典核心教材卡片',
      content: '這裡精選了熱門的 AI 工具（如 ComfyUI、OpenClaw）。點擊即可查看圖文配置與專屬開發指南。',
      position: 'bottom'
    },
    {
      element: '.btn-google-login, .setting-user-avatar-container',
      title: '👤 學員身份認證',
      content: '最後，可以點擊此處透過 Google 快速授權登入，即可一鍵同步與顯示您的精美個人學員頭像。',
      position: 'left'
    }
  ];

  // 📦 上方核心主題：預設保留的 5 個靜態精選卡片
  const initialCards = [
    { id: 'openclaw', icon: '🦞', title: 'OPENClaw', subtitle: '自主 AI 代理框架', desc: '配置您的 24 時虛擬管家，設定權限使其能在背景自主運行、排程與處理繁雜事務。', path: '#', isExternal: true },
    { id: 'chatbox', icon: '💬', title: 'chatBOX', subtitle: 'AI 桌面客戶端', desc: '將各大廠 API 集中於電腦桌面管理。無廣告、支援自訂提示詞與本地歷史紀錄保存。', path: '#', isExternal: true },
    { id: 'comfyui', icon: '🎨', title: 'comfyUI', subtitle: 'AI 繪圖節點介面', desc: '專業級 AI 產圖工作台。透過節點連線方式，精準控制 Stable Diffusion 圖像生成流程。', path: '#', isExternal: true },
    { id: 'aicoding', icon: '💻', title: 'AIcoding', subtitle: 'AI 輔支程式開發', desc: '安裝與配置您的結對工程師。讓 AI 協助補全程式碼、自動除錯與快速生成專案架構。', path: '/tutorial/aicoding', isExternal: false }, 
    { id: 'openwebui', icon: '🌐', title: 'openwebUI', subtitle: '本地端 AI 網頁介面', desc: '在本地端架設專專屬對話網站。支援離線大模型、文件問答 (RAG) 與多用戶權限管理。', path: '#', isExternal: true }
  ];

  const [staticCards] = useState(initialCards);
  const [backendCards, setBackendCards] = useState([]);
  const [isLoadingBackend, setIsLoadingBackend] = useState(false);

  // 關鍵字選單字典
  const searchKeywords = [
    '取得API KEY', '教學中心', '資源入口', '服務狀態', '可用模型', 
    'GPU 算力申請', '資料隱私', 'OPENClaw', 'chatBOX', 'comfyUI', 'AIcoding', 'openwebUI'
  ];

  // 🔄 從後端 API 獲取影片列表
  const fetchBackendVideos = async () => {
    try {
      setIsLoadingBackend(true);
      const res = await fetch(API_BASE_URL, {
        method: 'GET',
        headers: {
          'accept': 'application/json',
          'authentication': API_AUTH_TOKEN
        }
      });
      
      if (!res.ok) throw new Error(`HTTP 錯誤狀態碼: ${res.status}`);
      const data = await res.json();
      
      if (Array.isArray(data)) {
        const apiCards = data
          .map(video => {
            const ytId = video.youtube_id || (video.youtube_url ? video.youtube_url.match(/(?:youtu\.be\/|youtube\.com(?:\/embed\/|\/v\/|\/watch\?v=|\/watch\?.+&v=))/)?.[1] : null);
            const coverImg = ytId ? `https://img.youtube.com/vi/${ytId}/maxresdefault.jpg` : null;

            return {
              id: `api-video-${video.id}`,
              title: video.title || '未命名雲端教材',
              desc: video.description || '點擊下方按鈕即可開始觀看本節線上教材。',
              path: video.youtube_url || (video.youtube_id ? `https://www.youtube.com/watch?v=${video.youtube_id}` : '#'), 
              cover: coverImg,
              displayOrder: Number(video.displayorder ?? 0) 
            };
          })
          .map(video => ({ ...video, displayOrder: isNaN(video.displayOrder) ? 0 : video.displayOrder }))
          .sort((a, b) => a.displayOrder - b.displayOrder);

        setBackendCards(apiCards);
      }
    } catch (err) {
      console.error("無法成功讀取後端 API 資料:", err);
      setBackendCards([]);
    } finally {
      setIsLoadingBackend(false);
    }
  };

  useEffect(() => {
    fetchBackendVideos();
    
    // 🎬 進場動畫觸發
    const raf = requestAnimationFrame(() => setPageLoaded(true));

    // 🧭 自動偵測是否需要啟動新手教學
    const isCompleted = localStorage.getItem('iai_tour_completed');
    if (!isCompleted) {
      setTimeout(() => {
        setIsTourActive(true);
        setCurrentTourStep(0);
      }, 1000); // 延遲一秒等畫面渲染完成後優雅滑入
    }

    return () => cancelAnimationFrame(raf);
  }, []);

  // 🔒 教學啟動時鎖定整頁畫面，避免使用者捲動造成 spotlight 與目標元素錯位
  useEffect(() => {
    if (isTourActive) {
      const originalOverflow = document.body.style.overflow;
      const originalPaddingRight = document.body.style.paddingRight;

      // 補上 scrollbar 寬度，避免畫面因 scrollbar 消失而跳動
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

  // 🎛️ 步驟切換時，等 scrollIntoView 靜止後一次算好 spotlight + 卡片位置，之後不再重算
  // 👉 用 useLayoutEffect：在瀏覽器繪製前同步清空舊的 spotlight/卡片位置，
  //    避免「新內容 + 舊位置」在切換瞬間被畫出來，造成下一張卡片內容閃現的問題
  useLayoutEffect(() => {
    if (!isTourActive) return;

    const CARD_W = 380;
    const CARD_H = 220;
    const GAP = 16;
    const PAD = 10;
    const refMap = { carouselWrapper: carouselWrapperRef };

    // 切換步驟先清空，舊卡片消失
    setSpotlightRect(null);
    setTourCardStyle(null);

    const step = tourSteps[currentTourStep];
    if (!step) return;

    let element = null;
    if (step.elementRef && refMap[step.elementRef]?.current) {
      element = refMap[step.elementRef].current;
    } else if (step.element) {
      element = document.querySelector(step.element);
    }

    if (!element) {
      // 找不到目標元素時，卡片置中下方
      setTourCardStyle({ bottom: 36, left: '50%', transform: 'translateX(-50%)', width: CARD_W });
      return;
    }

    element.scrollIntoView({ behavior: 'smooth', block: 'center' });

    // 等 600ms 確保 smooth scroll 完全靜止，再量一次，之後不再動
    const timer = setTimeout(() => {
      const rect = element.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      const sRect = {
        top:    rect.top    - PAD,
        left:   rect.left   - PAD,
        width:  rect.width  + PAD * 2,
        height: rect.height + PAD * 2,
      };

      // 根據 position 決定卡片出現在框框哪一側
      const cx = sRect.left + sRect.width / 2;
      const pos = step.position;
      let card = { width: CARD_W };

      if (pos === 'bottom') {
        let l = Math.max(12, Math.min(cx - CARD_W / 2, vw - CARD_W - 12));
        card = { ...card, top: sRect.top + sRect.height + GAP, left: l };
      } else if (pos === 'top') {
        let l = Math.max(12, Math.min(cx - CARD_W / 2, vw - CARD_W - 12));
        card = { ...card, top: sRect.top - CARD_H - GAP, left: l };
      } else if (pos === 'right') {
        let t = Math.max(12, Math.min(sRect.top + sRect.height / 2 - CARD_H / 2, vh - CARD_H - 12));
        card = { ...card, top: t, left: sRect.left + sRect.width + GAP };
      } else if (pos === 'left') {
        let t = Math.max(12, Math.min(sRect.top + sRect.height / 2 - CARD_H / 2, vh - CARD_H - 12));
        card = { ...card, top: t, left: sRect.left - CARD_W - GAP };
      }

      // 兩個 state 同時更新，React 批次渲染，卡片與框框一起出現在正確位置
      setSpotlightRect(sRect);
      setTourCardStyle(card);
    }, 600);

    return () => clearTimeout(timer);
  }, [currentTourStep, isTourActive, backendCards, isLoadingBackend]);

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
    localStorage.setItem('iai_tour_completed', 'true');
  };

  const handleRestartTour = () => {
    setIsMobileMenuOpen(false);
    setCurrentTourStep(0);
    setIsTourActive(true);
  };

  // 🛠️ Google 授權登入邏輯
  const login = useGoogleLogin({
    ux_mode: 'popup',
    scope: 'https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email',
    onSuccess: async (tokenResponse) => {
      try {
        const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
        });
        const data = await res.json();
        
        localStorage.setItem('userName', data.name);
        localStorage.setItem('userEmail', data.email);
        localStorage.setItem('userPicture', data.picture); 
        
        setUserName(data.name);
        setUserEmail(data.email);
        setUserPicture(data.picture);

        // ✅ 顯示跳頁遮罩，導向 portal/check
        setIsRedirecting(true);
        setTimeout(() => {
          window.location.href = 'https://www.iai.nkust.edu.tw/portal/check';
        }, 800);
      } catch (err) {
        console.error('取得用戶資料失敗', err);
      }
    },
    onError: () => alert('Google 登入失敗，請稍後再試'),
  });

  // 🚪 登出處理邏輯
  const handleLogout = () => {
    localStorage.removeItem('userName');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('userPicture');
    
    setUserName('');
    setUserEmail('');
    setUserPicture('');
    setIsUserMenuOpen(false);
    
    alert('已成功登出');
    navigate('/'); 
  };

  // 🌟 點擊卡片跳轉邏輯
  const handleCardNavigation = (card) => {
    if (card.path === '#') {
      alert("ℹ️ 本服務之教學頁面正在加緊製作中，敬請期待！");
      return;
    }
    if (card.isExternal || card.path.startsWith('http')) {
      window.open(card.path, '_blank', 'noopener,noreferrer');
    } else {
      navigate(card.path);
    }
  };

  // 側邊欄點擊滾動處理
  const scrollToSection = (ref, categoryId) => {
    setActiveCategory(categoryId);
    if (ref && ref.current) {
      const offset = 104;
      const elementPosition = ref.current.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.scrollY - offset;
      
      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth'
      });
    }
  };

  // 點擊外部關閉下拉選單
  useEffect(() => {
    const handleGlobalClick = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
      if (!e.target.closest('.setting-user-avatar-container')) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('click', handleGlobalClick);
    return () => document.removeEventListener('click', handleGlobalClick);
  }, []);

  // 🎙️ 語音搜尋初始化與邏輯
  useEffect(() => {
    const SpeechRec = window.SpeechRecognition || window.webkitRecognition || window.webkitSpeechRecognition;
    let rec = null;
    if (SpeechRec) {
      rec = new SpeechRec();
      rec.lang = 'zh-TW';
      rec.continuous = false;
      
      rec.onstart = () => setIsListening(true);
      rec.onend = () => setIsListening(false);
      rec.onerror = () => setIsListening(false);
      rec.onresult = (e) => {
        const resultText = e.results[0][0].transcript;
        setSearchQuery(resultText);
      };
      recognitionRef.current = rec;
    }

    return () => {
      if (rec) rec.stop();
    };
  }, []);

  const handleVoiceClick = () => {
    if (!recognitionRef.current) {
      alert('您的瀏覽器不支援語音搜尋。');
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      recognitionRef.current.start();
    }
  };

  const handleManualScroll = (direction) => {
    if (scrollRef.current) {
      const scrollAmount = 360; 
      scrollRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  // 🔍 核心過濾邏輯
  const filterCards = (cards) => {
    if (!searchQuery.trim()) return cards;
    const q = searchQuery.toLowerCase();
    return cards.filter(c => 
      (c.title && c.title.toLowerCase().includes(q)) || 
      (c.desc && c.desc.toLowerCase().includes(q))
    );
  };

  const filteredStaticCards = filterCards(staticCards);
  const filteredBackendCards = filterCards(backendCards);

  // 輔助函式：將搜尋到的關鍵字高亮顯示
  const renderHighlightedText = (text, highlight) => {
    if (!highlight.trim()) return text;
    const regex = new RegExp(`(${highlight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    const parts = text.split(regex);
    return parts.map((part, i) => 
      regex.test(part) ? <span key={i} className="setting-highlight">{part}</span> : part
    );
  };

  const filteredKeywords = searchQuery.trim() 
    ? searchKeywords.filter(k => k.toLowerCase().includes(searchQuery.toLowerCase()))
    : [];

  return (
    <div className={`setting-page-wrapper${pageLoaded ? ' page-loaded' : ''}`}>

      {/* ✅ 登入跳頁 loading 遮罩 */}
      {isRedirecting && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 9999,
          background: 'rgba(10, 10, 12, 0.95)',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: '20px',
          backdropFilter: 'blur(8px)',
        }}>
          {userPicture && (
            <img
              src={userPicture}
              alt={userName}
              referrerPolicy="no-referrer"
              style={{
                width: '60px', height: '60px', borderRadius: '50%',
                border: '2px solid #FF6B00', objectFit: 'cover',
                marginBottom: '4px',
              }}
            />
          )}
          {userName && (
            <p style={{ color: '#aaa', fontSize: '14px', margin: 0 }}>
              歡迎，<span style={{ color: '#fff', fontWeight: 600 }}>{userName}</span>
            </p>
          )}
          <div style={{
            width: '40px', height: '40px', border: '3px solid rgba(255,107,0,0.3)',
            borderTop: '3px solid #FF6B00', borderRadius: '50%',
            animation: 'spin 0.8s linear infinite'
          }} />
          <p style={{ color: '#fff', fontSize: '15px', letterSpacing: '0.05em', margin: 0 }}>
            正在為您導向...
          </p>
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      )}
      <style>{`/* 4. 手機版 RWD 斷點設定 (完全對齊首頁 767px) */
@media (max-width: 767px) {
    .menu-toggle { 
        display: flex !important; 
    }

    .setting-navbar .setting-nav-links { 
        display: none !important; 
        flex-direction: column !important; 
        position: absolute !important; 
        top: 84px !important; 
        left: 50% !important; 
        transform: translateX(-50%) !important; 
        width: 90% !important; 
        background: rgba(22, 22, 24, 0.98) !important; 
        backdrop-filter: blur(25px) saturate(180%); 
        -webkit-backdrop-filter: blur(25px) saturate(180%); 
        padding: 16px 24px !important; 
        gap: 10px !important; 
        text-align: center !important; 
        box-shadow: 0 15px 40px rgba(0, 0, 0, 0.5) !important; 
        border-radius: 16px !important; 
        border: 1px solid rgba(255, 255, 255, 0.08) !important; 
        z-index: 9999 !important; 
    }

    .setting-navbar .setting-nav-links.active { 
        display: flex !important; 
    }

    .setting-nav-links li { 
        width: 100% !important; 
    }

    .setting-nav-links a { 
        font-size: 16px !important; 
        display: block !important; 
        padding: 12px 0 !important; 
        color: #aaaaab !important;
        border-bottom: 1px solid rgba(255, 255, 255, 0.05) !important; 
        text-decoration: none;
        width: 100%;
    }

    .setting-nav-links li:last-child a {
        border-bottom: none !important; 
    }

    .setting-nav-links a:hover {
        color: #fff !important;
    }
}
        .setting-page-wrapper { width: 100%; min-height: 100vh; background: #2a2929; color: #f5f5f7; font-family: 'Inter', 'Noto Sans TC', sans-serif; position: relative; z-index: 0; padding-top: 0; box-sizing: border-box; display: flex; flex-direction: column; }
        .setting-page-wrapper::before { content: ''; position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: radial-gradient(ellipse at 60% 0%, rgba(211,84,0,0.1) 0%, transparent 65%), radial-gradient(circle at 85% 40%, rgba(211,84,0,0.04) 0%, transparent 50%); pointer-events: none; z-index: -1; }
        .setting-navbar { display: flex; justify-content: space-between; align-items: center; position: fixed; top: 0; left: 0; width: 100%; height: 84px; z-index: 100; padding: 0 5vw; background: rgba(22, 22, 24, 0.95); backdrop-filter: blur(20px) saturate(180%); -webkit-backdrop-filter: blur(20px) saturate(180%); border-bottom: 1px solid rgba(255, 255, 255, 0.06); box-shadow: 0 4px 30px rgba(0, 0, 0, 0.4); box-sizing: border-box; }
        .setting-nav-left, .setting-nav-right { display: flex; align-items: center; } .setting-nav-left { gap: 40px; } .setting-nav-right { gap: 16px; }
        .setting-logo-container img { height: 34px; width: auto; border-radius: 6px; }
        .setting-nav-links { display: flex; list-style: none; gap: 28px; padding: 0; margin: 0; }
        .setting-nav-links a { color: #aaaaab; font-weight: 500; font-size: 14px; text-decoration: none; transition: color 0.3s; letter-spacing: 0.5px; } .setting-nav-links a:hover { color: #fff; }
        .setting-nav-search-container { display: flex; align-items: center; background: rgba(255, 255, 255, 0.08); border-radius: 30px; padding: 8px 16px; width: 220px; position: relative; transition: all 0.4s ease; }
        .setting-nav-search-container:focus-within { width: 280px; background: rgba(255, 255, 255, 0.12); }
        .setting-nav-search-container input { background: transparent; border: none; outline: 0; color: #fff; font-size: 14px; width: 100%; margin-left: 8px; }
        .setting-nav-search-container input::placeholder { color: rgba(255, 255, 255, 0.5); }
        .setting-nav-search-container svg.setting-search-icon { width: 15px; height: 15px; stroke: #aaaaab; stroke-width: 2.2; fill: none; cursor: pointer; }
        .setting-search-suggestions { position: absolute; top: calc(100% + 12px); left: 0; width: 100%; background: rgba(28, 28, 32, 0.98); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 12px; list-style: none; padding: 8px 0; display: none; flex-direction: column; box-shadow: 0 15px 50px rgba(0, 0, 0, 0.3); z-index: 200; }
        .setting-search-suggestions.active { display: flex; } .setting-search-suggestions li { padding: 10px 20px; color: #fafafa; font-size: 13px; cursor: pointer; text-align: left; } .setting-search-suggestions li:hover { background: rgba(255, 255, 255, 0.05); color: #fff; }
        .setting-highlight { color: #FF6B00; font-weight: 600; } .setting-dock-divider { width: 1px; height: 14px; background: rgba(255, 255, 255, 0.15); margin: 0 10px; }
        .setting-voice-btn { background: transparent; border: none; width: 20px; height: 20px; display: flex; align-items: center; justify-content: center; cursor: pointer; } .setting-voice-btn svg { width: 14px; height: 14px; fill: #aaaaab; } .setting-voice-btn.listening svg { fill: #ff4a4a; animation: pulse 1.5s infinite; }
        @keyframes pulse { 0% { opacity: 0.6; } 50% { opacity: 1; } 100% { opacity: 0.6; } }
        .btn-google-login { background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1); width: 34px; height: 34px; border-radius: 50%; display: flex; justify-content: center; align-items: center; cursor: pointer; transition: background 0.3s, transform 0.2s; } .btn-google-login:hover { background: rgba(255, 255, 255, 0.1); transform: scale(1.05); }
        .setting-user-avatar-container { position: relative; display: flex; align-items: center; cursor: pointer; } .setting-user-avatar { width: 34px; height: 34px; border-radius: 50%; border: 2px solid #FF6B00; object-fit: cover; }
        .setting-user-dropdown { position: absolute; top: calc(100% + 12px); right: 0; background: rgba(18, 18, 20, 0.98); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 12px; padding: 12px; min-width: 180px; box-shadow: 0 10px 30px rgba(0,0,0,0.6); z-index: 250; }
        .btn-dropdown-logout { background: transparent; border: 1px solid rgba(255,255,255,0.1); width: 100%; color: #ff4a4a; padding: 6px; border-radius: 6px; margin-top: 8px; cursor: pointer; font-size: 12px; transition: background 0.3s; } .btn-dropdown-logout:hover { background: rgba(255,74,74,0.1); }
        .setting-btn-primary { background: linear-gradient(135deg, #FF6B00 0%, #D35400 100%); color: #fff; border: none; text-decoration: none; padding: 8px 18px; border-radius: 20px; font-size: 13px; font-weight: 600; transition: all 0.3s; box-shadow: 0 4px 12px rgba(211, 84, 0, 0.2); white-space: nowrap; } .setting-btn-primary:hover { transform: translateY(-1px); box-shadow: 0 6px 18px rgba(211, 84, 0, 0.4); }
        .platform-layout-container { width: 100%; display: flex; position: relative; z-index: 1; box-sizing: border-box; flex-grow: 1; align-items: stretch; }
        .platform-sidebar { width: 280px; position: -webkit-sticky; position: sticky; top: 0; height: 100vh; background: #1e1e1f; border-right: 1px solid rgba(255, 255, 255, 0.05); display: flex; flex-direction: column; gap: 28px; padding: 104px 24px 24px 24px; box-sizing: border-box; z-index: 10; overflow-y: auto; scrollbar-width: none; } .platform-sidebar::-webkit-scrollbar { display: none; }
        .sidebar-menu-group { display: flex; flex-direction: column; gap: 6px; } .sidebar-group-title { font-size: 11px; font-weight: 700; color: #86868b; text-transform: uppercase; letter-spacing: 1.5px; margin-bottom: 4px; padding-left: 12px; text-align: left; }
        .sidebar-item { position: relative; display: flex; align-items: center; gap: 12px; padding: 11px 16px; border-radius: 10px; color: #aaaaab; font-size: 14px; font-weight: 500; text-decoration: none; cursor: pointer; transition: all 0.2s ease; } .sidebar-item svg { width: 16px; height: 16px; stroke: currentColor; fill: none; stroke-width: 2; } .sidebar-item:hover { color: #fff; background: rgba(255, 255, 255, 0.04); }
        .sidebar-item.active { color: #fff; background: linear-gradient(90deg, rgba(255, 107, 0, 0.15) 0%, rgba(255, 107, 0, 0.02) 100%); font-weight: 600; } .sidebar-item.active svg { stroke: #FF6B00; } .sidebar-item.active::before { content: ''; position: absolute; left: 0; top: 20%; height: 60%; width: 4px; background: #FF6B00; border-radius: 0 4px 4px 0; box-shadow: 0 0 10px #FF6B00; }
        .sidebar-footer-spacer { margin-top: auto; display: flex; flex-direction: column; gap: 16px; padding-top: 10px; } .sidebar-profile-card { background: rgba(255, 255, 255, 0.03); border: 1px solid rgba(255, 255, 255, 0.05); border-radius: 12px; padding: 14px; display: flex; align-items: center; gap: 12px; position: relative; } .sidebar-avatar { width: 40px; height: 40px; border-radius: 50%; border: 1px solid #FF6B00; object-fit: cover; } .sidebar-profile-info { display: flex; flex-direction: column; min-width: 0; } .sidebar-profile-name { font-size: 13px; font-weight: 600; color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left; } .sidebar-profile-status { font-size: 11px; color: #FF6B00; margin-top: 1px; text-align: left; } .btn-sidebar-logout { background: transparent; border: none; color: #ff4a4a; font-size: 11px; cursor: pointer; padding: 2px 0; font-weight: 500; text-align: left; transition: opacity 0.2s; opacity: 0.8; } .btn-sidebar-logout:hover { opacity: 1; text-decoration: underline; }
        .sidebar-login-prompt { background: rgba(255, 107, 0, 0.03); border: 1px dashed rgba(255, 107, 0, 0.2); border-radius: 12px; padding: 14px; text-align: center; cursor: pointer; transition: all 0.3s; } .sidebar-login-prompt:hover { background: rgba(255, 107, 0, 0.08); border-color: #FF6B00; } .sidebar-login-prompt p { font-size: 12px; color: #aaaaab; margin: 0 0 8px 0; line-height: 1.4; } .btn-sidebar-login { font-size: 11px; font-weight: 600; color: #fff; background: #FF6B00; border: none; padding: 5px 12px; border-radius: 12px; cursor: pointer; }
        .platform-main-content { flex-grow: 1; min-width: 0; padding: 114px 40px 60px 40px; box-sizing: border-box; }
        .setting-page-header { margin-bottom: 35px; text-align: left; } .setting-page-header h1 { font-size: 32px; font-weight: 800; color: #fff; margin-bottom: 10px; letter-spacing: -0.5px; background: linear-gradient(135deg, #ffffff 40%, #a1a1a6 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; } .setting-page-header p { color: #aaaaab; font-size: 15px; margin: 0; }
        .section-block-title { font-size: 20px; font-weight: 700; color: #f4f4f5; margin: 40px 0 20px; display: flex; align-items: center; justify-content: space-between; gap: 10px; } .section-title-left { display: flex; align-items: center; gap: 10px; } .section-block-title span.indicator { width: 4px; height: 18px; background: #FF6B00; border-radius: 2px; }
        .carousel-wrapper { position: relative; display: flex; align-items: center; width: 100%; margin-bottom: 20px; } .carousel-btn { position: absolute; z-index: 12; width: 40px; height: 40px; border-radius: 50%; background: rgba(28, 28, 30, 0.8); border: 1px solid rgba(255,255,255,0.08); color: #fff; display: flex; justify-content: center; align-items: center; cursor: pointer; backdrop-filter: blur(10px); transition: all 0.3s; } .carousel-btn:hover { background: #FF6B00; border-color: #FF6B00; transform: scale(1.05); } .carousel-btn.left { left: -15px; } .carousel-btn.right { right: -15px; }
        .tech-grid { display: flex; gap: 20px; overflow-x: auto; scroll-behavior: smooth; padding: 10px 5px; width: 100%; scrollbar-width: none; } .tech-grid::-webkit-scrollbar { display: none; }
        .searchable-item-wrapper { position: relative; flex: 0 0 300px; } .theme-menu-card { display: flex; width: 100%; height: 100%; background: rgba(28, 28, 30, 0.4); border: 1px solid rgba(255, 255, 255, 0.06); border-radius: 16px; padding: 24px; flex-direction: column; transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); text-decoration: none; box-shadow: 0 15px 35px rgba(0, 0, 0, 0.2); box-sizing: border-box; cursor: pointer; } .theme-menu-card:hover { transform: translateY(-5px); background: rgba(45, 45, 50, 0.6); border-color: rgba(255, 107, 0, 0.3); box-shadow: 0 20px 40px rgba(0,0,0,0.4); }
        .theme-card-top { display: flex; align-items: center; gap: 16px; margin-bottom: 14px; } .theme-icon-box { font-size: 24px; width: 48px; height: 48px; background: rgba(255, 255, 255, 0.04); border-radius: 12px; display: flex; align-items: center; justify-content: center; border: 1px solid rgba(255, 255, 255, 0.06); } .theme-title-main { color: #fff; font-size: 17px; font-weight: 700; margin: 0; text-align: left; } .theme-subtitle-sub { color: #FF6B00; font-size: 11px; font-weight: 600; text-transform: uppercase; margin-top: 2px; text-align: left; }
        .theme-card-desc { color: #aaaaab; font-size: 13px; line-height: 1.5; text-align: left; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; height: 39px; } .theme-card-footer { display: flex; justify-content: space-between; align-items: center; margin-top: 16px; } .theme-card-action { font-size: 12px; font-weight: 600; color: #fff; display: flex; align-items: center; gap: 6px; opacity: 0.7; transition: opacity 0.3s; text-align: left; } .theme-menu-card:hover .theme-card-action { opacity: 1; color: #FF6B00; } .theme-card-action svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2.5; transition: transform 0.3s; } .theme-menu-card:hover .theme-card-action svg { transform: translateX(3px); }
        .youtube-layout-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(310px, 1fr)); gap: 28px; width: 100%; } .yt-style-card-wrapper { position: relative; }
        .yt-style-card { background: rgba(28, 28, 30, 0.3); border: 1px solid rgba(255, 255, 255, 0.05); border-radius: 16px; overflow: hidden; display: flex; flex-direction: column; text-decoration: none; transition: all 0.35s cubic-bezier(0.25, 0.8, 0.25, 1); box-shadow: 0 15px 35px rgba(0,0,0,0.3); height: 100%; cursor: pointer; position: relative; }
        .yt-thumb-container { width: 100%; aspect-ratio: 16 / 9; position: relative; overflow: hidden; background: #000; } .yt-thumb-img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.6s cubic-bezier(0.16, 1, 0.3, 1); } .yt-default-gradient-thumb { width: 100%; height: 100%; background: linear-gradient(135deg, #27272a 0%, #18181b 100%); display: flex; align-items: center; justify-content: center; position: relative; } .yt-default-gradient-thumb::after { content: 'iAI MODULE'; font-size: 11px; font-weight: 700; color: rgba(255,255,255,0.15); letter-spacing: 2px; } .yt-play-overlay { position: absolute; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0, 0, 0, 0.4); display: flex; align-items: center; justify-content: center; opacity: 0; transition: opacity 0.3s ease; } .yt-play-icon-circle { width: 44px; height: 44px; background: #FF6B00; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 15px rgba(255, 107, 0, 0.4); transform: scale(0.8); transition: transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275); } .yt-play-icon-circle svg { width: 16px; height: 16px; fill: #fff; margin-left: 2px; }
        .yt-badge { position: absolute; top: 12px; left: 12px; background: rgba(24, 24, 27, 0.85); backdrop-filter: blur(5px); color: #f4f4f5; font-size: 11px; font-weight: 600; padding: 4px 10px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.08); }
        .yt-info-content { padding: 20px; display: flex; flex-direction: column; flex-grow: 1; box-sizing: border-box; } .yt-video-title { color: #fff; font-size: 16px; font-weight: 700; line-height: 1.4; margin: 0 0 8px 0; text-align: left; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; height: 44px; transition: color 0.3s; } .yt-video-desc { color: #aaaaab; font-size: 13px; line-height: 1.5; margin: 0 0 12px 0; text-align: left; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; height: 39px; } .yt-card-bottom { display: flex; justify-content: space-between; align-items: center; margin-top: auto; }
        .yt-style-card:hover { transform: translateY(-6px); border-color: rgba(255, 107, 0, 0.35); box-shadow: 0 20px 35px rgba(0,0,0,0.4); background: rgba(45, 45, 50, 0.5); } .yt-style-card:hover .yt-thumb-img { transform: scale(1.05); } .yt-style-card:hover .yt-play-overlay { opacity: 1; } .yt-style-card:hover .yt-play-icon-circle { transform: scale(1); } .yt-style-card:hover .yt-video-title { color: #FF6B00; }
        .status-placeholder-box { width: 100%; padding: 50px; background: rgba(255,255,255,0.01); border: 1px dashed rgba(255,255,255,0.06); border-radius: 16px; text-align: center; color: #aaaaab; font-size: 14px; grid-column: 1 / -1; }
        .setting-footer { width: 100%; text-align: center; padding: 30px 0; color: #86868b; font-size: 13px; background: #161618; border-top: 1px solid rgba(255, 255, 255, 0.05); position: relative; z-index: 20; box-sizing: border-box; margin-top: auto; }
        @media(max-width: 1200px){ .platform-sidebar { display: none; } .platform-main-content { padding: 114px 24px 40px 24px; } }
        @media(max-width: 992px){ .setting-nav-search-container { display: none; } .carousel-btn { display: none; } }

        /* 🎬 進場動畫 Keyframes */
        @keyframes fadeInDown { from { opacity: 0; transform: translateY(-18px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes fadeInUp   { from { opacity: 0; transform: translateY(22px);  } to { opacity: 1; transform: translateY(0); } }
        @keyframes fadeInLeft { from { opacity: 0; transform: translateX(-24px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes fadeInRight{ from { opacity: 0; transform: translateX(24px);  } to { opacity: 1; transform: translateX(0); } }
        @keyframes fadeInScale{ from { opacity: 0; transform: scale(0.94);       } to { opacity: 1; transform: scale(1);    } }

        /* 未觸發時隱藏 */
        .anim-navbar, .anim-sidebar, .anim-header, .anim-section, .anim-card, .anim-footer {
          opacity: 0;
        }
        /* 觸發後執行動畫 */
        .page-loaded .anim-navbar  { animation: fadeInDown  0.55s cubic-bezier(0.16,1,0.3,1) forwards; }
        .page-loaded .anim-sidebar { animation: fadeInLeft  0.6s  cubic-bezier(0.16,1,0.3,1) 0.1s forwards; }
        .page-loaded .anim-header  { animation: fadeInUp    0.6s  cubic-bezier(0.16,1,0.3,1) 0.15s forwards; }
        .page-loaded .anim-section { animation: fadeInUp    0.55s cubic-bezier(0.16,1,0.3,1) 0.25s forwards; }
        .page-loaded .anim-footer  { animation: fadeInUp    0.5s  cubic-bezier(0.16,1,0.3,1) 0.35s forwards; }
        /* 卡片用 nth-child 錯開入場 */
        .page-loaded .anim-card          { animation: fadeInScale 0.5s cubic-bezier(0.16,1,0.3,1) forwards; }
        .page-loaded .anim-card:nth-child(1) { animation-delay: 0.3s; }
        .page-loaded .anim-card:nth-child(2) { animation-delay: 0.38s; }
        .page-loaded .anim-card:nth-child(3) { animation-delay: 0.46s; }
        .page-loaded .anim-card:nth-child(4) { animation-delay: 0.54s; }
        .page-loaded .anim-card:nth-child(5) { animation-delay: 0.62s; }
        .page-loaded .anim-card:nth-child(n+6) { animation-delay: 0.7s; }

        .iai-tour-overlay { position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; z-index: 99998; pointer-events: auto; }
        /* SVG 遮罩層：全畫面暗色，中間挖洞讓目標元素清晰顯示 */
        .iai-tour-mask-svg { position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; z-index: 99999; pointer-events: auto; }
        /* 橘色外框：疊在挖洞上方，只是邊框不遮擋內容 */
        .iai-tour-spotlight-border { position: fixed; border-radius: 14px; border: 2.5px solid #FF6B00; box-shadow: 0 0 0 1px rgba(255,107,0,0.2), 0 0 20px rgba(255,107,0,0.3); z-index: 100000; transition: all 0.45s cubic-bezier(0.25, 1, 0.5, 1); pointer-events: none; }
        .iai-tour-card { position: fixed; z-index: 100001; width: 420px; max-width: calc(100vw - 32px); background: linear-gradient(145deg, #1e1e22 0%, #17171a 100%); border: 1px solid rgba(255, 107, 0, 0.5); border-radius: 20px; padding: 0; box-shadow: 0 24px 60px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,107,0,0.1); color: #f5f5f7; font-family: 'Inter', 'Noto Sans TC', sans-serif; animation: tourCardIn 0.3s cubic-bezier(0.16, 1, 0.3, 1); pointer-events: auto; overflow: hidden; }
        @keyframes tourCardIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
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
      `}</style>

      {/* 🧭 新手引導核心 DOM 渲染節點區 */}
      {isTourActive && tourSteps[currentTourStep] && (
        <div className="iai-tour-overlay">
          {/* ── SVG 遮罩：全畫面暗色 + 中間用 xor 挖洞，讓目標元素完全清晰 ── */}
          <svg
            className="iai-tour-mask-svg"
            onClick={handleCloseTour}
            style={{ cursor: 'default' }}
          >
            <defs>
              <mask id="iai-spotlight-mask">
                {/* 白色 = 顯示（暗色遮罩區） */}
                <rect x="0" y="0" width="100%" height="100%" fill="white" />
                {/* 黑色圓角矩形 = 挖洞（完全透明，目標元素原色顯示） */}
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
            {/* 暗色遮罩層，套用挖洞遮罩 */}
            <rect
              x="0" y="0"
              width="100%" height="100%"
              fill="rgba(0,0,0,0.75)"
              mask="url(#iai-spotlight-mask)"
            />
          </svg>

          {/* ── 橘色外框：純邊框，不遮擋內容 ── */}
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

          {/* ── 教學卡片：位置由 tourCardStyle 決定，計算完成前不渲染 ── */}
          {tourCardStyle && (
          <div className="iai-tour-card" style={tourCardStyle} onClick={(e) => e.stopPropagation()}>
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

      {/* 🧭 上方導覽列 */}
      <nav className="setting-navbar anim-navbar">
        <div className="setting-nav-left">
          <Link to="/" className="setting-logo-container">
            <img src="/Logo.jpeg" alt="高科 iAI" />
          </Link>
          
          {/* 連結列表：當 isMobileMenuOpen 為 true 時，加上 active 的 class（比照首頁） */}
          <ul className={`setting-nav-links ${isMobileMenuOpen ? 'active' : ''}`}>
            <li>
              <a
                href={userName ? "https://www.iai.nkust.edu.tw/portal/check" : undefined}
                target={userName ? "_blank" : undefined}
                rel={userName ? "noreferrer" : undefined}
                style={{ cursor: 'pointer' }}
                onClick={(e) => {
                  if (!userName) {
                    e.preventDefault();
                    alert('⚠️ 請先登入 Google 帳號，才能申請 API KEY。');
                    login();
                  }
                }}
              >取得API KEY</a>
            </li>
            <li><Link to="/models">可用模型</Link></li>
            <li><Link to="/announcement">公告中心</Link></li>
            <li><Link to="/FAQ" onClick={() => setIsMobileMenuOpen(false)}>常見問題</Link></li>
            
          </ul>
        </div>
        
        <div className="setting-nav-right">
          {/* 🔍 搜尋容器 */}
          <div className="setting-nav-search-container" ref={searchContainerRef}>
            <svg className="setting-search-icon" viewBox="0 0 24 24"><path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
            <input 
              type="text" 
              placeholder={isListening ? "聆聽中..." : "搜尋高科 iAI"} 
              autoComplete="off" 
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => setShowSuggestions(true)}
            />
            <div className="setting-dock-divider"></div>
            <button 
              className={`setting-voice-btn ${isListening ? 'listening' : ''}`} 
              onClick={handleVoiceClick}
              aria-label="語音輸入"
            >
              <svg viewBox="0 0 24 24"><path d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z"></path></svg>
            </button>

            {/* 🔍 推薦關鍵字下拉選單 */}
            {showSuggestions && searchQuery.trim() && (
              <ul className="setting-search-suggestions active">
                {filteredKeywords.length > 0 ? (
                  filteredKeywords.map((item, index) => (
                    <li 
                      key={index} 
                      onClick={(e) => {
                        e.stopPropagation();
                        setSearchQuery(item);
                        setShowSuggestions(false);
                      }}
                    >
                      {renderHighlightedText(item, searchQuery)}
                    </li>
                  ))
                ) : (
                  <li className="no-result">搜尋："{searchQuery}"</li>
                )}
              </ul>
            )}
          </div>

          {!userName ? (
            <div className="btn-google-login" onClick={login} aria-label="Google登入">
              <svg width="18" height="18" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.53-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-8.17z"/>
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.11 0-5.74-2.11-6.68-4.96H1.21v3.15C3.18 21.88 7.39 24 12 24z"/>
                <path fill="#FBBC05" d="M5.32 14.24c-.24-.72-.38-1.5-.38-2.31s.14-1.59.38-2.31V6.46H1.21C.44 8.01 0 9.75 0 11.5s.44 3.49 1.21 5.04l4.11-3.3z"/>
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.39 0 3.18 2.12 1.21 5.46l4.11 3.3c.94-2.85 3.57-4.96 6.68-4.96z"/>
              </svg>
            </div>
          ) : (
            <div className="setting-user-avatar-container" onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}>
              <img 
                src={userPicture || "https://www.w3schools.com/howto/img_avatar.png"} 
                alt="User Avatar" 
                className="setting-user-avatar"
                referrerPolicy="no-referrer" 
              />
              {isUserMenuOpen && (
                <div className="setting-user-dropdown" onClick={(e) => e.stopPropagation()}>
                  <div>
                    <span style={{ fontWeight: 600, fontSize: '13px' }}>{userName}</span>
                    <span style={{ color: '#FF6B00', fontSize: '11px', display: 'block', marginTop: '2px' }}>👤 已認證用戶</span>
                  </div>
                  <button className="btn-dropdown-logout" onClick={handleLogout}>🚪 登出帳號</button>
                </div>
              )}
            </div>
          )}
          
          <Link to="/" className="setting-btn-primary">返回首頁</Link>

          {/* 🍔 這裡新增與首頁一模一樣的漢堡排按鈕結構，並且綁定你的 isMobileMenuOpen 狀態 */}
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

      {/* 💻 雙欄式平台結構 */}
      <div className="platform-layout-container">
        
        {/* ⬅️ 左側導航分類選單 */}
        <aside className="platform-sidebar anim-sidebar">
          <div className="sidebar-menu-group">
            <div className="sidebar-group-title">教材分類</div>
            <div 
              className={`sidebar-item ${activeCategory === 'core' ? 'active' : ''}`}
              onClick={() => scrollToSection(coreSectionRef, 'core')}
            >
              <svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h7" strokeLinecap="round"/></svg>
              <span>經典核心教材</span>
            </div>
            <div 
              className={`sidebar-item ${activeCategory === 'cloud' ? 'active' : ''}`}
              onClick={() => scrollToSection(cloudSectionRef, 'cloud')}
            >
              <svg viewBox="0 0 24 24"><path d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 100-6 3 3 0 000 6z" strokeLinecap="round" strokeLinejoin="round"/></svg>
              <span>校端雲端教材庫</span>
            </div>
          </div>

          <div className="sidebar-footer-spacer">
            <div className="sidebar-menu-group">
              <div className="sidebar-group-title">系統快速連結</div>
              <a href="#" className="sidebar-item">
                <svg viewBox="0 0 24 24"><path d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" strokeLinecap="round" strokeLinejoin="round"/></svg>
                <span>API 文件手冊</span>
              </a>
              <a
                href={userName ? "https://www.iai.nkust.edu.tw/portal/check" : undefined}
                target={userName ? "_blank" : undefined}
                rel={userName ? "noreferrer" : undefined}
                className="sidebar-item"
                style={{ cursor: 'pointer' }}
                onClick={(e) => {
                  if (!userName) {
                    e.preventDefault();
                    alert('⚠️ 請先登入 Google 帳號，才能申請 API KEY。');
                    login();
                  }
                }}
              >
                <svg viewBox="0 0 24 24"><path d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" strokeLinecap="round" strokeLinejoin="round"/></svg>
                <span>GPU 算力申請</span>
              </a>
              {/* 🧭 新增一個重新觀看教學手動啟動入口 */}
              <div className="sidebar-item" onClick={handleRestartTour} style={{ borderTop: '1px solid rgba(255,255,255,0.05)', marginTop: '8px' }}>
                <svg viewBox="0 0 24 24" stroke="#FF6B00"><path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" strokeLinecap="round" strokeLinejoin="round"/></svg>
                <span style={{ color: '#FF6B00', fontWeight: 'bold' }}>重新觀看引導教學</span>
              </div>
            </div>

            {userName ? (
              <div className="sidebar-profile-card">
                <img 
                  src={userPicture || "https://www.w3schools.com/howto/img_avatar.png"} 
                  alt="Sidebar User Avatar" 
                  className="sidebar-avatar"
                  referrerPolicy="no-referrer"
                />
                <div className="sidebar-profile-info">
                  <span className="sidebar-profile-name">{userName}</span>
                  <span className="sidebar-profile-status">已認證學員</span>
                  <button className="btn-sidebar-logout" onClick={handleLogout}>登出</button>
                </div>
              </div>
            ) : (
              <div className="sidebar-login-prompt" onClick={login}>
                <p>登入 Google 帳號<br/>同步您的學員頭像</p>
                <button className="btn-sidebar-login">立即登入</button>
              </div>
            )}
          </div>
        </aside>

        {/* ➡️ 右側主要內容區 */}
        <main className="platform-main-content">
          <div className="setting-page-header anim-header">
            <h1>高科 iAI 教學中心</h1>
            <p>從零到一，快速配置。提供最完整的圖文指南與代碼串接範例，帶您輕鬆駕馭強大 AI 算力環境。</p>
          </div>

          {/* 📦 分類一：經典核心教材 */}
          <div className="section-block-title anim-section" ref={coreSectionRef}>
            <div className="section-title-left">
              <span className="indicator"></span>經典核心教材
            </div>
          </div>

          <div className="carousel-wrapper" ref={carouselWrapperRef}>
            <button className="carousel-btn left" onClick={() => handleManualScroll('left')}>
              <svg viewBox="0 0 24 24" width="16" height="16"><path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </button>

            <div className="tech-grid" ref={scrollRef}>
              {filteredStaticCards.length > 0 ? (
                filteredStaticCards.map((card) => {
                  return (
                    <div key={card.id} className="searchable-item-wrapper anim-card">
                      <div className="theme-menu-card" onClick={() => handleCardNavigation(card)}>
                        <div className="theme-card-top">
                          <div className="theme-icon-box">{card.icon}</div>
                          <div>
                            <div className="theme-title-main">
                              {renderHighlightedText(card.title, searchQuery)}
                            </div>
                            <div className="theme-subtitle-sub">{card.subtitle}</div>
                          </div>
                        </div>
                        <div className="theme-card-desc">
                          {renderHighlightedText(card.desc, searchQuery)}
                        </div>
                        <div className="theme-card-footer">
                          <div className="theme-card-action">
                            <span>配置與指南</span>
                            <svg viewBox="0 0 24 24"><path d="M5 12h14M12 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round"/></svg>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="status-placeholder-box">
                  <p>🔍 找不到符合「{searchQuery}」的核心教材項目。</p>
                </div>
              )}
            </div>

            <button className="carousel-btn right" onClick={() => handleManualScroll('right')}>
              <svg viewBox="0 0 24 24" width="16" height="16"><path d="M9 18l6-6-6-6" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </button>
          </div>

          {/* 📹 分類二：校端雲端教材庫 */}
          <div className="section-block-title" ref={cloudSectionRef} style={{marginTop: '60px'}}>
            <div className="section-title-left">
              <span className="indicator"></span>校端雲端教材庫
            </div>
          </div>
          
          {isLoadingBackend ? (
            <div className="status-placeholder-box">
              <p>🔄 正在讀取雲端教材庫項目...</p>
            </div>
          ) : filteredBackendCards.length > 0 ? (
            <div className="youtube-layout-grid">
              {filteredBackendCards.map((card) => {
                return (
                  <div key={card.id} className="searchable-item-wrapper yt-style-card-wrapper">
                    <div className="yt-style-card" onClick={() => handleCardNavigation(card)}>
                      
                      <div className="yt-thumb-container">
                        {card.cover ? (
                          <img src={card.cover} alt={card.title} className="yt-thumb-img" loading="lazy" />
                        ) : (
                          <div className="yt-default-gradient-thumb"></div>
                        )}
                        <div className="yt-badge">雲端同步課程</div>
                        
                        <div className="yt-play-overlay">
                          <div className="yt-play-icon-circle">
                            <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                          </div>
                        </div>
                      </div>

                      <div className="yt-info-content">
                        <h3 className="yt-video-title">
                          {renderHighlightedText(card.title, searchQuery)}
                        </h3>
                        <p className="yt-video-desc">
                          {renderHighlightedText(card.desc, searchQuery)}
                        </p>
                        <div className="yt-card-bottom">
                          <span style={{fontSize: '11px', color: '#aaaaab'}}>點擊播放影片</span>
                        </div>
                      </div>
                    </div>

                  </div>
                );
              })}
            </div>
          ) : (
            <div className="youtube-layout-grid">
              <div className="status-placeholder-box">
                <p>🎬 {searchQuery ? `找不到符合「${searchQuery}」的雲端課程。` : '雲端教材庫目前尚無發布的影片項目。'}</p>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* 👑 全寬頁尾 */}
      <footer className="setting-footer anim-footer">
        <p>&copy; 2026 高科 iAI - 邁向全校普惠的 AI 智慧校園. All rights reserved.</p>
      </footer>
    </div>
  );
}

export default Setting;