import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeBrapiLogo,logoFallback} from '../src/lib/asset-logo.js';

test('aceita URL HTTPS da infraestrutura oficial de logos da brapi',()=>{
  assert.equal(normalizeBrapiLogo('https://icons.brapi.dev/icons/PETR4.svg'),'https://icons.brapi.dev/icons/PETR4.svg');
  assert.equal(normalizeBrapiLogo(' https://icons.brapi.dev/icons/BBAS3.svg '),'https://icons.brapi.dev/icons/BBAS3.svg');
});
test('não usa imagens de fontes não autorizadas ou URLs malformadas',()=>{
  for(const link of [null,'','javascript:alert(1)','data:image/svg+xml,<svg/>','http://icons.brapi.dev/icons/PETR4.svg','https://icons.brapi.dev.evil.example/x.svg','https://evil.example/petr4.svg','/icons/PETR4.svg']){
    assert.equal(normalizeBrapiLogo(link),null);
  }
});
test('identificador local discreto permanece disponível quando imagem falhar',()=>{
  assert.equal(logoFallback('PETR4'),'PE');
  assert.equal(logoFallback('^BVSP'),'IB');
  assert.equal(logoFallback('TAEE11'),'TA');
});
