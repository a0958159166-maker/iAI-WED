import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useGoogleLogin } from '@react-oauth/google';
import './Models.css'; // 🎯 引入原廠樣式，確保風格完全同步

function FAQPage() {
  const navigate = useNavigate();
  
  // 核心狀態
  const [activeIndex, setActiveIndex] = useState(null);
  const [userName, setUserName] = useState(() => localStorage.getItem('userName') || '');
  const [userPicture, setUserPicture] = useState(() => localStorage.getItem('userPicture') || ''); 
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  
  // 🍔 控制手機版漢堡排選單開關狀態
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // 📝 替換為全新的 Q&A 資料庫
  const faqData = [
    {
      category: "Q1",
      question: "為什麼模型回答到一半突然斷掉，或是顯示「超出字數上限」？",
      reason: "每個 AI 模型都有一次能讀取和回應的「上下文視窗（Token）限制」。如果你的對話紀錄太長，或者要求 AI 一次寫超長文章，就會觸發平台的 413 錯誤（ContextWindowExceededError）。",
      solution: "點擊介面上的「開啟新對話（New Chat）」，不要在同一個對話視窗無限聊下去。如果需要處理長篇文章，建議「分段」餵給 AI，並請它分章節生成。"
    },
    {
      category: "Q2",
      question: "為什麼模型有時候回覆得非常慢，甚至顯示「服務暫時不可用」？",
      reason: "平台採用校園本地（Local）GPU 伺服器運作（例如超大型的 mistral-675b）。當期末考週或熱門時段有大量同學同時呼叫模型時，伺服器排隊時間會變長。若觸發 429 錯誤（RateLimitError），代表當前連線數已達上限；若顯示 503 則代表模型正在排隊載入中。",
      solution: "請稍等 1~2 分鐘後重新整理頁面再試。若任務不需極高推理能力，建議切換至微軟 Azure 託管的 azure_gpt4o 或較輕量的模型，回覆速度會更即時。"
    },
    {
      category: "Q3",
      question: "AI 講話顛三倒四、答非所問，或者給出完全錯誤的校園資訊？",
      reason: "本地模型雖然強大，但可能會因為其知識截止日而產生「幻覺」（胡言亂語）。",
      solution: "請提供更明確的背景資訊，讓模型能夠更精準回覆。如果需要尋找特定網路資訊，請利用或開發連網工具將其網路資訊補足給模型做為背景資訊參考，後續將會開發連網工具及 RAG 檢索的服務及教學。"
    }
  ];

  // 📋 常見錯誤代碼對照表資料
  const errorCodes = [
    { code: "400 / 422", desc: "格式或參數傳輸錯誤", action: "重新整理網頁，或重新開啟一個新對話。" },
    { code: "401 / 403", desc: "身分驗證失敗、權限不足", action: "檢查你的 API Key 是否填錯，或重新登入。" },
    { code: "404", desc: "找不到這個模型", action: "該模型可能已被團隊下架或是您的 model 名稱填寫錯誤，請在選單改選其他可用模型。" },
    { code: "413", desc: "超出該模型支援的上下文字數", action: "刪除過長的舊對話，開一個新視窗重新對話或使用 mistral-675b 模型。" },
    { code: "429 / 503", desc: "伺服器爆滿 / 正在排隊", action: "太多人在用，請等 1 分鐘再試，或換其餘模型。" },
    { code: "500 / 502", desc: "後端伺服器當機了", action: "異常狀況，請透過「問題回報表單」通知校內技術團隊重啟！" }
  ];

  const toggleFAQ = (index) => {
    setActiveIndex(activeIndex === index ? null : index);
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
        setUserName(data.name); setUserPicture(data.picture);
      } catch (err) {
        console.error(err);
      }
    },
  });

  const handleLogout = () => {
    localStorage.removeItem('userName'); localStorage.removeItem('userEmail'); localStorage.removeItem('userPicture');
    setUserName(''); setUserPicture('');
    setIsUserMenuOpen(false);
    navigate('/'); 
  };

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
            <li><Link to="/models">可用模型</Link></li>
            <li><Link to="/announcement">公告中心</Link></li>
          </ul>
        </div>
        
        <div className="setting-nav-right">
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

      {/* 🍔 手機版專屬懸浮導覽卡片列表 */}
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
          <li><Link to="/announcement" onClick={() => setIsMobileMenuOpen(false)}>公告中心</Link></li>
          <li><Link to="/" className="mobile-back-home" onClick={() => setIsMobileMenuOpen(false)}>返回首頁 ➔</Link></li>
        </ul>
      )}

      {/* 💻 主要內容區 */}
      <div className="models-main-container ann-main-wrapper faq-layout-fix">
        <div className="page-header" style={{ textAlign: 'center', marginBottom: '40px' }}>
          <span className="faq-syntax-label">// KNOWLEDGE BASE</span>
          <h1 style={{ marginTop: '5px' }}>iAI 常見問題</h1>
          <p>解答關於高科 iAI 平台對接、模型連線機制、以及常見錯誤代碼的排除疑問</p>
        </div>

        {/* 📋 FAQ 列表主區塊 */}
        <div className="faq-strict-wrapper">
          {faqData.map((item, index) => {
            const isOpen = activeIndex === index;
            return (
              <div className={`faq-item-card ${isOpen ? 'is-open' : ''}`} key={index}>
                {/* 問題點擊標頭 */}
                <div className="faq-trigger-header" onClick={() => toggleFAQ(index)}>
                  <div className="faq-q-left">
                    <span className="faq-cat-badge">[{item.category}]</span>
                    <span className="faq-question-text">{item.question}</span>
                  </div>
                  <div className="faq-chevron-icon">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={isOpen ? "#FF6B00" : "#8a8a8f"} strokeWidth="2.5">
                      <path d={isOpen ? "M18 15l-6-6-6 6" : "M6 9l6 6 6-6"} />
                    </svg>
                  </div>
                </div>

                {/* 答案內容區（帶動畫，內含原因與解法排版） */}
                <div className="faq-answer-collapse" style={{ maxHeight: isOpen ? '400px' : '0' }}>
                  <div className="faq-answer-content">
                    <div style={{ marginBottom: '10px' }}>
                      <strong style={{ color: '#ff8833', display: 'inline-block', marginRight: '6px' }}>● 原因：</strong>
                      <span style={{ color: '#cccccc' }}>{item.reason}</span>
                    </div>
                    <div>
                      <strong style={{ color: '#52c41a', display: 'inline-block', marginRight: '6px' }}>● 解決方法：</strong>
                      <span style={{ color: '#aaaaab' }}>{item.solution}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* 📊 常見錯誤代碼對照表主區塊 */}
        <div className="faq-table-section" style={{ marginTop: '60px' }}>
          <div style={{ textAlign: 'left', marginBottom: '16px' }}>
            <span className="faq-syntax-label">// ERROR CODES</span>
            <h2 style={{ color: '#fff', fontSize: '20px', margin: '4px 0 0 0' }}>常見錯誤代碼對照表</h2>
          </div>
          
          <div className="faq-table-responsive">
            <table className="faq-custom-table">
              <thead>
                <tr>
                  <th style={{ width: '18%' }}>畫面顯示代碼</th>
                  <th style={{ width: '32%' }}>它是什麼意思？</th>
                  <th style={{ width: '50%' }}>我該怎麼辦？</th>
                </tr>
              </thead>
              <tbody>
                {errorCodes.map((row, i) => (
                  <tr key={i}>
                    <td className="faq-td-code">{row.code}</td>
                    <td className="faq-td-desc">{row.desc}</td>
                    <td className="faq-td-action">{row.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 底部導引 */}
        <div style={{ textAlign: 'center', marginTop: '50px', color: '#555', fontSize: '13px' }}>
          沒有找到您的問題？ <Link to="/setting" style={{ color: '#FF6B00', textDecoration: 'none', fontWeight: 600 }}>前往教學中心 ➔</Link>
        </div>
      </div>

      {/* 頁尾 */}
      <footer className="setting-footer">
        <p>&copy; 2026 高科 iAI - 邁向全校普惠的 AI 智慧校園. All rights reserved.</p>
      </footer>

      {/* 🎯 補齊 FAQPage 專屬極客 CSS 樣式與表格控制 */}
      <style>{`
        .ann-root-layout {
          display: flex !important;
          flex-direction: column !important;
          min-height: 100vh !important;
        }
        .faq-layout-fix {
          max-width: 850px !important; 
          margin: 0 auto !important;
          padding-top: 40px !important;
        }
        .faq-syntax-label {
          color: #FF6B00; 
          font-family: monospace; 
          font-size: 13px;
          font-weight: bold;
        }
        .faq-strict-wrapper {
          display: flex;
          flex-direction: column;
          gap: 14px;
          width: 100%;
        }
        
        /* FAQ 卡片 */
        .faq-item-card {
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid rgba(255, 255, 255, 0.04);
          border-radius: 12px;
          overflow: hidden;
          transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
          text-align: left;
        }
        .faq-item-card:hover {
          background: rgba(255, 255, 255, 0.03);
          border-color: rgba(255, 255, 255, 0.08);
        }
        .faq-item-card.is-open {
          background: rgba(255, 107, 0, 0.02);
          border-color: rgba(255, 107, 0, 0.2);
          box-shadow: 0 4px 20px rgba(0,0,0,0.2);
        }

        .faq-trigger-header {
          padding: 18px 24px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          cursor: pointer;
          user-select: none;
        }
        .faq-q-left {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .faq-cat-badge {
          font-family: monospace;
          font-size: 12px;
          color: #FF6B00;
          font-weight: 700;
        }
        .faq-question-text {
          font-size: 15px;
          font-weight: 600;
          color: #e1e1e6;
          line-height: 1.4;
        }

        .faq-answer-collapse {
          overflow: hidden;
          transition: max-height 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .faq-answer-content {
          padding: 0 24px 20px 24px;
          font-size: 14px;
          line-height: 1.6;
          border-top: 1px solid rgba(255, 255, 255, 0.02);
          padding-top: 14px;
        }

        /* 📊 高質感暗色系表格設計 */
        .faq-table-responsive {
          width: 100%;
          overflow-x: auto;
          border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.05);
          background: rgba(255, 255, 255, 0.01);
        }
        .faq-custom-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
          font-size: 13px;
        }
        .faq-custom-table th {
          background: rgba(255, 255, 255, 0.03);
          color: #8a8a8f;
          font-weight: 600;
          padding: 14px 16px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        }
        .faq-custom-table td {
          padding: 14px 16px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.03);
          vertical-align: middle;
          line-height: 1.5;
        }
        .faq-custom-table tr:last-child td {
          border-bottom: none;
        }
        .faq-custom-table tr:hover {
          background: rgba(255, 255, 255, 0.01);
        }
        .faq-td-code {
          font-family: monospace;
          color: #FF6B00;
          font-weight: bold;
        }
        .faq-td-desc {
          color: #e1e1e6;
          font-weight: 500;
        }
        .faq-td-action {
          color: #aaaaab;
        }

        @media (max-width: 600px) {
          .faq-custom-table { font-size: 12px; }
          .faq-custom-table th, .faq-custom-table td { padding: 10px 12px; }
        }
      `}</style>
    </div>
  );
}

export default FAQPage;