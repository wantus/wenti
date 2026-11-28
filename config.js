// 配置文件 - 从本地 data.json 读取数据（由 GitHub Actions 每10分钟自动更新）
const DINGTALK_CONFIG = {
  bases: {
    notice: 'notice',
    members: 'members',
    gallery: 'gallery',
    log: 'log',
    message: 'message',
    quiz: 'quiz',
    pv: 'pv'
  }
};

// 统一后端写入中转（Vercel 函数 → 钉钉表）
const WEBHOOK_URL = 'https://wenti-omega.vercel.app/api/submit';

let _data = null;

async function fetchRecords(type) {
  if (!_data) {
    const res = await fetch('data.json?t=' + Date.now());
    _data = await res.json();
  }
  return _data[type] || [];
}

// 页面访问上报：写入后端访问记录表，前端用记录总数统计访问量
async function trackPageView(page) {
  try {
    const path = location.pathname.split('/').pop() || 'index.html';
    await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'pv',
        page: page || path,
        time: new Date().toISOString()
      })
    });
  } catch (e) { /* 访问上报失败不影响页面 */ }
}
