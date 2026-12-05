import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import worker from '../public/_worker.js';
const source=fs.readFileSync(new URL('../public/gestion.html',import.meta.url),'utf8');
const lines=source.split('\n');
const hidden={value:'previous-product'};
const fields=new Proxy({id:hidden},{get:(o,k)=>o[k]??(o[k]={value:'',checked:false})});
const form={elements:fields,reset(){/* hidden inputs retain their assigned value */}};
const context=vm.createContext({db:{counter:{product:1},products:[{id:'previous-product',code:'PRD-00006',name:'Original'},{id:'archived',code:'PRD-00009',archived:true}]},document:{getElementById:k=>k==='productForm'?form:{}},photoEpoch:0,photoTask:null,productPhoto:'',id:()=>crypto.randomUUID(),setupServiceFields(){},syncServiceFee(){},syncBuyerNotice(){},previewProductPhoto(){},openDialog(){},dbNotify(){}});
vm.runInContext(lines.filter(l=>l.startsWith('let editingProductId=')||l.startsWith('function newProductIdentity(')||l.startsWith('function openProduct(')).join('\n'),context);
vm.runInContext("openProduct('previous-product');openProduct();",context);
assert.equal(hidden.value,'');assert.equal(vm.runInContext('editingProductId',context),null);
assert.equal(vm.runInContext('newProductIdentity().code',context),'PRD-00010');
const submit=lines.find(l=>l.startsWith("document.getElementById('productForm').onsubmit="));
assert.ok(submit.includes('editingProductId===null?null:'));assert.ok(submit.includes('db.products.push(p)'));
const sql=new DatabaseSync(':memory:');
for(const name of fs.readdirSync(new URL('../migrations/',import.meta.url)).filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync(new URL('../migrations/'+name,import.meta.url),'utf8'));
const stmt=(s,args=[])=>({bind:(...a)=>stmt(s,a),first:async()=>sql.prepare(s).get(...args)||null,all:async()=>({results:sql.prepare(s).all(...args)}),run:async()=>({meta:{changes:Number(sql.prepare(s).run(...args).changes)}})});
const DB={prepare:s=>stmt(s),batch:async ss=>{sql.exec('BEGIN');try{const results=[];for(const st of ss)results.push(await st.run());sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}}};
const origin='https://test.example';let cookie,csrf;
async function req(path,body){const headers={Origin:origin};if(cookie){headers.Cookie=cookie;headers['X-CSRF']=csrf||''}if(body!==undefined)headers['Content-Type']='application/json';const r=await worker.fetch(new Request(origin+'/api/'+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)}),{DB});if(r.headers.get('Set-Cookie'))cookie=r.headers.get('Set-Cookie').split(';')[0];return {status:r.status,body:await r.json()}}
async function ok(path,body){const r=await req(path,body);assert.ok(r.status<300,JSON.stringify(r));return r.body}
await ok('register',{email:'catalog@test.ci',password:'Motdepasse123',name:'Catalogue',phone:'0700000000',location:'Diabo',type:'shop'});
await ok('login',{email:'catalog@test.ci',password:'Motdepasse123'});csrf=(await ok('me')).csrf;
let {data,version}=await ok('load');data={company:{name:'Catalogue'},counter:{product:0},products:[],clients:[],sales:[],expenses:[]};
for(let n=1;n<=250;n++){data.products.push({id:'p'+n,code:'PRD-'+String(n).padStart(5,'0'),name:'Article '+n,type:'Produit',price:500+n,stock:n,published:true});({version}=await ok('save',{version,data}));const loaded=await ok('load');assert.equal(loaded.data.products.length,n);assert.equal(loaded.data.products[0].name,'Article 1');data=loaded.data;}
assert.equal((await ok('catalog')).length,250);
assert.equal((await req('save',{version,data:{...data,products:data.products.slice(1)}})).status,409);
assert.equal((await req('save',{version,data:{...data,products:[...data.products,data.products[0]]}})).status,400);
data.products[0].name='Article modifié';({version}=await ok('save',{version,data}));assert.equal((await ok('load')).data.products.length,250);
data.products[0].archived=true;data.products[0].published=false;({version}=await ok('save',{version,data}));assert.equal((await ok('load')).data.products.length,250);assert.equal((await ok('catalog')).length,249);
console.log('OK — 250 créations successives, rechargements, références uniques, modification, archivage, protection des omissions et doublons.');
