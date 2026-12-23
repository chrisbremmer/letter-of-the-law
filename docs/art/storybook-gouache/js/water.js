// The sea: flat strokes laid along the horizon, banded by depth, with a real (small) mirror pass.
import * as THREE from 'three';
import { COMMON } from './paint.js';

export function makeWater(uniforms) {
  const g = new THREE.PlaneGeometry(1500, 1500, 1, 1).rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...uniforms },
    vertexShader: 'out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: COMMON + /* glsl */`
in vec3 vP; layout(location=0) out vec4 oCol; layout(location=1) out vec4 oAux;
uniform sampler2D tRefl; uniform mat4 uReflM; uniform vec3 uSeaDeep,uSeaMid,uSeaShoal,uSeaLight,uFoam;
void main(){
  float dist=length(cameraPosition-vP), wpp=dist*uPx; vec3 V=(cameraPosition-vP)/dist;
  vec2 q=mat2(.927,.375,-.375,.927)*vP.xz; // strokes lie along the picture's horizontal
  float t=uTime;
  vec2 sw=vec2(sin(q.y*.35+t*.5)*.35,sin(q.x*.18+t*.6)*.22+sin(q.x*.41-t*.4)*.10);
  vec4 b=brush(vec2(q.x*.62+t*.10,q.y*1.25)+sw,wpp*1.25), b2=brush(vec2(q.x*.5-t*.07,q.y*1.5)+sw.yx*.8+3.7,wpp*.8);
  vec2 mu=mapUV(vP.xz); vec2 in01=step(vec2(0.),mu)*step(mu,vec2(1.)); vec2 em=min(mu,1.-mu); float inside=in01.x*in01.y*smoothstep(0.,.10,min(em.x,em.y));
  float gnd=mix(-3.2,textureLod(tGround,mu,4.6).r,inside), solid=mix(-3.2,min(textureLod(tHeight,mu+(b.rg-.5)*.004,2.4).r,1.5),inside);
  float swell=sin(q.y*.55+sin(q.x*.13+t*.2)*1.6+t*.55)*.5+.5; float n=swell*.5+(b.r-.5)*.9+.25;
  float shoal=smoothstep(-3.1,-.6,gnd+(b.g-.5)*.8);
  vec3 c=mix(uSeaDeep,uSeaMid,smoothstep(.25,.75,n)); c=mix(c,uSeaShoal,shoal*.85); 
  c=mix(c,mix(uSeaMid,uSeaLight,.75),smoothstep(.70,.86,b2.a*.62+n*.42)*.8);
  c=mix(c,uSeaDeep,smoothstep(.62,.8,b2.r*.7+(1.-swell)*.35)*(1.-shoal)*.55);
  float sh=sunShadow(vP+vec3(b.g-.5,0.,b.a-.5)*wpp*9.); sh*=mix(1.,cloud(vP.xz),.55*smoothstep(0.,.16,min(em.x,em.y))); c=mix(c*mix(vec3(.60,.70,.86),vec3(.8,.85,.95),uNight),c,smoothstep(.2,.8,sh));
  // mirror, dragged down the picture by the brush
  vec4 rp=uReflM*vec4(vP,1.); vec2 ru=rp.xy/rp.w; vec3 r1=vec3(0.); float gl=0.; float drag=.010+.026*uNight;
  for(int i=0;i<4;i++){ vec2 o=vec2((b.r-.5)*.012,(b.g-.5)*.022-(float(i)-.6)*drag); vec4 s=texture(tRefl,ru+o); r1+=s.rgb*.25; gl+=s.a*.25; r1+=s.rgb*s.a*uNight*.55; }
  float fr=.22+.62*pow(1.-max(V.y,0.),2.2); fr*=.65+.6*smoothstep(.2,.8,b2.r); fr*=1.-.5*shoal*(1.-uNight); fr=clamp(fr+gl*1.1,0.,.95);
  c=mix(c,r1,fr);
  c+=lampLight(vP,vec3(0.,1.,0.))*uLampCol*uLamp*.14;
  if(uNight>.01){ vec2 aw=-normalize(V.xz)*(length(V.xz)/max(V.y,.12)); vec3 sk=vec3(0.); for(int i=0;i<5;i++){ float hh=1.6+float(i)*1.15+(b.g-.5)*2.; sk=max(sk,texture(tLamp,mapUV(vP.xz+aw*hh+vec2((b.r-.5)*.9,0.))).rgb); }
    float si=max(sk.r-.13,0.)*3.6; si=si/(1.+si*.8); c=mix(c,mix(vec3(.95,.45,.16),vec3(1.,.82,.46),smoothstep(.3,.95,si)),clamp(si*1.5,0.,1.)*smoothstep(.30,.50,b2.r*.6+b.a*.4+si*.14)*uNight*.92*inside*step(solid,.6)); }
  // foam against walls, rocks and sand
  float near=solid+sin(t*.8+q.x*.35+b.a*3.)*.28; float f1=smoothstep(-1.35,-.75,near+(b2.r-.5)*1.3), f2=smoothstep(-2.35,-2.05,near+(b2.g-.5)*.9)*smoothstep(-1.55,-1.95,near+(b.g-.5)*.6);
  float under=step(.1,textureLod(tHeight,mu,0.).r)*step(gnd,-.8)*inside; f1*=1.-.9*under; f2*=1.-.7*under;
  c=mix(c,uFoam,clamp(f1*.85+f2*.55,0.,1.)*step(.25,b2.b+b.a*.5)*smoothstep(.12,.3,b2.a+b.r*.3));
  // sun or moon path
  vec3 R=reflect(-V,normalize(vec3((b.r-.5)*.34,1.,(b.g-.5)*.34))); float sp=pow(max(dot(R,uSun),0.),60.); c=mix(c,uSunCol*vec3(1.),smoothstep(.25,.6,sp*step(.35,b2.a))*.75*(.5+.5*uNight));
  { float az=dot(normalize(vP.xz-cameraPosition.xz),vec2(-.481,-.877)), m=smoothstep(.9925,.99995,az)*(.38+.62*smoothstep(130.,235.,dist)); float st=smoothstep(1.02-m*.95,1.10-m*.95,b2.a*.75+b.r*.25+swell*.06); c=mix(c,mix(vec3(.36,.56,.76),vec3(.84,.91,.92),b2.r*smoothstep(120.,230.,dist)+.1),st*uNight*.85*sh); }
  float tw=step(.955,b2.a)*step(.5,b.r)*(.5+.5*sin(t*2.+b2.g*40.)); c=mix(c,uFoam,tw*.55*(1.-uNight));
  c=aerial(c,dist,0.,b.r-.5); oCol=vec4(c,gl*.25*uNight); oAux=vec4(b.rg,.9,b.b*.6+.2);
}` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5;
  return mesh;
}

const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _plane = new THREE.Plane(), _cp = new THREE.Vector4(), _q = new THREE.Vector4();
export function mirrorCamera(cam, out, target, matrix) {
  _p.setFromMatrixPosition(cam.matrixWorld); _d.set(0, 0, -1).applyQuaternion(cam.quaternion);
  out.position.set(_p.x, -_p.y, _p.z); out.up.set(0, 1, 0).applyQuaternion(cam.quaternion); out.up.y *= -1;
  out.lookAt(_p.x + _d.x, -(_p.y + _d.y), _p.z + _d.z); out.updateMatrixWorld(); out.projectionMatrix.copy(cam.projectionMatrix);
  matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(out.projectionMatrix).multiply(out.matrixWorldInverse);
  // clip everything under the surface with an oblique near plane
  _plane.set(new THREE.Vector3(0, 1, 0), 0.02).applyMatrix4(out.matrixWorldInverse); _cp.set(_plane.normal.x, _plane.normal.y, _plane.normal.z, _plane.constant);
  const e = out.projectionMatrix.elements; _q.set((Math.sign(_cp.x) + e[8]) / e[0], (Math.sign(_cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
  _cp.multiplyScalar(2 / _cp.dot(_q)); e[2] = _cp.x; e[6] = _cp.y; e[10] = _cp.z + 1; e[14] = _cp.w; out.projectionMatrixInverse.copy(out.projectionMatrix).invert();
}
