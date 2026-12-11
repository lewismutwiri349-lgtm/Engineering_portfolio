const API="https://api.linkedin.com";
const cors=(env)=>({"access-control-allow-origin":env.FRONTEND_ORIGIN||"*","access-control-allow-methods":"GET, OPTIONS","access-control-allow-headers":"Content-Type"});
const reply=(data,status,env)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"public, max-age=120, stale-while-revalidate=300",...cors(env)}});
const enc=s=>new TextEncoder().encode(s);
async function cryptoKey(secret){const h=await crypto.subtle.digest("SHA-256",enc(secret));return crypto.subtle.importKey("raw",h,"AES-GCM",false,["encrypt","decrypt"]);}
async function seal(value,secret){const iv=crypto.getRandomValues(new Uint8Array(12)),k=await cryptoKey(secret),d=await crypto.subtle.encrypt({name:"AES-GCM",iv},k,enc(value));return btoa(String.fromCharCode(...new Uint8Array([...iv,...new Uint8Array(d)])));}
async function unseal(value,secret){const b=Uint8Array.from(atob(value),c=>c.charCodeAt(0)),k=await cryptoKey(secret),d=await crypto.subtle.decrypt({name:"AES-GCM",iv:b.slice(0,12)},k,b.slice(12));return new TextDecoder().decode(d);}
async function getToken(env){
 const row=await env.DB.prepare("SELECT * FROM linkedin_tokens WHERE id=1").first();
 if(!row)throw Error("Not connected. Visit /auth/start.");
 if(Date.now()<row.expires_at)return unseal(row.access_token_enc,env.TOKEN_ENCRYPTION_KEY);
 if(!row.refresh_token_enc)throw Error("Access token expired; reconnect at /auth/start.");
 const refresh=await unseal(row.refresh_token_enc,env.TOKEN_ENCRYPTION_KEY);
 const form=new URLSearchParams({grant_type:"refresh_token",refresh_token:refresh,client_id:env.LINKEDIN_CLIENT_ID,client_secret:env.LINKEDIN_CLIENT_SECRET});
 const r=await fetch("https://www.linkedin.com/oauth/v2/accessToken",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:form});
 if(!r.ok)throw Error("LinkedIn token refresh failed: "+r.status);
 const t=await r.json(),ae=await seal(t.access_token,env.TOKEN_ENCRYPTION_KEY),re=t.refresh_token?await seal(t.refresh_token,env.TOKEN_ENCRYPTION_KEY):row.refresh_token_enc;
 await env.DB.prepare("UPDATE linkedin_tokens SET access_token_enc=?,refresh_token_enc=?,expires_at=? WHERE id=1").bind(ae,re,Date.now()+t.expires_in*1000-60000).run();
 return t.access_token;
}
async function sync(env){
 const token=await getToken(env),u=new URL(API+"/rest/posts");
 u.searchParams.set("q","author");u.searchParams.set("author",env.LINKEDIN_MEMBER_URN);u.searchParams.set("count","50");u.searchParams.set("sortBy","LAST_MODIFIED");
 const r=await fetch(u,{headers:{authorization:"Bearer "+token,"LinkedIn-Version":env.LINKEDIN_VERSION||"202610","X-Restli-Protocol-Version":"2.0.0","X-RestLi-Method":"FINDER"}});
 if(!r.ok)throw Error("Posts API "+r.status+": "+(await r.text()).slice(0,400));
 const payload=await r.json();let saved=0;
 for(const p of (payload.elements||[])){
  const visibility=typeof p.visibility==="string"?p.visibility:"";
  if(visibility&&visibility!=="PUBLIC")continue;
  if(!p.id||!p.commentary)continue;
  const postUrl="https://www.linkedin.com/feed/update/"+encodeURIComponent(p.id)+"/";
  await env.DB.prepare("INSERT INTO linkedin_posts(id,text,created_at,url,visibility,synced_at) VALUES(?,?,?,?, 'PUBLIC',?) ON CONFLICT(id) DO UPDATE SET text=excluded.text,url=excluded.url,synced_at=excluded.synced_at")
   .bind(p.id,String(p.commentary).slice(0,10000),Number(p.createdAt||p.lastModifiedAt||Date.now()),postUrl,Date.now()).run();saved++;
 }
 return {fetched:(payload.elements||[]).length,saved};
}
async function handler(req,env){
 const u=new URL(req.url);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors(env)});
 if(u.pathname==="/auth/start"){
  const state=[...crypto.getRandomValues(new Uint8Array(32))].map(x=>x.toString(16).padStart(2,"0")).join("");
  await env.DB.prepare("INSERT INTO linkedin_oauth_states(state,expires_at) VALUES(?,?)").bind(state,Date.now()+600000).run();
  const a=new URL("https://www.linkedin.com/oauth/v2/authorization");
  a.search=new URLSearchParams({response_type:"code",client_id:env.LINKEDIN_CLIENT_ID,redirect_uri:env.LINKEDIN_REDIRECT_URI,state,scope:"r_member_social"}).toString();
  return Response.redirect(a.toString(),302);
 }
 if(u.pathname==="/auth/callback"){
  const code=u.searchParams.get("code"),state=u.searchParams.get("state");
  const st=state?await env.DB.prepare("SELECT * FROM linkedin_oauth_states WHERE state=? AND expires_at>?").bind(state,Date.now()).first():null;
  if(!code||!st)return new Response("Invalid or expired OAuth state.",{status:400});
  await env.DB.prepare("DELETE FROM linkedin_oauth_states WHERE state=?").bind(state).run();
  const form=new URLSearchParams({grant_type:"authorization_code",code,redirect_uri:env.LINKEDIN_REDIRECT_URI,client_id:env.LINKEDIN_CLIENT_ID,client_secret:env.LINKEDIN_CLIENT_SECRET});
  const r=await fetch("https://www.linkedin.com/oauth/v2/accessToken",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:form});
  if(!r.ok)return new Response("LinkedIn authorization failed: "+(await r.text()).slice(0,400),{status:502});
  const t=await r.json(),ae=await seal(t.access_token,env.TOKEN_ENCRYPTION_KEY),re=t.refresh_token?await seal(t.refresh_token,env.TOKEN_ENCRYPTION_KEY):null;
  await env.DB.prepare("INSERT INTO linkedin_tokens(id,access_token_enc,refresh_token_enc,expires_at) VALUES(1,?,?,?) ON CONFLICT(id) DO UPDATE SET access_token_enc=excluded.access_token_enc,refresh_token_enc=excluded.refresh_token_enc,expires_at=excluded.expires_at").bind(ae,re,Date.now()+t.expires_in*1000-60000).run();
  return new Response("LinkedIn connected. Scheduled sync will start on the next run.",{headers:{"content-type":"text/plain; charset=utf-8"}});
 }
 if(u.pathname==="/api/linkedin-posts"){
  const n=Math.max(1,Math.min(12,Number(u.searchParams.get("limit"))||6));
  const out=await env.DB.prepare("SELECT id,text,created_at AS createdAt,url FROM linkedin_posts WHERE visibility='PUBLIC' ORDER BY created_at DESC LIMIT ?").bind(n).all();
  return reply({posts:out.results||[]},200,env);
 }
 if(u.pathname==="/health")return reply({ok:true},200,env);
 return new Response("Not found",{status:404});
}
export default {
 async fetch(req,env){try{return await handler(req,env);}catch(e){console.error(e);return reply({error:"LinkedIn service temporarily unavailable."},503,env);}},
 async scheduled(_event,env,ctx){ctx.waitUntil(sync(env).catch(e=>console.error("LinkedIn sync failed:",e)));}
};
