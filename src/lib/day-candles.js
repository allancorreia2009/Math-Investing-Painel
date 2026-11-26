const sessionDate=new Intl.DateTimeFormat('en-CA',{
  timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',
});

export function sessionCandles(series) {
  const candles=new Map();
  for(const point of series || []){
    const time=Date.parse(point.time);
    const {open,high,low,close,volume}=point;
    if(!Number.isFinite(time)||![open,high,low,close].every(value=>Number.isFinite(value)&&value>0))continue;
    if(high<Math.max(open,close)||low>Math.min(open,close))continue;
    candles.set(time,{time:new Date(time).toISOString(),open,high,low,close,
      volume:Number.isFinite(volume)&&volume>=0?volume:null,priceRange:[low,high]});
  }
  const ordered=[...candles.values()].sort((a,b)=>a.time.localeCompare(b.time));
  if(!ordered.length)return [];
  const session=sessionDate.format(Date.parse(ordered.at(-1).time));
  return ordered.filter(point=>sessionDate.format(Date.parse(point.time))===session);
}
