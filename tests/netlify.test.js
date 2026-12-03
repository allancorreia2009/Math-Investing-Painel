import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handler} from '../netlify/functions/api.mjs';

function event(path, method='GET') {
  return {httpMethod:method, path, headers:{host:'example.netlify.app'}, requestContext:{identity:{sourceIp:'127.0.0.1'}}, queryStringParameters:null, body:null, isBase64Encoded:false};
}

test('Netlify encaminha as rotas da API sem iniciar servidor', async()=>{
  const result=await handler(event('/api/assets'), {});
  assert.equal(result.statusCode, 200);
  assert.ok(JSON.parse(result.body).items.length > 0);
});

test('importação local da CVM é bloqueada no Netlify', async()=>{
  const result=await handler(event('/api/cvm/import','POST'), {});
  assert.equal(result.statusCode, 403);
});
