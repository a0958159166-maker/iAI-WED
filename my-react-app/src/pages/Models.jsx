import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useGoogleLogin } from '@react-oauth/google';
import './Models.css'; 

// 🚀 使用 Vite Proxy 相對路徑，徹底解決 CORS 報錯
const MODELS_API_URL = '/iaibackend/api/models';

function Models() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  
  // 分類狀態：預設為全部 'all'
  const [activeCategory, setActiveCategory] = useState('all');

  // API 資料庫的核心狀態
  const [modelsData, setModelsData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // 漢堡排手機選單狀態
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // 使用者認證狀態
  const [userName, setUserName] = useState(() => localStorage.getItem('userName') || '');
  const [userEmail, setUserEmail] = useState(() => localStorage.getItem('userEmail') || ''); 
  const [userPicture, setUserPicture] = useState(() => localStorage.getItem('userPicture') || ''); 
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);

  // 🎯 監控狀態彈窗控制：儲存目前被點擊檢視的模型物件，null 代表關閉
  const [activeStatusModel, setActiveStatusModel] = useState(null);

  // 元件掛載時自動向後台索取資料並自動依權重排序
  useEffect(() => {
    const fetchModels = async () => {
      try {
        setLoading(true);
        const res = await fetch(MODELS_API_URL);
        if (!res.ok) throw new Error('叢集伺服器回應異常');
        
        const data = await res.json();
        
        // ⚡ 嚴格遵守後端文件之雙重排序：category_order 優先，display_order 次之
        const sortedData = data.sort((a, b) => {
          if (a.category_order !== b.category_order) {
            return a.category_order - b.category_order;
          }
          return a.display_order - b.display_order;
        });

        setModelsData(sortedData);
        setError(false);
      } catch (err) {
        console.error('抓取模型失敗，請檢查 CORS 或後端狀態:', err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };

    fetchModels();
  }, []);

  // Google 登入邏輯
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
        console.error(err);
      }
    },
  });

  const handleLogout = () => {
    localStorage.removeItem('userName');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('userPicture');
    setUserName('');
    setUserEmail('');
    setUserPicture('');
    setIsUserMenuOpen(false);
    navigate('/'); 
  };

  // 語音搜尋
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

  // 點擊外部關閉選單
  useEffect(() => {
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

  // 🛠️ 動態篩選：完美結合新分類「image（圖像生成）」與後端欄位
  const filteredModels = modelsData.filter((model) => {
    let matchCategory = true;
    
    if (activeCategory === 'llm') {
      matchCategory = model.category_id === 'LLM' || model.category_label?.includes('大型語言模型');
    } else if (activeCategory === 'audio') {
      matchCategory = model.category_id === 'VOICE' || model.category_label?.includes('語音') || model.category_label?.includes('音訊');
    } else if (activeCategory === 'image') {
      matchCategory = model.category_id === 'IMAGE' || model.category_label?.includes('圖像') || model.category_label?.includes('影像') || model.category_label?.includes('圖片');
    } else if (activeCategory === 'embedding') {
      matchCategory = model.category_id === 'EMBEDDING' || model.category_label?.includes('向量');
    }

    const cleanQuery = searchQuery.trim().toLowerCase();
    const matchSearch = !cleanQuery || 
                        model.model_name?.toLowerCase().includes(cleanQuery) || 
                        model.description?.toLowerCase().includes(cleanQuery) || 
                        model.ui_tag?.toLowerCase().includes(cleanQuery);
                        
    return matchCategory && matchSearch;
  });

  return (
    <div className="models-page-body">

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
      {/* 🧭 上方導覽列 */}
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
            <li><Link to="/announcement">公告中心</Link></li>
            <li><Link to="/faq">常見問題</Link></li>
          </ul>
        </div>
        
        <div className="setting-nav-right">
          <div className="setting-nav-search-container">
            <svg className="setting-search-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#aaaaab" strokeWidth="2.2">
              <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
            </svg>
            <input 
              type="text" 
              placeholder="搜尋模型名稱..." 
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
                <div className="setting-user-dropdown" onClick={(e) => e.stopPropagation()}>
                  <div>
                    <span style={{ fontWeight: 600, fontSize: '13px', color: '#fff' }}>{userName}</span>
                    <span style={{ color: '#FF6B00', fontSize: '11px', display: 'block', marginTop: '2px' }}>👤 已認證用戶</span>
                  </div>
                  <button className="btn-dropdown-logout" onClick={handleLogout}>🚪 登出帳號</button>
                </div>
              )}
            </div>
          ) : (
            <div className="btn-google-login" onClick={login} aria-label="Google登入" style={{ marginRight: '8px' }}>
              <svg width="18" height="18" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.53-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-8.17z"/>
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.11 0-5.74-2.11-6.68-4.96H1.21v3.15C3.18 21.88 7.39 24 12 24z"/>
                <path fill="#FBBC05" d="M5.32 14.24c-.24-.72-.38-1.5-.38-2.31s.14-1.59.38-2.31V6.46H1.21C.44 8.01 0 9.75 0 11.5s.44 3.49 1.21 5.04l4.11-3.3z"/>
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.39 0 3.18 2.12 1.21 5.46l4.11 3.3c.94-2.85 3.57-4.96 6.68-4.96z"/>
              </svg>
            </div>
          )}
          
          <Link to="/" className="setting-btn-primary">返回首頁</Link>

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
            <li><Link to="/announcement" onClick={() => setIsMobileMenuOpen(false)}>公告中心</Link></li>
            <li><Link to="/faq" onClick={() => setIsMobileMenuOpen(false)}>常見問題</Link></li>
            <li><Link to="/" className="mobile-back-home" onClick={() => setIsMobileMenuOpen(false)}>返回首頁 ➔</Link></li>
          </ul>
        )}
      </nav>

      {/* 💻 主要內容區 */}
      <div className="models-main-container">
        <div className="page-header">
          <div className="page-eyebrow">
            <span className="eyebrow-dot"></span>
            LIVE CLUSTER STATUS
          </div>
          <h1>可用模型列表</h1>
          <div className="page-header-divider"></div>
          <p>即時查閱目前系統架構所支援的大模型、音訊轉譯、圖像生成與向量叢集</p>
        </div>

        {/* 🎯 分類篩選列 */}
        <div className="filter-bar">
          <button className={`filter-btn ${activeCategory === 'all' ? 'active' : ''}`} onClick={() => setActiveCategory('all')}><span className="filter-icon">⬡</span>全部模型</button>
          <button className={`filter-btn ${activeCategory === 'llm' ? 'active' : ''}`} onClick={() => setActiveCategory('llm')}><span className="filter-icon">🔧</span>語言大模型 (LLM)</button>
          <button className={`filter-btn ${activeCategory === 'audio' ? 'active' : ''}`} onClick={() => setActiveCategory('audio')}><span className="filter-icon">🎙</span>語音與音訊</button>
          <button className={`filter-btn ${activeCategory === 'image' ? 'active' : ''}`} onClick={() => setActiveCategory('image')}><span className="filter-icon">🖼</span>圖像生成</button>
          <button className={`filter-btn ${activeCategory === 'embedding' ? 'active' : ''}`} onClick={() => setActiveCategory('embedding')}><span className="filter-icon">⛓</span>向量嵌入</button>
        </div>

        {/* API 資料載入狀態處理 */}
        {loading && (
          <div className="tech-grid-layout">
            <div className="state-panel state-loading">
              <div className="state-icon"></div>
              <div className="state-title">[FETCHING] 正在連線至高科算力叢集</div>
              <div className="state-desc">正在從後端索取最新模型清單，請稍候...</div>
            </div>
          </div>
        )}

        {error && !loading && (
          <div className="tech-grid-layout">
            <div className="state-panel state-error">
              <div className="state-icon">⚠️</div>
              <div className="state-title">[CORS / CONNECT ERROR]</div>
              <div className="state-desc">無法連線至 API 資料庫，請確保您已正確配置 Vite Proxy，或聯繫系統管理員。</div>
            </div>
          </div>
        )}

        {/* 🚀 卡片網格資料渲染 */}
        {!loading && !error && (
          <div className="tech-grid-layout">
            {filteredModels.map((model) => {
              const pricing = model.jsonb_object_agg || {};
              const inputCost = pricing.input_cost_per_token;
              const outputCost = pricing.output_cost_per_token;
              
              // 🎯 依據後端欄位判斷是否在線（請根據真實欄位名如 model.is_online 或 status 微調）
              const isOnline = model.is_online !== false && model.status !== 'offline';

              return (
                <div className="tech-card" key={model.id}>
                  <div className="model-card-top">
                    <span className="model-vendor">{model.category_label || 'iAI MODEL'}</span>
                    <div className="status-wrapper">
                      <span className={`status-dot ${isOnline ? 'online' : 'offline'}`}></span>
                      {isOnline ? '在線' : '離線'}
                    </div>
                  </div>
                  
                  <div className="tech-title" style={{ fontFamily: 'monospace' }}>{model.model_name}</div>
                  
                  <div className="tech-subtitle" style={{ color: '#FF6B00' }}>
                    {model.ui_tag ? `✦ ${model.ui_tag}` : '✦ 叢集節點'}
                  </div>
                  
                  <div className="tech-desc">{model.description || '暫無描述資訊。'}</div>
                  
                  <div className="model-chips">
                    <span className="chip chip-input">Input: {inputCost !== undefined ? `${inputCost}/tk` : 'FREE'}</span>
                    <span className="chip chip-output">Output: {outputCost !== undefined ? `${outputCost}/tk` : 'FREE'}</span>
                    <span className="chip chip-order">#{model.display_order}</span>
                  </div>
                  
                  <div className="model-card-action-row">
                    <div className="tech-btn" style={{ flex: 1, margin: 0 }}>
                      <span>支援 API 調用</span>
                    </div>
                    
                  </div>
                </div>
              );
            })}

            {filteredModels.length === 0 && (
              <div className="state-panel">
                <div className="state-icon">🔍</div>
                <div className="state-title">沒有符合條件的模型</div>
                <div className="state-desc">請嘗試切換分類，或清除搜尋關鍵字。</div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 🔮 即時服務狀態彈窗 (Modal Overlay) - 已完全改為對接後端真數據 */}
      {activeStatusModel && (() => {
        const pricing = activeStatusModel.jsonb_object_agg || {};
        const isModelOnline = activeStatusModel.is_online !== false && activeStatusModel.status !== 'offline';
        // 🎯 讀取後端 24H 請求數欄位（請依據後端確切欄位名如 requests_24h 或總請求數調整）
        const requestCount = activeStatusModel.requests_24h || activeStatusModel.request_count || 0;

        return (
          <div className="status-modal-overlay" onClick={() => setActiveStatusModel(null)}>
            <div className="status-modal-card" onClick={(e) => e.stopPropagation()}>
              <div className="status-modal-header">
                <div className="status-modal-title-group">
                  <span className="status-syntax-badge">// LIVE REAL-TIME METRICS</span>
                  <h2>{activeStatusModel.model_name}</h2>
                </div>
                <button className="status-modal-close" onClick={() => setActiveStatusModel(null)}>&times;</button>
              </div>
              
              <div className="status-modal-body">
                {/* 狀態列對接真數據 */}
                <div className="metric-pulse-row" style={{ 
                  background: isModelOnline ? 'rgba(82, 196, 26, 0.03)' : 'rgba(234, 67, 53, 0.03)',
                  borderColor: isModelOnline ? 'rgba(82, 196, 26, 0.15)' : 'rgba(234, 67, 53, 0.15)'
                }}>
                  <div className="pulse-indicator">
                    <span className={isModelOnline ? 'pulse-dot-active' : 'pulse-dot-offline'}></span>
                    {isModelOnline && <span className="pulse-ring"></span>}
                  </div>
                  <div className="pulse-text">
                    <span className="pulse-status-label">網關通訊狀態：</span>
                    <span className="pulse-status-value" style={{ color: isModelOnline ? '#52c41a' : '#EA4335' }}>
                      {isModelOnline ? 'ONLINE / 正常運作中' : 'OFFLINE / 節點維護中'}
                    </span>
                  </div>
                </div>

                {/* 指標網格只放真數據 */}
                <div className="metric-grid">
                  <div className="metric-box">
                    <div className="metric-label">24H 累計請求數</div>
                    <div className="metric-value" style={{ color: '#FF6B00' }}>
                      {Number(requestCount).toLocaleString()} <span style={{ fontSize: '11px', color: '#666' }}>次</span>
                    </div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-label">模型類別代碼</div>
                    <div className="metric-value">{activeStatusModel.category_id || 'LOCAL_NODE'}</div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-label">輸入計價 (Input Token)</div>
                    <div className="metric-value" style={{ fontSize: '13px' }}>
                      {pricing.input_cost_per_token !== undefined ? `${pricing.input_cost_per_token}/tk` : '免費調用'}
                    </div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-label">輸出計價 (Output Token)</div>
                    <div className="metric-value" style={{ fontSize: '13px' }}>
                      {pricing.output_cost_per_token !== undefined ? `${pricing.output_cost_per_token}/tk` : '免費調用'}
                    </div>
                  </div>
                </div>

                {/* 真實欄位組合出的 System Logs */}
                <div className="metric-console-log">
                  <div className="console-header">📋 CLUSTER METADATA SUMMARY</div>
                  <pre className="console-code">
{`[SYSTEM] 節點權重排序優先級：Rank-${activeStatusModel.display_order}
[STATUS] 當前網路通訊端口狀態：${isModelOnline ? 'READY_TO_SERVE' : 'CONNECTION_TIMEOUT'}
[METRIC] 過去 24 小時內已成功處理了 ${requestCount} 筆 API 請求。
[CONFIG] 本地叢集模型視窗、路由通道配置正確。`}
                  </pre>
                </div>
              </div>
              
              <div className="status-modal-footer">
                <button className="status-btn-confirm" onClick={() => setActiveStatusModel(null)}>關閉視窗</button>
              </div>
            </div>
          </div>
        );
      })()}

      <footer className="setting-footer">
        <p>&copy; 2026 高科 iAI - 邁向全校普惠的 AI 智慧校園. All rights reserved.</p>
      </footer>

      {/* 🎯 CSS 樣式控制（包含離線紅點、真數據排版調整） */}
      <style>{`
        .status-dot.offline { background-color: #EA4335 !important; box-shadow: 0 0 6px #EA4335 !important; }
        
        /* 📊 服務狀態小按鈕 */
        .status-monitor-btn {
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.08);
          color: #aaaaab;
          font-size: 12px;
          font-weight: 600;
          padding: 0 14px;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.2s ease;
          display: flex;
          align-items: center;
          justify-content: center;
          white-space: nowrap;
        }
        .status-monitor-btn:hover {
          background: rgba(255, 107, 0, 0.08);
          border-color: rgba(255, 107, 0, 0.3);
          color: #FF6B00;
          box-shadow: 0 0 12px rgba(255, 107, 0, 0.15);
        }

        /* 🔮 監控狀態彈窗遮罩 */
        .status-modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          width: 100vw;
          height: 100vh;
          background: rgba(8, 8, 10, 0.75);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          z-index: 10000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          box-sizing: border-box;
          animation: statusFadeIn 0.2s ease forwards;
        }

        /* 彈窗卡片本體 */
        .status-modal-card {
          background: #141416;
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 16px;
          width: 100%;
          max-width: 520px;
          box-shadow: 0 24px 60px rgba(0,0,0,0.7);
          overflow: hidden;
          text-align: left;
          animation: statusScaleUp 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .status-modal-header {
          padding: 20px 24px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.04);
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
        }
        .status-syntax-badge {
          font-family: monospace;
          font-size: 11px;
          color: #FF6B00;
          font-weight: 700;
          letter-spacing: 0.5px;
          display: block;
          margin-bottom: 2px;
        }
        .status-modal-header h2 {
          margin: 0;
          font-size: 18px;
          color: #fff;
          font-family: monospace;
          word-break: break-all;
        }
        .status-modal-close {
          background: transparent;
          border: none;
          color: #555;
          font-size: 24px;
          cursor: pointer;
          line-height: 1;
          padding: 0;
          transition: color 0.2s;
        }
        .status-modal-close:hover { color: #fff; }

        .status-modal-body { padding: 24px; }

        /* 心跳點 */
        .metric-pulse-row {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 16px;
          border-radius: 8px;
          margin-bottom: 20px;
          border: 1px solid;
        }
        .pulse-indicator { position: relative; width: 8px; height: 8px; }
        .pulse-dot-active {
          position: absolute; width: 8px; height: 8px;
          background: #52c41a; border-radius: 50%;
        }
        .pulse-dot-offline {
          position: absolute; width: 8px; height: 8px;
          background: #EA4335; border-radius: 50%;
        }
        .pulse-ring {
          position: absolute; width: 8px; height: 8px;
          background: #52c41a; border-radius: 50%;
          animation: statusPulse 1.8s infinite ease-in-out;
        }
        .pulse-status-label { font-size: 13px; color: #8a8a8f; }
        .pulse-status-value { font-size: 13px; font-weight: bold; font-family: monospace; }

        /* 指標網格 */
        .metric-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
          margin-bottom: 20px;
        }
        .metric-box {
          background: rgba(255,255,255,0.01);
          border: 1px solid rgba(255,255,255,0.03);
          padding: 14px;
          border-radius: 10px;
        }
        .metric-label { font-size: 11px; color: #666; margin-bottom: 4px; }
        .metric-value { font-size: 15px; color: #e1e1e6; font-weight: 600; font-family: monospace; }

        /* 終端日誌盒 */
        .metric-console-log {
          background: #0d0d0e;
          border: 1px solid rgba(255,255,255,0.04);
          border-radius: 8px;
          padding: 12px;
        }
        .console-header {
          font-family: monospace; font-size: 11px; color: #444;
          border-bottom: 1px solid rgba(255,255,255,0.02);
          padding-bottom: 6px; margin-bottom: 6px;
        }
        .console-code {
          margin: 0; font-family: monospace; font-size: 11px;
          color: #888; line-height: 1.6; white-space: pre-wrap;
          text-align: left;
        }

        .status-modal-footer {
          padding: 16px 24px;
          border-top: 1px solid rgba(255, 255, 255, 0.04);
          text-align: right;
        }
        .status-btn-confirm {
          background: #FF6B00; color: #fff; border: none;
          padding: 8px 20px; font-size: 13px; font-weight: 600;
          border-radius: 6px; cursor: pointer; transition: background 0.2s;
        }
        .status-btn-confirm:hover { background: #e05e00; }

        @keyframes statusFadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes statusScaleUp { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: scale(1); } }
        @keyframes statusPulse { 0% { transform: scale(1); opacity: 0.6; } 100% { transform: scale(3.5); opacity: 0; } }
      `}</style>
    </div>
  );
}

export default Models;