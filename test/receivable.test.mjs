import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Store, verifiedReceivable } from '../src/core.mjs';
import { createApp } from '../src/server.mjs';
const base={lrNumber:'VR-1',invoiceNumber:'INV-1',shipper:'S',buyer:'B',origin:'Singapore',destination:'Rotterdam',amount:50000,currency:'USD',paymentTermsDays:30};

test('verified receivable: awaiting POD -> fix docs -> acceptance -> finance-ready',()=>{
  const s=new Store(); const c=s.create(base);
  assert.equal(verifiedReceivable(c).route,'awaiting_pod');
  s.recordPod(c.id,{receiverName:'R',photoRef:'pod.jpg'});
  assert.equal(verifiedReceivable(c).route,'fix_documents');
  s.setDocumentCheck(c.id,{score:55,errors:3});
  assert.equal(verifiedReceivable(c).route,'fix_documents');
  s.setDocumentCheck(c.id,{score:100,errors:0});
  assert.equal(verifiedReceivable(c).route,'buyer_acceptance');
  s.buyerAccept(c.id,{acceptedBy:'B'});
  const v=verifiedReceivable(c);
  assert.equal(v.route,'finance_ready'); assert.equal(v.score,100); assert.equal(v.grade,'A');
  assert.match(v.disclaimer,/does not lend/);
  assert.ok(c.audit.some(a=>a.event==='buyer_accepted'));
});

test('dispute blocks, resolve restores, overdue verified escalates',()=>{
  const s=new Store(); const c=s.create({...base,lrNumber:'VR-2',paymentTermsDays:1});
  s.recordPod(c.id,{receiverName:'R',photoRef:'p.jpg',receivedAt:'2026-12-01T00:00:00Z'});
  s.setDocumentCheck(c.id,{score:100,errors:0}); s.buyerAccept(c.id);
  assert.equal(verifiedReceivable(c,new Date('2026-12-20T00:00:00Z')).route,'escalate_overdue');
  s.setDispute(c.id,{open:true,reason:'shortage claim'});
  assert.equal(verifiedReceivable(c).route,'resolve_dispute');
  s.setDispute(c.id,{open:false});
  assert.notEqual(verifiedReceivable(c).route,'resolve_dispute');
  assert.throws(()=>s.setDispute(c.id,{open:true,reason:''}),/reason/);
});

test('HTTP receivables + document-check/accept/dispute + backup + page',async()=>{
  const srv=createApp({dataFile:null}); await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  const u=`http://127.0.0.1:${srv.address().port}`;
  const post=async(p,b)=>{const r=await fetch(u+p,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)});return[r.status,await r.json()];};
  try{
    const [,c]=await post('/api/consignments',{...base,lrNumber:'VR-API'});
    await post(`/api/consignments/${c.id}/pod`,{receiverName:'R',photoRef:'p.jpg'});
    await post(`/api/consignments/${c.id}/document-check`,{score:100,errors:0});
    const [,a]=await post(`/api/consignments/${c.id}/buyer-accept`,{});
    assert.equal(a.verifiedReceivable.route,'finance_ready');
    const list=await (await fetch(u+'/api/receivables')).json();
    assert.equal(list.summary.financeReady,1); assert.equal(list.summary.financeReadyAmount,50000);
    const one=await (await fetch(`${u}/api/consignments/${c.id}/receivable`)).json();
    assert.equal(one.verified.score,100);
    const backup=await (await fetch(u+'/api/backup')).json();
    assert.equal(backup.consignments.length,1);
    assert.match(await (await fetch(u+'/receivables')).text(),/Verified Receivables/);
    const health=await (await fetch(u+'/api/health')).json();
    assert.equal(health.version,'4.2.1'); assert.equal(health.wedge,'verified-receivable');
    assert.ok(health.routes.includes('/receivables'));
  } finally { srv.close(); }
});
