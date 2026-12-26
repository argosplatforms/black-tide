// How the animals move and what their skin looks like. Everything is bent in the vertex shader, so a herd stays one draw call.
//   per animal   iA (phase, how much it moves, gait 0 walk 1 trot 2 gallop | folding 1 folded 0 spread, neck)
//                iB (its own number, head turn, alarm | legs down, breath 0..1)
//                iC (leaning into a turn, jaw or beak | landing flare, crouch before it bolts, out of breath | feathers ruffled)
//   per vertex   aK (what part, how far along, ...), aM (skin 0, eye 1, horn beak claw 2, soft skin 3, hair 4)
// Nothing here is a plain sine: feet leave fast and arrive slowly, wings beat hard down and flick up folded, tails and heads come after the body.
import * as THREE from 'three';
import { G } from './util.js';
const v4=(a=0,b=0,c=0,d=0)=>({value:new THREE.Vector4(a,b,c,d)});
export { v4 };
const HEAD=`attribute vec4 aK,iA,iB,iC;attribute float aM;varying vec3 vL;varying vec4 vI;varying float vM,vD,vS;
/* above 2.5 it is not about feathers any more: 3 + how much of the carcass is gone + 10 for every twentieth of the hide that is off */
#define RUF (iC.w>2.5?0.:iC.w)
void ro(inout vec2 p,inout vec2 n,vec2 o,float a){float c=cos(a),s=sin(a);p-=o;p=vec2(p.x*c-p.y*s,p.x*s+p.y*c)+o;n=vec2(n.x*c-n.y*s,n.x*s+n.y*c);}
/* a twitch: nothing, then a quick shake that dies away. r: how often, k: how fast */
float tw(float r,float o,float k){float e=fract(uTime*r+o)/r;return exp(-e*6.)*sin(e*k);}
float br(float b){return b<.38?1.-pow(1.-b/.38,2.4):1.-smoothstep(0.,1.,pow((b-.38)/.62,.8));}
/* the foot in the air: off quickly, easing out before it lands */
float sws(float q){return mix(q*q*(3.-2.*q),1.-pow(1.-q,2.3),.55);}
float swl(float q){return sin(3.14159*pow(q,.7));}
float ease(float x){return x*x*(3.-2.*x);}
`;
const QUAD=HEAD+`uniform vec4 uH,uN,uF,uS,uOw,uOr,uD,uP,uTr,uX,uJ;float gB,gR,gF,gL,gS;
/* the trunk: flexed, pitched, rolled, bent into the turn. Hips and shoulders go through it too, the legs hang from them */
vec3 B(vec3 p){float s=clamp(p.z/uX.x,-1.5,1.5);p.y+=gF*uX.x*(.20-.36*s*s);p.z-=gF*uX.x*.17*s;p.x+=iC.x*uX.x*.20*s*s+gS;vec2 q=p.zy,m=vec2(0.);ro(q,m,vec2(0.,uH.y),gR);p.zy=q;q=p.xy;ro(q,m,vec2(0.,uH.y),gL);p.xy=q;p.y+=gB;return p;}
void rig(inout vec3 p,inout vec3 n){float g=iA.z,am=iA.y,ph=iA.x,F=ph*6.28318,sd=iB.x,w0=clamp(1.-g,0.,1.),w2=clamp(g-1.,0.,1.),w1=1.-w0-w2,bh=iB.w<0.?0.:br(iB.w);
 /* dead: li 0..1 (a little past it while the legs still swing), sg the side that is up. Nothing holds the legs, the tail and the ears any more */
 float lv=max(0.,-iB.w),sg0=lv>1.5?-1.:1.,li=lv>1.5?lv-2.:lv,al=1.-min(li*3.,1.);
 gB=am*(w0*uD.z*cos(F*2.)-w1*uTr.w*cos(F*2.+.4)+w2*uD.w*sin(F+.6))-iC.z*uX.y;gR=am*(w0*.014*sin(F*2.+.8)+w2*.095*sin(F+2.2))-iC.z*.05;gF=am*w2*uX.w*sin(F-.5)+iC.z*.25;gL=am*uX.z*(w0*sin(F)+.35*w1*sin(F))-iC.x*am*.12*(w1+w2);gS=am*w0*uX.z*.30*uH.y*sin(F+.3)+(1.-am)*al*.012*uH.y*sin(uTime*.45+sd*30.);
 if(aK.x>1.5&&aK.x<2.5){bool fr=aK.z>1.5;int i=int(aK.z+.5);vec2 H=fr?uH.zw:uH.xy,K=fr?uN.zw:uN.xy,Ft=fr?uF.zw:uF.xy;vec4 oT=vec4(0.,.5,.5,1.);float of=w0*uOw[i]+w1*oT[i]+w2*uOr[i],d=w0*uD.x+w1*uTr.z+w2*uD.y,S=(w0*uS.x+w1*uTr.x+w2*uS.y)*am,lf=(w0*uS.z+w1*uTr.y+w2*uS.w)*am,f=fract(ph+of);vec2 T=Ft;float sw=0.,q0=0.;
  if(f<d){float u=f/d;T.x+=S*(.5-u);T.y-=.006*uH.y*sin(u*3.14159)*am;}else{q0=(f-d)/(1.-d);sw=swl(q0);T.x+=S*(-.5+sws(q0));T.y+=lf*sw;}
  /* a kick: both hind legs straight out behind */if(!fr&&iC.y<0.){T=mix(T,H+vec2(-uH.y*1.06,-uH.y*.05),-iC.y);sw=0.;}
  /* one hind leg rests now and then */if(!fr&&am<.05){float r=al*smoothstep(.55,.75,sin(uTime*.11+sd*40.+aK.z*3.14159));T.x+=.05*uH.y*r;T.y+=.035*uH.y*r;}
  if(li>0.){float v=sin(sd*50.+aK.z*2.3);bool top=(p.x*sg0)>0.;T=mix(T,Ft+uH.y*vec2(fr?.10+.10*v:-.13+.09*v,top?.17+.05*v:.09),li);sw=0.;}
  vec3 h3=B(vec3(p.x,H.y,H.x));float dn=clamp((H.y-p.y)/H.y,0.,1.);vec2 Hb=h3.zy,a0=K-H,b0=Ft-K;float Lu=length(a0),Ll=length(b0);vec2 D=T-Hb;float l=min(length(D),(Lu+Ll)*.997);float ba=atan(D.x,-D.y),a=acos(clamp((Lu*Lu+l*l-Ll*Ll)/(2.*Lu*l),-1.,1.))*(fr?1.:-1.),tu=ba+a;vec2 Kn=Hb+Lu*vec2(sin(tu),-cos(tu));vec2 E=Hb+D/max(length(D),1e-4)*l-Kn;float tl=atan(E.x,-E.y),du=tu-atan(a0.x,-a0.y),dl=tl-atan(b0.x,-b0.y);
  vec2 q=p.zy,m=n.zy,q1=q,m1=m,q2=q,m2=m;ro(q1,m1,H,du);q1+=Hb-H;ro(q2,m2,K,dl);q2+=Kn-K;if(aK.w>.5){q2=q;m2=m;/* the hoof trails, then reaches */ro(q2,m2,Ft,dl*.35*(1.-sw)-sw*1.15*(1.-q0)+sw*.25*q0);q2+=Kn+E-Ft;}q=mix(q1,q2,aK.y);m=mix(m1,m2,aK.y);p.x+=(h3.x-p.x)*(1.-dn)*(1.-dn);/* the leg on the upper side sinks across the other one */if(li>0.)p.x-=sg0*li*uH.y*((p.x*sg0)>0.?.20:.02)*dn*dn;p.zy=q;n.zy=m;return;}
 vec2 q=p.zy,m=n.zy;
 if(aK.x<1.5||aK.x>6.5){float w=aK.y,hd=aK.w;
  if(aK.x>6.5){float chew=al*smoothstep(.45,.9,iA.w)*(.5-.5*cos(uTime*8.4+sd*40.))*.16*step(fract(uTime*.12+sd*3.),.78);ro(q,m,uJ.xy,-(max(iC.y,0.)+chew));p.zy=q;n.zy=m;}
  else if(aK.z!=0.){float e=abs(aK.z),sg=sign(aK.z),t=al*tw(.23,sd*9.+sg*.31,46.)*(1.-iB.z);p.z-=e*(.55*t+.75*am*w2-.18*iB.z);p.y-=e*(.35*am*w2);p.x+=sg*e*(.25*t-.2*iB.z);}
  /* ribs */if(w<.4){float r=exp(-pow((p.z/uX.x-.15)*1.9,2.))*(1.-w*2.5);p.x*=1.+(.030+.03*RUF)*bh*r;p.y-=(.016+.012*RUF)*bh*r*uH.y*smoothstep(uH.y,uH.y*.7,p.y);}
  q=p.zy;m=n.zy;float lag=am*(w0*.045*sin(F*2.-.9)+w1*.03*sin(F*2.-.8)-w2*.13*sin(F+1.25)),A=(iA.w+lag)*w*w*(3.-2.*w);
  if(hd>0.)ro(q,m,uP.zw,(iA.w*.42+lag*1.3)*hd);ro(q,m,uP.xy,-A);p.zy=q;n.zy=m;vec2 h=vec2(p.x,p.z),hn=vec2(n.x,n.z);ro(h,hn,vec2(0.,uP.x),-(iB.y+iC.x*.25*am)*w*w);p.xz=h;n.xz=hn;}
 else if(aK.x>4.5&&aK.x<5.5){float w=aK.y,fl=al*(tw(.16,sd*5.,17.)*2.2+tw(.37,sd*11.,13.));p.x-=sg0*li*w*w*.30*uJ.w;p.y-=li*w*w*.12*uJ.w;p.x+=(al*sin(uTime*1.3+sd*40.-w*1.6)*.06+fl*.17*(1.-g*.4)+iC.x*.35+am*w0*.08*sin(F-1.4-w*1.3))*w*uJ.w;p.z-=(w1*.22+w2*.50)*am*w*uJ.w;p.y+=((w1*.16+w2*.50)*am*w*w+iB.z*w*uJ.z*(1.-w*.25))*uJ.w+am*w2*w*.10*uJ.w*sin(F-1.9-w*1.5);}
 p=B(p);vec2 a=n.zy,b=vec2(0.);ro(b,a,vec2(0.),gR);n.zy=a;a=n.xy;b=vec2(0.);ro(b,a,vec2(0.),gL);n.xy=a;}
`;
const CRAWL=HEAD+`uniform vec4 uC,uS,uJ,uQ;/* uC: swing, waves along it, crab bounce, sideways gait; uS: stride,lift,duty,legs; uJ: jaw hinge z,y; uQ: neck z,y, half length, where the tongue starts */
void rig(inout vec3 p,inout vec3 n){float ph=iA.x,am=iA.y,F=ph*6.28318,sd=iB.x,bh=br(iB.w),ft=0.;
 if(aK.x>1.5&&aK.x<2.5){float f=fract(ph+aK.z),d=uS.z,q,y=0.;if(f<d)q=.5-f/d;else{float u=(f-d)/(1.-d);q=-.5+sws(u);y=swl(u);}ft=aK.y;float s=ease(ft);vec3 e=(uC.w>.5?vec3(q*uS.x,0.,0.):vec3(0.,0.,q*uS.x))*am*s;e.y+=y*uS.y*am*s;p+=e;p.y+=sin(3.14159*min(ft*1.3,1.))*y*uS.y*.5*am;}
 else if(aK.x>2.5&&aK.x<3.5){float w=aK.y,sg=sign(p.x),up=iA.w,sn=max(0.,tw(.55,sd*7.+sg*.23,30.))*.5+max(0.,sin(uTime*13.+sg))*up;p.y+=w*(up*.055+.004*sin(uTime*1.7+sd*30.));p.x+=sg*w*up*.030;p.z-=w*up*.012;if(aK.z>.5)p.x+=(aK.z>1.5?-1.:1.)*sg*(.004+.007*sn)*aK.w;}
 else if(aK.x>3.5&&aK.x<4.5){p.y-=aK.y*iC.z*.028;p.x+=aK.y*.004*sin(uTime*2.+sd*20.+p.x*40.);p.z+=aK.y*tw(.3,sd*3.,22.)*.006;}
 else if(aK.x>5.5&&aK.x<6.5){vec2 q=p.zy,m=n.zy;ro(q,m,uJ.xy,-aK.w*iC.y);p.zy=q;n.zy=m;}
 else if(aK.x>6.5&&aK.x<7.5){p.y-=aK.y*(RUF*.05+.006*bh);p.z+=aK.y*RUF*.02;p.x+=aK.y*.004*sin(uTime*3.+sd*9.);}
 else if(aK.x>7.5){float k=max(0.,sin(min(fract(uTime*.41+sd*5.)*9.,1.)*3.14159))*step(iC.y,.2);p.z=mix(uQ.w,p.z,k);p.x*=k;p.y+=aK.y*k*.012*sin(uTime*34.);}
 if(uC.w>.5){if(aK.x<1.5||aK.x>2.5||ft<.4){float k=1.-ft*2.;p.y+=k*(am*uC.z*(.5-.5*cos(F*2.))+.0012*bh-iC.z*.018);vec2 q=p.xy,m=n.xy;ro(q,m,vec2(0.,.05),am*.05*sin(F)*k);p.xy=q;n.xy=m;}return;}
 /* head up: basking, threatening, doing press-ups */if(p.z>uQ.x&&aK.x!=2.){float h=smoothstep(uQ.x,uQ.x+uQ.z*.22,p.z);vec2 q=p.zy,m=n.zy;ro(q,m,uQ.xy,(iA.w*.55+(aK.x>5.5&&aK.x<6.5?0.:iC.y*.16))*h);p.zy=q;n.zy=m;}
 float s=p.z/uQ.z,L=uQ.z,r=exp(-pow((s-.05)*2.4,2.));if(aK.x<1.5){p.x*=1.+.045*bh*r;p.y+=.02*bh*r*L*.1;}
 /* the swing starts behind the head and grows down the tail; the feet stay where they stand */
 float en=s<0.?.16+1.05*s*s+.35*abs(s):.16+.10*s*s,wv=sin(F+s*uC.y)*uC.x*L*am*en,id=(s<0.?s*s*L*.055*(sin(uTime*.5+sd*20.+s*2.)+2.*tw(.13,sd*3.,7.)):0.)*(1.-am);
 float tn=iB.y*(s>.25?(s-.25)*(s-.25)*L*1.1:0.)+(s<0.?iC.x*s*s*L*.55:-iC.x*s*s*L*.12),k=1.-ease(ft);p.x+=(wv+id+tn)*k;n.z-=(cos(F+s*uC.y)*uC.x*am*en*uC.y)*n.x*k*.8;p.y+=am*.012*L*.3*(.5-.5*cos(F*2.))*k;}
`;
const BIRD=HEAD+`uniform vec4 uW,uP,uS,uQ;/* uW: shoulder x,y,wrist x,beat; uP: neck pivot z,y, head pivot z,y; uS: stride,lift,leg height,leg z; uQ: tail root z,y, how long the glide between, membrane */
/* one beat: 0 high .. down hard, the wing wide open .. then up again folded at the wrist. x: angle -1..1, y: how folded, z: air pushing the tips */
vec3 beat(float f){f=fract(f);if(f<.44){float s=f/.44;return vec3(mix(1.,-.78,1.-pow(1.-s,2.7)),0.,sin(3.14159*pow(s,.6)));}float s=(f-.44)/.56;return vec3(mix(-.78,1.,ease(s)),sin(3.14159*pow(s,.85)),-.45*sin(3.14159*s));}
void rig(inout vec3 p,inout vec3 n){float fo=iA.z,ph=iA.x,am=iA.y,sd=iB.x,bh=br(iB.w),fl=iC.y;
 if(aK.x>7.5&&aK.x<8.5){float k=smoothstep(.62,.08,fo),sg=sign(p.x);if(k<.01){p=vec3(0.,uW.y,uP.x*.2);return;}
  vec3 b1=beat(ph),b2=beat(ph-.085);float op=k*(1.-.10*am*b1.y),d=max(abs(p.x)-uW.x,0.)*op,wl=uW.z-uW.x,i1=min(d,wl),i2=max(d-wl,0.)*(1.-.30*b2.y*am)*mix(.55,1.,k);
  float dh=.13-iC.x*sg*.20+fl*.30,a1=mix(-.5,dh,k)+am*(b1.x*uW.w+.10),a2=a1-.16+am*((b2.x-b1.x)*uW.w*.9-b2.y*.85)-fl*.15;
  /* the tips give way to the air */float tp=i2*i2*(am*b2.z*.55+.10)/max(uW.z,.05);float h=p.y-uW.y;vec2 q=vec2(uW.x+cos(a1)*i1+cos(a2)*i2,uW.y+sin(a1)*i1+sin(a2)*i2+tp);float an=d>wl?a2:mix(a1,a2,smoothstep(wl*.75,wl,d));p.x=sg*(q.x-sin(an)*h);p.y=q.y+cos(an)*h;
  /* leading edge down on the way down, up on the way up */float tz=p.z-uP.x*.4;p.y+=tz*am*b1.z*.30+tz*fl*-.9*k;p.z+=fl*(i1*.35+i2*.15);p.z-=i2*(.10+.55*b2.y*am+.12*(1.-am));p.y+=aK.y*aK.y*.010*sin(uTime*21.+aK.w*30.)*(1.-fo);
  n.xy=vec2(n.x*cos(an)-sg*n.y*sin(an),n.y*cos(an)+sg*n.x*sin(an));}
 else if(aK.x>6.5&&aK.x<7.5){float k=smoothstep(.40,.86,fo),sg=sign(p.x);p=mix(vec3(p.x*.75,mix(uW.y,p.y,.5),p.z*.6),p,k);/* a shuffle to settle the feathers */float t=tw(.14,sd*7.,19.);p.x+=sg*(.10*abs(t)+.12*RUF)*uW.x*aK.y;p.y+=t*.12*uW.x;p.x+=sg*bh*.02*uW.x;}
 else if(aK.x>8.5){/* tail: a fan that opens for brakes and turns */float w=aK.y,sp=max(fl,abs(iC.x)*.7)*(1.-fo*.7)+.25*(1.-fo)+.5*max(0.,tw(.11,sd*3.,9.))*fo;float a=aK.z*sp*.62;vec2 q=vec2(p.x,p.z),m=vec2(n.x,n.z);ro(q,m,vec2(0.,uQ.x),a);p.xz=q;q=p.zy;m=n.zy;ro(q,m,uQ.xy,fl*.75*(1.-fo)+tw(.21,sd*5.,15.)*.22*fo-am*.10*beat(ph-.2).x);p.zy=q;n.zy=m;q=p.xy;m=n.xy;ro(q,m,uQ.yy*vec2(0.,1.),iC.x*.5*w);p.xy=q;n.xy=m;}
 else if(aK.x>1.5&&aK.x<2.5){float s=aK.y,o=iB.z,f=fract(ph+aK.z),q,y=0.;if(f<.6)q=.5-f/.6;else{float u=(f-.6)/.4;q=-.5+sws(u);y=swl(u);}p.z+=q*uS.x*am*fo*s;p.y+=y*uS.y*am*fo*s;/* one leg drawn up, asleep */float up=step(.72,fract(sd*17.))*smoothstep(.2,.6,sin(uTime*.07+sd*30.))*(1.-am)*fo*step(aK.z,.1);p.y+=s*up*uS.z*.45;p.z+=sin(s*3.14159)*up*uS.z*.22;
  vec2 e=p.zy,m=n.zy;ro(e,m,vec2(uS.w,uS.z),-(1.-o)*1.5+fl*(1.-fo)*.7);p.zy=e;n.zy=m;}
 else{float w=aK.y,hd=aK.w;if(aK.x>5.5&&aK.x<6.5){vec2 q=p.zy,m=n.zy;ro(q,m,uQ.xy*0.+uP.zw,-iC.z*.5);p.zy=q;n.zy=m;}
  /* breast and ruffled feathers */if(w<.5){float r=(1.-w*2.);p.x*=1.+(.03*bh+.16*RUF+.05*max(0.,tw(.09,sd*5.,24.)))*r;p.y=uW.y+(p.y-uW.y)*(1.+(.02*bh+.12*RUF)*r);}
  float bob=am*fo*sin(ph*12.566)*.10,a=(iA.w+bob)*w*w*(3.-2.*w);vec2 q=p.zy,m=n.zy;if(hd>0.)ro(q,m,uP.zw,(iA.w*.75-bob*.8)*hd);ro(q,m,uP.xy,-a);p.zy=q;n.zy=m;vec2 h=vec2(p.x,p.z),hn=vec2(n.x,n.z);ro(h,hn,vec2(0.,mix(uP.x,uP.z,.6)),-iB.y*ease(w));p.xz=h;n.xz=hn;
  /* the head tilts to look with one eye */if(hd>0.){vec2 t=p.xy,k=n.xy;ro(t,k,vec2(0.,uP.w),iB.y*.28*hd);p.xy=t;n.xy=k;}}
 /* the body hangs from the wings: it drops as they rise */p.y-=(1.-fo)*am*uW.w*.10*uW.z*beat(ph-.03).x;p.y-=iC.z*fo*uS.z*.35*(aK.x>1.5&&aK.x<2.5?1.-aK.y:1.);}
`;
const RIG={quad:QUAD,crawl:CRAWL,bird:BIRD};
/* ================= skin ================= */
const NOISE=`float wh(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float wn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(wh(i),wh(i+vec3(1,0,0)),f.x),mix(wh(i+vec3(0,1,0)),wh(i+vec3(1,1,0)),f.x),f.y),mix(mix(wh(i+vec3(0,0,1)),wh(i+vec3(1,0,1)),f.x),mix(wh(i+vec3(0,1,1)),wh(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
/* height and tint of the hide at a point; h goes into the normal. uK: size of the pattern, how deep, how strong in colour, how blotched */
const SKIN={
fur:`float hide(vec3 p,out float c){vec3 q=vec3(p.xy*uK.x,p.z*uK.x*.16);q.xy+=wn(p*uK.x*.12)*3.;float a=wn(q),b=wn(q*2.3+7.);c=a*.55+b*.45;return a*.6+b*.4;}`,
scale:`float hide(vec3 p,out float c){vec3 q=p*uK.x,i=floor(q),f=fract(q);float d=9.,e=9.,id=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 o=vec3(x,y,z),r=i+o;float h=wh(r);vec3 v=o+.5+.34*(vec3(h,fract(h*57.),fract(h*91.))-.5)-f;float l=dot(v,v);if(l<d){e=d;d=l;id=h;}else if(l<e)e=l;}float g=smoothstep(.0,.22,sqrt(e)-sqrt(d));c=.30+.45*g+.25*id;return g*(1.-.35*sqrt(d));}`,
shell:`float hide(vec3 p,out float c){float a=wn(p*uK.x),b=wn(p*uK.x*3.1);float s=smoothstep(.45,.95,wn(p*uK.x*1.3+3.));c=.35+a*.4+b*.25+s*.25;return a*.5+b*.15+s*.7;}`,
feather:`float hide(vec3 p,out float c){vec2 q=vec2(-p.z,abs(p.x)*.9+p.y)*uK.x;float r=0.,cc=0.;/* rows of rounded tips, each over the next */for(int k=0;k<2;k++){vec2 u=q+vec2(float(k)*.5);float row=floor(u.x);float y=u.y+mod(row,2.)*.5,fy=fract(y)-.5,fx=fract(u.x);float e=1.-smoothstep(.70,.98,length(vec2(fx*.95,fy*1.5)));float s=.5+.5*fx;if(e*s>r){r=e*s;cc=fx*.6+.4*wh(vec3(row,floor(y),1.));}}float sh=wn(vec3(q*vec2(1.2,9.),2.));c=.25+cc*.55+sh*.2;return r*.8+sh*.15;}`};
const patch=(m,rig,u,skin,U)=>{m.onBeforeCompile=s=>{Object.assign(s.uniforms,u,{uTime:G.uTime});s.vertexShader='uniform float uTime;\n'+RIG[rig]+s.vertexShader;
  if(!U){s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position,rn=vec3(0.,1.,0.);rig(transformed,rn);');return}
  Object.assign(s.uniforms,U,{uNightW:G.uNight});
  s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>','vec3 rp=position,objectNormal=normal;rig(rp,objectNormal);objectNormal=normalize(objectNormal);vL=position;vM=aM;vD=iC.w>2.5?mod(iC.w-3.+.001,10.)-.001:0.;vS=iC.w>2.5?floor((iC.w-3.+.001)/10.)/20.:0.;vI=vec4(iB.x,aK.x>1.5&&aK.x<2.5?1.:0.,aK.y,step(fract(uTime*(.15+.12*iB.x)+iB.x*13.),.022));').replace('#include <begin_vertex>','vec3 transformed=rp;');
  s.fragmentShader='varying vec3 vL;varying vec4 vI;varying float vM,vD,vS;uniform float uNightW;uniform vec4 uK,uMk;uniform vec3 uGl,uLd;float wH=0.,wR=0.,wA=0.;\n'+NOISE+(skin?SKIN[skin]+'\n':'')+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
 if(vD>0.&&wn(vL*22.)*.7+wh(floor(vL*70.))*.3<vD*1.05)discard;
 float keep=vI.y>.5?smoothstep(.52,.62,vI.z):smoothstep(.70,.86,vI.z),peel=vS>0.&&vM<3.6?smoothstep(-.05,.05,vS*1.25-.12-(wn(vL*7.+vI.x*9.)*.6+wn(vL*19.)*.25+.15*vI.z))*(1.-keep):0.;
 float eyeM=step(.5,vM)*step(vM,1.5),hardM=step(1.5,vM)*step(vM,2.5),softM=step(2.5,vM)*step(vM,3.5),hairM=step(3.5,vM),skinM=step(vM,.5);vec3 sp=vL+vI.x*vec3(17.,31.,53.);
 {/* no two alike: blotches, darker or warmer, white socks and patches, old scars */float bl=wn(sp*uMk.x)*.65+wn(sp*uMk.x*2.7)*.35;float hue=fract(vI.x*7.31)-.5;diffuseColor.rgb*=mix(vec3(1.),vec3(1.+hue*.22,1.,1.-hue*.22),skinM);diffuseColor.rgb*=1.+(bl-.5)*uK.w*(skinM+hairM*.5);
  float pt=smoothstep(.60,.64,wn(sp*uMk.x*.55+4.))*step(1.-uMk.y,fract(vI.x*3.77));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.83,.77),pt*skinM);float sk=vI.y*step(1.-uMk.z,fract(vI.x*5.13+floor(vL.x*3.+vL.z*2.)*.37))*smoothstep(.62,.70,vI.z);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.85,.80),sk*skinM);
  /* rows of pale spots on a red coat */if(uMk.w>0.&&vI.y<.5&&vI.z<.3){vec2 u=vec2(vL.z,vL.y*1.15)*uMk.w;u.y+=.5*mod(floor(u.x),2.);vec2 i=floor(u),f=fract(u)-.5;vec3 h=vec3(i,floor(vI.x*31.)+step(0.,vL.x)*7.);float d=length(f+.45*(vec2(wh(h),wh(h+5.))-.5));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.70,.56),(1.-smoothstep(.15,.23,d))*step(.35,wh(h+9.))*smoothstep(1.9,2.6,diffuseColor.r/max(diffuseColor.b,.01))*skinM*.85*(1.-smoothstep(.12,.3,vI.z)));}}
 ${skin?`{float c;float px=length(fwidth(vL))*uK.x,fd=1.-smoothstep(.35,1.1,px);if(fd>0.&&skinM+hairM>.5){float h=hide(vL,c);wH=h*uK.y*fd*(hairM>.5?.6:1.);diffuseColor.rgb*=mix(1.,.52+.96*c,uK.z*fd);wR=(c-.5)*.25*fd;}}`:''}
 if(peel>0.){/* under the hide: muscle in long fibres, white tendons and fat */vec3 q=vec3(vL.xy*34.,vL.z*7.);float a=wn(q),b=wn(vL*9.+3.);vec3 m=mix(vec3(.33,.045,.035),vec3(.56,.13,.10),a);m=mix(m,vec3(.80,.62,.54),smoothstep(.60,.78,b)*.75);diffuseColor.rgb=mix(diffuseColor.rgb,m,peel*(1.-eyeM)*(1.-hardM));wR=mix(wR,.30,peel);}
 if(eyeM>.5&&vI.w>.5)diffuseColor.rgb=uLd;`)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.05,eyeM*(1.-vI.w));roughnessFactor=mix(roughnessFactor,.34,hardM);roughnessFactor=mix(roughnessFactor,.5,softM);roughnessFactor=clamp(roughnessFactor-wR,.04,1.);')
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 ${skin?`{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);dt*=float(gl_FrontFacing)*2.-1.;vec3 gr=sign(dt)*(dFdx(wH)*r1+dFdy(wH)*r2);if(abs(dt)>0.)normal=normalize(abs(dt)*normal-gr);}`:''}`)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 if(eyeM>.5&&vI.w<.5){vec3 vd=normalize(vViewPosition);/* the light in the eye, and the fire in it at night */totalEmissiveRadiance+=vec3(1.,.97,.9)*pow(max(dot(normal,normalize(vec3(-.30,.62,.72))),0.),70.)*(.75-.45*uNightW)+uGl*uNightW*pow(max(dot(normal,vd),0.),1.5);}`)};
 m.customProgramCacheKey=()=>'wild5_'+rig+(U?skin||'far':'d');return m};
/** body {geo,rig,u} -> instanced mesh with room for cap animals. skin: fur scale shell feather, or none for the far ones. look: {k:[size,depth,tint,blotch], mk:[blotch size,patched share,socks share], glow, lid} */
export function herdMesh(b,cap,{rough=.85,skin='fur',far=0,look={}}={}){const g=new THREE.InstancedBufferGeometry();for(const k in b.geo.attributes)g.setAttribute(k,b.geo.attributes[k]);g.setIndex(b.geo.index);const at=n=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(THREE.DynamicDrawUsage);g.setAttribute(n,a);return a},A=at('iA'),B=at('iB'),C=at('iC');
  const c=h=>({value:new THREE.Color(h)}),U={uK:v4(...(look.k||[60,.002,.4,.3])),uMk:v4(...(look.mk||[5,0,0,0])),uGl:c(look.glow||0),uLd:c(look.lid??0x3a2c22)};
  const m=new THREE.InstancedMesh(g,patch(new THREE.MeshStandardMaterial({vertexColors:true,roughness:rough,envMapIntensity:1}),b.rig,b.u,far?null:skin,U),cap);m.customDepthMaterial=patch(new THREE.MeshDepthMaterial(),b.rig,b.u,null,null);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.setColorAt(0,new THREE.Color(1,1,1));m.instanceColor.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;m.castShadow=far<2;m.receiveShadow=true;m.count=0;m.visible=false;m.A=A;m.B=B;m.C=C;return m}
