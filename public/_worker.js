import {canHideClientOrder} from './client-history.js';
import {defaultTariff,validateTariff,centralFees} from "./central.js";
const plans={FREE:[0,5],STANDARD:[2500,30],BUSINESS:[25000,365],ULTIMATE:[250000,null]};
const uuid=()=>crypto.randomUUID(), now=()=>Date.now(), enc=new TextEncoder();
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
async function hash(p,s){const k=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(s),iterations:100000},k,256));}
const json=(x,status=200,headers={})=>Response.json(x,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
const norm=v=>String(v||'').trim().toLocaleLowerCase('fr');
export function localFee(n){return Math.round(n<5?0:n<5000?n*.1:n<25000?n*.05:n<100000?n*.02:n*.015)}
function cleanConfig(b){const city=String(b.city||'').trim().slice(0,150);const list=(v,max)=>{if(!Array.isArray(v)||v.length>max)throw Error('Liste invalide');return [...new Set(v.map(x=>String(x).trim().slice(0,150)).filter(Boolean))]};if(!city)throw Error('Ville obligatoire');const districts=list(b.districts,15),cities=list(b.cities,15).filter(x=>norm(x)!==norm(city));if(!Array.isArray(b.methods)||b.methods.length>15)throw Error('Moyens invalides');const methods=b.methods.map(x=>{const name=String(x.name||'').trim().slice(0,100),fee=x.fee;if(!name||norm(name)==='retrait à la boutique'||!Number.isSafeInteger(fee)||fee<0||fee>10000000)throw Error('Moyen ou tarif invalide');return {name,fee}});if(new Set(methods.map(x=>norm(x.name))).size!==methods.length)throw Error('Moyens en double');const wave=String(b.wave||'').trim(),usdt=String(b.usdt||'').trim();if(wave&&!/^https:\/\/pay\.wave\.com\/m\/[A-Za-z0-9_-]+\/c\/ci\/\?amount=$/.test(wave))throw Error('Lien Wave invalide');if(usdt&&!/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(usdt))throw Error('Adresse TRC20 invalide');const whatsapp=String(b.whatsapp||'').trim().replace(/[\s().-]/g,'').replace(/^\+/,'');if(whatsapp&&!/^[1-9][0-9]{7,14}$/.test(whatsapp))throw Error('Numéro WhatsApp international invalide');return {city,districts,cities,methods,wave,usdt,whatsapp}}
export function deliveryFee(c,n,choice){if(choice?.mode==='pickup')return {mode:'pickup',city:c?.city||'',district:'',method:'Retrait à la boutique',fee:0};if(!c)throw Error('Livraison non configurée : choisissez le retrait.');const city=[c.city,...c.cities].find(x=>norm(x)===norm(choice?.city));if(!city)throw Error('Ville non desservie');if(norm(city)===norm(c.city)){const district=c.districts.find(x=>norm(x)===norm(choice?.district));if(!district||choice.mode!=='local')throw Error('Choisissez un quartier local autorisé');return {mode:'local',city,district,method:'Livraison locale',fee:localFee(n)}}const method=c.methods.find(x=>x.name===choice?.method);if(choice.mode!=='shipping'||!method)throw Error('Choisissez un moyen d’expédition');return {mode:'shipping',city,district:'',method:method.name,fee:method.fee}}
export function scopedDeliveryFee(c,n,choice,home){if(!choice?.scope)return deliveryFee(c,n,choice);if(!norm(home))throw Error('Ville du client non enregistrée');if(choice.scope==='local'){if(choice.mode!=='local'||norm(choice.city)!==norm(home))throw Error('Destination locale invalide');return deliveryFee(c,n,choice)}if(choice.scope!=='outside'||choice.mode!=='shipping'||norm(choice.city)===norm(home))throw Error('Destination hors ville invalide');if(!c)throw Error('Expédition non configurée');const city=[c.city,...c.cities].find(v=>norm(v)===norm(choice.city));const method=c.methods.find(v=>v.name===choice.method);if(!city||!method)throw Error('Ville ou moyen d’expédition non desservi');return {mode:'shipping',city,district:'',method:method.name,fee:method.fee}}
// Lists are pooled across the physical shops in the basket. Never trust client-supplied fees.
export function pooledDeliveryFee(c,n,choice,home,pool){
 if(!choice?.scope)return scopedDeliveryFee(c,n,choice,home);
 const configs=pool.filter(Boolean), city=String(choice.city||'').trim();
 if(!norm(home))throw Error('Ville du client non enregistrée');
 if(choice.scope==='local'){
  if(choice.mode!=='local'||norm(city)!==norm(home))throw Error('Destination locale invalide');
  const district=configs.filter(x=>norm(x.city)===norm(home)).flatMap(x=>x.districts).find(x=>norm(x)===norm(choice.district));
  if(!district)throw Error('Quartier non enregistré');
  return {mode:'local',city:home,district,method:'Livraison locale',fee:localFee(n),review:!c||norm(c.city)!==norm(home)||!c.districts.some(x=>norm(x)===norm(district))};
 }
 if(choice.scope!=='outside'||choice.mode!=='shipping'||norm(city)===norm(home))throw Error('Destination hors ville invalide');
 if(!configs.some(x=>[x.city,...x.cities].some(v=>norm(v)===norm(city))))throw Error('Ville non enregistrée');
 const available=configs.flatMap(x=>x.methods).filter(m=>norm(m.name)===norm(choice.method));
 if(!available.length)throw Error('Moyen d’expédition non enregistré');
 const own=c?.methods.find(m=>norm(m.name)===norm(choice.method));
 const ref=own||available.reduce((a,b)=>a.fee<=b.fee?a:b);
 return {mode:'shipping',city,district:'',method:ref.name,fee:ref.fee,review:!own||![c.city,...c.cities].some(v=>norm(v)===norm(city))};
}
export default {async fetch(r,e){const u=new URL(r.url),p=u.pathname,D=e.DB;const q=(s,...a)=>D.prepare(s).bind(...a),one=(s,...a)=>q(s,...a).first(),all=async(s,...a)=>(await q(s,...a).all()).results;const fail=(m,s=400)=>json({error:m},s);try{
if(!p.startsWith('/api/')){if(p==='/gestion.html'||p==='/gestion'||p==='/gestion/')return Response.redirect(u.origin+'/gestion/dashboard',302);if(p.startsWith('/gestion/'))return e.ASSETS.fetch(new Request(u.origin+'/gestion.html'));return e.ASSETS.fetch(new Request(u.origin+(p.includes('.')?p:'/index.html')));}
if(!D || typeof D.prepare!=='function')return fail('Base D1 non configurée. Contactez le support (DB_BINDING).',503);
const method=r.method; if(method==='POST'&&r.headers.get('Origin')!==u.origin)return fail('Origine refusée',403);
let b={};if(method==='POST'){const t=await r.text();if(t.length>1800000)return fail('Données trop volumineuses',413);b=JSON.parse(t);}
const audit=(a,s)=>q('INSERT INTO gg_audit VALUES(?,?,?,?,?)',uuid(),s?.id||null,s?.shop||null,a,now()).run();
const token=r.headers.get('Cookie')?.match(/(?:^|;\s*)gg=([^;]+)/)?.[1]||'';
const s=token?await one('SELECT u.*,s.csrf FROM gg_sessions s JOIN gg_users u ON u.id=s.uid WHERE s.id=? AND s.expiry>?',token,now()):null;
// R2 privé : les images publiées sont accessibles via la plateforme, les autres au propriétaire.
if(p.startsWith('/api/media/')){
 if(method!=='GET'&&method!=='HEAD')return fail('Méthode non autorisée',405);
 const match=p.match(/^\/api\/media\/([a-zA-Z0-9_-]{1,100})\/([a-f0-9]{64})\.jpg$/);
 if(!match)return fail('Image introuvable',404);
 const owner=s?.role==='ADMIN'&&!s.force&&s.shop===match[1];
 if(!owner&&!await one("SELECT p.id FROM gg_public p JOIN gg_shops sh ON sh.id=p.shop WHERE p.shop=? AND p.image=? AND sh.status='active' AND (sh.expiry IS NULL OR sh.expiry>?) LIMIT 1",match[1],p,now()))return fail('Image introuvable',404);
 if(!e.MEDIA)return fail('Stockage R2 non configuré',503);
 const obj=await e.MEDIA.get('products/'+match[1]+'/'+match[2]+'.jpg');if(!obj)return fail('Image introuvable',404);
 return new Response(method==='HEAD'?null:obj.body,{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'"}});
}
if(p==='/api/login'&&method==='POST'){
const email=String(b.email||'').toLowerCase().trim(),pw=String(b.password||'');if(pw.length>256)return fail('Identifiants invalides');const keys=['ip:'+(r.headers.get('CF-Connecting-IP')||'local'),'email:'+email];for(const k of keys){const l=await one('SELECT * FROM gg_limits WHERE key=?',k);if(l&&l.until>now()&&l.n>=5)return fail('Réessayez dans 15 minutes',429);}
if(email==='mega@services.local'&&e.SUPER_ADMIN_PASSWORD&&!await one('SELECT id FROM gg_users WHERE email=?',email)){const salt=uuid();await q('INSERT OR IGNORE INTO gg_users VALUES(?,?,?,?,?,?,1)',uuid(),email,await hash(e.SUPER_ADMIN_PASSWORD,salt),salt,'SUPER_ADMIN',null).run();}
const user=await one('SELECT * FROM gg_users WHERE email=?',email);if(!user||await hash(pw,user.salt)!==user.hash){for(const k of keys)await q('INSERT INTO gg_limits VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET n=CASE WHEN until<? THEN 1 ELSE n+1 END,until=excluded.until',k,now()+900000,now()).run();return fail('Identifiants invalides',401);}for(const k of keys)await q('DELETE FROM gg_limits WHERE key=?',k).run();const t=uuid()+uuid(),c=uuid();await q('INSERT INTO gg_sessions VALUES(?,?,?,?)',t,user.id,c,now()+86400000).run();await audit('login',user);return json({role:user.role,force:user.force},{valueOf(){return 200}}.valueOf(),{'Set-Cookie':`gg=${t}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=86400`});}
if(p==='/api/register'&&method==='POST'){
const email=String(b.email||'').trim().toLowerCase(),pw=String(b.password||'');
if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||email==='mega@services.local'||email.length>254)return fail('Adresse e-mail invalide ou réservée.');
if(pw.length<10||pw.length>256)return fail('Mot de passe : 10 à 256 caractères.');
if(!['client','shop'].includes(b.type))return fail('Type de compte invalide.');
const client=b.type==='client',shop=client?null:uuid(),salt=uuid(),name=String(b.name||'').trim().slice(0,150);
if(!name)return fail('Nom obligatoire');
if(await one('SELECT id FROM gg_users WHERE email=?',email))return fail('Cette adresse e-mail est déjà utilisée. Connectez-vous ou choisissez une autre adresse.',409);
const statements=[];
if(shop)statements.push(q('INSERT INTO gg_shops (id,name,slug,phone,location,status,plan,expiry) VALUES(?,?,?,?,?,?,?,?)',shop,name,shop,String(b.phone||'').slice(0,40),String(b.location||'').slice(0,150),'active','FREE',now()+432000000),q('INSERT INTO gg_data (shop,version,data) VALUES(?,0,NULL)',shop));
const uid=uuid();statements.push(q('INSERT INTO gg_users (id,email,hash,salt,role,shop,force) VALUES(?,?,?,?,?,?,0)',uid,email,await hash(pw,salt),salt,client?'CLIENT':'ADMIN',shop));
if(client)statements.push(q('INSERT INTO gg_client_state(uid,profile) VALUES(?,?)',uid,JSON.stringify({name,phone:String(b.phone||'').slice(0,40)})));
try{await D.batch(statements);}catch(err){if(/unique constraint failed: gg_users.email/i.test(String(err)))return fail('Cette adresse e-mail est déjà utilisée. Connectez-vous.',409);throw err;}
return json({ok:true},201);}
const publicFees="CASE WHEN p.type='Service' THEN coalesce((SELECT max(0,coalesce(json_extract(j.value,'$.serviceFee'),0)) FROM json_each(d.data,'$.products') j WHERE p.id=p.shop||'-'||json_extract(j.value,'$.id') LIMIT 1),0) ELSE 0 END";
const publicNotice="coalesce((SELECT CASE WHEN json_extract(j.value,'$.informBuyer')=1 THEN json_extract(j.value,'$.buyerNotice') ELSE '' END FROM json_each(d.data,'$.products') j WHERE p.id=p.shop||'-'||json_extract(j.value,'$.id') LIMIT 1),'')";
const publicSelect=`SELECT p.id,p.shop,p.name,p.price+(${publicFees}) AS price,(${publicFees}) AS serviceFee,(${publicNotice}) AS buyerNotice,p.category,p.type,p.description,p.image,p.stock,s.name shop_name,s.location,s.phone FROM gg_public p JOIN gg_shops s ON s.id=p.shop LEFT JOIN gg_data d ON d.shop=p.shop WHERE s.status='active' AND (s.expiry IS NULL OR s.expiry>?)`;
if(p==='/api/catalog'){return json(await all(publicSelect,now()));}
if(p==='/api/recovery/request'&&method==='POST'){
 const email=String(b.email||'').trim().toLowerCase();if(email.length>254||!email.includes('@'))return fail('Adresse e-mail invalide');
 const key='recovery:'+ (r.headers.get('CF-Connecting-IP')||'local');const stamp=now();
 await q('INSERT INTO gg_limits VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET n=CASE WHEN until<=? THEN 1 ELSE n+1 END,until=CASE WHEN until<=? THEN excluded.until ELSE until END',key,stamp+900000,stamp,stamp).run();
 if((await one('SELECT n FROM gg_limits WHERE key=?',key)).n>5)return fail('Réessayez dans 15 minutes',429);
 const user=await one("SELECT id FROM gg_users WHERE email=? AND role IN ('ADMIN','CLIENT')",email);
 if(user)await q("INSERT INTO gg_password_recovery(id,uid,created,status) VALUES(?,?,?,'pending') ON CONFLICT(uid) DO UPDATE SET id=excluded.id,created=excluded.created,status='pending',code_hash=NULL,expiry=NULL,handled=NULL WHERE status IN ('used','rejected') OR (status='issued' AND expiry<=?)",uuid(),user.id,stamp,stamp).run();
 return json({ok:true});}
if(p==='/api/recovery/redeem'&&method==='POST'){
 const email=String(b.email||'').trim().toLowerCase(),code=String(b.code||'').trim().toLowerCase(),pw=b.password;
 if(email.length>254||! /^[a-f0-9]{32}$/.test(code)||typeof pw!=='string'||pw.length<10||pw.length>256)return fail('Code ou mot de passe invalide');
 const digest=hex(await crypto.subtle.digest('SHA-256',enc.encode(code)));
 const x=await one("SELECT a.id,a.uid FROM gg_password_recovery a JOIN gg_users u ON u.id=a.uid WHERE u.email=? AND u.role IN ('ADMIN','CLIENT') AND a.status='issued' AND a.code_hash=? AND a.expiry>?",email,digest,now());if(!x)return fail('Code invalide ou expiré',400);
 const salt=uuid(),h=await hash(pw,salt),guard="EXISTS(SELECT 1 FROM gg_password_recovery WHERE id=? AND status='issued' AND code_hash=? AND expiry>?)",stamp=now();
 const result=await D.batch([q('UPDATE gg_users SET hash=?,salt=?,force=0 WHERE id=? AND '+guard,h,salt,x.uid,x.id,digest,stamp),q('DELETE FROM gg_sessions WHERE uid=? AND '+guard,x.uid,x.id,digest,stamp),q("UPDATE gg_password_recovery SET status='used',code_hash=NULL,expiry=NULL,handled=? WHERE id=? AND status='issued' AND code_hash=? AND expiry>?",stamp,x.id,digest,stamp)]);if(!result[0].meta.changes)return fail('Code déjà utilisé ou expiré');return json({ok:true});}
if(!s)return fail('Connexion requise',401);if(method==='POST'&&r.headers.get('X-CSRF')!==s.csrf)return fail('CSRF invalide',403);
if(p==='/api/me')return json({role:s.role,csrf:s.csrf,force:s.force,shop:s.shop?await one('SELECT * FROM gg_shops WHERE id=?',s.shop):null});
if(p==='/api/logout'&&method==='POST'){await q('DELETE FROM gg_sessions WHERE id=?',token).run();return json({ok:true},200,{'Set-Cookie':'gg=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0'});}
if(p==='/api/password'&&method==='POST'){if(!s.force&&(typeof b.current!=='string'||b.current.length>256||await hash(b.current,s.salt)!==s.hash))return fail('Mot de passe actuel incorrect',403);if(typeof b.password!=='string'||b.password.length<10||b.password.length>256)return fail('10 caractères minimum');const salt=uuid();await D.batch([q('UPDATE gg_users SET hash=?,salt=?,force=0 WHERE id=?',await hash(b.password,salt),salt,s.id),q('DELETE FROM gg_sessions WHERE uid=?',s.id)]);return json({ok:true});}
if(s.force)return fail('Changez votre mot de passe',403);
// Client state and orders. Prices and ownership are checked on the server.
const activeShop = row => row && row.status==='active' && (row.expiry===null || row.expiry>now());
const textVal=(v,max=150)=>typeof v==='string'?v.trim().slice(0,max):'';
const parseState=row=>({version:row.version,profile:JSON.parse(row.profile),delivery:JSON.parse(row.delivery),cart:JSON.parse(row.cart),favorites:JSON.parse(row.favorites)});
// A notification is specific to the current workflow stage and recipient.
function noticeStage(o,recipient){
 if(!['shop','client'].includes(recipient))return null;
 if(o.status==='pending'&&o.forwarded)return recipient==='shop'?'forwarded':null;
 if(o.status==='accepted')return recipient==='client'?(o.declaration?'declared:'+o.declaration.id:'accepted:'+o.updated):null;
 if(o.status!=='paid')return null;
 if(o.payout_at)return recipient==='shop'?'payout':null;
 if(['delivered','shipped','warehouse'].includes(o.fulfilment))return recipient==='client'?o.fulfilment:null;
 return 'paid';
}
const orderView=row=>({central:!!row.central,paid_at:row.paid_at,shop_notice:row.shop_notice,client_notice:row.client_notice,forwarded:row.forwarded,fulfilment:row.fulfilment,parcel:row.parcel?JSON.parse(row.parcel):null,payout_at:row.payout_at,payout_ref:row.payout_ref,id:row.id,checkout:row.checkout,shop_name:row.shop_name,lines:JSON.parse(row.lines),total:row.total,delivery:JSON.parse(row.delivery),status:row.status,created:row.created,updated:row.updated,payment_method:row.payment_method,payment_ref:row.payment_ref,declaration:row.declaration?JSON.parse(row.declaration):null,payment_notice:row.payment_notice||''});
const getClientState=async()=>{await q('INSERT OR IGNORE INTO gg_client_state(uid) VALUES(?)',s.id).run();return parseState(await one('SELECT * FROM gg_client_state WHERE uid=?',s.id));};
const offer=async id=>one(publicSelect+" AND p.id=?",now(),id);
const getConfig=async shop=>{const row=await one('SELECT config FROM gg_delivery_config WHERE shop=?',shop);return row?JSON.parse(row.config):null};
const ensureClientHidden=()=>q('CREATE TABLE IF NOT EXISTS gg_client_hidden_orders (uid TEXT NOT NULL, order_id TEXT NOT NULL, PRIMARY KEY(uid,order_id))').run();
const ensureTariffTable=()=>q('CREATE TABLE IF NOT EXISTS gg_shipping_tariffs (id INTEGER PRIMARY KEY CHECK(id=1), tariff TEXT NOT NULL)').run();
const tariff=async()=>{
 await ensureTariffTable();
 let row=await one('SELECT tariff FROM gg_shipping_tariffs WHERE id=1');
 if(!row){
  const columns=await all('PRAGMA table_info(gg_central_settings)');
  let initial=defaultTariff;
  if(columns.some(c=>c.name==='tariff')){
   const legacy=await one('SELECT tariff FROM gg_central_settings WHERE id=1');
   if(legacy?.tariff){try{initial=validateTariff(JSON.parse(legacy.tariff))}catch{console.warn('DIABO: ancien barème invalide, barème par défaut utilisé; données historiques conservées.')}}
  }
  await q('INSERT INTO gg_shipping_tariffs (id,tariff) VALUES(1,?) ON CONFLICT(id) DO NOTHING',JSON.stringify(initial)).run();
  row=await one('SELECT tariff FROM gg_shipping_tariffs WHERE id=1');
 }
 return validateTariff(JSON.parse(row.tariff));
};
const centralSettings=async()=>await one('SELECT * FROM gg_central_settings WHERE id=1')||{wave:'',whatsapp:''};
const legacyWave=data=>{const wave=String(data?.company?.wavePaymentUrl||'').trim();return /^https:\/\/pay\.wave\.com\/m\/[A-Za-z0-9_-]+\/c\/ci\/\?amount=$/.test(wave)?wave:''};
if(p==='/api/shop/delivery'){if(s.role!=='ADMIN')return fail('Accès boutique uniquement',403);const shop=await one('SELECT * FROM gg_shops WHERE id=?',s.shop);if(method==='GET'){const config=await getConfig(s.shop);if(config)return json(config);const row=await one('SELECT data FROM gg_data WHERE shop=?',s.shop);return json({city:shop.location||'',districts:[],cities:[],methods:[],wave:legacyWave(row?.data?JSON.parse(row.data):null),usdt:''})}if(method!=='POST'||!activeShop(shop))return fail('Accès interdit',403);let config;try{config=cleanConfig(b)}catch(e){return fail(e.message)}await q('INSERT INTO gg_delivery_config(shop,config) VALUES(?,?) ON CONFLICT(shop) DO UPDATE SET config=excluded.config',s.shop,JSON.stringify(config)).run();await audit('delivery settings',s);return json({ok:true})}
if(p==='/api/client/delivery-options'&&method==='GET'){if(s.role!=='CLIENT')return fail('Accès client uniquement',403);const state=await getClientState(),out={};for(const id of Object.keys(state.cart)){const x=await offer(id);if(x&&!Object.hasOwn(out,x.shop))out[x.shop]=await getConfig(x.shop)}return json(out)}
if(p.startsWith('/api/client/')){
 if(s.role!=='CLIENT')return fail('Accès client uniquement',403);
 const state=await getClientState();
 if(p==='/api/client/state'&&method==='GET')return json({...state,email:s.email});
 if(p==='/api/client/orders'&&method==='GET'){await ensureClientHidden();return json(await Promise.all((await all('SELECT o.*, h.order_id AS hidden_order_id FROM gg_orders o LEFT JOIN gg_client_hidden_orders h ON h.order_id=o.id AND h.uid=o.uid WHERE o.uid=? ORDER BY o.created DESC',s.id)).map(async row=>({...orderView(row),history_hidden:!!(row.client_history_hidden||row.hidden_order_id),...(row.central&&row.status==='pending'?{delivery:{...JSON.parse(row.delivery),payment:{wave:'',usdt:''}}}:{}),whatsapp:(row.status==='paid'||(row.status==='accepted'&&!!row.declaration))?(row.central?(await centralSettings()).whatsapp:(await getConfig(row.shop))?.whatsapp)||'':''}))));
 }
 if(method!=='POST')return fail('Méthode interdite',405);
 if(p==='/api/client/orders/hide'){
  await ensureClientHidden();
  const order=await one('SELECT * FROM gg_orders WHERE id=? AND uid=?',textVal(b.id,100),s.id);
  if(!order)return fail('Commande introuvable',404);
  if(!canHideClientOrder(order))return fail('Seules les commandes refusées ou terminées peuvent être retirées.',409);
  await q("INSERT OR IGNORE INTO gg_client_hidden_orders(uid,order_id) SELECT uid,id FROM gg_orders WHERE id=? AND uid=? AND (status='rejected' OR (status='paid' AND (COALESCE(central,0)=0 OR fulfilment='delivered')))",order.id,s.id).run();
  return json({ok:true});
 }
 if(p==='/api/client/orders/declare'){
  const order=await one('SELECT * FROM gg_orders WHERE id=? AND uid=?',textVal(b.id,100),s.id);if(!order)return fail('Commande introuvable',404);
  if(order.status!=='accepted'||order.declaration)return fail('Commande non validée ou règlement déjà déclaré',409);
  const methodPay=textVal(b.method,40),reference=textVal(b.reference,150),payment=JSON.parse(order.delivery).payment||{};
  if(order.central&&(methodPay!=='Wave'||!payment.wave))return fail('Paiement Wave central uniquement');
  if(!reference||!['Wave','USDT TRC20','Espèces','Autre'].includes(methodPay)||methodPay==='Wave'&&!payment.wave||methodPay==='USDT TRC20'&&!payment.usdt||b.amount!==order.total)return fail('Mode, référence et montant exact requis');
  if(!activeShop(await one('SELECT * FROM gg_shops WHERE id=?',order.shop)))return fail('Boutique indisponible',409);
  const declaration=JSON.stringify({id:uuid(),method:methodPay,reference,amount:order.total,created:now()});
  const result=await q("UPDATE gg_orders SET declaration=?,payment_notice=NULL,updated=? WHERE id=? AND uid=? AND status='accepted' AND declaration IS NULL",declaration,now(),order.id,s.id).run();if(!result.meta.changes)return fail('Commande modifiée',409);await audit('payment declared '+order.id,s);return json({ok:true});
 }
 if(!Number.isSafeInteger(b.version)||b.version!==state.version)return fail('Votre espace a changé. Actualisez la page.',409);
 if(p==='/api/client/update'){
  let {profile,delivery,cart,favorites}=state;
  if(b.kind==='profile'){profile={name:textVal(b.name),phone:textVal(b.phone,40)};if(!profile.name)return fail('Nom obligatoire');}
  else if(b.kind==='delivery'){delivery={name:textVal(b.name),phone:textVal(b.phone,40),location:textVal(b.location),address:textVal(b.address,500)};if(Object.values(delivery).some(x=>!x))return fail('Complétez les coordonnées de livraison');}
  else if(b.kind==='cart'){const id=textVal(b.id,200),qty=b.qty;if(!id||!Number.isSafeInteger(qty)||qty<0||qty>999)return fail('Quantité invalide');if(qty){const x=await offer(id);if(!x||(x.type==='Produit'&&qty>x.stock))return fail('Article indisponible ou stock insuffisant');if(qty>(cart[id]||0)&&x.buyerNotice&&b.acceptedNotice!==x.buyerNotice)return fail('Veuillez lire et accepter l’information de la boutique avant l’ajout au panier.',409);if(!Object.hasOwn(cart,id)&&Object.keys(cart).length>=50)return fail('50 références maximum par panier');cart={...cart,[id]:qty};}else{delete cart[id];}}
  else if(b.kind==='favorite-remove'){favorites=favorites.filter(x=>x!==textVal(b.id,200));}
  else if(b.kind==='favorite'){const id=textVal(b.id,200);if(favorites.includes(id))favorites=favorites.filter(x=>x!==id);else{if(!await offer(id))return fail('Article indisponible');if(favorites.length>=200)return fail('200 favoris maximum');favorites.push(id);}}
  else return fail('Action inconnue');
  const result=await q('UPDATE gg_client_state SET profile=?,delivery=?,cart=?,favorites=?,version=version+1 WHERE uid=? AND version=?',JSON.stringify(profile),JSON.stringify(delivery),JSON.stringify(cart),JSON.stringify(favorites),s.id,state.version).run();if(!result.meta.changes)return fail('Conflit de synchronisation',409);return json({ok:true});
 }
 if(p==='/api/client/checkout'||p==='/api/client/quote'){
  const {delivery,cart}=state;const recipient=b.recipient?{name:textVal(b.recipient.name),phone:textVal(b.recipient.phone,40)}:{name:delivery.name,phone:delivery.phone};if(!recipient.name||!recipient.phone)return fail('Renseignez le destinataire et le téléphone');
  const entries=Object.entries(cart);if(!entries.length)return fail('Panier vide');const groups=new Map();
  for(const [id,qty] of entries){const x=await offer(id);if(!x||!Number.isSafeInteger(qty)||qty<1||(x.type==='Produit'&&qty>x.stock))return fail('Un article est indisponible. Vérifiez le panier.');if(b.prices?.[id]!==x.price)return fail('Un prix a changé. Actualisez votre panier.',409);const g=groups.get(x.shop)||{shop:x.shop,name:x.shop_name,lines:[],total:0};g.lines.push({id:x.id,name:x.name,type:x.type,qty,price:x.price,serviceFee:x.serviceFee||0});g.total+=qty*x.price;if(!Number.isSafeInteger(g.total))return fail('Montant invalide');groups.set(x.shop,g);}
  const configsByShop=new Map(await Promise.all([...groups.values()].map(async g=>[g.shop,await getConfig(g.shop)])));const pool=[...groups.values()].filter(g=>g.lines.some(l=>l.type==='Produit')).map(g=>configsByShop.get(g.shop));
  for(const g of groups.values()){const config=configsByShop.get(g.shop);let shipping;try{shipping=g.lines.every(l=>l.type==='Service')?{mode:'service',city:'',district:'',method:'Prestation de service',fee:0}:pooledDeliveryFee(config,g.lines.filter(l=>l.type==='Produit').reduce((n,l)=>n+l.qty*l.price,0),b.choices?.[g.shop],delivery.location,pool)}catch(e){return fail(g.name+' : '+e.message)}if(shipping.mode==='pickup')shipping={...shipping,method:'Retrait à l’entrepôt DIABO BOUTIQUE',city:'Diabo'};g.subtotal=g.total;g.total+=shipping.fee;const address=shipping.mode==='service'?'Sans livraison':shipping.mode==='pickup'?'Entrepôt DIABO BOUTIQUE, Diabo':textVal(b.recipient?b.choices?.[g.shop]?.address:delivery.address,500);if(!address)return fail(g.name+' : précisez l’adresse de livraison');g.delivery={...recipient,location:shipping.city,address,shipping,subtotal:g.subtotal,payment:{wave:'',usdt:''}};}
  try{centralFees([...groups.values()],await tariff(),localFee)}catch(err){return fail(err.message)}
  if(p==='/api/client/checkout'&&[...groups.values()].some(g=>b.totals?.[g.shop]!==g.total))return fail('Frais ou total modifiés. Recalculez votre panier.',409);
  if(p==='/api/client/quote')return json([...groups.values()].map(g=>({shop:g.shop,subtotal:g.subtotal,fee:g.delivery.shipping.fee,review:!!g.delivery.shipping.review,total:g.total})));
  const checkout=uuid(),stamp=now(), guard='EXISTS(SELECT 1 FROM gg_client_state WHERE uid=? AND version=?)';
  const statements=[...groups.values()].map(g=>q(`INSERT INTO gg_orders(id,checkout,uid,shop,shop_name,lines,total,delivery,status,created,updated,central) SELECT ?,?,?,?,?,?,?,?,'pending',?,?,1 WHERE ${guard}`,uuid(),checkout,s.id,g.shop,g.name,JSON.stringify(g.lines),g.total,JSON.stringify(g.delivery),stamp,stamp,s.id,state.version));
  statements.push(q("UPDATE gg_client_state SET cart='{}',version=version+1 WHERE uid=? AND version=?",s.id,state.version));
  const results=await D.batch(statements);if(!results.at(-1).meta.changes)return fail('Panier déjà modifié ou commandé',409);return json({checkout,orders:groups.size},201);
 }
 return fail('Route client inconnue',404);
}
if(p.startsWith('/api/admin/central')&&s.role!=='SUPER_ADMIN')return fail('Accès réservé au Super Admin',403);
if(p.startsWith('/api/shop/orders')||p==='/api/admin/central/pay'){
 const centralPay=p==='/api/admin/central/pay';
 if(centralPay?s.role!=='SUPER_ADMIN':s.role!=='ADMIN')return fail('Accès boutique uniquement',403);
 if(p==='/api/shop/orders'&&method==='GET')return json((await all('SELECT * FROM gg_orders WHERE shop=? AND (central=0 OR forwarded IS NOT NULL) ORDER BY created DESC',s.shop)).map(orderView));
 if(method!=='POST')return fail('Méthode interdite',405);
 const target=centralPay?await one('SELECT shop FROM gg_orders WHERE id=? AND central=1',textVal(b.id,100)):null;const shopId=centralPay?target?.shop:s.shop;if(!shopId)return fail('Commande introuvable',404);
 const shopRow=await one('SELECT * FROM gg_shops WHERE id=?',shopId);if(!activeShop(shopRow))return fail('Abonnement expiré ou compte suspendu',403);
 const order=await one('SELECT * FROM gg_orders WHERE id=? AND shop=?',textVal(b.id,100),shopId);if(!order)return fail('Commande introuvable',404);
 if(order.central&&!centralPay&&(!order.forwarded||p!=='/api/shop/orders/status'||order.status!=='pending'))return fail('Action réservée à l’administration centrale',403);
 if(p==='/api/shop/orders/payment-reject'){
  if(order.status!=='accepted'||!order.declaration)return fail('Aucun règlement à vérifier',409);
  const reason=textVal(b.reason,500);if(!reason)return fail('Motif obligatoire');
  const result=await q("UPDATE gg_orders SET declaration=NULL,payment_notice=?,updated=? WHERE id=? AND shop=? AND status='accepted' AND declaration=?",reason,now(),order.id,shopId,order.declaration).run();if(!result.meta.changes)return fail('Commande modifiée',409);await audit('payment rejected '+order.id,s);return json({ok:true});
 }
 if(p==='/api/shop/orders/status'){
  if(order.declaration||!['accepted','rejected'].includes(b.status)||!['pending','accepted'].includes(order.status)||(b.status==='accepted'&&order.status!=='pending'))return fail('Transition non autorisée',409);
  const result=await q('UPDATE gg_orders SET status=?,updated=? WHERE id=? AND shop=? AND status=? AND declaration IS NULL',b.status,now(),order.id,shopId,order.status).run();if(!result.meta.changes)return fail('Commande modifiée',409);await audit('order '+b.status+' '+order.id,s);return json({ok:true});
 }
 if(p==='/api/shop/orders/pay'||centralPay){
  if(order.status!=='accepted')return fail('Validez d’abord la commande ; un paiement ne peut être enregistré qu’une fois.',409);
  if(!order.declaration)return fail('Le client doit déclarer son paiement avant toute confirmation.',409);
  const methodPay=textVal(b.method,40),ref=textVal(b.reference,150);if(!['Espèces','Wave','Orange Money','MTN Money','Moov Money','Virement','Autre','USDT TRC20'].includes(methodPay)||!ref||b.amount!==order.total)return fail('Mode, référence unique et montant exact requis');
  const d=JSON.parse(order.declaration);if(!d.id||!d.reference||d.amount!==order.total||b.declarationId!==d.id||methodPay!==d.method||ref!==d.reference)return fail('La référence, le mode et le montant doivent correspondre exactement à la déclaration du client. Actualisez la commande.',409);
  const row=await one('SELECT * FROM gg_data WHERE shop=?',shopId);if(!row?.data)return fail('Catalogue interne introuvable');const data=JSON.parse(row.data),lines=JSON.parse(order.lines),delivery=JSON.parse(order.delivery),saleLines=[];
  for(const line of lines){const pid=line.id.slice(shopId.length+1);const item=data.products.find(x=>x.id===pid);if(!line.id.startsWith(shopId+'-')||!item||item.type!==line.type||!Number.isSafeInteger(item.cost)||item.cost<0)return fail('Article interne indisponible ou modifié : '+line.name);if(item.type==='Produit'){if(!Number.isSafeInteger(item.stock)||item.stock<line.qty)return fail('Stock insuffisant : '+line.name);const before=item.stock;item.stock-=line.qty;data.stockMovements??=[];data.stockMovements.push({id:uuid(),date:new Date().toISOString().slice(0,10),productId:pid,product:item.name,previous:before,newStock:item.stock,reason:'Commande '+order.id});}const serviceFee=line.type==='Service'&&Number.isSafeInteger(line.serviceFee)?Math.max(0,Math.min(line.price,line.serviceFee)):0;saleLines.push({productId:pid,name:line.name,type:line.type,qty:line.qty,price:line.price,serviceFee,cost:item.type==='Service'&&Number.isFinite(item.marginRate)?Math.round((line.price-serviceFee)*(1-item.marginRate/100)):item.cost});}
  if(!order.central&&delivery.shipping?.fee>0)saleLines.push({productId:'delivery-fee',name:'Frais de livraison / expédition',type:'Service',qty:1,price:delivery.shipping.fee,cost:delivery.shipping.fee,category:'Livraison / expédition'});
  const merchantTotal=order.central?order.total-(delivery.shipping?.fee||0):order.total;
  if(saleLines.reduce((a,x)=>a+x.price*x.qty,0)!==merchantTotal)return fail('Total incohérent');
  const clientId='web-'+order.uid;data.clients??=[];if(!data.clients.some(x=>x.id===clientId)){data.counter.client=(Number(data.counter.client)||0)+1;data.clients.push({id:clientId,code:'CL-'+String(data.counter.client).padStart(5,'0'),name:delivery.name,phone:delivery.phone,address:delivery.location+' — '+delivery.address,type:'Particulier',email:''});}
  if(data.sales.some(x=>x.id===order.id))return fail('Vente déjà enregistrée',409);const date=new Date().toISOString().slice(0,10);data.counter.sale=(Number(data.counter.sale)||0)+1;const number='FAC-'+date.slice(0,4)+'-'+String(data.counter.sale).padStart(5,'0');data.sales.push({id:order.id,number,date,clientId,dueDate:'',lines:saleLines,discount:0,total:merchantTotal,payments:!order.central&&order.total?[{id:uuid(),date,amount:order.total,method:methodPay}]:[],note:(order.central?'Encaissement central — reversement attendu ':'Commande en ligne ')+order.id+' · Réf. '+ref,onlineOrder:true});data.audit??=[];data.audit.push({id:uuid(),date:new Date().toISOString(),action:order.central?'Commande encaissée par DIABO BOUTIQUE':'Commande encaissée',detail:number});
  const payload=JSON.stringify(data);if(payload.length>1700000)return fail('Capacité de stockage atteinte',413);
  const settle=uuid(),guard='EXISTS(SELECT 1 FROM gg_orders WHERE id=? AND shop=? AND settlement=?)';
  const statements=[q("UPDATE gg_orders SET status='paid',payment_method=?,payment_ref=?,settlement=?,updated=? WHERE id=? AND shop=? AND status='accepted' AND declaration IS ? AND EXISTS(SELECT 1 FROM gg_data WHERE shop=? AND version=?) AND EXISTS(SELECT 1 FROM gg_shops WHERE id=? AND status='active' AND (expiry IS NULL OR expiry>?))",methodPay,ref,settle,now(),order.id,shopId,order.declaration,shopId,row.version,shopId,now()),q('UPDATE gg_data SET data=?,version=version+1 WHERE shop=? AND version=? AND '+guard,payload,shopId,row.version,order.id,shopId,settle)];
  for(const line of saleLines.filter(x=>x.type==='Produit'))statements.push(q('UPDATE gg_public SET stock=? WHERE id=? AND shop=? AND '+guard,data.products.find(x=>x.id===line.productId).stock,shopId+'-'+line.productId,shopId,order.id,shopId,settle));
  statements.push(q('INSERT INTO gg_audit(id,uid,shop,action,created) SELECT ?,?,?,?,? WHERE '+guard,uuid(),s.id,shopId,'order paid '+order.id,now(),order.id,shopId,settle));
  if(order.central)statements.push(q("UPDATE gg_orders SET fulfilment=?,paid_at=? WHERE id=? AND settlement=?",lines.some(l=>l.type==='Produit')?'preparing':'service_pending',now(),order.id,settle));
  const results=await D.batch(statements);if(!results[0].meta.changes)return fail('Commande ou stock modifié. Actualisez et réessayez.',409);return json({ok:true,number});
 }
 return fail('Route commande inconnue',404);
}

if(s.role==='SUPER_ADMIN'){
if(p.startsWith('/api/admin/central')){
 const settings=await centralSettings();
 if(p==='/api/admin/central/tariff'){if(method==='GET')return json({tariff:await tariff()});if(method!=='POST')return fail('Méthode interdite',405);let t;try{t=validateTariff(b.tariff)}catch(err){return fail(err.message)}await ensureTariffTable();await q('INSERT INTO gg_shipping_tariffs (id,tariff) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET tariff=excluded.tariff',JSON.stringify(t)).run();return json({ok:true});}
 if(p==='/api/admin/central'&&method==='GET'){
  const rows=await all('SELECT o.*,g.phone shop_phone,g.location shop_location FROM gg_orders o LEFT JOIN gg_shops g ON g.id=o.shop ORDER BY o.created DESC');
  return json({settings,shops:await all('SELECT id,name FROM gg_shops ORDER BY name'),orders:await Promise.all(rows.map(async o=>({...orderView(o),notice_stages:{shop:noticeStage(orderView(o),'shop'),client:noticeStage(orderView(o),'client')},shop:o.shop,shop_phone:(await getConfig(o.shop))?.whatsapp||o.shop_phone,shop_location:o.shop_location}))),expenses:await all('SELECT * FROM gg_central_expenses ORDER BY created DESC')});
 }
 if(method!=='POST')return fail('Méthode interdite',405);
 if(p==='/api/admin/central/settings'){
  const wave=textVal(b.wave,500),whatsapp=String(b.whatsapp||'').replace(/\D/g,'');
  if(!/^https:\/\/pay\.wave\.com\/m\/[A-Za-z0-9_-]+\/c\/ci\/\?amount=$/.test(wave)||!/^225[0-9]{10}$/.test(whatsapp))return fail('Lien Wave marchand et WhatsApp ivoirien (225 + 10 chiffres) requis');
  await q('INSERT INTO gg_central_settings(id,wave,whatsapp) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET wave=excluded.wave,whatsapp=excluded.whatsapp',wave,whatsapp).run();return json({ok:true});
 }
 if(p==='/api/admin/central/expense'){
  const amount=b.amount,label=textVal(b.label),reference=textVal(b.reference);if(!Number.isSafeInteger(amount)||amount<=0||!label||!reference)return fail('Montant, libellé et référence requis');
  await q('INSERT INTO gg_central_expenses VALUES(?,?,?,?,?)',uuid(),label,amount,reference,now()).run();return json({ok:true});
 }
 if(p==='/api/admin/central/deposit'){
  const ids=b.ids,count=b.count;
  if(!Array.isArray(ids)||!ids.length||ids.length>40||ids.some(id=>typeof id!=='string'||!id||id.length>100)||new Set(ids).size!==ids.length||!Number.isSafeInteger(count)||count<1||count>100)return fail('Sélection ou nombre de colis invalide');
  const selected=JSON.stringify(ids);
  const rows=await all("SELECT id,shop,lines,status,fulfilment FROM gg_orders WHERE central=1 AND id IN (SELECT value FROM json_each(?))",selected);
  if(rows.length!==ids.length||rows.some(o=>o.shop!==rows[0].shop||o.status!=='paid'||o.fulfilment!=='preparing'||!JSON.parse(o.lines).some(l=>l.type==='Produit')))return fail('Sélectionnez uniquement les commandes physiques payées et à préparer de la même boutique.',409);
  const received=now(),reference='DEP-'+uuid();
  const parcel=JSON.stringify({reference,count,received,note:textVal(b.note,500),by:s.id});
  const result=await q("WITH eligible AS MATERIALIZED (SELECT id FROM gg_orders WHERE central=1 AND shop=? AND status='paid' AND fulfilment='preparing' AND id IN (SELECT value FROM json_each(?))) UPDATE gg_orders SET fulfilment='warehouse',parcel=?,updated=? WHERE id IN (SELECT id FROM eligible) AND (SELECT COUNT(*) FROM eligible)=?",rows[0].shop,selected,parcel,received,ids.length).run();
  if(result.meta.changes!==ids.length)return fail('Une commande a changé. Actualisez la liste.',409);
  await audit('central deposit '+reference,s);return json({ok:true,reference});
 }
 const o=await one('SELECT * FROM gg_orders WHERE id=? AND central=1',textVal(b.id,100));if(!o)return fail('Commande centrale introuvable',404);
 if(p==='/api/admin/central/notice'){
  const recipient=b.recipient,channel=b.channel,stage=noticeStage(orderView(o),recipient);
  if(!stage||stage!==b.stage||!['whatsapp','sms'].includes(channel))return fail('Notification indisponible ou étape modifiée',409);
  const column=recipient==='shop'?'shop_notice':'client_notice';
  let previous;try{previous=JSON.parse(o[column]||'null')}catch{}
  if(previous?.stage===stage)return fail('Notification déjà confirmée',409);
  const record=JSON.stringify({stage,channel,at:now(),by:s.id});
  const r=await q(`UPDATE gg_orders SET ${column}=? WHERE id=? AND updated=? AND ${column} IS ?`,record,o.id,o.updated,o[column]).run();
  if(!r.meta.changes)return fail('Commande modifiée, actualisez la page',409);
  await audit('central notice '+recipient+' '+stage+' '+o.id,s);return json({ok:true});
 }
 let result;
 if(p==='/api/admin/central/forward'){
  if(!settings.wave)return fail('Configurez le compte Wave central avant transmission');
  const delivery=JSON.parse(o.delivery);delivery.payment={wave:settings.wave,usdt:''};
  result=await q("UPDATE gg_orders SET forwarded=?,delivery=?,updated=? WHERE id=? AND status='pending' AND forwarded IS NULL",now(),JSON.stringify(delivery),now(),o.id).run();
 }else if(p==='/api/admin/central/reject'){
  result=await q("UPDATE gg_orders SET status='rejected',updated=? WHERE id=? AND status IN ('pending','accepted') AND declaration IS NULL",now(),o.id).run();
 }else if(p==='/api/admin/central/payment-reject'){
  const reason=textVal(b.reason,500);if(!reason)return fail('Motif obligatoire');result=await q("UPDATE gg_orders SET declaration=NULL,payment_notice=?,updated=? WHERE id=? AND status='accepted' AND declaration IS NOT NULL",reason,now(),o.id).run();
 }else if(p==='/api/admin/central/parcel'){
  const count=b.count;if(!Number.isSafeInteger(count)||count<1||count>100)return fail('Nombre de colis invalide');
  result=await q("UPDATE gg_orders SET fulfilment='warehouse',parcel=?,updated=? WHERE id=? AND status='paid' AND fulfilment='preparing'",JSON.stringify({count,received:now(),note:textVal(b.note,500),by:s.id}),now(),o.id).run();
 }else if(p==='/api/admin/central/fulfil'){
  const next={warehouse:JSON.parse(o.delivery).shipping?.mode==='pickup'?'delivered':'shipped',shipped:'delivered',service_pending:'delivered'}[o.fulfilment];if(!next)return fail('Transition interdite',409);
  result=await q("UPDATE gg_orders SET fulfilment=?,updated=? WHERE id=? AND status='paid' AND fulfilment=?",next,now(),o.id,o.fulfilment).run();
 }else if(p==='/api/admin/central/payout'){
  const ref=textVal(b.reference);const amount=o.total-(JSON.parse(o.delivery).shipping?.fee||0);if(!ref||o.status!=='paid'||o.fulfilment!=='delivered'||o.payout_at||b.amount!==amount)return fail('Reversement non autorisé ou montant incorrect',409);
  const row=await one('SELECT * FROM gg_data WHERE shop=?',o.shop);if(!row?.data)return fail('Comptabilité boutique indisponible');const data=JSON.parse(row.data),sale=data.sales.find(x=>x.id===o.id);if(!sale||sale.total!==amount||sale.payments.length)return fail('Vente boutique incohérente',409);
  const stamp=now();sale.payments=amount?[{id:uuid(),date:new Date(stamp).toISOString().slice(0,10),amount,method:'Wave'}]:[];
  const results=await D.batch([q("UPDATE gg_orders SET payout_ref=?,payout_at=?,updated=? WHERE id=? AND payout_at IS NULL AND fulfilment='delivered' AND EXISTS(SELECT 1 FROM gg_data WHERE shop=? AND version=?)",ref,stamp,stamp,o.id,o.shop,row.version),q('UPDATE gg_data SET data=?,version=version+1 WHERE shop=? AND version=? AND EXISTS(SELECT 1 FROM gg_orders WHERE id=? AND payout_ref=?)',JSON.stringify(data),o.shop,row.version,o.id,ref)]);result=results[0];
 }else return fail('Action inconnue',404);
 if(!result.meta.changes)return fail('Transition impossible ou opération déjà effectuée',409);await audit('central '+p.split('/').at(-1)+' '+o.id,s);return json({ok:true});
}
if(p==='/api/admin/recovery'&&method==='GET')return json(await all("SELECT a.id,a.created,a.status,a.expiry,a.handled,u.email,u.role,g.name shop_name,g.phone shop_phone FROM gg_password_recovery a JOIN gg_users u ON u.id=a.uid LEFT JOIN gg_shops g ON g.id=u.shop WHERE u.role IN ('ADMIN','CLIENT') ORDER BY a.created DESC"));
if(p==='/api/admin/recovery/issue'&&method==='POST'){
 const code=uuid().replaceAll('-',''),digest=hex(await crypto.subtle.digest('SHA-256',enc.encode(code))),stamp=now();
 const result=await q("UPDATE gg_password_recovery SET status='issued',code_hash=?,expiry=?,handled=? WHERE id=? AND status IN ('pending','issued') AND uid IN (SELECT id FROM gg_users WHERE role IN ('ADMIN','CLIENT'))",digest,stamp+1800000,stamp,b.id).run();if(!result.meta.changes)return fail('Demande indisponible',409);await audit('recovery code issued',s);return json({code,expiry:stamp+1800000});}
if(p==='/api/admin/recovery/reject'&&method==='POST'){const result=await q("UPDATE gg_password_recovery SET status='rejected',code_hash=NULL,expiry=NULL,handled=? WHERE id=? AND status IN ('pending','issued')",now(),b.id).run();if(!result.meta.changes)return fail('Demande indisponible',409);await audit('recovery rejected',s);return json({ok:true});}
if(p==='/api/admin')return json({shops:await all("SELECT g.*, (SELECT email FROM gg_users WHERE shop=g.id AND role='ADMIN' LIMIT 1) email FROM gg_shops g ORDER BY g.name"),requests:await all('SELECT * FROM gg_requests ORDER BY created DESC'),audit:await all('SELECT * FROM gg_audit ORDER BY created DESC LIMIT 100')});
if(p.startsWith('/api/admin/')&&method==='POST'){
const log=(action,shop)=>q('INSERT INTO gg_audit VALUES(?,?,?,?,?)',uuid(),s.id,shop,action,now());
if(p==='/api/admin/approve'||p==='/api/admin/reject'){const x=await one("SELECT * FROM gg_requests WHERE id=? AND status='pending'",b.id);if(!x)return fail('Demande introuvable',404);if(!Object.hasOwn(plans,x.plan)||x.plan==='FREE')return fail('Plan invalide');const approve=p.endsWith('/approve'),days=plans[x.plan][1],stamp=now();const statements=[];if(approve)statements.push(q("UPDATE gg_shops SET plan=?,expiry=? WHERE id=? AND EXISTS(SELECT 1 FROM gg_requests WHERE id=? AND status='pending')",x.plan,days?stamp+days*86400000:null,x.shop,x.id));statements.push(q("UPDATE gg_requests SET status=? WHERE id=? AND status='pending'",approve?'approved':'rejected',x.id));await D.batch(statements);await log(approve?'subscription approved':'subscription rejected',x.shop).run();return json({ok:true});}
const shop=await one('SELECT * FROM gg_shops WHERE id=?',b.shop);if(!shop)return fail('Boutique introuvable',404);
if(p==='/api/admin/status'){if(!['active','suspended','archived'].includes(b.status))return fail('Statut invalide');await D.batch([q('UPDATE gg_shops SET status=? WHERE id=?',b.status,shop.id),...(b.status==='active'?[]:[q('DELETE FROM gg_sessions WHERE uid IN (SELECT id FROM gg_users WHERE shop=?)',shop.id)]),log('status:'+b.status,shop.id)]);return json({ok:true});}
if(p==='/api/admin/plan'){if(!Object.hasOwn(plans,b.plan))return fail('Plan invalide');const days=plans[b.plan][1];await D.batch([q('UPDATE gg_shops SET plan=?,expiry=? WHERE id=?',b.plan,days?now()+days*86400000:null,shop.id),log('plan:'+b.plan,shop.id)]);return json({ok:true});}
if(p==='/api/admin/extend'){if(shop.expiry===null||!Number.isSafeInteger(b.days)||b.days<1||b.days>3650)return fail('Durée invalide ou plan illimité');await D.batch([q('UPDATE gg_shops SET expiry=max(expiry,?)+? WHERE id=?',now(),b.days*86400000,shop.id),log('extend:'+b.days,shop.id)]);return json({ok:true});}
if(p==='/api/admin/edit'){const name=textVal(b.name),phone=textVal(b.phone,40),location=textVal(b.location);if(!name)return fail('Nom obligatoire');await D.batch([q('UPDATE gg_shops SET name=?,phone=?,location=? WHERE id=?',name,phone,location,shop.id),log('edit shop',shop.id)]);return json({ok:true});}
if(p==='/api/admin/revoke'){await D.batch([q('DELETE FROM gg_sessions WHERE uid IN (SELECT id FROM gg_users WHERE shop=?)',shop.id),log('sessions revoked',shop.id)]);return json({ok:true});}
}}
if(s.role!=='ADMIN')return fail('Accès interdit',403);const shop=await one('SELECT * FROM gg_shops WHERE id=?',s.shop);if(!shop)return fail('Boutique introuvable',404);
if(p==='/api/subscribe'&&method==='POST'){if(!plans[b.plan]||b.plan==='FREE'||!String(b.reference||'').trim())return fail('Référence et plan requis');await q('INSERT INTO gg_requests VALUES(?,?,?,?,?,?)',uuid(),s.shop,b.plan,String(b.reference).trim(),'pending',now()).run();return json({ok:true});}
const mergePublic=async data=>{if(!data)return data;const rows=await all('SELECT id,description,image FROM gg_public WHERE shop=?',s.shop);const byId=new Map(rows.map(r=>[r.id,r]));for(const item of data.products||[]){if(typeof item.published!=='boolean'){const row=byId.get(s.shop+'-'+item.id);item.published=!!row;item.publicDescription=row?.description||'';item.publicImage=row?.image||'';}}return data;};
if(p==='/api/load'){const x=await one('SELECT * FROM gg_data WHERE shop=?',s.shop);return json({data:await mergePublic(x.data?JSON.parse(x.data):null),version:x.version,csrf:s.csrf,shop:shop.name,wave:(await getConfig(s.shop))?.wave??legacyWave(x.data?JSON.parse(x.data):null)});}
if(shop.status!=='active'||(shop.expiry!==null&&shop.expiry<=now()))return fail('Abonnement expiré ou compte suspendu',403);
if(p==='/api/save'&&method==='POST'){const x=b.data;if(!x||!x.company||!x.counter||!['clients','products','sales','expenses'].every(k=>Array.isArray(x[k])))return fail('Données invalides');for(const item of [...x.clients,...x.products,...x.sales,...x.expenses])if(!/^[a-zA-Z0-9_-]{1,100}$/.test(item.id||''))return fail('Identifiant invalide');if(!Number.isSafeInteger(b.version)||b.version<0)return fail('Version invalide');const previous=await one('SELECT data,version FROM gg_data WHERE shop=?',s.shop);if(!previous||previous.version!==b.version)return fail('Conflit de synchronisation',409);const priorData=previous.data?JSON.parse(previous.data):{};const incomingProductIds=new Set(x.products.map(item=>item.id));if(b.restore!==true&&(priorData.products||[]).some(item=>!incomingProductIds.has(item.id)))return fail('Catalogue incomplet : aucun article enregistré ne sera supprimé. Rechargez la boutique puis réessayez.',409);const priorSales=priorData.sales||[];const knownImages=new Set((priorData.products||[]).map(item=>item.publicImage).filter(v=>typeof v==='string'&&v.startsWith('/api/media/'+s.shop+'/')));const paidOrders=await all("SELECT id FROM gg_orders WHERE shop=? AND status='paid'",s.shop);for(const order of paidOrders){const old=priorSales.find(v=>v.id===order.id),updated=x.sales.find(v=>v.id===order.id);if(!old||!updated||JSON.stringify(old)!==JSON.stringify(updated))return fail('Une vente issue d’une commande payée ne peut pas être modifiée ou supprimée.',409);}for(const sale of x.sales)if(sale.onlineOrder&&!paidOrders.some(o=>o.id===sale.id))return fail('Vente de commande non autorisée',403);await mergePublic(x);const seen=new Set();for(const key of ['serviceCategories','serviceBillingModes'])if(x[key]!==undefined&&(!Array.isArray(x[key])||x[key].length>1000||x[key].some(v=>typeof v!=='string'||!v.trim()||v.length>160)))return fail('Liste personnalisée invalide');for(const item of x.products){if(item.archived!==undefined&&typeof item.archived!=='boolean')return fail('Statut article invalide');if(item.archived)item.published=false;if(item.informBuyer!==undefined&&typeof item.informBuyer!=='boolean')return fail('Option d’information invalide');if(item.buyerNotice!==undefined&&(typeof item.buyerNotice!=='string'||item.buyerNotice.length>2000))return fail('Information acheteur invalide');if(item.informBuyer&&(!item.buyerNotice||!item.buyerNotice.trim()))return fail('Information acheteur obligatoire');if(item.informBuyer)item.buyerNotice=item.buyerNotice.trim();else if(item.buyerNotice!==undefined)item.buyerNotice='';for(const k of ['marginRate','generalRate'])if(item[k]!=null&&(item.type!=='Service'||typeof item[k]!=='number'||!Number.isFinite(item[k])||item[k]<0||item[k]>100))return fail('Pourcentage invalide');if(item.type==='Service'&&['Sur devis','Au pourcentage'].includes(item.billingMode)&&item.marginRate!==undefined&&item.published)return fail('Tarification variable : publication indisponible');if(item.billingMode!==undefined&&(typeof item.billingMode!=='string'||item.billingMode.length>160||(item.type!=='Service'&&item.billingMode!=='')))return fail('Mode de facturation invalide');if(item.type==='Service'&&item.category!==undefined&&(typeof item.category!=='string'||item.category.length>160))return fail('Catégorie de service invalide');if(item.serviceFee!==undefined&&(!Number.isSafeInteger(item.serviceFee)||item.serviceFee<0||!Number.isSafeInteger(item.price+item.serviceFee)||(item.type!=='Service'&&item.serviceFee!==0)))return fail('Frais de service invalides');if(seen.has(item.id))return fail('Article dupliqué');seen.add(item.id);if(!['Produit','Service'].includes(item.type)||typeof item.name!=='string'||!item.name.trim()||item.name.length>160||!Number.isSafeInteger(item.price)||item.price<0||!Number.isSafeInteger(item.stock)||item.stock<0)return fail('Article invalide');const image=item.publicImage||'';const managed=/^\/api\/media\/([a-zA-Z0-9_-]{1,100})\/([a-f0-9]{64})\.jpg$/.exec(image);if(typeof image!=='string'||(image&&!managed&&!/^https:\/\/[^\s]+$/i.test(image)&&!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(image))||image.length>110000||managed&&managed[1]!==s.shop)return fail('Image invalide ou trop volumineuse');if(typeof (item.publicDescription||'')!=='string'||(item.publicDescription||'').length>4000)return fail('Description invalide');}const imageUpdates=[];const checkedKeys=new Set();for(const item of x.products){const source=item.publicImage||'';if(source.startsWith('data:image/jpeg;base64,')){if(!e.MEDIA)return fail('Stockage R2 non configuré : ajoutez la liaison MEDIA.',503);let bytes;try{bytes=Uint8Array.from(atob(source.split(',')[1]),c=>c.charCodeAt(0));}catch{return fail('Image JPEG invalide');}if(bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)return fail('Image JPEG invalide');const digest=hex(await crypto.subtle.digest('SHA-256',bytes));const key='products/'+s.shop+'/'+digest+'.jpg';if(!checkedKeys.has(key)){if(!await e.MEDIA.head(key))await e.MEDIA.put(key,bytes,{httpMetadata:{contentType:'image/jpeg'}});checkedKeys.add(key);}item.publicImage='/api/media/'+s.shop+'/'+digest+'.jpg';imageUpdates.push({id:item.id,url:item.publicImage});}else if(source.startsWith('/api/media/')&&!knownImages.has(source)){if(!e.MEDIA)return fail('Stockage R2 non configuré',503);const key='products/'+source.slice('/api/media/'.length);if(!checkedKeys.has(key)){if(!await e.MEDIA.head(key))return fail('Image R2 introuvable. Réimportez la photo.');checkedKeys.add(key);}}}const payload=JSON.stringify(x);if(payload.length>1700000)return fail('Capacité technique de stockage de la boutique atteinte. Contactez le support pour augmenter la capacité.',413);const guard='EXISTS (SELECT 1 FROM gg_data WHERE shop=? AND version=?)';const results=await D.batch([q(`DELETE FROM gg_public WHERE shop=? AND id NOT IN (SELECT ?||'-'||json_extract(value,'$.id') FROM json_each(?,'$.products') WHERE json_extract(value,'$.published')=1) AND ${guard}`,s.shop,s.shop,payload,s.shop,b.version),q(`INSERT INTO gg_public(id,shop,name,price,category,type,description,image,stock) SELECT ?||'-'||json_extract(value,'$.id'),?,json_extract(value,'$.name'),json_extract(value,'$.price'),coalesce(json_extract(value,'$.category'),''),json_extract(value,'$.type'),coalesce(json_extract(value,'$.publicDescription'),''),coalesce(json_extract(value,'$.publicImage'),''),json_extract(value,'$.stock') FROM json_each(?,'$.products') WHERE json_extract(value,'$.published')=1 AND ${guard} ON CONFLICT(id) DO UPDATE SET name=excluded.name,price=excluded.price,category=excluded.category,type=excluded.type,description=excluded.description,image=excluded.image,stock=excluded.stock WHERE gg_public.shop=excluded.shop AND (gg_public.name IS NOT excluded.name OR gg_public.price IS NOT excluded.price OR gg_public.category IS NOT excluded.category OR gg_public.type IS NOT excluded.type OR gg_public.description IS NOT excluded.description OR gg_public.image IS NOT excluded.image OR gg_public.stock IS NOT excluded.stock)`,s.shop,s.shop,payload,s.shop,b.version),q('UPDATE gg_data SET data=?,version=version+1 WHERE shop=? AND version=?',payload,s.shop,b.version)]);if(!results[2].meta.changes)return fail('Conflit de synchronisation',409);try{await audit('save',s)}catch(err){console.error('Audit save',String(err))}return json({version:b.version+1,imageUpdates});}
if(p==='/api/publish'&&method==='POST')return fail('Utilisez Produits & services dans la nouvelle version.',409);
return fail('Route inconnue',404);
}catch(err){const detail=String(err?.message||err);const code=uuid().slice(0,8);console.error('DIABO API',code,p,detail.replace(/[\r\n]/g,' ').slice(0,500));if(/no such table|no such column|has no column named|has .* columns but/i.test(detail))return fail('Base D1 non initialisée ou schéma incompatible. Appliquez les migrations SQL (DB_SCHEMA). Référence : '+code,503);if(/unique constraint/i.test(detail))return fail('Cette référence existe déjà.',409);if(err instanceof SyntaxError)return fail('Requête invalide.',400);return fail('Erreur serveur. Contactez le support avec la référence '+code+'.',500);}}};
