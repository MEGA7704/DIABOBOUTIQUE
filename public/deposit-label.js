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
function invoiceRows(g){
 return g.orders.map((o,i)=>{const d=o.delivery||{},s=d.shipping||{},lines=o.lines.filter(l=>l.type==='Produit');
 return `<tr class="order-info"><td colspan="3"><strong>COMMANDE ${i+1} · ${esc(o.id)}</strong><div><b>Destinataire :</b> ${esc(d.name)} · ${esc(d.phone)}</div><div><b>Destination :</b> ${esc([s.city||d.location,s.district,d.address,s.method].filter(Boolean).join(' · '))}</div></td></tr>${lines.map(l=>`<tr><td>${esc(l.name)}</td><td class="qty">${esc(l.qty)}</td><td class="kind">Produit</td></tr>`).join('')}`}).join('');
}
const labelStyle=`
 @page{size:100mm 150mm;margin:0}*{box-sizing:border-box}body{margin:0;background:#edf1f5;color:#152337;font:9pt Arial,sans-serif}#label{width:100mm;height:150mm;padding:4mm;background:white;display:flex;flex-direction:column;overflow:hidden;overflow-wrap:anywhere;border:1px solid #b8c4d1}header{text-align:center;padding:0 0 2mm;border-bottom:2px solid #142844}header img{height:11mm;max-width:70mm;object-fit:contain}h1{margin:1mm 0 0;font-size:14pt;letter-spacing:.3px}header small{font-size:7pt;letter-spacing:1px;color:#4a596c}p{margin:1mm 0}.ref{padding:2mm 0;border-bottom:1px solid #b8c4d1;font-size:8pt}.ref strong{display:block;font-size:9pt}.meta{display:grid;grid-template-columns:1fr 1fr;gap:2mm;padding:2mm 0;font-size:8pt}.meta b{display:block;font-size:7pt;text-transform:uppercase;color:#46586b;margin-bottom:1mm}.totals{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid #32445a;text-align:center;margin:0 0 2mm}.totals div{padding:1.5mm;border-right:1px solid #a7b3c1}.totals div:last-child{border:0}.totals strong{display:block;font-size:13pt}.totals small{font-size:7pt;text-transform:uppercase}.details{flex:1;min-height:0;overflow:hidden;font-size:8.5pt;line-height:1.22}table{width:100%;border-collapse:collapse;table-layout:fixed}th{font-size:7.5pt;text-align:left;background:#e8edf3;border:1px solid #a7b3c1;padding:1.3mm}td{border:1px solid #c6d0dc;padding:1mm;vertical-align:top}.qty{text-align:center;width:12mm}.kind{width:17mm;text-align:center}.order-info td{background:#f4f6f9;padding:1.5mm}.order-info strong{display:block;margin-bottom:.7mm;font-size:.92em}.order-info div{margin:.4mm 0}.bottom{display:flex;align-items:center;gap:3mm;border-top:2px solid #142844;padding-top:2mm;font-size:8pt}.qr{width:28mm;flex:none}.qr svg{display:block;width:100%;height:auto}.bottom small{display:block;margin-top:1mm;color:#46586b;font-size:7pt}#controls{padding:12px;max-width:100mm}button{padding:8px;cursor:pointer}@media print{body{background:white}#controls{display:none}#label{margin:0;border:0;break-inside:avoid}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
 `;
export function labelHTML(g,origin){
 const o=g.orders[0],qr=qrSvg(depositUrl(origin,g.reference)),units=g.orders.reduce((n,o)=>n+o.lines.filter(l=>l.type==='Produit').reduce((a,l)=>a+Number(l.qty||0),0),0);
 return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Bordereau de dépôt</title><style>${labelStyle}</style></head><body><section id="label"><header><img src="${esc(origin)}/assets/logo-horizontal.png" alt="DIABO BOUTIQUE"><h1>BORDEREAU DE DÉPÔT</h1><small>ENTREPÔT · DOCUMENT LOGISTIQUE</small></header><div class="ref">Référence du dépôt<strong>${esc(g.reference)}</strong></div><div class="meta"><div><b>Boutique déposante</b>${esc(o.shop_name)}<br>${esc(o.shop_phone)}</div><div><b>Date et heure de réception</b>${esc(new Date(g.received).toLocaleString('fr-FR',{timeZone:'Africa/Abidjan'}))}</div></div><div class="totals"><div><strong>${g.count}</strong><small>Colis reçus</small></div><div><strong>${g.orders.length}</strong><small>Commandes</small></div><div><strong>${units}</strong><small>Unités</small></div></div><div class="details" id="details"><table aria-label="Articles déposés"><thead><tr><th>Désignation</th><th class="qty">Qté</th><th class="kind">Type</th></tr></thead><tbody>${invoiceRows(g)}</tbody></table></div><footer class="bottom"><div class="qr">${qr}</div><div><b>QR DE SUIVI</b><p>Scanner pour consulter le dépôt après connexion Super Admin.</p><span id="extra"></span><small>Document logistique — ne vaut pas facture de vente.</small></div></footer></section><div id="controls"><button id="print">Imprimer le bordereau 10 × 15 cm</button><p id="warning" role="status"></p><p>Choisir le papier 100 × 150 mm (portrait), échelle 100 %, sans marges ni en-têtes.</p></div></body></html>`;
}
export function printDeposit(g){
 const w=window.open('','_blank');if(!w)return alert('Autorisez les fenêtres contextuelles pour imprimer.');
 w.document.open();w.document.write(labelHTML(g,location.origin));w.document.close();
 const fit=()=>{const d=w.document.querySelector('#details'),msg=w.document.querySelector('#warning');for(let size=8.5;size>=6&&d.scrollHeight>d.clientHeight;size-=.5)d.style.fontSize=size+'pt';
 if(d.scrollHeight>d.clientHeight){d.innerHTML='<b>Commandes incluses : '+g.orders.length+'</b><p>Liste complète, clients, adresses et articles disponibles via le QR sécurisé.</p>'+g.orders.map(o=>'<div>'+esc(o.id)+'</div>').join('');if(d.scrollHeight>d.clientHeight)d.innerHTML='<b>'+g.orders.length+' commandes regroupées</b><p>Consultez toutes les références et coordonnées via le QR sécurisé.</p>';msg.textContent='Le contenu intégral dépasse le format 10 × 15 cm. Le bordereau abrégé renvoie au détail complet sécurisé.';w.document.querySelector('#extra').textContent='Détails complets dans le QR.';}
 };fit();w.document.querySelector('#print').onclick=()=>{fit();w.print()};
}

/** Un bordereau par destinataire/commande, jamais par dépôt multi-clients. */
export function canPrintDelivery(o){return !!(o?.central&&o.status==='paid'&&o.parcel&&['warehouse','shipped','delivered'].includes(o.fulfilment)&&o.lines?.some(l=>l.type==='Produit'))}
export function deliveryHTML(o,origin,issued=Date.now()){
 if(!canPrintDelivery(o))throw Error('Bordereau disponible après réception des articles à l’entrepôt.');
 const d=o.delivery||{},s=d.shipping||{},lines=o.lines.filter(l=>l.type==='Produit'),units=lines.reduce((n,l)=>n+Number(l.qty||0),0),reference='BL-'+o.id;
 const state={warehouse:'Reçue à l’entrepôt',shipped:'En cours de livraison',delivered:'Livrée / terminée'}[o.fulfilment];
 const qr=qrSvg(depositUrl(origin,depositRef(o)));
 return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Bordereau de livraison</title><style>${labelStyle}
 .delivery-ref{font-size:7.5pt}.delivery-ref strong{font-size:8.5pt}.recipient{border:1px solid #a7b3c1;padding:2mm;margin:0 0 2mm;font-size:8pt}.recipient b{display:block;color:#142844;font-size:8pt;margin-bottom:1mm}.recipient p{margin:.6mm 0}.signatures{display:grid;grid-template-columns:1fr 1fr;gap:2mm;border-top:1px solid #a7b3c1;padding:2mm 0;font-size:7.5pt}.signatures div{border:1px solid #a7b3c1;padding:1.5mm;min-height:15mm}.signatures small{display:block;color:#46586b}.delivery-status{padding:1mm 0;font-size:8pt}.bottom .qr{width:22mm}.meta{font-size:7.5pt;padding:1.5mm 0}.totals{grid-template-columns:1fr 1fr}.delivery-ref p{margin:.6mm 0}
 </style></head><body><section id="label"><header><img src="${esc(origin)}/assets/logo-horizontal.png" alt="DIABO BOUTIQUE"><h1>BORDEREAU DE LIVRAISON</h1><small>ENTREPÔT · REMISE DES ARTICLES</small></header>
 <div class="ref delivery-ref"><strong>${esc(reference)}</strong><p>Commande : ${esc(o.id)}</p><p>Dépôt : ${esc(depositRef(o))}</p></div>
 <div class="meta"><div><b>Boutique expéditrice</b>${esc(o.shop_name)}<br>${esc(o.shop_phone)}</div><div><b>Date d’édition</b>${esc(new Date(issued).toLocaleString('fr-FR',{timeZone:'Africa/Abidjan'}))}</div></div>
 <div class="recipient"><b>DESTINATAIRE</b><p>${esc(d.name)} · ${esc(d.phone)}</p><p>${esc([s.city||d.location,s.district,d.address].filter(Boolean).join(' · '))}</p><p>Mode : ${esc(s.method||(s.mode==='pickup'?'Retrait':'Non renseigné'))}</p></div>
 <div class="totals"><div><strong>${lines.length}</strong><small>Références articles</small></div><div><strong>${units}</strong><small>Unités</small></div></div>
 <div class="delivery-status"><b>Statut enregistré :</b> ${esc(state)}</div>
 <div class="details" id="details"><table aria-label="Articles à remettre"><thead><tr><th>Désignation</th><th class="qty">Qté</th></tr></thead><tbody>${lines.map(l=>`<tr><td>${esc(l.name)}</td><td class="qty">${esc(l.qty)}</td></tr>`).join('')}</tbody></table></div>
 <div class="signatures"><div><b>Remis par</b><small>Nom et signature</small></div><div><b>Reçu par</b><small>Nom, date et signature</small></div></div>
 <footer class="bottom"><div class="qr">${qr}</div><div><b>QR DE SUIVI</b><p>Consulter le dépôt associé après connexion Super Admin.</p><span id="extra"></span><small>Document logistique — ne vaut pas facture de vente ni preuve de remise sans signature.</small></div></footer></section>
 <div id="controls"><button id="print">Imprimer le bordereau de livraison 10 × 15 cm</button><p id="warning" role="status"></p><p>Papier 100 × 150 mm (portrait), échelle 100 %, sans marges ni en-têtes.</p></div></body></html>`;
}
export function printDelivery(o){
 if(!canPrintDelivery(o))return alert('Bordereau disponible après réception des articles à l’entrepôt.');
 const w=window.open('','_blank');if(!w)return alert('Autorisez les fenêtres contextuelles pour imprimer.');
 w.document.open();w.document.write(deliveryHTML(o,location.origin));w.document.close();
 const fit=()=>{const d=w.document.querySelector('#details'),msg=w.document.querySelector('#warning');
 for(let size=8.5;size>=6&&d.scrollHeight>d.clientHeight;size-=.5)d.style.fontSize=size+'pt';
 if(d.scrollHeight>d.clientHeight){d.innerHTML='<b>Liste abrégée</b><p>Consulter la commande complète dans le dépôt associé via le QR sécurisé.</p>';msg.textContent='Les articles dépassent le format 10 × 15 cm. Le détail complet reste disponible via le QR.';w.document.querySelector('#extra').textContent='Liste complète des articles dans le QR.';}
 };
 fit();w.document.querySelector('#print').onclick=()=>{fit();w.print()};
}
