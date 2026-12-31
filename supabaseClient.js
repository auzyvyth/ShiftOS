import fx from './fixtures.js';
export const SUPABASE_URL='https://example.invalid'; export const SUPABASE_ANON_KEY='';
const ok=(data)=>Promise.resolve({data,error:null,count:0});
const chain=(data,one)=>{const p=new Proxy(function(){},{get(_,k){if(k==='then')return (a,b)=>ok(data).then(a,b);if(k==='maybeSingle'||k==='single')return ()=>chain(one!==undefined?one:null);return ()=>p;}});return p;};
const client={
  from:(t)=>chain(t==='new_car_colours'?fx.colours:[]),
  rpc:(n,a)=>n==='get_new_car_listing_info'?chain([fx.info],fx.info):n==='get_new_car_variants_batch'?chain(a.p_listing_ids.map((id)=>({listing_id:id,variants:fx.variants}))):chain(null),
  auth:{getSession:()=>ok({session:null}),getUser:()=>ok({user:null}),refreshSession:()=>ok({}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},
  channel:()=>{const c={on:()=>c,subscribe:()=>c,send(){},unsubscribe(){},track(){}};return c;},removeChannel(){},
};
export const supabase=client, publicClient=client;
