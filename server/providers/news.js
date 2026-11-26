// GDELT DOC 2.0: manchete, URL e socialimage pertencem ao MESMO registro de artigo.
// Não faz scraping de páginas nem usa correspondência de fotos por assunto.
export function safeHttpUrl(value) {
  if(typeof value!=='string'||value.length>2048)return null;
  try{
    const url=new URL(value);
    if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return null;
    if(['localhost','127.0.0.1','::1'].includes(url.hostname))return null;
    return url.href;
  }catch{return null;}
}
export function gdeltDate(value){
  const s=String(value||'');
  const m=s.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/);
  if(m){const iso=`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`;return Number.isNaN(Date.parse(iso))?null:iso;}
  const date=new Date(s);return Number.isNaN(date.getTime())?null:date.toISOString();
}
export function normalizeGdeltNews(payload, category){
  const articles=Array.isArray(payload?.articles)?payload.articles:[];
  return articles.map((it,i)=>{
    const url=safeHttpUrl(it.url);
    if(!url||!String(it.title||'').trim())return null;
    let domain=String(it.domain||'').trim();
    if(!domain){try{domain=new URL(url).hostname}catch{domain='Noticiário'}}
    return {
      id:`gdelt-${category}-${i}-${url.slice(-22)}`,
      title:String(it.title).trim().slice(0,260),url,
      source:domain.replace(/^www\./,''),
      publishedAt:gdeltDate(it.seendate),category,
      summary:'', imageUrl:safeHttpUrl(it.socialimage),
      imageOrigin:it.socialimage?'veículo':'ilustrativa',
      provider:'GDELT DOC 2.0'
    };
  }).filter(Boolean);
}
function rssImage(item){
  const html=String(item?.content || item?.['content:encoded'] || '');
  const embedded=html.match(/<img\b[^>]*?\ssrc=["']([^"']+)["']/i)?.[1]?.replace(/&amp;/g,'&');
  const candidates=[item?.coverImage,embedded,item?.enclosure?.url,item?.mediaThumbnail?.$?.url,item?.mediaContent?.$?.url,item?.image?.url];
  return candidates.map(safeHttpUrl).find(Boolean)||null;
}
export function normalizeRssNews(items,category,publisher){
  if(!Array.isArray(items))return [];
  return items.map((it,i)=>{
    const url=safeHttpUrl(it.link);
    if(!url||!it.title)return null;
    const imageUrl=rssImage(it);
    return {
      id:`rss-${category}-${i}-${url.slice(-18)}`,url,title:String(it.title).slice(0,260),
      source:publisher||it.source?.title||it.creator||String(it.title).split(' - ').at(-1)||'Google Notícias',
      publishedAt:gdeltDate(it.isoDate||it.pubDate),category,
      summary:String(it.contentSnippet||'').replace(/<[^>]+>/g,'').slice(0,180),
      imageUrl,imageOrigin:imageUrl?'veículo':'ilustrativa',provider:publisher||'Google Notícias RSS'
    };
  }).filter(Boolean);
}
export function mergeNews(gdelt,rss,limit=22){
  const seen=new Set();const result=[];
  for(const row of [...gdelt,...rss]){
    if(!row?.url||!row?.title)continue;
    const key=row.title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\W+/g,' ').trim();
    if(seen.has(key))continue;
    seen.add(key);result.push(row);
    if(result.length>=limit)break;
  }
  return result;
}
