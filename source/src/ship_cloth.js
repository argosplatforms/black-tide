/* What wind, shot and fire do to canvas: patches sewn on with sailmaker's twine, a torn or cut foot, scorched edges, a border of painted fangs.
   One piece of GLSL for the galleon's sails and those of the ten other hulls. uWr = (patches 0..1, torn 0..1, singed 0..1, border 0 none 1 fangs 2 bat-wing cut with a gilt edge 3 bolt rope and iron cringles) */
export const WEARF=/*glsl*/`uniform vec4 uWr;varying vec2 vWd;
/** q 0..1 across and down the sail. False: there is no cloth here any more */
bool sWear(inout vec3 c,vec2 q,float ph){vec2 m=q*vWd;
 if(uWr.x>.01){vec2 g=m/vec2(1.55,1.35)+ph*3.1,id=floor(g);float h=th(id+ph);if(h<uWr.x*.34){float r=(th(id+7.)-.5)*.8,cs=cos(r),sn=sin(r);vec2 f=(fract(g)-.5)*1.4;f=vec2(f.x*cs-f.y*sn,f.x*sn+f.y*cs);vec2 d=abs(f)-vec2(.20+.20*th(id+3.),.17+.16*th(id+5.));float e=max(d.x,d.y),w=fwidth(e)+.004,k=1.-smoothstep(-w,w,e);c*=1.-.28*smoothstep(.07,.0,abs(e-.02));c=mix(c,c*mix(.55,1.5,th(id+9.))+vec3(.012,.008,.0),k);float al=d.x>d.y?f.y:f.x;c=mix(c,vec3(.52,.44,.30),smoothstep(.016+w,.008,abs(e+.045))*step(.42,fract(al*11.))*.75*smoothstep(.12,.03,w));}}
 float foot=(1.-q.y)*vWd.y,side=min(q.x,1.-q.x)*vWd.x,mid=smoothstep(.0,.16,q.x)*smoothstep(1.,.84,q.x),ed=99.;
 if(uWr.w>1.5&&uWr.w<2.5){float n=max(3.,floor(vWd.x/1.9+.5)),f=abs(fract(q.x*n)-.5)*2.;ed=foot-min(1.15,vWd.y*.16)*sqrt(max(0.,1.-f*f))*mid;}
 if(uWr.y>.01){float n=tn2(vec2(m.x*1.15+ph*5.,ph))*.62+tn2(vec2(m.x*4.1,ph*3.))*.38,n2=tn2(vec2(m.y*1.4+ph*7.,ph+3.));ed=min(ed,foot-uWr.y*(.10+2.3*n*n*n)*mid);ed=min(ed,side-uWr.y*.55*n2*n2*smoothstep(1.6,5.,vWd.x)*smoothstep(0.,.2,q.y)*smoothstep(1.,.86,q.y));}
 if(ed<0.)return false;
 if(ed<9.){c*=mix(.55,1.,smoothstep(0.,.14,ed));if(uWr.z>.01){float b=1.-smoothstep(0.,.75,ed+(tn2(m*2.3+ph)-.5)*.7);c=mix(c,vec3(.020,.013,.010),b*uWr.z);c+=vec3(.16,.045,.008)*uWr.z*smoothstep(.12,.0,abs(b-.32))*.5;}}
 if(uWr.w>.5&&uWr.w<1.5){float t=abs(fract(q.x*max(5.,floor(vWd.x/.85+.5)))-.5)*2.,b=.20+.62*t,w=fwidth(foot)+.01;c=mix(c,cE*(.55+.5*dot(c,vec3(.6))),smoothstep(w,-w,foot-b)*.92*step(.18,q.x*0.+foot+.18));}
 if(uWr.w>1.5&&uWr.w<2.5)c=mix(c,vec3(.52,.33,.10),smoothstep(.17,.13,ed)*smoothstep(.03,.06,ed));
 if(uWr.w>2.5){float b=min(side,min(foot,q.y*vWd.y));c=mix(c,vec3(.23,.165,.10)*(.7+.5*sin((m.x+m.y)*42.)),smoothstep(.13,.10,b));vec2 k=vec2(side-.24,(fract(m.y/1.3)-.5)*1.3);float r=length(k);c=mix(c,vec3(.06,.06,.068),smoothstep(.115,.095,r)*smoothstep(.05,.07,r));}
 return true;}
`;
