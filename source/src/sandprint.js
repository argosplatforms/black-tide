// Footprints in the sand and the grains a running foot throws up. One draw for all prints, one for all grains; a print is written once, the graphics card ages it.
// step() is called in the very frame a foot takes the ground (h.onStep); the place is read from the leg solver a frame later, when the foot stands (agent WORLD)
import * as THREE from 'three';
import { G } from './util.js';
const N=520,MG=260,LIFE=34,R=Math.random;
export class SandPrints{
  constructor(scene,world){this.w=world;this.t=0;this.i=0;this.gi=0;this.q=[];for(let i=0;i<24;i++)this.q.push({h:null,s:0,v:0,n:0});this.qn=0;this.count=0;this.last=-99;this.lastG=-99;
    const g=new THREE.InstancedBufferGeometry(),p=new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2);g.index=p.index;g.setAttribute('position',p.attributes.position);
    this.a=new THREE.InstancedBufferAttribute(new Float32Array(N*4),4);this.b=new THREE.InstancedBufferAttribute(new Float32Array(N*4),4);this.c=new THREE.InstancedBufferAttribute(new Float32Array(N*4),4);for(let i=0;i<N;i++)this.b.array[i*4+1]=-1;for(const[k,v]of[['aP',this.a],['aS',this.b],['aN',this.c]]){v.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,v)}g.instanceCount=N;
    const U=this.U={uNow:{value:0},uSun:G.uSunDir,uNi:G.uNight};
    /* the picture is multiplied by twice this colour: .5 leaves the sand as it is, less is the hollow, more the rim that catches the light */
    this.m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,fog:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6,blending:THREE.CustomBlending,blendSrc:THREE.DstColorFactor,blendDst:THREE.SrcColorFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,
      vertexShader:`attribute vec4 aP,aS,aN;uniform float uNow;varying vec2 vU;varying float vK,vSd,vDrag;varying vec3 vF,vR,vN_;
      void main(){float age=uNow-aS.y,life=aS.z;vU=position.xz;vSd=aS.w>=0.?1.:-1.;vDrag=abs(aS.w)-1.;float c=cos(aP.w),s=sin(aP.w);vec3 f=vec3(s,0.,c),n=normalize(aN.xyz),r=normalize(cross(n,f));f=cross(r,n);vF=f;vR=r;vN_=n;
       vec4 p=viewMatrix*vec4(aP.xyz+n*.010+r*position.x*aS.x*.52+f*position.z*aS.x*1.06,1.);vK=aN.w*(1.-smoothstep(life*.45,life,age))*smoothstep(0.,.05,age)*(1.-smoothstep(26.,40.,-p.z));if(aS.y<0.||vK<.01)p=vec4(0.,0.,9.,1.);gl_Position=projectionMatrix*p;}`,
      fragmentShader:`varying vec2 vU;varying float vK,vSd,vDrag;varying vec3 vF,vR,vN_;uniform vec3 uSun;uniform float uNi;
      float el(vec2 p,vec2 c,vec2 r){vec2 q=(p-c)/r;return length(q);}
      /* height of the sand: a heel, a ball and the bridge between them, pressed in, with what was pushed out lying round it */
      float hgt(vec2 p){p.x*=vSd;float u=clamp((p.y+.55)/1.1,0.,1.);float d=min(el(p,vec2(.02,-.50),vec2(.36,.27)),min(el(p,vec2(-.02,.30),vec2(.47,.42)),el(p,vec2(.05,-.08),vec2(.29,.48))));float toe=smoothstep(.35,.75,p.y);
       float in_=1.-smoothstep(.72,1.06,d),rim=smoothstep(.86,1.10,d)*(1.-smoothstep(1.10,1.75,d));return -in_*(.75+.35*toe+.25*smoothstep(-.3,-.6,p.y))+rim*(.34+.5*vDrag*smoothstep(.0,-.9,p.y));}
      void main(){if(vK<.01)discard;vec2 e=vec2(.05,0.);float h=hgt(vU),dx=hgt(vU+e)-hgt(vU-e),dy=hgt(vU+e.yx)-hgt(vU-e.yx);vec3 n=normalize(vN_*1.0-vR*dx*.85-vF*dy*.60),L=normalize(vec3(uSun.x,max(uSun.y,.22),uSun.z));
       float s=(dot(n,L)-dot(vN_,L))*1.05*(1.-uNi*.55);float g=.5+s*.5-max(0.,-h)*.155;float ed=smoothstep(1.,.8,max(abs(vU.x),abs(vU.y)));gl_FragColor=vec4(vec3(mix(.5,clamp(g,.17,.74),vK*ed)),1.);}`}));
    this.m.frustumCulled=false;this.m.renderOrder=1;this.m.name='sand prints';this.m.visible=false;this.m.matrixAutoUpdate=false;scene.add(this.m);
    /* grains: thrown once, they fall by themselves */
    const q=new THREE.BufferGeometry();this.gp=new THREE.BufferAttribute(new Float32Array(MG*3),3);this.gt=new THREE.BufferAttribute(new Float32Array(MG).fill(-99),1);this.gt.setUsage(THREE.DynamicDrawUsage);this.gv=new THREE.BufferAttribute(new Float32Array(MG*4),4);this.gp.setUsage(THREE.DynamicDrawUsage);this.gv.setUsage(THREE.DynamicDrawUsage);q.setAttribute('position',this.gp);q.setAttribute('aV',this.gv);q.setAttribute('aT',this.gt);
    this.g=new THREE.Points(q,new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,fog:false,vertexShader:`attribute vec4 aV;attribute float aT;uniform float uNow;varying float a,k;void main(){float t=uNow-aT,l=aV.w>0.?.62:.95;a=(aT<0.||t>l)?0.:1.;vec3 p=position;k=aV.w;/* grains fall, the fine dust hangs and spreads */if(aV.w>0.){p+=aV.xyz*t;p.y-=4.9*t*t;p.y=max(p.y,position.y);a*=1.-smoothstep(l*.6,l,t);}else{float e=1.-exp(-t*3.2);p+=aV.xyz*e*.32;a*=.30*smoothstep(0.,.08,t)*(1.-smoothstep(.15,l,t));}vec4 m=viewMatrix*vec4(p,1.);gl_PointSize=(aV.w>0.?14.*aV.w:(90.+260.*t))/max(.6,-m.z);if(a<.01)m=vec4(0.,0.,9.,1.);gl_Position=projectionMatrix*m;}`,
      fragmentShader:`varying float a,k;uniform float uNi;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.||a<.01)discard;float q=k>0.?a:a*pow(1.-d,1.5);gl_FragColor=vec4(vec3(.62,.50,.33)*(k>0.?.8:1.15)*(1.-uNi*.82),q);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`}));this.g.frustumCulled=false;this.g.name='sand grains';this.g.visible=false;this.g.matrixAutoUpdate=false;scene.add(this.g)}
  /** a foot has just come down. s 0 left, 1 right */
  step(h,s){if(this.qn>=this.q.length)return;const p=h.group.position,c=this.cam;if(c&&(p.x-c.x)*(p.x-c.x)+(p.z-c.z)*(p.z-c.z)>1100)return;const e=this.q[this.qn++];e.h=h;e.s=s;e.v=h.loco?.sv||0;e.n=2}
  /** writes one print: ankle at x,z, foot pointing along yaw */
  put(x,z,yaw,s,sz,v){const H=this.w.heightAt,fx=Math.sin(yaw),fz=Math.cos(yaw);x+=fx*.062*sz;z+=fz*.062*sz;const y=H(x,z);if(y<.05||y>2.15)return false;const e=.16,gx=(H(x+e,z)-H(x-e,z))/(2*e),gz=(H(x,z+e)-H(x,z-e))/(2*e);if(gx*gx+gz*gz>.5)return false;const i=this.i;this.i=(i+1)%N;const A=this.a.array,B=this.b.array,C=this.c.array,o=i*4;
    A[o]=x;A[o+1]=y;A[o+2]=z;A[o+3]=yaw;B[o]=.215*sz;B[o+1]=this.t;/* the swash takes the lowest ones first */B[o+2]=(y<.22?3.5:y<.45?9:y<.75?19:LIFE)*(.85+R()*.3);B[o+3]=(s?-1:1)*(1+Math.min(1,v/6));C[o]=-gx;C[o+1]=1;C[o+2]=-gz;C[o+3]=(.72+.28*Math.min(1,v/5))*(y>1.55?Math.max(0,1-(y-1.55)/.6):1);
    for(const a of[this.a,this.b,this.c]){a.addUpdateRange(o,4);a.needsUpdate=true}this.last=this.t;this.count++;
    if(v>2.6&&y>.28){const n=v>5?7:4,P=this.gp.array,V=this.gv.array,Z=this.gt.array;for(let k=0;k<=n;k++){const j=this.gi;this.gi=(j+1)%MG;const q=j*4,g3=j*3,dust=k==n,sp=.35+R()*.75;P[g3]=x-fx*.12+(R()-.5)*.09;P[g3+1]=y+.02;P[g3+2]=z-fz*.12+(R()-.5)*.09;Z[j]=this.t+.001;/* thrown back and up by the push of the toes */V[q]=-fx*sp*v*.22+(R()-.5)*.8;V[q+1]=(.7+R()*1.1)*Math.min(1.3,v/5);V[q+2]=-fz*sp*v*.22+(R()-.5)*.8;V[q+3]=dust?-1:.7+R()*.9;this.gp.addUpdateRange(g3,3);this.gv.addUpdateRange(q,4);this.gt.addUpdateRange(j,1)}this.gp.needsUpdate=this.gv.needsUpdate=this.gt.needsUpdate=true;this.lastG=this.t}
    return true}
  update(dt,cam){this.t+=dt;this.cam=cam.position;this.U.uNow.value=this.t;let m=0;for(let i=0;i<this.qn;i++){const e=this.q[i];if(--e.n>0){const f=this.q[m];this.q[m++]=e;this.q[i]=f;continue}const h=e.h,f=h.loco?.f?.[e.s],p=h.group.position;e.h=null;if(!f||f.x!==f.x||Math.abs(f.x-p.x)>1.1||Math.abs(f.z-p.z)>1.1)continue;const y=this.w.heightAt(f.x,f.z);if(Math.abs(p.y-y)>.34)continue;this.put(f.x,f.z,f.yaw,e.s,h.sz||1,e.v)}this.qn=m;
    this.m.visible=this.t-this.last<LIFE*1.2;this.g.visible=this.t-this.lastG<1.1}
  /** ranges are written while they wait for the next picture; drop them if nothing was drawn for a while */
  trim(){for(const a of[this.a,this.b,this.c,this.gp,this.gv,this.gt])if(a.updateRanges.length>200){a.clearUpdateRanges()}}
}
