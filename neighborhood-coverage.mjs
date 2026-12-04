// Official public pages. A readable page is not proof of a complete event import.
export const COMMUNITY_SOURCES = [
 {key:'jax-library',name:'Jacksonville Public Library community calendar',url:'https://events.jaxpubliclibrary.org/events?r=days&n=7',area:'Citywide',detail:/\/event\/\d+/},
 {key:'jax-city',name:'City of Jacksonville community calendar',url:'https://events.jacksonville.gov/all-events',area:'Citywide',detail:/\/all-events\/|\/events\//},
 {key:'historic-eastside',name:'Historic Eastside CDC happenings',url:'https://hecdcjax.org/happenings',area:'Eastside',detail:/\/happenings\/|\/events\//},
 {key:'jax-zoo',name:'Jacksonville Zoo community events',url:'https://www.jacksonvillezoo.org/events',area:'Northside',detail:/\/events\/|\/zoolights/},
 {key:'jax-parks',name:'JaxParks community centers',url:'https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/community-centers',area:'Citywide',manual:true}
];
// Explicit source/venue labels only. Unknown neighborhoods remain unassigned.
export function neighborhoodArea(event) {
 const text=[event.hub,event.neighborhood,event.location_name].filter(Boolean).join(' ').toLowerCase();
 const rules=[
 ['Eastside',/\beastside\b|\bouteast\b|brown eastside|historic eastside|a[.]? philip randolph/],
 ['Northside',/\bnorthside\b|highlands regional|bradham and brooks|brentwood branch|dallas graham|lem turner|dunn avenue|heckscher drive|jacksonville zoo|catty shack/],
 ['Westside',/\bwestside\b|\bbaldwin\b|wesconnett|westconnett|murray hill|argyle branch|crystal springs|batt family|maxville branch/],
 ['Southside',/\bsouthside\b|\bmandarin\b|pablo creek|deerwood|gate parkway|southeast regional|bowlero southside|alhambra theatre/],
 ['Riverside',/\briverside\b|\bavondale\b/],['Arlington',/\barlington\b|\bregency\b|university park branch/],
 ['LaVilla',/\blavilla\b/],['San Marco',/\bsan marco\b/]
 ];
 return rules.find(([,pattern])=>pattern.test(text))?.[0] || '';
}
export async function communityCalendar(source,start,end,{fetchPage,documents,easternTime,clean,normalize}) {
 const root=await fetchPage(source.url);
 const pages=[{url:source.url,html:root}],candidates=new Set();
 if(!source.manual)for(const m of root.matchAll(/<a\b[^>]*href=["']([^"']+)["']/gi)){
  try {const url=new URL(m[1].replace(/&amp;/g,'&'),source.url);if(url.protocol==='https:'&&url.origin===new URL(source.url).origin&&source.detail.test(url.pathname)&&url.href!==source.url)candidates.add(url.href.split('#')[0]);}catch{}
 }
 let failed=0;
 for(const url of [...candidates].slice(0,6))try{pages.push({url,html:await fetchPage(url)});}catch{failed++;}
 const events=new Map(); let rejected=0,structured=0;
 for(const page of pages)for(const d of documents(page.html)){
  if(![].concat(d['@type']||[]).some(t=>/(?:^|\/)\w*Event$/.test(t)))continue;
  structured++;
  const title=clean(d.name||''),place=Array.isArray(d.location)?null:d.location,address=place?.address;
  const location=[place?.name,typeof address==='string'?address:[address?.streetAddress,address?.addressLocality,address?.addressRegion,address?.postalCode].filter(Boolean).join(', ')].filter(Boolean).join(', ');
  // Do not invent times, infer recurring dates, or publish private/online-only sessions.
  if(!title||!location||/cancel|postpon|private|staff meeting|staff training/i.test([d.eventStatus,d.eventAttendanceMode,title].join(' '))||/OnlineEventAttendanceMode/.test(d.eventAttendanceMode||'')||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(d.startDate||'')||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(d.endDate||'')){rejected++;continue;}
  let from,to,url;try {from=easternTime(d.startDate);to=easternTime(d.endDate);url=new URL(d.url||page.url,page.url);if(url.protocol!=='https:'||url.origin!==new URL(source.url).origin)continue;}catch{rejected++;continue;}
  if(!Number.isFinite(Date.parse(from))||!Number.isFinite(Date.parse(to))||Date.parse(to)<=Date.parse(from)||Date.parse(to)<start||Date.parse(from)>end)continue;
  const hub=source.area==='Citywide'?'Jacksonville':source.area;
  const event=normalize({id:'community-'+source.key+'-'+encodeURIComponent(url.pathname).slice(0,180)+'-'+from,title,description:clean(d.description||'Public community activity. Confirm registration, admission and access with the organizer.').slice(0,600),start:from,end:to,location_name:location,hub,source:source.name,source_url:url.href,tags:['Community'],lat:null,lng:null});
  event.schedule_scope='community_calendar';event.neighborhood=neighborhoodArea(event);
  if(d.isAccessibleForFree===true)event.price='Free';
  events.set(event.id,event);
 }
 return {events:[...events.values()],truncated:true,coverage:{url:source.url,area:source.area,pages_checked:pages.length,detail_candidates:candidates.size,detail_failures:failed,structured_events:structured,rejected,review_required:true,note:source.manual?'Manual review source: check dated public activities before submitting.':'Partial structured import only. Undated flyers, dynamic calendars and unvisited detail pages require review.'}};
}
export function coverageSummary(events,sources,now=Date.now()) {
 const areas=['Northside','Eastside','Westside','Southside','Riverside','Arlington','LaVilla','San Marco'];
 return {as_of:new Date(now).toISOString(),areas:areas.map(area=>({area,listings:events.filter(e=>neighborhoodArea(e)===area).length})),unassigned:events.filter(e=>!neighborhoodArea(e)).length,sources:sources.map(s=>({...s,stale:!s.checked_at||now-Date.parse(s.checked_at)>36*3600000})),note:'Area counts use explicit venue/neighborhood labels, not guessed boundaries. Zero means no classified listings, not no events. Partial sources retain prior unexpired listings.'};
}
export const COVERAGE_PAGE=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Neighborhood coverage | 904 Go Discover</title><style>body{font:16px system-ui;color:#123d46;background:#f6fbfb;max-width:1100px;margin:24px auto;padding:16px}table{border-collapse:collapse;width:100%;background:white}th,td{border:1px solid #bbd2d5;padding:10px;text-align:left;vertical-align:top}section{overflow:auto;margin:24px 0}a{color:#006272}button{padding:12px}</style><a href="/owner-dashboard">Owner dashboard</a> · <a href="/">App</a><h1>Neighborhood coverage</h1><p>Source health, saved listings and community pages needing review. Counts cover the next 90 days; the app's selected day and radius can show fewer.</p><button id="refresh">Refresh report</button><p id="status" role="status"></p><section><table><thead><tr><th>Area</th><th>Classified listings</th></tr></thead><tbody id="areas"></tbody></table></section><section><table><thead><tr><th>Source</th><th>Last checked</th><th>Source result count</th><th>Coverage / action</th></tr></thead><tbody id="sources"></tbody></table></section><p id="note"></p><script>
const cell=(row,text)=>{const td=document.createElement('td');td.textContent=text;row.append(td);return td;};
async function load(){try{const r=await fetch('/api/admin/coverage');const d=await r.json();if(!r.ok)throw Error(d.error||'Report unavailable');document.getElementById('areas').replaceChildren();for(const item of [...d.areas,{area:'Unassigned / other areas',listings:d.unassigned}]){const row=document.createElement('tr');cell(row,item.area);cell(row,item.listings);document.getElementById('areas').append(row);}document.getElementById('sources').replaceChildren();for(const s of d.sources){const row=document.createElement('tr'),name=cell(row,s.name);if(s.coverage?.url){const a=document.createElement('a');a.href=s.coverage.url;a.target='_blank';a.rel='noopener';a.textContent=' Review official page';name.append(a);}cell(row,s.checked_at?new Date(s.checked_at).toLocaleString():'Not recorded');cell(row,s.count??0);cell(row,[s.ok?'Readable':'Unavailable',s.stale?'Stale / awaiting check':'',s.truncated?'Partial import; retained listings may be older':'',s.error||'',s.coverage?.note||''].filter(Boolean).join(' · '));document.getElementById('sources').append(row);}document.getElementById('note').textContent=d.note;document.getElementById('status').textContent='Report refreshed '+new Date(d.as_of).toLocaleString();}catch(e){document.getElementById('status').textContent=e.message;}}document.getElementById('refresh').onclick=load;load();
</script></html>`;
