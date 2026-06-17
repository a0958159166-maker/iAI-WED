import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import IAI from './pages/IAI'; 
import Setting from './pages/Setting'; 
import AIcoding from './pages/AIcoding'; 
import TutorialDetail from './pages/TutorialDetail'; 
import Models from './pages/Models'; 
// 🚀 引入剛剛做好的公告詳情頁面
import AnnouncementDetail from './pages/AnnouncementDetail'; 

// 🎯 【位置 1】在這裡引入你做好的 FAQ 頁面元件
import FAQPage from './pages/FAQ'; 

function App() {
  return (
    <GoogleOAuthProvider clientId="1037890145846-92t34jtt5dcvts8il88mi1fb9mqg59bb.apps.googleusercontent.com">
      <BrowserRouter>
        <Routes>
          {/* 1. 基本頁面 */}
          <Route path="/" element={<IAI />} />
          <Route path="/setting" element={<Setting />} />
          
          {/* 🚀 新增路由：獨立公告完整內容頁面 (:id 是動態變數) */}
          {/* 🚀 讓它同時支援「直接去公告主頁」與「帶著 ID 去特定公告」 */}
          <Route path="/announcement" element={<AnnouncementDetail />} />
          <Route path="/announcement/:id" element={<AnnouncementDetail />} />
          
          {/* 🎯 【位置 2】在這裡加入 FAQ 的路由路徑 */}
          <Route path="/faq" element={<FAQPage />} />
          
          {/* 5. 新增路由：可用模型庫頁面 */}
          <Route path="/models" element={<Models />} />
          
          {/* 2. 精確匹配你原本就有的獨立 AIcoding 頁面 */}
          <Route path="/tutorial/aicoding" element={<AIcoding />} />
          
          {/* 3. 動態路由：教材細節 */}
          <Route path="/tutorial/:id" element={<TutorialDetail />} />
          
          {/* 4. 萬用路由 */}
          <Route path="*" element={<IAI />} />
        </Routes>
      </BrowserRouter>
    </GoogleOAuthProvider>
  );
}

export default App;