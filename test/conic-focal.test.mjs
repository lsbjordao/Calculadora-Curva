import test from 'node:test';
import assert from 'node:assert/strict';
import * as focal from '../src/conic-focal.js';
import {parseGeometryInput} from '../src/geometry.js';
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,`${a} ≠ ${b}`);
const model=text=>focal.focalConicForEquation({kind:'geometry',geometry:parseGeometryInput('conica: '+text)});

test('parábolas de qualquer orientação mantêm PF = PD e projeção perpendicular',()=>{
  for(const expr of ['y=x^2/4','x=-y^2/4','(x+y)^2=8*(y-x)','(y-3)^2=-8*(x+2)']){
    const m=model(expr);assert.equal(m.type,'parabola');
    for(const mouse of [{x:4,y:7},{x:-3,y:-2},{x:0,y:0}]){
      const t=focal.traceConicFocal(m,mouse);
      near(m.implicitF(t.point.x,t.point.y),0,1e-6);
      near(t.focalDistances[0],t.directrixDistances[0]);
      const {a,b,c}=m.directrices[0],d=t.feet[0];
      near(a*d.x+b*d.y+c,0);
      near((t.point.x-d.x)*b-(t.point.y-d.y)*a,0);
    }
  }
});
test('elipse mantém soma focal e ambas as relações com diretrizes',()=>{
  for(const expr of ['x^2/25+y^2/9=1','(x+y-2)^2/50+(y-x)^2/18=1']){
    const m=model(expr);assert.equal(m.type,'ellipse');
    for(const mouse of [{x:20,y:11},{x:-6,y:4},{x:0,y:0}]){
      const t=focal.traceConicFocal(m,mouse);
      near(m.implicitF(t.point.x,t.point.y),0);
      near(t.focalDistances[0]+t.focalDistances[1],10);
      for(let i=0;i<2;i++)near(t.focalDistances[i]/t.directrixDistances[i],.8);
    }
  }
});
test('hipérbole percorre os dois ramos e mantém diferença e razão focal',()=>{
  const m=model('x^2/9-y^2/16=1');
  for(const mouse of [{x:12,y:7},{x:-12,y:-7},{x:0,y:0}]){
    const t=focal.traceConicFocal(m,mouse);
    near(m.implicitF(t.point.x,t.point.y),0);
    near(Math.abs(t.focalDistances[0]-t.focalDistances[1]),6);
    for(let i=0;i<2;i++)near(t.focalDistances[i]/t.directrixDistances[i],5/3);
    if(mouse.x)assert.equal(Math.sign(t.point.x),Math.sign(mouse.x));
  }
});
test('circunferência conserva raio sem inventar diretriz finita',()=>{
  const m=model('(x-2)^2+(y+1)^2=9');
  for(const mouse of [{x:30,y:40},{x:2,y:-1}]){
    const t=focal.traceConicFocal(m,mouse);
    near(Math.hypot(t.point.x-2,t.point.y+1),3);
    assert.equal(t.directrixDistances.length,0);
    assert.match(focal.conicFocalRelations(m).join(' '),/PC = r/);
  }
});
test('P fica no ponto próximo ao mouse mesmo quando o ponteiro está longe da curva',()=>{
  const m=model('y=x^2/4');
  const t=focal.traceConicFocal(m,{x:8,y:2});
  near(t.point.x,4,1e-6);near(t.point.y,4,1e-6);
  const circle=focal.traceConicFocal(model('x^2+y^2=25'),{x:30,y:40});
  near(circle.point.x,3,1e-6);near(circle.point.y,4,1e-6);
});
test('detecta funções, implícitas e parâmetros; rejeita outras curvas e degeneradas',()=>{
  assert.equal(focal.focalConicForEquation({kind:'function',text:'f(x) = x^2+2*x'}).type,'parabola');
  assert.equal(focal.focalConicForEquation({kind:'function',text:'y=a*x^2',params:{a:-2}}).type,'parabola');
  assert.equal(focal.focalConicForEquation({kind:'implicit',text:'x*y=1'}).type,'hyperbola');
  for(const text of ['sin(x)','x^3','2*x','0'])assert.equal(focal.focalConicForEquation({kind:'function',text}),null);
  for(const text of ['x^2=4','x^2+y^2=-1','x^2-y^2=0'])assert.equal(model(text),null);
  assert.equal(focal.focalConicForEquation({kind:'function',text:'x^2',error:true}),null);
});

test('hipérboles rotacionadas e verticais respeitam as duas diretrizes',()=>{
  for(const expr of ['y^2/9-x^2/16=1','(x+y-2)^2/18-(y-x+4)^2/32=1']){
    const m=model(expr);
    for(const mouse of [{x:9,y:-7},{x:-4,y:6}]){
      const t=focal.traceConicFocal(m,mouse);
      near(m.implicitF(t.point.x,t.point.y),0,1e-6);
      near(Math.abs(t.focalDistances[0]-t.focalDistances[1]),6);
      for(let i=0;i<2;i++)near(t.focalDistances[i]/t.directrixDistances[i],5/3);
    }
  }
});

test('link compartilhado mantém a propriedade focal ativada ou desativada',async()=>{
  const {encodeSharedScene,decodeSharedScene}=await import('../src/share-scene.js');
  for(const showConicFocal of [true,false]){
    const state={equations:[{text:'y=x^2/4',showConicFocal}]};
    const result=decodeSharedScene(encodeSharedScene(state));
    assert.equal(result.equations[0].showConicFocal,showConicFocal);
  }
});

test('não confunde seno com zeros na amostragem com uma parábola',()=>{
  assert.equal(focal.focalConicForEquation({kind:'function',text:'x^2+sin(2*pi*x)'}),null);
  assert.equal(model('y=x^2+sin(2*pi*x)'),null);
});

test('funções nomeadas usam a mesma normalização da calculadora',()=>{
  for(const text of ['f(t)=t^2','f(X)=X^2','g(x)=sin(a)*x^2','y=x^(a+1)']){
    const m=focal.focalConicForEquation({kind:'function',text,params:{a:1}});
    assert.equal(m?.type,'parabola',text);
    const t=focal.traceConicFocal(m,{x:3,y:7});
    near(m.implicitF(t.point.x,t.point.y),0,1e-6);
  }
});
