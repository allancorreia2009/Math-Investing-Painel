import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
test('menu do Math Investing inclui módulo de planejamento e rota de navegação',()=>{
  const app=read('../src/App.jsx');
  assert.match(app,/id:'planejamento',label:'Meu plano financeiro'/);
  assert.match(app,/case 'planejamento':return <InvestmentPlanner/);
  assert.match(app,/Montar meu plano/);
});
test('backend oferece POST restrito e sem armazenamento de perfil',()=>{
  const source=read('../server/index.js');
  assert.match(source,/app\.post\('\/api\/planner\/analyze'/);
  assert.match(source,/validatePlannerInput\(req\.body\)/);
  const code=source.split("app.post('/api/planner/analyze'")[1].split("app.get('/api/health'")[0];
  assert.doesNotMatch(code,/\.create\(|\.upsert\(/);
});
test('interface oferece ações claras e preserva privacidade por opt-in',()=>{
  const ui=read('../src/components/InvestmentPlanner.jsx');
  assert.match(ui,/Dia em que recebe o salário/);
  assert.match(ui,/Quanto deseja investir/);
  assert.match(ui,/Salvar minhas respostas apenas neste navegador/);
  assert.match(ui,/Análise pendente|Dados e limitações/);
  assert.match(ui,/Não é sugestão de compra/);
});
test('planejador dispõe de layouts para celular, tablet e desktop',()=>{
  const css=read('../src/components/investment-planner.css');
  assert.match(css,/@media\(max-width:1180px\)/);
  assert.match(css,/@media\(max-width:560px\)/);
  assert.match(css,/grid-template-columns:1fr/);
});
