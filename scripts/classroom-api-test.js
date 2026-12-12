const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const http = require('node:http'), assert = require('node:assert/strict');
const { test, before, after } = require('node:test');
const { setTimeout: delay } = require('node:timers/promises');
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'oivs-class-api-'));
process.env.OIVS_DATA_DIR = data;
const client = require('../server');
let endpoint, requests = [], reply;
const model = http.createServer(async (req, res) => {
  let body = '';
  for await (const chunk of req) body += chunk;
  requests.push(JSON.parse(body));
  if (reply === 'auth') {
    res.writeHead(401);
    res.end(JSON.stringify({ error: { message: 'bad key' } }));
  } else {
    res.end(JSON.stringify({ choices: [{ message: { content: reply } }] }));
  }
});
before(async () => {
  await new Promise(resolve => model.listen(0, '127.0.0.1', resolve));
  const provider = { baseUrl: `http://127.0.0.1:${model.address().port}/v1`, model: 'local-test' };
  fs.writeFileSync(path.join(data, 'config.json'), JSON.stringify({ active: 'ollama', providers: { ollama: provider } }));
  endpoint = `http://127.0.0.1:${await client.start({port:0})}/api/jobs`;
});
after(() => {
  client.server.close();
  model.close();
  fs.rmSync(data,{ recursive:true, force:true });
});
async function post(fields) {
  const body = { code: 'print(1)', problemText: '输出一', theme: 'classroom', lang: 'python', ...fields };
  return fetch(endpoint, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) });
}
async function failedJob() {
  const {job} = await (await post({})).json();
  assert.equal(job.input.voiceId, 'kid');
  assert.equal(job.input.characterId, 'auto');
  for (let attempt=0; attempt<100; attempt++) {
    const detail = await (await fetch(endpoint+'/'+job.id)).json();
    if (detail.job.status === 'failed') return detail.job;
    await delay(20);
  }
  assert.fail('测试任务未按预期结束');
}
test('重绘时禁止空分镜进入模型流程',async () => {
  reply = 'auth';
  requests = [];
  for (const storyboard of ['',null,'null','[]','false','{}']) {
    const response = await post({storyboard});
    assert.equal(response.status,400);
    assert.match((await response.json()).error,/分镜/);
  }
  assert.equal(requests.length,0);
});
test('空响应和分镜错误只修正一次，鉴权错误不重试',async () => {
  for (const [answer,expected] of [['',2],['{"scenes":[]}',2],['auth',1]]) {
    requests = [];
    reply = answer;
    const failed = await failedJob();
    assert.equal(requests.length,expected,failed.error);
    assert.match(requests[0].messages[0].content,/卡通课堂/);
    if (expected===2) assert.match(requests[1].messages[1].content,/未通过检查/);
  }
});
