(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
/* 휴대폰 화면 확대(두 번 탭·두 손가락) 막기 */
document.addEventListener('gesturestart',function(e){e.preventDefault()},{passive:false});
document.addEventListener('dblclick',function(e){e.preventDefault()},{passive:false});
(function(){var last=0;document.addEventListener('touchend',function(e){var n=Date.now(),t=e.target;if(n-last<320&&!(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA')))e.preventDefault();last=n},{passive:false})})();
var cv=$('world');
function fail(){$('err').style.display='block';$('go').classList.add('hide')}
if(!window.THREE){fail();return}
var renderer;
try{renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true})}catch(e){fail();return}
var LOW=matchMedia('(pointer:coarse)').matches;
var DPR=Math.min(window.devicePixelRatio||1,LOW?1.5:2);
renderer.setPixelRatio(DPR);

/* ---------- helpers ---------- */
function ss(a,b,x){var t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;var t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
var rnd=rng(2025);
function mat(color,extra){var o={color:color,roughness:.92,metalness:0};if(extra)for(var k in extra)o[k]=extra[k];return new THREE.MeshStandardMaterial(o)}
function vmat(extra){var o={vertexColors:true};if(extra)for(var k in extra)o[k]=extra[k];return mat(0xffffff,o)}
function glow(color,extra){var o={color:color};if(extra)for(var k in extra)o[k]=extra[k];return new THREE.MeshBasicMaterial(o)}
function col(h){return new THREE.Color(h)}
function rgb(r,g,b){return new THREE.Color(r,g,b)}
function v2(x,y){return new THREE.Vector2(x,y)}
function vec(x,y,z){return new THREE.Vector3(x,y,z)}
var scene=new THREE.Scene(),D=new THREE.Object3D(),CC=new THREE.Color(),WHITE=new THREE.Color(1,1,1),UP=new THREE.Vector3(0,1,0);
function add(geo,m,x,y,z,parent){var o=new THREE.Mesh(geo,m);o.position.set(x||0,y||0,z||0);(parent||scene).add(o);return o}
function M(x,y,z,rx,ry,rz,sx,sy,sz){D.position.set(x||0,y||0,z||0);D.rotation.set(rx||0,ry||0,rz||0);var u=sx==null?1:sx;D.scale.set(u,sy==null?u:sy,sz==null?u:sz);D.updateMatrix();return D.matrix.clone()}
function merge(list,shade){
  var n=0,gs=list.map(function(it){var g=it[0].index?it[0].toNonIndexed():it[0].clone();if(!g.attributes.normal)g.computeVertexNormals();if(it[1])g.applyMatrix4(it[1]);n+=g.attributes.position.count;return g});
  var pos=new Float32Array(n*3),nor=new Float32Array(n*3),cl=new Float32Array(n*3),o=0;
  gs.forEach(function(g,k){var p=g.attributes.position.array,q=g.attributes.normal.array,c=list[k][2]||WHITE,vc=g.attributes.color?g.attributes.color.array:null;
    for(var i=0;i<p.length;i+=3){pos[o]=p[i];pos[o+1]=p[i+1];pos[o+2]=p[i+2];nor[o]=q[i];nor[o+1]=q[i+1];nor[o+2]=q[i+2];
      var s=shade?(1-shade)+shade*(.5+.5*q[i+1]):1;if(vc){cl[o]=c.r*s*vc[i];cl[o+1]=c.g*s*vc[i+1];cl[o+2]=c.b*s*vc[i+2]}else{cl[o]=c.r*s;cl[o+1]=c.g*s;cl[o+2]=c.b*s}o+=3}});
  var out=new THREE.BufferGeometry();out.setAttribute('position',new THREE.BufferAttribute(pos,3));out.setAttribute('normal',new THREE.BufferAttribute(nor,3));out.setAttribute('color',new THREE.BufferAttribute(cl,3));return out}
function nz(x,y,z){return Math.sin(x*1.7+y*2.3+z*1.1)*Math.sin(x*.9-z*2.1+y*.7)+.5*Math.sin(x*3.1+z*2.7-y*1.9)}
function blob(r,detail,amp,freq,seed){var g=new THREE.IcosahedronGeometry(r,detail),p=g.attributes.position,n=g.attributes.normal;
  for(var i=0;i<p.count;i++){var x=p.getX(i),y=p.getY(i),z=p.getZ(i),l=Math.sqrt(x*x+y*y+z*z),k=1+amp*nz(x/r*freq+seed,y/r*freq,z/r*freq-seed);p.setXYZ(i,x*k,y*k,z*k);n.setXYZ(i,x/l,y/l,z/l)}return g}
function foliage(r,detail,seed){var g=new THREE.IcosahedronGeometry(r,detail),p=g.attributes.position,n=g.attributes.normal,cl=new Float32Array(p.count*3);
  for(var i=0;i<p.count;i++){var x=p.getX(i)/r,y=p.getY(i)/r,z=p.getZ(i)/r,a=nz(x*1.5+seed,y*1.5,z*1.5-seed),b=nz(x*5+seed*2,y*5-seed,z*5),k=1+.22*a+.08*b;
    p.setXYZ(i,x*k*r,y*k*r,z*k*r);n.setXYZ(i,x,y,z);var s=.5+.5*Math.max(-.4,y)+.16*b;cl[i*3]=cl[i*3+1]=cl[i*3+2]=Math.max(.25,s)}
  g.setAttribute('color',new THREE.BufferAttribute(cl,3));return g}
function petal(len,wid,cup){var g=new THREE.BufferGeometry(),h=wid/2,m=len*.45,c=cup||0;
  g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,m,c,h,m,c,-h,m,c,h,len,c*.3,0,m,c,-h],3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0],3));return g}
var Q=new THREE.Quaternion(),V1=new THREE.Vector3(),ONE=new THREE.Vector3(1,1,1);
function seg(a,b,r0,r1,c,sides){var d=V1.copy(b).sub(a),len=d.length();var g=new THREE.CylinderGeometry(r1,r0,len,sides||6);g.translate(0,len/2,0);Q.setFromUnitVectors(UP,d.normalize());return [g,new THREE.Matrix4().compose(a,Q,ONE),c]}
function inst(geo,m,n,parent){var o=new THREE.InstancedMesh(geo,m,n);o.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*3).fill(1),3);o.count=0;o.frustumCulled=false;(parent||scene).add(o);return o}
function put(o,x,y,z,ry,sx_,sy_,sz_,color){D.position.set(x,y,z);D.rotation.set(0,ry||0,0);D.scale.set(sx_||1,sy_||sx_||1,sz_||sx_||1);D.updateMatrix();o.setMatrixAt(o.count,D.matrix);if(color)o.setColorAt(o.count,color);o.count++}
function putR(o,x,y,z,rx,ry,rz,s,color){D.position.set(x,y,z);D.rotation.set(rx,ry,rz);D.scale.set(s,s,s);D.updateMatrix();o.setMatrixAt(o.count,D.matrix);if(color)o.setColorAt(o.count,color);o.count++}
var uT={value:0},uP={value:new THREE.Vector3(999,0,999)};
function windy(m,amt,push){m.onBeforeCompile=function(sh){sh.uniforms.uT=uT;sh.uniforms.uP=uP;sh.uniforms.uAmt={value:amt};sh.uniforms.uPush={value:push};
  sh.vertexShader='uniform float uT;\nuniform float uAmt;\nuniform float uPush;\nuniform vec3 uP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat wp=instanceMatrix[3].x*.6+instanceMatrix[3].z*.7;float ww=(sin(uT*1.3+wp)*.06+sin(uT*2.9+wp*1.7)*.025)*uAmt*position.y*position.y;transformed.x+=ww;transformed.z+=ww*.6;vec2 dp=vec2(instanceMatrix[3].x,instanceMatrix[3].z)-uP.xz;float dd=length(dp)+.0001;float pk=(1.-smoothstep(.2,1.1,dd))*uPush*position.y;vec3 ld=vec3(dp.x/dd,0.,dp.y/dd)*mat3(instanceMatrix[0].xyz,instanceMatrix[1].xyz,instanceMatrix[2].xyz);transformed.xz+=ld.xz*pk;transformed.y-=pk*.45;\n#endif')};return m}
var N3='float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}\n';
function surf(m,code){m.onBeforeCompile=function(sh){
  sh.vertexShader='varying vec3 vTW;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\nvTW=(modelMatrix*instanceMatrix*vec4(transformed,1.0)).xyz;\n#else\nvTW=(modelMatrix*vec4(transformed,1.0)).xyz;\n#endif');
  sh.fragmentShader='varying vec3 vTW;\n'+N3+sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+code)};
  m.customProgramCacheKey=function(){return code};return m}
function barkTex(m){return surf(m,'vec3 bq=vTW*vec3(9.,2.2,9.);float bb=n3(bq)*.6+n3(bq*2.6)*.4;diffuseColor.rgb*=.5+.8*smoothstep(.28,.66,bb);')}
function leafTex(m){return surf(m,'float l1=n3(vTW*6.),l2=n3(vTW*17.),l3=n3(vTW*41.);diffuseColor.rgb*=.7+1.2*(l1*.4+l2*.35+l3*.25);')}
function stoneTex(m){return surf(m,'float s1=n3(vTW*3.),s2=n3(vTW*13.),s3=n3(vTW*37.);diffuseColor.rgb*=.78+.4*(s1*.45+s2*.35+s3*.2);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.85,1.12,.86),smoothstep(.62,.8,n3(vTW*1.7+5.))*.3);')}
var haloTex=(function(){var c=document.createElement('canvas');c.width=c.height=128;var g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);
  r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.25,'rgba(255,255,255,.4)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)})();
function halo(color,size,op,x,y,z,parent,nofog){var s=new THREE.Sprite(new THREE.SpriteMaterial({map:haloTex,color:color,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:op,fog:!nofog}));
  s.scale.set(size,size,1);s.position.set(x,y,z);(parent||scene).add(s);return s}
var redraws=[];
function canvasTex(w,h,draw){var c=document.createElement('canvas');c.width=w;c.height=h;var t=new THREE.CanvasTexture(c);function r(){draw(c.getContext('2d'),w,h);t.needsUpdate=true}r();redraws.push(r);return t}
var SERIF='"Nanum Myeongjo","Batang",serif';
if(document.fonts&&document.fonts.load)Promise.all([document.fonts.load('800 40px "Nanum Myeongjo"'),document.fonts.load('700 40px "Nanum Myeongjo"')]).then(function(){redraws.forEach(function(f){f()})}).catch(function(){});

/* ---------- the pilgrim's loop ---------- */
var CP=[[0,32],[13,27.5],[22,16],[25.5,1],[22,-14],[13,-26],[0,-32],[-13,-28],[-22,-17],[-25.5,-2],[-23,14],[-13,26]];
var curve=new THREE.CatmullRomCurve3(CP.map(function(p){return vec(p[0],0,p[1])}),true,'catmullrom',.5);curve.arcLengthDivisions=800;
var LEN=curve.getLength(),NS=640,sx=new Float32Array(NS),sz=new Float32Array(NS),stx=new Float32Array(NS),stz=new Float32Array(NS),i;
for(i=0;i<NS;i++){var p_=curve.getPointAt(i/NS),t_=curve.getTangentAt(i/NS);sx[i]=p_.x;sz[i]=p_.z;stx[i]=t_.x;stz[i]=t_.z}
function at(u){u=((u%1)+1)%1;var k=Math.floor(u*NS)%NS,nx=-stz[k],nzz=stx[k],o=(nx*sx[k]+nzz*sz[k])>0?1:-1;return {x:sx[k],z:sz[k],tx:stx[k],tz:stz[k],nx:nx,nz:nzz,ox:nx*o,oz:nzz*o}}
function distPath(x,z){var best=1e9,bi=0;for(var k=0;k<NS;k+=2){var dx=x-sx[k],dz=z-sz[k],d=dx*dx+dz*dz;if(d<best){best=d;bi=k}}
  best=Math.sqrt(best);if(z>31&&z<50)best=Math.min(best,Math.abs(x));return {d:best,i:bi}}
function nearU(x,z){var best=1e9,bi=0;for(var k=0;k<NS;k++){var dx=x-sx[k],dz=z-sz[k],d=dx*dx+dz*dz;if(d<best){best=d;bi=k}}return bi/NS}

/* ---------- landmarks along the loop ---------- */
var qH=at(.5),HC={x:qH.x+qH.ox*6.5,z:qH.z+qH.oz*6.5};
var qG=at(.755),GR={x:qG.x+qG.ox*8,z:qG.z+qG.oz*8};GR.ry=Math.atan2(qG.x-GR.x,qG.z-GR.z);
var qM=at(.235),MO={x:qM.x-qM.ox*7.5,z:qM.z-qM.oz*7.5};MO.ry=Math.atan2(qM.x-MO.x,qM.z-MO.z);
var qT=at(.605),TB={x:qT.x+qT.ox*6,z:qT.z+qT.oz*6};TB.ry=Math.atan2(qT.x-TB.x,qT.z-TB.z);
var BELL={x:10.5,z:19};

/* ---------- ground shape ---------- */
function height(x,z){var dh=Math.hypot(x-HC.x,z-HC.z),h=4.6*ss(21,2.5,dh);
  var mask=Math.max(ss(7,13,Math.abs(x)),ss(50,56,z),ss(-6,-12,z));
  return h+.35*(Math.sin(x*.13+1)*Math.cos(z*.11)+.4*Math.sin(x*.31-z*.27))*mask}
var CH={x0:-5,x1:5,z0:-2,z1:12};
function inChapel(x,z,m){m=m||0;return x>CH.x0-m&&x<CH.x1+m&&z>CH.z0-m&&z<CH.z1+m}
function groundY(x,z){return inChapel(x,z,.4)?.15:height(x,z)}

/* ---------- colliders, light spots ---------- */
var circles=[],rects=[],lights=[],PR=.3,camBlock=[],seats=[];
function circle(x,z,r){circles.push([x,z,r])}
function rect(a,b,c,d){rects.push([Math.min(a,c),Math.min(b,d),Math.max(a,c),Math.max(b,d)])}
function blocked(x,z,m){for(var i=0;i<circles.length;i++){var c=circles[i];if((x-c[0])*(x-c[0])+(z-c[1])*(z-c[1])<(c[2]+m)*(c[2]+m))return true}
  for(i=0;i<rects.length;i++){var r=rects[i];if(x>r[0]-m&&x<r[2]+m&&z>r[1]-m&&z<r[3]+m)return true}return false}
function bake(x,z,out,k){for(var i=0;i<lights.length;i++){var l=lights[i],dx=x-l.x,dz=z-l.z,d2=dx*dx+dz*dz,r2=l.r*l.r;if(d2>r2*6)continue;var w=l.i*k*Math.exp(-d2/r2);out[0]+=l.c[0]*w;out[1]+=l.c[1]*w;out[2]+=l.c[2]*w}}
var TC=[0,0,0];
function lit(r,g,b,x,z,k,cap){TC[0]=r;TC[1]=g;TC[2]=b;bake(x,z,TC,k);var c=cap||.7;return CC.setRGB(Math.min(c,TC[0]),Math.min(c,TC[1]),Math.min(c,TC[2]))}
function toW(o,lx,lz){var s=Math.sin(o.ry),c=Math.cos(o.ry);return {x:o.x+lx*c+lz*s,z:o.z-lx*s+lz*c}}

/* ---------- sky at dusk ---------- */
var sunDir=new THREE.Vector3(-.55,.06,-1).normalize();
scene.fog=new THREE.FogExp2(0x3b3462,.0125);
var camera=new THREE.PerspectiveCamera(66,1,.08,1200);camera.rotation.order='YXZ';
scene.add(new THREE.HemisphereLight(0x9c9ee0,0x3a2a36,.85));
var keyL=new THREE.DirectionalLight(0xffb39a,.62);scene.add(keyL);
var sky=new THREE.Mesh(new THREE.SphereGeometry(900,48,28),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{sunD:{value:sunDir}},
  vertexShader:'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'uniform vec3 sunD;varying vec3 vD;void main(){vec3 d=normalize(vD);float h=d.y;vec2 a=normalize(d.xz+vec2(1e-4));float s=max(dot(a,normalize(sunD.xz)),0.);'+
    'vec3 top=vec3(.045,.06,.19),mid=vec3(.2,.19,.42),hor=vec3(1.,.56,.38),rose=vec3(.62,.4,.6);vec3 c=mix(mid,top,smoothstep(0.,.55,h));'+
    'float g=exp(-max(h,0.)*5.5);c=mix(c,mix(rose,hor,pow(s,3.)),g*(.5+.5*pow(s,1.5)));c+=vec3(1.,.62,.34)*pow(s,28.)*exp(-max(h,0.)*16.)*.9;'+
    'float band=exp(-pow((h-.08)*22.,2.))*smoothstep(.2,.9,s)*(.5+.5*sin(d.x*40.+d.z*13.));c=mix(c,vec3(.98,.5,.48),band*.25);'+
    'if(h<0.)c=mix(c,vec3(.16,.12,.24),smoothstep(0.,-.12,h));gl_FragColor=vec4(c,1.);}'}));
scene.add(sky);
var stars=new THREE.Group();scene.add(stars);
[[900,1.2,.55],[90,2.3,.85]].forEach(function(s){var g=new THREE.BufferGeometry(),sp=[];
  for(var i=0;i<s[0];i++){var u=rnd()*Math.PI*2,v=Math.acos(rnd()*.75+.25);var x=Math.sin(v)*Math.cos(u),z=Math.sin(v)*Math.sin(u);if(x*sunDir.x+z*sunDir.z>.35&&Math.cos(v)<.6)continue;sp.push(800*x,800*Math.cos(v),800*z)}
  g.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));stars.add(new THREE.Points(g,new THREE.PointsMaterial({color:0xe8ecff,size:s[1],sizeAttenuation:false,transparent:true,opacity:s[2],fog:false,depthWrite:false})))});
var vesper=halo(0xfff4dc,26,.9,0,0,0,stars,true);vesper.position.copy(sunDir).setY(.22).normalize().multiplyScalar(780);
(function(){for(var i=0;i<14;i++){var a=Math.atan2(sunDir.z,sunDir.x)+(rnd()-.5)*2.2,e=.03+rnd()*.12,cl=halo(i%2?0xffa58a:0xb987c4,1,.16+rnd()*.12,Math.cos(a)*Math.cos(e)*760,Math.sin(e)*760,Math.sin(a)*Math.cos(e)*760,stars,true);
  cl.scale.set(220+rnd()*260,16+rnd()*18,1)}})();

/* ---------- materials ---------- */
var stoneM=stoneTex(vmat({roughness:.95})), woodM=vmat({roughness:.8}), plasterM=vmat({roughness:.97}), metalM=vmat({roughness:.35,metalness:.75});

/* ---------- stations of the cross ---------- */
var ST=[
 ['예수님께서 사형 선고를 받으심','죄 없으신 분이 침묵 속에 판결을 받아들이십니다. 제가 남을 쉽게 판단하던 순간들을 돌아봅니다.'],
 ['예수님께서 십자가를 지심','무거운 나무를 어깨에 지십니다. 제 몫의 짐을 원망 없이 지는 은총을 청합니다.'],
 ['예수님께서 기력이 다하여 넘어지심','첫 번째로 넘어지십니다. 넘어져도 다시 일어서는 용기를 청합니다.'],
 ['예수님께서 성모님을 만나심','어머니와 아들의 눈길이 마주칩니다. 고통받는 이 곁을 끝까지 지키는 사랑을 배웁니다.'],
 ['시몬이 예수님을 도와 십자가를 짐','지나가던 시몬이 십자가를 함께 집니다. 이웃의 짐을 나누어 지는 손이 되게 하소서.'],
 ['베로니카가 수건으로 예수님의 얼굴을 닦아 드림','베로니카가 용기를 내어 다가갑니다. 작은 친절이 지닌 힘을 기억합니다.'],
 ['예수님께서 기력이 떨어져 두 번째 넘어지심','다시 넘어지십니다. 같은 잘못에 거듭 넘어지는 저를 받아 주소서.'],
 ['예수님께서 예루살렘 부인들을 위로하심','우는 여인들을 오히려 위로하십니다. 제 아픔 속에서도 다른 이를 돌보게 하소서.'],
 ['예수님께서 세 번째 넘어지심','세 번째로 넘어지십니다. 끝까지 포기하지 않는 마음을 청합니다.'],
 ['예수님께서 옷 벗김 당하심','옷마저 빼앗기십니다. 가진 것에 매이지 않는 자유를 청합니다.'],
 ['예수님께서 십자가에 못 박히심','손과 발에 못이 박힙니다. 저를 위해 내어 주신 사랑 앞에 머뭅니다.'],
 ['예수님께서 십자가 위에서 돌아가심','십자가 위에서 숨을 거두십니다. 잠시 침묵하며 그 사랑을 묵상합니다.'],
 ['제자들이 예수님의 시신을 십자가에서 내림','차가운 몸이 어머니 품에 안깁니다. 슬픔을 겪는 모든 이를 위해 기도합니다.'],
 ['예수님께서 무덤에 묻히심','돌무덤에 묻히십니다. 끝처럼 보이는 자리에서 부활의 희망을 기다립니다.']];
var RN=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV'];
var stations=[];
for(i=0;i<14;i++){var u_=i<12?.07+i*.039:.499+(i-11)*.042,q_=at(u_),x_=q_.x+q_.ox*2.5,z_=q_.z+q_.oz*2.5;
  stations.push({u:u_,x:x_,z:z_,y:height(x_,z_),ry:Math.atan2(q_.x-x_,q_.z-z_),v:false,dw:0})}
var stLamp,stHalo=[];
(function(){
  var g=col(0x8b8790),gd=col(0x75717c),wd=col(0x4a3426),br=col(0x6a4a2c);
  var body=inst(merge([[new THREE.BoxGeometry(1.25,.3,.85),M(0,.15,0),gd],[new THREE.BoxGeometry(1,.26,.62),M(0,.43,0),g],[new THREE.BoxGeometry(.84,1.55,.24),M(0,1.3,-.06),g],
    [new THREE.CylinderGeometry(.42,.42,.24,20,1,false,0,Math.PI),M(0,2.07,-.06,Math.PI/2,0,Math.PI/2),g],
    [new THREE.BoxGeometry(.11,.95,.11),M(0,2.62,-.06),wd],[new THREE.BoxGeometry(.58,.11,.11),M(0,2.8,-.06),wd],
    [new THREE.BoxGeometry(.72,.72,.05),M(0,1.38,.07),br]]),stoneM,14);
  body.castShadow=true;body.receiveShadow=true;
  stLamp=inst(merge([[new THREE.CylinderGeometry(.065,.065,.16,10),M(0,.08,0),WHITE]]),glow(0xffffff),14);
  var lampCase=inst(merge([[new THREE.CylinderGeometry(.09,.08,.03,10),M(0,0,0),col(0x2a2420)],[new THREE.CylinderGeometry(.03,.09,.06,10),M(0,.2,0),col(0x2a2420)]]),vmat({roughness:.5,metalness:.6}),14);
  stations.forEach(function(s,k){
    put(body,s.x,s.y,s.z,s.ry);
    var lp=toW(s,0,.24);put(stLamp,lp.x,s.y+.56,lp.z,0,1,1,1,CC.setRGB(.35,.25,.18));put(lampCase,lp.x,s.y+.56,lp.z,0);
    stHalo.push(halo(0xffb060,1.2,.04,lp.x,s.y+.68,lp.z));
    var tex=canvasTex(256,256,function(g2,w,h){var gr=g2.createLinearGradient(0,0,w,h);gr.addColorStop(0,'#7a5a36');gr.addColorStop(1,'#3e2c1c');g2.fillStyle=gr;g2.fillRect(0,0,w,h);
      g2.strokeStyle='#d9b878';g2.lineWidth=6;g2.strokeRect(14,14,w-28,h-28);g2.fillStyle='#e8c98a';g2.fillRect(w/2-4,34,8,50);g2.fillRect(w/2-20,48,40,8);
      g2.textAlign='center';g2.font='800 74px '+SERIF;g2.fillText(RN[k],w/2,160);g2.font='700 26px '+SERIF;g2.fillStyle='#d9c29a';g2.fillText('제 '+(k+1)+' 처',w/2,210)});
    var pl=new THREE.Mesh(new THREE.PlaneGeometry(.6,.6),new THREE.MeshStandardMaterial({map:tex,roughness:.6,metalness:.3,emissive:0x2a1a08,emissiveMap:tex,emissiveIntensity:.35}));
    var pp=toW(s,0,.1);pl.position.set(pp.x,s.y+1.38,pp.z);pl.rotation.y=s.ry;scene.add(pl);
    circle(s.x,s.z,.55);lights.push({x:lp.x,z:lp.z,r:2.2,c:[1,.62,.3],i:.12});
  });
})();

/* ---------- the chapel: hanok walls, curved tile roof ---------- */
var winGlow=[],chapelLight;
(function(){
  var W=[],R=[],Wd=[],Gl=[],Mt=[],P=[],plaster=col(0xe9e2d4),wood=col(0x4e3022),woodL=col(0x7a5038),stone=col(0x7c7884),dk=col(0x2a2320),red=col(0x8a2a22),gold=col(0xd8b060);
  var cx=0,cz=5,L=CH.z1-CH.z0,Wd_=CH.x1-CH.x0,H=3.4,y0=.15;
  P.push([new THREE.BoxGeometry(Wd_+.8,.3,L+.8),M(cx,0,cz),stone]);
  P.push([new THREE.BoxGeometry(3.2,.15,1.2),M(0,.02,CH.z1+.9),stone]);
  function wall(x0,z0,x1,z1){var dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz);W.push([new THREE.BoxGeometry(l,H,.28),M((x0+x1)/2,y0+H/2,(z0+z1)/2,0,Math.atan2(-dz,dx)),plaster]);rect(x0-.15,z0-.15,x1+.15,z1+.15)}
  wall(CH.x0,CH.z0,CH.x0,CH.z1);wall(CH.x1,CH.z0,CH.x1,CH.z1);wall(CH.x0,CH.z0,CH.x1,CH.z0);wall(CH.x0,CH.z1,-1.25,CH.z1);wall(1.25,CH.z1,CH.x1,CH.z1);
  W.push([new THREE.BoxGeometry(2.5,.8,.28),M(0,y0+H-.4,CH.z1),plaster]);
  /* posts and beams */
  [[CH.x0,1],[CH.x1,1]].forEach(function(s){for(var z=CH.z0;z<=CH.z1+.01;z+=L/5)Wd.push([new THREE.BoxGeometry(.36,H+.1,.36),M(s[0],y0+H/2,z),wood])});
  for(var x=CH.x0+Wd_/4;x<CH.x1-.1;x+=Wd_/4){Wd.push([new THREE.BoxGeometry(.36,H+.1,.36),M(x,y0+H/2,CH.z0),wood]);if(Math.abs(x)>1.5)Wd.push([new THREE.BoxGeometry(.36,H+.1,.36),M(x,y0+H/2,CH.z1),wood])}
  Wd.push([new THREE.BoxGeometry(.36,H+.1,.36),M(-1.42,y0+H/2,CH.z1),wood],[new THREE.BoxGeometry(.36,H+.1,.36),M(1.42,y0+H/2,CH.z1),wood]);
  [-1,1].forEach(function(s){Wd.push([new THREE.BoxGeometry(.4,.36,L+.5),M(s*Wd_/2,y0+H+.1,cz),wood]);Wd.push([new THREE.BoxGeometry(.3,.16,L+.3),M(s*Wd_/2,y0+.95,cz),wood])});
  [CH.z0,CH.z1].forEach(function(z){Wd.push([new THREE.BoxGeometry(Wd_+.5,.36,.4),M(0,y0+H+.1,z),wood]);Wd.push([new THREE.BoxGeometry(Wd_+.3,.16,.3),M(0,y0+.95,z),wood])});
  /* lattice windows, glowing */
  [-1,1].forEach(function(s){for(var z=CH.z0+L/10;z<CH.z1;z+=L/5){
    Gl.push([new THREE.BoxGeometry(.32,1.35,1.2),M(s*Wd_/2,y0+2.05,z),WHITE]);
    for(var k=-1;k<=1;k++){Wd.push([new THREE.BoxGeometry(.36,1.45,.05),M(s*Wd_/2,y0+2.05,z+k*.4),dk]);Wd.push([new THREE.BoxGeometry(.36,.05,1.3),M(s*Wd_/2,y0+2.05+k*.45,z),dk])}
    Wd.push([new THREE.BoxGeometry(.38,1.52,.07),M(s*Wd_/2,y0+2.05,z-.63),woodL],[new THREE.BoxGeometry(.38,1.52,.07),M(s*Wd_/2,y0+2.05,z+.63),woodL]);
    winGlow.push([s*(Wd_/2+.6),z]);lights.push({x:s*(Wd_/2+1.2),z:z,r:2.6,c:[1,.7,.35],i:.22})}});
  lights.push({x:0,z:CH.z1+1.5,r:3.2,c:[1,.7,.4],i:.35});
  /* open doors */
  [-1,1].forEach(function(s){Wd.push([new THREE.BoxGeometry(1.2,2.5,.08),M(s*1.25+s*-.0,y0+1.3,CH.z1+.55,0,s*-1.1,0),woodL]);});
  /* gables */
  var gs=new THREE.Shape();gs.moveTo(-Wd_/2-.2,0);gs.lineTo(Wd_/2+.2,0);gs.lineTo(0,3.2);gs.lineTo(-Wd_/2-.2,0);
  [CH.z0-.1,CH.z1+.1].forEach(function(z){var g=new THREE.ExtrudeGeometry(gs,{depth:.2,bevelEnabled:false});g.translate(0,0,-.1);W.push([g,M(0,y0+H+.25,z),plaster]);
    Wd.push([new THREE.BoxGeometry(.18,3.2,.24),M(0,y0+H+1.85,z),wood]);});
  /* roof */
  function roofSide(s,len,wid,ridge,drop){var nu=30,nv=12,pos=[],idx=[];
    for(var j=0;j<=nv;j++)for(var i=0;i<=nu;i++){var u=i/nu*2-1,v=j/nv,au=Math.abs(u),lift=.85*Math.pow(au,5)*v*v,fl=.8*Math.pow(au,5)*v;
      pos.push(s*v*wid*(1+.07*Math.pow(au,4)),ridge-drop*(1-Math.pow(1-v,1.7))+lift,cz+u*len/2+Math.sign(u)*fl)}
    for(j=0;j<nv;j++)for(i=0;i<nu;i++){var a=j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1;idx.push(a,c,b,b,c,d)}
    var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
    var e=[];for(i=0;i<=nu;i++){var k=nv*(nu+1)+i;e.push(vec(pos[k*3],pos[k*3+1]-.06,pos[k*3+2]))}
    return {g:g,edge:new THREE.CatmullRomCurve3(e)}}
  var tile=col(0x3a3d4a),ridgeY=y0+H+3.5;
  [-1,1].forEach(function(s){var r=roofSide(s,L+3.2,7,ridgeY,3.3);R.push([r.g,null,tile]);R.push([new THREE.TubeGeometry(r.edge,60,.13,6),null,col(0x2c2e38)]);
    R.push([new THREE.TubeGeometry(r.edge,60,.07,5),M(0,-.16,0),col(0xd8d2c4)])});
  R.push([new THREE.BoxGeometry(.6,.5,L+2.4),M(0,ridgeY+.05,cz),col(0x2e3039)]);
  R.push([new THREE.BoxGeometry(.7,.14,L+2.5),M(0,ridgeY+.32,cz),col(0x26272f)]);
  [-1,1].forEach(function(s){R.push([new THREE.BoxGeometry(.45,.9,.4),M(0,ridgeY+.45,cz+s*(L/2+1.15),s*.45),col(0x2e3039)])});
  /* cross on the roof */
  Mt.push([new THREE.BoxGeometry(.16,1.7,.16),M(0,ridgeY+1.2,CH.z1+1.0),gold],[new THREE.BoxGeometry(.95,.16,.16),M(0,ridgeY+1.55,CH.z1+1.0),gold]);
  /* interior */
  P.push([new THREE.BoxGeometry(Wd_-.3,.04,L-.3),M(0,.16,cz),col(0x8a5a3a)]);
  Wd.push([new THREE.BoxGeometry(Wd_,.08,L),M(0,y0+H-.02,cz),col(0x5a3a2a)]);
  for(var z2=CH.z0+.6;z2<CH.z1;z2+=1.4)Wd.push([new THREE.BoxGeometry(Wd_-.2,.12,.14),M(0,y0+H-.1,z2),wood]);
  P.push([new THREE.BoxGeometry(3,.25,2.2),M(0,.27,-.6),stone]);
  W.push([new THREE.BoxGeometry(2.6,.95,1),M(0,.85,-.6),col(0xe2dccf)]);
  W.push([new THREE.BoxGeometry(2.7,.04,1.1),M(0,1.34,-.6),col(0xf4f0e6)]);
  W.push([new THREE.BoxGeometry(2.72,.3,.02),M(0,1.2,-.06),col(0xb8902e)]);
  Mt.push([new THREE.BoxGeometry(.5,.5,.4),M(0,1.62,-1.2),gold]);
  Wd.push([new THREE.BoxGeometry(.2,2.6,.12),M(0,2.35,CH.z0+.22),col(0x5a3a26)],[new THREE.BoxGeometry(1.4,.2,.12),M(0,2.95,CH.z0+.22),col(0x5a3a26)]);
  rect(-1.5,-1.7,1.5,.5);
  for(var pz=3.2;pz<10.6;pz+=1.45)[-1,1].forEach(function(s){
    Wd.push([new THREE.BoxGeometry(3,.07,.42),M(s*2.55,.6,pz),woodL],[new THREE.BoxGeometry(3,.5,.06),M(s*2.55,.93,pz+.22,-.12),woodL],
      [new THREE.BoxGeometry(.07,.48,.45),M(s*1.08,.4,pz),wood],[new THREE.BoxGeometry(.07,.48,.45),M(s*4.02,.4,pz),wood]);
    rect(s*1.05,pz-.25,s*4.05,pz+.27);[-.75,.75].forEach(function(o){seats.push({x:s*2.55+o,z:pz-.05,y:.15,h:.47,ry:Math.PI})})});
  var cm=[];for(var c=0;c<6;c++){var cxp=-1.1+c*.44;cm.push([new THREE.CylinderGeometry(.03,.03,.32,8),M(cxp,1.52,-.8),WHITE])}
  add(merge(cm),glow(0xfff4e0,{vertexColors:true}));
  for(c=0;c<6;c++)halo(0xffb860,.5,.5,-1.1+c*.44,1.74,-.8);
  add(new THREE.SphereGeometry(.07,10,8),glow(0xff3020),1.8,2.2,-.4);halo(0xff4020,.6,.6,1.8,2.2,-.4);
  var m1=add(merge(P),stoneM);m1.receiveShadow=true;m1.castShadow=true;
  var m2=add(merge(W),plasterM);m2.castShadow=true;m2.receiveShadow=true;camBlock.push(m2);
  var m3=add(merge(Wd),woodM);m3.castShadow=true;m3.receiveShadow=true;camBlock.push(m3);
  var m4=add(merge(R),surf(vmat({roughness:.75,side:THREE.DoubleSide}),'float tl=sin(vTW.z*15.);diffuseColor.rgb*=.7+.3*smoothstep(-.3,.7,tl);'));m4.castShadow=true;m4.receiveShadow=true;
  add(merge(Mt),metalM);
  add(merge(Gl),glow(0xffd194,{vertexColors:true}));
  winGlow.forEach(function(w){halo(0xffb468,2.4,.18,w[0],2.2,w[1])});
  halo(0xffe0a0,3,.35,0,ridgeY+1.4,CH.z1+1);
  chapelLight=new THREE.PointLight(0xffc88a,1.1,16,2);chapelLight.position.set(0,2.9,5);scene.add(chapelLight);
  var al=new THREE.PointLight(0xffb060,.9,7,2);al.position.set(0,2,-.2);scene.add(al);
})();

/* ---------- bell tower ---------- */
var bellPivot,bellAmp=0;
(function(){
  var L=[],wd=col(0x4e3022),st=col(0x7c7884),x=BELL.x,z=BELL.z,y=height(x,z);
  L.push([new THREE.BoxGeometry(3,.3,3),M(x,y+.05,z),st]);
  [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(function(c){L.push([new THREE.BoxGeometry(.24,4.6,.24),M(x+c[0]*1.15,y+2.4,z+c[1]*1.15),wd]);circle(x+c[0]*1.15,z+c[1]*1.15,.22)});
  [-1,1].forEach(function(s){L.push([new THREE.BoxGeometry(2.6,.22,.24),M(x,y+4.55,z+s*1.15),wd],[new THREE.BoxGeometry(.24,.22,2.6),M(x+s*1.15,y+4.55,z),wd],[new THREE.BoxGeometry(2.6,.16,.18),M(x,y+1.2,z+s*1.15),wd])});
  L.push([new THREE.BoxGeometry(2.4,.2,.2),M(x,y+4.3,z),wd]);
  var m=add(merge(L),woodM);m.castShadow=true;
  var roof=add(new THREE.ConeGeometry(2.3,1.7,4,1),surf(vmat({roughness:.75}),'float tl=sin((vTW.x+vTW.z)*12.);diffuseColor.rgb*=.75+.25*smoothstep(-.3,.7,tl);'),x,y+5.5,z);
  roof.rotation.y=Math.PI/4;roof.geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(roof.geometry.attributes.position.count*3).fill(.24),3));roof.castShadow=true;
  add(merge([[new THREE.BoxGeometry(.1,1,.1),M(0,.5,0),col(0xd8b060)],[new THREE.BoxGeometry(.55,.1,.1),M(0,.68,0),col(0xd8b060)]]),metalM,x,y+6.3,z);
  bellPivot=new THREE.Group();bellPivot.position.set(x,y+4.2,z);scene.add(bellPivot);
  var bell=new THREE.Mesh(new THREE.LatheGeometry([v2(0,0),v2(.08,0),v2(.25,-.06),v2(.33,-.3),v2(.38,-.62),v2(.5,-.86),v2(.52,-.92),v2(.46,-.92),v2(.4,-.8),v2(0,-.8)],24),mat(0x8a6a3a,{roughness:.38,metalness:.8,side:THREE.DoubleSide}));
  bellPivot.add(bell);var clap=new THREE.Mesh(new THREE.SphereGeometry(.07,8,6),mat(0x3a3028,{metalness:.6}));clap.position.y=-.82;bellPivot.add(clap);
  lights.push({x:x,z:z,r:2,c:[.6,.5,.4],i:.08});
})();

/* ---------- Marian grotto ---------- */
var grp,candleM,candleFl,slots=[],litN=0,grottoLight,smoke,blowT=-1;
(function(){
  grp=new THREE.Group();grp.position.set(GR.x,height(GR.x,GR.z)-.05,GR.z);grp.rotation.y=GR.ry;scene.add(grp);
  var r=rng(41),R=[],rock=col(0x726c68);
  for(var k=0;k<=14;k++){var a=k/14*Math.PI,rad=.75+r()*.4,c=rgb(rock.r*(.8+r()*.4),rock.g*(.8+r()*.4),rock.b*(.8+r()*.35));
    R.push([blob(rad,2,.25,1.4,k*1.7),M(Math.cos(a)*2.7,.3+Math.sin(a)*3.3,-.35+r()*.3,r(),r()*6,0,1,.9,.85),c]);
    R.push([blob(rad*1.45,2,.25,1.3,k*2.3+5),M(Math.cos(a)*3.9,.2+Math.sin(a)*3.9,-.85,r(),r()*6,0),rgb(c.r*.9,c.g*.95,c.b*.9)])}
  R.push([blob(2,2,.2,1.2,3),M(0,2.2,-2.75,0,0,0,1.9,1.8,.6),rgb(.32,.3,.34)]);
  R.push([blob(.9,2,.2,1.3,9),M(0,.45,-.45,0,0,0,1,.55,.8),rock]);
  R.push([blob(1,2,.25,1.4,12),M(-2.6,.2,.3,0,1,0,1,.6,1),rock],[blob(.9,2,.25,1.4,14),M(2.7,.2,.2,0,2,0,1,.55,1),rock]);
  var gm=add(merge(R),stoneM,0,0,0,grp);gm.castShadow=true;gm.receiveShadow=true;camBlock.push(gm);
  /* Our Lady, simplified and serene */
  var S=[],wh=col(0xf4f1ea),bl=col(0x6c98e0),sk=col(0xecd6c4);
  S.push([new THREE.LatheGeometry([v2(0,0),v2(.3,0),v2(.28,.1),v2(.25,.5),v2(.21,.9),v2(.19,1.12),v2(.16,1.24),v2(.1,1.3),v2(0,1.3)],20),null,wh]);
  S.push([new THREE.LatheGeometry([v2(0,1.64),v2(.11,1.6),v2(.155,1.47),v2(.19,1.3),v2(.24,1.05),v2(.27,.92),v2(.265,.9)],20,-.6,Math.PI*2-1.2),M(0,0,0,0,Math.PI,0),wh]);
  S.push([new THREE.SphereGeometry(.1,24,18),M(0,1.46,.03,0,0,0,.95,1.15,1),sk]);
  var ey=col(0x4a3028),lip=col(0xc87a78),bh=col(0xf0b4a8),hr=col(0x5a3a28);
  [-1,1].forEach(function(s){
    S.push([new THREE.TorusGeometry(.017,.0038,4,12,Math.PI),M(s*.034,1.474,.122,0,s*.18,Math.PI),ey]);
    for(var l=0;l<3;l++)S.push([new THREE.BoxGeometry(.0025,.009,.002),M(s*(.022+l*.012),1.466-.002*Math.abs(l-1),.124,0,0,s*(.5-l*.45)),ey]);
    S.push([new THREE.BoxGeometry(.034,.0045,.004),M(s*.036,1.503,.12,0,s*.2,s*-.14),hr]);
    S.push([new THREE.SphereGeometry(.022,10,8),M(s*.056,1.44,.105,0,s*.5,0,1,.6,.35),bh]);
    S.push([new THREE.SphereGeometry(.045,12,8),M(s*.042,1.522,.078,0,s*.3,s*.42,1.3,.38,.62),hr]);
    S.push([new THREE.SphereGeometry(.04,10,8),M(s*.086,1.46,.055,0,0,s*.12,.4,1.45,.7),hr])});
  S.push([new THREE.SphereGeometry(.011,8,6),M(0,1.452,.134,0,0,0,.8,1.2,1),rgb(.96,.82,.74)]);
  S.push([new THREE.SphereGeometry(.0125,10,6),M(0,1.423,.124,0,0,0,1.5,.55,.55),lip],[new THREE.SphereGeometry(.0115,10,6),M(0,1.413,.123,0,0,0,1.3,.6,.55),rgb(.82,.5,.48)]);
  S.push([new THREE.TorusGeometry(.12,.012,6,28,Math.PI*1.25),M(0,1.47,.035,0,0,-Math.PI*.125),wh]);
  S.push([new THREE.TorusGeometry(.205,.028,6,20),M(0,.98,0,Math.PI/2),bl],[new THREE.BoxGeometry(.06,.6,.025),M(.03,.66,.235,-.06,0,.05),bl]);
  S.push([new THREE.BoxGeometry(.075,.18,.07),M(0,1.14,.2,-.35),sk]);
  S.push([new THREE.SphereGeometry(.04,8,6),M(-.08,.03,.28),col(0xffd060)],[new THREE.SphereGeometry(.04,8,6),M(.08,.03,.28),col(0xffd060)]);
  var sm=add(merge(S),mat(0xc8c4bc,{vertexColors:true,roughness:.7}),0,.78,-.42,grp);sm.castShadow=true;
  var stl=[];for(k=0;k<12;k++){var aa=k/12*6.283;stl.push([new THREE.OctahedronGeometry(.028,0),M(Math.cos(aa)*.27,1.47+Math.sin(aa)*.27,-.04),WHITE])}
  add(merge(stl),glow(0xfff0b0,{vertexColors:true}),0,.78,-.42,grp);
  halo(0x9bbcff,2.6,.14,0,1.9,-1.1,grp);halo(0xfff2c0,.7,.3,0,2.25,-.6,grp);
  var bL=new THREE.PointLight(0xa8c4ff,.35,6,2);bL.position.set(0,2.4,.9);grp.add(bL);var fL=new THREE.PointLight(0xffe2c4,.5,1.6,2);fL.position.set(0,2.3,.35);grp.add(fL);
  /* candle stand */
  var K=[],ir=col(0x2b2622);
  [[.55,1.95],[.8,1.7],[1.05,1.45]].forEach(function(t){K.push([new THREE.BoxGeometry(3.2,.06,.28),M(0,t[0],t[1]),ir])});
  [-1.55,1.55].forEach(function(x){K.push([new THREE.BoxGeometry(.06,1.1,.06),M(x,.53,1.45),ir],[new THREE.BoxGeometry(.06,.6,.06),M(x,.28,1.95),ir])});
  K.push([new THREE.BoxGeometry(1.6,.18,.45),M(0,.09,3.1),col(0x5a3a28)],[new THREE.BoxGeometry(1.6,.6,.08),M(0,.5,3.4,-.15),col(0x5a3a28)]);
  add(merge(K),vmat({roughness:.5,metalness:.5}),0,0,0,grp);
  [[.55,1.95],[.8,1.7],[1.05,1.45]].forEach(function(t){for(var j=0;j<12;j++)slots.push([-1.38+j*.25,t[0]+.03,t[1]])});
  candleM=inst(new THREE.CylinderGeometry(.035,.035,.2,8).translate(0,.1,0),mat(0xfff8ec,{emissive:0x553a20,roughness:.6}),36,grp);
  var fg=new THREE.BufferGeometry();fg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(36*3).fill(-50),3));
  candleFl=new THREE.Points(fg,new THREE.PointsMaterial({map:haloTex,color:0xffb44c,size:.34,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));candleFl.frustumCulled=false;grp.add(candleFl);
  var sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(36*4*3).fill(-50),3));
  smoke=new THREE.Points(sg,new THREE.PointsMaterial({map:haloTex,color:0xcfc8d8,size:.28,transparent:true,opacity:.4,depthWrite:false}));smoke.frustumCulled=false;grp.add(smoke);
  grottoLight=new THREE.PointLight(0xffa850,.5,9,2);grottoLight.position.set(0,1.4,2.2);grp.add(grottoLight);
  var w0=toW(GR,0,-.8);circle(w0.x,w0.z,3.1);[-1.2,0,1.2].forEach(function(x){var w=toW(GR,x,1.7);circle(w.x,w.z,.42)});var wk=toW(GR,0,3.2);circle(wk.x,wk.z,.5);
  for(var p=0;p<9;p++)lightCandle(true);
  var wl=toW(GR,0,2);lights.push({x:wl.x,z:wl.z,r:3.5,c:[1,.6,.3],i:.35});
})();
function blowOut(){if(blowT>=0||litN===0)return;blowT=0;slots.forEach(function(s){s.sm=-1});if(AU)AU.blow();toast('후—','촛불을 모두 불어 껐습니다. 다시 하나씩 봉헌할 수 있어요.')}
function blowTick(dt){
  blowT+=dt;var fp2=candleFl.geometry.attributes.position,sp=smoke.geometry.attributes.position,on=0;
  slots.forEach(function(s,k){var o=(s[0]+1.4)/2.8*.7+(s[1]-.55)*.3;
    if(s.on&&!s.out&&blowT>o+.05){s.out=true;s.sm=0;fp2.setXYZ(k,0,-50,0)}
    if(s.on&&!s.out)on++;
    for(var j=0;j<4;j++){var a=s.sm>=0?s.sm-j*.18:-1;if(a>0&&a<2.6)sp.setXYZ(k*4+j,s[0]+Math.sin(a*3+k)*.04*a,s.h+a*.32,s[2]+Math.cos(a*2.3+k)*.03*a);else sp.setXYZ(k*4+j,0,-50,0)}
    if(s.sm>=0)s.sm+=dt});
  fp2.needsUpdate=true;sp.needsUpdate=true;smoke.material.opacity=.4*Math.max(0,1-Math.max(0,blowT-2)/2);grottoLight.intensity=.5+on*.045;
  if(blowT>4.2){slots.forEach(function(s){s.on=false;s.out=false;s.sm=-1});for(var i=0;i<36*4;i++)sp.setXYZ(i,0,-50,0);sp.needsUpdate=true;candleM.count=0;candleM.instanceMatrix.needsUpdate=true;litN=0;blowT=-1;grottoLight.intensity=.5}}
function lightCandle(quiet){
  if(litN>=36||blowT>=0)return false;var free=[];for(var i=0;i<36;i++)if(!slots[i].on)free.push(i);var k=free[Math.floor(Math.random()*free.length)],s=slots[k];s.on=true;
  D.position.set(s[0],s[1],s[2]);D.rotation.set(0,0,0);D.scale.set(1,.7+Math.random()*.6,1);D.updateMatrix();candleM.setMatrixAt(candleM.count,D.matrix);candleM.count++;candleM.instanceMatrix.needsUpdate=true;
  s.h=s[1]+.2*D.scale.y+.06;candleFl.geometry.attributes.position.setXYZ(k,s[0],s.h,s[2]);candleFl.geometry.attributes.position.needsUpdate=true;litN++;
  if(grottoLight)grottoLight.intensity=.5+litN*.045;return true}

/* ---------- martyrs' memorial ---------- */
(function(){
  var L=[],g=col(0x8e8a94),dk=col(0x6c6874),y=height(MO.x,MO.z),gp=new THREE.Group();gp.position.set(MO.x,y,MO.z);gp.rotation.y=MO.ry;scene.add(gp);
  L.push([new THREE.CylinderGeometry(2.4,2.5,.18,28),M(0,.09,0),dk],[new THREE.BoxGeometry(2,.4,2),M(0,.38,0),g],[new THREE.BoxGeometry(1.5,.4,1.5),M(0,.78,0),dk],
    [new THREE.CylinderGeometry(.34,.56,4.6,4),M(0,3.28,0,0,Math.PI/4,0),g],[new THREE.ConeGeometry(.36,.5,4),M(0,5.83,0,0,Math.PI/4,0),g]);
  var m=add(merge(L),stoneM,0,0,0,gp);m.castShadow=true;m.receiveShadow=true;camBlock.push(m);
  add(merge([[new THREE.BoxGeometry(.12,1.1,.12),M(0,6.55,0),col(0xd8b060)],[new THREE.BoxGeometry(.62,.12,.12),M(0,6.75,0),col(0xd8b060)]]),metalM,0,0,0,gp);
  var tex=canvasTex(512,320,function(c,w,h){c.fillStyle='#3a3540';c.fillRect(0,0,w,h);c.strokeStyle='#c9a868';c.lineWidth=5;c.strokeRect(16,16,w-32,h-32);c.fillStyle='#e8cf96';c.textAlign='center';
    c.font='800 62px '+SERIF;c.fillText('순교자 현양탑',w/2,130);c.font='400 30px '+SERIF;c.fillStyle='#d4c2a4';c.fillText('믿음을 위해 목숨을 바친',w/2,200);c.fillText('이 땅의 순교자들을 기억하며',w/2,244)});
  var pl=new THREE.Mesh(new THREE.PlaneGeometry(1.2,.75),new THREE.MeshStandardMaterial({map:tex,roughness:.5,metalness:.2,emissive:0x221810,emissiveMap:tex,emissiveIntensity:.25}));pl.position.set(0,1.85,.43);pl.rotation.x=-.08;gp.add(pl);
  var F=[],r=rng(5);for(var k=0;k<46;k++){var a=k/46*6.283,rr=1.25+r()*.25;F.push([blob(.12+r()*.06,1,.3,2,k),M(Math.cos(a)*rr,.32+r()*.05,Math.sin(a)*rr),k%3?col(0xf2efe8):col(0xd84a5a)])}
  add(merge(F),mat(0xffffff,{vertexColors:true,emissive:0x221818}),0,0,0,gp);
  [-1,1].forEach(function(s){var c=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,.3,8),glow(0xfff4e0));c.position.set(s*.5,1.13,.55);gp.add(c);halo(0xffb060,.8,.5,s*.5,1.34,.55,gp)});
  circle(MO.x,MO.z,1.6);lights.push({x:MO.x,z:MO.z,r:2.5,c:[1,.6,.3],i:.18});
})();

/* ---------- Calvary: three crosses on the hill, and the tomb ---------- */
(function(){
  var L=[],wd=col(0x4a3426),y=height(HC.x,HC.z),dx=-qH.oz,dz=qH.ox,ry=Math.atan2(qH.x-HC.x,qH.z-HC.z);
  [[0,6,1],[-2.8,4.6,.82],[2.8,4.6,.82]].forEach(function(c){var x=HC.x+dx*c[0],z=HC.z+dz*c[0],yy=height(x,z)-.3;
    L.push([new THREE.BoxGeometry(.32*c[2],c[1],.28*c[2]),M(x,yy+c[1]/2,z,0,ry,0),wd],[new THREE.BoxGeometry(2.4*c[2],.28*c[2],.26*c[2]),M(x,yy+c[1]*.78,z,0,ry,0),wd]);
    if(c[0]===0)L.push([new THREE.BoxGeometry(.7,.22,.04),M(x+Math.sin(ry)*.16,yy+c[1]*.94,z+Math.cos(ry)*.16,0,ry,0),col(0xd8cfbe)]);
    L.push([blob(.7,2,.3,1.4,c[0]+4),M(x,yy+.1,z,0,0,0,1.2,.5,1.2),col(0x6a6460)]);circle(x,z,.45)});
  var m=add(merge(L),barkTex(vmat({roughness:1})));m.castShadow=true;
  halo(0xffc89a,9,.12,HC.x,y+5,HC.z);
  var cl=[];for(var k=0;k<40;k++){var a=k/40*6.283,rr=1.2+Math.random()*.4;cl.push([new THREE.CylinderGeometry(.025,.025,.14,6),M(HC.x+Math.cos(a)*rr*.6,height(HC.x,HC.z)+.07,HC.z+Math.sin(a)*rr*.6+0),WHITE])}
  lights.push({x:HC.x,z:HC.z,r:3,c:[1,.55,.3],i:.18});
  /* the tomb */
  var T=[],ty=height(TB.x,TB.z),gp=new THREE.Group();gp.position.set(TB.x,ty,TB.z);gp.rotation.y=TB.ry;scene.add(gp);
  T.push([blob(2,3,.16,1.2,7),M(0,.6,-.6,0,0,0,1.3,.9,1),col(0x6e6862)]);
  var tm=add(merge(T),stoneM,0,0,0,gp);tm.castShadow=true;tm.receiveShadow=true;camBlock.push(tm);
  var hole=new THREE.Mesh(new THREE.CircleGeometry(.62,24),glow(0x0d0a12));hole.position.set(0,.72,1.12);gp.add(hole);
  var st=new THREE.Mesh(new THREE.CylinderGeometry(.85,.85,.3,26),stoneM);st.geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(st.geometry.attributes.position.count*3).fill(.55),3));
  st.rotation.set(Math.PI/2,0,0);st.position.set(1.2,.8,1.2);gp.add(st);st.castShadow=true;
  var w=toW(TB,0,-.4);circle(w.x,w.z,2.2);var w2=toW(TB,1.2,1.2);circle(w2.x,w2.z,.7);
})();

/* ---------- entrance gate ---------- */
(function(){
  var L=[],st=col(0x8a8690),wd=col(0x4e3022),z=40;
  [-1,1].forEach(function(s){L.push([new THREE.BoxGeometry(.7,3.4,.7),M(s*2.4,1.7,z),st],[new THREE.BoxGeometry(.9,.2,.9),M(s*2.4,3.45,z),col(0x6c6874)],[new THREE.BoxGeometry(1,.3,1),M(s*2.4,.15,z),col(0x6c6874)]);circle(s*2.4,z,.5)});
  var m=add(merge(L),stoneM);m.castShadow=true;
  var W=[[new THREE.BoxGeometry(6.6,.34,.42),M(0,3.75,z),wd],[new THREE.BoxGeometry(5.4,.22,.3),M(0,3.05,z),wd]];
  add(merge(W),woodM).castShadow=true;
  add(merge([[new THREE.BoxGeometry(.12,.9,.12),M(0,4.35,z),col(0xd8b060)],[new THREE.BoxGeometry(.5,.12,.12),M(0,4.5,z),col(0xd8b060)]]),metalM);
  var tex=canvasTex(512,160,function(c,w,h){c.fillStyle='#2f2420';c.fillRect(0,0,w,h);c.strokeStyle='#c9a868';c.lineWidth=5;c.strokeRect(10,10,w-20,h-20);c.fillStyle='#ecd59e';c.textAlign='center';c.font='800 76px '+SERIF;c.fillText('은총의 언덕',w/2,108)});
  [1,-1].forEach(function(s){var pl=new THREE.Mesh(new THREE.PlaneGeometry(2,.62),new THREE.MeshStandardMaterial({map:tex,emissive:0x3a2a10,emissiveMap:tex,emissiveIntensity:.5,roughness:.6}));
    pl.position.set(0,3.4,z+s*.17);if(s<0)pl.rotation.y=Math.PI;scene.add(pl)});
})();

/* ---------- lanterns ---------- */
var lamps=[];
(function(){
  var n=Math.floor(LEN/10);
  for(var i=0;i<n;i++){var u=(i+.25)/n,q=at(u),x=q.x-q.ox*1.9,z=q.z-q.oz*1.9,ok=true;
    stations.forEach(function(s){if(Math.hypot(s.x-x,s.z-z)<3)ok=false});if(Math.abs(x)<4&&z>28)ok=false;if(ok)lamps.push([x,z])}
  [[-3.6,16],[3.6,16],[-3.6,24],[3.6,24],[-3.6,30.5],[3.6,30.5],[-1.9,45],[1.9,45]].forEach(function(l){lamps.push(l)});
  var L=[[new THREE.BoxGeometry(.13,1.35,.13),M(0,.67,0),col(0x4e3022)],[new THREE.BoxGeometry(.4,.06,.4),M(0,1.36,0),col(0x2a2320)],
    [new THREE.BoxGeometry(.06,.44,.06),M(.17,1.6,.17),col(0x3a2a22)],[new THREE.BoxGeometry(.06,.44,.06),M(-.17,1.6,.17),col(0x3a2a22)],[new THREE.BoxGeometry(.06,.44,.06),M(.17,1.6,-.17),col(0x3a2a22)],[new THREE.BoxGeometry(.06,.44,.06),M(-.17,1.6,-.17),col(0x3a2a22)],
    [new THREE.ConeGeometry(.36,.28,4),M(0,1.96,0,0,Math.PI/4,0),col(0x2c2e38)]];
  var body=inst(merge(L),woodM,lamps.length),gl=inst(new THREE.BoxGeometry(.28,.38,.28),glow(0xffd8a0),lamps.length);
  lamps.forEach(function(l){var y=height(l[0],l[1]);put(body,l[0],y,l[1],rnd()*1.5);put(gl,l[0],y+1.6,l[1],0);halo(0xffb468,1.6,.2,l[0],y+1.6,l[1]);circle(l[0],l[1],.18);lights.push({x:l[0],z:l[1],r:3.6,c:[1,.62,.3],i:.22})});
})();

/* ---------- benches ---------- */
(function(){
  var L=[],w=col(0x6a4a36),d=col(0x3a3230);
  for(var i=0;i<4;i++)L.push([new THREE.BoxGeometry(1.7,.035,.09),M(0,.46,-.18+i*.11),w]);
  for(i=0;i<3;i++)L.push([new THREE.BoxGeometry(1.7,.03,.08),M(0,.62+i*.12,-.27-i*.03,-.25),w]);
  [-.78,.78].forEach(function(x){L.push([new THREE.BoxGeometry(.06,.46,.06),M(x,.23,.18),d],[new THREE.BoxGeometry(.06,.95,.06),M(x,.48,-.27,-.12),d],[new THREE.BoxGeometry(.06,.05,.5),M(x,.43,-.02),d])});
  var g=merge(L),wg=toW(GR,-2.6,3.6),wg2=toW(GR,2.6,3.6);
  [[-4.6,21,-Math.PI/2],[4.6,21,Math.PI/2],[-4.6,27,-Math.PI/2],[4.6,27,Math.PI/2],[wg.x,wg.z,GR.ry+Math.PI],[wg2.x,wg2.z,GR.ry+Math.PI]].forEach(function(b){
    var m=add(g,woodM,b[0],height(b[0],b[1]),b[1]);m.rotation.y=b[2]+Math.PI;m.castShadow=true;circle(b[0],b[1],.8);
    var f=b[2]+Math.PI,gy=height(b[0],b[1]);[-.42,.42].forEach(function(o){seats.push({x:b[0]+Math.cos(f)*o+Math.sin(f)*.06,z:b[1]-Math.sin(f)*o+Math.cos(f)*.06,y:gy,h:.47,ry:f})})});
})();

/* ---------- ground ---------- */
var groundGeo;
(function(){
  var c2=document.createElement('canvas');c2.width=c2.height=256;var g2=c2.getContext('2d'),im=g2.createImageData(256,256);
  for(var k=0;k<256*256;k++){var v=175+Math.floor(rnd()*80);im.data[k*4]=v;im.data[k*4+1]=v;im.data[k*4+2]=v;im.data[k*4+3]=255}
  g2.putImageData(im,0,0);var tex=new THREE.CanvasTexture(c2);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(80,80);
  var g=new THREE.PlaneGeometry(160,160,240,240);g.rotateX(-Math.PI/2);
  var p=g.attributes.position,cl=new Float32Array(p.count*3),c=[0,0,0];
  for(var i=0;i<p.count;i++){
    var x=p.getX(i),z=p.getZ(i),r=Math.sqrt(x*x+z*z),h=height(x,z);p.setY(i,inChapel(x,z,.5)?.1:h);
    var n=.5+.5*Math.sin(x*.35)*Math.cos(z*.31)+.15*Math.sin(x*1.3+z*.9);
    c[0]=.1+.03*n;c[1]=.15+.05*n;c[2]=.09+.025*n;
    var d=99;if(r<40||(z>28&&Math.abs(x)<6))d=distPath(x,z).d;
    var w=ss(1.9,1,d);c[0]+=(.26-c[0])*w;c[1]+=(.22-c[1])*w;c[2]+=(.2-c[2])*w;
    if(Math.abs(x)<4&&z>11&&z<32){c[0]=.24;c[1]=.22;c[2]=.22}
    var f=1-.55*ss(52,66,r);c[0]*=f;c[1]*=f;c[2]*=f;
    bake(x,z,c,.6+.4*w);
    cl[i*3]=Math.min(.6,c[0]);cl[i*3+1]=Math.min(.45,c[1]);cl[i*3+2]=Math.min(.4,c[2]);
  }
  g.setAttribute('color',new THREE.BufferAttribute(cl,3));g.computeVertexNormals();
  scene.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,map:tex})));groundGeo=g;
})();

/* ---------- path stones and plaza ---------- */
(function(){
  var gs=[0,1,2].map(function(k){var g=blob(.5,2,.16,1.4,k*3.7+1);g.scale(1,.16,1);var c=g.attributes.position.count,cl=new Float32Array(c*3),n=g.attributes.normal;
    for(var i=0;i<c;i++){var s=.5+.5*Math.max(0,n.getY(i))+.08*nz(g.attributes.position.getX(i)*9,k,g.attributes.position.getZ(i)*9);cl[i*3]=cl[i*3+1]=cl[i*3+2]=s}
    g.setAttribute('color',new THREE.BufferAttribute(cl,3));return g});
  var st=gs.map(function(g){return inst(g,new THREE.MeshBasicMaterial({vertexColors:true}),200)});
  function stone(x,z,ry){var v=.85+rnd()*.35;lit(.34*v,.32*v,.36*v,x,z,.7,.62);put(st[Math.floor(rnd()*3)],x,height(x,z)+.03,z,ry,.85+rnd()*.35,1,.65+rnd()*.3,CC)}
  var m=Math.floor(LEN/.95);
  for(var i=0;i<m;i++){var q=at(i/m),o=(rnd()-.5)*.5;stone(q.x+q.nx*o,q.z+q.nz*o,Math.atan2(q.tx,q.tz)+Math.PI/2+(rnd()-.5)*.5)}
  for(var z=33;z<50;z+=.95)stone((rnd()-.5)*.4,z,(rnd()-.5)*.5);
  var sl=inst(new THREE.BoxGeometry(.86,.08,.86),new THREE.MeshBasicMaterial(),220);
  for(var x=-2.7;x<2.8;x+=.9)for(z=12.9;z<31.5;z+=.9){var v=.8+rnd()*.3;lit(.36*v,.34*v,.37*v,x,z,.7,.62);put(sl,x,.04,z,0,1,1,1,CC)}
})();

/* ---------- trees: Korean red pines, a dark forest rim ---------- */
(function(){
  var bark=col(0x8a4e38);
  function kpine(seed){var r=rng(seed),T=[],C=[];
    function clump(x,y,z,rr){var l=.13+r()*.05,c=rgb(l*.62,l*1.2,l*.85);C.push([foliage(rr,LOW?2:3,r()*20),M(x,y,z,0,r()*6,0,1.3,.42,1.3),c])}
    var p=vec(0,-.1,0),dir=vec((r()-.5)*.5,1,(r()-.5)*.5).normalize(),rad=.24,n=7,H=6.5+r()*2.5;
    for(var i=0;i<n;i++){dir.x+=(r()-.5)*.35;dir.z+=(r()-.5)*.35;dir.normalize();var b=p.clone().addScaledVector(dir,H/n);T.push(seg(p,b,rad,rad*.86,bark,7));
      if(i>=3){for(var k=0;k<2;k++){var a=r()*6.28,bl=1.1+r()*1.6,e=vec(Math.cos(a),.28+r()*.3,Math.sin(a)).normalize(),bt=b.clone().addScaledVector(e,bl);T.push(seg(b,bt,rad*.45,.05,bark,5));clump(bt.x,bt.y+.18,bt.z,.75+r()*.45)}}
      p=b;rad*=.86}
    clump(p.x,p.y+.25,p.z,1.15+r()*.4);return {t:merge(T),c:merge(C)}}
  var V=[kpine(3),kpine(17),kpine(29)],barkM=barkTex(vmat()),leafM=leafTex(vmat({side:THREE.DoubleSide}));
  var it=V.map(function(v){var a=inst(v.t,barkM,40);a.castShadow=true;return a}),ic=V.map(function(v){var a=inst(v.c,leafM,40);a.castShadow=true;return a});
  var spots=[];
  for(var n=0;n<2400&&spots.length<78;n++){var a=rnd()*6.28,r=9+rnd()*48,x=Math.cos(a)*r,z=Math.sin(a)*r;
    if(distPath(x,z).d<4||blocked(x,z,2.5)||inChapel(x,z,5)||(Math.abs(x)<8&&z>8&&z<52)||Math.hypot(x-HC.x,z-HC.z)<7||Math.hypot(x-BELL.x,z-BELL.z)<3.5)continue;
    var ok=true;for(var j=0;j<spots.length&&ok;j++)if(Math.hypot(x-spots[j][0],z-spots[j][1])<4.2)ok=false;
    if(ok)spots.push([x,z,.8+rnd()*.5,rnd()*6.28])}
  spots.forEach(function(s,i){var k=i%3;put(it[k],s[0],height(s[0],s[1]),s[1],s[3],s[2]);CC.setHSL(.27+rnd()*.08,.25,.45+rnd()*.15);put(ic[k],s[0],height(s[0],s[1]),s[1],s[3],s[2],s[2],s[2],CC);circle(s[0],s[1],.3*s[2])});
  var cg=[];for(var k2=0;k2<6;k2++){var g=new THREE.ConeGeometry(1.6*(1-k2*.14),1.6,9,1,true);cg.push([g,M(0,1.4+k2*.85,0,0,k2,0),rgb(.08,.13,.11)])}cg.push([new THREE.CylinderGeometry(.1,.2,2,6),M(0,1,0),rgb(.15,.1,.09)]);
  var rim=inst(merge(cg),leafTex(vmat({side:THREE.DoubleSide})),150);
  for(var q=0;q<150;q++){var a2=q/150*6.28,r2=58+rnd()*8;CC.setScalar(.6+rnd()*.3);put(rim,Math.cos(a2)*r2,height(Math.cos(a2)*r2,Math.sin(a2)*r2)-.2,Math.sin(a2)*r2,rnd()*6,1.4+rnd()*.7,1.3+rnd()*.9,1.4+rnd()*.7,CC)}
})();

/* ---------- grass and wildflowers ---------- */
(function(){
  var pos=[],cl=[],r=rng(7);
  for(var b=0;b<6;b++){var a=r()*6.28,h=.2+r()*.24,w=.02+r()*.012,lean=.05+r()*.15,ox=(r()-.5)*.18,oz=(r()-.5)*.18,dx=Math.cos(a),dz=Math.sin(a),px=-dz*w,pz=dx*w;
    var B1=[ox-px,0,oz-pz],B2=[ox+px,0,oz+pz],M1=[ox-px*.7+dx*lean*.35,h*.55,oz-pz*.7+dz*lean*.35],M2=[ox+px*.7+dx*lean*.35,h*.55,oz+pz*.7+dz*lean*.35],T=[ox+dx*lean,h,oz+dz*lean];
    [[B1,.3],[B2,.3],[M1,.7],[B2,.3],[M2,.7],[M1,.7],[M1,.7],[M2,.7],[T,1]].forEach(function(v){pos.push(v[0][0],v[0][1],v[0][2]);cl.push(v[1],v[1],v[1])})}
  var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cl,3));
  var N=LOW?11000:26000,m=inst(g,windy(new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}),5,.75),N);
  for(var n=0;n<N*6&&m.count<N;n++){var a2=rnd()*6.28,rr=Math.sqrt(rnd())*57,x=Math.cos(a2)*rr,z=Math.sin(a2)*rr;
    if(inChapel(x,z,.8)||(Math.abs(x)<3.4&&z>11.5&&z<32))continue;var d=distPath(x,z).d;if(d<1.1)continue;if(rnd()>Math.max(.15,Math.exp(-(d-1.1)/9)))continue;if(blocked(x,z,.05))continue;
    var v=.65+rnd()*.6;lit(.14*v,.3*v,.15*v,x,z,.8,.62);put(m,x,height(x,z)-.01,z,rnd()*6.28,.8+rnd()*.9,.8+rnd()*1.1,.8+rnd()*.9,CC)}
  var gr=rgb(.2,.4,.24),FL=[[new THREE.CylinderGeometry(.008,.012,1,4),M(0,.5,0),gr],[petal(.28,.08,.03),M(0,.2,0,0,.6,.8),gr]];
  for(var k=0;k<7;k++)FL.push([petal(.16,.08,.02),M(0,1,0,0,k/7*6.283,.35),WHITE]);FL.push([new THREE.SphereGeometry(.035,6,4),M(0,1.02,0),rgb(1.2,.95,.4)]);
  var fl=inst(merge(FL,.3),windy(new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}),2.4,.5),LOW?900:1800),pal=[0xf4f0ff,0xc8a8ff,0xffd98a,0xff9fb0,0xa8c8ff];
  for(n=0;n<9000&&fl.count<(LOW?900:1800);n++){var u=rnd(),p=at(u),sd=rnd()<.5?-1:1,o=1.5+rnd()*rnd()*6,x2=p.x+p.nx*o*sd,z2=p.z+p.nz*o*sd;
    if(distPath(x2,z2).d<1.3||blocked(x2,z2,.1))continue;var h=.22+rnd()*.3;CC.setHex(pal[Math.floor(u*20)%5]).multiplyScalar(.55+rnd()*.3);put(fl,x2,height(x2,z2)-.01,z2,rnd()*6,h,h,h,CC)}
})();

/* ---------- fireflies, rising light ---------- */
var flies,flyBase=[],FN=140;
(function(){var pos=new Float32Array(FN*3);for(var k=0;k<FN;k++){var a=rnd()*6.28,r=6+Math.sqrt(rnd())*46;flyBase.push(Math.cos(a)*r,.5+rnd()*2.2,Math.sin(a)*r,rnd()*6.28,.3+rnd()*.6)}
  var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  flies=new THREE.Points(g,new THREE.PointsMaterial({map:haloTex,color:0xfff0a0,size:.22,transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false}));flies.frustumCulled=false;scene.add(flies)})();
var motes,moteD=[],MN=320,moteOn=false;
(function(){var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(MN*3).fill(-80),3));
  motes=new THREE.Points(g,new THREE.PointsMaterial({map:haloTex,color:0xffe2a8,size:.35,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false}));motes.frustumCulled=false;scene.add(motes)})();

/* ---------- two little pilgrims ---------- */
var toonGrad=(function(){var t=new THREE.DataTexture(new Uint8Array([110,180,255]),3,1,THREE.LuminanceFormat);t.minFilter=t.magFilter=THREE.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;return t})();
function toon(c,extra){var o={color:c,gradientMap:toonGrad,emissive:new THREE.Color(c).multiplyScalar(.09)};if(extra)for(var k in extra)o[k]=extra[k];return new THREE.MeshToonMaterial(o)}
var laceTex=(function(){var c=document.createElement('canvas');c.width=c.height=256;var g=c.getContext('2d');g.fillStyle='rgba(255,255,255,.4)';g.fillRect(0,0,256,256);
  g.strokeStyle='rgba(255,255,255,.95)';g.lineWidth=2.4;
  for(var y=0;y<256;y+=32)for(var x=0;x<256;x+=32){var ox=(y/32)%2?16:0;g.beginPath();g.arc(x+ox+16,y+16,10,0,6.283);g.stroke();
    for(var k=0;k<6;k++){var a=k/6*6.283;g.beginPath();g.ellipse(x+ox+16+Math.cos(a)*5,y+16+Math.sin(a)*5,4,1.8,a,0,6.283);g.stroke()}}
  var t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(4,2);return t})();
function makeChar(f,fit){fit=fit||0;
  var root=new THREE.Group(),body=new THREE.Group();root.add(body);scene.add(root);
  var sum=fit===1,win=fit===2,rain=fit===3,longc=win||rain;
  var topC=f?[0xe9dcc8,0xf4efe6,0x7a5a3e,0xf2c230][fit]:[0x2f3a5c,0xe8dcc4,0x34353d,0xf2c230][fit],lowC=f?[0x6a4a3c,0x6a4a3c,0x5a4a44,0x6a4a3c][fit]:[0x8a7458,0x8a7458,0x6a5a48,0x5c5f6a][fit];
  var skin=toon(0xffdcc6),top=toon(topC),low=toon(lowC),boot=toon(rain?0x34353d:0x5a3c28),hair=toon(f?0x5a3a28:0x3a2a22),dark=toon(0x2a1a14),white=toon(0xffffff),wood=toon(0x8a5a36),wood2=toon(0x6e4428),strap=toon(0x4e3220),scarf=toon(0x8a3a40),iris=toon(0x5a3424);
  function mk(geo,m,x,y,z,par,sx,sy,sz){var o=new THREE.Mesh(geo,m);o.position.set(x,y,z);if(sx)o.scale.set(sx,sy,sz);o.castShadow=true;(par||body).add(o);return o}
  var legs=[-1,1].map(function(s){var g=new THREE.Group();g.position.set(s*.09,.4,0);body.add(g);
    mk(new THREE.CylinderGeometry(.062,.056,.24,10),f?toon(0x3e3230):low,0,-.13,0,g);
    mk(new THREE.CylinderGeometry(.066,.064,.13,10),boot,0,-.29,.004,g);
    mk(new THREE.SphereGeometry(.076,12,8),boot,0,-.345,.035,g,1,.6,1.4);return g});
  var cz=.212;
  if(f){mk(new THREE.LatheGeometry([v2(0,.1),v2(.29,.1),v2(.275,.2),v2(.235,.36),v2(.2,.5),v2(0,.52)],22),low,0,0,0);
    var cb=longc?.24:.46;mk(new THREE.LatheGeometry([v2(0,cb),v2(longc?.28:.228,cb),v2(.22,.55),v2(.2,.66),v2(.17,.77),v2(0,.8)],22),top,0,0,0)}
  else{var bb=longc?.2:.33;mk(new THREE.LatheGeometry([v2(0,bb),v2(longc?.255:.2,bb),v2(.225,.45),v2(.215,.66),v2(.17,.78),v2(0,.8)],20),top,0,0,0);
    if(fit===0){mk(new THREE.TorusGeometry(.15,.055,8,20),toon(0x26304c),0,.77,-.03).rotation.x=Math.PI/2;mk(new THREE.BoxGeometry(.012,.4,.01),toon(0x1e2640),0,.56,.217)}}
  if(sum)mk(new THREE.TorusGeometry(.125,.02,6,20),toon(f?0xffffff:0xd2c4a8),0,.785,0).rotation.x=Math.PI/2;
  if(win||(f&&fit===0)){mk(new THREE.TorusGeometry(.14,.058,8,20),scarf,0,.765,0).rotation.x=Math.PI/2;mk(new THREE.BoxGeometry(.08,.2,.045),scarf,.065,.64,.205).rotation.z=.12;cz=.25}
  if(rain||win)[.7,.56,.42,.3].forEach(function(y){mk(new THREE.SphereGeometry(.016,6,4),toon(rain?0x3a3020:0x1e1a16),0,y,f?.226:.235)});
  mk(new THREE.BoxGeometry(.028,.11,.016),wood,0,.585,cz);mk(new THREE.BoxGeometry(.075,.026,.016),wood,0,.61,cz);
  mk(new THREE.BoxGeometry(.3,.32,.15),wood,0,.55,-.24);mk(new THREE.BoxGeometry(.315,.11,.165),wood2,0,.685,-.24);mk(new THREE.BoxGeometry(.2,.12,.05),wood2,0,.46,-.335);
  [-1,1].forEach(function(s){mk(new THREE.BoxGeometry(.045,.34,.025),strap,s*.105,.6,cz-.01).rotation.z=-s*.08});
  mk(new THREE.SphereGeometry(.06,14,8),toon(0xf6efe2),0,.6,-.317,null,1,.95,.35);
  mk(new THREE.BoxGeometry(.012,.065,.01),toon(0xc0303a),0,.6,-.34);mk(new THREE.BoxGeometry(.042,.012,.01),toon(0xc0303a),0,.612,-.34);
  var arms=[-1,1].map(function(s){var g=new THREE.Group();g.position.set(s*.2,.73,0);body.add(g);
    if(sum){mk(new THREE.CylinderGeometry(.058,.056,.1,8),top,0,-.05,0,g);mk(new THREE.CylinderGeometry(.043,.041,.18,8),skin,0,-.18,0,g)}
    else mk(new THREE.CylinderGeometry(.053,.049,.27,8),top,0,-.13,0,g);
    mk(new THREE.SphereGeometry(.056,10,8),skin,0,-.29,0,g);g.rotation.z=s*.15;return g});
  var head=new THREE.Group();head.position.y=.8;body.add(head);
  mk(new THREE.SphereGeometry(.27,26,20),skin,0,.25,0,head);
  var eyes=[-1,1].map(function(s){var e=new THREE.Group();e.position.set(s*.093,.245,.243);head.add(e);
    mk(new THREE.SphereGeometry(.042,14,10),dark,0,0,0,e,1,1.3,.5);mk(new THREE.SphereGeometry(.029,12,8),iris,0,-.01,.012,e,1,1.15,.5);
    mk(new THREE.SphereGeometry(.014,6,4),white,.013,.024,.024,e);mk(new THREE.SphereGeometry(.007,6,4),white,-.012,-.017,.024,e);
    mk(new THREE.BoxGeometry(.062,.013,.012),hair,s*.093,.335,.236,head).rotation.z=-s*.14;return e});
  var shut=new THREE.Group();head.add(shut);shut.visible=false;
  [-1,1].forEach(function(s){mk(new THREE.TorusGeometry(.033,.007,4,12,Math.PI),dark,s*.093,.235,.255,shut).rotation.z=Math.PI});
  [-1,1].forEach(function(s){mk(new THREE.SphereGeometry(.042,10,8),toon(0xff9c9c,{transparent:true,opacity:.7}),s*.165,.185,.205,head,1.4,.65,.35)});
  mk(new THREE.TorusGeometry(.026,.007,4,10,Math.PI),toon(0x8a3a30),0,.165,.258,head).rotation.z=Math.PI;
  mk(new THREE.SphereGeometry(.288,26,14,0,Math.PI*2,0,1.15),hair,0,.26,-.01,head);
  mk(new THREE.SphereGeometry(.288,20,16,Math.PI,Math.PI,0,Math.PI*.78),hair,0,.26,-.01,head);
  if(f){[-.17,-.08,.02,.12,.19].forEach(function(x){mk(new THREE.SphereGeometry(.08,10,8),hair,x,.43-Math.abs(x)*.3,.18-Math.abs(x)*.25,head,1,.55,.7).rotation.z=-x*1.6});
    [-1,1].forEach(function(s){for(var k=0;k<5;k++)mk(new THREE.SphereGeometry(.075-k*.004,10,8),hair,s*(.25+.02*Math.sin(k*1.7)),.26-k*.085,-.03+.02*Math.cos(k*2),head)});
    mk(new THREE.SphereGeometry(.24,16,12),hair,0,.03,-.15,head,1.08,1.3,.55)}
  else{[-.19,-.11,-.03,.05,.13,.2].forEach(function(x,k){var cl=mk(new THREE.SphereGeometry(.085,10,8),hair,x,.44-Math.abs(x)*.25+(k%2)*.025,.19-Math.abs(x)*.2,head,1,.55,.75);cl.rotation.z=-x*1.5+(k%2?.25:-.15)});
    [[.0,.55,-.02,-.4],[-.1,.52,-.06,.5],[.12,.53,-.08,-.9]].forEach(function(t){mk(new THREE.ConeGeometry(.045,.14,6),hair,t[0],t[1],t[2],head).rotation.z=t[3]});
    [-1,1].forEach(function(s){mk(new THREE.SphereGeometry(.07,10,8),hair,s*.25,.24,-.04,head,.7,1.1,.9)})}
  if(rain){var hd=mk(new THREE.SphereGeometry(.315,26,14,0,Math.PI*2,0,1.45),toon(0xf2c230,{side:THREE.DoubleSide}),0,.27,-.04,head);hd.rotation.x=-.42;
    var rim=mk(new THREE.TorusGeometry(.27,.035,8,26),toon(0xe0b020),0,.25,.06,head);rim.rotation.x=-.2}
  else if(f){var vm=toon(0xeae6f0,{map:laceTex,transparent:true,side:THREE.DoubleSide,depthWrite:false,emissive:new THREE.Color(0x0c0b12)});
    var v=mk(new THREE.SphereGeometry(.318,26,14,0,Math.PI*2,0,1.42),vm,0,.25,-.035,head);v.rotation.x=-.42;v.castShadow=false;
    var dr=mk(new THREE.CylinderGeometry(.27,.42,.6,22,1,true,Math.PI/2,Math.PI),vm,0,.0,-.06,head);dr.castShadow=false;
    for(var k=0;k<11;k++){var a=Math.PI/2+k/10*Math.PI;mk(new THREE.SphereGeometry(.022,6,4),toon(0xf2eef6),Math.sin(a)*.42,-.3,Math.cos(a)*.42-.06,head)}}
  return {root:root,body:body,head:head,legs:legs,arms:arms,eyes:eyes,shut:shut,pr:0,fit:fit}}

var sitAt=null,fitK=0;try{fitK=Math.round(+localStorage.getItem('pilgrimFit')||0);if(!(fitK>=0&&fitK<4))fitK=0}catch(e){}
var chars=[makeChar(false,fitK),makeChar(true,fitK)],charK=0,view=3,charYaw=0,camDist=4.4,curDist=4.4,prayT=0,prayAt=null,blinkT=2;
chars[1].root.visible=false;
function setChar(k){charK=k;try{localStorage.setItem('pilgrimChar',k)}catch(e){}chars.forEach(function(c,i){c.root.visible=(i===k)&&view===3});document.querySelectorAll('.pick button,.pick2 button').forEach(function(b){b.setAttribute('aria-pressed',+b.dataset.c===k?'true':'false')})}
function setView(v){view=v;$('view').textContent=v===3?'1인칭으로':'3인칭으로';chars.forEach(function(c,i){c.root.visible=(i===charK)&&v===3});P.tpitch=v===3?-.2:.04}
var ray=new THREE.Raycaster(),RO=new THREE.Vector3(),RD=new THREE.Vector3();
function animChar(c,dt,speed,pray){var stride=c.sd==null?stride0():c.sd;
  var a=Math.min(1,speed/2.8),sw=Math.sin(stride)*.75*a;
  c.pr+=((pray?1:0)-c.pr)*(1-Math.exp(-5*dt));var pr=c.pr;
  var st=c.st||0;c.legs[0].rotation.x=sw*(1-pr)*(1-st)-1.45*st;c.legs[1].rotation.x=-sw*(1-pr)*(1-st)-1.45*st;
  c.arms.forEach(function(g,i){var s=i?1:-1;g.rotation.x=((s*sw*.8)*(1-pr)-1.25*pr)*(1-st)-.62*st;g.rotation.z=(s*.15*(1-pr)-s*.62*pr)*(1-st)+s*.06*st});
  c.head.rotation.y=still?0:st*Math.sin(T*.25)*.35;
  c.body.position.y=Math.abs(Math.cos(stride))*.045*a+(still?0:Math.sin(T*2.2)*.006);
  var kn=pr*(1-st)*(1-a);c.body.position.y-=.2*kn;c.legs[0].rotation.x+=1.3*kn;c.legs[1].rotation.x+=1.3*kn;
  if(c.shut){c.shut.visible=pr>.5;c.eyes.forEach(function(e){e.visible=pr<=.5})}
  if(c.wv>0){c.wv-=dt;var w=Math.max(0,Math.min(1,c.wv*2,(2.2-c.wv)*4));c.arms[1].rotation.z=c.arms[1].rotation.z*(1-w)+(2.5+Math.sin(T*11)*.35)*w;c.arms[1].rotation.x*=1-w}
  c.head.rotation.x=.32*pr+(still?0:Math.sin(stride*2)*.03*a);c.head.rotation.z=still?0:Math.sin(T*1.1)*.04*(1-a);
  blinkT-=dt;var bl=blinkT<.12?.12:1;if(blinkT<0)blinkT=2.5+Math.random()*2.5;c.eyes.forEach(function(e){e.scale.y=bl})}

/* ---------- shadows, bloom ---------- */
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
keyL.castShadow=true;keyL.shadow.mapSize.set(LOW?1024:2048,LOW?1024:2048);
(function(c){c.left=-34;c.right=34;c.top=34;c.bottom=-34;c.near=1;c.far=260;c.updateProjectionMatrix()})(keyL.shadow.camera);
keyL.shadow.bias=-.0006;keyL.shadow.normalBias=.06;scene.add(keyL.target);
var keyDir=vec(-.6,.55,-.55).normalize();
(function(){var m=new THREE.Mesh(groundGeo,new THREE.ShadowMaterial({color:0x0a0418,opacity:.5,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));m.receiveShadow=true;scene.add(m)})();
var composer=null;
try{if(THREE.EffectComposer&&THREE.RenderPass&&THREE.UnrealBloomPass){var crt=new THREE.WebGLRenderTarget(innerWidth*DPR,innerHeight*DPR,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat});try{crt.depthTexture=new THREE.DepthTexture(innerWidth*DPR,innerHeight*DPR);crt.depthTexture.type=THREE.UnsignedIntType}catch(e){}composer=new THREE.EffectComposer(renderer,crt);composer.addPass(new THREE.RenderPass(scene,camera));composer.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.7,.55,.62))}}catch(e){composer=null}

/* ---------- the pilgrim ---------- */
var EYE=1.65,P={x:0,z:48,fy:0,vx:0,vz:0,yaw:0,pitch:.04,tyaw:0,tpitch:.04};
var stroll=false,su=0,sy=0,soff=0,approach=false,pauseT=0,pauseK=-1,lastK=-1,stride=0,fov=66,roll=0;
function okGround(x,z){return x*x+z*z<56*56}
function pushOut(){
  for(var i=0;i<circles.length;i++){var c=circles[i],dx=P.x-c[0],dz=P.z-c[1],r=c[2]+PR,d2=dx*dx+dz*dz;
    if(d2<r*r&&d2>1e-8){var d=Math.sqrt(d2),nx=dx/d,nz_=dz/d;P.x=c[0]+nx*r;P.z=c[1]+nz_*r;var vn=P.vx*nx+P.vz*nz_;if(vn<0){P.vx-=vn*nx;P.vz-=vn*nz_}}}
  for(i=0;i<rects.length;i++){var b=rects[i],cx=Math.max(b[0],Math.min(P.x,b[2])),cz=Math.max(b[1],Math.min(P.z,b[3])),ex=P.x-cx,ez=P.z-cz,e2=ex*ex+ez*ez;
    if(e2<PR*PR){if(e2>1e-8){var e=Math.sqrt(e2);P.x=cx+ex/e*PR;P.z=cz+ez/e*PR}
      else{var l=P.x-b[0],rr=b[2]-P.x,t=P.z-b[1],bb=b[3]-P.z,mn=Math.min(l,rr,t,bb);if(mn===l)P.x=b[0]-PR;else if(mn===rr)P.x=b[2]+PR;else if(mn===t)P.z=b[1]-PR;else P.z=b[3]+PR}}}
}
function setStroll(on){if(on&&sitAt)stand();stroll=on;var b=$('stroll');b.setAttribute('aria-pressed',on?'true':'false');b.textContent=on?'안내 중 · 멈추기':'순례 안내';
  if(on){su=nearU(P.x,P.z);var q=at(su);approach=Math.hypot(q.x-P.x,q.z-P.z)>1.2;sy=P.yaw;soff=0;pauseT=0;lastK=-1}}
function angd(a,b){var d=(a-b)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return d}
function crossed(a,b,u){return b>=a?(u>a&&u<=b):(u>a||u<=b)}

/* ---------- sound, all synthesised ---------- */
var AU=null,muted=false,PENTA=[261.6,293.7,329.6,392,440,523.3,587.3,659.3];
function audioStart(){
  if(AU)return;
  try{var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    var ctx=new AC(),master=ctx.createGain();master.gain.value=.6;master.connect(ctx.destination);
    var sr=ctx.sampleRate,nb=ctx.createBuffer(1,sr*3,sr),nd=nb.getChannelData(0);for(var i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;
    var verb=ctx.createConvolver(),ir=ctx.createBuffer(2,sr*3,sr);for(var ch=0;ch<2;ch++){var d=ir.getChannelData(ch);for(i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,2.6)}verb.buffer=ir;
    var wet=ctx.createGain();wet.gain.value=.5;verb.connect(wet);wet.connect(master);
    function bed(type,freq,q,gain){var s=ctx.createBufferSource();s.buffer=nb;s.loop=true;var f=ctx.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;var g=ctx.createGain();g.gain.value=gain;s.connect(f);f.connect(g);g.connect(master);s.start();return g}
    function cricket(freq,rate,pulses,gap,vol,pan){var len=2.4,b=ctx.createBuffer(1,Math.floor(sr*len),sr),d=b.getChannelData(0);
      for(var i=0;i<d.length;i++){var tt=i/sr,ct=tt%gap,on=ct<pulses/rate?1:0,ph=(ct*rate)%1;d[i]=Math.sin(6.2832*freq*tt)*on*Math.pow(Math.sin(Math.PI*ph),2)}
      var s=ctx.createBufferSource();s.buffer=b;s.loop=true;var g=ctx.createGain();g.gain.value=vol;s.connect(g);
      if(ctx.createStereoPanner){var p=ctx.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(master)}else g.connect(master);s.start()}
    cricket(4300,32,9,.9,.008,-.6);cricket(3900,36,12,1.4,.006,.5);
    var pad=ctx.createGain();pad.gain.value=0;var lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=900;lp.Q.value=.4;lp.connect(pad);pad.connect(master);pad.connect(verb);
    [110,164.8,220,277.2,329.6].forEach(function(f,k){[-4,4].forEach(function(dt){var o=ctx.createOscillator();o.type=k<2?'sawtooth':'triangle';o.frequency.value=f;o.detune.value=dt;var g=ctx.createGain();g.gain.value=k<2?.05:.09;o.connect(g);g.connect(lp);o.start()})});
    var lfo=ctx.createOscillator(),lg=ctx.createGain();lfo.frequency.value=.07;lg.gain.value=320;lfo.connect(lg);lg.connect(lp.frequency);lfo.start();
    AU={ctx:ctx,master:master,pad:pad,wind:bed('lowpass',380,.5,.04),leaves:bed('highpass',5200,.3,.004),
      bell:function(f0,vol,delay){var t0=ctx.currentTime+(delay||0);[[.5,1,9],[1,.8,7],[1.19,.5,5],[1.5,.35,4],[2,.45,4],[2.51,.2,3],[3.01,.16,2.5],[4.17,.1,1.8]].forEach(function(h){
        var o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=f0*h[0];g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(vol*h[1],t0+.008);g.gain.exponentialRampToValueAtTime(.0001,t0+h[2]);o.connect(g);g.connect(master);g.connect(verb);o.start(t0);o.stop(t0+h[2]+.1)})},
      blow:function(){var t0=ctx.currentTime,s=ctx.createBufferSource();s.buffer=nb;var f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(1300,t0);f.frequency.linearRampToValueAtTime(600,t0+1);f.Q.value=.6;
        var g=ctx.createGain();g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(.35,t0+.08);g.gain.exponentialRampToValueAtTime(.001,t0+1.1);s.connect(f);f.connect(g);g.connect(master);s.start(t0,Math.random()*1.5,1.2)},
      chime:function(freq,vol,dur,delay){var t0=ctx.currentTime+(delay||0);[1,2.01,3.02].forEach(function(h,k){var o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=freq*h;
        g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(vol/(1+k*2.5),t0+.012);g.gain.exponentialRampToValueAtTime(.0001,t0+dur/(1+k*.6));o.connect(g);g.connect(master);g.connect(verb);o.start(t0);o.stop(t0+dur+.05)})}};
  }catch(e){AU=null}
}
function setMuted(m){muted=m;var b=$('sound');b.textContent=m?'소리 꺼짐':'소리 켜짐';b.setAttribute('aria-pressed',m?'false':'true');if(AU)AU.master.gain.value=m?0:.6;if(ros.on)setRosary(true)}

/* ---------- pilgrim's book, cards, places ---------- */
$('dots').innerHTML=stations.map(function(s,k){return '<i id="d'+k+'" title="제 '+(k+1)+' 처">'+(k+1)+'</i>'}).join('');
var visited=0,card=-1,toastT=0;
function visit(k){var s=stations[k];if(s.v)return;s.v=true;visited++;
  stLamp.setColorAt(k,CC.setRGB(1.2,.9,.55));stLamp.instanceColor.needsUpdate=true;stHalo[k].material.opacity=.55;
  $('d'+k).classList.add('on');$('cnt').textContent=visited+' / 14';$('stamp').textContent='순례 수첩에 도장을 받았습니다';
  if(AU){AU.chime(PENTA[k%8],.05,2.6);AU.chime(PENTA[(k+2)%8]*2,.025,2.2,.18)}
  if(visited===14)setTimeout(finale,2200)}
function showCard(k){card=k;document.body.classList.toggle('carding',k>=0);var c=$('card');if(k<0){c.classList.remove('show');return}
  $('cno').textContent='십자가의 길 · 제 '+(k+1)+' 처';$('cti').textContent=ST[k][0];$('cme').textContent=ST[k][1];$('stamp').textContent=stations[k].v?'순례 수첩에 도장을 받았습니다':'';c.classList.add('show')}
var zones=[{n:'성지 입구',d:'은총의 언덕에 오신 것을 환영합니다. 길을 따라 성당과 십자가의 길로 이어집니다.',x:0,z:41,r:4},
  {n:'성당',d:'한옥 양식의 작은 성당입니다. 안으로 들어가 잠시 머물러 보세요.',x:0,z:5,r:6.5},
  {n:'종탑',d:'E 키로 종을 칠 수 있습니다.',x:BELL.x,z:BELL.z,r:4.5},
  {n:'순교자 현양탑',d:'믿음을 지키다 목숨을 바친 이 땅의 순교자들을 기억하는 자리입니다.',x:MO.x,z:MO.z,r:5},
  {n:'골고타 언덕',d:'세 개의 십자가가 선 언덕. 제 12 처가 이곳에 있습니다.',x:HC.x,z:HC.z,r:7},
  {n:'무덤',d:'돌이 굴려진 바위 무덤. 십자가의 길은 여기서 끝나고, 희망은 여기서 시작됩니다.',x:TB.x,z:TB.z,r:5},
  {n:'성모 동굴',d:'루르드의 성모를 기리는 동굴입니다. E 키로 촛불을 봉헌할 수 있습니다.',x:GR.x,z:GR.z,r:6.5}];
function toast(t,d){$('tt').textContent=t;$('td').textContent=d;$('toast').style.opacity=1;toastT=5}
function finale(){
  $('fin').classList.remove('hide');if(document.exitPointerLock)try{document.exitPointerLock()}catch(e){}
  if(AU)[0,3.2,6.4].forEach(function(d){AU.bell(196,.16,d)});bellAmp=1;
  moteOn=true;for(var i=0;i<MN;i++){var src=i%3?HC:{x:0,z:5};moteD[i]={x:src.x+(Math.random()-.5)*6,y:height(src.x,src.z)+Math.random()*2,z:src.z+(Math.random()-.5)*6,v:.4+Math.random()*.9,p:Math.random()*6.28}}
  for(i=0;i<36;i++)lightCandle(true)}
$('cont').addEventListener('click',function(){$('fin').classList.add('hide')});

/* ---------- the rosary, read aloud ---------- */
var MYS={joy:['환희의 신비',['마리아께서 예수님을 잉태하심을','마리아께서 엘리사벳을 찾아보심을','마리아께서 예수님을 낳으심을','마리아께서 예수님을 성전에 바치심을','마리아께서 잃으셨던 예수님을 성전에서 찾으심을']],
  light:['빛의 신비',['예수님께서 세례 받으심을','예수님께서 카나에서 첫 기적을 행하심을','예수님께서 하느님 나라를 선포하심을','예수님께서 거룩하게 변모하심을','예수님께서 성체성사를 세우심을']],
  sorrow:['고통의 신비',['예수님께서 우리를 위하여 피땀 흘리심을','예수님께서 우리를 위하여 매맞으심을','예수님께서 우리를 위하여 가시관 쓰심을','예수님께서 우리를 위하여 십자가 지심을','예수님께서 우리를 위하여 십자가에 못 박혀 돌아가심을']],
  glory:['영광의 신비',['예수님께서 부활하심을','예수님께서 승천하심을','예수님께서 성령을 보내심을','예수님께서 마리아를 하늘에 불러올리심을','예수님께서 마리아께 천상 모후의 관을 씌우심을']]};
var PRY={our:'하늘에 계신 우리 아버지, 아버지의 이름이 거룩히 빛나시며 아버지의 나라가 오시며 아버지의 뜻이 하늘에서와 같이 땅에서도 이루어지소서. 오늘 저희에게 일용할 양식을 주시고, 저희에게 잘못한 이를 저희가 용서하듯이 저희 죄를 용서하시고, 저희를 유혹에 빠지지 않게 하시고, 악에서 구하소서. 아멘.',
  hail:'은총이 가득하신 마리아님, 기뻐하소서. 주님께서 함께 계시니 여인 중에 복되시며 태중의 아들 예수님 또한 복되시나이다. 천주의 성모 마리아님, 이제와 저희 죽을 때에 저희 죄인을 위하여 빌어주소서. 아멘.',
  glory:'영광이 성부와 성자와 성령께, 처음과 같이 이제와 항상 영원히. 아멘.',
  fat:'예수님, 저희 죄를 용서하시며 저희를 지옥 불에서 구하시고, 연옥 영혼을 돌보시며 가장 버림받은 영혼들을 돌보소서.'};
var mysKey=['glory','joy','sorrow','glory','light','sorrow','joy'][new Date().getDay()],RQ=[];
(function(){var m=MYS[mysKey];for(var d=0;d<5;d++){RQ.push({t:m[0]+' '+(d+1)+'단. '+m[1][d]+' 묵상합시다.',d:d,b:-1,k:'신비 묵상'});RQ.push({t:PRY.our,d:d,b:-1,k:'주님의 기도'});
  for(var b=0;b<10;b++)RQ.push({t:PRY.hail,d:d,b:b,k:'성모송 '+(b+1)+' / 10'});RQ.push({t:PRY.glory,d:d,b:9,k:'영광송'});RQ.push({t:PRY.fat,d:d,b:9,k:'구원의 기도'})}})();
$('beads').innerHTML=new Array(11).join('<i></i>');
var ros={on:false,i:0,gen:0,timer:null,warned:false},TTS=('speechSynthesis' in window)&&typeof SpeechSynthesisUtterance!=='undefined';
function koVoice(){if(!TTS)return null;var v=speechSynthesis.getVoices();for(var i=0;i<v.length;i++)if(/^ko/i.test(v[i].lang))return v[i];return null}
function rosRender(it){$('rm').textContent=MYS[mysKey][0]+' · '+(it.d+1)+'단';$('rd').textContent=it.k;$('rt').textContent=it.t;
  var bs=$('beads').children;for(var i=0;i<10;i++)bs[i].classList.toggle('on',i<=it.b)}
function rosStep(){if(!ros.on)return;var g=ros.gen,it=RQ[ros.i%RQ.length];rosRender(it);
  function next(){if(g!==ros.gen||!ros.on)return;ros.i++;ros.timer=setTimeout(rosStep,700)}
  var v=koVoice();
  if(v&&!muted){var u=new SpeechSynthesisUtterance(it.t);u.lang='ko-KR';u.voice=v;u.rate=.9;u.pitch=1;u.volume=1;u.onend=next;u.onerror=function(){ros.timer=setTimeout(next,Math.max(2500,it.t.length*160))};
    try{speechSynthesis.speak(u)}catch(e){ros.timer=setTimeout(next,Math.max(2500,it.t.length*160))}}
  else{if(!v&&!ros.warned){ros.warned=true;toast('묵주기도','이 기기에서 한국어 음성을 찾지 못해 기도문을 화면에만 띄웁니다.')}ros.timer=setTimeout(next,Math.max(2500,it.t.length*160))}}
function setRosary(on){ros.on=on;ros.gen++;clearTimeout(ros.timer);if(TTS)try{speechSynthesis.cancel()}catch(e){}
  var b=$('rosary');b.setAttribute('aria-pressed',on?'true':'false');b.textContent=on?'묵주기도 끄기':'묵주기도 듣기';$('ros').classList.toggle('hide',!on);
  if(on){if(TTS&&speechSynthesis.getVoices().length===0)ros.timer=setTimeout(rosStep,800);else rosStep()}}

/* ---------- interaction ---------- */
var target=null;
function findTarget(){
  var best=null,bd=1e9;
  stations.forEach(function(s,k){var d=Math.hypot(s.x-P.x,s.z-P.z);if(d<3.4&&!s.v&&d<bd){bd=d;best={k:'st',i:k,label:'기도하기 · 도장 받기'}}});
  var gf=toW(GR,0,3.2),dg=Math.hypot(gf.x-P.x,gf.z-P.z);if(dg<4.5&&dg<bd){bd=dg;best={k:'cd',label:blowT>=0?'후—':(litN<36?'촛불 봉헌하기':'촛불 불어 끄기')}}
  var db=Math.hypot(BELL.x-P.x,BELL.z-P.z);if(db<4.2&&db<bd){bd=db;best={k:'bl',label:'종 치기'}}
  if(sitAt)return {k:'up',label:'일어나기'};
  seats.forEach(function(s){var d=Math.hypot(s.x-P.x,s.z-P.z);if(d<1.4&&d<bd){bd=d;best={k:'sit',s:s,label:'앉아서 쉬기'}}});
  return best}
function act(){if(!target)return;
  if(target.k==='st'){visit(target.i);prayT=2.5;prayAt=stations[target.i]}
  else if(target.k==='cd'){if(litN>=36){blowOut();prayT=1.2;prayAt=GR}else if(lightCandle()){if(AU)AU.chime(PENTA[litN%8]*2,.035,2.4);toast('촛불을 봉헌했습니다','지금 마음에 품은 이를 위해 잠시 기도하세요.');prayT=3.5;prayAt=GR}}
  else if(target.k==='bl'){if(performance.now()-(act.lb||0)<4000)return;act.lb=performance.now();bellAmp=1;NET.bell++;if(AU)AU.bell(196,.2);toast('종소리','함께 있는 모든 순례자에게 종소리가 울렸습니다.');prayAt=null;prayT=0}
  else if(target.k==='sit')sit(target.s);else if(target.k==='up')stand()}
function sit(s){if(stroll)setStroll(false);sitAt=s;P.vx=P.vz=0;P.x=s.x;P.z=s.z;P.tyaw=s.ry+Math.PI;P.tpitch=view===3?-.12:.02;if(AU)AU.chime(PENTA[2],.025,2.4);
  toast('잠시 쉬어 갑니다',touch?'움직이거나 일어나기 버튼을 누르면 일어납니다.':'E 키나 이동 키를 누르면 일어납니다.')}
function stand(){var s=sitAt;if(!s)return;sitAt=null;P.x=s.x+Math.sin(s.ry)*.8;P.z=s.z+Math.cos(s.ry)*.8;}

/* ---------- input ---------- */
var started=false,keys={},touch=false,joy={id:null,ox:0,oy:0,x:0,y:0},look={id:null,x:0,y:0};
function lock(){try{var p=cv.requestPointerLock&&cv.requestPointerLock();if(p&&p.catch)p.catch(function(){})}catch(e){}}
function turn(dx,dy){if(stroll)soff-=dx*.0026;else P.tyaw-=dx*.0026;P.tpitch=Math.max(view===3?-1.1:-1.4,Math.min(view===3?.45:1.4,P.tpitch-dy*.0026))}
addEventListener('keydown',function(e){if(!started)return;if(e.target&&e.target.tagName==='INPUT')return;if(!$('rn').classList.contains('hide'))return;if((e.code==='Enter'||e.code==='NumpadEnter'||e.code==='KeyT')&&!e.repeat){e.preventDefault();openChat();return}keys[e.code]=true;
  if(e.code==='KeyF'&&!e.repeat)setStroll(!stroll);if(e.code==='KeyM'&&!e.repeat)setMuted(!muted);if(e.code==='KeyE'&&!e.repeat)act();if(e.code==='KeyV'&&!e.repeat)setView(view===3?1:3);if(e.code==='KeyR'&&!e.repeat)setRosary(!ros.on);
  if(e.code.indexOf('Arrow')===0||e.code==='Space')e.preventDefault()});
addEventListener('keyup',function(e){keys[e.code]=false});
addEventListener('blur',function(){keys={}});
cv.addEventListener('pointerdown',function(e){if(!started)return;
  if(e.pointerType==='touch'){if(!touch){touch=true;$('hint').textContent='왼손 엄지로 걷고, 오른손 엄지로 둘러보세요.'}
    if(e.clientX<innerWidth*.45&&joy.id===null){joy.id=e.pointerId;joy.ox=e.clientX;joy.oy=e.clientY;joy.x=joy.y=0;var s=$('stick');s.style.left=e.clientX+'px';s.style.top=e.clientY+'px';$('knob').style.transform='';s.classList.remove('hide');return}}
  if(look.id===null){look.id=e.pointerId;look.x=e.clientX;look.y=e.clientY;if(e.pointerType==='mouse')lock()}});
addEventListener('pointermove',function(e){
  if(document.pointerLockElement===cv){turn(e.movementX||0,e.movementY||0);return}
  if(e.pointerId===look.id){turn((e.clientX-look.x)*1.4,(e.clientY-look.y)*1.4);look.x=e.clientX;look.y=e.clientY}
  else if(e.pointerId===joy.id){var dx=e.clientX-joy.ox,dy=e.clientY-joy.oy,m=Math.hypot(dx,dy),k=m>48?48/m:1;dx*=k;dy*=k;joy.x=dx/48;joy.y=dy/48;$('knob').style.transform='translate('+dx+'px,'+dy+'px)'}});
function up(e){if(e.pointerId===look.id)look.id=null;if(e.pointerId===joy.id){joy.id=null;joy.x=joy.y=0;$('stick').classList.add('hide')}}
addEventListener('pointerup',up);addEventListener('pointercancel',up);
$('go').addEventListener('click',function(){setName($('nm').value);started=true;$('start').classList.add('hide');$('low').classList.remove('hide');$('book').classList.remove('hide');audioStart();P.tyaw=P.yaw=0;P.tpitch=view===3?-.2:.04;
  if(!LOW)lock();toast('은총의 언덕','길을 따라 걸으며 십자가의 길 14처에서 기도하세요. F 키는 순례 안내, V 키는 시점 전환입니다.')});
$('stroll').addEventListener('click',function(){setStroll(!stroll);this.blur()});
$('sound').addEventListener('click',function(){setMuted(!muted);this.blur()});
$('act').addEventListener('click',function(){act();this.blur()});
$('view').addEventListener('click',function(){setView(view===3?1:3);this.blur()});
$('rosary').addEventListener('click',function(){setRosary(!ros.on);this.blur()});
document.querySelectorAll('.pick button,.pick2 button').forEach(function(b){b.addEventListener('click',function(){setChar(+b.dataset.c)})});
document.querySelectorAll('.fit button').forEach(function(b){b.addEventListener('click',function(){setFit(+b.dataset.f)})});
function setFit(k){fitK=k;try{localStorage.setItem('pilgrimFit',k)}catch(e){}chars.forEach(function(c){scene.remove(c.root)});chars=[makeChar(false,k),makeChar(true,k)];setChar(charK);try{NET.last=''}catch(e){}
  document.querySelectorAll('.fit button').forEach(function(b){b.setAttribute('aria-pressed',+b.dataset.f===k?'true':'false')})}
setFit(fitK);try{if(+localStorage.getItem('pilgrimChar')===1)setChar(1)}catch(e){}
addEventListener('wheel',function(e){if(view===3&&started)camDist=Math.max(2.2,Math.min(8,camDist+e.deltaY*.004))},{passive:true});

/* ---------- pilgrims together: a live room of up to 50 ---------- */
var NET={grp:null,user:null,others:{},sendT:0,last:'',bell:0,max:50,gi:0,nameT:0};
function stride0(){return stride}
function wait(ms){return new Promise(function(r){setTimeout(r,ms)})}
function num(v,lo,hi,d){v=+v;return isFinite(v)?Math.max(lo,Math.min(hi,v)):d}
function nameTag(){var c=document.createElement('canvas');c.width=256;c.height=64;var t=new THREE.CanvasTexture(c);
  var s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,fog:false}));s.scale.set(1.5,.375,1);scene.add(s);
  s.userData.set=function(txt){if(s.userData.txt===txt)return;s.userData.txt=txt;var g=c.getContext('2d');g.clearRect(0,0,256,64);g.font='700 26px "Noto Sans KR",sans-serif';
    var w=Math.min(244,g.measureText(txt).width+30),x=(256-w)/2;g.fillStyle='rgba(20,16,40,.72)';g.beginPath();if(g.roundRect)g.roundRect(x,10,w,44,22);else g.rect(x,10,w,44);g.fill();
    g.fillStyle='#fff6e6';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,128,33,220);t.needsUpdate=true};
  s.userData.set('순례자');return s}
function netPeers(){var g=NET.grp;if(!g)return;var ps=g.peers(),seen={},n=0;
  ps.forEach(function(p){if(p.kind!=='viewer')return;n++;if(p.sameTab)return;var o=NET.others[p.peer];
    if(!o)o=NET.others[p.peer]={x:0,z:0,y:0,r:0,tx:0,tz:0,ty:0,tr:0,v:0,s:0,p:0,ch:0,b:null,c:null,by:p.by,tag:nameTag(),dot:halo(0xffd9a0,1.1,0,0,-50,0),fresh:true};
    seen[p.peer]=1;var q=p.presence||{};
    o.tx=num(q.x,-70,70,o.tx);o.tz=num(q.z,-70,70,o.tz);o.ty=num(q.y,-5,15,o.ty);o.tr=num(q.r,-1e3,1e3,o.tr);o.v=num(q.v,0,8,0);o.s=q.s?1:0;o.p=q.p?1:0;o.ch=q.c===1?1:0;o.fit=Math.round(num(q.o,0,3,0));o.by=p.by;o.nm=typeof q.n==='string'?cleanName(q.n):'';if(o.nm)o.tag.userData.set(o.nm);
    var mi=num(q.mi,0,1e9,0);if(o.mi==null)o.mi=mi;else if(mi!==o.mi){o.mi=mi;var mt=typeof q.m==='string'?cleanMsg(q.m):'';if(mt){if(!o.bub)o.bub=bubble();o.bub.userData.say(mt);if(o.c)o.c.wv=2.2;logMsg(o.nm||o.tag.userData.txt||'순례자',mt,false);if(AU)AU.chime(PENTA[2]*2,.012,.7)}}
    var b=num(q.b,0,1e6,0);if(o.b!=null&&b>o.b&&performance.now()-(netPeers.lb||0)>3000){netPeers.lb=performance.now();bellAmp=1;if(AU)AU.bell(196,.2);toast('종소리',(o.nm||o.tag.userData.txt||'순례자')+' 님이 종을 쳤습니다. 잠시 함께 기도해요.')}o.b=b;
    if(o.fresh&&q.x!=null){o.x=o.tx;o.z=o.tz;o.y=o.ty;o.r=o.tr;o.fresh=false}});
  Object.keys(NET.others).forEach(function(k){if(!seen[k]){var o=NET.others[k];if(o.c)scene.remove(o.c.root);if(o.bub)scene.remove(o.bub);scene.remove(o.tag);scene.remove(o.dot);delete NET.others[k]}});
  $('whon').textContent=n+'명 / '+NET.max;netNames()}
function netNames(){if(!NET.user||!NET.user.profiles)return;var ids=[],k;for(k in NET.others)if(NET.others[k].by)ids.push(NET.others[k].by);if(!ids.length)return;
  NET.user.profiles(ids).then(function(ps){for(var k in NET.others){var o=NET.others[k],pr=o.by&&ps&&ps[o.by];if(!o.nm)o.tag.userData.set((pr&&pr.name)||'순례자')}}).catch(function(){})}
async function netStart(){
  if(!window.Colyseus||location.protocol==='file:')return;
  var url=window.PILGRIM_SERVER||((location.protocol==='https:'?'wss://':'ws://')+location.host);
  try{
    var client=new Colyseus.Client(url),r=await client.joinOrCreate('pilgrim'),me=r.sessionId,map={},snap=[];
    function rebuild(){snap=Object.keys(map).map(function(id){return {peer:id,by:null,isMe:id===me,sameTab:id===me,kind:'viewer',guest:false,presence:map[id]}});netPeers()}
    NET.grp={peers:function(){return snap},presence:function(o){try{r.send('p',o)}catch(e){}return Promise.resolve()},leave:function(){return r.leave()}};
    r.onMessage('meta',function(m){NET.gi=Math.round(num(m&&m.n,0,1e6,0));NET.max=Math.round(num(m&&m.max,1,500,50));$('whog').textContent='함께 순례 · '+NET.gi+'조'});
    r.onMessage('all',function(list){map={};(Array.isArray(list)?list:[]).forEach(function(e){if(e&&typeof e.id==='string')map[e.id]=(e.p&&typeof e.p==='object')?e.p:{}});rebuild()});
    r.onMessage('upd',function(list){(Array.isArray(list)?list:[]).forEach(function(e){if(e&&typeof e.id==='string')map[e.id]=(e.p&&typeof e.p==='object')?e.p:{}});rebuild()});
    r.onLeave(function(code){NET.grp=null;map={};snap=[];$('who').classList.add('hide');
      Object.keys(NET.others).forEach(function(k){var o=NET.others[k];if(o.c)scene.remove(o.c.root);if(o.bub)scene.remove(o.bub);scene.remove(o.tag);scene.remove(o.dot);delete NET.others[k]});
      toast('함께 순례',code===4001?'관리자가 순례 그룹에서 내보냈습니다.':'접속이 끊겼습니다. 새로고침하면 다시 들어갑니다.')});
    $('who').classList.remove('hide');
  }catch(e){toast('함께 순례','접속 서버에 연결하지 못해 혼자 순례합니다.')}}
function netTick(dt,speed,pray){var g=NET.grp;if(!g)return;
  NET.sendT-=dt;if(NET.sendT<=0){NET.sendT=.12;var ch=chars[charK],o={x:+P.x.toFixed(2),z:+P.z.toFixed(2),y:+ch.root.position.y.toFixed(2),r:+charYaw.toFixed(2),v:+speed.toFixed(1),s:sitAt?1:0,p:pray?1:0,c:charK,b:NET.bell,n:myName,m:CH.m,mi:CH.mi,o:fitK},js=JSON.stringify(o);
    if(js!==NET.last){NET.last=js;g.presence(o).catch(function(){})}}
  NET.nameT-=dt;if(NET.nameT<=0){NET.nameT=20;netNames()}
  var list=[],k;for(k in NET.others){var o2=NET.others[k];o2.d=Math.hypot(o2.x-P.x,o2.z-P.z);list.push(o2)}
  list.sort(function(a,b){return a.d-b.d});var full=LOW?8:20,e=1-Math.exp(-8*dt);
  list.forEach(function(o,i){o.x+=(o.tx-o.x)*e;o.z+=(o.tz-o.z)*e;o.y+=(o.ty-o.y)*e;o.r+=angd(o.tr,o.r)*e;
    var show=i<full&&o.d<50;
    if(show){if(!o.c||o.cf!==o.ch*10+o.fit){if(o.c)scene.remove(o.c.root);o.c=makeChar(o.ch===1,o.fit);o.c.sd=0;o.cf=o.ch*10+o.fit}
      o.c.root.visible=true;o.c.root.position.set(o.x,o.y,o.z);o.c.root.rotation.y=o.r;o.c.sd+=o.v*dt*3.4;o.c.st=(o.c.st||0)+(o.s-(o.c.st||0))*(1-Math.exp(-6*dt));animChar(o.c,dt,o.v,!!o.p)}
    else if(o.c)o.c.root.visible=false;
    o.tag.position.set(o.x,o.y+(o.s?1.25:1.68),o.z);o.tag.visible=o.d<35;
    if(o.bub){o.bub.userData.t-=dt;o.bub.visible=o.bub.userData.t>0&&o.d<30;o.bub.position.set(o.x,o.y+(o.s?1.85:2.28),o.z)}
    o.dot.position.set(o.x,o.y+1,o.z);o.dot.material.opacity=show?0:(o.d<140?.55:0)})}
$('fs').addEventListener('click',function(){var d=document.documentElement;try{if(document.fullscreenElement)document.exitFullscreen();else if(d.requestFullscreen)d.requestFullscreen().catch(function(){})}catch(e){}this.blur()});
/* your own name */
var myName='';try{myName=localStorage.getItem('pilgrimName')||''}catch(e){}
function cleanName(s){return String(s||'').replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,'').replace(/\s+/g,' ').trim().slice(0,12)}
myName=cleanName(myName);$('nm').value=myName;
var myTag=nameTag();myTag.userData.set(myName||'나');myTag.visible=false;
function setName(s){myName=cleanName(s);try{localStorage.setItem('pilgrimName',myName)}catch(e){}myTag.userData.set(myName||'나');NET.last=''}
function openRename(){$('nm2').value=myName;$('rn').classList.remove('hide');try{if(document.exitPointerLock)document.exitPointerLock()}catch(e){}keys={};try{$('nm2').focus()}catch(e){}setTimeout(function(){$('nm2').focus()},30)}
function closeRename(){$('rn').classList.add('hide')}

$('rnx').addEventListener('click',closeRename);
$('rn').addEventListener('submit',function(e){e.preventDefault();setName($('nm2').value);closeRename();toast(myName?myName+' 님':'이름을 지웠어요',myName?'이제 다른 순례자들에게 이 이름이 보입니다.':'다른 순례자들에게는 "순례자"로 보입니다.')});
$('nm').addEventListener('keydown',function(e){if(e.key==='Enter')$('go').click()});
/* ---------- talking: speech bubbles and a small log ---------- */
var CH={mi:0,m:'',open:false,logT:0};
function cleanMsg(s){return String(s||'').replace(/[\u0000-\u001f\u007f-\u009f­​-‏‪-‮⁠-⁯﻿]/g,'').replace(/\s+/g,' ').trim().slice(0,80)}
function bubble(){var c=document.createElement('canvas');c.width=512;c.height=192;var t=new THREE.CanvasTexture(c);
  var s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,fog:false}));s.scale.set(2.4,.9,1);s.visible=false;scene.add(s);
  s.userData.say=function(txt){var g=c.getContext('2d');g.clearRect(0,0,512,192);g.font='500 28px "Noto Sans KR",sans-serif';
    var lines=[],cur='';for(var i=0;i<txt.length;i++){var tt=cur+txt[i];if(cur&&g.measureText(tt).width>440){lines.push(cur);cur=txt[i]}else cur=tt}if(cur)lines.push(cur);
    if(lines.length>3){lines=lines.slice(0,3);lines[2]=lines[2].slice(0,-1)+'…'}
    var w=0;lines.forEach(function(l){w=Math.max(w,g.measureText(l).width)});w=Math.min(492,w+40);var h=lines.length*36+24,x=(512-w)/2,y=164-h;
    g.fillStyle='rgba(30,24,52,.86)';g.beginPath();if(g.roundRect)g.roundRect(x,y,w,h,18);else g.rect(x,y,w,h);g.fill();g.beginPath();g.moveTo(244,163);g.lineTo(268,163);g.lineTo(256,182);g.fill();
    g.fillStyle='#fff2dc';g.textAlign='center';g.textBaseline='middle';lines.forEach(function(l,k){g.fillText(l,256,y+30+k*36)});t.needsUpdate=true;s.userData.t=8;s.visible=true};
  return s}
function logMsg(name,txt,me){var box=$('clog'),d=document.createElement('div'),b=document.createElement('b');b.textContent=name;d.appendChild(b);d.appendChild(document.createTextNode(' '+txt));if(me)d.className='me';
  box.appendChild(d);while(box.children.length>30)box.removeChild(box.firstChild);box.scrollTop=box.scrollHeight;box.classList.remove('hide');box.style.opacity=1;CH.logT=8;CH.logAt=performance.now()}
var myBub=bubble();
function say(txt){txt=cleanMsg(txt);if(!txt)return;CH.mi++;CH.m=txt;myBub.userData.say(txt);chars[charK].wv=2.2;logMsg(myName||'나',txt,true);NET.last='';if(AU)AU.chime(PENTA[4]*2,.015,.8)}
function openChat(){CH.open=true;CH.idleAt=performance.now();$('chat').classList.remove('hide');try{if(document.exitPointerLock)document.exitPointerLock()}catch(e){}keys={};try{$('cin').focus()}catch(e){}}
function closeChat(){CH.open=false;$('chat').classList.add('hide');try{$('cin').blur()}catch(e){}}
$('chat').addEventListener('submit',function(e){e.preventDefault();say($('cin').value);$('cin').value='';closeChat()});
$('cin').addEventListener('keydown',function(e){CH.idleAt=performance.now();if(e.key==='Escape')closeChat()});
$('cin').addEventListener('input',function(){CH.idleAt=performance.now()});
document.querySelectorAll('#quick button').forEach(function(b){b.addEventListener('click',function(){say(b.textContent);closeChat()})});
$('talk').addEventListener('click',function(){if(CH.open)closeChat();else openChat();this.blur()});
netStart();

/* ---------- loop ---------- */
function resize(){var w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);if(composer){if(crt&&crt.depthTexture){crt.depthTexture.image.width=w*DPR;crt.depthTexture.image.height=h*DPR}composer.setPixelRatio(DPR);composer.setSize(w,h)}camera.aspect=w/h;camera.updateProjectionMatrix()}
addEventListener('resize',resize);resize();
var still=matchMedia('(prefers-reduced-motion:reduce)').matches,last=performance.now(),T=0,lastPrompt='',
    fp=flies.geometry.attributes.position,cfp=candleFl.material,mp=motes.geometry.attributes.position;
P.fy=groundY(P.x,P.z);charYaw=0;P.pitch=P.tpitch=-.15;
function frame(now){
  var dt=Math.min(.05,(now-last)/1000);last=now;T+=dt;if(!still)uT.value=T;
  var sn=Math.sin(P.yaw),cs=Math.cos(P.yaw);
  if(!started){if(!still)P.tyaw=Math.sin(T*.08)*.35}
  else{
    var f=0,s=0;
    if(keys.KeyW||keys.ArrowUp)f+=1;if(keys.KeyS||keys.ArrowDown)f-=1;if(keys.KeyD)s+=1;if(keys.KeyA)s-=1;
    f-=joy.y;s+=joy.x;var m=Math.hypot(f,s);if(m>1){f/=m;s/=m}
    if(m>.01&&stroll)setStroll(false);
    if(m>.01&&sitAt)stand();
    if(sitAt){P.vx=P.vz=0;P.x=sitAt.x;P.z=sitAt.z;if(keys.ArrowLeft)P.tyaw+=dt*1.9;if(keys.ArrowRight)P.tyaw-=dt*1.9}
    else if(stroll){
      if(keys.ArrowLeft)soff+=dt*1.6;if(keys.ArrowRight)soff-=dt*1.6;
      var q=at(su),tyaw;
      if(pauseT>0){pauseT-=dt;var ps=stations[pauseK];tyaw=Math.atan2(-(ps.x-P.x),-(ps.z-P.z));P.vx=P.vz=0;if(pauseT<=0&&!ps.v)visit(pauseK)}
      else if(approach){var ax=q.x-P.x,az=q.z-P.z,al=Math.hypot(ax,az);if(al<.4)approach=false;else{P.vx=ax/al*1.4;P.vz=az/al*1.4;P.x+=P.vx*dt;P.z+=P.vz*dt;pushOut()}tyaw=Math.atan2(-ax,-az)}
      else{var prev=su;su=(su+1.35*dt/LEN)%1;
        for(var k=0;k<14;k++)if(k!==lastK&&crossed(prev,su,stations[k].u)){pauseT=7;pauseK=k;lastK=k}
        q=at(su);var tg=curve.getTangentAt(su);P.x=q.x;P.z=q.z;P.vx=tg.x*1.35;P.vz=tg.z*1.35;tyaw=Math.atan2(-tg.x,-tg.z)}
      sy+=angd(tyaw,sy)*(1-Math.exp(-2.2*dt));P.tyaw=sy+soff;
    }else{
      if(keys.ArrowLeft)P.tyaw+=dt*1.9;if(keys.ArrowRight)P.tyaw-=dt*1.9;
      var sp=keys.ShiftLeft||keys.ShiftRight?5.6:2.8,wx=(-sn*f+cs*s)*sp,wz=(-cs*f-sn*s)*sp,kk=1-Math.exp(-(m>.01?9:12)*dt);
      P.vx+=(wx-P.vx)*kk;P.vz+=(wz-P.vz)*kk;
      var nx=P.x+P.vx*dt;if(okGround(nx,P.z))P.x=nx;else P.vx=0;
      var nz2=P.z+P.vz*dt;if(okGround(P.x,nz2))P.z=nz2;else P.vz=0;
      pushOut();
    }
  }
  var g=groundY(P.x,P.z);P.fy+=(g-P.fy)*(1-Math.exp(-12*dt));
  var speed=Math.hypot(P.vx,P.vz),e=1-Math.exp(-(still?60:20)*dt);
  P.yaw+=angd(P.tyaw,P.yaw)*e;P.pitch+=(P.tpitch-P.pitch)*e;
  stride+=speed*dt*3.4;
  var amp=still?0:Math.min(1,speed/3),bob=Math.sin(stride)*.028*amp,sway=Math.cos(stride*.5)*.014*amp;
  roll+=((still?0:-(P.vx*cs-P.vz*sn)*.005+sway*.25)-roll)*(1-Math.exp(-8*dt));
  var base=view===3?60:66,tf=base+(still?0:6*ss(3,5.6,speed));if(Math.abs(tf-fov)>.02){fov+=(tf-fov)*(1-Math.exp(-5*dt));camera.fov=fov;camera.updateProjectionMatrix()}
  /* the pilgrim: facing, praying, walking */
  var pray=false,face=null;prayT-=dt;
  if(stroll&&pauseT>0){pray=true;face=stations[pauseK]}
  else if(prayT>0&&prayAt){pray=true;face=prayAt}
  else if(started&&speed<.4&&!sitAt){for(var pk=0;pk<14;pk++){var ps2=stations[pk];if(!ps2.v&&ps2.dw>.3&&Math.hypot(ps2.x-P.x,ps2.z-P.z)<3.4){pray=true;face=ps2}}}
  if(sitAt)charYaw+=angd(sitAt.ry,charYaw)*(1-Math.exp(-10*dt));
  else if(started&&speed>.3&&!pray&&!(stroll&&approach&&speed<.3))charYaw+=angd(Math.atan2(P.vx,P.vz),charYaw)*(1-Math.exp(-10*dt));
  else if(face)charYaw+=angd(Math.atan2(face.x-P.x,face.z-P.z),charYaw)*(1-Math.exp(-6*dt));
  else if(!started)charYaw+=angd(P.yaw,charYaw)*(1-Math.exp(-3*dt));
  var chr=chars[charK];chr.st=(chr.st||0)+((sitAt?1:0)-(chr.st||0))*(1-Math.exp(-6*dt));var seatY=sitAt?sitAt.y+sitAt.h-.36:P.fy;chr.root.position.set(P.x,P.fy+chr.st*(seatY-P.fy),P.z);chr.root.rotation.y=charYaw;if(view===3)animChar(chr,dt,speed,pray);
  if(view===1){camera.position.set(P.x+cs*sway,P.fy+EYE+bob-chr.st*.72,P.z-sn*sway);camera.rotation.set(P.pitch,P.yaw,roll)}
  else{var cp=Math.cos(P.pitch),fx=-Math.sin(P.yaw)*cp,fy=Math.sin(P.pitch),fz=-Math.cos(P.yaw)*cp,tyy=P.fy+1.15-chr.st*.42,want=camDist;
    RO.set(P.x,tyy,P.z);RD.set(-fx,-fy,-fz);ray.set(RO,RD);ray.far=want+.3;var hits=ray.intersectObjects(camBlock,false);if(hits.length)want=Math.max(.7,hits[0].distance-.3);
    curDist+=(want-curDist)*(want<curDist?1-Math.exp(-25*dt):1-Math.exp(-3*dt));
    var cxx=P.x-fx*curDist,cyy=tyy-fy*curDist,czz=P.z-fz*curDist;cyy=Math.max(cyy,groundY(cxx,czz)+.3);
    camera.position.set(cxx,cyy,czz);camera.rotation.set(P.pitch,P.yaw,0)}
  uP.value.set(P.x,P.fy,P.z);

  if(started){
    /* stations: linger to pray */
    var nk=-1,nd=1e9;for(var j=0;j<14;j++){var st=stations[j],dd=Math.hypot(st.x-P.x,st.z-P.z);if(dd<nd){nd=dd;nk=j}}
    if(nd<3.4){if(card!==nk)showCard(nk);var cs_=stations[nk];if(!cs_.v){cs_.dw+=dt;if(cs_.dw>=2.8&&!(stroll&&pauseT>0))visit(nk)}$('barf').style.width=(cs_.v?100:Math.min(100,cs_.dw/2.8*100))+'%'}
    else{if(card!==-1)showCard(-1);stations.forEach(function(s2){if(!s2.v)s2.dw=0})}
    /* places */
    zones.forEach(function(z){var d=Math.hypot(z.x-P.x,z.z-P.z);if(d<z.r&&!z.in){z.in=true;if(!z.seen){z.seen=true;toast(z.n,z.d)}}else if(d>z.r*1.4)z.in=false});
    if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').style.opacity=0}
    target=findTarget();var lbl=target?target.label:'';
    if(lbl!==lastPrompt){lastPrompt=lbl;var pr=$('prompt'),ab=$('act');if(!lbl){pr.classList.add('hide');ab.classList.add('hide')}
      else if(touch){pr.classList.add('hide');ab.textContent=lbl;ab.classList.remove('hide')}
      else{pr.innerHTML='<kbd>E</kbd>';pr.appendChild(document.createTextNode(lbl));pr.classList.remove('hide');ab.classList.add('hide')}}
    if(AU){var inside=inChapel(P.x,P.z),dc=Math.hypot(P.x,P.z-5);AU.pad.gain.value+=((inside?.5:.12*ss(16,6,dc))-AU.pad.gain.value)*(1-Math.exp(-1.5*dt));
      AU.wind.gain.value=(inside?.012:.04)+.02*Math.sin(T*.23);AU.leaves.gain.value=inside?.001:.004+.003*Math.sin(T*.37)}
  }
  if(blowT>=0)blowTick(dt);
  /* bell swing */
  if(bellAmp>.002){bellAmp*=Math.exp(-.45*dt);bellPivot.rotation.z=Math.sin(T*3.2)*.38*bellAmp;bellPivot.rotation.x=Math.cos(T*2.1)*.08*bellAmp}
  /* candles flicker */
  cfp.size=.32+(still?0:.04*Math.sin(T*13)+.03*Math.sin(T*23.7));
  /* rising light at the end */
  if(moteOn){for(var mi=0;mi<MN;mi++){var md=moteD[mi];md.y+=md.v*dt;if(md.y>30){md.y=height(md.x,md.z)}mp.setXYZ(mi,md.x+Math.sin(T*.7+md.p)*.6,md.y,md.z+Math.cos(T*.6+md.p)*.6)}mp.needsUpdate=true}
  /* sky follows */
  sky.position.copy(camera.position);stars.position.copy(camera.position);stars.rotation.y=T*.002;
  keyL.target.position.set(Math.round(P.x),0,Math.round(P.z));keyL.position.copy(keyL.target.position).addScaledVector(keyDir,120);
  for(var fi=0;fi<FN;fi++){var b=fi*5,ph=flyBase[b+3],fq=flyBase[b+4];fp.setXYZ(fi,flyBase[b]+Math.sin(T*fq+ph)*1.3,height(flyBase[b],flyBase[b+2])*0+flyBase[b+1]+Math.sin(T*fq*1.7+ph*2)*.5+Math.max(0,height(flyBase[b],flyBase[b+2])),flyBase[b+2]+Math.cos(T*fq*.8+ph)*1.3)}
  fp.needsUpdate=true;
  myBub.userData.t=(myBub.userData.t||0)-dt;myBub.visible=view===3&&myBub.userData.t>0;myBub.position.set(P.x,chars[charK].root.position.y+(sitAt?1.85:2.28),P.z);
  if(CH.logT>0&&performance.now()-CH.logAt>8000){CH.logT=0;$('clog').style.opacity=0}
  if(CH.open&&performance.now()-(CH.idleAt||0)>8000)closeChat()
  myTag.visible=view===3&&!!myName;myTag.position.set(P.x,chars[charK].root.position.y+(sitAt?1.25:1.68),P.z);
  netTick(dt,speed,pray);
  if(composer)composer.render();else renderer.render(scene,camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
})();
