const response=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
export const planKey=id=>'shared-plan:'+id;
export function validChoice(plan,id){return typeof id==='string'&&plan.items.some(item=>item.id===id);}
export function publicPlan(plan,user,votes,ownVote){return {id:plan.id,title:plan.title,items:plan.items,status:plan.status,selected:plan.selected||null,version:plan.version,expires_at:plan.expires_at,owner:plan.owner===user,votes,ownVote:ownVote||null};}
export async function eraseSharedPlans(db,user){
 const plans=(await db.prepare("SELECT key,value FROM app_state WHERE key>=? AND key<? AND json_extract(value,'$.owner')=?").bind('shared-plan:','shared-plan:\uffff',user).all()).results;
 const statements=plans.flatMap(row=>{const id=JSON.parse(row.value).id;return [db.prepare('DELETE FROM app_state WHERE key=?').bind(row.key),db.prepare('DELETE FROM app_state WHERE key>=? AND key<?').bind('planvote:'+id+':','planvote:'+id+':\uffff')];});
 statements.push(db.prepare("DELETE FROM app_state WHERE key>=? AND key<? AND json_extract(value,'$.user')=?").bind('planvote:','planvote:\uffff',user));
 await db.batch(statements);
}
export async function sharedPlansRoute(request,env,{hash,getSaved}){
 const url=new URL(request.url),path=url.pathname;
 if(path!=='/plans'&&path!=='/api/plans'&&!path.startsWith('/api/plans/'))return null;
 const identity=request.headers.get('oai-authenticated-user-id');
 if(!identity){if(path==='/plans')return new Response('<!doctype html><meta name="viewport" content="width=device-width"><h1>Plan With Friends</h1><p>Sign in to open shared plans and vote.</p><a href="/auth/signin">Sign in to 904 Go Discover</a><script>const id=new URLSearchParams(location.search).get("plan");if(id&&/^[0-9a-f-]{36}$/.test(id))try{sessionStorage.setItem("904-pending-plan",id);}catch{}</script>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});return response({error:'Sign in to plan with friends.'},401);}
 if(path==='/plans')return new Response(PLANS_PAGE,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'}});
 if(!env.DB)return response({error:'Shared plans are temporarily unavailable.'},503);
 const db=env.DB,user=await hash(identity),now=new Date().toISOString();
 if(request.method!=='GET'&&request.headers.get('origin')!==url.origin)return response({error:'Request origin does not match.'},403);
 let body={};if(request.method!=='GET'){if(!request.headers.get('content-type')?.includes('application/json'))return response({error:'JSON required.'},415);const raw=await request.text();if(raw.length>8000)return response({error:'Request too large.'},413);try{body=JSON.parse(raw);if(!body||Array.isArray(body)||typeof body!=='object')throw Error();}catch{return response({error:'Invalid JSON.'},400);}}
 if(path==='/api/plans'){
  if(request.method==='GET'){
   const rows=await db.prepare("SELECT value FROM app_state WHERE key>=? AND key<? AND json_extract(value,'$.owner')=? AND json_extract(value,'$.status')!='revoked' AND json_extract(value,'$.expires_at')>? ORDER BY json_extract(value,'$.created_at') DESC LIMIT 20").bind('shared-plan:','shared-plan:\uffff',user,now).all();
   return response({plans:rows.results.map(r=>{const p=JSON.parse(r.value);return {id:p.id,title:p.title,status:p.status,expires_at:p.expires_at};})});
  }
  if(request.method!=='POST')return response({error:'Method not allowed.'},405);
  if(typeof body.title!=='string'||!body.title.trim()||body.title.trim().length>80||/[\x00-\x1f]/.test(body.title)||!Array.isArray(body.items)||body.items.length<2||body.items.length>20||body.items.some(id=>typeof id!=='string'))return response({error:'Name your plan and choose 2 to 20 saved items.'},400);
  const saved=await getSaved();if(!saved.ok)return response({error:'Could not load saved items.'},503);const catalog=(await saved.json()).items;
  const ids=[...new Set(body.items)];if(ids.length<2)return response({error:'Choose at least two different saved items.'},400);
  const items=ids.map(id=>catalog.find(i=>i.id===id));if(items.some(i=>!i||i.state==='Ended'))return response({error:'Choose current saved listings. Refresh your saved items and try again.'},400);
  const id=crypto.randomUUID(),plan={id,owner:user,title:body.title.trim(),items:items.map(i=>({id:i.id,title:i.event.title,location:i.event.location_name||'',time:i.event.time_range||'',source_url:i.event.source_url||''})),status:'open',version:1,created_at:now,expires_at:new Date(Date.now()+30*864e5).toISOString()};
  const result=await db.prepare("INSERT INTO app_state(key,value) SELECT ?,? WHERE (SELECT COUNT(*) FROM app_state WHERE key>=? AND key<? AND json_extract(value,'$.owner')=? AND json_extract(value,'$.status')!='revoked' AND json_extract(value,'$.expires_at')>?)<20").bind(planKey(id),JSON.stringify(plan),'shared-plan:','shared-plan:\uffff',user,now).run();
  return result.meta.changes?response({id,url:'/plans?plan='+id},201):response({error:'You can keep up to 20 active shared plans. Revoke an old one first.'},409);
 }
 const match=path.match(/^\/api\/plans\/([0-9a-f-]{36})(?:\/(vote|finalize|revoke))?$/);if(!match)return response({error:'Plan not found.'},404);
 const [,id,action]=match,key=planKey(id),row=await db.prepare('SELECT value FROM app_state WHERE key=?').bind(key).first();
 if(!row)return response({error:'Plan not found.'},404);const plan=JSON.parse(row.value);
 if(plan.status==='revoked'||plan.expires_at<=now)return response({error:'This shared plan has expired or its link was revoked.'},410);
 const prefix='planvote:'+id+':';
 if(request.method==='GET'&&!action){
  const rows=(await db.prepare('SELECT value FROM app_state WHERE key>=? AND key<?').bind(prefix,prefix+'\uffff').all()).results;
  const votes=Object.fromEntries(plan.items.map(i=>[i.id,0]));let ownVote;
  for(const r of rows){const v=JSON.parse(r.value);if(Object.hasOwn(votes,v.item))votes[v.item]++;if(v.user===user)ownVote=v.item;}
  return response(publicPlan(plan,user,votes,ownVote));
 }
 if(request.method!=='POST')return response({error:'Method not allowed.'},405);
 if(action==='vote'){
  if(!validChoice(plan,body.item))return response({error:'Choose an item in this plan.'},400);
  const result=await db.prepare("INSERT INTO app_state(key,value) SELECT ?,? WHERE EXISTS (SELECT 1 FROM app_state WHERE key=? AND json_extract(value,'$.status')='open' AND json_extract(value,'$.expires_at')>?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(prefix+user,JSON.stringify({user,item:body.item}),key,now).run();
  return result.meta.changes?response({voted:true}):response({error:'Voting is closed.'},409);
 }
 if(!['finalize','revoke'].includes(action))return response({error:'Method not allowed.'},405);
 if(plan.owner!==user)return response({error:'Only the plan organizer can change this plan.'},403);
 if(!Number.isInteger(body.version)||body.version!==plan.version)return response({error:'This plan changed. Refresh and try again.'},409);
 if(action==='finalize'&&(plan.status!=='open'||!validChoice(plan,body.item)))return response({error:'Choose a valid outing while voting is open.'},400);
 const next={...plan,version:plan.version+1,status:action==='revoke'?'revoked':'finalized',...(action==='finalize'?{selected:body.item}:{})};
 const result=await db.prepare("UPDATE app_state SET value=? WHERE key=? AND json_extract(value,'$.version')=?").bind(JSON.stringify(next),key,body.version).run();
 return result.meta.changes?response({updated:true}):response({error:'This plan changed. Refresh and try again.'},409);
}
const PLANS_PAGE=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Plan With Friends | 904 Go Discover</title><style>body{font:17px/1.5 system-ui;background:#f4fbfa;color:#123d45;margin:0}main{max-width:850px;margin:auto;padding:24px}a{color:#006272}button,input,select{font:inherit}button{background:#006272;color:white;border:0;border-radius:9px;padding:10px 16px;cursor:pointer;margin:5px}button:disabled{opacity:.5}input[type=text]{padding:10px;max-width:95%;width:450px}section{padding:16px;border:1px solid #bfd5d6;border-radius:12px;margin:12px 0;background:white}label{display:block;margin:10px 0}#status{min-height:28px}small{display:block;color:#45636a}</style><main><a href="/">Back to discovery</a><h1>Plan With Friends</h1><p>Create an outing from saved listings, share the link, and vote together. Anyone with your link can see the plan after signing in. Links expire after 30 days; you can revoke yours at any time. No names or email addresses appear in the voting results.</p><p id="status" role="status" aria-live="polite"></p><div id="content"></div><p><a href="/training?updates=1">Learn the new features</a></p></main><script>
const root=document.getElementById('content'),status=document.getElementById('status');const planId=new URLSearchParams(location.search).get('plan');
const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
async function api(path,body){const r=await fetch(path,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const data=await r.json();if(!r.ok)throw Error(data.error||'Please try again.');return data;}
function btn(text,fn){const b=el('button',text);b.type='button';b.onclick=async()=>{b.disabled=true;status.textContent='';try{await fn();}catch(e){status.textContent=e.message;}finally{b.disabled=false;}};return b;}
function share(id,title){const url=new URL('/plans',location.origin);url.searchParams.set('plan',id);return btn('Share plan link',async()=>{if(navigator.share)try{await navigator.share({title,url:url.href});}catch(e){if(e.name!=='AbortError')throw e;}else if(navigator.clipboard){await navigator.clipboard.writeText(url.href);status.textContent='Plan link copied. Send it to your friends.';}else{const input=el('input');input.type='text';input.value=url.href;input.readOnly=true;root.prepend(input);input.select();status.textContent='Copy this plan link.';}});}
async function load(){root.replaceChildren();status.textContent='Loading...';try{if(planId){const p=await api('/api/plans/'+encodeURIComponent(planId));root.append(el('h2',p.title),el('p',p.status==='open'?'Voting is open. Each signed-in account gets one vote; you can change it until the organizer chooses an outing.':'The organizer has chosen an outing. Voting is closed.'),el('small','Expires '+new Date(p.expires_at).toLocaleString()),share(p.id,p.title),btn('Refresh votes',load));for(const i of p.items){const card=el('section');card.append(el('h3',i.title),el('p',[i.time,i.location].filter(Boolean).join(' | ')),el('p',String(p.votes[i.id]||0)+' votes'+(p.ownVote===i.id?' | Your vote':'')+(p.selected===i.id?' | Chosen outing':'')));try{const u=new URL(i.source_url);if(u.protocol==='https:'){const a=el('a','Confirm details with the organizer');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';card.append(a);}}catch{}if(p.status==='open')card.append(btn(p.ownVote===i.id?'Vote saved':'Vote for this',async()=>{await api('/api/plans/'+p.id+'/vote',{item:i.id});await load();}));if(p.owner&&p.status==='open')card.append(btn('Choose this outing',async()=>{if(!confirm('Choose this outing and close voting?'))return;await api('/api/plans/'+p.id+'/finalize',{item:i.id,version:p.version});await load();}));root.append(card);}if(p.owner)root.append(btn('Revoke shared link',async()=>{if(!confirm('Revoke this link? Friends will no longer be able to open the plan.'))return;await api('/api/plans/'+p.id+'/revoke',{version:p.version});location.assign('/plans');}));}
else{const [saved,list]=await Promise.all([api('/api/saved-events'),api('/api/plans')]);root.append(el('h2','Create a plan'));const label=el('label','Plan name');const title=el('input');title.type='text';title.maxLength=80;title.placeholder='Saturday With the Crew';label.append(title);root.append(label);const choices=[];for(const item of saved.items.filter(i=>i.state!=='Ended')){const label=el('label');const input=el('input');input.type='checkbox';input.value=item.id;choices.push(input);label.append(input,document.createTextNode(' '+item.event.title+' | '+(item.bucket||'My Bucket List')));root.append(label);}root.append(el('small','Choose 2 to 20 saved items. Save listings in discovery first if this list is empty.'),btn('Create shared plan',async()=>{const items=choices.filter(i=>i.checked).map(i=>i.value);const p=await api('/api/plans',{title:title.value,items});location.assign(p.url);}));root.append(el('h2','Your active plans'));for(const p of list.plans){const a=el('a',p.title+' | '+p.status);a.href='/plans?plan='+encodeURIComponent(p.id);const section=el('section');section.append(a);root.append(section);}}
status.textContent='';}catch(e){status.textContent=e.message;}}load();
</script></html>`;
