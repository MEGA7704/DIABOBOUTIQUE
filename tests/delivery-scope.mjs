import assert from 'node:assert/strict';
import {scopedDeliveryFee} from '../public/_worker.js';
const c={city:'Diabo',cities:['Bouaké','Abidjan'],districts:['Centre'],methods:[{name:'Car',fee:1500}]};
assert.equal(scopedDeliveryFee(c,10000,{scope:'local',mode:'local',city:'Diabo',district:'Centre'},'Diabo').fee,500);
assert.equal(scopedDeliveryFee(c,10000,{scope:'outside',mode:'shipping',city:'Bouaké',method:'Car'},'Diabo').fee,1500);
assert.equal(scopedDeliveryFee(c,10000,{scope:'outside',mode:'shipping',city:'Diabo',method:'Car'},'Bouaké').fee,1500);
assert.throws(()=>scopedDeliveryFee(c,10000,{scope:'outside',mode:'shipping',city:'Diabo',method:'Car'},'Diabo'));
assert.throws(()=>scopedDeliveryFee(c,10000,{scope:'local',mode:'local',city:'Diabo',district:'Inconnu'},'Diabo'));
assert.throws(()=>scopedDeliveryFee(c,10000,{scope:'outside',mode:'shipping',city:'Daloa',method:'Car'},'Diabo'));
assert.equal(scopedDeliveryFee(c,10000,{mode:'pickup'},'Diabo').fee,0);
console.log('Destinations client : local, hors ville, tarifs fixes et refus de destinations invalides OK');

const {pooledDeliveryFee}=await import('../public/_worker.js');
const other={city:'Diabo',districts:['Nord'],cities:['Botro'],methods:[{name:'Taxi',fee:900}]};
assert.equal(pooledDeliveryFee(other,10000,{scope:'local',mode:'local',city:'Diabo',district:'Centre'},'Diabo',[c,other]).fee,500);
assert.equal(pooledDeliveryFee(other,10000,{scope:'outside',mode:'shipping',city:'Bouaké',method:'Car'},'Diabo',[c,other]).fee,1500);
assert.equal(pooledDeliveryFee(other,10000,{scope:'outside',mode:'shipping',city:'Bouaké',method:'Car'},'Diabo',[c,other]).review,true);
assert.throws(()=>pooledDeliveryFee(other,10000,{scope:'outside',mode:'shipping',city:'Inconnue',method:'Car'},'Diabo',[c,other]));
console.log('Listes cumulées et tarifs de référence vérifiés');
