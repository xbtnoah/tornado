// Shared GLSL. Everything that spins (funnel, leaves, water, lines) uses the same axis() and rad(),
// so the pieces always agree about where the tornado is.
export const H = 36;
export const common = /* glsl */`
precision highp float;
uniform float uT,uS,uR,uW,uFlash,uSpin;
uniform vec2 uP,uV;
uniform vec3 uSun,uAmb,uL,uFog,uFlashPos;
const float H=${H}.;
const vec3 WIRE=vec3(.16,.95,1.);
vec2 axis(float h){float k=h/H;return uP-uV*k*k*1.5+vec2(sin(uT*.7+h*.11),cos(uT*.53+h*.09))*k*2.4;}
float rad(float h){float k=clamp(h/H,0.,1.);return uR*(.5+k*1.15+5.4*k*k*k);}
float h11(float n){return fract(sin(n*127.1)*43758.5453);}
float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 light(vec3 n,vec3 p){
  vec3 d=uFlashPos-p;float l=length(d);
  float sh=1.-.55*smoothstep(uR*5.,uR*1.,length(p.xz-uP-vec2(uL.x,uL.z)*-5.));
  return uAmb*(.65+.35*n.y)+uSun*max(dot(n,uL),0.)*sh+vec3(.55,.75,1.)*uFlash*(.35+.65*max(dot(n,d/l),0.))*18./(8.+l);
}
vec3 fog(vec3 c,vec3 p){float d=length(p-cameraPosition);return mix(c,uFog*(1.+uFlash*.35),1.-exp(-pow(d*.0098,1.7)));}
`;
