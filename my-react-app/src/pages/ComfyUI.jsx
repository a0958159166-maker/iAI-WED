import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useGoogleLogin } from '@react-oauth/google';

// 👑 定義有權限的管理員 Email 清單
const ADMIN_EMAILS = [
  'c113118128@nkust.edu.tw', 
  'teacher-mail@nkust.edu.tw'
];

function AIcoding() {
  const navigate = useNavigate();

  // 搜尋與狀態控制
  const [searchQuery, setSearchQuery] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false); // 手機漢堡排狀態
  const [isListening, setIsListening] = useState(false); // 語音搜尋狀態

  // 使用者認證狀態
  const [user, setUser] = useState({
    isLoggedIn: false,
    name: '',
    email: '',
    picture: ''
  });
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false); // 控制頭像下拉選單

  // Google 登入 Hook
  const login = useGoogleLogin({
    ux_mode: 'popup',
    scope: 'https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email',
    onSuccess: async (tokenResponse) => {
      try {
        const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
        });
        const data = await res.json();
        
        localStorage.setItem("isLoggedIn", "true");
        localStorage.setItem("userName", data.name);
        localStorage.setItem("userEmail", data.email);
        localStorage.setItem("userPicture", data.picture);
        
        setUser({
          isLoggedIn: true,
          name: data.name,
          email: data.email,
          picture: data.picture
        });

        alert(`登入成功！歡迎 ${data.name}`);
      } catch (error) {
        console.error("取得 Google 使用者資料失敗:", error);
      }
    },
    onError: (error) => {
      console.error('Google 登入失敗原因:', error);
      alert('Google 登入失敗，請稍後再試');
    },
  });

  // 登出功能
  const logout = () => {
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("userName");
    localStorage.removeItem("userEmail");
    localStorage.removeItem("userPicture");
    setUser({ isLoggedIn: false, name: '', email: '', picture: '' });
    setIsUserMenuOpen(false);
    alert('已成功登出');
  };

  // 判斷是否為管理員
  const isAdmin = ADMIN_EMAILS.includes(user.email);

  // 語音搜尋邏輯
  const handleVoiceSearch = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('您的瀏覽器不支援語音搜尋。');
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'zh-TW';
    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onresult = (event) => setSearchQuery(event.results[0][0].transcript);
    recognition.start();
  };

  // 全域點擊監聽：點擊外部自動收合選單
  useEffect(() => {
    // 1. 初始化從快取加載登入狀態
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

    const handleGlobalClick = (e) => {
      if (!e.target.closest('.setting-user-avatar-container')) {
        setIsUserMenuOpen(false);
      }
      if (!e.target.closest('.setting-navbar') && !e.target.closest('.mobile-menu-card-standalone')) {
        setIsMobileMenuOpen(false);
      }
    };
    document.addEventListener('click', handleGlobalClick);
    return () => document.removeEventListener('click', handleGlobalClick);
  }, []);

  // 動態注入 CSS（導覽列完全對齊標準頁面樣式）
  useEffect(() => {
    const styleEl = document.createElement('style');
    styleEl.innerHTML = `
      * { margin: 0; padding: 0; box-sizing: border-box; }
      .aicoding-body-wrapper {
        font-family: 'Inter', 'Noto Sans TC', sans-serif;
        color: #f5f5f7;
        background: #3d3b3b;
        position: relative;
        z-index: 0;
        min-height: 100vh;
        padding-top: 100px;
        overflow-x: hidden;
      }
      .aicoding-body-wrapper::before {
        content: ''; position: fixed; top: 0; left: -10%; width: 120%; height: 100vh;
        background: radial-gradient(ellipse at 50% 0%, rgba(211,84,0,0.12) 0%, transparent 60%),
                    radial-gradient(circle at 75% 35%, rgba(211,84,0,0.06) 0%, transparent 50%),
                    radial-gradient(circle at 15% 75%, rgba(255,255,255,0.02) 0%, transparent 50%);
        pointer-events: none; z-index: -1;
      }

      /* 🧭 標準對齊導覽列樣式 */
      .setting-navbar {
        display: flex; justify-content: space-between; align-items: center; 
        position: fixed; top: 0; left: 0; width: 100%; z-index: 1000; padding: 16px 5vw;
        background: rgba(22, 22, 24, 0.85); 
        backdrop-filter: blur(20px) saturate(180%); -webkit-backdrop-filter: blur(20px) saturate(180%);
        border-bottom: 1px solid rgba(255, 255, 255, 0.06); box-shadow: 0 4px 30px rgba(0, 0, 0, 0.4);
      }
      .setting-nav-left, .setting-nav-right { display: flex; align-items: center; }
      .setting-nav-left { gap: 40px; } 
      .setting-nav-right { gap: 20px; }
      .setting-logo-container { display: flex; align-items: center; text-decoration: none; cursor: pointer; }
      .setting-logo-container img { height: 32px; width: auto; border-radius: 6px; }
      
      .setting-nav-links { display: flex; list-style: none; gap: 28px; margin: 0; padding: 0; }
      .setting-nav-links a { color: #aaaaab; font-weight: 500; font-size: 14px; text-decoration: none; transition: color 0.2s; letter-spacing: 0.5px; }
      .setting-nav-links a:hover { color: #fff; }

      /* 🔍 標準精緻搜尋欄 */
      .setting-nav-search-container { 
        display: flex; align-items: center; background: rgba(255, 255, 255, 0.04); 
        border: 1px solid rgba(255,255,255,0.06); border-radius: 8px; padding: 6px 12px; 
        width: 200px; transition: all 0.3s ease; 
      }
      .setting-nav-search-container:focus-within { 
        width: 260px; background: rgba(255,255,255,0.07); border-color: rgba(255,107,0,0.4); 
      }
      .setting-nav-search-container input { 
        background: transparent; border: none; outline: none; color: #fff; font-size: 13px; width: 100%; margin-left: 8px; 
      }
      .setting-nav-search-container input::placeholder { color: #555; }
      .setting-search-icon { flex-shrink: 0; }
      .setting-dock-divider { width: 1px; height: 12px; background: rgba(255,255,255,0.12); margin: 0 8px; }
      
      .setting-voice-btn { background: transparent; border: none; cursor: pointer; display: flex; align-items: center; }
      .setting-voice-btn.listening svg { fill: #FF6B00 !important; filter: drop-shadow(0 0 6px #FF6B00); }

      /* 🚀 右側按鈕與大頭貼 */
      .setting-btn-primary { 
        background: linear-gradient(135deg, #FF6B00 0%, #D35400 100%); color: #fff; 
        border: none; text-decoration: none; padding: 8px 18px; border-radius: 8px; 
        font-size: 13px; font-weight: 600; transition: all 0.2s; cursor: pointer; 
      }
      .setting-btn-primary:hover { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(211, 84, 0, 0.35); }
      
      .btn-google-login { 
        background: rgba(255, 255, 255, 0.02); border: 1px solid rgba(255, 255, 255, 0.08); 
        width: 34px; height: 34px; border-radius: 50%; display: flex; justify-content: center; align-items: center; cursor: pointer; transition: all 0.2s; 
      }
      .btn-google-login:hover { background: rgba(255, 255, 255, 0.08); }
      
      .setting-user-avatar-container { position: relative; display: flex; align-items: center; cursor: pointer; }
      .setting-user-avatar { width: 34px; height: 34px; border-radius: 50%; border: 2px solid #FF6B00; object-fit: cover; }
      
      .setting-user-dropdown { 
        position: absolute; top: calc(100% + 10px); right: 0; background: #1c1c20; 
        border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 10px; padding: 12px; 
        min-width: 170px; box-shadow: 0 10px 30px rgba(0,0,0,0.6); z-index: 1000; display: flex; flex-direction: column; gap: 8px; 
      }
      .dropdown-info { font-size: 12px; color: #aaaaab; padding-bottom: 6px; border-bottom: 1px solid rgba(255,255,255,0.05); }
      .dropdown-info span { color: #fff; font-weight: 600; display: block; margin-bottom: 2px; }
      .btn-dropdown-logout { background: transparent; border: none; color: #EA4335; font-size: 13px; font-weight: 600; text-align: left; cursor: pointer; width: 100%; padding: 4px 0; }

      /* 🍔 手機版漢堡排按鈕控制 */
      .menu-toggle {
        display: none; flex-direction: column; justify-content: space-between;
        width: 20px; height: 14px; background: transparent; border: none; cursor: pointer; padding: 0; order: 10;
      }
      .menu-toggle span { width: 100%; height: 2px; background-color: #aaaaab; transition: all 0.3s ease; transform-origin: left center; }
      .menu-toggle.active span:nth-child(1) { transform: rotate(45deg) translateY(-1px); background-color: #fff; }
      .menu-toggle.active span:nth-child(2) { opacity: 0; }
      .menu-toggle.active span:nth-child(3) { transform: rotate(-45deg) translateY(1px); background-color: #fff; }

      /* 手機版獨立展開選單卡片 */
      .mobile-menu-card-standalone {
        position: fixed; top: 70px; left: 5vw; width: 90vw; background: #141416;
        border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 12px;
        padding: 12px 0; box-shadow: 0 20px 40px rgba(0,0,0,0.6); list-style: none; z-index: 999;
        animation: mobileMenuSlide 0.25s ease forwards; display: flex; flex-direction: column;
      }
      .mobile-menu-card-standalone li a {
        display: block; padding: 12px 24px; color: #aaaaab; text-decoration: none; font-size: 14px; font-weight: 500;
      }
      .mobile-menu-card-standalone li a:hover { color: #fff; background: rgba(255,255,255,0.02); }

      @keyframes mobileMenuSlide { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }

      /* 🧪 內容區樣式維持 */
      .tutorial-container { max-width: 1200px; margin: 40px auto; padding: 0 24px; position: relative; z-index: 1; }
      .page-header { margin-bottom: 40px; text-align: center; }
      .page-header .badge { display: inline-block; background: rgba(255, 107, 0, 0.15); color: #FF6B00; padding: 6px 16px; border-radius: 30px; font-size: 13px; font-weight: 700; letter-spacing: 1px; margin-bottom: 16px; border: 1px solid rgba(255, 107, 0, 0.3); }
      .page-header h1 { font-size: 42px; font-weight: 800; background: linear-gradient(135deg, #fff 0%, #a1a1a6 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; margin-bottom: 16px; letter-spacing: -1px; }
      .page-header p { color: #aaaaab; font-size: 16px; max-width: 600px; margin: 0 auto; line-height: 1.6; }
      .video-section { background: rgba(28, 28, 30, 0.5); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 24px; padding: 24px; box-shadow: 0 30px 60px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.1); margin-bottom: 40px; position: relative; }
      .video-section::before { content: ''; position: absolute; top: -2px; left: 50%; transform: translateX(-50%); width: 40%; height: 2px; background: linear-gradient(90deg, transparent, #FF6B00, transparent); box-shadow: 0 0 20px #FF6B00; z-index: 2; }
      .video-wrapper { position: relative; padding-bottom: 56.25%; height: 0; border-radius: 16px; overflow: hidden; background: #000; border: 1px solid rgba(255,255,255,0.05); }
      .video-wrapper iframe { position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: none; }
      .split-grid { display: grid; grid-template-columns: 1.2fr 1fr; gap: 32px; }
      .glass-panel { background: rgba(28, 28, 30, 0.4); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border: 1px solid rgba(255, 255, 255, 0.06); border-radius: 24px; padding: 32px; box-shadow: 0 15px 35px rgba(0, 0, 0, 0.2); transition: all 0.3s ease; }
      .glass-panel:hover { border-color: rgba(255, 107, 0, 0.2); background: rgba(40, 40, 45, 0.6); }
      .panel-title { display: flex; align-items: center; gap: 12px; font-size: 20px; font-weight: 700; color: #fff; margin-bottom: 24px; }
      .panel-title span { color: #FF6B00; font-size: 24px; }
      .slide-wrapper { position: relative; padding-bottom: 60%; height: 0; border-radius: 12px; overflow: hidden; background: rgba(0, 0, 0, 0.5); border: 1px solid rgba(255, 255, 255, 0.1); margin-bottom: 24px; }
      .slide-wrapper iframe { position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: none; }
      .download-btn { display: flex; justify-content: center; align-items: center; gap: 10px; width: 100%; padding: 16px; background: rgba(255, 255, 255, 0.03); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 14px; color: #fff; font-size: 15px; font-weight: 600; text-decoration: none; transition: all 0.3s; }
      .download-btn:hover { background: rgba(255, 107, 0, 0.15); border-color: #FF6B00; color: #FF6B00; box-shadow: 0 0 20px rgba(255, 107, 0, 0.2); }
      .download-btn svg { width: 20px; height: 20px; fill: currentColor; }
      .timeline { position: relative; padding-left: 24px; margin-top: 10px; }
      .timeline::before { content: ''; position: absolute; left: 0; top: 8px; bottom: 0; width: 2px; background: rgba(255, 255, 255, 0.1); }
      .step { position: relative; margin-bottom: 32px; }
      .step:last-child { margin-bottom: 0; }
      .step::before { content: ''; position: absolute; left: -29px; top: 4px; width: 12px; height: 12px; border-radius: 50%; background: #3d3b3b; border: 2px solid #FF6B00; z-index: 1; box-shadow: 0 0 10px rgba(255, 107, 0, 0.5); }
      .step h3 { font-size: 16px; color: #fff; margin-bottom: 8px; font-weight: 600; }
      .step p { font-size: 14px; color: #aaaaab; line-height: 1.6; }
      
      footer { text-align: center; padding: 60px 0 40px; color: #86868b; font-size: 13px; border-top: 1px solid rgba(255, 255, 255, 0.05); margin-top: 60px; }

      /* 📱 響應式斷點設計 */
      @media(max-width: 992px){ 
        .split-grid { grid-template-columns: 1fr; } 
        .setting-nav-search-container { display: none; } 
      }
      @media(max-width: 767px){ 
        .setting-nav-links { display: none; } 
        .setting-btn-primary { display: none; } 
        .menu-toggle { display: flex; } 
      }
    `;
    document.head.appendChild(styleEl);

    return () => {
      document.head.removeChild(styleEl);
    };
  }, []);

  // 鍵盤觸發搜尋
  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (searchQuery.trim()) {
        alert(`即將為您搜尋: ${searchQuery}`);
      }
    }
  };

  return (
    <div className="aicoding-body-wrapper">
      {/* 🧭 全新同步頂部導覽列 */}
      <nav className="setting-navbar">
        <div className="setting-nav-left">
          <Link to="/" className="setting-logo-container">
            <img src="/Logo.jpeg" alt="高科 iAI" />
          </Link>
          <ul className="setting-nav-links">
            <li><a href="https://www.iai.nkust.edu.tw/apply/" target="_blank" rel="noreferrer">取得API KEY</a></li>
            <li><Link to="/setting">教學中心</Link></li>
            <li><Link to="/announcement">公告中心</Link></li>
            <li><Link to="/models">可用模型</Link></li>
          </ul>
        </div>
        
        <div className="setting-nav-right">
          <div className="setting-nav-search-container">
            <svg className="setting-search-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#aaaaab" strokeWidth="2.2">
              <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
            </svg>
            <input 
              type="text" 
              placeholder="搜尋高科 iAI..." 
              autoComplete="off"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
            />
            <div className="setting-dock-divider"></div>
            <button 
              className={`setting-voice-btn ${isListening ? 'listening' : ''}`} 
              onClick={handleVoiceSearch} 
              title="語音搜尋"
            >
              <svg viewBox="0 0 24 24" width="14" height="14" fill="#aaaaab">
                <path d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z"></path>
              </svg>
            </button>
          </div>
          
          {/* 🛠️ 同步 Google 登入與精緻下拉式圓形大頭貼 */}
          {!user.isLoggedIn ? (
            <div className="btn-google-login" onClick={login} aria-label="Google登入" style={{ marginRight: '8px' }}>
              <svg width="18" height="18" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
            </div>
          ) : (
            <div className="setting-user-avatar-container" onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}>
              <img 
                src={user.picture || "https://www.w3schools.com/howto/img_avatar.png"} 
                alt="User Avatar" 
                className="setting-user-avatar"
                referrerPolicy="no-referrer"
              />
              {isUserMenuOpen && (
                <div className="setting-user-dropdown" onClick={(e) => e.stopPropagation()}>
                  <div className="dropdown-info">
                    <span>{user.name}</span>
                    {isAdmin ? "👑 高級管理員" : "👤 已認證用戶"}
                  </div>
                  <button className="btn-dropdown-logout" onClick={logout}>
                    🚪 登出帳號
                  </button>
                </div>
              )}
            </div>
          )}
          
          <Link to="/setting" className="setting-btn-primary">返回教學中心</Link>

          {/* 🍔 漢堡排按鈕 */}
          <button 
            className={`menu-toggle ${isMobileMenuOpen ? 'active' : ''}`} 
            aria-label="切換選單" 
            onClick={(e) => { 
              e.stopPropagation(); 
              setIsMobileMenuOpen(!isMobileMenuOpen); 
            }}
          >
            <span></span><span></span><span></span>
          </button>
        </div>

        {/* 📱 手機版獨立展開選單 */}
        {isMobileMenuOpen && (
          <ul className="mobile-menu-card-standalone">
            <li><a href="https://www.iai.nkust.edu.tw/apply/" target="_blank" rel="noreferrer" onClick={() => setIsMobileMenuOpen(false)}>取得API KEY</a></li>
            <li><Link to="/setting" onClick={() => setIsMobileMenuOpen(false)}>教學中心</Link></li>
            <li><Link to="/announcement" onClick={() => setIsMobileMenuOpen(false)}>公告中心</Link></li>
            <li><Link to="/models" onClick={() => setIsMobileMenuOpen(false)}>可用模型</Link></li>
          </ul>
        )}
      </nav>

      {/* 主要內容區 */}
      <div className="tutorial-container">
        <div className="page-header">
          <div className="badge">💻 AI 輔助程式開發</div>
          <h1>AIcoding 完整配置指南</h1>
          <p>安裝與配置您的結對工程師。讓 AI 協助補全程式碼、自動除錯與快速生成專案架構。</p>
        </div>

        <div className="video-section">
          <div className="video-wrapper">
            <iframe src="https://drive.google.com/file/d/157UIREzJE2lgTP3va107BNrhfQDnZkQK/preview" allow="autoplay; encrypted-media" allowFullScreen title="教學影片"></iframe>
          </div>
        </div>

        <div className="split-grid">
          {/* 簡報預覽 */}
          <div className="glass-panel">
            <div className="panel-title"><span>📄</span> 教學簡報預覽</div>
            <div className="slide-wrapper">
              <iframe src="https://drive.google.com/file/d/16UsW-mGLFpjc7QQbz1-slAyz7D5HxrwZ/preview" allowFullScreen title="簡報預覽"></iframe>
            </div>
            <a href="https://drive.google.com/file/d/16UsW-mGLFpjc7QQbz1-slAyz7D5HxrwZ/preview" className="download-btn" target="_blank" rel="noopener noreferrer">
              <svg viewBox="0 0 24 24">
                <path d="M12 15V3m0 12l-4-4m4 4l4-4M2 17l.621 2.485A2 2 0 0 0 4.561 21h14.878a2 2 0 0 0 1.94-1.515L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
              </svg>
              在新分頁開啟 / 下載簡報檔
            </a>
          </div>

          {/* 時間軸步驟 */}
          <div className="glass-panel">
            <div className="panel-title"><span>🚀</span> 核心配置步驟</div>
            <div className="timeline">
              <div className="step">
                <h3>1. 下載與安裝 VS Code 主程式</h3>
                <p>前往官方網站下載並執行 Visual Studio Code 安裝檔，同意授權合約後點擊下一步完成基本安裝並開啟程式。</p>
              </div>
              <div className="step">
                <h3>2. 安裝 Copilot 與 LiteLLM 外掛</h3>
                <p>開啟 VS Code，點擊左側邊欄的「延伸模組（Extensions）」圖示，搜尋並依序安裝 <code>GitHub Copilot Chat</code> 以及 <code>LiteLLM Provider for GitHub Copilot Chat</code> 外掛。</p>
              </div>
              <div className="step">
                <h3>3. 設定伺服器與填寫 API Key</h3>
                <p>按下 <code>Ctrl+Shift+P</code>（Mac 為 <code>Cmd+Shift+P</code>）呼叫命令控制板，選擇 <code>Manage LiteLLM Provider</code> 並輸入伺服器網址：<code>https://www.iai.nkust.edu.tw/aihub</code>。接著前往高科專屬網站申請並複製你的個人 <code>API Key</code> 貼入確認。</p>
              </div>
              <div className="step">
                <h3>4. 選擇語言模型與 AI 輔助編程</h3>
                <p>再次呼叫命令控制板，搜尋 <code>Manage Language Models</code> 切換至 <code>GPT-5 mini</code> 或其他理想模型。按下 <code>Ctrl+Shift+I</code> 開啟聊天視窗發送指令，AI 就會自動幫你撰寫、修改並直接建立程式碼檔案！</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer>
        <p>&copy; 2026 高科 iAI - 邁向全校普惠的 AI 智慧校園. All rights reserved.</p>
      </footer>
    </div>
  );
}

export default AIcoding;