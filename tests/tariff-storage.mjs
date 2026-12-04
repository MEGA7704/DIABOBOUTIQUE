import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker from '../public/_worker.js';
import {defaultTariff} from '../public/central.js';
const origin='https://test.example';
const custom=structuredClone(defaultTariff);custom.rows[0][2]=3100;
const updated=structuredClone(defaultTariff);updated.rows[0][2]=3200;
for(const mode of ['no-table','legacy','legacy-with-valid-tariff','legacy-with-empty-tariff','pilot','migration-first']){
 const sql=new DatabaseSync(':memory:');sql.exec(fs.readFileSync(new URL('../migrations/0001_initial.sql',import.meta.url),'utf8'));
 if(mode.startsWith('legacy')){sql.exec("CREATE TABLE gg_central_settings(id INTEGER PRIMARY KEY,wave TEXT NOT NULL,whatsapp TEXT NOT NULL); INSERT INTO gg_central_settings VALUES(1,'wave-test','whatsapp-test')");if(mode!=='legacy'){sql.exec("ALTER TABLE gg_central_settings ADD COLUMN tariff TEXT NOT NULL DEFAULT '{}'");if(mode==='legacy-with-valid-tariff')sql.prepare('UPDATE gg_central_settings SET tariff=?').run(JSON.stringify(custom));}}
 if(mode==='pilot'){sql.exec('CREATE TABLE gg_central_settings(id INTEGER PRIMARY KEY,tariff TEXT NOT NULL)');sql.prepare('INSERT INTO gg_central_settings VALUES(1,?)').run(JSON.stringify(custom));}
 if(mode==='migration-first')sql.exec(fs.readFileSync(new URL('../migrations/0008_shipping_tariffs.sql',import.meta.url),'utf8'));
 const before=mode.startsWith('legacy')||mode==='pilot'?sql.prepare('SELECT * FROM gg_central_settings').all():null;
 for(const role of ['SUPER_ADMIN','CLIENT','ADMIN']){sql.prepare('INSERT INTO gg_users VALUES(?,?,?,?,?,?,0)').run(role,role+'@test.ci','h','s',role,null);sql.prepare('INSERT INTO gg_sessions VALUES(?,?,?,?)').run(role,role,'csrf',Date.now()+100000);}
 const stmt=(s,args=[])=>({bind:(...a)=>stmt(s,a),first:async()=>sql.prepare(s).get(...args)||null,all:async()=>({results:sql.prepare(s).all(...args)}),run:async()=>({meta:{changes:Number(sql.prepare(s).run(...args).changes)}})});
 const env={DB:{prepare:s=>stmt(s)}};
 const req=async (role,body,csrf='csrf')=>{const r=await worker.fetch(new Request(origin+'/api/central/admin/tariff',{method:body===undefined?'GET':'POST',headers:{Origin:origin,Cookie:'gg='+role,'X-CSRF':csrf},body:body===undefined?undefined:JSON.stringify(body)}),env);return {status:r.status,body:await r.json()}};
 assert.equal((await req('CLIENT')).status,403);assert.equal((await req('ADMIN',{tariff:updated})).status,403);
 let r=await req('SUPER_ADMIN');assert.equal(r.status,200,JSON.stringify(r));assert.deepEqual(r.body.tariff,['legacy-with-valid-tariff','pilot'].includes(mode)?custom:defaultTariff);
 assert.equal((await req('SUPER_ADMIN',{tariff:updated},'bad')).status,403);assert.equal((await req('SUPER_ADMIN',{tariff:{}})).status,400);
 r=await req('SUPER_ADMIN',{tariff:updated});assert.equal(r.status,200,JSON.stringify(r));assert.deepEqual((await req('SUPER_ADMIN')).body.tariff,updated);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM gg_shipping_tariffs').get().n,1);
 if(before)assert.deepEqual(sql.prepare('SELECT * FROM gg_central_settings').all(),before);
 sql.close();console.log('OK — tarif lecture/enregistrement, permissions, données préservées : '+mode);
}
