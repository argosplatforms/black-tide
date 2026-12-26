// Where the rugs lie, so that a foot knows it stands on one. Filled while the houses are built, read by the sound of the steps in main.js.
export const RUGS=[];
/** call inside k.at(...) of the rug: w along x, d along z */
export const layRug=(k,w,d)=>{if(!k.w?.surf)return;const q=k.pt(0,0,0);RUGS.push({x:q.x,y:q.y,z:q.z,s:Math.sin(k.ry),c:Math.cos(k.ry),hx:w/2,hz:d/2})};
