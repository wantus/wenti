// 配置文件 - 从本地 data.json 读取数据（由 GitHub Actions 每10分钟自动更新）
const DINGTALK_CONFIG = {
  bases: {
    notice: 'notice',
    members: 'members',
    gallery: 'gallery',
    log: 'log',
    message: 'message',
    quiz: 'quiz',
    survey: 'survey',
    pv: 'pv'
  }
};

// 统一后端写入中转（钉钉官方连接流 → 钉钉 AI 表格，国内直连）
const WEBHOOK_URL = 'https://connector.dingtalk.com/webhook/flow/4a125be9cac5f9451088dc67';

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
    // 连接流 webhook 不返回 CORS 头，用 no-cors 简单请求（text/plain）直发；响应不读取
    await fetch(WEBHOOK_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({
        type: 'pv',
        page: page || path,
        time: new Date().toISOString()
      })
    });
  } catch (e) { /* 访问上报失败不影响页面 */ }
}
