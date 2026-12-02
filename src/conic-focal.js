"use strict";

import {parseGeometryInput} from './geometry.js';
import {parseEquationInput,normalizeInput,compile} from './parser.js';
import {parseExpr,toText} from './symbolic.js';
import {analysePlaneQuadratic} from './space3d/quadric-sections.js';

const supported=new Set(['circle','ellipse','parabola','hyperbola']);
const point=p=>({x:p[0],y:p[1]});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

function polynomialDegree(node,params){
  if(!node)return Infinity;
  if(['num','konst','param'].includes(node.t))return 0;
  if(node.t==='sym')return node.name==='z'?Infinity:1;
  if(node.t==='neg')return polynomialDegree(node.u,params);
  if(node.t==='call')return node.args.every(arg=>polynomialDegree(arg,params)===0)?0:Infinity;
  if(node.t!=='bin')return Infinity;
  const l=polynomialDegree(node.l,params),r=polynomialDegree(node.r,params);
  if(!Number.isFinite(l)||!Number.isFinite(r))return Infinity;
  if(node.op==='+'||node.op==='-')return Math.max(l,r);
  if(node.op==='*')return l+r;
  if(node.op==='/')return r===0?l:Infinity;
  if(node.op==='^'&&r===0){
    if(l===0)return 0;
    const exponent=compile(toText(node.r),params)?.(0);
    return Number.isInteger(exponent)&&exponent>=0?l*exponent:Infinity;
  }
  return Infinity;
}

// Build once per compilation, never by sampling the rendered contour.
export function focalConicForEquation(eq,ctx={}){
  if(!eq||eq.error)return null;
  let conic=eq.geometry?.conics?.[0];
  if(!conic){
    let relation=eq.text;
    if(eq.kind==='function'){
      const source=normalizeInput(String(eq.text||''));
      const parsed=parseEquationInput(source);
      if(!parsed.body||parsed.domainSrc||parsed.ineqOp)return null;
      relation='y=('+parsed.body.replace(/^y\s*=\s*/i,'')+')';
    }else if(eq.kind!=='implicit')return null;
    conic=parseGeometryInput('conica: '+relation,{...ctx,params:eq.params||{}})?.conics?.[0];
  }
  if(!conic?.coeffs)return null;
  // Sampling alone can alias oscillating functions to quadratics (for
  // example x² + sin(2πx) at integer and half-integer sample positions).
  // Confirm both sides are polynomials before using the sampled coefficients.
  if(!String(conic.source||'').split('=').every(side=>
    polynomialDegree(parseExpr(side,{multivariate:true}),eq.params||{})<=2))return null;
  const a=analysePlaneQuadratic(conic.coeffs);
  if(!supported.has(a.type))return null;
  const origin=point(a.center||a.vertex);
  const foci=a.type==='circle'?[]:a.foci.map(point);
  let axis;
  if(a.type==='circle')axis={x:1,y:0};
  else{
    const f=foci.at(-1),len=distance(f,origin);
    axis={x:(f.x-origin.x)/len,y:(f.y-origin.y)/len};
  }
  const normal={x:-axis.y,y:axis.x};
  const major=a.semiaxes?.major||a.semiaxes?.real;
  const minor=a.semiaxes?.minor||a.semiaxes?.conjugate;
  const eccentricity=a.type==='circle'?0:a.eccentricity;
  const directrices=[];
  const directrix=offset=>({a:axis.x,b:axis.y,
    c:-(axis.x*origin.x+axis.y*origin.y+offset)});
  if(a.type==='parabola')directrices.push(directrix(-a.focalLength));
  else if(a.type!=='circle')for(const sign of [-1,1])directrices.push(directrix(sign*major/eccentricity));
  return {type:a.type,origin,axis,normal,major,minor,focalLength:a.focalLength,
    eccentricity,foci,directrices,implicitF:conic.implicitF};
}

export function conicFocalRelations(m){
  if(!m)return [];
  switch(m.type){
    case 'parabola':return ['Parábola: PF = PD · d(P, F) = d(P, diretriz) · e = 1',
      'D é o pé da perpendicular de P à diretriz.'];
    case 'ellipse':return ['Elipse: PF₁ + PF₂ = 2a · c² = a² − b² · e = c/a < 1',
      'PF₁/PD₁ = PF₂/PD₂ = e · D₁ e D₂ são as projeções nas diretrizes.'];
    case 'hyperbola':return ['Hipérbole: |PF₁ − PF₂| = 2a · c² = a² + b² · e = c/a > 1',
      'PF₁/PD₁ = PF₂/PD₂ = e · D₁ e D₂ são as projeções nas diretrizes.'];
    case 'circle':return ['Circunferência: PC = r · (x − h)² + (y − k)² = r² · e = 0',
      'C é o centro; não há diretriz finita.'];
  }
}

// Coarse bracketing followed by golden-section minimization finds a nearby
// parameter. Every candidate is an EXACT point of the analytical conic.
function closestParameter(at,target,lo,hi){
  const score=t=>{const p=at(t);return (p.x-target.x)**2+(p.y-target.y)**2;};
  const n=96,step=(hi-lo)/n;
  let best=lo,value=score(lo);
  for(let i=1;i<=n;i++){
    const t=lo+i*step,s=score(t);
    if(s<value){best=t;value=s;}
  }
  let left=Math.max(lo,best-step),right=Math.min(hi,best+step);
  const ratio=(Math.sqrt(5)-1)/2;
  let u=right-ratio*(right-left),v=left+ratio*(right-left),fu=score(u),fv=score(v);
  for(let i=0;i<56;i++){
    if(fu<fv){right=v;v=u;fv=fu;u=right-ratio*(right-left);fu=score(u);}
    else{left=u;u=v;fu=fv;v=left+ratio*(right-left);fv=score(v);}
  }
  const t=(left+right)/2;
  return score(t)<value?t:best;
}

export function traceConicFocal(m,mouse){
  if(!m||![mouse?.x,mouse?.y].every(Number.isFinite))return null;
  const local=(u,v)=>({x:m.origin.x+m.axis.x*u+m.normal.x*v,
    y:m.origin.y+m.axis.y*u+m.normal.y*v});
  const R=distance(mouse,m.origin);
  let p;
  if(m.type==='circle'||m.type==='ellipse'){
    if(m.type==='circle'){
      const angle=R?Math.atan2(mouse.y-m.origin.y,mouse.x-m.origin.x):0;
      p=local(m.major*Math.cos(angle),m.major*Math.sin(angle));
    }else{
      const at=t=>local(m.major*Math.cos(t),m.minor*Math.sin(t));
      // The extra period keeps minima at ±π inside a refinement bracket.
      p=at(closestParameter(at,mouse,-2*Math.PI,2*Math.PI));
    }
  }else if(m.type==='parabola'){
    const at=t=>local(t*t/(4*m.focalLength),t);
    const bound=Math.max(2*R,m.focalLength,1e-6);
    p=at(closestParameter(at,mouse,-bound,bound));
  }else{
    const bound=Math.asinh((2*R+m.major)/m.minor);
    const candidates=[-1,1].map(sign=>{
      const at=t=>local(sign*m.major*Math.cosh(t),m.minor*Math.sinh(t));
      return at(closestParameter(at,mouse,-bound,bound));
    });
    p=distance(candidates[0],mouse)<=distance(candidates[1],mouse)?candidates[0]:candidates[1];
  }
  const feet=m.directrices.map(({a,b,c})=>{
    const offset=(a*p.x+b*p.y+c)/(a*a+b*b);
    return {x:p.x-a*offset,y:p.y-b*offset};
  });
  return {point:p,feet,focalDistances:m.foci.map(f=>distance(p,f)),
    directrixDistances:feet.map(d=>distance(p,d)),radius:distance(p,m.origin)};
}
