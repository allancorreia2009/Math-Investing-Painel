import React,{useEffect,useState} from 'react';
import {normalizeBrapiLogo,logoFallback} from '../lib/asset-logo.js';
import './asset-logo.css';

/** Logotipo real quando a brapi disponibiliza a URL; fallback local discreto. */
export default function AssetLogo({symbol,url,size='normal'}) {
  const safe=normalizeBrapiLogo(url);
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[safe]);
  const display=Boolean(safe&&!failed);
  return <span className={`asset-logo asset-logo-identity ${size==='large'?'asset-logo-large':''} ${display?'asset-logo-with-image':''}`} title={symbol}>
    {display?<img src={safe} alt={`Logo ${symbol}`} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>:<span aria-label={`Ativo ${symbol}`}>{logoFallback(symbol)}</span>}
  </span>;
}
