import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';

function AnnouncementDetail() {
  const { id } = useParams(); 
  const navigate = useNavigate();
  
  // 核心狀態管理
  const [announcements, setAnnouncements] = useState([]);
  const [selectedAnn, setSelectedAnn] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // 🌐 對接 Vite Proxy 相對路徑，根除 CORS 封鎖
  const API_BASE_URL = '/iaibackend/api/announcements';

  // 📥 載入所有公告資料
  useEffect(() => {
    const fetchAnnouncements = async () => {
      try {
        setLoading(true);
        const res = await fetch(API_BASE_URL);
        if (!res.ok) throw new Error('網路回應不成功');
        const result = await res.json();
        
        // 確保拿到的是陣列（依後端資料結構進行防呆彈性解析）
        const dataArray = Array.isArray(result) ? result : (result.data || []);
        setAnnouncements(dataArray);

        // 🎯 決定右側預設要顯示哪一筆公告
        if (dataArray.length > 0) {
          if (id) {
            // 如果網址有帶 /:id，就去找該筆 ID 的公告
            const found = dataArray.find(item => String(item.id) === String(id));
            setSelectedAnn(found || dataArray[0]);
          } else {
            // 如果沒帶 ID，預設展示最新第一筆
            setSelectedAnn(dataArray[0]);
          }
        }
        setError(false);
      } catch (err) {
        console.error("讀取公告失敗:", err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };

    fetchAnnouncements();
  }, [id]);

  // 🔄 當點擊左側列表的某篇公告時，同步更新網址與右側面板
  const handleSelectAnnouncement = (ann) => {
    setSelectedAnn(ann);
    navigate(`/announcement/${ann.id}`);
  };

  if (loading) return <div className="ann-loading-screen">正在對接 IAI 公告系統運算資源...</div>;

  return (
    <div className="ann-panel-wrapper">
      {/* 🎨 內嵌極客科技感專屬 CSS 樣式 */}
      <style>{`
        .ann-panel-wrapper { width: 100%; min-height: 100vh; background: #111112; color: #f5f5f7; padding: 30px 4vw; box-sizing: border-box; font-family: 'Inter', system-ui, sans-serif; position: relative; z-index: 1; }
        
        /* 🚀 頂部復刻：首頁黑色實時狀態列 */
        .ann-status-bar { display: flex; align-items: center; justify-content: space-between; background: rgba(255, 255, 255, 0.02); border: 1px solid rgba(255, 255, 255, 0.05); border-radius: 12px; padding: 14px 24px; margin-bottom: 35px; backdrop-filter: blur(10px); }
        .ann-live-tag { display: flex; align-items: center; gap: 10px; font-size: 14px; font-weight: 500; color: #e1e1e6; }
        .ann-pulse-dot { width: 8px; height: 8px; background-color: #FF6B00; border-radius: 50%; display: inline-block; animation: annPulse 2s infinite; box-shadow: 0 0 8px #FF6B00; }
        @keyframes annPulse { 0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(255, 107, 0, 0.7); } 70% { transform: scale(1); box-shadow: 0 0 0 8px rgba(255, 107, 0, 0); } 100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(255, 107, 0, 0); } }
        .ann-nav-back { color: #aaaaab; text-decoration: none; font-size: 14px; transition: color 0.3s; display: flex; align-items: center; gap: 6px; }
        .ann-nav-back:hover { color: #FF6B00; }

        /* 📋 雙欄主排版佈局 */
        .ann-main-layout { display: grid; grid-template-columns: 380px 1fr; gap: 30px; align-items: start; }
        @media (max-width: 1024px) { .ann-main-layout { grid-template-columns: 1fr; } }

        /* 💾 左側欄：全部公告清單 */
        .ann-sidebar-card { background: #161618; border: 1px solid rgba(255,255,255,0.06); border-radius: 16px; padding: 20px; overflow: hidden; }
        .ann-sidebar-title { font-size: 18px; font-weight: 700; color: #fff; margin: 0 0 16px 0; padding-bottom: 12px; border-bottom: 1px solid rgba(255,255,255,0.06); display: flex; align-items: center; gap: 8px; }
        .ann-list-container { display: flex; flex-direction: column; gap: 12px; max-height: 65vh; overflow-y: auto; padding-right: 4px; }
        .ann-list-container::-webkit-scrollbar { width: 4px; }
        .ann-list-container::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 4px; }
        
        /* 公告列項目 */
        .ann-item-row { background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.04); border-radius: 10px; padding: 14px; cursor: pointer; transition: all 0.25s ease; position: relative; }
        .ann-item-row:hover { background: rgba(255, 107, 0, 0.04); border-color: rgba(255, 107, 0, 0.2); transform: translateY(-2px); }
        .ann-item-row.active { background: rgba(255, 107, 0, 0.08); border-color: #FF6B00; box-shadow: inset 0 0 8px rgba(255, 107, 0, 0.1); }
        
        .ann-row-meta { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
        .ann-tag { padding: 3px 8px; font-size: 11px; font-weight: 700; border-radius: 4px; text-transform: uppercase; }
        .tag-orange { background: rgba(255, 107, 0, 0.15); border: 1px solid rgba(255, 107, 0, 0.3); color: #FF6B00; }
        .tag-gray { background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1); color: #aaaaab; }
        .ann-date { font-size: 12px; color: #666; }
        .ann-row-title { font-size: 14px; font-weight: 600; color: #e1e1e6; margin: 0; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .ann-item-row.active .ann-row-title { color: #fff; }

        /* 📄 右側欄：公告完整詳細內容面板 */
        .ann-content-panel { background: #161618; border: 1px solid rgba(255,255,255,0.06); border-radius: 20px; padding: 40px; min-height: 50vh; display: flex; flex-direction: column; }
        .ann-detail-header { border-bottom: 1px solid rgba(255,255,255,0.06); padding-bottom: 24px; margin-bottom: 30px; }
        .ann-detail-badge { display: inline-block; padding: 4px 10px; background: rgba(255, 107, 0, 0.1); border: 1px solid rgba(255, 107, 0, 0.3); color: #FF6B00; border-radius: 6px; font-size: 12px; font-weight: 700; margin-bottom: 16px; }
        .ann-detail-header h1 { font-size: 28px; font-weight: 800; margin: 0 0 16px 0; color: #fff; line-height: 1.3; }
        .ann-detail-time { color: #86868b; font-size: 13px; font-family: monospace; }
        
        /* 內文渲染區區塊 */
        .ann-detail-body { font-size: 16px; color: #d1d1d6; line-height: 1.7; white-space: pre-line; word-break: break-all; }
        .ann-detail-body p { margin-top: 0; margin-bottom: 1.5em; }
        
        /* 查無公告、連線失敗提示 */
        .ann-empty-state { text-align: center; color: #86868b; padding: 60px 20px; font-size: 15px; width: 100%; }
        .ann-loading-screen { color: #aaa; background: #111112; min-height: 100vh; display: flex; align-items: center; justify-content: center; font-size: 15px; }
      `}</style>

      {/* 🚀 頂部實時狀態列（完美拷貝首頁精品規格） */}
      <div className="ann-status-bar">
        <div className="ann-live-tag">
          <span className="ann-pulse-dot"></span>
          <span>{error ? '部分運算資源對接超時' : 'NKUST CLUSTER // 公告系統正常運行中'}</span>
        </div>
        <Link to="/" className="ann-nav-back">➔ 返回平台首頁</Link>
      </div>

      {error || announcements.length === 0 ? (
        <div className="ann-content-panel">
          <div className="ann-empty-state">
            <h2>⚠️ 暫時無法獲取公告資訊</h2>
            <p style={{ marginTop: '10px' }}>伺服器連線超時，或是目前高科大 IAI 系統無任何發布公告。</p>
            <Link to="/" style={{ color: '#FF6B00', textDecoration: 'none', fontWeight: 'bold', display: 'inline-block', marginTop: '15px' }}>返回首頁</Link>
          </div>
        </div>
      ) : (
        <div className="ann-main-layout">
          
          {/* 📋 左側：全部公告清單 */}
          <div className="ann-sidebar-card">
            <h3 className="ann-sidebar-title">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FF6B00" strokeWidth="2.5"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
              全部公告項目 ({announcements.length})
            </h3>
            <div className="ann-list-container">
              {announcements.map((ann) => {
                const isOrange = ['公告', '重要', '測試'].includes(ann.tag);
                const displayDate = new Date(ann.created_at).toLocaleDateString('zh-TW', { month: '2-digit', day: '2-digit' });
                const isSelected = selectedAnn && selectedAnn.id === ann.id;

                return (
                  <div 
                    className={`ann-item-row ${isSelected ? 'active' : ''}`}
                    key={ann.id}
                    onClick={() => handleSelectAnnouncement(ann)}
                  >
                    <div className="ann-row-meta">
                      <span className={`ann-tag ${isOrange ? 'tag-orange' : 'tag-gray'}`}>{ann.tag}</span>
                      <span className="ann-date">{displayDate}</span>
                    </div>
                    <p className="ann-row-title">{ann.title}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 📄 右側：大器、專業的公告主內文展示區 */}
          <div className="ann-content-panel">
            {selectedAnn ? (
              <>
                <div className="ann-detail-header">
                  <span className="ann-detail-badge">// {selectedAnn.tag || 'SYSTEM'}</span>
                  <h1>{selectedAnn.title}</h1>
                  <div className="ann-detail-time">
                    發布時間：{new Date(selectedAnn.created_at).toLocaleString('zh-TW', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
                
                <div className="ann-detail-body">
                  {/* 支援換行符號的多行大器內文排版 */}
                  {selectedAnn.content || "此公告無詳細內文描述。"}
                </div>
              </>
            ) : (
              <div className="ann-empty-state">請選擇左側公告以查閱詳細內容。</div>
            )}
          </div>

        </div>
      )}
    </div>
  );
}

export default AnnouncementDetail;