(function(){
"use strict";
const API=(window.LINKEDIN_FEED_API||"").replace(/\/+$/,"");
function el(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;}
function date(v){const d=new Date(v);return Number.isNaN(d.getTime())?"Recent update":new Intl.DateTimeFormat(undefined,{year:"numeric",month:"short",day:"numeric"}).format(d);}
async function load(container,status){
 if(!API){status.textContent="LinkedIn sync is not connected yet.";return;}
 try{
  const r=await fetch(API+"/api/linkedin-posts?limit=6",{headers:{Accept:"application/json"},credentials:"omit"});
  if(!r.ok)throw new Error("HTTP "+r.status);
  const data=await r.json(),posts=Array.isArray(data.posts)?data.posts:[];
  container.replaceChildren();
  if(!posts.length){status.textContent="No public LinkedIn updates have been synced yet.";return;}
  posts.forEach(p=>{
   if(!p||!p.url||!p.text)return;
   const card=el("article","card linkedin-post"),meta=el("div","linkedin-post-meta");
   meta.append(el("span","","Engineering Journal"),el("time","",date(p.createdAt)));
   card.append(meta,el("p","linkedin-post-copy",p.text));
   const a=el("a","linkedin-post-link","Read on LinkedIn ↗");a.href=p.url;a.target="_blank";a.rel="noopener noreferrer";card.append(a);container.append(card);
  });
  status.textContent="Synced public LinkedIn updates.";
 }catch(e){status.textContent="LinkedIn updates are temporarily unavailable.";console.warn("LinkedIn feed:",e);}
}
document.addEventListener("DOMContentLoaded",()=>document.querySelectorAll("[data-linkedin-feed]").forEach(c=>{const s=c.parentElement.querySelector("[data-linkedin-status]");if(s)load(c,s);}));
})();
