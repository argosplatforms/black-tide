// Picture quality that costs little: haze that takes the sky's own colour in every direction, bloom that only lamps, fire and lightning can cause,
// soft shadows where feet meet the ground, and one warm shadow-casting light for the nearest fire.
import * as THREE from 'three';
import {skyUniforms} from './sky.js';
const C=THREE.ShaderChunk,V=()=>new THREE.Vector3();
/* ---- haze. fogColor carries the horizon, the sun side, the glow round the sun and the sun's direction, so each pixel fades into exactly the sky behind it ---- */
C.fog_pars_vertex='#ifdef USE_FOG\n varying vec3 vFogP;\n#endif\n';
C.fog_vertex='#ifdef USE_FOG\n vFogP=mvPosition.xyz;\n#endif\n';
C.fog_pars_fragment='#ifdef USE_FOG\n uniform mat4 fogColor;uniform float fogDensity;varying vec3 vFogP;\n#endif\n';
C.fog_fragment=`#ifdef USE_FOG
 {float fl_=length(vFogP);vec3 fw_=(vec4(vFogP,0.)*viewMatrix).xyz/max(fl_,1e-3);float fh_=cameraPosition.y+fw_.y*fl_;
 vec3 fd_=normalize(vec3(fw_.x,.012,fw_.z)),fs_=fogColor[3].xyz;
 float fz_=dot(normalize(fw_.xz+1e-4),normalize(fs_.xz+1e-4))*.5+.5;fz_*=fz_;fz_*=mix(fz_,1.,.25);
 float fm_=max(dot(fd_,fs_),0.),f4_=fm_*fm_;f4_*=f4_;float f8_=f4_*f4_;
 vec3 fc_=mix(fogColor[0].xyz,fogColor[1].xyz,fz_)+fogColor[2].xyz*(.28*f4_+.55*f8_*f8_*f8_);
 float fr_=fogDensity*fl_*mix(1.,.62,smoothstep(12.,95.,fh_)*fogColor[3].w);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,fc_,1.-exp(-fr_*fr_));}
#endif
`;
/* ---- glow mask. In the main picture the alpha of a solid surface says how much it shines by its own light; pictures drawn without haze (icons, portraits) keep a normal alpha ---- */
C.opaque_fragment=C.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',`
gl_FragColor = vec4( outgoingLight, diffuseColor.a );
#if defined(OPAQUE) && defined(USE_FOG)
 #if defined(STANDARD)||defined(LAMBERT)||defined(PHONG)||defined(TOON)
 gl_FragColor.a=smoothstep(.85,1.25,dot(totalEmissiveRadiance,vec3(.2126,.7152,.0722)));
 #else
 gl_FragColor.a=smoothstep(1.,1.4,dot(outgoingLight,vec3(.2126,.7152,.0722)));
 #endif
#endif`);
/* ---- lamps. Every shader is built for all of them (see lampRig), but a point of the picture only pays for those that reach it: by day that is none, in a lit street one or two of seven */
{const L=C.lights_fragment_begin,a=L.indexOf('#if ( NUM_POINT_LIGHTS > 0 ) &&'),b=L.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) &&');if(a<0||b<a)throw new Error('gfx: lamps');C.lights_fragment_begin=L.slice(0,a)+L.slice(a,b).replace(/RE_Direct\( directLight,/g,'if ( directLight.visible ) RE_Direct( directLight,')+L.slice(b)}
const el=new Float32Array(16),want=new THREE.Color();let flat=false;
/** make a scene's fog feed the haze above */
export function skyFog(fog){const own=THREE.Color.prototype.getRGB;fog.color.getRGB=function(t,cs){own.call(this,t,cs);t.elements=el;return t};return fog}
/** call right after the sky has been brought up to date, and again right before drawing (then with true) */
export function fogSync(fog,last){if(!last){want.copy(fog.color);return}const u=skyUniforms,c=fog.color,s=u.uSkySun.value;flat=Math.abs(c.r-want.r)+Math.abs(c.g-want.g)+Math.abs(c.b-want.b)>1e-3;const put=(i,q)=>{el[i]=q.r;el[i+1]=q.g;el[i+2]=q.b};
  if(flat){put(0,c);put(4,c);el[8]=el[9]=el[10]=0;el[15]=0}else{const f=u.uFlash.value;put(0,u.uSkyHor.value);put(4,u.uSkyGlow.value);put(8,u.uSkyMie.value);for(const i of[0,4]){el[i]+=f*.1;el[i+1]+=f*.11;el[i+2]+=f*.14}el[15]=1}el[12]=s.x;el[13]=s.y;el[14]=s.z}
/* ---- bloom only where something shines ---- */
export function glowOnly(bloom,threshold=1.2){const m=bloom.materialHighPassFilter;m.fragmentShader=`uniform sampler2D tDiffuse;uniform vec3 defaultColor;uniform float defaultOpacity,luminosityThreshold,smoothWidth;varying vec2 vUv;
 void main(){vec4 t=clamp(texture2D(tDiffuse,vUv),0.,60000.);float v=dot(t.rgb,vec3(.2126,.7152,.0722));float a=smoothstep(luminosityThreshold,luminosityThreshold+smoothWidth,v)*min(t.a,1.);vec3 c=t.rgb*min(1.,9./max(v,1e-3));gl_FragColor=vec4(c*a,1.);}`;m.needsUpdate=true;bloom.threshold=threshold;bloom.highPassUniforms.smoothWidth.value=.5;return bloom}
/* ---- contact shadows ---- */
const MAX=96;
export class Contact{
  constructor(scene){const g=new THREE.InstancedBufferGeometry(),q=new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2);g.index=q.index;g.setAttribute('position',q.attributes.position);this.a=new THREE.InstancedBufferAttribute(new Float32Array(MAX*4),4);this.b=new THREE.InstancedBufferAttribute(new Float32Array(MAX*4),4);this.c=new THREE.InstancedBufferAttribute(new Float32Array(MAX*3),3);for(const[n,a]of[['aP',this.a],['aS',this.b],['aN',this.c]]){a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(n,a)}
    this.m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-8,blending:THREE.CustomBlending,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,toneMapped:false,
      vertexShader:`attribute vec4 aP,aS;attribute vec3 aN;varying vec2 vU;varying float vK;void main(){vU=position.xz;float c=cos(aP.w),s=sin(aP.w);vec3 f=vec3(s,0.,c),n=normalize(aN);vec3 r=normalize(cross(n,f));f=cross(r,n);vec4 p=viewMatrix*vec4(aP.xyz+n*.012+r*position.x*aS.x+f*position.z*aS.y,1.);vK=aS.z*smoothstep(46.,30.,-p.z);gl_Position=projectionMatrix*p;}`,
      fragmentShader:`varying vec2 vU;varying float vK;void main(){float r=dot(vU,vU);if(r>1.)discard;float a=1.-r;a*=a;float k=vK*(.62*a+.38*a*a*a);gl_FragColor=vec4(vec3(1.-k*.96,1.-k*.94,1.-k*.9),1.);}`}));this.m.frustumCulled=false;this.m.renderOrder=2;this.m.name='contact';scene.add(this.m);this.n=0}
  begin(cam){this.n=0;this.cx=cam.x;this.cy=cam.y;this.cz=cam.z}
  /** p = where it touches, yaw, half width, half length, darkness 0..1, up vector (optional) */
  add(x,y,z,yaw,w,l,k,nx=0,ny=1,nz=0){if(this.n>=MAX||k<.02||Math.abs(x-this.cx)+Math.abs(z-this.cz)>62)return;const i=this.n++,A=this.a.array,B=this.b.array,N=this.c.array;A[i*4]=x;A[i*4+1]=y;A[i*4+2]=z;A[i*4+3]=yaw;B[i*4]=w;B[i*4+1]=l;B[i*4+2]=k;N[i*3]=nx;N[i*3+1]=ny;N[i*3+2]=nz}
  end(){const n=this.n;this.m.geometry.instanceCount=n;this.m.visible=n>0;if(!n)return;for(const[a,s]of[[this.a,4],[this.b,4],[this.c,3]]){a.clearUpdateRanges();a.addUpdateRange(0,n*s);a.needsUpdate=true}}
}
/* ---- one warm key light: it sits in the nearest fire or lamp and throws real shadows, against the cool fill of the night ---- */
export class KeyLight{
  constructor(scene,size=1024){const l=this.l=new THREE.SpotLight(0xffa05a,0,16,1.0,.6,1.5);l.castShadow=true;l.shadow.mapSize.set(size,size);l.shadow.camera.near=.25;l.shadow.camera.far=12;l.shadow.bias=-.0012;l.shadow.normalBias=.035;l.shadow.autoUpdate=false;l.shadow.needsUpdate=true;l.position.set(0,-60,0);scene.add(l,l.target);this.src=null;this.k=0;this.aim=V();this.fr=0;this.acc=0}
  /** find(focus) -> [x,y,z,strength,colour] of the source to use, or null */
  update(dt,t,focus,find,on){if((this.acc-=dt)<=0){this.acc=.25;const s=on?find(focus):null;this.next=s}
    const l=this.l,n=this.next;if(this.src!==n&&(!this.src||!n||this.src[0]!==n[0]||this.src[2]!==n[2])){this.k-=dt*2.6;if(this.k<=0){this.k=0;this.src=n;if(n){l.color.set(n[4]||0xffa05a);this.aim.set(focus.x,focus.y+.7,focus.z)}}}else if(this.src)this.k=Math.min(1,this.k+dt*1.8);
    const s=this.src;if(!s||this.k<=0){l.intensity=0;return 0}const f=.88+.07*Math.sin(t*9.1)*Math.sin(t*5.3)+.05*Math.sin(t*21.);l.intensity=26*Math.min(1.8,s[3]||1)*this.k*this.k*f;l.position.set(s[0]+.02*Math.sin(t*7.),s[1]+.12+.015*Math.sin(t*11.),s[2]+.02*Math.cos(t*8.));
    this.aim.x+=(focus.x-this.aim.x)*Math.min(1,dt*3);this.aim.z+=(focus.z-this.aim.z)*Math.min(1,dt*3);this.aim.y+=(focus.y+.7-this.aim.y)*Math.min(1,dt*3);l.target.position.copy(this.aim);const dx=this.aim.x-s[0],dz=this.aim.z-s[2];if(dx*dx+dz*dz<.6){l.target.position.y=s[1]-3}l.target.updateMatrixWorld();return this.k}
}

/* ---- lights. The number of lights a picture is drawn with is part of every shader, so one lantern more or less used to rebuild them all: a freeze of many seconds. Now exactly LAMPS of them count, always: the ones that matter most from where the camera stands, and dark stand-ins when there are fewer ---- */
const LAMPS=7,all=new Set(),pads=[],pick=[],lp=new THREE.Vector3();
/** makes a point light that only shines when lampRig lets it */
export const lamp=(T,...a)=>{const l=new T.PointLight(...a);l.layers.mask=0;l.userData.w=0;all.add(l);return l};globalThis.__lamp=lamp;
const shown=(l,scene)=>{let o=l;while(o){if(o.visible===false)return false;if(o===scene)return true;o=o.parent}return false};
/** call before each picture and before shaders are built */
export function lampRig(scene,cam){while(pads.length<LAMPS){const l=new THREE.PointLight(0,0,1,2);l.layers.mask=0;l.position.y=-500;scene.add(l);pads.push(l)}
  pick.length=0;for(const l of all){l.layers.mask=0;if(!(l.intensity>.01)||!shown(l,scene))continue;l.getWorldPosition(lp);const d=lp.distanceTo(cam.position),R=l.distance||60;if(d>R+90)continue;l.userData.s=l.intensity*Math.min(1,900/(d*d+60))*(l.userData.on?1.25:1);pick.push(l)}
  pick.sort((a,b)=>b.userData.s-a.userData.s);const n=Math.min(LAMPS,pick.length);for(const l of all)l.userData.on=false;for(let i=0;i<n;i++){pick[i].layers.mask=1;pick[i].userData.on=true}for(let i=0;i<pads.length;i++)pads[i].layers.mask=i<LAMPS-n?1:0}
/** build shaders for the picture the game really draws (linear, half float), not for the bare canvas */
let tiny=null;export function likeGame(r,f){tiny??=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:4});const o=r.getRenderTarget();r.setRenderTarget(tiny);try{return f()}finally{r.setRenderTarget(o)}}
