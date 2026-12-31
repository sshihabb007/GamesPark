/*
 * GamesPark Folio WebGL2 Atmospheric Shader Overlay Runtime
 * Offline, zero-dependency WebGL2 atmospheric effects module.
 *
 * Adapted from Game-Anything (folio-cinema/lens.mjs, effect-runtime.mjs,
 * folio-downpour, folio-neon-fog, folio-boreal, folio-abyssal, folio-obsidian,
 * folio-starforge, folio-tidepool, folio-cometfall).
 *
 * MIT License
 *
 * Copyright (c) 2026 Game-Anything contributors
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

const LENS_VERTEX_SHADER =
  '#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}';

const LENS_FRAGMENT_LIBRARY = `#version 300 es
precision highp float;
uniform vec2 size;
uniform vec4 control;
#define t control.x
#define mouse control.yz
#define k control.w
#define PI 3.141592654
out vec4 pixel;
mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float hash(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
 vec2 i=floor(p),w=fract(p);w=w*w*(3.-2.*w);
 return mix(mix(hash(i),hash(i+vec2(1,0)),w.x),mix(hash(i+vec2(0,1)),hash(i+1.),w.x),w.y);
}
float fb(vec2 p){
 float v=0.,a=.51;
 for(int i=0;i<6;i++){v+=a*noise(p);p=mat2(1.73,1.12,-1.12,1.73)*p+11.;a*=.51;}
 return v;
}
vec3 stars(vec2 uv,float scale){
 vec2 v=uv*scale,id=floor(v);
 float h=hash(id);
 vec2 f=fract(v)-.17-.66*vec2(hash(id+1.),hash(id+2.));
 float d=length(f),a=pow(h,40.);
 float blink=.74+.26*sin(6.*h+t*2.);
 return mix(vec3(.46,.72,1.),vec3(1.,.69,.41),hash(id+4.))*blink*a*(exp(-d*d*183.)*2.3+exp(-d*10.)*.35);
}
float sdBox(vec3 p,vec3 extent){vec3 d=abs(p)-extent;return length(max(d,0.))+min(max(d.x,max(d.y,d.z)),0.);}
float sdRing(vec3 p,float r,float w){return length(vec2(length(p.xz)-r,p.y))-w;}
vec3 film(vec2 uv);
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*size)/size.y;
 vec3 c=max(film(uv),vec3(0.));
 c*=1.18/(1.+.79*dot(uv,uv));
 c=pow(1.-exp(-c),vec3(.505));
 pixel=vec4(c+(hash(gl_FragCoord.xy)-.5)*.025,1.);
}
`;

export const FOLIO_EFFECTS = Object.freeze({
  downpour: Object.freeze({
    id: 'downpour',
    label: 'Downpour',
    description: 'Rain-streaked bokeh glass and warm highway reflections',
    defaultOpacity: 0.28,
    defaultBlendMode: 'screen',
    source: `vec2 drops(vec2 p,float s){
 p=p*s+vec2(0,.3*t);
 float j=hash(vec2(floor(p.x),2.));
 p.y+=j*15.+t*j*j*1.9;
 vec2 id=floor(p);float h=hash(id);vec2 a=fract(p)-.5;
 a.x+=.28*sin(h*43.+p.y*.9);
 a.y*=.8;
 float r=.035+.19*h*h;
 return a*(1.-smoothstep(.73,1.,length(a)/r));
}
vec3 road(vec2 v,float blur){
 vec3 c=vec3(.013,.03,.09)+vec3(.03,.14,.23)*exp(-length(v)*5.);
 for(int i=0;i<27;i++){
 float j=float(i),a=fract(j*.32+t*.115),m=hash(vec2(j));
 float x=(m-.5)*1.9,y=.04+.41*hash(vec2(3,j));
 if(i<12){x=(mod(j,2.)*.099+.11)*(a+.33)*sign(m-.5);y=-a*a*.37;}
 vec2 u=v-vec2(x,y);
 float r=.005+.025*m+.061*blur;
 vec3 col=i<12?vec3(2.,.084,.009):mix(vec3(.02,.88,1.),vec3(1.8,.74,.21),step(.51,m));
 c+=col*((1.-smoothstep(.76,1.,length(u)/r))*.8+exp(-length(u)/r*1.5)+.16*exp(-abs(u.x)*36.-abs(u.y)*4.));
 }
 return c;
}
vec3 film(vec2 uv){
 vec2 p=uv+mouse*.13;
 vec2 d=drops(p,6.)+.63*drops(p*vec2(1.,.57),21.)+.4*drops(p,42.);
 float f=length(d);
 return road(uv+mouse*.05-d*1.26,clamp(.62+fb(p*7.)*.6-k*.91-f*6.,0.,1.))*(1.-f*2.)+vec3(.64,.77,1.)*max(0.,-d.y*2.+d.x)*1.45;
}`,
  }),

  'neon-fog': Object.freeze({
    id: 'neon-fog',
    label: 'Neon Fog',
    description: 'Cyberpunk rain corridor with cyan and magenta reflections',
    defaultOpacity: 0.24,
    defaultBlendMode: 'screen',
    source: `vec3 film(vec2 uv){
 vec2 p=uv+mouse*.104;
 float y=p.y+.012;
 if(y<0.)p=vec2(p.x+.073*(noise(p*vec2(31,461)+t)-.5),-p.y*.86);
 vec3 c=vec3(.08,.006,.114)+vec3(.86,.13,.41)*exp(-length(p)*8.);
 float s=t*.76+k*4.;
 for(int i=16;i>=0;i--){
 float z=float(i)+1.8-fract(s);
 float base=.012/z,w=abs(p.x)*z;
 float id=float(i)+floor(s)+step(0.,p.x)*7.;
 float h=hash(vec2(id,4.))*2.8+.6;
 if(w>.82&&p.y>base&&p.y*z<h){
 vec2 a=vec2(w,p.y*z)*vec2(6.,9.);
 float f=hash(floor(a)+id);
 vec3 lamp=p.x<0.?vec3(.031,.65,1.2):vec3(1.5,.026,.31);
 c=vec3(.014,.006,.047)+lamp*step(.58,f)*step(.3,fract(a.x))*step(.62,fract(a.y))*.41;
 float e=abs(w-.89);
 c+=lamp*(exp(-e*23.)+.19*exp(-e*2.))*step(.07,hash(vec2(id,7.)));
 c+=lamp*exp(-abs(p.y*z-.37)*31.);
 c=mix(c,vec3(.37,.055,.31),z*.034);
 }
 }
 if(y<0.)c*=.18+.62*noise(uv*vec2(39,308)+t);
 return c;
}`,
  }),

  boreal: Object.freeze({
    id: 'boreal',
    label: 'Boreal',
    description: 'Northern lights over snow peaks and rippling polar lake',
    defaultOpacity: 0.26,
    defaultBlendMode: 'screen',
    source: `vec3 firmament(vec2 p){
 vec3 sky=mix(vec3(.1,.19,.32),vec3(.001,.004,.033),smoothstep(-.14,.39,p.y));
 sky+=stars(p,78.)+stars(p,196.)*.54;
 vec2 moon=p-vec2(.36,.21);
 sky+=vec3(.69,.82,1.)*(exp(-length(moon)*19.)*.42+1.4*(1.-smoothstep(.039,.041,length(moon))));
 for(int i=0;i<3;i++){
 float z=float(i),x=p.x+.11*z+t*.038;
 float v=noise(vec2(x*3.,z*7.+t*.23));
 float base=.04+.052*z+.18*v+.044*sin(x*11.+v*7.);
 float h=p.y-base;
 float line=pow(noise(vec2(x*198.,t*.3+z)),2.);
 float f=exp(-max(0.,h)*(10.-k*4.))*smoothstep(-.016,.009,h)*(.32+.68*line);
 sky+=mix(vec3(.01,1.1,.72),vec3(.46,.055,.84),smoothstep(.02,.23,h))*f*(.65+k);
 }
 for(int i=0;i<3;i++){
 float j=float(i),u=p.x*3.6+17.*j;
 float m=fb(vec2(u,.2))*.35-.19-.052*j+abs(p.x)*.119;
 float h=m-p.y;
 float frost=fb(vec2(p.x*13.+h*5.,p.y*7.));
 float snow=smoothstep(.61,.69,frost-h+.22);
 vec3 ice=mix(vec3(.006,.023,.065),vec3(.48,.66,.83),snow*.76);
 sky=mix(sky,ice*(1.-.39*j),smoothstep(-.001,.002,h));
 }
 return sky;
}
vec3 film(vec2 uv){
 uv+=mouse*.24;uv.y+=.05;
 if(uv.y>-.115)return firmament(uv);
 float d=-.115-uv.y;
 vec2 w=vec2(uv.x*19.,45./(.2+d)+t*.95);
 float n=noise(w)+noise(w*3.1)*.38;
 vec2 q=vec2(uv.x+(n-.6)*.052,-.115+d+(n-.7)*(.018+d*.16));
 return firmament(q)*vec3(.36,.63,.74)+vec3(.05,.12,.19)*n*n*d;
}`,
  }),

  abyssal: Object.freeze({
    id: 'abyssal',
    label: 'Abyssal',
    description: 'Underwater god-rays, Voronoi caustics, and rising bubbles',
    defaultOpacity: 0.28,
    defaultBlendMode: 'screen',
    source: `float cell(vec2 p){
 vec2 id=floor(p),f=fract(p);
 float a=4.,b=4.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
 vec2 h=vec2(i,j);
 vec2 u=h+.5+.41*sin(t*.78+6.28*vec2(hash(id+h),hash(id+h+7.)))-f;
 float d=dot(u,u);
 b=min(b,max(d,a));a=min(d,a);
 }
 return sqrt(b)-sqrt(a);
}
vec3 film(vec2 uv){
 vec2 p=uv+mouse*.17;
 vec2 sun=vec2(.19,.31+k*.51);
 vec2 s=p-sun;
 float r=length(s);
 float ca=atan(s.y,s.x);
 vec3 ocean=mix(vec3(.003,.018,.067),vec3(.026,.42,.61),smoothstep(-.45,.51,p.y));
 float shafts=pow(noise(vec2(ca*16.,.32*t))*.76+noise(vec2(ca*67.,t*.17))*.36,2.);
 ocean+=vec3(.23,.64,.79)*exp(-1.68*r)*shafts;
 ocean+=vec3(1.21,1.17,.96)*exp(-r*10.);
 vec2 q=p*vec2(3.,7.)/(.64-p.y+.51*k)+vec2(t*.16,0);
 float v=cell(q+vec2(fb(q*.53+t*.18)));
 ocean+=vec3(.16,.69,.81)*smoothstep(.011,.35,p.y)*exp(-v*16.);
 for(int i=0;i<4;i++){
 float j=float(i),scale=6.+j*3.;
 vec2 a=p*scale+vec2(.24*sin(t+j),-t*(.49+j*.33));
 vec2 id=floor(a);
 float h=hash(id);
 vec2 f=fract(a)-.5;
 float size=.04+.18*pow(h,9.);
 float b=length(f)/size;
 float rim=exp(-abs(b-1.)*14.);
 float spec=exp(-length(f/size-vec2(-.4,.62))*11.);
 ocean+=vec3(.48,.85,1.)*pow(h,16.)*(rim*(.45+f.y)+spec*4.);
 }
 return ocean*(1.-k*.61);
}`,
  }),

  obsidian: Object.freeze({
    id: 'obsidian',
    label: 'Obsidian',
    description: 'Magma crust fissures with glowing embers and heat haze',
    defaultOpacity: 0.24,
    defaultBlendMode: 'screen',
    source: `float crust(vec2 p){
 p+=.65*vec2(fb(p+t*.12),fb(p*2.3-t*.15));
 vec2 a=floor(p),f=fract(p);float m=4.,s=4.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
 vec2 d=vec2(i,j),v=d-f+.5+.4*sin(6.28*vec2(hash(a+d),hash(a+d+.5))+t*.3);
 float l=dot(v,v);s=min(s,max(m,l));m=min(m,l);
 }
 return sqrt(s)-sqrt(m);
}
vec3 film(vec2 uv){
 vec2 p=spin(.5)*(uv+mouse*.23)*5.+vec2(0,t*.29);
 float f=crust(p),g=fb(p*7.),d=f*.82+g*.13-.055-k*.074;
 float r=fb(p*26.+g);
 vec3 n=normalize(vec3(dFdx(r),dFdy(r),.075));
 vec3 c=vec3(.11,.09,.13)*r*max(0.,dot(n,normalize(vec3(.3,-1.,.4))));
 float e=exp(-max(0.,d)*24.);
 c+=vec3(4.,.51,.015)*e*e*(.4+g*2.)+vec3(.38,.012,.002)*sqrt(e);
 c+=vec3(1.,1.,.19)*smoothstep(.0,.115,.05-d)*r*3.;
 vec2 a=uv*28.-vec2(t*.7,t*5.);float h=hash(floor(a));
 return c+vec3(2.,.63,.09)*pow(h,9.)*exp(-length((fract(a)-.5)*vec2(11.,4.))*1.8);
}`,
  }),

  starforge: Object.freeze({
    id: 'starforge',
    label: 'Starforge',
    description: 'Volumetric deep-space nebula clouds and starfield',
    defaultOpacity: 0.3,
    defaultBlendMode: 'screen',
    source: `vec3 film(vec2 uv){
 vec3 d=normalize(vec3(uv,1.2));
 vec3 l=vec3(.0),tr=vec3(1);
 for(int i=0;i<24;i++){
 vec3 p=vec3(mouse*.27,1.31*k)+d*(.25+float(i)*.104);
 p.xy=spin(p.z*.5+t*.041)*p.xy;
 vec2 z=p.xy+vec2(p.z*.4,.13*p.z);
 float f=fb(3.4*z+fb(z*3.+t*.06));
 float r=length(p.xy-vec2(.22,-.07));
 float a=max(.0,f-.36)*exp(-abs(r-.41)*3.8);
 vec3 hue=mix(vec3(.13,.26,.81),vec3(1.,.32,.063),smoothstep(.23,.69,f+.14*sin(p.z*7.)));
 l+=tr*hue*a*a*5./(.14+r*r);
 tr*=exp(-a*vec3(1.3,1.65,1.86));
 }
 vec2 u=uv+mouse*.048;
 float r=length(u-vec2(.095,.013));
 return l+tr*(stars(u,78.)+stars(u,31.)+vec3(1.,.69,.32)*.005/(r*r+.00007))+stars(uv,18.);
}`,
  }),

  tidepool: Object.freeze({
    id: 'tidepool',
    label: 'Tidepool',
    description: 'Sunlit coastal sand ripples and dancing water caustics',
    defaultOpacity: 0.24,
    defaultBlendMode: 'screen',
    source: `float caustic(vec2 u){
 float l=3.;
 for(int i=0;i<5;i++){
 u=spin(.91)*u;
 u+=.64*cos(u.yx*2.+t*.8+float(i)*2.);
 l=min(l,abs(sin(u.x)+sin(u.y+t)));
 }
 return exp(-l*24.);
}
vec3 film(vec2 uv){
 vec2 z=uv-mouse*.58;
 vec2 u=spin(k*exp(-length(z)*2.)*5.)*z+mouse*.58;
 vec2 p=u*6.;
 float h=fb(p+t*.2);
 vec2 v=p+.073*sin(7.*p.yx+t)+h*.69;
 float r=sin(16.*v.y+3.*sin(v.x*2.)+fb(v*5.)*4.);
 vec3 sand=mix(vec3(.05,.21,.25),vec3(1.1,.67,.24),smoothstep(.2,.8,fb(v*.38)+uv.x*.34));
 sand*=.61+.33*r+.16*hash(floor(v*63.));
 vec3 c=sand+vec3(.32,.82,.86)*(.22*caustic(p+t*.11)+caustic(p*.74)*.54);
 return c+vec3(3.,1.67,.42)*pow(hash(floor(v*24.)),83.)*h;
}`,
  }),

  cometfall: Object.freeze({
    id: 'cometfall',
    label: 'Cometfall',
    description: 'Twilight meteor shower streaking across mountain ridges',
    defaultOpacity: 0.28,
    defaultBlendMode: 'screen',
    source: `vec3 film(vec2 uv){
 vec2 p=uv+mouse*.094;
 vec3 c=mix(vec3(.43,.142,.182),vec3(.014,.016,.093),smoothstep(-.26,.26,p.y));
 c+=stars(p,55.)*.68+stars(p,113.)*.72;
 vec2 v=spin(-.77)*p;
 c+=vec3(.138,.076,.21)*pow(fb(v*4.),2.)*exp(-abs(v.y-.12)*7.)*4.;
 for(int i=0;i<23;i++){
 float j=float(i),a=t*.43+j*.384,b=fract(a);
 vec2 h=vec2(hash(vec2(j,floor(a))),hash(vec2(floor(a),j)));
 vec2 u=spin(-.582)*(p-vec2(h.x*1.91-.82,h.y*.63)-vec2(-.914,-.61)*b);
 float f=sin(b*PI)*(i>5?k:1.);
 c+=vec3(.36,.68,1.)*f*(3.*exp(-length(u)*259.)+exp(-abs(u.y)*441.-abs(u.x)*7.)*step(0.,u.x));
 }
 for(int i=0;i<4;i++){
 float a=float(i);
 float y=-.14-.096*a+.116*fb(p.xx*3.1+3.*a)+.08*sin(p.x*6.+a);
 if(p.y<y)c=vec3(.093,.047,.109)*exp(-a*.87);
 }
 return c;
}`,
  }),
});

export const FOLIO_EFFECT_IDS = Object.freeze(Object.keys(FOLIO_EFFECTS));

export function createFolioLens(canvas, sourceOrId, opts = {}) {
  const entry = typeof sourceOrId === 'string' && FOLIO_EFFECTS[sourceOrId]
    ? FOLIO_EFFECTS[sourceOrId]
    : null;
  const fragmentSource = entry ? entry.source : sourceOrId;
  if (typeof fragmentSource !== 'string' || !fragmentSource.trim()) {
    throw new Error(`Unknown Folio shader source: ${String(sourceOrId)}`);
  }

  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: Boolean(opts.preserveDrawingBuffer),
    powerPreference: opts.powerPreference || 'default',
  });
  if (!gl) {
    throw new Error('WebGL2 required for Folio effect');
  }

  const program = gl.createProgram();
  if (!program) {
    throw new Error('Unable to allocate WebGL2 program');
  }

  function compile(type, src) {
    const sh = gl.createShader(type);
    if (!sh) throw new Error('Unable to allocate WebGL2 shader');
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh) || 'Shader compile error';
      gl.deleteShader(sh);
      throw new Error(log);
    }
    gl.attachShader(program, sh);
    gl.deleteShader(sh);
  }

  try {
    compile(gl.VERTEX_SHADER, LENS_VERTEX_SHADER);
    compile(gl.FRAGMENT_SHADER, LENS_FRAGMENT_LIBRARY + fragmentSource);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || 'Program link error');
    }
  } catch (err) {
    gl.deleteProgram(program);
    throw err;
  }

  const sizeLoc = gl.getUniformLocation(program, 'size');
  const controlLoc = gl.getUniformLocation(program, 'control');
  let elapsed = Number(opts.initialTime) || 0;
  let x = 0;
  let y = 0;
  let u = 0;
  let v = 0;
  let q = opts.initialAction ? 1 : 0;
  let active = Boolean(opts.initialAction);
  let released = false;

  return {
    draw(dt) {
      if (released || gl.isContextLost()) return;
      const step = Math.max(0, Math.min(0.12, Number(dt) || 0));
      const mix = 1 - Math.exp(-step * 3.5);
      elapsed += step;
      q += (Number(active) - q) * mix;
      x += (u - x) * mix;
      y += (v - y) * mix;
      gl.useProgram(program);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(sizeLoc, canvas.width, canvas.height);
      gl.uniform4f(controlLoc, elapsed, x, y, q);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    walk(nx, ny = 0.5) {
      u = Math.max(-0.5, Math.min(0.5, (Number(nx) || 0.5) - 0.5));
      v = Math.max(-0.5, Math.min(0.5, 0.5 - (Number(ny) || 0.5)));
    },
    action() {
      active = !active;
      return active;
    },
    setAction(next) {
      active = Boolean(next);
      return active;
    },
    dispose() {
      if (released) return;
      released = true;
      if (!gl.isContextLost()) {
        gl.deleteProgram(program);
      }
    },
    get state() {
      return { x, y, q, active, elapsed };
    },
  };
}

function readQualityTier() {
  if (typeof window !== 'undefined' && window.GamesParkGraphics) {
    try {
      const prof = window.GamesParkGraphics.getProfile();
      if (prof && typeof prof.tier === 'string') return prof.tier.toLowerCase();
    } catch {
      return 'high';
    }
  }
  return 'high';
}

function resolveTierBudget(tier, opts) {
  const normalized = String(tier || 'high').toLowerCase();
  if (normalized === 'eco') {
    return { enabled: false, fps: 0, maxEdge: 0, tier: 'eco' };
  }
  const highFps = Math.max(1, Math.min(60, Number(opts.fps) || 30));
  const highEdge = Math.max(120, Math.min(1600, Number(opts.maxEdge) || 720));
  if (normalized === 'medium' || normalized === 'med') {
    return {
      enabled: true,
      fps: Math.min(highFps, Math.max(1, Number(opts.medFps) || 18)),
      maxEdge: Math.min(highEdge, Math.max(120, Number(opts.medMaxEdge) || 420)),
      tier: 'medium',
    };
  }
  return {
    enabled: true,
    fps: highFps,
    maxEdge: highEdge,
    tier: normalized === 'ultra' ? 'ultra' : 'high',
  };
}

export function mountFolioEffect(container, id, opts = {}) {
  const entry = typeof id === 'string' ? FOLIO_EFFECTS[id] : null;
  const noopHandle = (error) => ({
    id: String(id || ''),
    canvas: null,
    supported: false,
    error: error || null,
    isEnabled: () => false,
    isActive: () => false,
    setEnabled() {},
    setOpacity() {},
    setPointer() {},
    setAction() { return false; },
    triggerAction() { return false; },
    refresh() {},
    dispose() {},
  });

  if (!entry) {
    const err = new Error(`Unknown Folio effect id: ${String(id)}`);
    opts.onUnavailable?.(err);
    return noopHandle(err);
  }

  if (typeof document === 'undefined' || typeof window === 'undefined') {
    const err = new Error('DOM environment required to mount Folio effect');
    opts.onUnavailable?.(err);
    return noopHandle(err);
  }

  const host = container || document.body;
  if (!host || typeof host.appendChild !== 'function') {
    const err = new Error('Valid container element required to mount Folio effect');
    opts.onUnavailable?.(err);
    return noopHandle(err);
  }

  const isViewportHost = host === document.body || host === document.documentElement;
  const position = opts.position || (isViewportHost ? 'fixed' : 'absolute');
  const zIndex = opts.zIndex !== undefined ? String(opts.zIndex) : '2';
  let opacity = opts.opacity !== undefined ? Number(opts.opacity) : entry.defaultOpacity;
  const blendMode = opts.blendMode !== undefined ? opts.blendMode : entry.defaultBlendMode;

  const canvas = document.createElement('canvas');
  canvas.dataset.gpFolioEffect = entry.id;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText =
    `position:${position};inset:0;width:100%;height:100%;pointer-events:none;` +
    `z-index:${zIndex};opacity:${opacity};` +
    (blendMode ? `mix-blend-mode:${blendMode};` : '');

  const reducedQuery =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : { matches: false, addEventListener() {}, removeEventListener() {} };

  const events = new AbortController();
  const listen = (target, type, fn, extra = {}) => {
    if (!target || typeof target.addEventListener !== 'function') return;
    target.addEventListener(type, fn, { signal: events.signal, ...extra });
  };

  let lens = null;
  let frameId = 0;
  let lastMs;
  let disposed = false;
  let contextLost = false;
  let unavailableError = null;
  let userEnabled = opts.enabled !== false;
  let budget = resolveTierBudget(readQualityTier(), opts);
  let unsubQuality = null;
  let resizeObserver = null;

  function isActive() {
    return !disposed && !contextLost && !unavailableError && userEnabled && budget.enabled;
  }

  function stopLoop() {
    if (frameId) {
      cancelAnimationFrame(frameId);
      frameId = 0;
    }
    lastMs = undefined;
  }

  function ensureLens() {
    if (lens || disposed || contextLost || unavailableError) return lens;
    try {
      lens = createFolioLens(canvas, entry.source, {
        preserveDrawingBuffer: opts.preserveDrawingBuffer,
        initialAction: opts.initialAction,
        initialTime: opts.initialTime,
      });
    } catch (err) {
      unavailableError = err;
      canvas.style.display = 'none';
      opts.onUnavailable?.(err);
      return null;
    }
    return lens;
  }

  function measureHost() {
    if (isViewportHost) {
      return {
        w: Math.max(1, window.innerWidth || 1),
        h: Math.max(1, window.innerHeight || 1),
      };
    }
    const cw = host.clientWidth || window.innerWidth || 1;
    const ch = host.clientHeight || window.innerHeight || 1;
    return { w: Math.max(1, cw), h: Math.max(1, ch) };
  }

  function renderFrame(ms) {
    if (!isActive() || document.hidden || !lens) {
      frameId = 0;
      return;
    }
    const minDelta = 1000 / budget.fps - 0.5;
    if (lastMs === undefined || ms - lastMs >= minDelta) {
      const dt = lastMs === undefined ? 0 : Math.min(0.12, (ms - lastMs) / 1000);
      lens.draw(dt);
      lastMs = ms;
    }
    if (!reducedQuery.matches) {
      frameId = requestAnimationFrame(renderFrame);
    } else {
      frameId = 0;
    }
  }

  function refresh() {
    stopLoop();
    if (disposed) return;

    if (!isActive()) {
      canvas.style.display = 'none';
      return;
    }

    const activeLens = ensureLens();
    if (!activeLens) {
      canvas.style.display = 'none';
      return;
    }

    canvas.style.display = '';
    const { w, h } = measureHost();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = Math.min(dpr, budget.maxEdge / Math.max(1, w, h));
    const nextW = Math.max(1, Math.round(w * scale));
    const nextH = Math.max(1, Math.round(h * scale));
    if (canvas.width !== nextW || canvas.height !== nextH) {
      canvas.width = nextW;
      canvas.height = nextH;
    }

    if (!document.hidden) {
      renderFrame(performance.now());
    }
  }

  function applyTier(tier) {
    budget = resolveTierBudget(tier, opts);
    refresh();
  }

  function handleContextLost(e) {
    e.preventDefault();
    contextLost = true;
    stopLoop();
    if (lens) {
      lens.dispose();
      lens = null;
    }
    canvas.style.display = 'none';
  }

  function handleContextRestored() {
    if (disposed) return;
    contextLost = false;
    unavailableError = null;
    refresh();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    stopLoop();
    events.abort();
    if (typeof unsubQuality === 'function') {
      unsubQuality();
      unsubQuality = null;
    }
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    if (lens) {
      lens.dispose();
      lens = null;
    }
    canvas.remove();
  }

  if (opts.insertFirst && host.firstChild) {
    host.insertBefore(canvas, host.firstChild);
  } else {
    host.appendChild(canvas);
  }

  listen(window, 'resize', refresh, { passive: true });
  listen(document, 'visibilitychange', refresh, { passive: true });
  listen(reducedQuery, 'change', refresh, { passive: true });
  listen(canvas, 'webglcontextlost', handleContextLost, { passive: false });
  listen(canvas, 'webglcontextrestored', handleContextRestored, { passive: true });
  listen(window, 'pagehide', (e) => {
    if (!e.persisted) dispose();
  }, { passive: true });

  if (opts.interactive !== false) {
    listen(window, 'pointermove', (e) => {
      if (!lens || !isActive()) return;
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      lens.walk(e.clientX / w, e.clientY / h);
    }, { passive: true });
  }

  if (opts.pointerAction === true) {
    listen(window, 'pointerdown', () => {
      if (lens && isActive()) lens.action();
    }, { passive: true });
  }

  if (!isViewportHost && typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(() => refresh());
    resizeObserver.observe(host);
  }

  if (window.GamesParkGraphics && typeof window.GamesParkGraphics.onChange === 'function') {
    unsubQuality = window.GamesParkGraphics.onChange((profile) => {
      if (disposed) return;
      applyTier(profile && profile.tier ? profile.tier : readQualityTier());
    });
  }

  refresh();

  return {
    id: entry.id,
    canvas,
    get supported() {
      return !unavailableError;
    },
    get error() {
      return unavailableError;
    },
    isEnabled() {
      return userEnabled;
    },
    isActive,
    setEnabled(next) {
      userEnabled = Boolean(next);
      refresh();
    },
    setOpacity(next) {
      const clamped = Math.max(0, Math.min(1, Number(next)));
      if (!Number.isFinite(clamped)) return;
      opacity = clamped;
      canvas.style.opacity = String(opacity);
    },
    setPointer(nx, ny = 0.5) {
      if (lens) lens.walk(nx, ny);
    },
    setAction(next) {
      return lens ? lens.setAction(next) : false;
    },
    triggerAction() {
      return lens ? lens.action() : false;
    },
    refresh,
    dispose,
  };
}
