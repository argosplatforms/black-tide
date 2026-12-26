// The card that comes up when the crosshair rests on another captain: who he is, what he has done, what he sails and what he wears
const CSS=`#pcd{position:fixed;left:calc(50% + 96px);top:50%;transform:translate(14px,-50%);width:292px;z-index:7;pointer-events:none;opacity:0;transition:opacity .16s,transform .2s;font-family:"IM Fell English",Georgia,serif;color:#f3e7cd}
#pcd.on{opacity:1;transform:translate(0,-50%)}#pcd .in{background:linear-gradient(#1b1510f2,#120d09f2);border:1px solid #8a6a35;box-shadow:0 0 0 3px #120d09,0 0 0 4px #5b4424,0 14px 34px #000a;padding:12px 14px 11px}
#pcd h3{margin:0;font:400 23px/1.05 "IM Fell English SC",Georgia,serif;color:#ffe3a6;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#pcd .sub{font-size:14px;color:#cbb892;margin:2px 0 9px}
#pcd .nums{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:9px}#pcd .nums div{background:#0008;padding:5px 4px 6px;text-align:center}#pcd .nums b{display:block;font:400 20px/1 "IM Fell English SC",Georgia,serif;color:#ffd37a}#pcd .nums span{font-size:12px;color:#c9b68f}
#pcd .rw{display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px}#pcd .rw .i{width:44px;height:44px;background:#0007;border:1px solid #4a3920;display:grid;place-items:center;overflow:hidden}#pcd .rw .i img,#pcd .rw .i canvas{width:100%;height:100%;object-fit:contain}
#pcd .rw .s{width:82px;height:58px;position:relative}#pcd .rw .s.cur{border-color:#ffd37a}#pcd .rw .s em{position:absolute;left:0;right:0;bottom:0;font:12px/1.25 "IM Fell English",Georgia,serif;background:#000a;text-align:center;color:#eadcb9}
#pcd .ks{display:flex;flex-direction:column;gap:4px;border-top:1px solid #4a3920;padding-top:8px;font-size:15px}#pcd .ks b{display:inline-block;min-width:22px;text-align:center;margin-right:8px;background:#e9d9b4;color:#1c140b;font:400 14px/20px "IM Fell English SC",Georgia,serif}#pcd .ks i{color:#a99773}
@media (max-width:900px){#pcd{left:auto;right:12px;top:42%}}`;
const el=(c,t,p)=>{const d=document.createElement('div');if(c)d.className=c;if(t!=null)d.textContent=t;p?.append(d);return d};
export class PCard{constructor(host){const s=document.createElement('style');s.textContent=CSS;document.head.append(s);this.e=el();this.e.id='pcd';host.append(this.e);this.k=''}
  get on(){return this.e.classList.contains('on')}
  hide(){this.e.classList.remove('on')}
  /** d: {name,sub,nums:[[value,label]],ships:[{img,name,cur}],gear:[{img,name}],keys:[[key,label,done]]}. img is ready-made markup from the game's own icon makers */
  show(d){const k=JSON.stringify([d.name,d.sub,d.nums,d.ships.map(s=>[s.name,s.cur,!!s.img]),d.gear.map(g=>[g.name,!!g.img]),d.keys]);if(k!==this.k){this.k=k;this.e.textContent='';const B=el('in',null,this.e),h=document.createElement('h3');h.textContent=d.name;B.append(h);el('sub',d.sub,B);
      if(d.nums.length){const n=el('nums',null,B);for(const[v,l]of d.nums){const c=el('',null,n),b=document.createElement('b'),s=document.createElement('span');b.textContent=v;s.textContent=l;c.append(b,s)}}
      if(d.ships.length){const r=el('rw',null,B);for(const s of d.ships){const i=el('i s'+(s.cur?' cur':''),null,r);i.innerHTML=s.img||'';const e=document.createElement('em');e.textContent=s.name;i.append(e)}}
      if(d.gear.length){const r=el('rw',null,B);for(const g of d.gear){const i=el('i',null,r);i.innerHTML=g.img||'';i.title=g.name}}
      const q=el('ks',null,B);for(const[key,l,done]of d.keys){const r=el('',null,q);if(done){const i=document.createElement('i');i.textContent=l;r.append(i)}else{const b=document.createElement('b');b.textContent=key;r.append(b,l)}}}
    this.e.classList.add('on')}}
