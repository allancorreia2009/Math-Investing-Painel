import {useEffect, useMemo, useState} from 'react';
import {Bell, Trash2} from 'lucide-react';
import {useStored} from '../lib/useData.js';
import {evaluatePriceAlerts} from '../lib/price-alerts.js';
import {brl, when} from '../lib/format.js';
import './price-alerts.css';

export function usePriceAlerts() {
  return useStored('indica-price-alerts-v1', []);
}

export function PriceAlertMonitor({rules, setRules, quotes, positions, onHit}) {
  useEffect(() => {
    const holdings = new Set(positions.map(position => position.symbol));
    const evaluated = evaluatePriceAlerts(rules, quotes, holdings);
    const hitCount = evaluated.filter((rule, index) => rule !== rules[index]).length;
    if (hitCount) {
      setRules(current => evaluatePriceAlerts(current, quotes, holdings));
      onHit(hitCount === 1 ? 'Um alerta de preço foi atingido. Confira em Minha carteira.' :
        `${hitCount} alertas de preço foram atingidos. Confira em Minha carteira.`);
    }
  }, [rules, setRules, quotes, positions, onHit]);
  return null;
}

export default function PriceAlerts({rules, setRules, assets, positions}) {
  const [direction, setDirection] = useState('below');
  const [selected, setSelected] = useState('');
  const [target, setTarget] = useState('');
  const holdings = useMemo(() => new Set(positions.map(position => position.symbol)), [positions]);
  const symbols = direction === 'below' ? assets.map(asset => asset.symbol) : [...holdings];
  const symbol = symbols.includes(selected) ? selected : symbols[0] || '';
  const price = Number(target);
  const duplicate = rules.some(rule => !rule.hit && rule.symbol === symbol && rule.direction === direction && rule.target === price);

  function createAlert(event) {
    event.preventDefault();
    if (!symbol || !Number.isFinite(price) || price <= 0 || duplicate) return;
    const rule = {id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`, symbol, direction, target: price};
    setRules(current => [...current, rule]);
    setTarget('');
  }

  return <section className="panel price-alerts" aria-labelledby="price-alerts-title">
    <h2 id="price-alerts-title"><Bell size={20}/> Alertas de preço</h2>
    <p>Defina quando quer voltar a analisar um ativo. O painel verifica as metas enquanto está aberto. O preço atingido é um aviso para revisão.</p>
    <form onSubmit={createAlert}>
      <label>Quando avisar<select value={direction} onChange={event => setDirection(event.target.value)}>
        <option value="below">Preço igual ou abaixo da meta</option>
        <option value="above">Preço igual ou acima da meta (carteira)</option>
      </select></label>
      <label>Ativo<select value={symbol} onChange={event => setSelected(event.target.value)} disabled={!symbols.length}>
        {!symbols.length && <option value="">Nenhum ativo disponível</option>}
        {symbols.map(ticker => <option key={ticker} value={ticker}>{ticker}</option>)}
      </select></label>
      <label>Meta (R$)<input required type="number" min="0.01" step="0.01" value={target} onChange={event => setTarget(event.target.value)}/></label>
      <button className="primary-btn" type="submit" disabled={!symbol || duplicate}>Criar alerta</button>
    </form>
    {duplicate && <p role="status">Já existe um alerta ativo com essa meta.</p>}
    {rules.length > 0 && <ul>{rules.map(rule => <li key={rule.id}>
      <div><strong>{rule.symbol} {rule.direction === 'below' ? '≤' : '≥'} {brl(rule.target)}</strong>
        <small>{rule.hit ? `Atingido a ${brl(rule.hit.price)} em ${when(rule.hit.asOf, {dateStyle:'short', timeStyle:'short'})}${rule.hit.source ? ` · ${rule.hit.source}` : ''}` :
          rule.direction === 'above' && !holdings.has(rule.symbol) ? 'Pausado enquanto o ativo estiver fora da carteira' : 'Aguardando cotação que atinja a meta'}</small>
      </div>
      <button type="button" className="icon-button" aria-label={`Excluir alerta de ${rule.symbol} a ${brl(rule.target)}`}
        onClick={() => setRules(current => current.filter(item => item.id !== rule.id))}><Trash2 size={17}/></button>
    </li>)}</ul>}
  </section>;
}
