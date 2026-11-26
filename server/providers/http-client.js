/**
 * Cliente HTTP de provedores externos. Não expõe tokens nos erros nem em logs.
 * Reintentos apenas para falhas transitórias; HTTP 401/403 e demais 4xx não geram loops.
 * Em HTTP 429, respeita Retry-After quando pequeno; pausas grandes não bloqueiam a API local.
 */
export const PROVIDER_HOSTS=Object.freeze({
  'brapi.dev':'brapi',
  'query1.finance.yahoo.com':'yahoo',
  'economia.awesomeapi.com.br':'awesome',
  'api.bcb.gov.br':'bcb',
  'olinda.bcb.gov.br':'ifdata',
  'api.stlouisfed.org':'fred',
  'api.gdeltproject.org':'gdelt',
  'news.google.com':'news'
});
export function providerFromUrl(url){
  try{return PROVIDER_HOSTS[new URL(url).hostname]||'other'}catch{return 'other'}
}
export class UpstreamError extends Error {
  constructor(provider,status,{retryAfterSeconds=null}={}){
    const suffix=status===429?'limite de requisições atingido':status===401||status===403?'acesso negado ou chave/plano inválido':status===400?'consulta rejeitada pelo provedor':'fonte indisponível';
    super(`${provider}: HTTP ${status} — ${suffix}`);
    this.name='UpstreamError'; this.provider=provider; this.status=status;
    this.retryAfterSeconds=retryAfterSeconds;
  }
}
export function parseRetryAfter(value,now=Date.now()){
  if(!value)return null;
  const seconds=Number(value);
  if(Number.isFinite(seconds)&&seconds>=0)return Math.min(86400,seconds);
  const time=Date.parse(value);
  if(Number.isFinite(time))return Math.max(0,Math.min(86400,(time-now)/1000));
  return null;
}
export function createHttpClient({fetchImpl=fetch,sleep=ms=>new Promise(r=>setTimeout(r,ms)),onEvent=()=>{},maxAttempts=2}={}){
  const blockedUntil=new Map();
  async function request(url,{timeout=8500,headers={},raw=false}={}){
    const provider=providerFromUrl(url);
    const origin=new URL(url).origin;
    const until=blockedUntil.get(origin)||0;
    if(until>Date.now())throw new UpstreamError(provider,429,{retryAfterSeconds:Math.ceil((until-Date.now())/1000)});
    let lastError;
    for(let attempt=0;attempt<maxAttempts;attempt++){
      const started=Date.now();
      try{
        const response=await fetchImpl(url,{
          signal:AbortSignal.timeout(timeout),
          headers:{Accept:raw?'application/rss+xml, application/xml, text/xml':'application/json','User-Agent':'MathInvesting/5.1 (educational-market-dashboard)',...headers}
        });
        if(response.ok){
          const body=raw?await response.text():await response.json();
          onEvent({provider,ok:true,status:response.status,elapsedMs:Date.now()-started});
          return body;
        }
        const retryAfterSeconds=parseRetryAfter(response.headers?.get('retry-after'));
        const error=new UpstreamError(provider,response.status,{retryAfterSeconds});
        onEvent({provider,ok:false,status:response.status,elapsedMs:Date.now()-started,error:error.message});
        if(response.status===429){
          const waitMs=retryAfterSeconds!==null?retryAfterSeconds*1000:60_000;
          blockedUntil.set(origin,Date.now()+Math.max(1000,waitMs));
          if(attempt<maxAttempts-1 && waitMs<=3500){await sleep(waitMs);blockedUntil.delete(origin);continue;}
        }
        if(attempt<maxAttempts-1&&[500,502,503,504].includes(response.status)){
          await sleep(500*(attempt+1));continue;
        }
        throw error;
      }catch(error){
        if(error instanceof UpstreamError)throw error;
        lastError=error;
        onEvent({provider,ok:false,status:null,elapsedMs:Date.now()-started,error:'falha de rede ou resposta inválida'});
        if(attempt<maxAttempts-1){await sleep(400*(attempt+1));continue;}
      }
    }
    throw new Error(`${provider}: falha de rede, timeout ou resposta inválida (${lastError?.name||'erro'})`);
  }
  return {request};
}
