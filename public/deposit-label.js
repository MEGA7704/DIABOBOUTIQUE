import {qrSvg} from './qr-local.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const depositRef=o=>o.parcel?.reference||('DEP-'+o.id);
export function groupDeposits(orders){
 const groups=new Map();
 for(const o of orders.filter(o=>o.parcel)){const ref=depositRef(o);if(!groups.has(ref))groups.set(ref,[]);groups.get(ref).push(o)}
 return [...groups].map(([reference,orders])=>({reference,orders,count:orders[0].parcel.count,received:orders[0].parcel.received}));
}
export function depositUrl(origin,ref){return origin+'/superadmin/entrepot?depot='+encodeURIComponent(ref)}
export function depositDetails(g){return g.orders.map(o=>{const d=o.delivery||{},s=d.shipping||{};return '<article><b>Commande '+esc(o.id)+'</b><div>'+esc(d.name)+' · '+esc(d.phone)+'</div><div>'+esc([s.city||d.location,s.district,d.address,s.method].filter(Boolean).join(' · '))+'</div><div>Articles : '+o.lines.filter(l=>l.type==='Produit').map(l=>esc(l.qty)+' × '+esc(l.name)).join(' ; ')+'</div></article>'}).join('')}
export function labelHTML(g,origin){
 const o=g.orders[0],qr=qrSvg(depositUrl(origin,g.reference));
 return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Étiquette de dépôt</title><style>
 @page{size:100mm 100mm;margin:0}*{box-sizing:border-box}body{margin:0;font:9pt Arial,sans-serif;color:#111;background:#eee}#label{width:100mm;height:100mm;padding:3mm;border:1px solid #222;background:white;display:flex;flex-direction:column;overflow:hidden;overflow-wrap:anywhere}header{text-align:center;border-bottom:1px solid;padding-bottom:1mm}header img{height:9mm;max-width:65mm;object-fit:contain}h1{font-size:12pt;margin:0}p{margin:1mm 0}.meta{font-size:8pt;border-bottom:1px solid;padding:1mm 0}.details{flex:1;min-height:0;overflow:hidden;font-size:8pt;line-height:1.15}.details article{padding:1mm 0;border-bottom:1px dotted #777}.bottom{display:flex;align-items:center;gap:2mm;border-top:1px solid;padding-top:1mm;font-size:8pt}.qr{width:28mm;flex:none}.qr svg{display:block;width:100%;height:auto}#controls{padding:12px;max-width:100mm}button{padding:8px;cursor:pointer}@media print{body{background:white}#controls{display:none}#label{margin:0;break-inside:avoid}}
 </style></head><body><section id="label"><header><img src="${esc(origin)}/assets/logo-horizontal.png" alt="DIABO BOUTIQUE"><h1>DIABO BOUTIQUE — DÉPÔT</h1></header><div class="meta"><b>${esc(g.reference)}</b><p>Boutique : ${esc(o.shop_name)} · ${esc(o.shop_phone)}</p><p>Déposé : ${esc(new Date(g.received).toLocaleString('fr-FR',{timeZone:'Africa/Abidjan'}))} · ${g.count} colis · ${g.orders.length} commande(s)</p></div><div class="details" id="details">${depositDetails(g)}</div><footer class="bottom"><div class="qr">${qr}</div><div><b>QR DE SUIVI</b><p>Scanner pour consulter le dépôt après connexion Super Admin.</p><span id="extra"></span></div></footer></section><div id="controls"><button id="print">Imprimer l’étiquette 10 × 10 cm</button><p id="warning" role="status"></p><p>Choisir le papier 100 × 100 mm, échelle 100 %, sans marges ni en-têtes.</p></div></body></html>`;
}
export function printDeposit(g){
 const w=window.open('','_blank');if(!w)return alert('Autorisez les fenêtres contextuelles pour imprimer.');
 w.document.open();w.document.write(labelHTML(g,location.origin));w.document.close();
 const fit=()=>{const d=w.document.querySelector('#details'),msg=w.document.querySelector('#warning');for(let size=8;size>=6&&d.scrollHeight>d.clientHeight;size-=.5)d.style.fontSize=size+'pt';
 if(d.scrollHeight>d.clientHeight){d.innerHTML='<b>Commandes incluses : '+g.orders.length+'</b><p>Liste complète, clients, adresses et articles disponibles via le QR sécurisé.</p>'+g.orders.map(o=>'<div>'+esc(o.id)+'</div>').join('');if(d.scrollHeight>d.clientHeight)d.innerHTML='<b>'+g.orders.length+' commandes regroupées</b><p>Consultez toutes les références et coordonnées via le QR sécurisé.</p>';msg.textContent='Le contenu intégral dépasse le format 10 × 10 cm. L’étiquette abrégée renvoie au détail complet sécurisé.';w.document.querySelector('#extra').textContent='Détails complets dans le QR.';}
 };fit();w.document.querySelector('#print').onclick=()=>{fit();w.print()};
}
