# BLACK TIDE crest: skull captain, crossed cutlasses, black-sailed galleon bow-on, waves, iron and gold compass ring
import math,random
R=random.Random(7)
def P(pts,close=True):return 'M'+'L'.join('%.1f %.1f'%p for p in pts)+('Z' if close else '')
mir=lambda d:'<g transform="matrix(-1 0 0 1 1024 0)">'+d+'</g>'
both=lambda d:d+mir(d)
defs='''<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#07131c"/><stop offset=".32" stop-color="#123440"/><stop offset=".52" stop-color="#5a5a48"/><stop offset=".63" stop-color="#d9782c"/><stop offset=".70" stop-color="#f3b355"/><stop offset=".72" stop-color="#10303a"/><stop offset="1" stop-color="#041018"/></linearGradient>
<radialGradient id="glow" cx=".5" cy=".62" r=".55"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".95"/><stop offset=".35" stop-color="#f08a34" stop-opacity=".5"/><stop offset="1" stop-color="#f08a34" stop-opacity="0"/></radialGradient>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe3a0"/><stop offset=".25" stop-color="#d49a3c"/><stop offset=".5" stop-color="#7c4d16"/><stop offset=".72" stop-color="#e2ae52"/><stop offset="1" stop-color="#5a3510"/></linearGradient>
<linearGradient id="iron" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5d666b"/><stop offset=".3" stop-color="#2b3135"/><stop offset=".6" stop-color="#15191c"/><stop offset="1" stop-color="#3a4247"/></linearGradient>
<linearGradient id="steel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#eef4f6"/><stop offset=".45" stop-color="#9fb0b8"/><stop offset=".5" stop-color="#5b6b74"/><stop offset="1" stop-color="#c4d2d8"/></linearGradient>
<linearGradient id="bone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8d8168"/><stop offset=".22" stop-color="#e9dfc4"/><stop offset=".6" stop-color="#d2c29c"/><stop offset="1" stop-color="#8a7552"/></linearGradient>
<linearGradient id="sail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2229"/><stop offset=".5" stop-color="#39444c"/><stop offset="1" stop-color="#6a6156"/></linearGradient>
<linearGradient id="hat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#23272c"/><stop offset=".6" stop-color="#0e1013"/><stop offset="1" stop-color="#050607"/></linearGradient>
<linearGradient id="hull" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#53331b"/><stop offset="1" stop-color="#1a0f08"/></linearGradient>
<radialGradient id="eye"><stop offset="0" stop-color="#fff0b0"/><stop offset=".3" stop-color="#ff9a2e"/><stop offset=".7" stop-color="#b3300c" stop-opacity=".7"/><stop offset="1" stop-color="#b3300c" stop-opacity="0"/></radialGradient>
<linearGradient id="wav" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f7f86"/><stop offset=".5" stop-color="#12454f"/><stop offset="1" stop-color="#06202a"/></linearGradient>
<linearGradient id="wav2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c5a63"/><stop offset="1" stop-color="#041821"/></linearGradient>
<clipPath id="disc"><circle cx="512" cy="530" r="392"/></clipPath>
<filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="#000" flood-opacity=".7"/></filter></defs>'''
o=[]
# ---- compass star behind the ring
def spike(a,r0,r1,w):
    s,c=math.sin(a),-math.cos(a);cx,cy=512,530;tip=(cx+s*r1,cy+c*r1);b=(cx+s*r0,cy+c*r0);l=(b[0]+c*w,b[1]-s*w);r=(b[0]-c*w,b[1]+s*w)
    return '<path d="%s" fill="#e7b75c"/><path d="%s" fill="#6d4214"/>'%(P([tip,b,l]),P([tip,b,r]))
star=''.join(spike(i*math.pi/4+math.pi/8*0,400,(500 if i%2==0 else 478),34 if i%2==0 else 24) for i in range(8) if i!=0)
o.append('<g filter="url(#sh)">'+star+'</g>')
o.append('<circle cx="512" cy="530" r="394" fill="url(#sky)"/><circle cx="512" cy="530" r="394" fill="url(#glow)"/>')
# ---- clouds
cl=''
for y,op in((300,.35),(395,.45),(470,.5)):
    x=100
    while x<930:
        w=R.uniform(120,260);cl+='<path d="M%.0f %.0fq%.0f -26 %.0f 0q%.0f 10 -%.0f 0z" fill="#07151c" opacity="%.2f"/>'%(x,y+R.uniform(-22,22),w/2,w,-w/2,w,op);x+=w*R.uniform(.7,1.2)
o.append('<g clip-path="url(#disc)">'+cl+'</g>')
# ---- the galleon, bow on
def sail(cx,y0,y1,w0,w1,b=1.0,tone='url(#sail)'):
    h=y1-y0;x0,x1=cx-w0/2,cx+w0/2;X0,X1=cx-w1/2,cx+w1/2
    d='M%.1f %.1fL%.1f %.1fC%.1f %.1f %.1f %.1f %.1f %.1fQ%.1f %.1f %.1f %.1fC%.1f %.1f %.1f %.1f %.1f %.1fZ'%(x0,y0,x1,y0,x1+16*b,y0+h*.35,X1+20*b,y0+h*.75,X1,y1,cx,y1-h*.26,X0,y1,X0-20*b,y0+h*.75,x0-16*b,y0+h*.35,x0,y0)
    s='<path d="%s" fill="%s"/>'%(d,tone)
    n=5
    for i in range(1,n):
        t=i/n;xa=x0+(x1-x0)*t;xb=X0+(X1-X0)*t;yb=y1-h*.26*4*t*(1-t)*.5;s+='<path d="M%.1f %.1fQ%.1f %.1f %.1f %.1f" stroke="#050709" stroke-width="2.2" fill="none" opacity=".75"/>'%(xa,y0+3,xa+(xa-cx)*.16,y0+h*.5,xb,yb)
    # light from below and the left edge
    s+='<path d="M%.1f %.1fQ%.1f %.1f %.1f %.1f" stroke="#e98a3a" stroke-width="4" fill="none" opacity=".85"/>'%(X0,y1,cx,y1-h*.26,X1,y1)
    s+='<path d="M%.1f %.1fC%.1f %.1f %.1f %.1f %.1f %.1f" stroke="#7d8d96" stroke-width="3" fill="none" opacity=".8"/>'%(x0,y0,x0-16*b,y0+h*.35,X0-20*b,y0+h*.75,X0,y1)
    s+='<path d="M%.1f %.1fL%.1f %.1f" stroke="#2a180c" stroke-width="11" stroke-linecap="round"/><path d="M%.1f %.1fL%.1f %.1f" stroke="#8b5a2c" stroke-width="3" stroke-linecap="round"/>'%(x0-16,y0,x1+16,y0,x0-14,y0-3,x1+14,y0-3)
    return s
ship='<path d="M512 60V600" stroke="#24150b" stroke-width="16"/><path d="M508 60V600" stroke="#7a4d25" stroke-width="4"/>'
side='<path d="M330 150V600" stroke="#24150b" stroke-width="11"/>'+sail(322,176,270,120,160)+sail(316,280,410,176,214)+'<path d="M330 150l-46 12 46 14z" fill="#a51c1c"/>'
# stays
side+=''.join('<path d="M512 84L%d 640" stroke="#0b0d10" stroke-width="2.4" opacity=".8"/>'%x for x in(262,300))
hull=both('<path d="M512 560L300 560C292 640 330 760 420 850L512 880Z" fill="url(#hull)"/><path d="M512 590L300 584l2 18L512 612z" fill="#c98d3a"/><path d="M512 660L309 646l5 16L512 682z" fill="#8a5a24"/>'+''.join('<path d="M%d %dl34 2 2 30-32-3z" fill="#050302"/><path d="M%d %dl30 2 1 5-31-2z" fill="#ff9a3a"/>'%(x,y,x+2,y+25) for x,y in((322,612),(372,616))))
flag='<path d="M512 58c44-22 66 16 112-6-10 26-8 34 2 52-46 16-70-12-114 4z" fill="#a51c1c"/><path d="M512 58c44-22 66 16 112-6-3 8-5 14-5 20-44 16-66-16-107 2z" fill="#d83a2c"/>'
o.append('<g>'+both(side)+ship+flag+sail(512,120,212,200,262,.7)+sail(512,222,372,290,372,.9)+hull+'</g>')
# ---- crossed cutlasses
def cutlass():
    # along -y from the grip at (0,0), blade up to y=-620, curved
    b='M-17 -58C-24 -250 -18 -600 34 -930C20 -640 26 -250 21 -58Z'
    return '<path d="%s" fill="url(#steel)"/><path d="M-17 -58C-24 -250 -18 -600 34 -930C2 -640 0 -250 1 -58Z" fill="#f3f8f9" opacity=".75"/><path d="M6 -80C4 -240 6 -520 22 -700" stroke="#4e5e68" stroke-width="4" fill="none"/><path d="M-17 -58C-24 -250 -18 -600 34 -930" stroke="#fff" stroke-width="3" fill="none"/>'%b+\
     '<path d="M-60 -66C-30 -44 30 -44 62 -70C58 -40 34 -30 20 -28L-20 -28C-42 -32 -58 -44 -60 -66Z" fill="url(#gold)" stroke="#3a220a" stroke-width="3"/><path d="M58 -62C84 -10 66 56 14 78" stroke="url(#gold)" stroke-width="13" fill="none"/><path d="M58 -62C84 -10 66 56 14 78" stroke="#fff0b8" stroke-width="3" fill="none" opacity=".7"/>'+\
     '<rect x="-15" y="-32" width="30" height="104" rx="9" fill="#2b1710"/>'+''.join('<path d="M-15 %dL15 %d" stroke="#d6a24a" stroke-width="4"/>'%(y,y+9) for y in range(-20,66,15))+'<circle cx="0" cy="84" r="20" fill="url(#gold)" stroke="#3a220a" stroke-width="3"/>'
sw='<g transform="translate(214 868) rotate(40)" filter="url(#sh)">'+cutlass()+'</g>'
o.append(mir(sw)+sw)
RING='''<g filter="url(#sh)"><path fill-rule="evenodd" d="M512 92a438 438 0 1 0 .1 0zM512 142a388 388 0 1 1 -.1 0z" fill="url(#iron)"/></g>
<circle cx="512" cy="530" r="434" fill="none" stroke="url(#gold)" stroke-width="13"/><circle cx="512" cy="530" r="391" fill="none" stroke="url(#gold)" stroke-width="9"/><circle cx="512" cy="530" r="426" fill="none" stroke="#0a0c0e" stroke-width="3"/>'''
t=''
for i in range(72):
    a=i*math.pi/36;L=22 if i%6 else 0
    if L:t+='<path d="M%.1f %.1fL%.1f %.1f" stroke="#c9963f" stroke-width="3.4"/>'%(512+math.sin(a)*402,530-math.cos(a)*402,512+math.sin(a)*(402+(18 if i%3==0 else 11)),530-math.cos(a)*(402+(18 if i%3==0 else 11)))
    else:t+='<circle cx="%.1f" cy="%.1f" r="9" fill="url(#gold)" stroke="#1a0f05" stroke-width="2"/>'%(512+math.sin(a)*412,530-math.cos(a)*412)
# the ring runs under the sails at the top and over everything else: it is drawn before the ship's upper part
i_ship=[i for i,q in enumerate(o) if 'V600' in q][0];o.insert(i_ship,RING+t)
# ---- waves
def wave(y,amp,n,fill,edge,ph=0,h=420):
    x=60;w=(1024-120)/n;d='M40 1000L40 %d'%y;foam=''
    for i in range(n):
        x0=60+i*w+ph;d+='C%.0f %.0f %.0f %.0f %.0f %.0f'%(x0+w*.25,y+8,x0+w*.42,y-amp*.7,x0+w*.70,y-amp)+'C%.0f %.0f %.0f %.0f %.0f %.0f'%(x0+w*.92,y-amp*1.06,x0+w*1.0,y-amp*.66,x0+w*.90,y-amp*.42)+'C%.0f %.0f %.0f %.0f %.0f %.0f'%(x0+w*.80,y-amp*.5,x0+w*.78,y-amp*.08,x0+w,y)
        foam+='<path d="M%.0f %.0fC%.0f %.0f %.0f %.0f %.0f %.0fC%.0f %.0f %.0f %.0f %.0f %.0f" fill="none" stroke="%s" stroke-width="7" stroke-linecap="round"/>'%(x0+w*.34,y-amp*.42,x0+w*.45,y-amp*.8,x0+w*.58,y-amp*.98,x0+w*.70,y-amp,x0+w*.92,y-amp*1.06,x0+w*1.0,y-amp*.66,x0+w*.90,y-amp*.42,edge)
        foam+='<path d="M%.0f %.0fQ%.0f %.0f %.0f %.0f" fill="none" stroke="%s" stroke-width="3.4" opacity=".55" stroke-linecap="round"/>'%(x0+w*.30,y-amp*.10,x0+w*.46,y-amp*.52,x0+w*.66,y-amp*.66,edge)
    return '<path d="%sL1000 1000Z" fill="%s"/>%s'%(d,fill,foam)
o.append('<g clip-path="url(#disc)">'+wave(800,74,5,'url(#wav2)','#7fb9b6',-40)+'</g>')
# ---- skull
sk='''<path d="M512 420C590 420 652 470 654 556C655 596 640 620 636 640C634 658 640 676 622 690C604 702 594 704 590 722L584 772C582 800 556 822 512 824Z" fill="url(#bone)"/>
<path d="M654 556C655 596 640 620 636 640C634 658 640 676 622 690C604 702 594 704 590 722L584 772C582 800 556 822 512 824L512 806C546 800 562 788 564 766L570 716C574 694 590 690 604 680C616 668 612 652 616 636C622 612 634 592 654 556Z" fill="#6f5c3d" opacity=".55"/>
<path d="M526 604C540 582 600 566 632 580C640 606 626 646 598 656C566 664 534 646 526 604Z" fill="#140a06"/>
<path d="M516 586C548 578 600 548 646 560C640 572 636 580 632 584C600 572 548 586 524 606Z" fill="#f4ecd4"/><path d="M516 586C548 578 600 548 646 560" stroke="#6b5838" stroke-width="4" fill="none"/>
<path d="M512 640C520 640 536 676 538 692C538 704 524 702 512 692Z" fill="#170c07"/>
<path d="M620 668C600 676 580 688 566 708C556 700 540 704 528 712" stroke="#7d6946" stroke-width="5" fill="none"/>
<path d="M512 724L574 718L571 744L512 750Z" fill="#170c07"/><path d="M512 772L568 764L564 786L512 794Z" fill="#170c07"/>'''
for i,x in enumerate((512,527,542,556)):
    w=14-i*.6;sk+='<path d="M%.1f 716h%.1fl-1 %d q-%.1f 7 -%.1f 0z" fill="#efe5c8" stroke="#5e4c30" stroke-width="2"/>'%(x+1,w,34-i*3,w/2,w-2)
    sk+='<path d="M%.1f 792h%.1fl-1 -%d q-%.1f -6 -%.1f 0z" fill="#d9cba6" stroke="#5e4c30" stroke-width="2"/>'%(x+1,w,30-i*2,w/2,w-2)
sk+='<path d="M560 470C590 480 618 500 628 528" stroke="#fffbe9" stroke-width="5" fill="none" opacity=".6" stroke-linecap="round"/>'
crack='<path d="M452 500l16 26-12 16 20 30" stroke="#4b3a22" stroke-width="5" fill="none" stroke-linejoin="round"/>'
eyes=both('<circle cx="586" cy="616" r="34" fill="url(#eye)"/><circle cx="586" cy="616" r="7" fill="#fffbe0"/>')
o.append('<g filter="url(#sh)">'+both(sk)+crack+eyes+'</g>')
# ---- tricorn
hat='''<path d="M512 330C580 326 622 372 636 470L512 486Z" fill="url(#hat)"/>
<path d="M512 470C590 462 680 440 744 372C764 352 790 348 806 356C796 420 740 500 660 536C612 556 556 548 512 566Z" fill="url(#hat)"/>
<path d="M806 356C796 420 740 500 660 536C612 556 556 548 512 566" fill="none" stroke="url(#gold)" stroke-width="13"/><path d="M806 356C796 420 740 500 660 536C612 556 556 548 512 566" fill="none" stroke="#fff0b8" stroke-width="3" opacity=".75"/>
<path d="M512 470C590 462 680 440 744 372" fill="none" stroke="#8d99a2" stroke-width="5"/><path d="M512 330C580 326 622 372 636 470" fill="none" stroke="#6d7982" stroke-width="5"/>'''
badge='<circle cx="512" cy="506" r="30" fill="url(#gold)" stroke="#2c1a08" stroke-width="4"/><path d="M490 512c8-18 26-24 36-10 4 7-4 12-9 7 0 12 13 14 21 3-6 20-38 22-48 0z" fill="#26160a"/>'
o.append('<g filter="url(#sh)">'+both(hat)+badge+'</g>')
o.append('<g clip-path="url(#disc)">'+wave(884,72,4,'url(#wav)','#cfeae4',-110)+wave(938,56,5,'url(#wav2)','#8cc4c0',-60)+'</g>')
o.append('<path d="M196 756A392 392 0 0 0 828 756" fill="none" stroke="url(#gold)" stroke-width="9" transform="translate(0 0)" opacity="0"/>')
svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">'+defs+''.join(o)+'</svg>'
open('crest.svg','w').write(svg);print(len(svg))

# small sizes: skull, hat and blades only
ic=defs+'<g transform="translate(512 512) scale(1.0) translate(-512 -530)">'+'<circle cx="512" cy="530" r="470" fill="url(#iron)"/><circle cx="512" cy="530" r="430" fill="url(#sky)"/><circle cx="512" cy="530" r="430" fill="url(#glow)"/><circle cx="512" cy="530" r="456" fill="none" stroke="url(#gold)" stroke-width="34"/></g>'
ic+='<g transform="translate(512 545) scale(1.34) translate(-512 -590)">'+mir(sw)+sw+both(sk)+both('<circle cx="586" cy="616" r="44" fill="url(#eye)"/><circle cx="586" cy="616" r="15" fill="#fffbe0"/>')+both(hat.replace('stroke-width="13"','stroke-width="22"'))+'</g>'
open('icon_small.svg','w').write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">'+ic+'</svg>')

tn=defs+'<circle cx="512" cy="512" r="500" fill="#0c1a22"/><circle cx="512" cy="512" r="478" fill="none" stroke="url(#gold)" stroke-width="44"/><circle cx="512" cy="512" r="455" fill="url(#glow)"/>'
tn+='<g transform="translate(512 520) scale(1.62) translate(-512 -590)">'+both(sk)+both('<circle cx="586" cy="616" r="50" fill="url(#eye)"/><circle cx="586" cy="616" r="22" fill="#fffbe0"/>')+both(hat.replace('stroke-width="13"','stroke-width="26"'))+'</g>'
open('icon_tiny.svg','w').write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">'+tn+'</svg>')
