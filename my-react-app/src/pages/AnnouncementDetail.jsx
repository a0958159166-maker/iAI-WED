import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useGoogleLogin } from '@react-oauth/google';
import './Models.css'; // 🎯 引入原廠樣式，完美還原色彩與 RWD 機制

const API_BASE_URL = '/iaibackend/api/announcements';

function AnnouncementDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  
  // 核心狀態
  const [announcements, setAnnouncements] = useState([]);
  const [selectedAnn, setSelectedAnn] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [searchQuery, setSearchQuery] = useState(''); 

  // 🍔 控制手機版漢堡排選單開關狀態（完全對齊 FAQ）
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [userName, setUserName] = useState(() => localStorage.getItem('userName') || '');
  const [userEmail, setUserEmail] = useState(() => localStorage.getItem('userEmail') || ''); 
  const [userPicture, setUserPicture] = useState(() => localStorage.getItem('userPicture') || ''); 
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isListening, setIsListening] = useState(false); 

  // 🎯 排序狀態：'desc' = 從新到舊 (預設), 'asc' = 從舊到新
  const [sortOrder, setSortOrder] = useState('desc');

  // 載入資料
  useEffect(() => {
    const fetchAnnouncements = async () => {
      try {
        setLoading(true);
        const res = await fetch(API_BASE_URL);
        if (!res.ok) throw new Error('系統連線失敗');
        const result = await res.json();
        const dataArray = Array.isArray(result) ? result : (result.data || []);
        setAnnouncements(dataArray);

        if (dataArray.length > 0) {
          if (id) {
            const found = dataArray.find(item => String(item.id).trim() === String(id).trim());
            setSelectedAnn(found || dataArray[0]);
          } else {
            setSelectedAnn(dataArray[0]);
          }
        }
        setError(false);
      } catch (err) {
        console.error(err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    fetchAnnouncements();
  }, [id]);

  // 語音搜尋功能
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

  // Google 登入邏輯
  const login = useGoogleLogin({
    ux_mode: 'popup',
    onSuccess: async (tokenResponse) => {
      try {
        const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
        });
        const data = await res.json();
        localStorage.setItem('userName', data.name);
        localStorage.setItem('userEmail', data.email);
        localStorage.setItem('userPicture', data.picture);
        setUserName(data.name); setUserEmail(data.email); setUserPicture(data.picture);
      } catch (err) {
        console.error(err);
      }
    },
  });

  const handleLogout = () => {
    localStorage.removeItem('userName'); localStorage.removeItem('userEmail'); localStorage.removeItem('userPicture');
    setUserName(''); setUserEmail(''); setUserPicture('');
    setIsUserMenuOpen(false);
    navigate('/'); 
  };

  // 篩選公告項目
  const filteredAnnouncements = announcements.filter((ann) => {
    const cleanQuery = searchQuery.trim().toLowerCase();
    if (!cleanQuery) return true;
    return (
      ann.title?.toLowerCase().includes(cleanQuery) ||
      ann.content?.toLowerCase().includes(cleanQuery) ||
      ann.tag?.toLowerCase().includes(cleanQuery)
    );
  });

  // 根據選擇的排序狀態，對篩選後的公告進行時序排序
  const sortedAnnouncements = [...filteredAnnouncements].sort((a, b) => {
    const dateA = new Date(a.created_at).getTime();
    const dateB = new Date(b.created_at).getTime();
    return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
  });

  return (
    <div className="models-page-body ann-root-layout">
      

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
            <img src={userPicture} alt={userName} referrerPolicy="no-referrer"
              style={{ width: '60px', height: '60px', borderRadius: '50%',
                border: '2px solid #FF6B00', objectFit: 'cover', marginBottom: '4px' }}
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
      {/* 🧭 上方導覽列（結構完全與 FAQ 相同） */}
      <nav className="setting-navbar">
        <div className="setting-nav-left">
          <Link to="/" className="setting-logo-container">
            <img src="/Logo.jpeg" alt="高科 iAI" />
          </Link>
          <ul className="setting-nav-links">
            <li>
              <a
                href={userName ? "https://www.iai.nkust.edu.tw/portal/check" : undefined}
                target={userName ? "_blank" : undefined}
                rel={userName ? "noreferrer" : undefined}
                style={{ cursor: 'pointer' }}
                onClick={(e) => {
                  if (!userName) {
                    e.preventDefault();
                    setIsMobileMenuOpen(false);
                    alert('⚠️ 請先登入 Google 帳號，才能申請 API KEY。');
                    login();
                  } else {
                    setIsMobileMenuOpen(false);
                  }
                }}
              >取得API KEY</a>
            </li>
            <li><Link to="/setting">教學中心</Link></li>
            <li><Link to="/models">可用模型</Link></li>
            <li><Link to="/FAQ" onClick={() => setIsMobileMenuOpen(false)}>常見問題</Link></li>
            
          </ul>
        </div>
        
        <div className="setting-nav-right">
          {/* 🔍 搜尋輸入框 */}
          <div className="setting-nav-search-container">
            <svg className="setting-search-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#aaaaab" strokeWidth="2.2">
              <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
            </svg>
            <input 
              type="text" 
              placeholder="搜尋公告內容..." 
              autoComplete="off"
              value={searchQuery} 
              onChange={(e) => setSearchQuery(e.target.value)} 
            />
            <div className="setting-dock-divider"></div>
            <button className={`setting-voice-btn ${isListening ? 'listening' : ''}`} onClick={handleVoiceSearch} title="語音搜尋">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="#aaaaab"><path d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z"></path></svg>
            </button>
          </div>

          {userName ? (
            <div className="setting-user-avatar-container" onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}>
              <img src={userPicture || "https://www.w3schools.com/howto/img_avatar.png"} className="setting-user-avatar" alt="User" />
              {isUserMenuOpen && (
                <div className="setting-user-dropdown">
                  <div><span style={{ fontWeight: 600, fontSize: '13px', color: '#fff' }}>{userName}</span></div>
                  <button className="btn-dropdown-logout" onClick={handleLogout}>🚪 登出帳號</button>
                </div>
              )}
            </div>
          ) : (
            <div className="btn-google-login" onClick={login} style={{ marginRight: '8px' }}>
              <svg width="18" height="18" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.53-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-8.17z"/>
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.11 0-5.74-2.11-6.68-4.96H1.21v3.15C3.18 21.88 7.39 24 12 24z"/>
                <path fill="#FBBC05" d="M5.32 14.24c-.24-.72-.38-1.5-.38-2.31s.14-1.59.38-2.31V6.46H1.21C.44 8.01 0 9.75 0 11.5s.44 3.49 1.21 5.04l4.11-3.3z"/>
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.39 0 3.18 2.12 1.21 5.46l4.11 3.3c.94-2.85 3.57-4.96 6.68-4.96z"/>
              </svg>
            </div>
          )}
          <Link to="/" className="setting-btn-primary">返回首頁</Link>

          {/* 🍔 漢堡排按鈕 HTML 節點，完全同步 FAQ 規格 */}
          <button 
            className={`menu-toggle ${isMobileMenuOpen ? 'active' : ''}`} 
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label="Toggle navigation"
          >
            <span></span>
            <span></span>
            <span></span>
          </button>
        </div>
      </nav>

      {/* 🍔 手機版專屬懸浮導覽卡片列表（完全複製自 FAQ 規格） */}
      {isMobileMenuOpen && (
        <ul className="mobile-menu-card-standalone">
          <li>
              <a
                href={userName ? "https://www.iai.nkust.edu.tw/portal/check" : undefined}
                target={userName ? "_blank" : undefined}
                rel={userName ? "noreferrer" : undefined}
                style={{ cursor: 'pointer' }}
                onClick={(e) => {
                  if (!userName) {
                    e.preventDefault();
                    setIsMobileMenuOpen(false);
                    alert('⚠️ 請先登入 Google 帳號，才能申請 API KEY。');
                    login();
                  } else {
                    setIsMobileMenuOpen(false);
                  }
                }}
              >取得API KEY</a>
            </li>
          <li><Link to="/setting" onClick={() => setIsMobileMenuOpen(false)}>教學中心</Link></li>
          <li><Link to="/models" onClick={() => setIsMobileMenuOpen(false)}>可用模型</Link></li>
          <li><Link to="/FAQ" onClick={() => setIsMobileMenuOpen(false)}>常見問題</Link></li>
          <li><Link to="/" className="mobile-back-home" onClick={() => setIsMobileMenuOpen(false)}>返回首頁 ➔</Link></li>
        </ul>
      )}

      {/* 💻 主要內容區 */}
      <div className="models-main-container ann-main-wrapper">
        <div className="page-header">
          <h1>iAI 系統公告中心</h1>
          <p>查閱最新算力叢集分配、資源更新通報、與平台重大技術公告變更</p>
        </div>

        {/* 📋 雙欄排版 */}
        <div className="ann-strict-grid">
          {/* 左側清單 */}
          <div className="ann-left-sidebar">
            <div className="ann-sidebar-header-row">
              <div className="ann-sidebar-title">📋 全部公告項目 ({filteredAnnouncements.length})</div>
              <div className="ann-sort-btn-group">
                <button className={`ann-mini-sort-btn ${sortOrder === 'desc' ? 'active' : ''}`} onClick={() => setSortOrder('desc')} title="從新到舊">New</button>
                <button className={`ann-mini-sort-btn ${sortOrder === 'asc' ? 'active' : ''}`} onClick={() => setSortOrder('asc')} title="從舊到新">Old</button>
              </div>
            </div>

            <div className="ann-list-box">
              {sortedAnnouncements.map((ann) => (
                <div 
                  className={`ann-item-row ${selectedAnn?.id === ann.id ? 'selected-orange' : ''}`}
                  key={ann.id}
                  onClick={() => { setSelectedAnn(ann); navigate(`/announcement/${ann.id}`); }}
                >
                  <div className="ann-row-meta">
                    <span className="ann-tag-text">{ann.tag}</span>
                    <span className="ann-date-text">{new Date(ann.created_at).toLocaleDateString('zh-TW', { month: '2-digit', day: '2-digit' })}</span>
                  </div>
                  <div className="ann-row-title">{ann.title}</div>
                </div>
              ))}
              {filteredAnnouncements.length === 0 && (
                <div style={{ color: '#555', padding: '20px 0', fontSize: '13px', textAlign: 'center' }}>找不到相關公告</div>
              )}
            </div>
          </div>

          {/* 右側內容區 */}
          <div className="ann-right-body">
            {selectedAnn ? (
              <div className="ann-inside-container">
                <div className="ann-detail-header">
                  <span className="ann-syntax-tag">// {selectedAnn.tag}</span>
                  <h2>{selectedAnn.title}</h2>
                  <p>發布時間：{new Date(selectedAnn.created_at).toLocaleString('zh-TW')}</p>
                </div>
                <div className="ann-detail-text">
                  {selectedAnn.content?.split(/(https?:\/\/[^\s\u4e00-\u9fa5]+)/g).map((part, i) => {
                    if (part.match(/^https?:\/\//)) {
                      return <a href={part.replace(/[。，｝］]/g, '')} target="_blank" rel="noreferrer" key={i}>{part}</a>;
                    }
                    return part;
                  })}
                </div>
              </div>
            ) : (
              <div style={{ color: '#555', textAlign: 'center', padding: '40px 0' }}>請選擇左側公告項目。</div>
            )}
          </div>
        </div>
      </div>

      {/* 頁尾 */}
      <footer className="setting-footer">
        <p>&copy; 2026 高科 iAI - 邁向全校普惠的 AI 智慧校園. All rights reserved.</p>
      </footer>

      {/* 🎯 公告專屬基礎排版 CSS（不包含已移往全域的選單部分） */}
      <style>{`
        .ann-root-layout {
          display: flex !important;
          flex-direction: column !important;
          min-height: 100vh !important;
        }
        .ann-main-wrapper {
          flex: 1 0 auto !important;
          animation: annSmoothUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          width: 100%;
          box-sizing: border-box;
        }
        .setting-footer {
          flex-shrink: 0 !important;
          margin-top: 60px !important;
        }

        .ann-strict-grid {
          display: grid;
          grid-template-columns: 350px minmax(0, 1fr);
          gap: 24px;
          margin-top: 24px;
          text-align: left;
          width: 100%;
        }
        @media (max-width: 968px) {
          .ann-strict-grid { grid-template-columns: 1fr; }
        }

        .ann-left-sidebar {
          background: rgba(255,255,255,0.02);
          border: 1px solid rgba(255,255,255,0.05);
          border-radius: 14px;
          padding: 16px;
          box-sizing: border-box;
          width: 350px;
          min-width: 0;
        }
        @media (max-width: 968px) {
          .ann-left-sidebar { width: 100%; }
        }

        .ann-sidebar-header-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding-bottom: 12px;
          border-bottom: 1px solid rgba(255,255,255,0.05);
          margin-bottom: 12px;
        }
        .ann-sidebar-title { 
          font-size: 13px; 
          color: #8a8a8f; 
          font-weight: 600; 
        }

        .ann-sort-btn-group {
          display: flex;
          background: rgba(0, 0, 0, 0.2);
          padding: 2px;
          border-radius: 6px;
          border: 1px solid rgba(255, 255, 255, 0.04);
        }
        .ann-mini-sort-btn {
          background: transparent;
          color: #777;
          border: none;
          padding: 3px 8px;
          font-size: 11px;
          font-weight: 600;
          font-family: monospace;
          border-radius: 4px;
          cursor: pointer;
        }
        .ann-mini-sort-btn.active {
          background: rgba(255, 107, 0, 0.12);
          color: #FF6B00;
          border: 1px solid rgba(255, 107, 0, 0.2);
        }

        .ann-list-box { display: flex; flex-direction: column; gap: 8px; max-height: 60vh; overflow-y: auto; }
        .ann-item-row { background: rgba(255,255,255,0.01); border: 1px solid rgba(255,255,255,0.03); padding: 12px; border-radius: 8px; cursor: pointer; transition: all 0.2s; }
        .ann-item-row:hover { background: rgba(255,107,0,0.03); border-color: rgba(255,107,0,0.2); }
        .ann-item-row.selected-orange { border-color: #FF6B00 !important; background: rgba(255,107,0,0.06) !important; }
        
        .ann-row-meta { display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 6px; }
        .ann-tag-text { color: #FF6B00; font-weight: bold; }
        .ann-date-text { color: #555; }
        .ann-row-title { color: #ccc; font-size: 13px; font-weight: 500; word-break: break-all; }

        .ann-right-body { 
          background: rgba(255,255,255,0.02); 
          border: 1px solid rgba(255,255,255,0.05); 
          border-radius: 16px; 
          padding: 32px; 
          box-sizing: border-box;
        }
        .ann-inside-container { width: 100%; overflow: hidden; }
        .ann-detail-header { border-bottom: 1px solid rgba(255,255,255,0.05); padding-bottom: 16px; margin-bottom: 16px; }
        .ann-syntax-tag { color: #FF6B00; font-family: monospace; font-size: 12px; }
        .ann-detail-header h2 { margin: 6px 0; color: #fff; font-size: 22px; word-break: break-all; }
        .ann-detail-header p { color: #555; font-size: 12px; margin: 0; }
        
        .ann-detail-text { color: #e1e1e3; line-height: 1.7; font-size: 15px; white-space: pre-wrap; word-break: break-all; }
        .ann-detail-text a { color: #FF6B00; text-decoration: underline; word-break: break-all; }

        @keyframes annSmoothUp {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}

export default AnnouncementDetail;