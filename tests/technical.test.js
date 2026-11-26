import test from 'node:test';
import assert from 'node:assert/strict';
import {sma,rsi,macd,bollinger,analyzeSeries,classifyAnalysis} from '../server/intelligence/technical.js';
test('SMA retorna null para amostra curta, valor correto para suficiente',()=>{assert.equal(sma([1,2],3),null);assert.equal(sma([1,2,3],3),2)});
test('RSI cobre séries uniformes e altas',()=>{assert.equal(rsi(Array(20).fill(10)),50);assert.equal(rsi(Array.from({length:20},(_,i)=>i+1)),100)});
test('MACD e Bollinger não fabricam dados ausentes',()=>{assert.equal(macd([1,2,3]),null);assert.equal(bollinger([1,2,3]),null)});
test('análise incompleta jamais gera score ou recomendação',()=>{const series=Array.from({length:50},(_,i)=>({time:new Date(Date.UTC(2026,9,1+i)).toISOString(),close:10+i,volume:1000}));const technical=analyzeSeries(series);const result=classifyAnalysis({technical,quote:{price:58,source:'teste'},history:{source:'teste'},now:new Date('2026-11-20')});assert.equal(result.score,null);assert.equal(result.classification,'Análise inconclusiva');assert.ok(result.reasons.some(x=>x.includes('200')))});
test('mesmo com 250 sessões não inventa fundamentos e valuation',()=>{const series=Array.from({length:250},(_,i)=>({time:new Date(Date.UTC(2026,2,1+i)).toISOString(),close:100+i/10,volume:1000}));const technical=analyzeSeries(series);const result=classifyAnalysis({technical,quote:{price:120,source:'teste'},history:{source:'teste'},now:new Date(series.at(-1).time)});assert.equal(result.score,null);assert.equal(result.classification,'Análise inconclusiva');assert.ok(result.confidence>0)});
