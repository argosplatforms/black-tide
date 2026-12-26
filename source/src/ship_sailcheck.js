/* Where canvas may go, in numbers. The shaders (SAILG in ship_move.js) keep cloth off the wood with the values made here; measureSails() draws every sail of a class in
   numbers, over all angles, amounts of canvas and wind, and says how deep anything goes into masts, yards, shrouds, stays and bowsprit. Used by the tests and, for ornaments, by ship_addons.js. */
const {abs,min,max,hypot,sin,cos,PI,sqrt,pow}=Math,mix=(a,b,t)=>a+(b-a)*t,sat=x=>x<0?0:x>1?1:x;
/** how much further forward topmast and topgallant stand, in units of m.tw */
export const LV=[0,.38,.62,.8];
const YR=[.165,.125,.09,.075];
/** which part of the mast yard k hangs on, by its height: 0 lower mast, 1 topmast, 2 topgallant */
export const lvOf=(m,k)=>m.ys[k]>m.xt+.3?2:m.ys[k]>m.top+.3?1:0;
/** radius of that part */
export const mastR=(m,k,l=lvOf(m,k))=>l===0?m.r*(1-.27*(m.ys[k]-m.y0)/(m.top+1.7*m.tw-m.y0)):l===1?m.r*.60:m.r*.34;
export const yardR=(m,k)=>YR[k]*sqrt(m.tw);
/** the yard stands clear of its mast by .18 to .28 m of open air */
export const yardOff=(m,k)=>min(max([.5,.36,.26,.2][k]*m.tw,mastR(m,k)+yardR(m,k)+.18),mastR(m,k)+yardR(m,k)+.28);
/** G = [half width between the foremost shrouds at the head, at the foot, their z, mast radius + air], H = [top platform radius, its height, how far ahead the stay runs at the head, at the foot], everything from the axis of the mast part that carries the head of sail k */
export function sailGuard(L,m,k){const{railY,half}=L.F,l=lvOf(m,k),z1=m.z+LV[l]*m.tw,yh=m.ys[k],yf=m.foot[k],R=mastR(m,k)+.07,zc=m.zs,yb=railY(zc)-.12,xb=half(yb,zc)+.34,yt=m.top-.3,w=m.tw*1.05*.95;
  const X=y=>y<yt?mix(.2*m.tw,xb,sat((yt-y)/(yt-yb))):y<m.xt-.2?mix(.12,w,sat((m.xt-.2-y)/(m.xt-.25-m.top))):0,Z=y=>y<yt?mix(0,m.zs-m.z,sat((yt-y)/(yt-yb)))+m.z-z1:mix(LV[1],.2,sat((m.xt-.2-y)/(m.xt-.25-m.top)))*m.tw+m.z-z1,near=abs(yf-m.top)<1.4||yf<m.top&&yh>m.top;
  const st=stayOf(L,m,l),S=y=>st?mix(st[0][2],st[1][2],(st[0][1]-y)/(st[0][1]-st[1][1]||1))-z1:99;return[X(yh-.3)||0,X(yf+(near?.4:0)),max(Z(yh-.3),Z(yf+.2)),R,near?(1.12-LV[l])*m.tw:0,near?m.top:.001,min(99,S(yh)),st?(S(yf)-S(yh))/(yh-yf):0]}
/** the stay that leads forward from part l of mast m: [top,foot]. It goes through the gap between the yard below and the foot of the sail above, so no canvas is in its way. Lateen and lug masts have none */
export function stayOf(L,m,l){if(m.o?.lat||m.stump)return null;const nx=[...L.masts].filter(o=>o.z>m.z&&!o.stump).sort((a,b)=>a.z-b.z)[0];let E;if(nx){if(nx.o.lug||nx.o.lat)return null;E=[[0,nx.y0+1.1,nx.z-nx.r],[0,nx.top+.4,nx.z-.2],[0,nx.xt,nx.z+nx.tw*.38]][l]}else{if(L.s.nobs||!L.ax)return null;E=L.ax.top([.34,.585,.965][l])}
  const A0=[[0,m.top+.95*m.tw,m.z+.28],[0,m.xt+.7*m.tw,m.z+LV[1]*m.tw+.12],[0,m.truck-.65,m.z+LV[2]*m.tw]][l],k=m.ys.findLastIndex((y,k)=>lvOf(m,k)===l),lo=l===0?m.top-.2:l===1?m.xt-.4:m.xt+1;let A=stayTop(A0,E,m,k,lo);
  /* too flat a stay lies in the sail: its foot goes further down the next mast */const flat=.42*(E[2]-A[2]);if(nx&&A[1]-E[1]<flat){E[1]=max(nx.y0+1.1,A0[1]-1.2*flat);A=stayTop(A0,E,m,k,lo)}return A[1]<E[1]+.3?null:[A,E]}
/** A: where it would start; k: the yard below it */
export function stayTop(A,E,m,k,lo){if(k<0){const q=m.ys.findIndex((y,i)=>A[1]<y+.5&&A[1]>m.foot[i]-.3);if(q<0)return A;const t=min(.5,1.05/(E[2]-A[2]));return[A[0],max(lo-2.2,(m.foot[q]-.15-E[1]*t)/(1-t)),A[2]]}
  if(k+1>=m.ys.length)return[A[0],max(A[1],min(m.ys[k]+.75,m.truck-.4)),A[2]];const gap=max(.2,m.foot[k+1]-m.ys[k])+.035*(m.ys[k+1]-m.foot[k+1]),y=m.ys[k]+gap*.42,t=min(.5,1.05/(E[2]-A[2]));return[A[0],min(A[1],max(lo,(y-E[1]*t)/(1-t))),A[2]]}
/** the same as grd() in the shader */
export function grd(p,D,z0,cell,x,v,G,yaw,yh=0){if(!G||!(G[5]>0))return max(D,-.03);const s=sin(yaw),c=cos(yaw),l=p[0]*c-(p[2]-z0)*s,d=p[0]*s+(p[2]-z0)*c,h=cell*.5;let m=max(D,-.02-.3*x*x*4*v*(1-v));m=max(m,G[3]-.6*max(0,abs(l)-G[3]-h)-d);
  if(G[0]>0){const e=s<0?-1:1,X=mix(G[0],G[1],v),ls=e*X*c-G[2]*s,ds=X*abs(s)+G[2]*c+.18;m=max(m,ds-.9*max(0,abs(l-ls)-h)-d)}const k=min(1,max(0,(G[5]+1.3-p[1])/.6))*(p[1]>=G[5]-.6?1:0);if(k>0)m=max(m,mix(m,G[4]+.06-.8*max(0,abs(l)-G[4]*.5-h)-d,k));{const zr=G[6]+G[7]*(yh-p[1]);if(G[6]<90)m=min(m,max(0,max(zr*c-.12+.9*max(0,abs(l+zr*s)-h),G[3])-d))}return m}
/** the same numbers for the player's own galleon (ship.js): masts m.z, +.4, +.66. stay: [top,foot] of the stay ahead */
export function galGuard(m,k,{half,stay}){const xb=half(3.75,m.z-.1)+.34,at=y=>mix(.24,xb,sat((m.top-.35-y)/(m.top-.35-4.37))),z1=m.z+[0,.4,.66][k],S=y=>mix(stay[0][2],stay[1][2],(stay[0][1]-y)/(stay[0][1]-stay[1][1]))-z1;return(k===0?[at(m.ys[0]),at(m.foot[0]),-.02,.33,0,.001]:k===1?[.85,1.2,-.05,.27,.85,m.top]:[0,0,0,.19,0,.001]).concat([S(m.ys[k]),(S(m.foot[k])-S(m.ys[k]))/(m.ys[k]-m.foot[k])])}
