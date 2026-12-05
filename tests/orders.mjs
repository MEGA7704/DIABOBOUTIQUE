import {selectClientOrders} from '../public/client-history.js';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import worker from '../public/_worker.js';
const sql=new DatabaseSync(':memory:');for(const name of ['0001_initial.sql','0002_client_orders.sql','0003_delivery.sql','0004_payment_declaration.sql','0005_password_recovery.sql','0006_central_orders.sql'])sql.exec(fs.readFileSync(new URL('../migrations/'+name,import.meta.url),'utf8'));
const stmt=(s,args=[])=>({bind:(...a)=>stmt(s,a),first:async()=>sql.prepare(s).get(...args)||null,all:async()=>({results:sql.prepare(s).all(...args)}),run:async()=>({meta:{changes:Number(sql.prepare(s).run(...args).changes)}})});
const DB={prepare:s=>stmt(s),batch:async ss=>{sql.exec('BEGIN');try{const results=[];for(const st of ss)results.push(await st.run());sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}}};
const origin='https://test.example',env={DB};
async function req(path,b,session){const headers={Origin:origin};if(session){headers.Cookie=session.cookie;headers['X-CSRF']=session.csrf||''}if(b!==undefined)headers['Content-Type']='application/json';const r=await worker.fetch(new Request(origin+'/api/'+path,{method:b===undefined?'GET':'POST',headers,body:b===undefined?undefined:JSON.stringify(b)}),env);return {status:r.status,body:await r.json(),cookie:r.headers.get('Set-Cookie')?.split(';')[0]}}
async function ok(path,b,s){const r=await req(path,b,s);assert.ok(r.status<300,JSON.stringify(r));return r.body}
async function account(email,type){await ok('register',{email,password:'Motdepasse123',name:email,phone:'0700000000',location:'Diabo',type});const r=await req('login',{email,password:'Motdepasse123'});assert.equal(r.status,200);const s={cookie:r.cookie};const me=await ok('me',undefined,s);return {...s,...me}}
const c=await account('client@test.ci','client'),c2=await account('other@test.ci','client'),a=await account('a@test.ci','shop'),b=await account('b@test.ci','shop');
const base={company:{name:'Boutique'},counter:{client:0,sale:0},clients:[],sales:[],expenses:[],products:[{id:'p1',name:'Article',type:'Produit',price:500,cost:200,stock:5,published:true}]};
for(const s of [a,b])await ok('save',{version:0,data:base},s);
let state=await ok('client/state',undefined,c);assert.equal(state.profile.name,'client@test.ci');
async function update(body){await ok('client/update',{...body,version:state.version},c);state=await ok('client/state',undefined,c)}
await update({kind:'delivery',name:'Client',phone:'0700000000',location:'Diabo',address:'Marché'});
const ida=a.shop.id+'-p1',idb=b.shop.id+'-p1';await update({kind:'cart',id:ida,qty:2});await update({kind:'cart',id:idb,qty:1});await update({kind:'favorite',id:ida});assert.equal(state.favorites[0],ida);
await ok('shop/delivery',{city:'Diabo',districts:['Marché'],cities:['Bouaké'],methods:[{name:'Car',fee:200}],wave:'',usdt:'',whatsapp:'+225 07 00 00 00 00'},a);
assert.equal((await ok('shop/delivery',undefined,a)).whatsapp,'2250700000000');
assert.equal((await req('shop/delivery',{city:'Diabo',districts:[],cities:[],methods:[],whatsapp:'invalid'},a)).status,400);
const payload={version:state.version,prices:{[ida]:500,[idb]:500},choices:{[a.shop.id]:{mode:'local',city:'Diabo',district:'Marché'},[b.shop.id]:{mode:'pickup'}},totals:{[a.shop.id]:1100,[b.shop.id]:500}};const quote=await ok('client/quote',payload,c);assert.equal(quote.find(x=>x.shop===a.shop.id).fee,100);const checkout=await ok('client/checkout',payload,c);assert.equal(checkout.orders,2);assert.equal((await req('client/checkout',payload,c)).status,409);assert.equal((await ok('client/orders',undefined,c2)).length,0);
// Centralised flow: roles, payment, stock, warehouse, payout.
sql.prepare("UPDATE gg_users SET role='SUPER_ADMIN',shop=NULL WHERE email=?").run('other-admin@test.ci');
const admin=await account('other-admin@test.ci','client');
sql.prepare("UPDATE gg_users SET role='SUPER_ADMIN',shop=NULL WHERE email=?").run('other-admin@test.ci');
const wave='https://pay.wave.com/m/M_TEST/c/ci/?amount=';
await ok('admin/central/settings',{wave,whatsapp:'2250777041790'},admin);
const tariffOriginal=(await ok('admin/central/tariff',undefined,admin)).tariff;
assert.equal(tariffOriginal.rows.length,9);
assert.equal((await req('admin/central/tariff',undefined,a)).status,403);
const changed=structuredClone(tariffOriginal);changed.rows[0][2]=3100;
await ok('admin/central/tariff',{tariff:changed},admin);
assert.equal((await ok('admin/central/tariff',undefined,admin)).tariff.rows[0][2],3100);
sql.exec("ALTER TABLE gg_central_settings ADD COLUMN tariff TEXT NOT NULL DEFAULT '{}'");
await ok('admin/central/settings',{wave,whatsapp:'2250777041790'},admin);
assert.equal((await ok('admin/central',undefined,admin)).settings.wave,wave);
await ok('admin/central/tariff',{tariff:tariffOriginal},admin);
console.log('OK — barème persistant, droits et compatibilité colonne historique.');
const orders=await ok('client/orders',undefined,c);assert.equal(orders.length,2);assert.ok(orders.every(o=>o.central&&o.status==='pending'));
const allOrders=(await ok('admin/central',undefined,admin)).orders;const ao=allOrders.find(o=>o.shop===a.shop.id),bo=allOrders.find(o=>o.shop===b.shop.id);
assert.equal((await ok('shop/orders',undefined,a)).length,0);assert.equal((await req('shop/orders/status',{id:ao.id,status:'accepted'},a)).status,403);
assert.equal((await req('admin/central/forward',{id:ao.id},a)).status,403);
await ok('admin/central/forward',{id:ao.id},admin);await ok('admin/central/forward',{id:bo.id},admin);
const noticeOrder=async()=> (await ok('admin/central',undefined,admin)).orders.find(o=>o.id===ao.id);
const notice={id:ao.id,recipient:'shop',stage:'forwarded',channel:'whatsapp'};
assert.equal((await req('admin/central/notice',notice,a)).status,403);
await ok('admin/central/notice',notice,admin);
assert.equal(JSON.parse((await noticeOrder()).shop_notice).stage,'forwarded');
assert.equal((await req('admin/central/notice',{...notice,channel:'sms'},admin)).status,409);

assert.equal((await req('shop/orders/status',{id:bo.id,status:'accepted'},a)).status,404);
assert.equal((await ok('shop/orders',undefined,a)).length,1);
const payment={id:ao.id,method:'Wave',reference:'RECU001',amount:1100};
assert.equal((await req('client/orders/declare',payment,c)).status,409);
await ok('shop/orders/status',{id:ao.id,status:'accepted'},a);
let noticeCurrent=await noticeOrder();assert.ok(noticeCurrent.notice_stages.client.startsWith('accepted:'));
assert.equal((await req('admin/central/notice',notice,admin)).status,409);
await ok('admin/central/notice',{...notice,recipient:'client',stage:noticeCurrent.notice_stages.client},admin);

assert.equal((await ok('client/orders',undefined,c)).find(o=>o.id===ao.id).delivery.payment.wave,wave);
assert.equal((await req('client/orders/declare',{...payment,method:'Espèces'},c)).status,400);
assert.equal((await req('client/orders/declare',payment,c2)).status,404);
await ok('client/orders/declare',payment,c);let declared=(await ok('admin/central',undefined,admin)).orders.find(o=>o.id===ao.id).declaration;
assert.equal((await req('shop/orders/pay',{...payment,declarationId:declared.id},a)).status,403);
await ok('admin/central/payment-reject',{id:ao.id,reason:'Non reçu'},admin);await ok('client/orders/declare',payment,c);
declared=(await ok('admin/central',undefined,admin)).orders.find(o=>o.id===ao.id).declaration;
assert.equal((await req('admin/central/pay',{...payment,declarationId:declared.id,reference:'AUTRE-REF'},admin)).status,409);
await ok('admin/central/pay',{...payment,declarationId:declared.id},admin);
assert.equal((await req('client/orders/hide',{id:ao.id},c)).status,409);
assert.equal((await req('client/orders/hide',{id:bo.id},c)).status,409);
assert.equal(selectClientOrders(await ok('client/orders',undefined,c),true).length,0);
noticeCurrent=await noticeOrder();assert.equal(noticeCurrent.notice_stages.shop,'paid');assert.equal(noticeCurrent.notice_stages.client,'paid');
await ok('admin/central/notice',{...notice,stage:'paid'},admin);
await ok('admin/central/notice',{...notice,stage:'paid',recipient:'client',channel:'sms'},admin);

assert.equal((await req('admin/central/pay',{...payment,declarationId:declared.id},admin)).status,409);
let load=await ok('load',undefined,a);assert.equal(load.data.sales[0].total,1000);assert.equal(load.data.sales[0].payments.length,0);assert.equal(load.data.products[0].stock,3);
assert.equal((await ok('catalog')).find(x=>x.id===ida).stock,3);
assert.equal((await req('admin/central/payout',{id:ao.id,amount:1000,reference:'OUT-1'},admin)).status,409);
await ok('admin/central/parcel',{id:ao.id,count:2,note:'Deux colis'},admin);
assert.equal((await noticeOrder()).notice_stages.client,'warehouse');
await ok('admin/central/notice',{...notice,recipient:'client',stage:'warehouse'},admin);

assert.equal((await req('admin/central/parcel',{id:ao.id,count:2},admin)).status,409);
await ok('admin/central/fulfil',{id:ao.id},admin);await ok('admin/central/fulfil',{id:ao.id},admin);
await ok('admin/central/payout',{id:ao.id,amount:1000,reference:'OUT-1'},admin);
assert.equal((await req('admin/central/payout',{id:ao.id,amount:1000,reference:'OUT-1'},admin)).status,409);
load=await ok('load',undefined,a);assert.equal(load.data.sales[0].payments[0].amount,1000);
await ok('admin/central/expense',{label:'Transport',amount:80,reference:'CH-1'},admin);
assert.equal((await ok('admin/central',undefined,admin)).expenses[0].amount,80);
await ok('save',{version:load.version,data:load.data},a);const after=await ok('load',undefined,a);after.data.sales=[];assert.equal((await req('save',{version:after.version,data:after.data},a)).status,409);
await ok('shop/orders/status',{id:bo.id,status:'rejected'},b);
assert.equal((await ok('client/orders',undefined,c)).find(o=>o.id===ao.id).fulfilment,'delivered');
const beforeHide=await ok('client/orders',undefined,c);
assert.deepEqual(selectClientOrders(beforeHide,true).map(o=>o.id),[ao.id]);
assert.deepEqual(selectClientOrders(beforeHide,false).map(o=>o.id),[bo.id]);
assert.equal((await req('client/orders/hide',{id:ao.id},c2)).status,404);
assert.equal((await req('client/orders/hide',{id:ao.id},a)).status,403);
await ok('client/orders/hide',{id:ao.id},c);await ok('client/orders/hide',{id:bo.id},c);await ok('client/orders/hide',{id:ao.id},c);
const hidden=await ok('client/orders',undefined,c);assert.ok(hidden.every(o=>o.history_hidden));assert.equal(selectClientOrders(hidden,true).length,0);assert.equal(selectClientOrders(hidden,false).length,0);
assert.equal((await ok('admin/central',undefined,admin)).orders.length,2);assert.equal((await ok('load',undefined,a)).data.sales[0].total,1000);
state=await ok('client/state',undefined,c);await update({kind:'favorite-remove',id:ida});assert.equal(state.favorites.length,0);await update({kind:'favorite-remove',id:ida});assert.equal(state.favorites.length,0);
console.log('OK — V10.6 : classement, retrait des commandes, isolation, ventes conservées, retrait idempotent des favoris.');
assert.equal((await req('password',{current:'wrong',password:'Newpassword123'},c)).status,403);await ok('password',{current:'Motdepasse123',password:'Newpassword123'},c);assert.equal((await req('client/state',undefined,c)).status,401);
console.log('OK — centralisation, droits, Wave, stock, colis, livraison, reversement, charges.');

const {localFee,deliveryFee}=await import('../public/_worker.js');for(const [n,f] of [[0,0],[5,1],[4999,500],[5000,250],[24999,1250],[25000,500],[99999,2000],[100000,1500]])assert.equal(localFee(n),f);const config={city:'Diabo',districts:['Marché'],cities:['Bouaké'],methods:[{name:'Car',fee:700}]};assert.equal(deliveryFee(config,100000,{mode:'shipping',city:'Bouaké',method:'Car'}).fee,700);assert.equal(deliveryFee(config,100000,{mode:'pickup'}).fee,0);assert.throws(()=>deliveryFee(config,100000,{mode:'shipping',city:'Diabo',method:'Car'}));console.log('OK — barèmes, retrait, expédition, contrôle local.');

const feeSale=(await ok('load',undefined,a)).data.sales.find(s=>s.id===ao.id);
assert.equal(feeSale.lines.some(l=>l.productId==='delivery-fee'),false);
assert.equal(feeSale.total-feeSale.lines.reduce((sum,l)=>sum+l.qty*l.cost,0),600);
console.log('Frais de livraison neutralisés dans la marge.');

// Une prestation de 10 000 F + 500 F de frais par unité : les frais ne supportent aucun coût direct.
let serviceLoad=await ok('load',undefined,a);
serviceLoad.data.products.push({id:'svc1',name:'Assistance',type:'Service',price:10000,cost:7000,marginRate:30,serviceFee:500,billingMode:'Au forfait',stock:0,published:true});
await ok('save',{version:serviceLoad.version,data:serviceLoad.data},a);
const svcId=a.shop.id+'-svc1';
assert.equal((await ok('catalog')).find(x=>x.id===svcId).price,10500);
let state2=await ok('client/state',undefined,c2);
await ok('client/update',{kind:'delivery',name:'Client 2',phone:'0700000000',location:'Diabo',address:'Marché',version:state2.version},c2);
state2=await ok('client/state',undefined,c2);
await ok('client/update',{kind:'cart',id:svcId,qty:2,version:state2.version},c2);
state2=await ok('client/state',undefined,c2);
const svcPayload={version:state2.version,prices:{[svcId]:10500},choices:{[a.shop.id]:{mode:'pickup'}},totals:{[a.shop.id]:21000}};
await ok('client/checkout',svcPayload,c2);
const svcOrder=(await ok('client/orders',undefined,c2))[0];
assert.equal(svcOrder.lines[0].serviceFee,500);
// Modification du tarif après commande : le montant des frais convenus reste figé.
serviceLoad=await ok('load',undefined,a);serviceLoad.data.products.find(x=>x.id==='svc1').serviceFee=900;await ok('save',{version:serviceLoad.version,data:serviceLoad.data},a);
await ok('admin/central/forward',{id:svcOrder.id},admin);await ok('shop/orders/status',{id:svcOrder.id,status:'accepted'},a);
const svcPay={id:svcOrder.id,method:'Wave',reference:'SERVICE-001',amount:21000};await ok('client/orders/declare',svcPay,c2);
const svcDecl=(await ok('shop/orders',undefined,a)).find(x=>x.id===svcOrder.id).declaration;
await ok('admin/central/pay',{...svcPay,declarationId:svcDecl.id},admin);await ok('admin/central/fulfil',{id:svcOrder.id},admin);
const svcSale=(await ok('load',undefined,a)).data.sales.find(x=>x.id===svcOrder.id);
assert.equal(svcSale.lines[0].serviceFee,500);assert.equal(svcSale.lines[0].cost,7000);assert.equal(svcSale.total,21000);assert.equal(svcSale.total-svcSale.lines[0].qty*svcSale.lines[0].cost,7000);
console.log('OK — frais de service publics, facturation, marge et conservation du tarif commandé.');

// R2 simulé : migration des photos, isolation et publication.
const objects=new Map();env.MEDIA={head:async k=>objects.has(k)?{}:null,put:async(k,v)=>{objects.set(k,v)},get:async k=>objects.has(k)?{body:objects.get(k)}:null};
const photo='data:image/jpeg;base64,/9j/2Q==';
let imageLoad=await ok('load',undefined,a);imageLoad.data.products[0].publicImage=photo;
const savedImage=await ok('save',{version:imageLoad.version,data:imageLoad.data},a);const url=savedImage.imageUpdates[0].url;assert.ok(url.startsWith('/api/media/'+a.shop.id+'/'));assert.equal(objects.size,1);
assert.equal((await ok('catalog')).find(x=>x.id===ida).image,url);
const getImage=async(session)=>worker.fetch(new Request(origin+url,{headers:session?{Cookie:session.cookie}:{}}),env);
assert.equal((await getImage()).status,200);
imageLoad=await ok('load',undefined,a);imageLoad.data.products[0].published=false;await ok('save',{version:imageLoad.version,data:imageLoad.data},a);
assert.equal((await getImage()).status,404);assert.equal((await getImage(b)).status,404);assert.equal((await getImage(a)).status,200);
const otherLoad=await ok('load',undefined,b);otherLoad.data.products[0].publicImage=url;assert.equal((await req('save',{version:otherLoad.version,data:otherLoad.data},b)).status,400);
console.log('OK — R2 simulé, migration, publication, confidentialité, isolation.');

// V10.5 : information obligatoire, contrôle serveur et suppression logique.
let noticeLoad=await ok('load',undefined,b);
const product={id:'notice1',name:'Article avec information',type:'Produit',price:750,cost:300,stock:10,published:true,informBuyer:true,buyerNotice:'Disponible sur commande.'};
noticeLoad.data.products.push({...product,buyerNotice:'  '});
assert.equal((await req('save',{version:noticeLoad.version,data:noticeLoad.data},b)).status,400);
noticeLoad.data.products.pop();noticeLoad.data.products.push(product);
await ok('save',{version:noticeLoad.version,data:noticeLoad.data},b);
const noticeId=b.shop.id+'-notice1';
assert.equal((await ok('catalog')).find(x=>x.id===noticeId).buyerNotice,product.buyerNotice);
let ns=await ok('client/state',undefined,c2);
const cartBody={kind:'cart',id:noticeId,qty:1,version:ns.version};
assert.equal((await req('client/update',cartBody,c2)).status,409);
assert.equal((await req('client/update',{...cartBody,acceptedNotice:'Ancien message'},c2)).status,409);
assert.equal((await ok('client/state',undefined,c2)).cart[noticeId],undefined);
await ok('client/update',{...cartBody,acceptedNotice:product.buyerNotice},c2);
ns=await ok('client/state',undefined,c2);assert.equal(ns.cart[noticeId],1);
assert.equal((await req('client/update',{...cartBody,qty:2,version:ns.version},c2)).status,409);
noticeLoad=await ok('load',undefined,b);const preservedSales=JSON.stringify(noticeLoad.data.sales);
const archived=noticeLoad.data.products.find(x=>x.id===product.id);archived.archived=true;
await ok('save',{version:noticeLoad.version,data:noticeLoad.data},b);
assert.equal((await ok('catalog')).some(x=>x.id===noticeId),false);
const afterArchive=await ok('load',undefined,b);assert.equal(afterArchive.data.products.find(x=>x.id===product.id).archived,true);assert.equal(afterArchive.data.products.find(x=>x.id===product.id).published,false);assert.equal(JSON.stringify(afterArchive.data.sales),preservedSales);
assert.equal((await req('client/update',{...cartBody,qty:2,version:ns.version,acceptedNotice:product.buyerNotice},c2)).status,400);
await ok('client/update',{...cartBody,qty:0,version:ns.version},c2);
console.log('OK — V10.5 : information acheteur obligatoire, acceptation exacte, suppression logique et ventes préservées.');

// V10.7 : dépôt groupé atomique et accès réservé au Super Admin.
const seed=(id,shop,lines,status='paid',fulfilment='preparing')=>sql.prepare("INSERT INTO gg_orders(id,checkout,uid,shop,shop_name,lines,total,delivery,status,created,updated,central,fulfilment) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)").run(id,id,'test-client',shop,'Boutique test',JSON.stringify(lines),1000,JSON.stringify({name:'Client test',phone:'0700000000',location:'Diabo',address:'Marché'}),status,Date.now(),Date.now(),1,fulfilment);
const physical=[{name:'Article',qty:2,type:'Produit'}];
seed('deposit-a',a.shop.id,physical);seed('deposit-b',a.shop.id,physical);seed('deposit-c',b.shop.id,physical);seed('deposit-service',a.shop.id,[{type:'Service'}]);
const dp={ids:['deposit-a','deposit-b'],count:3};
assert.equal((await req('admin/central/deposit',dp,a)).status,403);
assert.equal((await req('admin/central/deposit',dp)).status,401);
assert.equal((await req('admin/central',undefined,c2)).status,403);
assert.equal((await req('admin/central/deposit',{...dp,ids:['deposit-a','deposit-c']},admin)).status,409);
assert.equal((await req('admin/central/deposit',{...dp,ids:['deposit-a','deposit-service']},admin)).status,409);
assert.equal((await req('admin/central/deposit',{...dp,ids:['deposit-a','deposit-a']},admin)).status,400);
assert.equal(sql.prepare("SELECT fulfilment FROM gg_orders WHERE id='deposit-a'").get().fulfilment,'preparing');
const dep=await ok('admin/central/deposit',dp,admin);
assert.match(dep.reference,/^DEP-/);
const stored=(await ok('admin/central',undefined,admin)).orders.filter(o=>dp.ids.includes(o.id));
assert.equal(stored.length,2);assert.ok(stored.every(o=>o.fulfilment==='warehouse'&&o.parcel.reference===dep.reference&&o.parcel.count===3));
assert.equal((await req('admin/central/deposit',dp,admin)).status,409);
assert.equal((await req('admin/central/deposit',{ids:['deposit-a','deposit-c'],count:1},admin)).status,409);
assert.equal(sql.prepare("SELECT fulfilment FROM gg_orders WHERE id='deposit-c'").get().fulfilment,'preparing');
const {groupDeposits,labelHTML,depositUrl}=await import('../public/deposit-label.js');
const g=groupDeposits(stored)[0];assert.equal(g.orders.length,2);assert.equal(g.count,3);
const html=labelHTML(g,origin);assert.match(html,/size:100mm 100mm/);assert.match(html,/deposit-a/);assert.match(html,/deposit-b/);assert.match(html,/QR DE SUIVI/);assert.match(html,/<svg/);assert.ok(!depositUrl(origin,g.reference).includes('Client'));
console.log('OK — dépôt groupé, contrôle des droits, refus de doublon, étiquette unique 100 × 100 mm, QR local.');
