// Session-only drafts: never write an unsubmitted sale to the server.
export const SALE_DRAFT_TTL=24*60*60*1000;
export function saleDraftKey(actor,target,date){return actor&&target&&/^20\d\d-\d\d-\d\d$/.test(date)?`miso_sale_form_v1:${actor}:${target}:${date}`:'';}
export function readSaleDrafts(storage,key,now=Date.now()){
 if(!key)return {};
 try{
  const data=JSON.parse(storage.getItem(key)||'null');
  if(data?.version!==1||!Number.isFinite(data.savedAt)||now-data.savedAt>SALE_DRAFT_TTL||data.savedAt>now+60000){storage.removeItem(key);return {};}
  return Object.fromEntries(['mobile','home'].filter(k=>data[k]&&typeof data[k]==='object'&&!Array.isArray(data[k])).map(k=>[k,data[k]]));
 }catch{return {};}
}
export function writeSaleDrafts(storage,key,drafts,now=Date.now()){
 if(!key)return false;
 try{if(Object.keys(drafts).length)storage.setItem(key,JSON.stringify({version:1,savedAt:now,...drafts}));else storage.removeItem(key);return true;}catch{return false;}
}
