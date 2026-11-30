import {useEffect,useState} from 'react';
import {fetchPortfolioQuotes} from './portfolio-quotes.js';
import {fetchMarketBatches} from './market-batches.js';
export async function apiGet(url, signal) {
  const r=await fetch(url,{signal});
  if(!r.ok){let message=`HTTP ${r.status}`;try{const data=await r.json(); message=data.detail||data.error||message}catch{};throw new Error(message)}
  return r.json();
}
export function useData(url, refresh=0, {resetOnUrlChange=false}={}){
  const [state,setState]=useState({url,data:null,loading:true,error:null});
  useEffect(()=>{
    if(!url)return;
    const ctrl=new AbortController();
    setState(old=>resetOnUrlChange && old.url!==url ? {url,data:null,loading:true,error:null} : {...old,url,loading:!old.data,error:null});
    apiGet(url,ctrl.signal).then(data=>{if(!ctrl.signal.aborted)setState({url,data,loading:false,error:null})})
      .catch(e=>{if(!ctrl.signal.aborted && e.name!=='AbortError')setState(old=>({...old,error:e.message,loading:false}))});
    return()=>ctrl.abort();
  },[url,refresh,resetOnUrlChange]);
  return resetOnUrlChange && state.url!==url ? {data:null,loading:true,error:null} : state;
}
export function useStored(key, defaultValue){
  const [value,setValue]=useState(()=>{try{const stored=localStorage.getItem(key);return stored?JSON.parse(stored):defaultValue}catch{return defaultValue}});
  useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}},[key,value]);
  return [value,setValue];
}
export function useMarketQuotes(symbols, enabled, refresh=0){
  const key=symbols.join(',');
  const [state,setState]=useState({key:'',items:[],loading:false});
  useEffect(()=>{
    if(!enabled||!key)return;
    const ctrl=new AbortController();
    setState({key,items:[],loading:true});
    fetchMarketBatches(key.split(','),apiGet,ctrl.signal,batch=>{
      if(!ctrl.signal.aborted)setState(old=>({key,items:[...old.items,...batch],loading:true}));
    }).then(()=>{if(!ctrl.signal.aborted)setState(old=>({...old,loading:false}))})
      .catch(error=>{if(!ctrl.signal.aborted)setState(old=>({...old,loading:false,error:error.message}))});
    return()=>ctrl.abort();
  },[key,enabled,refresh]);
  return state.key===key?state:{items:[],loading:enabled&&Boolean(key)};
}
export function usePortfolioQuotes(symbols, enabled, refresh=0){
  const key=symbols.join(',');
  const [state,setState]=useState({key:'',data:null,loading:false,error:null});
  useEffect(()=>{
    if(!enabled||!key)return;
    const ctrl=new AbortController();
    setState({key,data:null,loading:true,error:null});
    fetchPortfolioQuotes(key.split(','),apiGet,ctrl.signal).then(data=>{
      if(!ctrl.signal.aborted)setState({key,data,loading:false,error:data.failedBatches?'Algumas cotações não puderam ser carregadas.':null});
    }).catch(error=>{if(!ctrl.signal.aborted)setState({key,data:null,loading:false,error:error.message})});
    return ()=>ctrl.abort();
  },[key,enabled,refresh]);
  return state.key===key?state:{data:null,loading:enabled&&Boolean(key),error:null};
}
