import {useEffect,useState} from 'react';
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
