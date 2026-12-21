import {useEffect,useRef,useState} from 'react';
import {readSaleDrafts,writeSaleDrafts} from '../saleFormDrafts';
export default function useSaleFormDrafts(key,snapshots){
 const [saved,setSaved]=useState({});const paused=useRef({});const loaded=useRef('');
 const previousKey=useRef(key);const sameScope=previousKey.current===key;previousKey.current=key;
 const serialized=JSON.stringify(snapshots);
 useEffect(()=>{loaded.current=key;paused.current={};try{setSaved(readSaleDrafts(sessionStorage,key));}catch{setSaved({});}},[key]);
 useEffect(()=>{
  if(!key||loaded.current!==key||!sameScope)return;
  const live=JSON.parse(serialized);let next;
  try{next=readSaleDrafts(sessionStorage,key);}catch{return;}
  let changed=false;
  for(const kind of ['mobile','home']){
   if(!live[kind]){delete paused.current[kind];continue;}
   if(paused.current[kind])continue;
   next[kind]=live[kind];changed=true;
  }
  if(changed&&writeSaleDrafts(sessionStorage,key,next))setSaved(next);
 },[key,serialized,sameScope]);
 const clear=kind=>{paused.current[kind]=!!snapshots[kind];try{const next=readSaleDrafts(sessionStorage,key);delete next[kind];writeSaleDrafts(sessionStorage,key,next);setSaved(next);}catch{setSaved({});}};
 // Explicitly checkpoint the current new-sale form before an optional release reload.
 const persist=kind=>{
  if(!key||!snapshots[kind]||loaded.current!==key)return false;
  try{
   const next=readSaleDrafts(sessionStorage,key);
   next[kind]=snapshots[kind];
   if(!writeSaleDrafts(sessionStorage,key,next))return false;
   setSaved(next);
   return true;
  }catch{return false;}
 };
 return {saved,clear,persist};
}
