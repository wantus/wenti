// 【已弃用，仅作备选】原 Vercel 服务端中转：接收网页提交 → 调钉钉开放 API 写入 AI 表格。
// 现线上写入中转已切换为钉钉官方连接流（见 config.js 的 WEBHOOK_URL）。
// 本文件保留三分支逻辑，供后续迁移到国内云函数（腾讯云 SCF / 阿里云 FC）时复用。
// 运行时自带全局 fetch，无外部依赖。凭据只从环境变量读取，代码中不留存明文。

const APP_KEY = process.env.DINGTALK_APP_KEY;
const APP_SECRET = process.env.DINGTALK_APP_SECRET;
const UNION_ID = process.env.DINGTALK_UNION_ID;

if (!APP_KEY || !APP_SECRET || !UNION_ID) {
  throw new Error('缺少钉钉环境变量：DINGTALK_APP_KEY / DINGTALK_APP_SECRET / DINGTALK_UNION_ID');
}

const BASE_ID = 'OG9lyrgJPG63qRlBiPpG6QgBVzN67Mw4';
const SHEET_MESSAGE = 'hERWDMS'; // 留言板
const SHEET_QUIZ = 'yakIHon';   // 测评结果
const SHEET_PV = 'Zce7zlr';     // 访问记录

const ALLOWED_ORIGINS = [
  'https://wantus.github.io',
  'http://localhost:8099',
  'http://127.0.0.1:8099'
];

async function getAccessToken() {
  const resp = await fetch('https://api.dingtalk.com/v1.0/oauth2/accessToken', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ appKey: APP_KEY, appSecret: APP_SECRET })
  });
  const data = await resp.json();
  if (!data.accessToken) throw new Error('钉钉获取 token 失败: ' + JSON.stringify(data));
  return data.accessToken;
}

async function writeRecord(token, sheetId, fields) {
  const url = `https://api.dingtalk.com/v1.0/notable/bases/${BASE_ID}/sheets/${sheetId}/records?operatorId=${UNION_ID}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'x-acs-dingtalk-access-token': token,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ records: [{ fields }] })
  });
  return resp.json();
}

export default async function handler(req, res) {
  const origin = req.headers.origin || '';
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'method not allowed' });
    return;
  }

  let body = {};
  try {
    body = await req.json();
  } catch (e) {
    res.status(400).json({ ok: false, error: 'invalid json body' });
    return;
  }

  try {
    const token = await getAccessToken();
    let sheetId, fields;

    if (body.type === 'pv') {
      // 访问记录 → 访问记录表（记录条数即本站访问量）
      sheetId = SHEET_PV;
      fields = {
        '标题': body.page || 'index.html',
        '页面': body.page || '',
        '时间': body.time || ''
      };
    } else if (body.type === 'quiz') {
      // 技能测评结果 → 测评结果表（含人格属性、分工/成长建议、答题明细）
      const s = body.scores || {};
      const av = body.avatar || {};
      sheetId = SHEET_QUIZ;
      fields = {
        '昵称': body.nickname || '路人甲',
        '强项': body.top || 'C',
        '人格': body.roleName || '',
        '技控': Number(s['技控']) || 0,
        '统筹': Number(s['统筹']) || 0,
        '外联': Number(s['外联']) || 0,
        '创想': Number(s['创想']) || 0,
        '分工建议': body.roles || '',
        '成长建议': body.growths || '',
        '答题明细': body.detail || '',
        '性别': av.gender || '',
        '套装': av.outfit || '',
        '是否公开': true
      };
    } else {
      // 留言板 → 留言表（待审核，默认不公开）
      sheetId = SHEET_MESSAGE;
      fields = {
        '昵称': body.nickname || '匿名同学',
        '内容': body.message || '',
        '是否公开': false
      };
    }

    const result = await writeRecord(token, sheetId, fields);
    res.status(200).json({ ok: true, result });
  } catch (err) {
    res.status(500).json({ ok: false, error: String((err && err.message) || err) });
  }
}
