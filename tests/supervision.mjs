import assert from 'node:assert/strict';import {groupOrders,statusLabel} from '../public/supervision.js';
const base={checkout:'abc',created:Date.UTC(2026,11,4),central_status:'transmitted'};
const [g]=groupOrders([{...base,id:'a',total:500,status:'accepted'},{...base,id:'b',total:300,status:'rejected'}]);assert.equal(g.total,800);assert.equal(g.rows.length,2);assert.equal(g.status,'mixed');assert.equal(g.reference,'CMD-2026-ABC');assert.equal(statusLabel('paid'),'Payée');console.log('Supervision : regroupement, total, référence et statuts OK');
