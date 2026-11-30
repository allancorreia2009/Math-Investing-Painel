import React,{useEffect,useState} from 'react';
import {normalizeBrapiLogo,logoFallback} from '../lib/asset-logo.js';
import './asset-logo.css';

// Cópias locais dos logotipos da brapi para os ativos exibidos no painel.
const featuredLogos = Object.fromEntries(
  ['BBAS3','TAEE11','PETR4','PETR3','VALE3','ITUB4','BBDC4'].map(code=>
    [code,`/logos/${code}.svg`])
);

/** Logotipo real quando a brapi disponibiliza a URL; fallback local discreto. */
export default function AssetLogo({symbol,url,size='normal'}) {
  const safe=featuredLogos[symbol]||normalizeBrapiLogo(url)||(/^[A-Z0-9]{4}\d{1,2}$/.test(symbol||'')?`https://icons.brapi.dev/icons/${symbol}.svg`:null);
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[safe]);
  const display=Boolean(safe&&!failed);
  return <span className={`asset-logo asset-logo-identity ${size==='large'?'asset-logo-large':''} ${display?'asset-logo-with-image':''}`} title={symbol}>
    {display?<img src={safe} alt={`Logo ${symbol}`} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>:<span aria-label={`Ativo ${symbol}`}>{logoFallback(symbol)}</span>}
  </span>;
}
