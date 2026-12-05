// Central orders remain active until the delivery or service is completed.
export const isCompletedClientOrder=o=>o.status==='paid'&&(!o.central||o.fulfilment==='delivered');
export const canHideClientOrder=o=>o.status==='rejected'||isCompletedClientOrder(o);
export const selectClientOrders=(orders,history)=>orders.filter(o=>!o.history_hidden&&(history?isCompletedClientOrder(o):!isCompletedClientOrder(o)));
