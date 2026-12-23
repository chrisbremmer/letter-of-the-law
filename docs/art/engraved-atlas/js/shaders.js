// The engraving. Three stages:
//  1. world pass  -> tint + ink cut in surface space, normal/object/depth, coverage/glow
//  2. sea + sheet -> outlines, water lines, reflections, paper, glow, neatline (one full-screen pass)
//  3. smoke       -> curling plumes over the top
export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DShadow;
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
uniform sampler2D uNoise; float vn(vec2 p){ return textureLod(uNoise,p*(1./64.),0.).r; } // 64 x 64 cells of value noise, baked once
float fbm(vec2 p){ return vn(p)*.55+vn(p*2.13+7.7)*.3+vn(p*4.7+3.1)*.15; }
// Engraved line system. s: distance across the lines in metres, fw: metres per pixel across them,
// P: wanted spacing in pixels, w: darkness 0..1 which swells the line. Every second line dies away as the
// surface recedes, so spacing on the sheet stays even while each line stays fixed to its surface.
float strokes(float s, float fw, float P, float w){
  float lv=log2(P*fw), l0=floor(lv), fr=lv-l0, sp=exp2(l0), k=s/sp, i=floor(k+.5), px=abs(k-i)*sp/fw;
  float hw=w*sp/fw*.5*(1.+fr*.9); hw*=mix(1.,1.-smoothstep(.25,1.,fr),mod(abs(i),2.));
  return clamp(hw-px+.5,0.,1.)*smoothstep(.02,.45,hw);
}`;

const LIGHT = /* glsl */`
uniform mat4 uShM; uniform sampler2DShadow uShS, uShD; uniform sampler3D uVol; uniform vec3 uVolMin, uVolSize, uSun; uniform float uNight, uTime, uPx, uSoft;
float shadowAt(vec3 P, vec3 N, float rnd){
  vec4 c=uShM*vec4(P+N*.09+uSun*.05,1.); vec3 q=c.xyz*.5+.5; if(any(lessThan(q.xy,vec2(.002)))||any(greaterThan(q.xy,vec2(.998)))) return 1.;
  float s=0., a=rnd*6.283; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a)); vec2 o[TAPS]; 
  for(int i=0;i<TAPS;i++){ float r=sqrt((float(i)+.5)/float(TAPS)), t=float(i)*2.39996; vec2 d=R*vec2(cos(t),sin(t))*r*uSoft; s+=texture(uShS,vec3(q.xy+d,q.z)); }
  return min(s/float(TAPS),texture(uShD,vec3(q.xy+R*vec2(uSoft*.4,0.),q.z)));
}
vec2 volume(vec3 P){ vec4 v=texture(uVol,((P-uVolMin)/uVolSize).xzy); // stored as x, z, height
  return vec2(v.r*v.r*4.,v.a); }`;

export const worldVert = /* glsl */`
in vec4 aCol, aAux; in vec2 aUv;
#ifdef PEOPLE
in float aBone, iRow; in vec4 iA,iB,iC,iD,iE; uniform highp sampler2D uBones;
#endif
uniform float uTime;
out vec3 vP, vN, vC; out vec2 vUv; out float vKind, vZ; flat out float vMat, vId, vSeed;
void main(){
  vec3 p=position, n=normal; vC=aCol.rgb/255.; vMat=aCol.a; vUv=aUv; vKind=aAux.z; vId=aAux.x; vSeed=aAux.y;
#ifdef PEOPLE
  int r=int(iRow+.5), b=int(aBone+.5)*3; vec4 m0=texelFetch(uBones,ivec2(b,r),0), m1=texelFetch(uBones,ivec2(b+1,r),0), m2=texelFetch(uBones,ivec2(b+2,r),0);
  vec4 hp=vec4(p,1.); p=vec3(dot(m0,hp),dot(m1,hp),dot(m2,hp)); n=vec3(dot(m0.xyz,n),dot(m1.xyz,n),dot(m2.xyz,n));
  float k=aAux.z; if(k>.5&&k<1.5) vC*=iA.rgb; else if(k>1.5&&k<2.5) vC*=iB.rgb; else if(k>2.5&&k<3.5) vC*=iC.rgb; else if(k>3.5&&k<4.5) vC*=iD.rgb; else if(k>4.5) vC*=iE.rgb;
  vId=10.+mod(vId+iRow*53.,239.); vKind=0.;
#endif
#ifdef FLUTTER
  float f=aAux.w/200.; if(vKind>250.){ p.y+=f*abs(p.x)*.9*sin(uTime*(5.+modelMatrix[3].x*.02)+modelMatrix[3].x*3.); } else if(f>0.){ p.z+=f*.32*sin(uTime*3.4-aUv.x*3.6+modelMatrix[3].x)+f*.1*sin(uTime*6.1-aUv.x*7.); p.y-=f*f*.22; }
#endif
  vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*n); vec4 v=viewMatrix*w; vZ=-v.z; gl_Position=projectionMatrix*v;
}`;

export const worldFrag = /* glsl */`
#define TAPS 4
${COMMON}${LIGHT}
layout(location=0) out vec4 gCol; layout(location=1) out vec4 gDat; layout(location=2) out vec4 gAux; uniform float uClose;
in vec3 vP, vN, vC; in vec2 vUv; in float vKind, vZ; flat in float vMat, vId, vSeed;
vec2 Dx, Dy; // how the surface coordinates change per pixel
float per(vec2 d){ return max(1e-5,length(vec2(dot(Dx,d),dot(Dy,d)))); }
float ln(vec2 d, float off, float T, float w){ float f=per(d)/T, x=dot(vUv,d)/T+off; return clamp(w*.5-abs(fract(x-.5)-.5)/f+.5,0.,1.)*smoothstep(.36,.13,f); }
float seg(float dist, float fw, float w){ return clamp(w*.5-dist/fw+.5,0.,1.); }
void main(){
#ifdef LEAFY
  { float g=abs(dot(normalize(vN),normalize(cameraPosition-vP))); if(g<.46*vn(vUv*7.+vId)+.02) discard; }
#endif
  vec3 N=normalize(vN); int m=int(vMat+.5); Dx=dFdx(vUv); Dy=dFdy(vUv);
  vec3 dpx=dFdx(vP), dpy=dFdy(vP); vec3 base=vC; float ink=0., glow=0., edge=1., mpp=max(length(Dx),length(Dy))+1e-5;
  float lw=1.15*uPx; vec2 U=vUv; float hs=0., rough=0.; vec2 h1=vec2(.7071), h2=vec2(-.2,.98); float hk=1.;
  if(m==1||m==11){ // clay tiles: overlapping scallops, each tile tinted by hand
    vec2 T=m==1?vec2(.27,.34):vec2(.4,.3); float row=floor(U.y/T.y), t=fract(U.y/T.y), c=fract(U.x/T.x+.5*mod(row,2.))-.5, col=floor(U.x/T.x+.5*mod(row,2.));
    float cv=m==1?c*c*1.9:.0, d=(t-cv)*T.y, below=step(t,cv); float f=per(vec2(0,1)); float r=h21(vec2(row-below,col+7.));
    float vis=smoothstep(.5,.2,f/T.y); ink=seg(abs(d),f,lw*(.75+.9*r))*vis; if(m==11||t>cv) ink=max(ink,seg((.5-abs(c))*T.x,per(vec2(1,0)),lw*.8)*vis*step(t,.8)*step(.35,r));
    base*=mix(1.,.84+.3*r,smoothstep(.6,.1,f/T.y)); base*=.93+.14*fbm(U*.6+vId); ink*=.85; h1=vec2(1.,0.); h2=vec2(.7071,.7071); 
    base=mix(base,vec3(.55,.60,.42),.4*smoothstep(.62,.85,fbm(U*.9+vId*3.1))); // moss
  } else if(m==2||m==8){ vec2 T=m==2?vec2(.78,.4):vec2(.34,.13); float row=floor(U.y/T.y), o=h11(row+vId)*.6+.5*mod(row,2.), col=floor(U.x/T.x+o), r=h21(vec2(col,row)+vId);
    float a=ln(vec2(0,1),0.,T.y,lw*.8), b=ln(vec2(1,0),o,T.x,lw*.8); ink=max(a*step(.22,h21(vec2(col,row+.3))),b*step(.3,r))*.8; base*=mix(1.,.9+.18*r,smoothstep(.4,.1,per(vec2(0,1))/T.y)); base*=.95+.1*fbm(U*.7+vId); h1=vec2(.62,.785); h2=vec2(.98,-.2);
  } else if(m==3){ float r=h11(floor(U.x/.24)+vId); ink=ln(vec2(1,0),0.,.24,lw*.75)*.8; vec2 g=vec2(U.x*1.+.05*vn(vec2(U.x*3.,U.y*1.7+r*9.)),U.y); float f=per(vec2(1,0)); float q=abs(fract(g.x/.06)-.5)*.06; ink=max(ink,seg(q,f,lw*.45)*smoothstep(.018,.007,f)*step(.45,vn(vec2(U.x*17.,U.y*2.3)))); base*=.9+.2*r; h1=vec2(1,0); h2=vec2(.5,.866);
  } else if(m==4){ float slope=1.-N.y; h1=vec2(0,1); h2=vec2(.8,-.6); float grass=smoothstep(20.,60.,vKind)*(1.-smoothstep(130.,170.,vKind)), pav=1.-smoothstep(6.,34.,vKind), wall=smoothstep(214.,232.,vKind), rock=smoothstep(130.,175.,vKind)*(1.-wall), fld=smoothstep(80.,115.,vKind)*(1.-smoothstep(125.,150.,vKind));
    base*=.93+.15*fbm(U*.35);
    if(pav>.01){ vec2 T=vec2(.42,.36), W=U+.1*vec2(vn(U*1.3),vn(U*1.3+9.)); float row=floor(W.y/T.y), t=fract(W.y/T.y), x=W.x/T.x+.5*mod(row,2.), c=fract(x)-.5, r=h21(vec2(floor(x),row)); float f=per(vec2(0,1)); ink=seg(abs(t-c*c*1.7)*T.y,f,lw*.8)*pav*smoothstep(.42,.16,f/T.y)*step(.24,r)*.75; base*=mix(1.,.92+.14*r,pav*smoothstep(.4,.15,f/T.y));
      if(vP.y<1.75&&vP.z>-7.5){ vec2 F=vec2(1.75,1.2), Q=U+.05*vec2(vn(U*.9),vn(U*.9+5.)); float rw=floor(Q.y/F.y), xx=Q.x/F.x+h11(rw)*.7+.5*mod(rw,2.), rr=h21(vec2(floor(xx),rw)); float a=seg(abs(fract(Q.y/F.y-.5)-.5)*F.y,f,lw*.95)*step(.12,vn(Q*2.1)), b2=seg(abs(fract(xx-.5)-.5)*F.x,per(vec2(1,0)),lw*.95)*step(.15,vn(Q*2.1+4.)); ink=max(ink*.35,max(a,b2)*pav); base*=mix(1.,.88+.20*rr,pav); base*=1.-.10*smoothstep(.55,.8,fbm(U*.4+7.))*pav; } }
    if(fld>.01){ float a=.35+floor((U.x+200.)/26.)*.5; vec2 d=vec2(-sin(a),cos(a)); ink=max(ink,ln(d,.05*vn(U*.8),.62,lw)*fld*.8*step(.2,vn(U*vec2(1.7,1.1)))); }
    if(grass>.01){ vec2 C=floor(U/.85), q=U-(C+.5)*.85-(vec2(h21(C),h21(C+3.))-.5)*.4; float f=mpp, on=step(.6,vn(C*.31)*.7+h21(C+9.)*.5); for(int i=-1;i<=1;i++){ float X=q.x-float(i)*(.05+.05*(-q.y)*3.); ink=max(ink,seg(abs(X),f,lw*.8)*step(-.2+.05*abs(float(i)),q.y)*step(q.y,.02)*on*grass*smoothstep(.11,.05,f)*(1.-fld)); } }
    if(rock>.01){ float a=vn(vec2(U.x+U.y,vP.y*.8)*2.4), f=max(length(dpx),length(dpy)); ink=max(ink,seg(abs(a-.5)*.32,f,lw)*rock*.7*step(.5,vn(U*1.7+3.))); }
    if(wall>.01){ vec2 T=vec2(.72,.36), W=vec2(abs(N.x)>abs(N.z)?vP.z:vP.x,vP.y); float row=floor(W.y/T.y), x=W.x/T.x+h11(row)*.6+.5*mod(row,2.), r=h21(vec2(floor(x),row)), f=max(length(dpx),length(dpy)); ink=max(ink,max(seg((.5-abs(fract(W.y/T.y)-.5))*T.y,f,lw*.8),seg((.5-abs(fract(x)-.5))*T.x,f,lw*.8)*step(.25,r))*wall*.8*smoothstep(.4,.15,f/T.y)); base*=mix(1.,.86+.22*r,wall); }
    hs=vP.y*1.25+(vP.z*.42+vP.x*.16)*(1.-.94*wall); hk=0.;
  } else if(m==5){ // foliage: loose scalloped strokes, clumped and skipped the way a burin does leaves
    vec2 W=U+.16*vec2(vn(U*4.+vId),vn(U*4.+vId+9.)), T=vec2(.26,.20); float row=floor(W.y/T.y), t=fract(W.y/T.y), x=W.x/T.x+.5*mod(row,2.)+h11(row+vId), c=fract(x)-.5, r=h21(vec2(floor(x),row)+vId), f=max(per(vec2(0,1)),per(vec2(1,0))*.7);
    float d=(t-.12-c*c*2.6)*T.y; ink=seg(abs(d),f,lw*(.7+.8*r))*step(.36,r)*smoothstep(.5,.2,f/T.y); base*=mix(1.,.80+.34*h21(vec2(floor(x),row-step(d,0.))+vId),smoothstep(.6,.15,f/T.y)); base*=.9+.2*vn(U*1.3+vId); rough=.5; h1=vec2(.35,.94); h2=vec2(.9,-.3);
  } else if(m==6){ float a=max(ln(vec2(1,0),.5,.26,lw*1.1),ln(vec2(0,1),.0,.3,lw*1.1)); vec3 g=mix(vec3(.36,.44,.46),vec3(.72,.79,.76),smoothstep(.2,.8,vn(vec2(U.x*2.+U.y*3.+vId,vId)))); float on=step(118.,vSeed), fl=.86+.14*sin(uTime*(1.+vSeed*.01)+vSeed); vec3 w=mix(vec3(.13,.16,.23),mix(vec3(1.,.66,.26),vec3(1.,.88,.55),smoothstep(1.1,.1,U.y))*fl,on); base=mix(g,w,uNight); glow=on*uNight*(1.-a*.7); ink=a*.8; edge=.6; h1=vec2(.7071,-.7071);
  } else if(m==7){ float n=vn(vec2(U.x*3.6+vId,U.y*.22+vId)); base*=.93+.12*n; h1=vec2(.34,.94); h2=vec2(.94,-.34); float f=per(vec2(1,0))*3.2; ink=clamp(lw*.4-abs(n-.62)/f+.2,0.,1.)*smoothstep(.3,.1,f)*.55;
  } else if(m==12){ float s=step(.5,fract(U.x/.5+.01)); base=mix(base,vec3(.965,.92,.82),s); ink=ln(vec2(1,0),0.,.25,lw*.55)*.7; h1=vec2(.2,.98); h2=vec2(.9,.3);
  } else if(m==14){ float f=per(vec2(1,.12)); ink=ln(vec2(1.,.12),vn(U*2.)*.5,.09,lw*.7)*.7*step(.35,vn(U*vec2(6.,1.5)+vId)); base*=.88+.24*vn(U*vec2(8.,1.4)+vId); h1=vec2(.2,.98);
  } else if(m==15){ float a=vn(vec2(U.x*1.3+vId,U.y*2.2)); ink=clamp(lw*.6-abs(a-.5)/(mpp*2.4)+.3,0.,1.)*.8; base*=.86+.24*vn(U*2.+vId); h1=vec2(.5,.866); h2=vec2(.9,-.42);
  } else if(m==10){ glow=1.; base=mix(base,vec3(1.,.86,.52),uNight); edge=.7;
  } else if(m==0){ base*=.94+.1*fbm(U*.8+vId); float n=vn(U*vec2(7.,16.)+vId); ink=step(.86,n)*step(.62,vn(U*.9+vId*1.7))*.45*smoothstep(.05,.015,mpp); h1=vec2(.7071,.7071); h2=vec2(.0,1.); base=mix(base,base*vec3(.86,.84,.80),smoothstep(.62,.82,fbm(vec2(U.x*1.6+vId,U.y*.5)))*.6);
  } else if(m==9){ h1=vec2(.12,.99); h2=vec2(.9,-.4); }
  if(m==9&&vSeed>250.) { glow=uNight*.8; }

  // Light. Sun or moon with soft shadow; sky and lamplight come from a small baked volume.
  float rnd=h21(gl_FragCoord.xy); float nl=dot(N,uSun); nl=mix(nl,.45,rough*.6); if(m==7||m==12) nl=max(nl,abs(nl)*.62+.05); float sh=nl>0.?shadowAt(vP,N,rnd):0.; float L=smoothstep(0.,.42,nl)*smoothstep(.12,.88,sh+(vn(vUv*9.)-.5)*.3);
  vec2 cp=vP.xz*.021+vec2(uTime*.012,uTime*.004); float cloud=smoothstep(.62,.76,vn(cp)*.7+vn(cp*2.7+7.7)*.3);  L*=1.-.45*cloud*(1.-uNight);
  vec2 v=volume(vP+N*.6); float ao=mix(v.y,1.,.08); ao=smoothstep(.02,.92,ao); float up=.5+.5*N.y; float lamp=v.x*uNight;
  float tone=mix(.17+.33*ao*(.62+.38*up)+.58*L, .06+.24*ao*(.6+.4*up)+.34*L+min(.75,lamp*.75), uNight);
  float lift=1.;
#ifdef PEOPLE
  tone+=.12*(1.-L); lift=1.22;
#endif
  if(glow>.5&&uNight>.5) tone=1.;
  float dens=.86+.34*fbm(vP.xz*.16+vP.y*.23+3.); float gy0=dot(base,vec3(.3,.55,.15)); base=mix(mix(vec3(gy0),base,.86),vec3(.957,.913,.822),.10*(1.-glow)); vec3 pig=pow(max(base,vec3(.02)),vec3(dens));
  vec3 day=pig*mix(vec3(.74,.725,.825)*lift*(.70+.36*ao),vec3(1.09,1.05,.965),L); day+=pig*vec3(.10,.06,.02)*ao*(1.-L)*max(0.,.6-N.y*.5);
  vec3 nit=pig*(vec3(.165,.235,.375)*(.35+.75*ao)+vec3(.27,.36,.50)*L+vec3(1.35,.83,.36)*lamp); nit=1.-exp(-nit*1.35); nit=mix(nit,base,glow);
  vec3 col=mix(day,nit,uNight);

  // Cut the shading lines.
  float s1,s2,f1,f2; if(hk>.5){ vec2 wob=vec2(vn(U*1.1+vId),vn(U*1.1+vId+5.))-.5; f1=per(h1); f2=per(h2); s1=dot(U,h1)+wob.x*f1*7.*uPx; s2=dot(U,h2)+wob.y*f2*7.*uPx; }
  else { vec3 g=mix(vec3(.16,1.25,.42),vec3(.01,1.25,.025),smoothstep(214.,232.,vKind)); f1=max(1e-5,length(vec2(dot(dpx,g),dot(dpy,g)))); s1=hs+(vn(U*.8)-.5)*f1*8.*uPx; vec3 g2=vec3(.8,.0,-.6); f2=max(1e-5,length(vec2(dot(dpx,g2),dot(dpy,g2)))); s2=dot(vP,g2)+(vn(U*.8+4.)-.5)*f2*8.*uPx; }
  float P=mix(3.6,5.0,uClose)*pow(uPx,.85), dk=1.-tone, cut=0.;
  if(m!=13){ float br=.72+.5*vn(U*vec2(2.3,3.1)+vId); cut=strokes(s1,f1,P,smoothstep(.26,1.,dk)*.52*br); if(dk>.55) cut=max(cut,strokes(s2,f2,P*1.06,smoothstep(.56,1.05,dk)*.52*br)); if(dk>.8) cut=max(cut,.85*strokes(s1*.6+s2*.8,f1*.6+f2*.8,P,smoothstep(.80,1.1,dk)*.5)); }
  else ink=max(ink,.55);
  if(glow>.5) cut*=1.-uNight;
  ink=max(ink*(.55+.45*smoothstep(.1,.7,dk)),cut*.92);
  float hi=0.; if(uNight>.01&&glow<.5&&m!=13) hi=strokes(s1+f1*P*.5,f1,P,smoothstep(.30,.95,tone)*.42)*uNight*(.35+.65*smoothstep(.2,.9,lamp+L*.55));
#ifdef PEOPLE
  hi*=.4;
#endif
  hi*=1.-ink;
  gCol=vec4(col,clamp(.5-.5*ink+.5*hi,0.,1.)); vec3 vNn=normalize(mat3(viewMatrix)*N); gDat=vec4(vNn.xy,vId/255.,vZ); gAux=vec4(0.,glow,edge,dk);
}`;

export const seaFrag = /* glsl */`${COMMON}
layout(location=0) out vec4 gCol; layout(location=1) out vec4 gDat; layout(location=2) out vec4 gAux; in float vZ;
void main(){ gCol=vec4(0.,0.,0.,.5); gDat=vec4(0.,0.,4./255.,vZ); gAux=vec4(1.,0.,1.,.3); }`;
export const seaVert = /* glsl */`out float vZ; void main(){ vec4 v=viewMatrix*modelMatrix*vec4(position,1.); vZ=-v.z; gl_Position=projectionMatrix*v; }`;
export const depthFrag = `precision highp float; out vec4 o; void main(){ o=vec4(1.); }`;
export const heightFrag = `precision highp float; in vec3 vP; out vec4 o; void main(){ o=vec4(vP.y,0.,0.,1.); }`;

export const fsVert = /* glsl */`out vec2 vS; void main(){ vS=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
// Bake: how much sky each small cube of air sees, and how much lamplight reaches it past the rooftops.
export const volFrag = /* glsl */`${COMMON}
in vec2 vS; out vec4 o; uniform sampler2D uH, uL; uniform int uN; uniform float uY; uniform vec3 uVolMin, uVolSize;
float H(vec2 p){ return texture(uH,(p-uVolMin.xz)/uVolSize.xz).r; }
void main(){ vec3 P=vec3(uVolMin.x+vS.x*uVolSize.x,uY,uVolMin.z+vS.y*uVolSize.z); float a=0.;
  for(int i=0;i<14;i++){ float t=(float(i)+.5)*.44880; vec2 d=vec2(cos(t),sin(t)); float mx=0.; for(int j=1;j<=11;j++){ float q=.35*pow(1.42,float(j)); mx=max(mx,(H(P.xz+d*q)-P.y)/q); } a+=1.-mx/sqrt(1.+mx*mx); } a/=14.;
  if(H(P.xz)>P.y+.3) a=max(a,.3);
  float l=0.; for(int i=0;i<uN;i++){ vec4 q=texelFetch(uL,ivec2(i,0),0); vec4 e=texelFetch(uL,ivec2(i,1),0); vec3 d=q.xyz-P; float D=length(d); if(D>e.x) continue; float vis=1.; for(int j=1;j<14;j++){ float t=float(j)/14.; vec3 s=P+d*t; if(D*(1.-t)<1.3) break; if(H(s.xz)>s.y+.25){ vis=max(0.,vis-.34); } } float k=1.-D*D/(e.x*e.x); l+=vis*q.w*k*k*1.75/(1.+D*D*.42); }
  o=vec4(sqrt(min(l,4.)/4.),0.,0.,a); }`;

export const compFrag = /* glsl */`
#define TAPS 3
${COMMON}${LIGHT}
in vec2 vS; out vec4 o;
uniform sampler2D tCol, tDat, tAux, tPaper, tCoast, tLetter, tBloom; uniform vec2 uRes, uCss; uniform vec4 uCoast, uLetter; uniform mat4 uVP, uInv; uniform vec3 uCam, uFwd; uniform vec4 uBoats[8]; uniform float uClose, uFrame;
vec4 D(vec2 uv){ return textureLod(tDat,uv,0.); }
float mask(vec2 p){ vec2 q=(p-vec2(0.,-12.))/vec2(92.,72.); return 1.-smoothstep(.62,1.12,length(q)+.10*(fbm(p*.05)-.5)); }
float coast(vec2 p){ return textureLod(tCoast,(p-uCoast.xy)/uCoast.zw,0.).r; }
vec2 swell(vec2 p){ float t=uTime, n=vn(p*.12+t*.03)*3.; float a=.62*sin(p.x*.22+p.y*.62+t*.8+n)+.38*sin(-p.x*.5+p.y*1.15-t*1.05+n*1.4)+.22*sin(p.x*1.3+p.y*2.1+t*1.7); return vec2(a,.62*cos(p.x*.22+p.y*.62+t*.8+n)+.45*cos(-p.x*.5+p.y*1.15-t*1.05+n*1.4)); }
void main(){
  vec2 px=1./uRes; float sc=uPx; vec2 wv=(vec2(vn(gl_FragCoord.xy/sc*.055),vn(gl_FragCoord.xy/sc*.055+31.))-.5)*1.5*sc*px; vec2 uv=vS+wv*(1.-.4*uClose);
  vec4 c=D(uv), A=textureLod(tAux,uv,0.); vec4 far=uInv*vec4(vS*2.-1.,1.,1.); vec3 V=normalize(far.xyz/far.w-uCam); float z=c.w; vec3 P=uCam+V*(z/dot(V,uFwd));
  // --- outlines: object, crease and depth breaks, weighted so near silhouettes are cut deepest
  float w=(.78+.30*uClose)*sc*mix(1.05,.74,smoothstep(80.,200.,z)*(1.-uClose)); float idc=0., nc=0., zc=0., heavy=0.;
  for(int i=0;i<4;i++){ float an=(float(i)+.35)*.7854; vec2 o1=vec2(cos(an),sin(an))*max(w,.75)*px; vec4 a=D(uv+o1), b=D(uv-o1);
    idc+=smoothstep(.002,.010,abs(a.z-c.z))+smoothstep(.002,.010,abs(b.z-c.z)); nc+=smoothstep(.30,.9,length(a.xy-c.xy))+smoothstep(.30,.9,length(b.xy-c.xy)); zc+=2.*smoothstep(.008,.03,abs(a.w+b.w-2.*z)/z); 
    if(i==0||i==2){ vec2 o2=o1*2.0; float j=max(z-D(uv+o2).w,z-D(uv-o2).w); heavy+=2.*smoothstep(1.6,5.,j); } }
  float e=max(smoothstep(.4,3.4,idc),max(smoothstep(.4,3.6,nc)*.7,smoothstep(.4,3.6,zc))); heavy=smoothstep(.3,2.4,heavy);
  float dk=A.a; e*=mix(.55,1.,smoothstep(.05,.6,dk))*mix(.5,1.,A.b); e=max(e,heavy*.95);
  // --- colour, laid on by hand: very slightly out of register with the plate
  vec2 off=vec2(1.1,-.8)*sc*px*(1.-.5*uClose); vec4 T=textureLod(tCol,uv+off,0.); float inkA=textureLod(tCol,uv,0.).a; float cut=clamp((.5-inkA)*2.,0.,1.), hi=clamp((inkA-.5)*2.,0.,1.);
  vec3 col=T.rgb; float wat=textureLod(tAux,uv+off,0.).r; vec3 ink=mix(vec3(.155,.115,.095),vec3(.035,.045,.085),uNight); vec3 paper=vec3(.957,.913,.822), blue=vec3(.175,.225,.315); vec3 sheet=mix(paper,blue,uNight);
  float rd=mask(P.xz); vec4 pt=texture(tPaper,gl_FragCoord.xy/(sc*512.)); vec4 pb=texture(tPaper,gl_FragCoord.xy/(sc*2300.)+.37);
  // --- sea, worked out per pixel on the plane y = 0
  float tw=-uCam.y/V.y; vec2 p=(uCam+V*tw).xz; vec2 px1=dFdx(p), py1=dFdy(p); 
  if(wat>.004){ float sd=coast(p), rw=mask(p);
    vec2 h=swell(p); float dist=tw; vec3 Nw=normalize(vec3(h.y*.035,1.,h.y*.075+h.x*.02)); vec3 R=reflect(V,Nw); R.y=abs(R.y); vec4 rf=vec4(0.); 
    if(rw>.02){ float s=.35; vec3 S=vec3(p.x,0.,p.y); for(int i=0;i<15;i++){ vec3 q=S+R*s; vec4 k=uVP*vec4(q,1.); vec2 u=k.xy/k.w*.5+.5; if(u.x<0.||u.x>1.||u.y>1.) break; float dz=k.w-D(u).w; if(dz>.02&&dz<1.1+s*.2&&textureLod(tAux,u,0.).r<.5){ vec4 q0=textureLod(tCol,u,0.); rf=vec4(q0.rgb,1.); rf.a=1.-smoothstep(12.,30.,s); float g0=textureLod(tAux,u,0.).g; rf.rgb+=g0*uNight*vec3(.5,.3,.1); break; } s*=1.29; } }
    vec3 W0=vec3(p.x,.05,p.y); float shw=shadowAt(W0,vec3(0,1,0),h21(gl_FragCoord.xy)); vec2 vo=volume(W0+vec3(0,.9,0)); if(abs(p.x)>60.||p.y>35.) vo=vec2(0.,1.);
    float shal=exp(-max(sd,0.)*.16); vec3 dayc=mix(vec3(.545,.695,.685),vec3(.73,.815,.735),shal); dayc*=.95+.10*fbm(p*.13+uTime*.02); dayc=mix(dayc,dayc*vec3(.70,.72,.82),(1.-shw)*.8); dayc*=.80+.20*vo.y; dayc=mix(dayc,rf.rgb*vec3(.80,.92,.92),rf.a*.52);
    vec3 nitc=mix(vec3(.065,.115,.195),vec3(.10,.17,.25),shal)+vec3(.95,.55,.2)*vo.x*.34; nitc=mix(nitc,rf.rgb*vec3(.85,.85,.9),rf.a*.72);
    vec3 wc=mix(dayc,nitc,uNight); wc=mix(sheet,wc,rw*rw*.98);
    float lum=dot(rf.rgb,vec3(.3,.5,.2)); float d=.30+.17*h.x+.28*rf.a*(1.-lum)+.30*(1.-shw)+.22*(1.-vo.y); if(uNight>.5) d=.42+.2*h.x+.2*rf.a*(1.-lum);
    float s1=p.y+h.x*.30+.12*sin(p.x*1.7+uTime+vn(p*.4)*5.); float fw=max(1e-4,length(vec2(px1.y,py1.y))); float br=smoothstep(.26,.60,vn(vec2(p.x*.42+uTime*.05,p.y*1.5+h.x*.5))+d*.45);
    float ring=0., near=smoothstep(11.,5.5,sd); // the old map-maker's water lines, now lapping outwards from the shore
    { float g=log2(1.+max(sd,0.)*.62)*3.4, q=g-uTime*.10+.24*vn(p*.55+uTime*.1); float fwq=max(1e-4,3.4*.62/((1.+max(sd,0.)*.62)*.6931)*length(vec2(length(px1),length(py1)))*.7071); float dd=abs(fract(q)-.5)/fwq; ring=clamp((1.45*sc*mix(1.2,.45,smoothstep(0.,10.,sd))) - dd+.5,0.,1.)*smoothstep(12.,6.,sd)*step(-.4,sd)*smoothstep(.6,.25,fwq); }
    for(int i=0;i<8;i++){ vec4 b=uBoats[i]; vec2 q=p-b.xy; if(dot(q,q)>b.z*b.z*2.6+9.) continue; float ca=cos(b.w), sa=sin(b.w); vec2 l=vec2(q.x*ca-q.y*sa,q.x*sa+q.y*ca); float k=length(l/vec2(b.z*.30,b.z)); float rr=(k-1.)*b.z*.42; float x=fract(rr*1.55-uTime*.35+.2*vn(p*2.)); float f=1.55*fw*.8; ring=max(ring,clamp(sc*.75-abs(x-.5)/f+.5,0.,1.)*smoothstep(2.6,.2,rr)*step(-.05,rr)); }
    float st=strokes(s1,fw,6.2*pow(sc,.85),clamp(d,.05,1.)*.58*br*mix(1.,.55,near)); float wi=max(st*.80,ring*.85)*smoothstep(.0,.35,rw);
    float hiw=0.; if(uNight>.01){ vec2 m2=normalize(uSun.xz), rel=normalize(p-uCam.xz); float pth=pow(max(0.,dot(m2,rel)),26.); hiw=strokes(s1+.1,fw,5.*sc,clamp(.12+.55*max(0.,h.x),0.,1.)*pth*1.1+.12*max(0.,h.x-.5)+vo.x*.28*max(0.,h.x+.3))*uNight; }
    else { hiw=strokes(s1+fw*3.,fw,6.2*sc,.38*smoothstep(.55,1.1,h.x))*.55*shw; }
    vec2 lu=(p-uLetter.xy)/uLetter.zw; if(lu.x>0.&&lu.x<1.&&lu.y>0.&&lu.y<1.){ vec4 lt=texture(tLetter,vec2(lu.x,lu.y)+vec2(0.,h.x*.0006)); wi=mix(wi,wi*.25,lt.g*.9); hiw*=1.-lt.g; if(uNight>.5){ hiw=max(hiw,lt.r*.7); } else wi=max(wi*(1.-lt.g*.5),lt.r*.86); }
    wc=mix(wc,ink*mix(vec3(1.35,1.6,1.75),vec3(1.),uNight),wi*mix(.80,.75,uNight)); wc=mix(wc,mix(vec3(.985,.965,.90),vec3(.93,.86,.66),uNight),hiw*(1.-wi)*rw); col+=wc*wat;
  }
  if(z<=0.){ col=sheet; wat=0.; e=0.; heavy=0.; rd=0.; cut=0.; hi=0.; } // nothing drawn here: bare paper
  float land=1.-wat; float fade=mix(1.,rd,land); col=mix(sheet,col,mix(1.,smoothstep(0.,.55,rd),land)); cut*=smoothstep(0.,.5,fade); e*=smoothstep(0.,.35,rd);
  // --- pigment gathers in the grain and dries darker at its edges
  float gr=pt.r-.5, mot=pb.b-.5; col*=1.+gr*.055+mot*.10; col=mix(col,col*col*1.08,e*.18);
  col=mix(col,ink,clamp(cut*land,0.,1.)*(.86+gr*.5)); col=mix(col,mix(vec3(1.),vec3(1.,.90,.66),uNight),hi*land*.66);
  col=mix(col,ink,clamp(e,0.,1.)*(.92+gr*.4));
  // --- air: the far side of the hill is cut lighter
  float cd=length(uCam-vec3(3.,6.6,-13.)), air=smoothstep(cd*.94,cd*1.32,z)*.26*(1.-uClose)*land*(1.-.45*uNight); col=mix(col,sheet,air);
  // --- lamplight blooming into damp paper
  if(uNight>.01){ vec3 b=texture(tBloom,vS).rgb; col+=b*uNight*vec3(1.05,.86,.62)*.85*(1.-col*.55); }
  // --- the sheet: laid lines, foxing, toned margin and a surveyor's scale round the edge
  col*=1.+(pt.a-.5)*.035; col=mix(col,col*mix(vec3(.90,.78,.58),vec3(.75,.8,.95),uNight),smoothstep(.64,.80,pb.b)*.22);
  vec2 q=vS-.5; float vig=smoothstep(.35,.95,length(q*vec2(1.,.92))*1.28); col*=mix(vec3(1.),mix(vec3(.86,.77,.62),vec3(.52,.56,.70),uNight),vig*.62);
  vec2 fc=min(gl_FragCoord.xy,uRes-gl_FragCoord.xy)/sc; float m=min(fc.x,fc.y), M0=uFrame; 
  if(m<M0+9.){ vec3 bg=sheet*(1.+gr*.12+mot*.1)*(1.+(pt.a-.5)*.05); float jx=(vn(gl_FragCoord.xy/sc*.07)-.5)*.7; float mm=m+jx; col=mix(col,bg,smoothstep(M0+7.6,M0+7.,mm)); float al=(fc.x<fc.y?gl_FragCoord.y:gl_FragCoord.x)/sc; float bar=step(M0,mm)*step(mm,M0+4.)*step(.5,fract(al/48.)); float l=max(bar,max(max(1.-abs(mm-M0),1.-abs(mm-M0-4.)),clamp(1.6-abs(mm-M0-7.4),0.,1.))); col=mix(col,mix(ink,vec3(.86,.76,.52),uNight),clamp(l,0.,1.)*.9); }
  o=vec4(col,1.); 
}`;

export const brightFrag = /* glsl */`precision highp float; in vec2 vS; out vec4 o; uniform sampler2D tCol,tAux; void main(){ float g=texture(tAux,vS).g; vec3 c=texture(tCol,vS).rgb; o=vec4(c*c*g,1.); }`;
export const blurFrag = /* glsl */`precision highp float; in vec2 vS; out vec4 o; uniform sampler2D tA; uniform vec2 uD; void main(){ vec3 s=texture(tA,vS).rgb*.227; s+=(texture(tA,vS+uD*1.385).rgb+texture(tA,vS-uD*1.385).rgb)*.316; s+=(texture(tA,vS+uD*3.23).rgb+texture(tA,vS-uD*3.23).rgb)*.07; o=vec4(s,1.); }`;
export const addFrag = /* glsl */`precision highp float; in vec2 vS; out vec4 o; uniform sampler2D tA,tB,tC; void main(){ o=vec4(texture(tA,vS).rgb*1.1+texture(tB,vS).rgb*1.5+texture(tC,vS).rgb*2.2,1.); }`;
export const paperFrag = /* glsl */`${COMMON}
in vec2 vS; out vec4 o; float tn(vec2 p,float n){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(mod(i,n)),h21(mod(i+vec2(1,0),n)),f.x),mix(h21(mod(i+vec2(0,1),n)),h21(mod(i+vec2(1,1),n)),f.x),f.y); }
void main(){ vec2 p=vS; float g=tn(p*256.,256.)*.5+tn(p*128.+3.,128.)*.3+tn(p*512.,512.)*.2; float fib=abs(tn(p*vec2(40.,160.),1e4)-.5); fib=smoothstep(.03,.0,fib)*tn(p*20.,20.); g=mix(g,g*.72,fib*.6);
  float b=tn(p*4.,4.)*.5+tn(p*9.,9.)*.3+tn(p*21.,21.)*.2; float laid=.5+.35*sin(p.y*6.2832*96.)+.5*smoothstep(.985,1.,cos(p.x*6.2832*6.)); o=vec4(clamp((g-.5)*1.7+.5,0.,1.),fib,b,laid); }`;
export const smokeVert = /* glsl */`in vec4 iPos; uniform vec3 uRight; uniform float uTime; out vec2 vQ; out float vZ, vSd; void main(){ vQ=uv; vSd=iPos.w; float y=uv.y; vec3 p=iPos.xyz+vec3(0.,y*6.4,0.)+uRight*((uv.x-.5)*2.4); p+=vec3(1.9,0.,-.35)*pow(y,1.5)*1.3; vec4 v=viewMatrix*vec4(p,1.); vZ=-v.z; gl_Position=projectionMatrix*v; }`;
export const smokeFrag = /* glsl */`${COMMON}
in vec2 vQ; in float vZ, vSd; out vec4 o; uniform sampler2D tDat; uniform vec2 uRes; uniform float uTime,uNight,uPx;
void main(){ { vec2 e=min(gl_FragCoord.xy,uRes-gl_FragCoord.xy)/uPx; if(min(e.x,e.y)<18.) discard; } float scene=texture(tDat,gl_FragCoord.xy/uRes).w; if(scene<vZ-.3) discard; float y=vQ.y, x=(vQ.x-.5)*2.; float t=uTime*.42+vSd*9.; vec2 q=vec2(x*1.2,y*4.4-t); float n=fbm(q*1.15+vSd*20.), n2=vn(q*2.3+n*2.+vSd*11.); x+=(n-.5)*.75*y+.18*sin(y*7.-t*2.2)*y; float w=mix(.07,.52,pow(y,.75)); float r=abs(x)/w; float body=smoothstep(1.,.62,r+(n2-.5)*.75)*smoothstep(0.,.04,y)*smoothstep(1.,.45,y);
  float f=n*7.+r*1.6-t*.6; float l=abs(fract(f)-.5)/max(fwidth(f),1e-4); float ink=clamp(.62*uPx-l+.5,0.,1.)*body*smoothstep(.2,.55,body); vec3 c=mix(vec3(.945,.905,.82),vec3(.25,.31,.42),uNight), k=mix(vec3(.25,.2,.18),vec3(.62,.66,.70),uNight); float a=body*.62; vec3 col=mix(c,k,ink*.8); a=max(a,ink*.7)*.85; o=vec4(col*a,a); }`;

// Lamps: a halo of fine rings and rays, as an engraver draws light. Additive, tested against scene depth.
export const haloVert = /* glsl */`in vec4 iPos; uniform vec3 uRight,uUp; out vec2 vQ; out float vZ, vSd; void main(){ vQ=uv*2.-1.; vSd=iPos.x+iPos.z; vec3 p=iPos.xyz+(uRight*vQ.x+uUp*vQ.y)*iPos.w; vec4 v=viewMatrix*vec4(p,1.); vZ=-v.z; gl_Position=projectionMatrix*v; }`;
export const haloFrag = /* glsl */`precision highp float; in vec2 vQ; in float vZ, vSd; out vec4 o; uniform sampler2D tDat; uniform vec2 uRes; uniform float uTime,uNight,uPx;
void main(){ { vec2 e=min(gl_FragCoord.xy,uRes-gl_FragCoord.xy)/uPx; if(min(e.x,e.y)<18.) discard; } float r=length(vQ); if(r>1.||texture(tDat,gl_FragCoord.xy/uRes).w<vZ-1.2) discard; float a=atan(vQ.y,vQ.x), k=r*7., f=fwidth(k); float ring=clamp(.6*uPx-abs(fract(k)-.5)/f+.5,0.,1.)*smoothstep(.45,.15,f); float q=a*5.093, g=.8/(r*max(uRes.y,1.))*.0+fwidth(vQ.x)*5.093/max(r,.05); float ray=clamp(.55*uPx-abs(fract(q)-.5)/g+.5,0.,1.)*smoothstep(.12,.3,r); float fall=pow(1.-r,2.2), fl=.92+.08*sin(uTime*7.+vSd*3.); o=vec4(vec3(1.,.70,.32)*(fall*.55+fall*(ring*.5+ray*.45))*uNight*fl*.8,0.); }`;
export const beamVert = /* glsl */`out vec2 vQ; out float vZ; void main(){ vQ=uv; vec4 v=viewMatrix*modelMatrix*vec4(position,1.); vZ=-v.z; gl_Position=projectionMatrix*v; }`;
export const beamFrag = /* glsl */`precision highp float; in vec2 vQ; in float vZ; out vec4 o; uniform sampler2D tDat; uniform vec2 uRes; uniform float uNight,uPx;
void main(){ { vec2 e=min(gl_FragCoord.xy,uRes-gl_FragCoord.xy)/uPx; if(min(e.x,e.y)<18.) discard; } if(texture(tDat,gl_FragCoord.xy/uRes).w<vZ) discard; float q=vQ.x*13., l=clamp(.6*uPx-abs(fract(q)-.5)/fwidth(q)+.5,0.,1.)*smoothstep(.5,.2,fwidth(q)); float e=1.-pow(abs(vQ.x*2.-1.),2.), f=pow(1.-vQ.y,1.6)*smoothstep(0.,.03,vQ.y); o=vec4(vec3(.98,.86,.58)*e*f*(.30+.34*l)*uNight,0.); }`;
