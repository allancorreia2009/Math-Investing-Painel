// Prefer the primary provider, but start the alternative if it is slow.
// A queued primary can check isSettled() to avoid an unnecessary request.
export function preferPrimaryWithHedge(primary, fallback, {delayMs=1200}={}) {
  return new Promise((resolve,reject)=>{
    let settled=false, primaryError=null, fallbackError=null, fallbackStarted=false;
    let timer;
    const finish=value=>{if(settled)return;settled=true;clearTimeout(timer);resolve(value)};
    const failIfFinished=()=>{
      if(!settled&&primaryError&&fallbackError){settled=true;clearTimeout(timer);reject(new AggregateError([primaryError,fallbackError],'As duas fontes estão indisponíveis'))}
    };
    const startFallback=()=>{
      if(settled||fallbackStarted)return;
      fallbackStarted=true;
      Promise.resolve().then(fallback).then(finish,error=>{fallbackError=error;failIfFinished()});
    };
    timer=setTimeout(startFallback,delayMs);
    Promise.resolve().then(()=>primary(()=>settled)).then(finish,error=>{
      primaryError=error;
      startFallback();
      failIfFinished();
    });
  });
}
