// All shading for the scene. One lighting model is shared by town, ground, people and water.
import * as THREE from 'three';
import { SCALE } from './textures.js';

export const MAXL = 64;
const f = (n) => Number(n).toFixed(4);

export const SKY = /* glsl */`
uniform vec3 sunDir,sunCol,skyZen,skyHor,skyGlow; uniform float night,time;
vec3 sky(vec3 d){ float y=max(d.y,0.); float m=max(dot(normalize(vec3(d.x,0.,d.z)+1e-4),normalize(vec3(sunDir.x,0.,sunDir.z))),0.); vec3 h=mix(skyHor,skyGlow,pow(m,3.)*.8); vec3 c=mix(h,skyZen,1.-pow(1.-min(1.,y*1.15),2.2)); float s=max(dot(d,sunDir),0.); c+=skyGlow*(pow(s,24.)*.8+pow(s,220.)*3.); return c; }
`;

export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler3D;
#define PI 3.14159265
uniform sampler2DArray tAlb,tNrm; uniform highp sampler2D tSun,tSunDyn,tLampSh; uniform sampler2D tAO,tGrid,tMask; uniform sampler3D gR,gG,gB;
uniform mat4 sunM,sunDynM; uniform vec4 sunInfo; // map metres, depth range, texel, unused
uniform vec3 giMin,giInv,camPos; uniform vec4 lampP[${MAXL}]; uniform vec3 lampC[${MAXL}]; uniform vec4 gridInfo; uniform vec2 res; uniform float frame,giScale,wet,lampOn,fogK; uniform vec4 maskInfo;
${SKY}
float ign(vec2 p){ p+=5.588238*mod(frame,64.); return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float hash1(float n){ return fract(sin(n*78.233)*43758.5453); }
#ifndef TAPS
#define TAPS 8
#endif
float sunShadow(vec3 P,vec3 N,float nz){
#ifdef REFL
 vec4 q=sunM*vec4(P+N*.12,1.); vec3 c=q.xyz*.5+.5; return step(c.z-.0012,texture(tSun,c.xy).r);
#else
 vec4 q=sunM*vec4(P+N*.07,1.); vec3 c=q.xyz*.5+.5; if(any(greaterThan(abs(c.xy-.5),vec2(.5)))) return 1.;
 float bias=.0004,a0=nz*6.2831853,avg=0.,n=0.; float R=.34/sunInfo.x;
 for(int i=0;i<6;i++){ float a=a0+float(i)*2.399963,r=sqrt((float(i)+.5)/6.)*R; float d=texture(tSun,c.xy+vec2(cos(a),sin(a))*r).r; if(d<c.z-bias-r*sunInfo.x/sunInfo.y*.6){avg+=d;n+=1.;} }
 float s=1.;
 if(n>0.){ avg/=n; float pr=clamp((c.z-avg)*sunInfo.y*.022,.022,.34)/sunInfo.x; s=0.; for(int i=0;i<TAPS;i++){ float a=a0+float(i)*2.399963+1.,r=sqrt((float(i)+.5)/float(TAPS))*pr; s+=step(c.z-bias-r*sunInfo.x/sunInfo.y*.5,texture(tSun,c.xy+vec2(cos(a),sin(a))*r).r);} s/=float(TAPS); }
 vec4 e=sunDynM*vec4(P+N*.03,1.); vec3 g=e.xyz*.5+.5; if(s>0.&&all(lessThan(abs(g.xy-.5),vec2(.499)))){ float t=0.; for(int i=0;i<4;i++){ float a=a0+float(i)*2.399963,r=sqrt((float(i)+.5)/4.)*.0009; t+=step(g.z-.0005,texture(tSunDyn,g.xy+vec2(cos(a),sin(a))*r).r);} s*=t*.25; }
 return s;
#endif
}
vec3 giSH(vec3 P,vec3 N,out vec3 a,out vec3 bx,out vec3 by,out vec3 bz){ vec3 u=(P-giMin)*giInv; vec4 r=texture(gR,u),g=texture(gG,u),b=texture(gB,u); a=vec3(r.x,g.x,b.x); bx=vec3(r.y,g.y,b.y); by=vec3(r.z,g.z,b.z); bz=vec3(r.w,g.w,b.w); return max(a+.6667*(bx*N.x+by*N.y+bz*N.z),a*.08); }
float D_G(float nh,float a){ float a2=a*a,d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d); }
float V_G(float nv,float nl,float a){ float k=a*.5; return .25/((nv*(1.-k)+k)*(nl*(1.-k)+k)); }
vec2 octE(vec3 n){ n/=abs(n.x)+abs(n.y)+abs(n.z); vec2 p=n.y>=0.?n.xz:(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.); return p*.5+.5; }
struct Surf{ vec3 alb; float rough; float metal; vec3 N; vec3 Ng; float ao; float sheen; float trans; vec3 emis; float wrap; };
vec3 direct(Surf s,vec3 V,vec3 Ld,vec3 Lc){ float nl=dot(s.N,Ld); float d=max(nl,0.); float a=max(s.rough*s.rough,.003); vec3 F0=mix(vec3(.04),s.alb,s.metal); vec3 H=normalize(V+Ld); float nh=max(dot(s.N,H),0.),nv=max(dot(s.N,V),.02),vh=max(dot(V,H),0.); vec3 F=F0+(1.-F0)*pow(1.-vh,5.);
 float df=mix(d,max((nl+s.wrap)/(1.+s.wrap),0.),step(.001,s.wrap)); vec3 o=s.alb*(1.-s.metal)*df*(1.-F.g*.5)+min(D_G(nh,a),60.)*V_G(nv,max(d,.02),a)*F*d*PI; o+=s.alb*s.sheen*pow(1.-nv,3.)*d*1.6; o+=s.alb*vec3(1.1,1.05,.6)*s.trans*max(-nl,0.)*.8; return o*Lc; }
vec3 lampsLight(Surf s,vec3 V,vec3 P,float nz){ vec3 o=vec3(0.); vec2 gu=(P.xz-gridInfo.xy)*gridInfo.zw; if(any(greaterThan(abs(gu-.5),vec2(.5)))) return o; ivec4 id=ivec4(texture(tGrid,gu)*255.+.5);
 for(int i=0;i<4;i++){ int k=id[i]; if(k>=${MAXL}) continue; vec4 lp=lampP[k]; vec3 L=lp.xyz-P; float d2=dot(L,L),d=sqrt(d2); float w=1.-pow(d/lp.w,4.); if(w<=0.) continue; L/=d; float fl=.93+.07*sin(time*7.+float(k)*3.)*sin(time*11.3+float(k)*5.); float at=w*w/(d2+.35)*fl;
#ifndef REFL
  vec2 tile=vec2(k%8,k/8); float sh=0.; for(int j=0;j<2;j++){ float a=(nz+float(j)*.5)*6.283; vec3 dd=normalize(-L+vec3(cos(a),sin(a*1.7),sin(a))*.022); vec2 u=clamp(octE(dd),.008,.992); sh+=step(d-.16-.02*d,texture(tLampSh,(tile+u)/8.).r);} at*=sh*.5;
#endif
  if(at>0.) o+=direct(s,V,L,lampC[k]*at); }
 return o*lampOn; }
vec3 haze(vec3 c,vec3 P){ vec3 d=P-camPos; float l=length(d); d/=l; float m=max(dot(d,sunDir),0.); float hf=exp(-max(P.y,0.)*.035); float f=1.-exp(-max(l-118.,0.)*fogK*(.30+.70*hf)); float w=smoothstep(.22,-.30,d.x); vec3 hc=mix(skyHor*vec3(.72,.92,1.12),skyGlow,mix(.05+.55*w,.2,night))*mix(1.35,.95,night); f=1.-(1.-f)*exp(-max(l-235.,0.)*.0021); return mix(c,hc,f); }
vec3 lit(Surf s,vec3 V,vec3 P,out float shOut){ float nz=ign(gl_FragCoord.xy);
#ifdef REFL
 float sao=1.;
#else
 float sao=texture(tAO,gl_FragCoord.xy/res).r;
#endif
 float ao=s.ao*sao; vec3 a,bx,by,bz; vec3 E=giSH(P+s.Ng*.7,s.N,a,bx,by,bz)*giScale;
 float sh=dot(s.Ng,sunDir)>-.05||s.trans>0.||s.wrap>0.?sunShadow(P,s.Ng,nz):0.; shOut=sh; sh*=mix(1.,smoothstep(0.,.6,s.ao),.7);
 // multi-bounce ambient occlusion keeps bright materials from going grey in creases
 vec3 mao=max(vec3(ao),((ao*(2.0404*s.alb-.3324)-(4.7951*s.alb-.6417))*ao+(2.7552*s.alb+.6903))*ao);
 vec3 o=s.alb*(1.-s.metal)*E*mao; o+=direct(s,V,sunDir,sunCol)*sh;
 vec3 R=reflect(-V,s.N); float nv=max(dot(s.N,V),0.); vec3 F0=mix(vec3(.04),s.alb,s.metal); vec3 F=F0+(max(vec3(1.-s.rough),F0)-F0)*pow(1.-nv,5.);
 vec3 er=max(a+1.*(bx*R.x+by*R.y+bz*R.z),a*.05)*giScale; float skyVis=clamp(dot(er,vec3(.33))/max(dot(sky(vec3(0,1,0)),vec3(.33)),1e-4)*1.1,0.,1.); vec3 env=mix(sky(normalize(vec3(R.x,abs(R.y)+.02,R.z)))*skyVis,er,smoothstep(.15,.6,s.rough)); float so=clamp(pow(nv+ao,exp2(-16.*s.rough-1.))-1.+ao,0.,1.);
 o+=env*F*so*(1.-.5*s.rough)+s.alb*s.sheen*E*ao*pow(1.-nv,3.)*.6;
 if(lampOn>0.) o+=lampsLight(s,V,P,nz)*mix(1.,ao,.6);
 return o+s.emis; }
`;

const VS_STATIC = /* glsl */`precision highp float; precision highp int;
in vec3 position; in vec3 normal; in vec2 uv; in vec4 col; in vec4 mat;
uniform mat4 viewMatrix,projectionMatrix,modelMatrix; uniform float time;
out vec3 vP,vN; out vec2 vUv; out vec4 vCol; flat out ivec2 vLF; flat out vec2 vRP;
#ifdef BONES
in vec4 bone; uniform highp sampler2D tBones; mat4 bm(float b){ int i=int(b+.5); int x=(i%64)*3,y=i/64; vec4 a=texelFetch(tBones,ivec2(x,y),0),c=texelFetch(tBones,ivec2(x+1,y),0),d=texelFetch(tBones,ivec2(x+2,y),0); return transpose(mat4(a,c,d,vec4(0,0,0,1))); }
#endif
void main(){ vec3 p=position,n=normal;
#ifdef BONES
 float bw=bone.w/255.; mat4 m=bm(bone.x+bone.y*256.)*bw; if(bw<.995) m+=bm(bone.z+bone.y*256.)*(1.-bw); p=(m*vec4(p,1.)).xyz; n=mat3(m)*n;
#endif
 vec4 w=modelMatrix*vec4(p,1.); vN=mat3(modelMatrix)*n;
 if(mat.y==3.){ float k=mat.w/255.; w.xz+=vec2(sin(time*1.3+w.x*.7+w.z*.4),cos(time*1.1+w.z*.8))*.035*k; }
 if(mat.y==8.){ float k=mat.w/255.; w.xyz+=normalize(vN)*sin(time*1.7+uv.y*2.3+uv.x*1.7)*.05*k; }
 vP=w.xyz; vUv=uv; vCol=vec4(pow(col.rgb,vec3(2.2)),col.a); vLF=ivec2(mat.xy+.5); vRP=mat.zw/255.; gl_Position=projectionMatrix*viewMatrix*w; }`;

const FS_MAIN = /* glsl */`${COMMON}
in vec3 vP,vN; in vec2 vUv; in vec4 vCol; flat in ivec2 vLF; flat in vec2 vRP; layout(location=0) out vec4 oC;
const float SC[16]=float[16](${SCALE.map(f).join(',')});
vec3 bump(vec3 N,vec3 dpx,vec3 dpy,vec2 dux,vec2 duy,vec2 t,float k){ vec3 r1=cross(dpy,N),r2=cross(N,dpx); vec3 T=r1*dux.x+r2*duy.x,B=r1*dux.y+r2*duy.y; float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-14)); return normalize(N+(T*m*t.x+B*m*t.y)*k); }
void main(){
#ifdef REFL
 if(vP.y<.02) discard;
#endif
 vec3 Ng=normalize(vN); if(!gl_FrontFacing) Ng=-Ng;
#ifdef REFL
 Ng=normalize(vN);
#endif
 vec3 V=normalize(camPos-vP);
#ifdef REFL
 V.y=-V.y; V=normalize(vec3(camPos.x,-camPos.y,camPos.z)-vP);
#endif
 Surf s; s.metal=0.; s.sheen=0.; s.trans=0.; s.emis=vec3(0); s.wrap=0.; s.Ng=Ng; float refl=0.;
 vec3 dpx=dFdx(vP),dpy=dFdy(vP);
#ifdef TERRAIN
 vec2 xz=vP.xz; vec4 mk=texture(tMask,(xz-maskInfo.xy)*maskInfo.zw); vec4 macro=texture(tAlb,vec3(xz*.021,15.)); vec4 macro2=texture(tAlb,vec3(xz*.13+3.3,15.));
 float steep=1.-Ng.y; vec2 dx=dFdx(xz),dy=dFdy(xz);
 float w[5]; w[0]=mk.r; w[1]=mk.g; w[2]=mk.b; float rest=max(0.,1.-mk.r-mk.g-mk.b); float rk=smoothstep(.22,.42,steep+(macro2.g-.5)*.25); w[3]=rest*(1.-rk); w[4]=rest*rk;
 const int LY[5]=int[5](5,6,10,7,8); vec3 A=vec3(0); float R=0.,H=0.,AO=0.,tw=0.; vec2 tn=vec2(0); float hs[5]; vec4 al[5],nm[5]; float mx=0.;
 for(int i=0;i<5;i++){ hs[i]=0.; if(w[i]>.01){ float sc=SC[LY[i]]; vec2 q=i==4?vec2(xz.x+xz.y*.3,vP.y*1.2+xz.y*.4):xz; al[i]=textureGrad(tAlb,vec3(q/sc,float(LY[i])),dx/sc,dy/sc); nm[i]=textureGrad(tNrm,vec3(q/sc,float(LY[i])),dx/sc,dy/sc); hs[i]=w[i]+nm[i].b*.55*min(1.,w[i]*4.); mx=max(mx,hs[i]); } }
 for(int i=0;i<5;i++){ if(w[i]>.01){ float k=max(0.,hs[i]-mx+.16); vec3 a=al[i].rgb*al[i].rgb; if(i==3) a*=mix(vec3(.58,.74,.62),vec3(.98,.88,.74),macro.r); A+=a*k; R+=al[i].a*k; H+=nm[i].b*k; AO+=nm[i].a*k; tn+=(nm[i].xy*2.-1.)*k; tw+=k; } }
 A/=tw; R/=tw; H/=tw; AO/=tw; tn/=tw; A*=.72+.56*macro.b; float hard=(mk.r+mk.g);
 // rain left behind: joints and low patches hold water
 float pud=wet*hard*smoothstep(.47,.60,macro2.r*.62+macro.g*.42-(H-.5)*mix(.13,.34,night)); pud*=mix(.30,1.,night); float damp=wet*hard*smoothstep(.30,.62,macro.g*.5+macro2.r*.5+.08);
 A*=mix(1.,.52,damp*.8); R=mix(R,R*.55,damp); vec3 nn=vec3(tn*(1.-pud*.96),0.); s.N=normalize(Ng+vec3(nn.x,0.,nn.y)*mix(1.55,.2,pud)); A=mix(A,A*.55,pud); R=mix(R,.045,pud); AO=mix(AO,1.,pud);
 refl=max(pud,damp*.35); s.alb=A; s.rough=R; s.ao=AO*vCol.a;
#else
 int ly=vLF.x,fl=vLF.y; float sc=SC[ly]; vec2 off=vec2(vRP.x*7.31,vRP.x*3.77); vec2 uv=vUv/sc+off; vec2 dux=dFdx(vUv),duy=dFdy(vUv); vec4 A=texture(tAlb,vec3(uv,float(ly))),M=texture(tNrm,vec3(uv,float(ly))); vec3 alb=A.rgb*A.rgb; if(ly==15) alb=vec3(.74+.35*(A.a-.5)); vec2 tn=M.xy*2.-1.; float nk=1.; s.rough=A.a; s.ao=M.a*vCol.a; vec3 tint=vCol.rgb;
 if(fl==6){ // plaster wall: flaking render over rubble, rain streaks, rising damp
  vec4 m1=texture(tAlb,vec3(vP.xz*.031+vP.y*.043+vRP.x,15.)),m2=texture(tAlb,vec3(vUv*.47+vRP.x*5.,15.)); vec3 pl=alb*tint; float edge=vRP.y; float low=exp(-max(vUv.y,0.)*1.1);
  float fk=m2.r*.62+m2.a*.16+m1.g*.30+low*.16+(1.-vCol.a)*.22; float th=.93-edge*.17; float hole=smoothstep(th,th+.012,fk);
  float st=texture(tAlb,vec3(vUv.x*.55+vRP.x*3.,vUv.y*.045+vRP.x,15.)).a; float streak=smoothstep(.52,.8,st)*(.3+.7*(1.-vCol.a)); pl*=mix(vec3(1.),vec3(.66,.60,.52),clamp(streak*.62,0.,1.)); pl*=mix(vec3(1.),vec3(.58,.55,.43),clamp(low*(.35+m2.g*1.),0.,1.)); pl*=.80+.40*m1.b; pl=mix(pl,pl*vec3(1.05,.97,.86),m1.r);
  vec4 B=texture(tAlb,vec3(vUv/3.+off,1.)),BN=texture(tNrm,vec3(vUv/3.+off,1.)); alb=mix(pl,B.rgb*B.rgb*.95,hole); tn=mix(tn,BN.xy*2.-1.,hole); s.ao*=mix(1.,BN.a,hole); float lip=smoothstep(th-.018,th,fk)*(1.-hole); tn+=lip*.0; alb*=1.+lip*.16; s.ao*=1.-.35*smoothstep(th+.05,th,fk)*hole; s.rough=mix(s.rough,.9,hole);
 } else if(fl==10){ // quay masonry: weed line and wet band at the tide mark
  alb*=tint; float n=texture(tAlb,vec3(vUv*.17,15.)).r; float t=smoothstep(1.35,.35,vP.y+(n-.5)*1.); alb=mix(alb,alb*vec3(.30,.36,.20)+vec3(.006,.012,.002),t); s.rough=mix(s.rough,.32,t); refl=t*.2;
 } else if(fl==11){ // slates: lichen and moss
  vec4 m=texture(tAlb,vec3(vP.xz*.09+vP.y*.05,15.)),m3=texture(tAlb,vec3(vUv*.6+vRP.x*3.,15.)); alb*=tint; float li=smoothstep(.66,.78,m.r*.55+m3.g*.5)*vRP.y; alb=mix(alb,vec3(.40,.31,.11),li*.5); float mo=smoothstep(.62,.80,m.g*.62+m3.r*.40-.03); alb=mix(alb,vec3(.085,.10,.035),mo*.5); s.rough=mix(s.rough,.9,max(li,mo)); alb*=.75+.5*m.b;
 } else if(fl==12){ // painted wood, worn through at the edges and grain
  float wn=texture(tAlb,vec3(vUv*vec2(1.7,.6)+vRP.x*4.,15.)).r; float wear=smoothstep(.60,.72,wn*.62+(.5-M.b)*1.2+vRP.y*.10); alb=mix(tint*(.85+.2*alb.g),vec3(.30,.23,.16)*alb*1.4,wear); s.rough=mix(.48,.8,wear); nk=.7;
 } else if(fl==7){ s.metal=1.; alb*=tint; s.rough=clamp(s.rough,.2,.8); s.metal=smoothstep(.75,.45,A.a); 
 } else alb*=tint;
 s.alb=alb; 
 if(fl==5||fl==8){ s.sheen=.8; nk=.8; if(fl==8){ s.trans=.55; } }
 if(fl==3){ s.trans=.75; s.rough=.55; s.wrap=.25; nk=.3; s.alb*=.7+.6*texture(tAlb,vec3(vP.xz*.11,15.)).r; }
 if(fl==4){ s.wrap=.35; s.rough=.5; nk=.12; s.alb=tint*(.94+.1*alb.g); }
 s.N=bump(Ng,dpx,dpy,dux,duy,tn,nk);
#ifdef REFL
 s.N=Ng;
#endif
 if(fl==1){ // old glass: every pane sits at its own angle; candlelit rooms behind
  vec2 pn=floor(vUv*vec2(2.,3.)); float h=hash1(pn.x*3.1+pn.y*7.7+vRP.x*91.),h3=hash1(vRP.x*57.+3.); vec3 T=normalize(cross(vec3(0,1,0),Ng)+1e-5); vec3 wob=(T*(h-.5)+vec3(0,1,0)*(fract(h*7.)-.5))*.10; s.N=normalize(Ng+wob+.03*(vec3(M.xy,0.)-.5));
  vec3 Vt=V-Ng*dot(V,Ng); vec2 iu=vUv+vec2(dot(-Vt,T),-Vt.y)*.35/max(dot(V,Ng),.25); float cur=smoothstep(.30,.42,abs(iu.x-.5)+.02*sin(iu.y*14.)*step(.3,h3))*step(.25,h3); vec3 room=mix(vec3(.035,.026,.018),vec3(.34,.30,.24),cur*.75);
  s.alb=room; s.rough=.07; s.ao=vCol.a; float on=step(vRP.y,.99); vec3 wc=mix(vec3(1.,.42,.11),vec3(1.,.56,.22),h3); float glo=exp(-dot(iu-vec2(.5,.35),iu-vec2(.5,.35))*3.2); s.emis=wc*(cur*.55+glo*1.35+.12)*(.55+.9*h3)*on*night*1.9*(.96+.04*sin(time*5.+h3*40.)); refl=.0;
 } else if(fl==2){ s.emis=lampOn*vec3(1.,.50,.17)*(6.+10.*vRP.y); s.alb=mix(vec3(.30,.27,.21),vec3(.2),lampOn); s.rough=.08; s.N=Ng; s.ao=1.;
 } else if(fl==14){ s.alb=vec3(.015,.045,.045); s.rough=.05; s.ao=1.; vec2 q=vP.xz; s.N=normalize(vec3(.05*sin(q.x*9.+time*2.1)+.04*sin(q.y*13.-time*2.7+q.x*4.),1.,.05*cos(q.y*10.+time*1.9)+.04*sin(q.x*15.+time*3.1)));
 } else if(fl==13){ vec2 q=vUv; float r=length(q),an=atan(q.x,q.y); vec3 c=vec3(.80,.76,.66); float tk=fract(an/6.28318*12.+.5)-.5; c=mix(c,vec3(.03),smoothstep(.055,.035,abs(tk)*r*.52*1.)*step(.66,r)*step(r,.86)); c=mix(c,vec3(.45,.30,.08),smoothstep(.02,.0,abs(r-.93)-.03)); vec2 hd=vec2(.72,.69),md=vec2(-.5,.866); float a1=dot(q,hd),b1=abs(dot(q,vec2(-hd.y,hd.x))),a2=dot(q,md),b2=abs(dot(q,vec2(-md.y,md.x))); c=mix(c,vec3(.02),step(b1,.045)*step(-.1,a1)*step(a1,.46)); c=mix(c,vec3(.02),step(b2,.03)*step(-.12,a2)*step(a2,.68)); s.alb=c; s.rough=.4; s.N=Ng; s.emis=c*vec3(1.,.6,.25)*lampOn*.9; }
#endif
 float sh; vec3 c=lit(s,V,vP,sh); c=haze(c,vP);
 oC=vec4(min(c,vec3(80.)),refl); }`;

const FS_DEPTH = 'precision highp float; out vec4 o; void main(){ o=vec4(1.); }';
const FS_DIST = 'precision highp float; in vec3 vP; uniform vec3 lp; out vec4 o; void main(){ o=vec4(length(vP-lp)); }';

const FS_WATER = /* glsl */`${COMMON}
in vec3 vP; layout(location=0) out vec4 oC; uniform sampler2D tRefl,tCoast; uniform sampler2D tWave; uniform vec4 coastInfo; uniform vec3 deepCol,shalCol; uniform vec4 glit;
vec4 wv(vec2 p,float s,vec2 d){ return texture(tWave,p/s+d*time); }
void main(){ vec3 d=vP-camPos; float dist=length(d); vec3 V=-d/dist; vec2 p=vP.xz; vec2 cu=(p-coastInfo.xy)*coastInfo.zw; vec4 co=texture(tCoast,cu); bool in_=all(lessThan(abs(cu-.5),vec2(.499))); float cd=in_?co.r:40.; float bed=in_?co.g:-9.; float shelter=in_?co.b:1.;
 vec2 dr=vec2(-.35,-.94); float tm=1.; vec4 w1=wv(p,17.,dr*.012),w2=wv(p.yx*vec2(1.,-1.),7.3,vec2(.011,.021)),w3=wv(p,2.9,vec2(-.03,.024)),w4=wv(p,61.,dr*.006); float calm=mix(.62,1.1,shelter); float far=1./(1.+dist*dist*.00004);
 vec2 sl=((w1.xy-.5)*.75+(w4.xy-.5)*.7)*calm+((w2.xy-.5)*.85*calm+(w3.xy-.5)*.50)*mix(.62,1.,far); sl*=.80; vec3 N=normalize(vec3(sl.x,1.,sl.y)); float hgt=(w1.z+w2.z*.6+w4.z)*.4;
 float nv=max(dot(N,V),.02); float F=.045+.045*night+.90*pow(1.-nv,3.6);
 vec2 su=gl_FragCoord.xy/res; vec3 R=reflect(-V,N); R.y=abs(R.y); float paw=texture(tAlb,vec3(p*.012+time*vec2(.0012,.0006),15.)).r; sl*=.65+1.0*smoothstep(.35,.7,paw); N=normalize(vec3(sl.x,1.,sl.y)); vec2 ds=sl*vec2(.085,.13)*clamp(38./dist,.12,1.)*3.4; ds.y=abs(ds.y)*-1.*.5+ds.y*.5; float nz=ign(gl_FragCoord.xy); vec3 rf=vec3(0.); for(int i=0;i<4;i++){ float k=(float(i)+nz)/4.-.5; rf+=min(texture(tRefl,clamp(su+ds*(1.+k*.9)+vec2(k*.004,k*.030)*clamp(60./dist,.2,1.),.002,.998)).rgb,vec3(6.)); } rf*=.25; float sh=sunShadow(vP,vec3(0,1,0),nz); vec3 a,bx,by,bz; vec3 E=in_?giSH(vP+vec3(0,.8,0),vec3(0,1,0),a,bx,by,bz)*giScale:sky(vec3(0,1,0));
 vec3 li=E+sunCol*max(sunDir.y,0.)*sh*.9; float dep=max(-bed+.05,0.); vec3 ab=exp(-dep*vec3(1.05,.42,.36)*1.5); float face=clamp(dot(normalize(vec3(sl.x,.55,sl.y)),sunDir)*1.25-.05,0.,1.6); vec3 body=mix(deepCol,shalCol,exp(-dep*.42))*(li*.55+li*face*.75); body+=shalCol*sunCol*sh*pow(max(hgt-.35,0.),1.5)*.25;
 vec3 sand=vec3(.30,.25,.17)*(.7+.6*texture(tAlb,vec3(p*.2,15.)).r); vec3 c=mix(body,sand*li*ab,ab*.9); c*=.80+.40*smoothstep(.3,.75,paw);
 c=c*(1.-F)+rf*F*1.0;
 vec3 H=normalize(V+sunDir); float nh=max(dot(N,H),0.); float al=mix(.012,.05,clamp(dist/250.,0.,1.)); c+=sunCol*sh*min(D_G(nh,al),90.)*.25*F*mix(1.,.4,night);
 if(glit.w>0.){ vec3 G=normalize(V+glit.xyz); float g=max(dot(N,G),0.); float tw=texture(tAlb,vec3(p*.9+time*.05,15.)).a; c+=vec3(.55,.75,1.)*glit.w*min(D_G(g,.07),40.)*smoothstep(.52,.82,tw)*.034; }
 // foam: a lapping line on walls and beach, plus flecks on crests
 float n1=texture(tAlb,vec3(p*.21+time*.008*vec2(1.,-.6),15.)).a,n2=texture(tAlb,vec3(p*.07-time*.006,15.)).g; float lap=.32*sin(time*.9+n2*9.)+.35; float fw=smoothstep(.55+lap,.0,cd)*smoothstep(.40,.62,n1+smoothstep(.6,.0,cd)*.25); float ring=smoothstep(.16,.0,abs(cd-1.25-lap*1.1-(n2-.5)*1.4))*smoothstep(.50,.66,n1)*.55; float cap=smoothstep(.73,.86,hgt*.62+n1*.36)*shelter*.5; float foam=clamp(fw+ring+cap,0.,1.); 
 vec3 fc=vec3(.80,.82,.80)*(E+sunCol*max(sunDir.y,.1)*sh); c=mix(c,fc,foam*.82);
 if(lampOn>0.){ Surf s; s.alb=vec3(.03,.05,.05); s.rough=.22; s.metal=0.; s.N=N; s.Ng=vec3(0,1,0); s.ao=1.; s.sheen=0.; s.trans=0.; s.emis=vec3(0); s.wrap=0.; c+=lampsLight(s,V,vP,nz)*.7; }
 oC=vec4(min(haze(c,vP),vec3(80.)),0.); }`;
const VS_WORLD = 'precision highp float; in vec3 position; uniform mat4 viewMatrix,projectionMatrix,modelMatrix; out vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
const FS_SKY = `precision highp float; in vec3 vP; uniform vec3 camPos; ${SKY} layout(location=0) out vec4 o; void main(){ vec3 d=normalize(vP-camPos); vec3 c=sky(d); o=vec4(min(c,vec3(20.)),0.); }`;

export function materials(U, tier) {
  const mk = (vs, fs, defines = {}, extra = {}, uni = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, defines, uniforms: { ...U, ...uni }, ...extra });
  const T = { TAPS: tier.taps }, D = THREE.DoubleSide, B = THREE.BackSide;
  const lp = { value: new THREE.Vector3() };
  return {
    lp,
    main: { town: mk(VS_STATIC, FS_MAIN, { ...T }), ground: mk(VS_STATIC, FS_MAIN, { ...T, TERRAIN: 1 }), folk: mk(VS_STATIC, FS_MAIN, { ...T, BONES: 1 }), leaf: mk(VS_STATIC, FS_MAIN, { ...T }, { side: D }) },
    refl: { town: mk(VS_STATIC, FS_MAIN, { REFL: 1 }, { side: B }), ground: mk(VS_STATIC, FS_MAIN, { REFL: 1, TERRAIN: 1 }, { side: B }), folk: mk(VS_STATIC, FS_MAIN, { REFL: 1, BONES: 1 }, { side: B }), leaf: mk(VS_STATIC, FS_MAIN, { REFL: 1 }, { side: D }) },
    depth: { town: mk(VS_STATIC, FS_DEPTH, {}, { side: D, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 }), folk: mk(VS_STATIC, FS_DEPTH, { BONES: 1 }, { side: D }) },
    dist: mk(VS_STATIC, FS_DIST, {}, { side: D }, { lp }),
    water: mk(VS_WORLD, FS_WATER, { ...T }),
    sky: mk(VS_WORLD, FS_SKY, {}, { side: B, depthWrite: false }),
  };
}
