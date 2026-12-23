import { SIZE, LAYERS } from './textures.js';
const f = (x) => { const s = String(x); return /[.e]/.test(s) ? s : s + '.'; };

export const SKYFN = /* glsl */`
uniform sampler2D uSkyA, uSkyB; uniform float uNight, uSkyRot;
vec2 skyUv(vec3 d){ float a=atan(d.x+uSkyRot,-d.z)/3.14159265; float t=a*3./(1.+2.*abs(a)); float el=asin(clamp(d.y,0.,1.))/1.5707963; return vec2(t*.5+.5,sqrt(el)); }
vec3 sky(vec3 d,float lod){ vec2 u=skyUv(d); u.y=clamp(u.y,.004*exp2(lod),1.); vec3 c=vec3(0.); if(uNight<.999) c+=textureLod(uSkyA,u,lod).rgb*(1.-uNight); if(uNight>.001) c+=textureLod(uSkyB,u,lod).rgb*uNight; return c; }
`;
export const LIGHT = /* glsl */`
precision highp sampler2DArray; precision highp sampler3D; precision highp sampler2DShadow;
uniform float uTime, uRain; uniform vec3 uSun, uSunCol, uAmbUp, uAmbHor, uAmbGnd, uLampK, uGapDir; uniform float uGap;
uniform sampler2DShadow uShS, uShD; uniform mat4 uShM; uniform sampler3D uVolC, uVolD; uniform vec3 uVolMin, uVolSize; uniform sampler2D uNoise; uniform vec3 uCam; uniform vec4 uBeam;
uniform vec4 uDyn[3]; uniform float uShTaps;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float cloudSh(vec3 P){ vec2 q=(P.xz-P.y*uSun.xz/max(uSun.y,.2))*.0032+uTime*vec2(.0016,.0007); float n=texture(uNoise,q).r; float town=exp(-dot((P.xz-vec2(10.,-4.))/vec2(62.,52.),(P.xz-vec2(10.,-4.))/vec2(62.,52.))); return mix(smoothstep(.52,.70,n+town*.36),1.,uNight*.8)*.96+.04; }
float shadow(vec3 P, vec3 N){ vec4 s=uShM*vec4(P+N*.09,1.); vec3 c=s.xyz; if(any(lessThan(c,vec3(.001)))||any(greaterThan(c,vec3(.999)))) return 1.; float a=ign(gl_FragCoord.xy)*6.2832, r=0.; const int T=SHTAPS; for(int i=0;i<T;i++){ float q=sqrt((float(i)+.5)/float(T))*.0013, t=float(i)*2.39996+a; vec2 o=vec2(cos(t),sin(t))*q; r+=min(texture(uShS,vec3(c.xy+o,c.z-.0006)),texture(uShD,vec3(c.xy+o*.6,c.z-.0010))); } return r/float(T); }
struct Vol { vec3 lamp; vec3 dir; float sky; };
Vol vol(vec3 P, vec3 N){ vec3 q=(P+N*.55-uVolMin)/uVolSize; vec4 a=texture(uVolC,q), b=texture(uVolD,q); vec3 e=step(vec3(0.),q)*step(q,vec3(1.)); float in_=e.x*e.y*e.z; Vol v; v.lamp=a.rgb*a.rgb*4.*in_*uLampK; v.dir=b.xyz*2.-1.; v.sky=mix(1.,a.a,in_); return v; }
// albedo, normal, roughness, wet film 0..1 -> rgb diffuse + highlights; F for the reflection pass
float gSpec=1., gFuzz=0.; vec3 lit(vec3 P, vec3 N, vec3 Ng, vec3 V, vec3 alb, float rough, float film, float wrap, float ao, float metal, out float F){
  float sh=shadow(P,Ng)*cloudSh(P); Vol v=vol(P,Ng); float occ=v.sky*ao;
  float nl=dot(N,uSun); float d=clamp((nl+wrap)/(1.+wrap),0.,1.); vec3 sunL=uSunCol*sh;
  float up=N.y*.5+.5; vec3 amb=mix(uAmbGnd,uAmbHor,smoothstep(.0,.55,up)); amb=mix(amb,uAmbUp,smoothstep(.45,1.,up)); amb*=1.+uGap*max(0.,dot(N,uGapDir)); amb*=occ;
  float ll=dot(N,v.dir); vec3 lamp=v.lamp*(.42+.95*max(0.,ll+.12)-.18*max(0.,-ll))*mix(1.,ao,.6);
  for(int i=0;i<3;i++){ vec3 L=uDyn[i].xyz-P; float q=dot(L,L); lamp+=uLampK*vec3(1.,.47,.15)*uDyn[i].w*max(0.,dot(N,L)/sqrt(q)*.8+.2)/(.5+q*.6)*smoothstep(60.,20.,q); }
  // lighthouse sweep
  vec3 bl=P-vec3(uBeam.x,uBeam.y,uBeam.z); float bd=length(bl.xz); vec2 bdir=vec2(sin(uBeam.w),cos(uBeam.w)); float bm=smoothstep(.9965,.9998,dot(bl.xz/bd,bdir)); lamp+=vec3(1.,.86,.6)*bm*uNight*1.1*max(.1,dot(N,-normalize(bl)))*exp(-bd*.008);
  vec3 c=alb*(sunL*d+amb+lamp)*(1.-metal*.85);
  // sun highlight on the wet film
  float r2=mix(rough,.16,film); vec3 Hh=normalize(uSun+V); float nh=max(dot(N,Hh),0.), a=r2*r2, a2=a*a, dn=nh*nh*(a2-1.)+1.; float D=a2/(3.1416*dn*dn+1e-5); float vh=max(dot(V,Hh),0.), f0=mix(.04,.7,metal), fr=f0+(1.-f0)*pow(1.-vh,5.); vec3 sc=mix(vec3(1.),alb,metal); c+=gSpec*sc*sunL*max(nl,0.)*min(D*fr*.25/(.1+.9*max(dot(N,V),.1)),6.);
  vec3 lh=normalize(v.dir+V+1e-4); float ln=pow(max(dot(N,lh),0.),mix(8.,70.,1.-r2)); c+=gSpec*sc*v.lamp*ln*mix(.05,.5,film+metal*.6)*mix(1.,ao,.5);
  float nv=max(dot(N,V),0.); c+=gFuzz*(alb*.7+.02)*pow(1.-nv,2.6)*(amb*1.6+sunL*.28*sh+lamp*.8); F=gSpec*(f0+(max(1.-r2,f0)-f0)*pow(1.-nv,5.))*pow(1.-r2,1.35)*mix(.25,1.,film+metal)*smoothstep(.1,.7,occ); return c; }
vec2 oct(vec3 n){ n/=abs(n.x)+abs(n.y)+abs(n.z); vec2 e=n.xz; if(n.y<0.) e=(1.-abs(e.yx))*vec2(e.x>=0.?1.:-1.,e.y>=0.?1.:-1.); return e*.5+.5; }
// rain rings on standing water
vec2 rings(vec2 p,float t){ vec2 g=vec2(0.); for(int i=0;i<2;i++){ vec2 q=p*(1.6+float(i)*.9)+float(i)*7.3; vec2 c=floor(q), f=fract(q)-.5; float h=fract(sin(dot(c,vec2(127.1,311.7)))*43758.5453), h2=fract(h*57.31); float k=fract(t*(.9+.4*h)+h*9.); vec2 o=(vec2(h,h2)-.5)*.5; vec2 d=f-o; float l=length(d), w=k*.42; float s=sin((l-w)*46.)*exp(-pow((l-w)*13.,2.))*(1.-k); g+=d/(l+.01)*s; } return g; }
`;
export const BRICK = /* glsl */`
uniform sampler2DArray uTA, uTB; const float SZ[${LAYERS}]=float[${LAYERS}](${SIZE.map((s) => f(1 / s)).join(',')});
mat3 tbn(vec3 N, vec3 P, vec2 u){ vec3 dx=dFdx(P),dy=dFdy(P); vec2 ux=dFdx(u),uy=dFdy(u); vec3 a=cross(dy,N),b=cross(N,dx); vec3 T=a*ux.x+b*uy.x, B=a*ux.y+b*uy.y; float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); return mat3(T*m,B*m,N); }
vec3 lin(vec3 c){ return c*c*(c*.305306011+.682171111)+c*.012522878; }
`;
const VARY = `vec3 vP; vec3 vN; vec2 vUv; vec3 vC;`;
export const solidVS = (skinned) => /* glsl */`
in vec4 aCol; in vec4 aMat; ${skinned ? 'in vec2 aBone; in float aW; uniform highp sampler2D uBones; uniform float uNB;' : ''}
out vec3 vP; out vec3 vN; out vec2 vUv; out vec3 vC; flat out vec4 vM; out vec3 vL;
${skinned ? 'mat4 bone(float b){ float r=floor(b/uNB), k=(b-r*uNB)*3.; int x=int(k+.5), y=int(r+.5); vec4 a=texelFetch(uBones,ivec2(x,y),0),c=texelFetch(uBones,ivec2(x+1,y),0),d=texelFetch(uBones,ivec2(x+2,y),0); return transpose(mat4(a,c,d,vec4(0,0,0,1))); }' : ''}
void main(){ vec4 p=vec4(position,1.); vec3 n=normal; vL=position;
${skinned ? 'mat4 m=bone(aBone.x)*(1.-aW)+bone(aBone.y)*aW; p=m*p; n=mat3(m)*n;' : 'p=modelMatrix*p; n=mat3(modelMatrix)*n;'}
vP=p.xyz; vN=n; vUv=uv; vC=aCol.rgb; vM=aMat; gl_Position=projectionMatrix*viewMatrix*p; }`;
export const depthVS = (skinned) => /* glsl */`
in vec4 aMat; ${skinned ? 'in vec2 aBone; in float aW; uniform highp sampler2D uBones; uniform float uNB; mat4 bone(float b){ float r=floor(b/uNB), k=(b-r*uNB)*3.; int x=int(k+.5), y=int(r+.5); vec4 a=texelFetch(uBones,ivec2(x,y),0),c=texelFetch(uBones,ivec2(x+1,y),0),d=texelFetch(uBones,ivec2(x+2,y),0); return transpose(mat4(a,c,d,vec4(0,0,0,1))); }' : ''}
out vec2 vUv; flat out float vK; void main(){ vec4 p=vec4(position,1.); ${skinned ? 'mat4 m=bone(aBone.x)*(1.-aW)+bone(aBone.y)*aW; p=m*p;' : 'p=modelMatrix*p;'} vUv=uv; vK=aMat.x; gl_Position=projectionMatrix*viewMatrix*p; }`;
export const depthFS = `in vec2 vUv; flat in float vK; out vec4 o; void main(){ o=vec4(1.); if(vK==15.){ vec2 p=vUv*8.; vec2 q=abs(fract(vec2(p.x+p.y,p.x-p.y))-.5); if(max(q.x,q.y)<.38) discard; } }`;

export const solidFS = `precision highp float;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
in vec3 vP; in vec3 vN; in vec2 vUv; in vec3 vC; flat in vec4 vM; in vec3 vL;
${SKYFN}${LIGHT}${BRICK}` + /* glsl */`
vec3 bump(vec3 N, vec3 P, float h){ vec3 dx=dFdx(P),dy=dFdy(P); vec3 r1=cross(dy,N),r2=cross(N,dx); float dt=dot(dx,r1); vec3 g=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(dt)*N-g); }
void main(){
  vec3 Ng=normalize(vN); if(!gl_FrontFacing) Ng=-Ng; vec3 V=normalize(uCam-vP); vec3 alb=lin(vC); float k=vM.x, gloss=vM.y/255., seed=vM.z, extra=vM.w/255.; vec3 N=Ng; float rough=.7, ao=1., film=0., wrap=0., metal=0., F=0.; vec3 emi=vec3(0.);
  float wetUp=smoothstep(-.3,.9,Ng.y)*uRain; vec2 mac=texture(uNoise,vP.xz*.045+vP.y*.031).rg;
  if(k<15.5){ int l=int(k); vec2 u=vUv*SZ[l]; vec3 q=vec3(u,k); vec4 A=texture(uTA,q), B=texture(uTB,q); if(l==15){ if(A.a<.35) discard; }
    alb*=A.rgb*2.; vec3 t=vec3(B.xy*2.-1.,0.); t.z=sqrt(max(.05,1.-dot(t.xy,t.xy))); float dist=length(uCam-vP); t.xy*=mix(1.15,.75,smoothstep(20.,140.,dist))*(l==6?.72:1.); N=normalize(tbn(Ng,vP,u)*t); rough=B.z; ao=mix(B.w,1.,.12); if(l==11){ gSpec=mix(.18,1.,smoothstep(.1,.5,gloss)); gFuzz=(1.-gloss)*.9; N=normalize(mix(Ng,N,mix(.28,.0,gloss)));
#ifdef SKINNED
      float f1=textureLod(uNoise,vec2(vUv.x*1.25+seed*.17+vC.r*3.,vUv.y*.42),3.).r, f2=textureLod(uNoise,vec2(vUv.x*.8-vUv.y*.6,vUv.y*1.1+vUv.x*.4+vC.g*5.),2.6).r; float hh=f1*.040+f2*.030; N=bump(N,vP,hh*mix(1.,1.25,gloss)); ao*=mix(.5,1.1,smoothstep(.28,.6,f1*.6+f2*.4)); alb=mix(vec3(dot(alb,vec3(.3,.6,.1))),alb,.86)*.82; float dirt=smoothstep(.62,.0,vL.y+.25*(f2-.5)); alb=mix(alb,vec3(.055,.045,.035),dirt*.6); alb*=mix(.8,1.12,f2);
#else
      N=bump(N,vP,texture(uNoise,vUv*.4+seed*.17).r*.10);
#endif
    }
    float wood=float(l==0||l==1||l==2||l==7);
    // paint weathers where the weather reaches it
    if(l<=2){ float wv=texture(uNoise,vec2(vUv.x*.21+seed*.13,vUv.y*.05)).b*.6+texture(uNoise,vUv*.09+seed*.37).r*.55; float strk=texture(uNoise,vec2(vUv.x*.8+seed*.31,vUv.y*.035)).g; float lum=dot(alb,vec3(.3,.6,.1)); alb=mix(vec3(lum),alb,.9)*.54; float peel=smoothstep(.66,.78,wv+.16*(1.-A.a)); alb=mix(alb,vec3(.085,.075,.066)*(.6+A.r),peel*.62*smoothstep(.02,.09,lum)); alb*=mix(.6,1.12,smoothstep(.25,.7,strk)); alb*=mix(.62,1.,smoothstep(-.1,1.1,vUv.y+strk*.6)); }
    if(l==5||l==6) alb*=.62; if(l==13) alb*=.8; if(l==3||l==4) alb*=.60; if(l==5||l==13) alb*=mix(.6,1.1,smoothstep(.2,.8,mac.x))*mix(.74,1.,smoothstep(-.5,1.2,vUv.y)); if(l==3||l==4||l==12) alb*=mix(.72,1.18,mac.y); if(l==5||l==9){ float g=smoothstep(1.,.2,vP.y); alb=mix(alb,vec3(.035,.05,.022),g*.75); }
    if(l==11){ wrap=.25; } if(l==14||l==8) wrap=.2;
    film=wetUp*mix(.35,.8,wood+float(l==3||l==12)); if(l==3) film=wetUp*.85; if(l==11||l==14||l==8) film=wetUp*.12; film=max(film,gloss*.8); alb*=mix(1.,.66,uRain*(.35+.65*wetUp)*(1.-gloss*.6)*float(l!=9)); if(gloss>0.) rough=mix(rough,.34,gloss);
    // flat paving holds water
    if(extra>.5||l==6){ alb*=mix(.62,1.34,texture(uNoise,vP.xz*.083).r)*mix(.8,1.2,texture(uNoise,vP.xz*.31).g); } if(extra>.5){ float hgt=A.a; float pud=smoothstep(.47,.68,texture(uNoise,vP.xz*.055+.31).r+.22*texture(uNoise,vP.xz*.21).g-.1+.30*exp(-dot((vP.xz-vec2(20.4,6.4))*vec2(.42,.6),(vP.xz-vec2(20.4,6.4))*vec2(.42,.6)))+.22*exp(-dot((vP.xz-vec2(13.5,14.5))*.36,(vP.xz-vec2(13.5,14.5))*.36)))*uRain; float lev=pud*1.05-hgt*.55; float w=smoothstep(.12,.32,lev); vec2 rg=rings(vP.xz,uTime); vec3 wn=normalize(vec3(rg.x*.12,1.,rg.y*.12)); N=normalize(mix(N,wn,w)); film=max(film,mix(.6,1.,w)); rough=mix(rough,.05,w); alb*=mix(1.,.5,w); ao=mix(ao,1.,w); F=w; }
    c0:;
  }
  else if(k==20.){ // window glass with a room behind it
    vec3 L=normalize(vec3(dot(V,normalize(cross(vec3(0,1,0),Ng))),V.y,dot(V,Ng))); vec2 r=vUv-.5; vec2 par=-L.xy/max(L.z,.25)*.34; vec2 b=vUv+par; float s1=fract(seed*.6180339),s2=fract(seed*.7548776);
    float lamp=exp(-pow(length((b-vec2(.25+.5*s1,.62))*vec2(1.,1.25))*1.9,2.)); float beam=smoothstep(.02,.0,abs(fract(b.y*1.0+.12)-.5)-.47); vec3 room=mix(vec3(.62,.16,.025),vec3(1.,.52,.15),lamp)*(.30+1.15*lamp); room*=mix(1.,.35,smoothstep(.36,.0,b.y)); float fig=step(.72,s2)*smoothstep(.13,.1,length((b-vec2(.35+.3*s1,.42))*vec2(1.,.8)))+step(.72,s2)*smoothstep(.2,.16,length((b-vec2(.35+.3*s1,.1))*vec2(.9,.62))); room*=1.-.8*min(fig,1.);
    float cur=smoothstep(.0,.03,abs(vUv.x-.5)-(.26+.14*s2-.1*vUv.y*vUv.y)); vec3 curt=mix(vec3(.9,.42,.15),vec3(.85,.62,.36),s1)*(.42+.24*sin(vUv.x*70.+seed))*.8; room=mix(room,curt,cur); float on=extra*mix(.30,1.,uNight); emi=lin(vC)*room*on*2.7*mix(.8,1.15,sin(uTime*(2.+3.*s1)+seed)*.05+.5); alb=vec3(.012,.016,.018); rough=.06; film=1.; vec2 wob=(texture(uNoise,vUv*.35+seed*.1).rg-.5)*.05; N=normalize(Ng+vec3(wob.x,wob.y,wob.x)); }
  else if(k==21.){ float fl=.88+.12*sin(uTime*9.+vP.x*7.+vP.z*3.)*sin(uTime*5.3+vP.z*5.); emi=alb*mix(1.3,6.5*fl,uNight)*(gloss>.5?mix(.35,.20,uNight):1.); if(gloss>.5) alb*=mix(1.,.12,uNight); rough=.3; }
  else if(k==22.){ rough=.5; wrap=.32; film=.22; alb*=vec3(1.06,.97,.92); N=normalize(Ng+(texture(uNoise,vUv*3.).rgb-.5)*.06); }
  else if(k==23.){ metal=alb.r>.25?1.:.5; rough=.36; film=.7*uRain; N=normalize(Ng+(texture(uNoise,vUv*1.3+vP.xy).rgb-.5)*.16); }
  else if(k==24.){ rough=.22; film=.9; metal=.35; alb*=mix(vec3(.5,.6,.68),vec3(1.2),smoothstep(-.4,.4,-Ng.y+.2)); N=normalize(Ng+(texture(uNoise,vUv*6.).rgb-.5)*.3); }
  else { rough=.6; wrap=.3; film=.35*wetUp; alb*=.6+.8*texture(uNoise,vP.xz*.9+vP.y*1.3).b; N=normalize(Ng+(texture(uNoise,vP.xz*1.7+vP.y).rgb-.5)*.7); }
  float pd=F; vec3 c=lit(vP,N,Ng,V,alb,rough,clamp(film,0.,1.),wrap,ao,metal,F)+emi; F=F*(1.+1.4*pd)+.09*pd; 
  // cold rim from the open sky, keeps figures and gables off the background
  c+=uAmbUp*alb*0.*V.x;
  o0=vec4(min(c,vec3(30.)),1.); o1=vec4(oct(N),F,mix(rough,.12,film)); }`.replace('c0:;', '');

export const terrVS = `in vec4 aW; out vec3 vP; out vec3 vN; out vec4 vW; void main(){ vP=position; vN=normal; vW=aW; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
export const terrFS = `precision highp float;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; in vec3 vP; in vec3 vN; in vec4 vW;
${SKYFN}${LIGHT}${BRICK}` + /* glsl */`
void main(){ vec3 Ng=normalize(vN), V=normalize(uCam-vP); vec2 p=vec2(vP.x,-vP.z); float dist=length(uCam-vP); vec3 mac=texture(uNoise,vP.xz*.021).rgb, mic=texture(uNoise,vP.xz*.17).rgb; vec4 w=vW; float mud=clamp(1.-w.x-w.y-w.z,0.,1.);
  vec4 h=vec4(w.x,w.y,w.z,mud); vec3 alb=vec3(0.); vec3 n=vec3(0.); float rg=0.,ao=0.,H=0.,ws=0.; vec3 cg=mix(vec3(.052,.052,.024),vec3(.115,.080,.036),smoothstep(.35,.7,mac.x)); cg=mix(cg,vec3(.085,.038,.036),smoothstep(.56,.7,mac.y+mic.x*.12)*smoothstep(12.,30.,vP.y)); cg=mix(cg,vec3(.040,.050,.024),smoothstep(.6,.4,mac.z)*.6*smoothstep(26.,6.,vP.y));
  vec3 cc=vec3(.17,.172,.17), cr=vec3(.070,.072,.074), cm=vec3(.085,.07,.054);
  #define LAY(I,W,U,C) if(W>.01){ vec3 q=vec3((U)*SZ[I],float(I)); vec4 A=texture(uTA,q),B=texture(uTB,q); float k=W*(A.a+.25+W); k*=k; alb+=k*C*A.rgb*2.; n+=k*vec3(B.xy*2.-1.,0.); rg+=k*B.z; ao+=k*B.w; H+=k*A.a; ws+=k; }
  LAY(6,h.x,p,cc) LAY(8,h.y,p,cg) LAY(10,h.w,p,cm)
  if(h.z>.01){ vec2 u=abs(Ng.x)>abs(Ng.z)?vec2(-vP.z,vP.y*1.3):vec2(vP.x,vP.y*1.3); u=mix(p,u,smoothstep(.8,.5,Ng.y)); LAY(9,h.z,u,cr) if(dist>90.){ LAY(9,h.z,u*.21,cr*.9) } }
  ws=max(ws,1e-4); alb/=ws; n/=ws; rg/=ws; ao/=ws; H/=ws; n.z=sqrt(max(.05,1.-dot(n.xy,n.xy))); vec3 N=normalize(vec3(Ng.x+n.x,Ng.y*n.z,Ng.z-n.y));
  alb*=mix(.7,1.2,mac.x)*mix(1.,.78,uRain); alb*=mix(1.,mix(.62,1.34,texture(uNoise,vP.xz*.083).r)*mix(.8,1.2,texture(uNoise,vP.xz*.31).g),w.x); float cob=w.x; float flat_=smoothstep(.965,.997,Ng.y); float film=uRain*mix(.12,.62,cob+mud*.5)*mix(.35,1.,flat_);
  float pud=smoothstep(.47,.68,texture(uNoise,vP.xz*.055+.31).r+.22*texture(uNoise,vP.xz*.21).g-.1+.30*exp(-dot((vP.xz-vec2(20.4,6.4))*vec2(.42,.6),(vP.xz-vec2(20.4,6.4))*vec2(.42,.6)))+.22*exp(-dot((vP.xz-vec2(13.5,14.5))*.36,(vP.xz-vec2(13.5,14.5))*.36)))*uRain*flat_*(cob+mud*.7); float lev=pud*1.05-H*.55, wt=smoothstep(.12,.32,lev); vec2 r=rings(vP.xz,uTime); N=normalize(mix(N,normalize(vec3(r.x*.12,1.,r.y*.12)),wt)); film=max(film,wt); rg=mix(rg,.05,wt); alb*=mix(1.,.5,wt); ao=mix(ao,1.,wt);
  // running water down the steep streets
  float run=cob*(1.-flat_)*uRain*smoothstep(.52,.62,texture(uNoise,vec2(vP.x*.25,vP.z*.06)+vec2(0.,-uTime*.02)).b+.1*(1.-H)); film=max(film,run*.9); 
  float shore=smoothstep(1.3,.1,vP.y); alb=mix(alb,vec3(.03,.04,.018),shore*.8); film=max(film,shore*.7);
  float F; vec3 c=lit(vP,N,Ng,V,alb,rg,film,.12*w.y,ao,0.,F); F=F*(1.+1.4*wt)+.09*wt; o0=vec4(c,1.); o1=vec4(oct(N),F,mix(rg,.12,film)); }`;

export const waterVS = /* glsl */`uniform float uTime; uniform sampler2D uShore; uniform vec4 uShR; out vec3 vP; out vec2 vS; out float vH;
void main(){ vec3 p=position; vec2 s=(p.xz-uShR.xy)/uShR.zw; vec2 cl=clamp(s,.002,.998); vec4 t=textureLod(uShore,cl,0.); float off=length(s-cl)*6.; float open=clamp(t.b+off,0.,1.); vS=vec2(t.r+off,t.g); float am=mix(.05,.95,smoothstep(.12,.75,open)); float h=0.;
 h+=sin(dot(p.xz,vec2(.12,.05))+uTime*.9)*.5; h+=sin(dot(p.xz,vec2(.07,-.13))+uTime*1.1+1.)*.36; h+=sin(dot(p.xz,vec2(-.23,.11))+uTime*1.5+2.)*.2; h+=sin(dot(p.xz,vec2(.31,.29))+uTime*1.9)*.12; float d=length(p.xz-cameraPosition.xz); am*=smoothstep(900.,200.,d); p.y+=h*am; vH=h*am; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
export const waterFS = `precision highp float;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; in vec3 vP; in vec2 vS; in float vH; uniform sampler2D uWat;
${SKYFN}${LIGHT}` + /* glsl */`
void main(){ vec3 V=normalize(uCam-vP); float d=length(uCam-vP); float open=smoothstep(.35,1.4,vS.x); vec2 p=vP.xz; float t=uTime;
  vec2 wind=normalize(vec2(.8,.6)); vec4 a=texture(uWat,p*.055+t*vec2(.012,.009)), b=texture(uWat,p.yx*.021-t*vec2(.006,.007)), c=texture(uWat,p*.16+t*vec2(-.022,.026)), e=texture(uWat,p*.0063+t*vec2(.0021,.0016));
  vec2 g=(a.xy-.5)*.55+(b.xy-.5).yx*.7+(c.xy-.5)*.42+(e.xy-.5)*mix(.35,1.25,open); float amp=mix(.22,1.2,open)*mix(1.,.62,smoothstep(120.,600.,d)); vec2 rr=rings(p*.8,t)*smoothstep(70.,14.,d)*.16*uRain; vec2 rm=(texture(uNoise,p*.9+t*.7).rg-.5)*.10*uRain*smoothstep(140.,30.,d);
  // cat's paws: gusts roughen patches of the harbour
  float gust=smoothstep(.42,.66,texture(uNoise,p*.011+t*wind*.012).r); g*=mix(.55,1.45,gust); vec3 N=normalize(vec3(g.x*amp+rr.x+rm.x,1.,g.y*amp+rr.y+rm.y)); float nv=max(dot(N,V),.02);
  float sh=shadow(vP,vec3(0,1,0))*cloudSh(vP); Vol v=vol(vP,vec3(0,1,0)); float shallow=smoothstep(.22,.0,vS.x)*(1.-vS.y);
  vec3 deep=mix(vec3(.0045,.018,.022),vec3(.006,.022,.027),open), body=mix(deep,vec3(.05,.085,.06),shallow*.8); float sss=pow(max(dot(V,-uSun)*.5+.5,0.),3.)*smoothstep(-.2,1.,vH)*open; vec3 L=uSunCol*sh*.55*max(uSun.y,.1)+(uAmbUp+uAmbHor)*.5*v.sky; vec3 col=body*L*1.6+vec3(.02,.075,.066)*L*sss*.55*smoothstep(420.,90.,d);
  // surf: bands rolling in, broken by noise; lace trailing behind them
  float s=vS.x*30.; float lace=mix(a.a,c.a,.5); float nz=texture(uNoise,p*.05).r; float band=smoothstep(.55,1.,sin(s*1.35+t*1.1+nz*7.))*smoothstep(7.,.5,s)*(1.-vS.y); float edge=smoothstep(1.5+nz,.1,s+sin(t*.9+p.x*.3)*.35)*mix(1.,.45,vS.y); float cap=open*smoothstep(.62,.95,vH*.55+b.z*.55+gust*.32)*smoothstep(700.,150.,d); float foam=clamp(edge*(.4+lace)+band*(.25+lace)+cap*(.3+lace*1.1)+smoothstep(.62,.95,lace*nz*2.)*.10*smoothstep(9.,0.,s),0.,1.); foam=smoothstep(.34,.9,foam);
  vec3 fc=vec3(.62,.68,.68)*(uSunCol*sh*max(uSun.y+.15,.0)*.85+(uAmbUp*.65+uAmbHor*.45)*v.sky+v.lamp*.5); col=mix(col,fc,foam*.85); col+=v.lamp*body*2.;
  // sun and lamp glitter
  vec3 Hh=normalize(uSun+V); float gl=pow(max(dot(N,Hh),0.),420.)*9.+pow(max(dot(N,Hh),0.),60.)*.22; col+=uSunCol*sh*gl*(1.-foam)*(.03+.5*pow(1.-max(dot(V,Hh),0.),4.))*1.6;
  float F=(.045+.955*pow(1.-nv,4.2))*(1.-foam); F=min(F,.8)*mix(1.,.42,smoothstep(120.,520.,d)); o0=vec4(min(col,vec3(20.)),1.); o1=vec4(oct(N),F*mix(.55,1.,v.sky),mix(.06,.2,smoothstep(80.,500.,d))); }`;

export const grassVS = /* glsl */`in vec4 iP; in vec2 iQ; uniform float uTime; out vec3 vP; out vec2 vG; out float vD; uniform vec3 uCam;
void main(){ float a=iP.x*13.7+iP.z*7.1; float s=iQ.x*smoothstep(150.,90.,length(iP.xyz-uCam)); vec3 q=position*vec3(1.,1.,1.); float c=cos(a),n=sin(a); q.xz=mat2(c,n,-n,c)*q.xz; float w=sin(uTime*2.2+iP.x*.4+iP.z*.3)+.5*sin(uTime*5.1+iP.x*1.7); q.x+=q.y*q.y*(.55+w*.22); vP=iP.xyz+q*s; vG=vec2(uv.y,iQ.y); vD=a; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
export const grassFS = `precision highp float; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; in vec3 vP; in vec2 vG; in float vD;
${SKYFN}${LIGHT}` + /* glsl */`
void main(){ vec3 V=normalize(uCam-vP); vec3 N=normalize(vec3(.12*sin(vD),1.,.12*cos(vD))); vec3 mac=texture(uNoise,vP.xz*.021).rgb; vec3 alb=mix(vec3(.075,.08,.03),vec3(.17,.12,.05),smoothstep(.35,.7,mac.x)); alb=mix(alb,vec3(.13,.05,.062),vG.y*.8); alb*=.4+.95*vG.x; float F; vec3 c=lit(vP,N,N,V,alb,.7,.15,.4,.55+.45*vG.x,0.,F); o0=vec4(c,1.); o1=vec4(oct(N),0.,.8); }`;

export const flagVS = /* glsl */`in vec4 iP; in vec4 iS; in vec3 iC; uniform float uTime; uniform vec3 uCam; out vec3 vP; out vec3 vN; out vec3 vC; out vec2 vT;
vec3 pt(vec2 u){ float dn=1.-u.y; float ph=iP.x*2.1+iP.z*1.3; float g=.6+.4*sin(uTime*.7+ph*.2); float w=sin(uTime*3.4+ph+u.x*3.+dn*3.5)*.13*dn+sin(uTime*5.7+ph*2.+dn*6.)*.05*dn; float tr=mix(1.,1.-dn,iS.z); return vec3((u.x-.5)*iS.x*tr,-dn*iS.y*(1.-.12*g*dn),w*iS.y*1.3+dn*dn*.32*g*iS.y); }
void main(){ vec2 u=uv; vec3 q=pt(u), a=pt(u+vec2(.05,0.))-pt(u-vec2(.05,0.)), b=pt(u+vec2(0.,.05))-pt(u-vec2(0.,.05)); vec3 n=normalize(cross(a,b)+1e-5); float c=cos(iP.w),s=sin(iP.w); mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c); vP=iP.xyz+R*q; vN=R*n; vC=iC; vT=u; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
export const flagFS = `precision highp float; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; in vec3 vP; in vec3 vN; in vec3 vC; in vec2 vT;
${SKYFN}${LIGHT}${BRICK}` + /* glsl */`void main(){ vec3 V=normalize(uCam-vP), N=normalize(vN); if(!gl_FrontFacing) N=-N; float F; vec3 alb=lin(vC)*texture(uTA,vec3(vT*1.4,11.)).rgb*1.7; vec3 c=lit(vP,N,N,V,alb,.8,.15,.5,1.,0.,F); o0=vec4(c,1.); o1=vec4(oct(N),F*.5,.7); }`;

// soft sprites: chimney smoke and hill mist
export const puffVS = /* glsl */`in vec4 iP; in vec4 iQ; uniform float uTime; uniform vec3 uCam; out vec2 vU; out float vA; out vec3 vP; flat out float vS; flat out float vM;
void main(){ vec3 c=iP.xyz; float r; vM=iQ.w; if(iQ.w<.5){ float life=fract(uTime*.075+iP.w); c.y+=life*7.5; c.x+=life*life*9.+sin(uTime*.6+iP.w*30.+life*5.)*.4*life; c.z-=life*life*2.4; r=mix(.38,3.1,sqrt(life)); vA=smoothstep(0.,.06,life)*pow(1.-life,1.6)*.5; } else { float s=uTime*iQ.y; c.x+=mod(s+iP.w*160.,160.)-80.; r=iQ.x; vA=iQ.z*smoothstep(80.,45.,abs(c.x-iP.x)); }
 vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); vU=position.xy; vS=iP.w*37.; vP=c+(R*position.x+U*position.y*(iQ.w<.5?1.:.34))*r; vA*=smoothstep(4.,16.,length(c-uCam)); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
export const puffFS = `precision highp float; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; in vec2 vU; in float vA; in vec3 vP; flat in float vS; flat in float vM;
${SKYFN}${LIGHT}` + /* glsl */`void main(){ float r=length(vU); if(r>1.) discard; vec2 q=vU*.21+vS+vec2(uTime*.012,-uTime*.03)*(vM<.5?1.:.12); float n=texture(uNoise,q).r*.65+texture(uNoise,q*2.3).g*.45; float a=smoothstep(1.,.15,r+(.55-n)*.95)*vA; if(a<.004) discard; Vol v=vol(vP,vec3(0.)); float rim=clamp(dot(normalize(vec3(vU.x,vU.y,.3)),normalize(vec3(-.8,.5,.2))),0.,1.); vec3 c=(uAmbUp*.55+uAmbHor*.6)*.62+uSunCol*cloudSh(vP)*(.10+.2*rim)+v.lamp*.7; o0=vec4(c*mix(.55,1.,n+.2),a); o1=vec4(0.); }`;
export const rainVS = /* glsl */`in vec4 iP; uniform float uTime; uniform vec3 uCam; uniform vec3 uBox; out float vA; out float vV; uniform vec3 uFwd; 
void main(){ vec3 c=uCam+uFwd*uBox.x*.5; vec3 v=vec3(3.2,-15.,1.2)*(.85+.3*iP.w); vec3 p=iP.xyz*uBox+v*uTime; p=mod(p-c+uBox*.5,uBox)+c-uBox*.5; vec3 d=normalize(v), s=normalize(cross(d,p-uCam)); float l=mix(.5,.95,iP.w); float ds=length(p-uCam); p+=d*position.y*l+s*position.x*max(.004,ds*.00030); vA=smoothstep(uBox.x*.06,uBox.x*.2,ds)*smoothstep(uBox.x*.55,uBox.x*.25,ds); vV=position.y; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
export const rainFS = `precision highp float; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; in float vA; in float vV; uniform vec3 uRainCol; void main(){ o0=vec4(uRainCol,vA*(1.-abs(vV))*.3); o1=vec4(0.); }`;
