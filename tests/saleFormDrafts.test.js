import test from 'node:test';import assert from 'node:assert/strict';
import {saleDraftKey,readSaleDrafts,writeSaleDrafts,SALE_DRAFT_TTL} from '../src/saleFormDrafts.js';
import {searchParentSales} from '../src/inputChoices.js';
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
test('new sale drafts stay isolated by signed-in actor, employee and sale date',()=>{
 const s=memory(),k=saleDraftKey('a','e','2026-12-01');assert.ok(k);assert.equal(saleDraftKey('','e','2026-12-01'),'');
 assert.equal(writeSaleDrafts(s,k,{mobile:{mobileCustomerName:'C',mobileReminders:{plan:'93'}},home:{homeInternetPlan:'other'}},100),true);
 assert.equal(readSaleDrafts(s,k,101).mobile.mobileReminders.plan,'93');assert.equal(readSaleDrafts(s,k,101).home.homeInternetPlan,'other');
 for(const other of [saleDraftKey('b','e','2026-12-01'),saleDraftKey('a','f','2026-12-01'),saleDraftKey('a','e','2026-12-02')])assert.deepEqual(readSaleDrafts(s,other,101),{});
});
test('expired, malformed and unsupported drafts are not restored, clear does not erase the other form',()=>{
 const s=memory(),k='k';writeSaleDrafts(s,k,{mobile:{name:'C'},home:{name:'H'}},100);
 const next=readSaleDrafts(s,k,101);delete next.mobile;writeSaleDrafts(s,k,next,102);assert.deepEqual(readSaleDrafts(s,k,103),{home:{name:'H'}});
 assert.deepEqual(readSaleDrafts(s,k,103+SALE_DRAFT_TTL),{});assert.equal(s.getItem(k),null);
 for(const bad of ['{','null','{"version":8}','{"version":1,"savedAt":9999999999,"mobile":{}}']){s.setItem(k,bad);assert.deepEqual(readSaleDrafts(s,k,100),{});}
});
test('storage failures never prevent manual sale entry',()=>{
 const s={getItem(){throw Error('blocked')},setItem(){throw Error('full')},removeItem(){throw Error('blocked')}};
 assert.deepEqual(readSaleDrafts(s,'k'),{});assert.equal(writeSaleDrafts(s,'k',{mobile:{}}),false);assert.equal(writeSaleDrafts(s,'k',{}),false);
});
test('parent sale search is newest first, stable, and preserves selected sale during a new search',()=>{
 const rows=[{id:'1',sale_date:'2026-11-01',customers:{customer_name:'Alpha'}},{id:'2',sale_date:'2026-12-01',customers:{customer_name:'Beta'}},{id:'3',sale_date:'2026-11-15',customers:{customer_name:'ALPHA'}}];
 assert.deepEqual(searchParentSales(rows).map(r=>r.id),['2','3','1']);assert.deepEqual(searchParentSales(rows,' alpha ').map(r=>r.id),['3','1']);assert.deepEqual(searchParentSales(rows,'beta','1').map(r=>r.id),['2','1']);assert.deepEqual(rows.map(r=>r.id),['1','2','3']);
});
