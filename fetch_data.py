#!/usr/bin/env python3
import json, urllib.request, os

APP_KEY = os.environ.get('DINGTALK_APP_KEY')
APP_SECRET = os.environ.get('DINGTALK_APP_SECRET')
# operatorId 非写入库凭据（写库仍需 accessToken），保留默认值以便本地/Actions 直跑
UNION_ID = os.environ.get('DINGTALK_UNION_ID', 'tdNRTpKzlkOW3iShbstiP0eQiEiE')
if not APP_KEY or not APP_SECRET:
    raise SystemExit('缺少环境变量 DINGTALK_APP_KEY / DINGTALK_APP_SECRET')
SHEET_ID = 'hERWDMS'

BASES = {
    'notice': {'base': 'MyQA2dXW7Zj9lbyntdjrkrm08zlwrZgb', 'sheet': SHEET_ID},
    'members': {'base': '4lgGw3P8vzZva9bKHnNYvA9l85daZ90D', 'sheet': SHEET_ID},
    'gallery': {'base': 'wva2dxOW430Klr7ZcnDbAgpK8bkz3BRL', 'sheet': SHEET_ID},
    'log': {'base': '1zknDm0WR2x3qbG5IdyDBReOWBQEx5rG', 'sheet': SHEET_ID},
    'message': {'base': 'OG9lyrgJPG63qRlBiPpG6QgBVzN67Mw4', 'sheet': SHEET_ID},
    # 测评结果表：与留言板同一篇 AI 表格文档下的独立数据表
    'quiz': {'base': 'OG9lyrgJPG63qRlBiPpG6QgBVzN67Mw4', 'sheet': 'yakIHon'},
    # 内部问卷表：仅取提交条数，个人信息不写入公开快照
    'survey': {'base': 'OG9lyrgJPG63qRlBiPpG6QgBVzN67Mw4', 'sheet': 'JtSG2QT', 'countOnly': True},
    # 访问记录表：统计本站访问量（记录条数即 PV）
    'pv': {'base': 'OG9lyrgJPG63qRlBiPpG6QgBVzN67Mw4', 'sheet': 'Zce7zlr'}
}

def get_token():
    req = urllib.request.Request(
        'https://api.dingtalk.com/v1.0/oauth2/accessToken',
        data=json.dumps({'appKey': APP_KEY, 'appSecret': APP_SECRET}).encode(),
        headers={'Content-Type': 'application/json'}, method='POST')
    with urllib.request.urlopen(req) as r:
        return json.loads(r.read())['accessToken']

def list_records(token, base_id, sheet_id):
    req = urllib.request.Request(
        f'https://api.dingtalk.com/v1.0/notable/bases/{base_id}/sheets/{sheet_id}/records/list?operatorId={UNION_ID}',
        data=json.dumps({'maxResults': 100}).encode(),
        headers={'x-acs-dingtalk-access-token': token, 'Content-Type': 'application/json'},
        method='POST')
    with urllib.request.urlopen(req) as r:
        data = json.loads(r.read())
    records = data.get('records', [])
    return [rec['fields'] for rec in records if len(rec.get('fields', {})) > 1]

def main():
    token = get_token()
    result = {}
    for name, cfg in BASES.items():
        if not cfg['base']:
            result[name] = []
            print(f'{name}: 未配置，跳过')
            continue
        records = list_records(token, cfg['base'], cfg['sheet'])
        # countOnly 表只保留条数占位，不落任何个人字段到公开快照
        result[name] = [{} for _ in records] if cfg.get('countOnly') else records
        print(f'{name}: {len(records)} 条记录')
    
    with open('data.json', 'w', encoding='utf-8') as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
    print('data.json 生成完成')

if __name__ == '__main__':
    main()
