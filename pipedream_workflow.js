import axios from "axios";

export default defineComponent({
  async run({ steps, $ }) {
    // 钉钉配置
    const APP_KEY = 'ding7fv51jeosen3bjap';
    const APP_SECRET = 'TwxHB2mpBUrnAi5N7L9CGLDWNGpavFjeLhiUPetJlbkZbBf7x0nNHlUmThnebpHv';
    const UNION_ID = 'tdNRTpKzlkOW3iShbstiP0eQiEiE';
    const BASE_ID = 'OG9lyrgJPG63qRlBiPpG6QgBVzN67Mw4';
    const SHEET_MESSAGE = 'hERWDMS'; // 留言板
    const SHEET_QUIZ = 'yakIHon';   // 测评结果
    const SHEET_PV = 'Zce7zlr';     // 访问记录

    const body = steps.trigger.event.body || {};

    // 1. 获取钉钉 access_token
    const tokenResp = await axios({
      method: 'POST',
      url: 'https://api.dingtalk.com/v1.0/oauth2/accessToken',
      headers: { 'Content-Type': 'application/json' },
      data: { appKey: APP_KEY, appSecret: APP_SECRET }
    });
    const accessToken = tokenResp.data.accessToken;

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
      // 技能测评结果 → 测评结果表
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

    // 2. 写入记录
    const recordUrl = 'https://api.dingtalk.com/v1.0/notable/bases/' + BASE_ID + '/sheets/' + sheetId + '/records?operatorId=' + UNION_ID;
    const recordResp = await axios({
      method: 'POST',
      url: recordUrl,
      headers: {
        'x-acs-dingtalk-access-token': accessToken,
        'Content-Type': 'application/json'
      },
      data: { records: [{ fields }] }
    });

    return recordResp.data;
  }
})
