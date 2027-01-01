(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var e=class{device;pipe;sampler;constructor(e,t){this.device=e;let n=e.createShaderModule({code:`
@group(0) @binding(0) var small: texture_2d<f32>;
@group(0) @binding(1) var linear: sampler;
struct V { @builtin(position) at: vec4f, @location(0) uv: vec2f }
@vertex fn vs(@builtin(vertex_index) i: u32) -> V {
  let p = vec2f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0);
  return V(vec4f(p, 0.0, 1.0), vec2f(0.5 + 0.5 * p.x, 0.5 - 0.5 * p.y));
}
@fragment fn fs(v: V) -> @location(0) vec4f { return vec4f(textureSampleLevel(small, linear, v.uv, 0.0).rgb, 1.0); }`});this.pipe=e.createRenderPipeline({layout:`auto`,vertex:{module:n},fragment:{module:n,targets:[{format:t}]}}),this.sampler=e.createSampler({magFilter:`linear`,minFilter:`linear`})}stretch(e,t,n,r){let i=e.beginRenderPass({colorAttachments:[{view:n,loadOp:`clear`,storeOp:`store`}],timestampWrites:r});i.setPipeline(this.pipe),i.setBindGroup(0,this.device.createBindGroup({layout:this.pipe.getBindGroupLayout(0),entries:[{binding:0,resource:t},{binding:1,resource:this.sampler}]})),i.draw(3),i.end()}};function t(e,t){let n=[];for(let r=0;r<4;r++)for(let i=0;i<4;i++)n.push(e[i]*t[r*4]+e[4+i]*t[r*4+1]+e[8+i]*t[r*4+2]+e[12+i]*t[r*4+3]);return n}var n=.1;function r(e,r,i,a,o){let[s,c,l,u]=[Math.sin(r),Math.cos(r),Math.sin(i),Math.cos(i)],[d,f,p]=[[c,0,s],[-s*l,u,c*l],[-s*u,-l,c*u]],m=1/Math.tan(a/2),[h,g]=[500/-499.9,n*500/-499.9],_=t=>-(t[0]*e[0]+t[1]*e[1]+t[2]*e[2]),v=[d[0],f[0],p[0],0,d[1],f[1],p[1],0,d[2],f[2],p[2],0,_(d),_(f),_(p),1],y=[...d,0,...f,0,...p,0,...e,1];return{eye:e,viewProj:t([m/o,0,0,0,0,m,0,0,0,0,h,-1,0,0,g,0],v),back:t(y,[o/m,0,0,0,0,1/m,0,0,0,0,0,1/g,0,0,-1,h/g])}}var i=class{device;ms=new Map;names=[];set;told=null;free=[];since={};constructor(e){this.device=e,this.set=e.features.has(`timestamp-query`)?e.createQuerySet({type:`timestamp`,count:32}):null,this.set&&(this.told=e.createBuffer({size:256,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}))}clear(){this.ms.clear(),this.since={}}of(e){if(!this.set||this.names.length===16)return;let t=this.names.push(e)*2-2;return{querySet:this.set,beginningOfPassWriteIndex:t,endOfPassWriteIndex:t+1}}submit(e){let{names:t,since:n}=this;this.names=[];let{set:r,told:i,device:a}=this;if(!r||!i||!t.length)return a.queue.submit([e.finish()]);let o=this.free.pop()??a.createBuffer({size:256,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});e.resolveQuerySet(r,0,t.length*2,i,0),e.copyBufferToBuffer(i,0,o,0,256),a.queue.submit([e.finish()]),o.mapAsync(GPUMapMode.READ).then(()=>{let e=new BigUint64Array(o.getMappedRange()),r=new Map;if(t.forEach((t,n)=>r.set(t,(r.get(t)??0)+Number(e[n*2+1]-e[n*2])/1e6)),o.unmap(),this.free.push(o),n===this.since)for(let[e,t]of r)t>=0&&t<500&&this.ms.set(e,this.ms.has(e)?this.ms.get(e)*.95+t*.05:t)},()=>void 0)}},a={.67:[-.3845,.5152,1.8978,.3906,1.5396,-.7942,-.0198,-.0064,1.056,.5784,.3191,.6281,-.6538,.3303,.6158,.1957,-.8122,-1.1025,.6487,-.9782,.4572,.6821,.2168,.6277,-.2715,1.5042,-.0917,-.2557,-1.107,.0886,.1976,.221,.6092,-.0338,.3024,-.0157,.5196,.1711,.1661,-.076,2.5463,.9067,.8234,2.2963,.0799,-1.0572,.9468,.9266,-.5797,1.2116,-.2678,1.5114,-.3989,.8188,.9212,-.0071,.0394,.3106,.2003,-.1479,.2658,.1796,.3172,.1641],.59:[-.3845,.5152,1.8978,.3906,1.5396,-.7942,-.0198,-.0064,1.056,.5784,.3191,.6281,-.6538,.3303,.6158,.1957,-.8122,-1.1025,.6487,-.9782,.4572,.6821,.2168,.6277,-.2715,1.5042,-.0917,-.2557,-1.107,.0886,.1976,.221,.6092,-.0338,.3024,-.0157,.5196,.1711,.1661,-.076,2.5463,.9067,.8234,2.2963,.0799,-1.0572,.9468,.9266,-.5797,1.2116,-.2678,1.5114,-.3989,.8188,.9212,-.0071,.0394,.3106,.2003,-.1479,.2658,.1796,.3172,.1641],.5:[-.3845,.5152,1.8978,.3906,1.5396,-.7942,-.0198,-.0064,1.056,.5784,.3191,.6281,-.6538,.3303,.6158,.1957,-.8122,-1.1025,.6487,-.9782,.4572,.6821,.2168,.6277,-.2715,1.5042,-.0917,-.2557,-1.107,.0886,.1976,.221,.6092,-.0338,.3024,-.0157,.5196,.1711,.1661,-.076,2.5463,.9067,.8234,2.2963,.0799,-1.0572,.9468,.9266,-.5797,1.2116,-.2678,1.5114,-.3989,.8188,.9212,-.0071,.0394,.3106,.2003,-.1479,.2658,.1796,.3172,.1641]},o=e=>[e(0),e(1),e(2),e(3)];function s(e){let[t,n]=Object.entries(a).map(([e,t])=>[Number(e),t]).reduce((t,n)=>Math.abs(n[0]-e)<Math.abs(t[0]-e)?n:t),r=(e,t)=>n[e*8+t],i=(e,t)=>n[(4+e)*8+t],s=e=>o(t=>r(t,e)+r(t,1)+r(t,2));return{asks:[o(e=>r(e,0)),o(e=>-r(e,1)),o(e=>-r(e,2)),o(e=>r(e,3)*.5/(t*t))],lean:{pace:o(e=>r(e,4)),missed:s(5),edge:s(6),face:s(7)},cells:[o(e=>i(e,0)),o(e=>i(e,1)),o(e=>i(e,2)),o(e=>i(e,3))],says:{pace:o(e=>i(e,4)),missed:o(e=>i(e,5)),edge:o(e=>i(e,6)),face:o(e=>i(e,7))}}}function c(e){let{asks:t,lean:n,cells:r,says:i}=s(e),a=(e,t)=>o(n=>e[n]-t[n]);return[...t,...r,n.pace,n.face,i.pace,i.face,a(n.missed,n.face),a(i.missed,i.face),a(n.edge,n.face),a(i.edge,i.face)].flat()}var l=`
fn paceOf(went: f32) -> f32 { return min(log2(1.0 + 8.0 * sqrt(went)) * 0.125, 1.0); }
fn leanOf(pace: f32) -> vec4f { return fma(vec4f(pace), u.net[8], u.net[9]); }
fn saysOf(pace: f32) -> vec4f { return fma(vec4f(pace), u.net[10], u.net[11]); }
fn learned(asks: vec4f, lean: vec4f, says: vec4f) -> vec4f {
  let c = saturate(fma(vec4f(asks.w), u.net[3], fma(vec4f(asks.z), u.net[2], fma(vec4f(asks.y), u.net[1], fma(vec4f(asks.x), u.net[0], lean)))));
  return fma(vec4f(c.w), u.net[7], fma(vec4f(c.z), u.net[6], fma(vec4f(c.y), u.net[5], fma(vec4f(c.x), u.net[4], says))));
}
`,u={part:.02,plain:.015,rich:.055,stays:.85},d=[16,176],f=[8,160],p=[``,`turn`,`ends`,`rich`,`edge`,`second`,`run`,`mover`,`young`,`thin`],m=e=>`${p.indexOf(e)<<12}u`,h=(e=!1,t=!0,n=!0)=>`
${K}
struct Args { corners: u32, squares: atomic<u32>, first: u32, base: u32 }
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var depth: texture_depth_2d;
@group(0) @binding(2) var known: texture_2d<u32>;
@group(0) @binding(3) var nearest: sampler;
@group(0) @binding(4) var before: texture_depth_2d;
@group(0) @binding(5) var told: texture_2d_array<u32>;
@group(0) @binding(6) var last: texture_2d<u32>;
@group(0) @binding(7) var<storage, read_write> args: Args;
@group(0) @binding(8) var<storage, read_write> list: array<u32>;
@group(0) @binding(9) var laid: texture_storage_2d<r32float, write>;
@group(0) @binding(10) var chosen: texture_storage_2d<r32uint, write>;
@group(0) @binding(11) var past: texture_2d<f32>;
@group(0) @binding(12) var kept: texture_storage_2d<r32uint, write>;
fn over(z: f32) -> f32 { return fma(z, u.over.x, u.over.y); }
fn deep(over: f32) -> f32 { return (over - u.over.y) / u.over.x; }
fn within(at: vec2f) -> vec2i { return vec2i(clamp(at, vec2f(0.0), vec2f(0.99999)) * u.size); }
fn least(v: vec4f) -> f32 { return min(min(v.x, v.y), min(v.z, v.w)); }
fn most(v: vec4f) -> f32 { return max(max(v.x, v.y), max(v.z, v.w)); }
/** Where a point of this picture (0 to 1, rows from the top) lay in the last one but for its depth's part, and with it. */
fn placed(uv: vec2f) -> vec3f { return fma(u.last[0], vec3f(fma(uv.x, 2.0, -1.0)), fma(u.last[1], vec3f(fma(uv.y, -2.0, 1.0)), u.last[3])); }
fn sunk(still: vec3f, z: f32) -> vec3f { return fma(u.last[2], vec3f(z), still); }

/** What was written down a frame ago of the squares that this one lay over, its middle at so and so (0 to 1 of the picture). */
struct Under {
  /** One over how far off the nearest and the farthest in them were, and by how much their depth leaves its plane, at most. */
  near: f32,
  far: f32,
  bent: f32,
  /** Of the one it lay over most: how much its pixels have been found to differ (0 to 1), and how many frames in a row it has rested. */
  peak: f32,
  run: u32,
  /** Whether some of it was too young to go on from, by its own pixels' word (\`STIRRED\`). */
  young: bool,
  /** Whether something thin stood before what was behind it. */
  thin: bool,
}
fn under(at: vec2f) -> Under {
  let c = at * u.small * ${G(1/8)};
  let place = c / vec2f(textureDimensions(told));
  let t = textureGather(0, told, nearest, place, ${y.tells}u);
  let y = textureGather(0, told, nearest, place, ${y.young}u);
  let r = textureGather(0, last, nearest, place);
  // (One that it only touches by a pixel doesn't count.)
  let share = fract(c - 0.5);
  let on = vec4<bool>(share.x < 0.875 && share.y > 0.125, share.x > 0.125 && share.y > 0.125, share.x > 0.125 && share.y < 0.875, share.x < 0.875 && share.y < 0.875);
  let near = most(select(vec4f(0.0), vec4f((t >> vec4u(16u)) & vec4u(255u)), on));
  let far = least(select(vec4f(255.0), vec4f(t >> vec4u(24u)), on));
  let bent = most(select(vec4f(0.0), vec4f((t >> vec4u(8u)) & vec4u(255u)), on));
  // (What goes along with a square is that of the one it lay over most, or it would spread by a square a frame.)
  let most4 = vec4<bool>(share.x < 0.5 && share.y >= 0.5, share.x >= 0.5 && share.y >= 0.5, share.x >= 0.5 && share.y < 0.5, share.x < 0.5 && share.y < 0.5);
  let peak = most(select(vec4f(0.0), vec4f((r >> vec4u(2u)) & vec4u(1023u)), most4));
  let runs = select(vec4u(0u), r & vec4u(3u), most4);
  return Under(exp2(fma(near, ${G(1/d[0])}, ${G(-d[1]/d[0])})), exp2(fma(far, ${G(1/d[0])}, ${G(-d[1]/d[0])})), exp2(fma(bent, ${G(1/f[0])}, ${G(-f[1]/f[0])})),
    peak * ${(1/1023).toFixed(9)}, max(max(runs.x, runs.y), max(runs.z, runs.w)), any(on & (y != vec4u(0u))), any(on & ((t & vec4u(1u)) != vec4u(0u))));
}

/** How much the pixels round there differ: one of the four by fours that lie in a line of the cache, another of nine every frame. */
fn found(at: vec2f) -> f32 {
  let turn = u32(u.frame) % 9u;
  let row = (turn * 11u) >> 5u;
  let own = (floor(clamp(at, vec2f(0.0), vec2f(0.99999)) * u.size * 0.25) + vec2f(f32(turn - 3u * row), f32(row)) - 1.0) * 4.0;
  let a = textureGather(1, past, nearest, (own + 1.0) * u.texel);
  let b = textureGather(1, past, nearest, (own + vec2f(3.0, 1.0)) * u.texel);
  let c = textureGather(1, past, nearest, (own + vec2f(1.0, 3.0)) * u.texel);
  let d = textureGather(1, past, nearest, (own + 3.0) * u.texel);
  return 0.25 * (most(a) - least(a) + most(b) - least(b) + most(c) - least(c) + most(d) - least(d));
}

struct Answer {
  /** 0: it is drawn; 1: it rests; 2: and something may stand in it that the first depth doesn't know. */
  how: u32,
  /** What goes along with it: how many frames in a row it has rested then (bits 0, 1), and how much its pixels have been found to differ
   * (2 to 11). And for whoever wants to know what had it drawn (12 to 15: \`WHY\`). */
  keeps: u32,
}
fn asked(square: vec2u) -> Answer {
  // One place of it stands for all, beside its middle: four pixels that lie in one line of the cache.
  let c = vec2f(square * 8u) + ${G(3)};
  let q = textureGather(depth, nearest, c * u.perSmall);
  let front = least(q);
  // (Sky is all but free to draw, and a pixel of it drawn costs the large picture less than one that goes on.)
  if (front < ${G(V)}) { return Answer(0u, 0u); }
  let uv = (c + u.jitter) * u.perSmall;
  let still = placed(uv);
  let middle = u.perSmall;
  var was = sunk(still, front);
  // (Chrome has shaders built to the letter on Windows: a quotient costs a UHD 630 seven products, and none is made one that isn't.)
  var part = 1.0 / was.z;
  var at = was.xy * part;
  // How many pixels two things here part by, for so much between one over how far off the one is and the other (squared).
  let eye = u.eye.xy - at * u.size * u.eye.z;
  let eyes = dot(eye, eye);
  let here = over(front);
  // (What was written down comes in steps of a twentieth.)
  let near = fma(here, ${G(z.sameNear)}, ${G(1.05+z.sameWithin)});
  // The nearest there can be in the squares it lay over, if this goes on as it leans here.
  let leans = (abs(q.y - q.x + q.z - q.w) + abs(q.x - q.w + q.y - q.z)) * -u.over.x * ${G(6)};
  var mine = here * part;
  var a = under(at + middle);
  var how = 1u;
  if (a.near > (here + min(leans, 0.5 * here)) * part * near) {
    // Something nearer stood there than the first depth has here: one of its edges beside this place, or something that isn't in it.
    how = 2u;
    if ((a.near - mine) * (a.near - mine) * eyes > ${G(u.part)}) {
      // And it parts from what is behind. All of it must be of that thing, then, where that was (as far off as it is, or nearly).
      let there = a.near * was.z;
      was = sunk(still, deep(there));
      part = 1.0 / was.z;
      at = was.xy * part;
      mine = there * part;
      a = under(at + middle);
      if (a.near > mine * 1.35 || a.far * 1.35 < mine) { how = 0u; }
    }
  } else if (front == 1.0) { return Answer(0u, 0u); }
  let peak = max(found(at + middle), a.peak * ${G(u.stays)});
  let keeps = u32(min(peak, 1.0) * 1023.0 + 0.5) << 2u;
  // Whose turn it is: of two by two squares one a frame, and the one across from it two frames later.
  let turn = (((square.x + square.y) & 1u) + 2u * (square.y & 1u) + u32(u.frame)) & 3u;
  if (turn == 0u) { return Answer(0u, keeps | ${m(`turn`)}); }
  if (how == 0u) { return Answer(0u, keeps | ${m(`ends`)}); }
  let gone = (at - uv) * u.size;
  let went = dot(gone, gone);
  let stands = went < ${G(z.stands)};
  let shows = peak${e?` * exp2(log2(1.0 + exp2(log2(1.1025 * went + 1e-6) * 1.55)) * -0.35)`:``};
  let easy = stands || shows < ${G(u.plain)};
  if (shows >= ${G(u.rich)}) { return Answer(0u, keeps | ${m(`rich`)}); }
  if (a.bent * a.bent * eyes > ${G(u.part)}) { return Answer(0u, keeps | ${m(`edge`)}); }
${n?`  // (A pole that every fourth frame knows nothing of thins out and breaks where a square ends.)
  if (a.thin) { return Answer(0u, keeps | ${m(`thin`)}); }
`:``}  if (turn == 2u && !easy) { return Answer(0u, keeps | ${m(`second`)}); }
  if (a.run >= select(${z.runs}u, ${z.runsStill}u, easy)) { return Answer(0u, keeps | ${m(`run`)}); }
  // Something moved by itself here or in one of the squares round it, a frame ago?
  let one = 1.0 / vec2f(textureDimensions(told));
  let own = (vec2f(square) + 0.5) * one;
  let round = textureGather(0, told, nearest, own - 0.5 * one, ${y.moved}u) | textureGather(0, told, nearest, own + 0.5 * one, ${y.moved}u) | textureGather(0, told, nearest, own + vec2f(0.5, -0.5) * one, ${y.moved}u) | textureGather(0, told, nearest, own + vec2f(-0.5, 0.5) * one, ${y.moved}u);
  if ((round.x | round.y | round.z | round.w) != 0u) { return Answer(0u, keeps | ${m(`mover`)}); }
  // Does the history hold there: with some frames behind it, inside the picture, and nothing that moved by itself? (All of it: what a soldier
  // has just left is a strip of a square, and one place of it says nothing of that. At one place even so: a square that rested marks nothing.)
${t?`  if (a.young) { return Answer(0u, keeps | ${m(`young`)}); }
`:``}  let bits = textureLoad(known, within(at), 0).r;
  if (was.z <= 0.0 || any(at != clamp(at, vec2f(0.0), vec2f(1.0))) || (bits & 15u) < ${z.trusted}u || bits >= 0x8000u) { return Answer(0u, keeps | ${m(`young`)}); }
  return Answer(how, keeps | min(a.run + 1u, 3u));
}

/** The depth of what shows at a pixel: of the still world's (\`z\`), or of what stood before that in the last picture. */
fn standing(p: vec2i, z: f32) -> f32 {
  let still = placed((vec2f(p) + 0.5 + u.jitter) * u.perSmall);
  let was = sunk(still, z);
  let here = over(z);
  var there = over(textureLoad(before, within(was.xy / was.z), 0)) * was.z;
  if (there <= here * (1.0 + ${G(z.sameWithin)} + ${G(z.sameNear)} * here)) { return z; }
  // (Where it stood, as far off as it is: once more. Past its edge what was found stays.)
  let at = sunk(still, deep(there));
  let again = over(textureLoad(before, within(at.xy / at.z), 0)) * at.z;
  if (abs(again - there) < 0.1 * there) { there = again; }
  return deep(there);
}

@compute @workgroup_size(16) fn rest(@builtin(global_invocation_id) id: vec3u) {
  let row = u32(ceil(u.small.x * ${G(1/8)}));
  if (id.x >= u32(u.squares)) { return; }
  let square = vec2u(id.x % row, id.x / row);
  var a = Answer(0u, 0u);
  if (u.keep > 0.0) { a = asked(square); }
  textureStore(chosen, vec2i(square), vec4u(a.how, 0u, 0u, 0u));
  textureStore(kept, vec2i(square), vec4u(a.keeps, 0u, 0u, 0u));
  if (a.how == 0u) { return; }
  list[atomicAdd(&args.squares, 1u)] = square.x | (square.y << 16u);
  // The depth of one that rests is laid aside: what isn't drawn is looked up by it.
  for (var i = 0; i < 16; i++) {
    let p = vec2i(square) * 8 + vec2i(i & 3, i >> 2u) * 2;
    var z = textureGather(depth, nearest, (vec2f(p) + 1.0) * u.perSmall);
    if (a.how == 2u) { z = vec4f(standing(p + vec2i(0, 1), z.x), standing(p + 1, z.y), standing(p + vec2i(1, 0), z.z), standing(p, z.w)); }
    textureStore(laid, p + vec2i(0, 1), vec4f(z.x));
    textureStore(laid, p + 1, vec4f(z.y));
    textureStore(laid, p + vec2i(1, 0), vec4f(z.z));
    textureStore(laid, p, vec4f(z.w));
  }
}
`,g=class{device;step;nearest;squares=0;answer=null;kept=[];at=0;constructor(e,t,n,r){this.device=e,this.step=new R(e,h(t,n,r),`rest`,[j,F,P,I,F,_e,P,M,M,L(`r32float`),L(`r32uint`),N,L(`r32uint`)]),this.nearest=e.createSampler()}resize(e,t){this.dispose(),this.squares=e*t;let n=()=>{let n=this.device.createTexture({size:[e,t],format:`r32uint`,usage:GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.TEXTURE_BINDING});return{texture:n,view:n.createView()}};this.answer=n(),this.kept=[n(),n()],this.step.forget()}get chosen(){return this.answer.view}choose(e,t,n){this.at=1-this.at,this.step.run(e,[t.numbers,t.depth,t.known,this.nearest,t.before,n,this.kept[1-this.at].view,t.args,t.list,t.laid,this.chosen,t.past,this.kept[this.at].view],Math.ceil(this.squares/16))}dispose(){for(let e of[this.answer,...this.kept])e?.texture.destroy();this.answer=null,this.kept=[]}},_=[`face`,`bumpy`,`edge`,`on`,`onBumpy`,`onEdge`,`sky`,`gun`,`rest`],v=6,y={tells:0,moved:1,young:2},b=.02,x=(e,t)=>t.learned&&(e===`face`||e===`bumpy`||e===`edge`),S={bumpy:`depth`,edge:`depth`,onBumpy:`laid`,onEdge:`laid`},C=e=>e===`face`||e===`bumpy`||e===`edge`,w=(e,t)=>`${K}@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var color: texture_2d<f32>;
${S[e]===`depth`?`@group(0) @binding(2) var depth: texture_depth_2d;
`:S[e]?`@group(0) @binding(8) var laid: texture_2d<f32>;
`:``}${C(e)?`@group(0) @binding(3) var mv: texture_2d<f32>;
@group(0) @binding(11) var stirred: texture_storage_2d_array<r32uint, write>;
`:``}@group(0) @binding(4) var past: texture_2d<f32>;
@group(0) @binding(5) var known: texture_2d<u32>;
@group(0) @binding(6) var nearest: sampler;
@group(0) @binding(7) var linear: sampler;
@group(0) @binding(10) var<storage, read> tiles: array<u32>;
${T()}${x(e,t)?l:``}
struct V {
  @builtin(position) at: vec4f,
  /** Where it lies in the small picture (px of that, less how far aside this frame's samples fell). */
  @location(5) px: vec2f,
  /** What the noise goes by there: straight across the picture, so the corners' own. */
  @location(8) grain: f32,
  /** The first and the last of the samples' corners there are to ask round. */
  @location(6) @interpolate(flat) rim: vec4f,
${S[e]?`  /** Where it was but for its depth's part (guss.ts). */
  @location(0) was: vec3f,
`:`  /** Where it was (0 to 1). */
  @location(0) uv: vec2f,
  /** One over how far off it is, and was; and how far off it is (all but straight across a square: RUNS_OFF). */
  @location(1) near: vec3f,
`}  /** The middle of the first sample there is to ask for the square's pixels, and all but the end of the last. */
  @location(2) @interpolate(flat) room: vec4f,
  /** How far it moves (px a frame, squared); 1 in a still picture, 0 in one that moves; the most the history counts; by how much less for its haste. */
  @location(3) @interpolate(flat) pace: vec4f,
${x(e,t)&&e!==`edge`?`  /** What was learned goes by how fast the picture moves, too: the cells' part of that, on a face, and the answer's (gussNet.ts). */
  @location(4) @interpolate(flat) lean: vec4f,
  @location(9) @interpolate(flat) says: vec4f,
`:``}${C(e)?`  /** Which square it is. */
  @location(7) @interpolate(flat) square: u32,
`:``}}
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) k: u32) -> V {
  let t = (${_.indexOf(e)}u * u32(u.squares) + k) * ${v}u;
  let square = vec2u(tiles[t] & 0xffffu, tiles[t] >> 16u);
  let c = vec2u(i & 1u, i >> 1u);
  let e = sides(square, tiles[t + 1u]);
  let p = select(e.xy, e.zw, c == vec2u(1u));
  let z = bitcast<f32>(tiles[t + 2u + c.x + 2u * c.y]);
  var o: V;
  o.at = vec4f(p.x * u.texel.x * 2.0 - 1.0, 1.0 - p.y * u.texel.y * 2.0, z, 1.0);
${S[e]?`  o.was = u.last * vec4f(o.at.xy, 0.0, 1.0);`:`  let was = u.last * vec4f(o.at.xy, z, 1.0);
  o.uv = was.xy / was.z;
  let over = z * u.over.x + u.over.y;
  o.near = vec3f(over, over / was.z, 1.0 / over);`}
  let own = vec2f(square * 8u);
  let beside = (vec4u(tiles[t + 1u]) >> vec4u(0u, 1u, 2u, 3u)) & vec4u(1u);
  o.rim = vec4f(max(own - vec2f(beside.xy), vec2f(0.0)) + 1.0, min(own + ${G(7)} + vec2f(beside.zw), u.small - 1.0));
  o.room = o.rim + vec4f(-0.5, -0.5, 0.4999, 0.4999);
  o.px = p * u.step - u.jitter;
  o.grain = dot(o.px, u.grain) + u.strew;
  // (What hardly changes over a square is worked out once, for its middle.)
  let m = (e.xy + e.zw) * 0.5;
  let mz = 0.25 * (bitcast<f32>(tiles[t + 2u]) + bitcast<f32>(tiles[t + 3u]) + bitcast<f32>(tiles[t + 4u]) + bitcast<f32>(tiles[t + 5u]));
  let mw = u.last * vec4f(m.x * u.texel.x * 2.0 - 1.0, 1.0 - m.y * u.texel.y * 2.0, mz, 1.0);
  let gone = (mw.xy / mw.z - m * u.texel) * u.size;
  let went = dot(gone, gone);
  let calm = exp2(-went * ${G(z.settles*Math.LOG2E)});
  o.pace = vec4f(went, calm, mix(u.cap, ${G(z.still)} * u.share, calm), 1.0 - ${G(z.haste)} * went / (went + ${G(z.hasteAt)}));
${x(e,t)&&e!==`edge`?`  let pace = paceOf(went);
  o.lean = leanOf(pace);
  o.says = saysOf(pace);
`:``}${C(e)?`  o.square = tiles[t];
`:``}  return o;
}

fn least(v: vec4f) -> f32 { return min(min(v.x, v.y), min(v.z, v.w)); }
fn most(v: vec4f) -> f32 { return max(max(v.x, v.y), max(v.z, v.w)); }
fn told(uv: vec2f) -> vec3f { return textureSampleLevel(past, linear, uv, 0.0).rgb; }
// The same, and how many frames in a row (thirds) what lies there has gone without being drawn.
var<private> rested = 0.0;
fn kept(uv: vec2f) -> vec3f {
  let t = textureSampleLevel(past, linear, uv, 0.0);
  rested = t.a;
  return t.rgb;
}
// (Half a step at most to either side, another pattern every frame: 10 bits hold more over the frames.)
fn strewn(grain: f32) -> f32 {
  return fract(52.9829189 * fract(grain)) * ${(1/1023).toFixed(9)} - ${(.5/1023).toFixed(9)};
}
${C(e)?`// Says of its square what the next frame's choice is to know (\`STIRRED\`).
fn mark(v: V, what: u32) { textureStore(stirred, vec2u(v.square & 0xffffu, v.square >> 16u), what, vec4u(1u, 0u, 0u, 0u)); }
// Where what shows here stood a frame ago if it may move by itself (the small picture's alpha says so) and did: written where it shows, in the
// picture of the motions. The square is marked for the next frame's choice. (Found out here, where few pixels ask: to look all of the small
// picture or of the motions over for it beforehand cost a UHD 630 half a millisecond.)
fn moved(v: V, at: vec2f, here: vec2f) -> vec3f {
  let m = textureLoad(mv, vec2i(at), 0);
  if (m.a <= 0.5 || m.b != u.moves) { return vec3f(0.0); }
  mark(v, ${y.moved}u);
  mark(v, ${y.young}u);
  return vec3f(here + vec2f(m.x, -m.y), 1.0);
}
// Along the border of a square that rests no sample of this frame may tell of the nearer of two things: its last ones have rested with it. So
// what stood at this pixel a frame ago is moved on as the view moves it: if it still covers the pixel, how far off that is (else 0), and its
// colour. (Without this the farther thing's colour stood there for a frame, spots of four pixels by five along the edges of walls.)
fn stays(v: V, far: f32) -> vec4f {
  let rests = fract(v.rim * 0.125) > vec4f(0.1);
  let first = v.px < v.rim.xy + 0.5;
  let last = v.px > v.rim.zw - 0.5;
  if (!any(rests & vec4<bool>(first, last))) { return vec4f(0.0); }
  // (Not what moves by itself: that has gone.)
  let bits = textureLoad(known, vec2i(v.at.xy), 0).r;
  let own = unpack2x16float(bits & 0x7ff0u).x;
  if (bits >= 0x8000u || (bits & 15u) == 0u || own <= 0.0 || own > 0.9 * far) { return vec4f(0.0); }
  let was = u.last * vec4f(v.at.xy * u.texel * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0), saturate((1.0 / own - u.over.y) / u.over.x), 1.0);
  let uv = was.xy / was.z;
  if (any(uv != clamp(uv, vec2f(0.0), vec2f(0.99999)))) { return vec4f(0.0); }
  let there = unpack2x16float(textureLoad(known, vec2i(uv * u.size), 0).r & 0x7ff0u).x;
  return select(vec4f(0.0), vec4f(told(uv), own), abs(there / own - 1.0) < ${G(z.sameWithin)} + ${G(z.sameNear)} / own);
}
`:``}// How far off (to 1 %), in the last four bits how many frames.
fn remember(far: f32, frames: f32) -> u32 { return ((pack2x16float(vec2f(far, 0.0)) + 8u) & 0x7ff0u) | u32(clamp(frames, 1.0, 15.0)); }

// The history there, and how much more it is to stand out from what lies round it: guss.ts, \`finer\`. The four outer reads of the cubic
// tell of the green alone; what they add to it or take away goes for red and blue by the share they have of it (brick is as red in its
// light as in its dark). With the middle's red and blue as they were the picture lost a hundredth of its fine contrast.
fn finer(uv: vec2f, went: f32) -> vec4f {
  var own: vec3f;
  var bright: f32;
  var about: f32;
  if (went > 1e-4) {
    let p = uv * u.size;
    let f = fract(p - 0.5);
    let s = ${G(z.cubicLearned)} * f * (1.0 - f);
    let w = 1.0 + s;
    let c = p - f;
    let lo = c * u.texel - u.texel;
    let hi = c * u.texel + 2.0 * u.texel;
    own = kept(uv);
    let round = vec4f(told(vec2f(uv.x, lo.y)).y, told(vec2f(uv.x, hi.y)).y, told(vec2f(lo.x, uv.y)).y, told(vec2f(hi.x, uv.y)).y);
    // What lies beyond on either side, both weighed so that a slope cancels: the cubic takes a share of it away, and the picture
    // shown stands out from it.
    let beside = mix(round.zx, round.wy, f * ${G(1/3)} + ${G(1/3)});
    // (One over 1 - x is 1 + x + x x for the hundredth x is.)
    let k = s.x * s.y;
    bright = clamp((w.x * (own.y * w.y - beside.y * s.y) - beside.x * w.y * s.x) * (1.0 + k + k * k), 0.0, 1.0);
    about = bright - 0.5 * (beside.x + beside.y);
  } else {
    let a = textureGather(1, past, nearest, uv + 0.5 * u.texel);
    let b = textureGather(1, past, nearest, uv - 0.5 * u.texel);
    own = kept(uv);
    bright = own.y;
    about = bright - 0.25 * (a.x + a.z + b.x + b.z);
  }
  // (Tint: red and blue less green.)
  let by = 1.0 / (own.y + ${G(b)});
  let tint = (own.xz - own.yy) * ((bright + ${G(b)}) * by);
  return vec4f(tint.x, bright, tint.y, clamp(u.keen * about * clamp(abs(about) * 50.0 * by - 0.5, 0.0, 1.0), ${G(-z.keenMost)}, ${G(z.keenMost)}));
}
struct O {
  @location(0) shown: vec4f,
  @location(1) past: vec4f,
  @location(2) known: u32,
${S[e]?`  @builtin(frag_depth) depth: f32,
`:``}}
// Where a pixel was, and one over how far off it is and was.
struct W { uv: vec2f, near: vec3f${S[e]?`, depth: f32`:``} }
${S[e]?`fn depths(corner: vec2f) -> vec4f { return ${S[e]===`depth`?`textureGather(depth, nearest, corner * u.perSmall)`:`textureGather(0, laid, nearest, corner * u.perSmall)`}; }
fn placed(v: V, px: vec2f, corner: vec2f) -> W {
  // (As the four samples round it have it: straight between them. guss.ts, \`face\`.)
  let z = depths(corner);
  let t = saturate(px - corner + 0.5);
  let d = mix(mix(z.w, z.z, t.x), mix(z.x, z.y, t.x), t.y);
  let was = v.was + u.last[2] * d;
  let iw = 1.0 / was.z;
  let over = d * u.over.x + u.over.y;
  // (Not all of an uneven square need have been in the last picture.)
  return W(min(saturate(was.xy * iw), vec2f(0.99999)), vec3f(over, over * iw, 1.0 / over), d);
}`:`fn placed(v: V, px: vec2f, corner: vec2f) -> W { return W(v.uv, v.near); }`}
`,T=()=>`// \`how\`: which of the four beside it were drawn (bits 0 to 3), which are the other sort (4 to 7), whether it wasn't drawn itself
// (8).
fn sides(square: vec2u, how: u32) -> vec4f {
  let other = vec4f((vec4u(how) >> vec4u(4u, 5u, 6u, 7u)) & vec4u(1u)) * select(0.4999, -0.4999, (how & 256u) != 0u);
  let first = vec2f(square) * ${G(8)};
  // (Over two of the large picture's pixels: \`step\` is \`small\` over \`size\`. Direct3D keeps a quotient a quotient, which costs this card eight sums.)
  let at = 2.0 * floor((vec4f(first, first + ${G(8)}) + u.jitter.xyxy) * (0.5 * u.size.xyxy * u.perSmall.xyxy) + 0.5 + vec4f(-other.xy, other.zw));
  return select(select(at, vec4f(0.0), vec4<bool>(square == vec2u(0u), vec2<bool>(false))), u.size.xyxy, vec4<bool>(vec2<bool>(false), first + ${G(8)} >= u.small));
}`,E=e=>`  let w = placed(v, px, corner);
  var uv = w.uv;
  var strides = false;
  var went = v.pace.x;
  var gone = false;
  if (${e.kinds?`sample.a > 0.5`:`u.moves > 0.0`}) {
    let here = v.at.xy * u.texel;
    let to = moved(v, n, here);
    if (to.z > 0.0) {
      let own = (to.xy - uv) * u.size;
      strides = dot(own, own) > ${G(z.stride)};
      uv = clamp(to.xy, vec2f(0.0), vec2f(0.99999));
      gone = any(uv != to.xy);
      let way = (to.xy - here) * u.size;
      went = dot(way, way);
    }
  }
  let bits = textureLoad(known, vec2i(uv * u.size), 0).r;
  var age = select(f32(bits & 15u), 0.0, gone);
  // How far off what stood there was, as a share of how far off this was.
  // (Less than nought where something moved by itself: the sign of a half is the bit that says so.)
  let stored = unpack2x16float(bits & 0xfff0u).x;
  let far = stored * w.near.y;
  var stood = 3.0;
  var away = w.near.z;
  if (abs(far - 1.0) > ${G(z.sameWithin)} + ${G(z.sameNear)} * w.near.x && !strides) {
    // Another thing than is here. Can the view's own movement have brought this out? If not, a wire or a slat that the frame's samples fell beside.
    let slip = (u.eye.xy - uv * u.size * u.eye.z) * (1.0 / max(stored, 0.05) - w.near.y);
    if (age > 1.5 && stored > 0.0 && dot(slip, slip) < ${G(z.slip)}) {
      stood = 1.0;
      if (far < 1.0) {
        away *= far;
        stood = 0.0;
      }
    } else {
      age = 0.0;
    }
  }
`,D=e=>`  let z = depths(corner);
  let z2 = depths(across);
  let front = min(least(z), least(z2));
  let behind = max(most(z), most(z2));
  let over = vec2f(front, behind) * u.over.x + u.over.y;
  let edge = over.x > over.y * ${G(z.apart)};
  // On a face the depth right at the pixel, beside an edge the nearer thing's. (The large picture's: the nearest sample's there.)
  let t = saturate(px - corner + 0.5);
  let which = n - corner + 1.0;
  let row = select(z.wz, z.xy, which.y > 0.5);
  let face = mix(mix(z.w, z.z, t.x), mix(z.x, z.y, t.x), t.y);
  let depth = select(face, select(row.x, row.y, which.x > 0.5), edge);
  let was = v.was + u.last[2] * select(face, front, edge);
  let iw = 1.0 / was.z;
  let here = v.at.xy * u.texel;
  var uv = was.xy * iw;
  var strides = false;
  if (front < 1.0 && (edge || ${e.kinds?`sample.a > 0.5`:`u.moves > 0.0`})) {
    // The nearest sample of all is of something that may move by itself?
    let other = front != least(z);
    let q = select(z, z2, other);
    let at = select(corner, across, other) - select(vec2f(0.0), vec2f(1.0), vec2<bool>(front == q.w || front == q.x, front == q.w || front == q.z));
    if (${e.kinds?`textureLoad(color, vec2i(at), 0).a > 0.5`:`true`}) {
      let to = moved(v, at, here);
      if (to.z > 0.0) {
        let own = (to.xy - uv) * u.size;
        strides = dot(own, own) > ${G(z.stride)};
        uv = to.xy;
      }
    }
  }
  let gone = (uv - here) * u.size;
  let went = dot(gone, gone);
  let w = W(uv, vec3f(over.x, over.x * iw, 1.0 / over.x), depth);
  var age = 0.0;
  var stood = select(3.0, 2.0, edge);
  var away = w.near.z;
  if (was.z > 0.0 && all(uv == clamp(uv, vec2f(0.0), vec2f(0.99999)))) {
    let bits = textureLoad(known, vec2i(uv * u.size), 0).r;
    age = f32(bits & 15u);
    if (bits >= 0x8000u && !strides) { age = 0.0; }
    let stored = max(unpack2x16float(bits & 0x7ff0u).x, 0.05);
    // As far off as one of the two things that show here would have been?
    let far = stored * iw;
    let share = abs(over * far - 1.0);
${e.kinds?`    // (Grass, which moves and tells nobody how: guss.ts.)
    if (${be(`sample.a`)}) { age = min(age, max(${G(z.sways)} * w.near.z, 1.0)); }
`:``}    if (!strides && min(share.x, share.y) >= ${G(z.sameWithin)} + ${G(z.sameNear)} * over.x) {
      let slip = (u.eye.xy - uv * u.size * u.eye.z) * (1.0 / far - over.x) * iw;
      if (age > 1.5 && dot(slip, slip) < ${G(z.slip)}) {
        stood = 1.0;
        if (far * over.x < 1.0) {
          away = far;
          stood = 0.0;
        }
      } else {
        age = 0.0;
      }
    }
  }
`,O=(e,t)=>`
@fragment fn fs(v: V) -> O {
  var o: O;
  let px = v.px;
  let strew = strewn(v.grain);
  // The sample nearest to the pixel (of those that were drawn), and the cross of samples round it.
  let within = clamp(px, v.room.xy, v.room.zw);
  let n = floor(within);
  let off = px - n;
  let sample = textureLoad(color, vec2i(n), 0);
  var own = sample.rgb;
  let corner = floor(within + 0.5);
  let ga = textureGather(1, color, nearest, corner * u.perSmall);
  // (What lies between the samples right here: worked out now, for the four of them would be in the way as long as the history is read.)
  let to = px - corner + 0.5;
  let amid = mix(mix(ga.w, ga.z, to.x), mix(ga.x, ga.y, to.x), to.y);
  let across = clamp(2.0 * n + 1.0 - corner, v.rim.xy, v.rim.zw);
  let gb = textureGather(1, color, nearest, across * u.perSmall);
  // Its nearest sample was not drawn (a pixel at the border): none of this frame's say anything of it, it goes on with its history.
  // (Nearer than that: the sample is its own, but nothing may be mixed from between it and one that wasn't drawn.)
  let aside = abs(px - within);
  let out = max(aside.x, aside.y);
  let beyond = out > 0.5;
  let lo = select(min(least(ga), least(gb)), 0.0, beyond);
  let hi = select(max(most(ga), most(gb)), 1.0, beyond);
${e===`edge`?D(t):E(t)}  // Come out from behind something: nothing of the history is of this.
  if (age <= 0.0) {
    own = textureSampleLevel(color, linear, within * u.perSmall, 0.0).rgb;
    let still = stays(v, away);
    if (still.w > 0.0) {
      own = still.rgb;
      away = still.w;
    }
  }
  var c = own;
  var relief = 0.0;
  let rich = hi - lo > ${G(z.busy)} * hi;
  if (age > 0.0) {
    var h: vec4f;
    if (rich) { h = finer(uv, went); } else { let there = kept(uv); h = vec4f(there.x - there.y, there.y, there.z - there.y, 0.0); }
${e===`edge`?`    let calm = select(exp2(-went * ${G(z.settles*Math.LOG2E)}), 0.0, edge);
    let cap = mix(u.cap, ${G(z.still)} * u.share, calm);
    let slow = ${G(1-z.haste)} + ${G(z.haste*z.hasteAt)} * (1.0 / (went + ${G(z.hasteAt)}));
`:`    // (The whole square's, but where something moves by itself.)
    var calm = v.pace.y;
    var cap = v.pace.z;
    var slow = v.pace.w;
    if (went != v.pace.x) {
      calm = exp2(-went * ${G(z.settles*Math.LOG2E)});
      cap = mix(u.cap, ${G(z.still)} * u.share, calm);
      slow = ${G(1-z.haste)} + ${G(z.haste*z.hasteAt)} * (1.0 / (went + ${G(z.hasteAt)}));
    }
`}    let g1 = clamp(h.y, lo, hi);
    let gap = abs(h.y - g1);
    var trust = 0.0;
    let bright = 1.0 / (hi + 0.01);
    if (gap > ${G(z.off)} * hi) {
      let by = gap * bright;
      if (strides) {
        // (Its own light changes from step to step.)
        age *= 1.0 - ${G(z.forget)} * min(${G(1/z.forgetAt)} * by, 1.0);
      } else {
      if (stood > 2.0) { age = min(age, 15.0 - 14.0 * saturate((by - ${G(z.light)}) * ${G(1/(z.lightAll-z.light))})); }
      trust = ${G(z.trust)} - by * ${G(z.trust/z.trustWithin)} + ${G(z.calmTrust)} * calm;
      }
    }
    var held = min(select(age, ${G(z.still)}, age > 14.5) * u.share, cap) * slow;
    let inside = saturate(u.reach.x - abs(off - 0.5) * u.reach.y);
    let young = saturate(1.0 - age * ${G(1/z.grown)});
    var say = select(mix(inside.x * inside.y, 0.5, young), 0.0, beyond);
    var between = young;
${t.learned?`    if (rich && calm < 0.99 && !strides && !beyond) {
      let aside = off - 0.5;
      var near = saturate(1.0 - vec2f(abs(h.y - own.y), gap) * bright);
      near *= near;
      near *= near;
${e===`edge`?`      let pace = paceOf(went);
      let missed = vec4f(f32(stood < 2.0));
      let split = vec4f(f32(stood == 2.0));
      let lean = fma(missed, u.net[12], fma(split, u.net[14], leanOf(pace)));
      let says = fma(missed, u.net[13], fma(split, u.net[15], saysOf(pace)));
`:`      let missed = vec4f(f32(stood < 2.0));
      let lean = fma(missed, u.net[12], v.lean);
      let says = fma(missed, u.net[13], v.says);
`}      let more = learned(vec4f((hi - lo) * bright, near, dot(aside, aside)), lean, says) * (1.0 - calm);
      say = max(say + more.x, 0.0) + 1e-6;
      trust += more.y;
      held *= exp2(more.z);
      between = clamp(between + more.w, 0.0, 1.0);
    }
`:``}${t.skip&&t.counts!==!1?`    // A sample counts for as many frames as its square went without, or what moves comes late and soft.
    say *= fma(3.0 * rested, 1.0 - calm, 1.0);
`:``}    relief = h.w * (1.0 - young);
    var g2 = mix(g1, h.y, saturate(trust));
    let tint = own.xz - own.yy;
    let wide = (hi - lo) * ${G(z.tintWide)} + ${G(z.tint)};
    var ht = h.xz;
${z.back>0?`    if (rich && age > 3.5 && !strides && !beyond) {
      // The sample didn't fall on the pixel but beside it: what the history has there is held against it (guss.ts, \`back\`).
      let amends = clamp((h.y - told(uv + (0.5 - off) * u.perSmall).y) * ${G(z.back)}, lo - hi, hi - lo) * say * (1.0 / (max(held, 0.1) * (h.y + ${G(b)})));
      g2 += amends * (h.y + ${G(b)});
      ht += ht * amends;
    }
`:``}    // The mean of the two by what each counts, as the sample and so much of the way from it to the history. (A quotient costs this card
    // as much as eight sums, three of them, one a colour, a thirtieth of all a pixel does.)
    let counts = held * (1.0 / (say + held));
    let way = clamp(ht - tint, vec2f(-wide), vec2f(wide));
    let rise = g2 - own.y;
    // (As bright as it is between the samples, its tint the nearest one's.)
    c += (amid - own.y) * select(between * (1.0 - counts), 0.0, out > 0.0);
    c += vec3f(way.x + rise, rise, way.y + rise) * counts;
    if (!beyond) { age += select(1.0, ${G(1-(t.learned?z.missLearned:z.miss))}, stood < 1.0); }
  }
  o.known = remember(away, age) | select(0u, 0x8000u, strides);
  // Too young to go on from: its square is not to rest in the next frame. (Asked of one place of a square, its age missed the strip a
  // soldier had just left, and his trail grew by a seventh.)
  if (age < ${G(z.trusted)} && (!beyond || age <= 0.0)) { mark(v, ${y.young}u); }
  o.shown = vec4f(c + relief, 1.0);
  o.past = vec4f(c + strew, 0.0);${S[e]?`
  o.depth = w.depth;`:``}
  return o;
}`,k=(e,t,n,r)=>`    let slip = (u.eye.xy - uv * u.size * u.eye.z) * (1.0 / max(${t}, 0.05) - ${e}.y);
    if (age > 1.5 && ${t} > 0.0 && dot(slip, slip) < ${G(z.slip)}) {
      if (${n} < 1.0) {
        away *= ${n};
${r.holds===!1?`        age -= 1.0;
`:``}      }
    } else {
      age = 1.0;
    }
`,ee=(e,t)=>`
@fragment fn fs(v: V) -> O {
  var o: O;
${S[e]?`  let px = v.px;
  let w = placed(v, px, clamp(floor(px + 0.5), v.rim.xy, v.rim.zw));`:`  let w = placed(v, vec2f(0.0), vec2f(0.0));`}
  let uv = w.uv;
  let there = vec2i(uv * u.size);
  let bits = textureLoad(known, there, 0).r;
  let h = finer(uv, v.pace.x);
  let c = vec3f(h.x + h.y, h.y, h.z + h.y);
  let stored = unpack2x16float(bits & 0xfff0u).x;
  let far = stored * w.near.y;
  var age = f32(bits & 15u);
  var away = w.near.z;
  if (abs(far - 1.0) > ${G(z.sameWithin)} + ${G(z.sameNear)} * w.near.x) {
${k(`w.near`,`stored`,`far`,t)}  }
  o.known = remember(away, age);
  o.shown = vec4f(c + h.w, 1.0);
  o.past = vec4f(c + strewn(v.grain), rested + ${G(1/3)});${S[e]?`
  o.depth = w.depth;`:``}
  return o;
}`,te=e=>`
@fragment fn fs(v: V) -> O {
  var o: O;
  let px = v.px;
  let within = clamp(px, v.room.xy, v.room.zw);
  let n = floor(within);
  let corner = floor(within + 0.5);
  let z = depths(corner);
  let z2 = depths(clamp(2.0 * n + 1.0 - corner, v.rim.xy, v.rim.zw));
  let front = min(least(z), least(z2));
  let over = vec2f(front, max(most(z), most(z2))) * u.over.x + u.over.y;
  let edge = over.x > over.y * ${G(z.apart)};
  let t = saturate(px - corner + 0.5);
  let which = n - corner + 1.0;
  let row = select(z.wz, z.xy, which.y > 0.5);
  let face = mix(mix(z.w, z.z, t.x), mix(z.x, z.y, t.x), t.y);
  o.depth = select(face, select(row.x, row.y, which.x > 0.5), edge);
  let was = v.was + u.last[2] * select(face, front, edge);
  let iw = 1.0 / was.z;
  let uv = min(saturate(was.xy * iw), vec2f(0.99999));
  let gone = uv * u.size - v.at.xy;
  let there = vec2i(uv * u.size);
  let bits = textureLoad(known, there, 0).r;
  let h = finer(uv, dot(gone, gone));
  let c = vec3f(h.x + h.y, h.y, h.z + h.y);
  let stored = unpack2x16float(bits & 0xfff0u).x;
  let near = vec3f(over.x, over.x * iw, 1.0 / over.x);
  let share = abs(over * stored * iw - 1.0);
  var age = f32(bits & 15u);
  var away = near.z;
  if (min(share.x, share.y) > ${G(z.sameWithin)} + ${G(z.sameNear)} * over.x) {
${k(`near`,`stored`,`(stored * near.y)`,e)}  }
  o.known = remember(away, age);
  o.shown = vec4f(c + h.w, 1.0);
  o.past = vec4f(c + strewn(v.grain), rested + ${G(1/3)});
  return o;
}`,ne=()=>`
@fragment fn fs(v: V) -> O {
  var o: O;
  let uv = v.uv;
  let bits = textureLoad(known, vec2i(uv * u.size), 0).r;
  let stored = unpack2x16float(bits & 0x7ff0u).x;
  let slip = (u.eye.xy - uv * u.size * u.eye.z) * (1.0 / max(stored, 0.05) - v.near.y);
  var c: vec3f;
  if (stored * v.near.y < 0.9 && (bits & 15u) > 1u && bits < 0x8000u && dot(slip, slip) < ${G(z.slip)}) {
    c = told(uv);
    o.known = remember(stored * v.near.y * v.near.z, f32(bits & 15u) - 1.0);
  } else {
    c = textureSampleLevel(color, linear, clamp(v.px, v.room.xy, v.room.zw) * u.perSmall, 0.0).rgb;
    o.known = remember(v.near.z, 1.0);
  }
  o.shown = vec4f(c, 1.0);
  o.past = vec4f(c + strewn(v.grain), 0.0);
  return o;
}`,re=()=>`
struct G {
  @location(0) shown: vec4f,
  @location(1) past: vec4f,
  @location(2) known: u32,
  @builtin(frag_depth) depth: f32,
}
fn depthAt(far: f32) -> f32 { return clamp((1.0 / far - u.over.y) / u.over.x, 0.0, 1.0); }
@fragment fn fs(v: V) -> G {
  var o: G;
  let clip = vec4f(v.at.x * u.texel.x * 2.0 - 1.0, 1.0 - v.at.y * u.texel.y * 2.0, 0.0, 1.0);
  let still = u.last * clip;
  let far = unpack2x16float(textureLoad(known, vec2i(v.at.xy), 0).r & 0x7ff0u).x;
  var was = still + u.last[2] * depthAt(max(far, 0.05));
  let there = textureLoad(known, vec2i(clamp(was.xy * (1.0 / was.z), vec2f(0.0), vec2f(0.99999)) * u.size), 0).r;
  let z = depthAt(max(unpack2x16float(there & 0x7ff0u).x, 0.05));
  was = still + u.last[2] * z;
  let c = told(was.xy * (1.0 / was.z));
  o.shown = vec4f(c, 1.0);
  o.past = vec4f(c, 0.0);
  o.known = there & 0x7fffu;
  o.depth = z;
  return o;
}`,ie=e=>xe(e).replace(`@vertex fn vs(@builtin(vertex_index) i: u32) -> V {`,`@group(0) @binding(10) var<storage, read> tiles: array<u32>;
${T()}
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) k: u32) -> V {
  let t = (${_.indexOf(`rest`)}u * u32(u.squares) + k) * ${v}u;
  let s = sides(vec2u(tiles[t] & 0xffffu, tiles[t] >> 16u), tiles[t + 1u]);
  let e = select(s.xy, s.zw, vec2u(i & 1u, i >> 1u) == vec2u(1u)) * u.texel;`).replace(`let p = vec2f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0);`,`let p = vec2f(e.x * 2.0 - 1.0, 1.0 - e.y * 2.0);`);function ae(e,t){return e===`rest`?ie(t):w(e,t)+{face:()=>O(e,t),bumpy:()=>O(e,t),edge:()=>O(e,t),on:()=>ee(e,t),onBumpy:()=>ee(e,t),onEdge:()=>te(t),sky:ne,gun:re}[e]()}var oe=(e=!0,t=!0)=>`
${K}
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var mv: texture_2d<f32>;
@group(0) @binding(2) var depth: texture_depth_2d;
@group(0) @binding(3) var laid: texture_2d<f32>;
@group(0) @binding(4) var nearest: sampler;
@group(0) @binding(5) var<storage, read_write> args: array<atomic<u32>>;
@group(0) @binding(6) var<storage, read_write> tiles: array<u32>;
@group(0) @binding(7) var stirred: texture_storage_2d_array<r32uint, write>;
@group(0) @binding(8) var chosen: texture_2d<u32>;
@group(0) @binding(9) var color: texture_2d<f32>;
${T()}
fn least(v: vec4f) -> f32 { return min(min(v.x, v.y), min(v.z, v.w)); }
fn most(v: vec4f) -> f32 { return max(max(v.x, v.y), max(v.z, v.w)); }
/** Whether what shows at a pixel of the large picture, so deep, was in the last one. */
fn lay(at: vec2f, z: f32) -> bool {
  let was = u.last * vec4f(at.x * u.texel.x * 2.0 - 1.0, 1.0 - at.y * u.texel.y * 2.0, z, 1.0);
  return was.z > 0.0 && all(was.xy >= vec2f(0.0)) && all(was.xy < vec2f(was.z));
}

struct Found { kind: u32, how: u32, level: vec4f, tells: u32, moved: u32 }
@compute @workgroup_size(4, 4) fn sort(@builtin(global_invocation_id) id: vec3u) {
  if (any(id.xy >= vec2u(ceil(u.small * ${G(1/8)})))) { return; }
  let a = find(id.xy);
  // (The marks begin anew: the pixels set them after this.)
  textureStore(stirred, id.xy, ${y.tells}u, vec4u(a.tells, 0u, 0u, 0u));
  textureStore(stirred, id.xy, ${y.moved}u, vec4u(a.moved, 0u, 0u, 0u));
  textureStore(stirred, id.xy, ${y.young}u, vec4u(0u));
  let t = (a.kind * u32(u.squares) + atomicAdd(&args[a.kind * 4u + 1u], 1u)) * ${v}u;
  tiles[t] = id.x | (id.y << 16u);
  tiles[t + 1u] = a.how;
  tiles[t + 2u] = bitcast<u32>(a.level.x);
  tiles[t + 3u] = bitcast<u32>(a.level.y);
  tiles[t + 4u] = bitcast<u32>(a.level.z);
  tiles[t + 5u] = bitcast<u32>(a.level.w);
}

fn find(square: vec2u) -> Found {
  let o = vec2f(square * 8u);
  let ps = u.perSmall;
  // Which go without, of it and the eight round it (as the choice has written it down: the gun may stand before the mark in the
  // depth, and two that knew different things of each other would leave a hole between them).
  let middle = (vec2f(square) + 0.5) / vec2f(textureDimensions(chosen));
  let by = 0.5 / vec2f(textureDimensions(chosen));
  let ca = textureGather(0, chosen, nearest, middle - by);
  let cb = textureGather(0, chosen, nearest, middle + by);
  let ne = textureGather(0, chosen, nearest, middle + vec2f(by.x, -by.y)).z;
  let sw = textureGather(0, chosen, nearest, middle + vec2f(-by.x, by.y)).x;
  let left = ca.y != 0u;
  // Left, above, right, below.
  var drawn = vec4u(ca.x, ca.z, cb.z, cb.x) == vec4u(0u);
  let how = dot(vec4u(drawn == vec4<bool>(left)), vec4u(16u, 32u, 64u, 128u)) | select(0u, 256u, left);
  // One across a corner that wasn't drawn is not to be asked: neither are those above and below then. And one that was not drawn itself
  // asks none beside it.
  if ((ca.w | ne) != 0u) { drawn.y = false; }
  if ((cb.y | sw) != 0u) { drawn.w = false; }
  if (left) { drawn = vec4<bool>(false); }
  // So what counts is its own samples and one more to every side whose square may be asked; to the others the outer fours are moved in
  // by one, over its own. All of them are of one picture then: the world's depth, or what was laid aside.
  let first = o + 1.0 - vec2f(drawn.xy);
  let last = o + ${G(7)} + vec2f(drawn.zw);
  // How far off it is at four places inside it: that makes a plane.
  let in0 = (o + 1.0) * ps;
  let in1 = (o + ${G(7)}) * ps;
  var z: vec4f;
  if (left) {
    z = vec4f(${se(`textureGather(0, laid, nearest, `)});
  } else {
    z = vec4f(${se(`textureGather(depth, nearest, `)});
  }
  let across = (z.y - z.x) * ${(1/6).toFixed(9)};
  let down = (z.z - z.x) * ${(1/6).toFixed(9)};
  let twist = (z.x - z.y - z.z + z.w) * ${(1/36).toFixed(9)};
  // (A depth z is 1 / (z over.x + over.y) off, and over.x is less than nought: "farther from the plane than a share s of its
  // distance" is |z - on| + s on > s over.y / -over.x, "nearer by s than the farthest" (1 + s) farthest - nearest > the same.
  // So one number each is kept, the greatest, and nothing is divided.)
  var off = 0.0;
  var beside = 0.0;
  var nearestOf = 1.0;
  var farthestOf = 0.0;
${t?`  // How far one of its own four fours in a row stands before what shows to both sides of it, or above and below: a wire, a pole, a bar.
  // (They lie across the fours that are asked for: two pixels of one, two of the next, the lower ones of the last row and the upper of this.)
  var slim = vec4f(-1.0);
  var above = vec4f(1.0);
  var lately = vec4f(1.0);
  var lower = vec4f(1.0);
  var rim = vec2f(1.0);
`:``}  // (Every row written out: a loop here keeps its guard and its array in Direct3D's hands.)
${[0,1,2,3].map(e=>`  var before${e} = vec2f(1.0, 0.0);`).join(`
`)}
${[0,1,2,3,4].map(e=>`  {
    let row = ${e===0?`first.y`:e===4?`last.y`:`o.y + ${G(e*2)}`};
${A(e=>`    var z${e}: vec4f;`)}
    if (left) {
${A(e=>`      z${e} = textureGather(0, laid, nearest, vec2f(${ue(e)}, row) * ps);`)}
    } else {
${A(e=>`      z${e} = textureGather(depth, nearest, vec2f(${ue(e)}, row) * ps);`)}
    }
    // The plane along the two rows of pixels.
    let py = ${e===0||e===4?`row - o.y - vec2f(0.5, 1.5)`:`vec2f(${G(e*2-.5)}, ${G(e*2-1.5)})`};
    let from0 = z.x + py * down;
    let slope = across + py * twist;
${A(e=>`    let on${e} = from0.xxyy + slope.xxyy * ${e===0||e===4?`(${ue(e)} - o.x - vec4f(1.5, 0.5, 0.5, 1.5))`:`vec4f(${G(e*2-1.5)}, ${G(e*2-.5)}, ${G(e*2-.5)}, ${G(e*2-1.5)})`};
    off = max(off, most(abs(z${e} - on${e}) + ${G(de)} * on${e}));
    let e${e} = vec2f(least(z${e}), most(z${e}));`)}
    // Whatever a pixel asks round its nearest sample lies in two fours by two.
${[0,1,2,3].map(t=>`    let p${t} = vec2f(min(e${t}.x, e${t+1}.x), max(e${t}.y, e${t+1}.y));
${e>0?`    beside = max(beside, ${G(z.apart)} * max(p${t}.y, before${t}.y) - min(p${t}.x, before${t}.x));\n`:``}    before${t} = p${t};`).join(`
`)}
${t?ce(e):``}    nearestOf = min(nearestOf, min(min(p0.x, p2.x), p3.x));
    farthestOf = max(farthestOf, max(max(p0.y, p2.y), p3.y));
  }`).join(`
`)}
${t?`  slim = max(slim, ${G(z.thin)} * min(above, lower) - lately);
`:``}  let unit = u.over.y / -u.over.x;
  let plane = off <= ${G(de)} * unit;
  // (A plane that runs far off within a square, a road under the horizon, is one thing all the same. But how far off it is isn't
  // straight across the square then: that is worked out pixel by pixel.)
  let whole = plane || beside <= ${G(z.apart-1)} * unit;
  let level = plane && ${G(fe)} * farthestOf - nearestOf <= ${G(fe-1)} * unit;
  // The depth at its corners in the large picture; does all of it come from inside the last one?
  let e = sides(square, how);
  let begins = (e.xy * u.step - u.jitter) - (o + 1.0);
  let ends = (e.zw * u.step - u.jitter) - (o + 1.0);
  let cx = vec4f(begins.x, ends.x, begins.x, ends.x);
  let cy = vec4f(begins.y, begins.y, ends.y, ends.y);
  let cz = clamp(z.x + cx * across + cy * down + cx * cy * twist, vec4f(0.0), vec4f(1.0));
  let inside = lay(e.xy, cz.x) & lay(e.zy, cz.y) & lay(e.xw, cz.z) & lay(e.zw, cz.w);
  var kind = ${_.indexOf(`rest`)}u;
  if (u.keep > 0.0) {
    // (Squares all of which lie behind the gun were laid aside like the others.)
    if (farthestOf < ${G(V)}) { kind = ${_.indexOf(`gun`)}u; }
    else if (nearestOf >= ${G(V)}) {
      if (!whole || !inside) { kind = select(${_.indexOf(`edge`)}u, ${_.indexOf(`onEdge`)}u, left); }
      else if (!level) { kind = select(${_.indexOf(`bumpy`)}u, ${_.indexOf(`onBumpy`)}u, left); }
      else { kind = select(select(${_.indexOf(`face`)}u, ${_.indexOf(`sky`)}u, least(z) == 1.0), ${_.indexOf(`on`)}u, left); }
    }
  }
  // What the next frame's choice goes by (\`STIRRED\`), so that it needn't walk over the large pictures for it: bit 0, something thin stands
  // before what is behind it; 8 to 15, by how much what shows lies off one plane at the most, in one over
  // metres, eight steps to a doubling; 16 to 23 and 24 to 31, one over how far off the nearest and the farthest are, sixteen steps to one.
  let uneven = max(off - ${G(de)} * nearestOf, 0.0) * -u.over.x;
  let steps = clamp(vec3f(log2(max(uneven, 1e-6)) * 8.0 + 160.0, log2(max(vec2f(nearestOf, farthestOf) * u.over.x + u.over.y, vec2f(1e-4))) * 16.0 + 176.0), vec3f(0.0), vec3f(255.0));
  let tells = ${t?`select(0u, 1u, most(slim) > ${G(z.thin-1)} * unit && nearestOf >= ${G(V)}) | `:``}(u32(steps.x) << 8u) | (u32(steps.y) << 16u) | (u32(steps.z) << 24u);
  // (Where the gun's edge is, guss.ts's own shader draws, which marks nothing: there it is looked for here.)
  var moved = 0u;
  if (kind == ${_.indexOf(`rest`)}u && u.moves > 0.0) {
    var mover = false;
${[0,1,2,3,4].map(t=>A(n=>`    if (${e?`most(textureGather(3, color, nearest, ${le(n,t)})) > 0.5 && `:``}!mover) { mover = any(textureGather(2, mv, nearest, ${le(n,t)}) == vec4f(u.moves)); }`)).join(`
`)}
    moved = u32(mover);
  }
  return Found(kind, dot(vec4u(drawn), vec4u(1u, 2u, 4u, 8u)) | how, cz, tells, moved);
}
`,se=e=>[`in0`,`vec2f(in1.x, in0.y)`,`vec2f(in0.x, in1.y)`,`in1`].map(t=>`dot(${e}${t}), vec4f(0.25))`).join(`, `),A=e=>[0,1,2,3,4].map(e).join(`
`),ce=e=>`    let upper = min(vec4f(z0.z, z1.z, z2.z, z3.z), vec4f(z1.w, z2.w, z3.w, z4.w));
${e===0?`    above = upper;
`:`    let own = min(lower, upper);
    let ends = min(rim, vec2f(z0.w, z4.z));
    slim = max(slim, ${G(z.thin)} * min(vec4f(ends.x, own.xyz), vec4f(own.yzw, ends.y)) - own);
${e>1?`    slim = max(slim, ${G(z.thin)} * min(above, own) - lately);
    above = lately;
`:``}    lately = own;
`}    lower = min(vec4f(z0.y, z1.y, z2.y, z3.y), vec4f(z1.x, z2.x, z3.x, z4.x));
    rim = vec2f(z0.x, z4.y);
`,le=(e,t)=>`(o + vec2f(${G(e*2)}, ${G(t*2)})) * ps`,ue=e=>e===0?`first.x`:e===4?`last.x`:`o.x + ${G(e*2)}`,de=.006,fe=1.25,pe=()=>`
${K}
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var depth: texture_depth_2d;
@group(0) @binding(2) var known: texture_2d<u32>;
@group(0) @binding(3) var past: texture_2d<f32>;
@group(0) @binding(4) var nearest: sampler;
@group(0) @binding(5) var felt: texture_storage_2d<r32uint, write>;
fn least(v: vec4f) -> f32 { return min(min(v.x, v.y), min(v.z, v.w)); }
fn most(v: vec4f) -> f32 { return max(max(v.x, v.y), max(v.z, v.w)); }
fn z(at: vec2f) -> vec4f { return textureGather(depth, nearest, at * u.perSmall); }

@compute @workgroup_size(4, 4) fn feel(@builtin(global_invocation_id) id: vec3u) {
  let square = id.xy >> vec2u(1u);
  let turn = (((square.x + square.y) & 1u) + 2u * (square.y & 1u) + u32(u.frame)) & 3u;
  if (u.keep == 0.0 || turn == 0u || any(vec2f(square * 8u) >= u.small)) { return; }
  // Its four fours of pixels, and those two pixels to every side.
  let o = vec2f(id.xy * 4u) + 1.0;
  let own = array<vec4f, 4>(z(o), z(o + vec2f(2.0, 0.0)), z(o + vec2f(0.0, 2.0)), z(o + 2.0));
  let l = array<vec4f, 2>(z(o - vec2f(2.0, 0.0)), z(o + vec2f(-2.0, 2.0)));
  let r = array<vec4f, 2>(z(o + vec2f(4.0, 0.0)), z(o + vec2f(4.0, 2.0)));
  let a = array<vec4f, 2>(z(o - vec2f(0.0, 2.0)), z(o + vec2f(2.0, -2.0)));
  let b = array<vec4f, 2>(z(o + vec2f(0.0, 4.0)), z(o + vec2f(2.0, 4.0)));
  var out = 0u;
  var need = 0u;
  var goes = 0u;
  var without = 0u;
  var rough = 0.0;
  var bright = 0.0;
  let sky = select(0u, 128u, min(min(least(own[0]), least(own[1])), min(least(own[2]), least(own[3]))) == 1.0);
  for (var i = 0u; i < 4u; i++) {
    let x = i & 1u;
    let y = i >> 1u;
    let q = own[i];
    let zl = select(own[y * 2u], l[y], x == 0u);
    let zr = select(r[y], own[y * 2u + 1u], x == 0u);
    let zu = select(own[x], a[x], y == 0u);
    let zd = select(b[x], own[2u + x], y == 0u);
    let front = least(q);
    // (The gun's: nothing is drawn there anyway. Its edge is.)
    if (most(q) < ${G(V)}) { continue; }
    let wide = min(zl, zr) * u.over.x + u.over.y;
    let high = min(zu, zd) * u.over.x + u.over.y;
    if (any(((q * u.over.x + u.over.y) * ${G(1/z.thin)} > min(wide, high)) & (q >= vec4f(${G(V)})))) { need = 1u; }
    let uv = (o + vec2f(f32(x), f32(y)) * 2.0 + u.jitter) * u.perSmall;
    let was = u.last * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, front, 1.0);
    let at = was.xy / was.z;
    let held = clamp(at, vec2f(0.0), vec2f(0.99999));
    let there = vec2i(held * u.size);
    let gone = (at - uv) * u.size;
    if (dot(gone, gone) >= ${G(z.stands)}) { goes = 1u; }
    let bits = textureLoad(known, there, 0).r;
    // (What was kept there is the nearest thing round it, or what lies behind that.)
    let over = vec3f(front, most(q), min(front, min(least(min(zl, zr)), least(min(zu, zd))))) * u.over.x + u.over.y;
    let far = max(unpack2x16float(bits & 0x7ff0u).x, 0.05);
    let off = abs(over * far / was.z - 1.0);
    var same = min(off.x, min(off.y, off.z)) < ${G(z.sameWithin)} + ${G(z.sameNear)} * over.x && (bits & 15u) >= ${z.trusted}u && bits < 0x8000u;
    if (front == 1.0) { same = far * over.x > 0.9; }
    if (!same || front < ${G(V)} || was.z <= 0.0 || any(at != clamp(at, vec2f(0.0), vec2f(1.0)))) { out += 1u; }
    let shown = textureGather(1, past, nearest, held);
    rough += most(shown) - least(shown);
    bright += dot(shown, vec4f(0.25));
    without = max(without, u32(textureLoad(past, there, 0).a * 3.0 + 0.5));
  }
  textureStore(felt, vec2i(id.xy), vec4u(out | (need << 3u) | (goes << 4u) | (without << 5u) | sky | (u32(rough * 1023.0 + 0.5) << 8u) | (u32(bright * 1023.0 + 0.5) << 20u), 0u, 0u, 0u));
}
`,me=()=>`
${K}
struct Args { corners: u32, squares: atomic<u32>, first: u32, base: u32 }
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var depth: texture_depth_2d;
@group(0) @binding(2) var felt: texture_2d<u32>;
@group(0) @binding(3) var stirred: texture_2d_array<u32>;
@group(0) @binding(4) var nearest: sampler;
@group(0) @binding(5) var<storage, read_write> args: Args;
@group(0) @binding(6) var<storage, read_write> list: array<u32>;
@group(0) @binding(7) var laid: texture_storage_2d<r32float, write>;
@group(0) @binding(8) var chosen: texture_storage_2d<r32uint, write>;
@compute @workgroup_size(16) fn pick(@builtin(global_invocation_id) id: vec3u) {
  let row = u32(ceil(u.small.x / ${G(8)}));
  if (id.x >= u32(u.squares)) { return; }
  let square = vec2u(id.x % row, id.x / row);
  let goes = u.keep > 0.0 && without(square);
  textureStore(chosen, vec2i(square), vec4u(select(0u, 1u, goes), 0u, 0u, 0u));
  if (!goes) { return; }
  list[atomicAdd(&args.squares, 1u)] = square.x | (square.y << 16u);
  // Its depth is laid aside: what isn't drawn is looked up by it.
  for (var i = 0; i < 16; i++) {
    let p = vec2i(square) * 8 + vec2i(i & 3, i >> 2u) * 2;
    let z = textureGather(depth, nearest, (vec2f(p) + 1.0) * u.perSmall);
    textureStore(laid, p + vec2i(0, 1), vec4f(z.x));
    textureStore(laid, p + 1, vec4f(z.y));
    textureStore(laid, p + vec2i(1, 0), vec4f(z.z));
    textureStore(laid, p, vec4f(z.w));
  }
}

fn without(square: vec2u) -> bool {
  let turn = (((square.x + square.y) & 1u) + 2u * (square.y & 1u) + u32(u.frame)) & 3u;
  if (turn == 0u) { return false; }
  let q = vec2i(square) * 2;
  let four = vec4u(textureLoad(felt, q, 0).r, textureLoad(felt, q + vec2i(1, 0), 0).r, textureLoad(felt, q + vec2i(0, 1), 0).r, textureLoad(felt, q + 1, 0).r);
  let any4 = four.x | four.y | four.z | four.w;
  // (Sky is all but free to draw, and a pixel of it drawn costs the large picture less than one that goes on.)
  if ((four.x & four.y & four.z & four.w & 128u) != 0u) { return false; }
  let out = dot(four & vec4u(7u), vec4u(1u));
  let runs = (four >> vec4u(5u)) & vec4u(3u);
  let run = max(max(runs.x, runs.y), max(runs.z, runs.w));
  let rough = f32(dot((four >> vec4u(8u)) & vec4u(4095u), vec4u(1u)));
  let bright = f32(dot(four >> vec4u(20u), vec4u(1u)));
  // (L. Yang et al., "Visually Lossless Content and Motion Adaptive Shading in Games", I3D 2019: what a coarser square loses goes
  // by how much its pixels differ, held against how bright they are.)
  let differ = rough / (bright + ${G(.8*1023)});
  let stands = (any4 & 16u) == 0u;
  let easy = stands || differ < ${G(z.plain)};
  if ((any4 & 8u) != 0u || out > ${z.outOf16}u || (turn == 2u && !easy) || (!stands && differ >= ${G(z.rich)}) || run >= select(${z.runs}u, ${z.runsStill}u, easy)) { return false; }
  // Something moved by itself here or in one of the squares round it, a frame ago?
  let middle = (vec2f(square) + 0.5) / vec2f(textureDimensions(stirred));
  let by = 0.5 / vec2f(textureDimensions(stirred));
  let round = textureGather(0, stirred, nearest, middle - by, ${y.moved}u) | textureGather(0, stirred, nearest, middle + by, ${y.moved}u) | textureGather(0, stirred, nearest, middle + vec2f(by.x, -by.y), ${y.moved}u) | textureGather(0, stirred, nearest, middle + vec2f(-by.x, by.y), ${y.moved}u);
  return (round.x | round.y | round.z | round.w) == 0u;
}
`,he=e=>e*_.length*v*4,ge=()=>new Uint32Array(_.flatMap(()=>[4,0,0,0])),j={buffer:{type:`uniform`}},M={buffer:{type:`storage`}},N={texture:{sampleType:`float`}},P={texture:{sampleType:`uint`}},_e={texture:{sampleType:`uint`,viewDimension:`2d-array`}},F={texture:{sampleType:`depth`}},ve={texture:{sampleType:`unfilterable-float`}},I={sampler:{type:`non-filtering`}},L=(e,t=`2d`)=>({storageTexture:{access:`write-only`,format:e,viewDimension:t}}),R=class{device;code;layout;pipe;kept=[];constructor(e,t,n,r){this.device=e,this.code=t,this.layout=e.createBindGroupLayout({entries:r.map((e,t)=>({binding:t,visibility:GPUShaderStage.COMPUTE,...e}))}),this.pipe=e.createComputePipeline({layout:e.createPipelineLayout({bindGroupLayouts:[this.layout]}),compute:{module:e.createShaderModule({code:t}),entryPoint:n}})}run(e,t,n,r=1){let i=this.kept.find(e=>e.key.every((e,n)=>e===t[n]));i||(i={key:t,group:this.device.createBindGroup({layout:this.layout,entries:t.map((e,t)=>({binding:t,resource:`size`in e&&`usage`in e?{buffer:e}:e}))})},this.kept=[i,...this.kept.slice(0,7)]),e.setPipeline(this.pipe),e.setBindGroup(0,i.group),e.dispatchWorkgroups(n,r)}forget(){this.kept.length=0}},ye=class{device;sorter;feels=null;picks=null;rests=null;nearest;pipes;make;args;list=null;again=null;times=2;tried=null;squares=0;none=ge();across=0;felt=null;stirred=null;chosen=null;nobody=null;asked=!1;constructor(e,t,n,r,i=`depth24plus`){this.device=e,this.sorter=new R(e,oe(r.kinds,r.skip&&r.rests!==!1&&r.thin!==!1),`sort`,[j,N,F,ve,I,M,M,L(`r32uint`,`2d-array`),P,N]),r.skip&&r.rests!==!1?this.rests=new g(e,!!r.swift,r.young!==!1,r.thin!==!1):r.skip&&(this.feels=new R(e,pe(),`feel`,[j,F,P,N,I,L(`r32uint`)]),this.picks=new R(e,me(),`pick`,[j,F,P,_e,I,M,M,L(`r32float`),L(`r32uint`)])),this.nearest=e.createSampler();let a=e.createPipelineLayout({bindGroupLayouts:[t]});this.make=(t,r)=>{let o=e.createShaderModule({code:t});return e.createRenderPipeline({layout:a,vertex:{module:o,entryPoint:`vs`},fragment:{module:o,entryPoint:`fs`,targets:n},primitive:{topology:`triangle-strip`},depthStencil:{format:i,depthWriteEnabled:r!==`sky`,depthCompare:`always`}})},this.pipes=_.filter(e=>r.skip||!e.startsWith(`on`)).map(e=>{let t=ae(e,r);return{kind:e,code:t,pipe:this.make(t,e)}}),this.args=e.createBuffer({size:this.none.byteLength,usage:GPUBufferUsage.INDIRECT|GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC})}resize(e,t){this.list?.destroy(),this.felt?.texture.destroy(),this.stirred?.texture.destroy(),this.chosen?.texture.destroy(),this.nobody?.texture.destroy(),this.across=e,this.squares=e*t,this.list=this.device.createBuffer({size:he(this.squares),usage:GPUBufferUsage.STORAGE});let n=(e,t,n=1)=>{let r=this.device.createTexture({size:[e,t,n],format:`r32uint`,usage:GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.TEXTURE_BINDING});return{texture:r,view:r.createView()}};this.felt=this.feels&&n(e*2,t*2),this.rests?.resize(e,t),this.stirred=n(e,t,Object.keys(y).length),this.chosen=n(e,t),this.nobody=n(1,1);for(let e of[this.sorter,this.feels,this.picks])e?.forget()}choose(e,t){let n=e.beginComputePass({timestampWrites:t.timing});this.rests?this.rests.choose(n,t,this.stirred.view):this.feels.run(n,[t.numbers,t.depth,t.known,t.past,this.nearest,this.felt.view],Math.ceil(this.across/2),Math.ceil(this.squares/this.across/2)),this.picks?.run(n,[t.numbers,t.depth,this.felt.view,this.stirred.view,this.nearest,t.args,t.list,t.laid,this.chosen.view],Math.ceil(this.squares/16)),n.end(),this.asked=!0}sort(e,t){this.device.queue.writeBuffer(this.args,0,this.none);let n=e.beginComputePass({timestampWrites:t.timing});this.sorter.run(n,[t.numbers,t.moves,t.depth,t.laid,this.nearest,this.args,this.list,this.stirred.view,this.asked?this.rests?.chosen??this.chosen.view:this.nobody.view,t.color],Math.ceil(this.across/4),Math.ceil(this.squares/this.across/4)),n.end(),this.asked=!1}draw(e){for(let{kind:t,pipe:n}of this.pipes){let r=_.indexOf(t)*16;if(this.again===t){e.setPipeline(this.tried??n);for(let t=1;t<this.times;t++)e.drawIndirect(this.args,r)}e.setPipeline(n),e.drawIndirect(this.args,r)}}dispose(){this.args.destroy(),this.list?.destroy(),this.felt?.texture.destroy(),this.stirred?.texture.destroy(),this.rests?.dispose(),this.chosen?.texture.destroy(),this.nobody?.texture.destroy()}},z={rim:.9,grown:4,still:96,moving:7,settles:30,haste:.37,hasteAt:175,busy:.02,cubic:.6,cubicLearned:.6,trust:.9,trustWithin:.16,calmTrust:.6,sameWithin:.06,sameNear:.05,sways:.35,stride:.06,slip:.06,off:.004,light:.08,lightAll:.16,miss:2,missLearned:1,forget:.9,forgetAt:.08,trusted:4,outOf16:2,thin:1.1,runs:2,runsStill:3,stands:.0025,plain:.02,rich:.12,back:.6,tint:.02,tintWide:.5,keen:.08,keenNarrow:1.2,keenMost:.08,apart:1.1},B={cubic:!0,cross:!0,deep:!0,sky:!0,kinds:!0,keen:!0,dither:!0,half:!1,skip:!1,learned:!0,tiles:!1,rests:!0},V=.3,H={none:0,sky:.0625,solid:.125,cut:.25,loose:.4375,swaying:.625,mover:.75},be=e=>`(abs(${e} - ${G(H.loose)}) < 0.05)`,U=V/2,W=z,G=e=>Number.isInteger(e)?e.toFixed(1):String(+e.toFixed(5)),K=`struct U {
  /** Where a point of this picture (x, y of clip space, depth, 1) lay in the last one: its place there (0 to 1, rows from the top) times w, and w. */
  last: mat4x3f,
  /** Large picture: pixels, one over them. */
  size: vec2f,
  texel: vec2f,
  /** Small one: the same, and how far aside of its pixels' middles it was sampled (px of its own). */
  small: vec2f,
  perSmall: vec2f,
  jitter: vec2f,
  /** How much more the shown picture stands out from what lies round it. */
  keen: f32,
  /** This frame's turn of the noise (tiles). */
  strew: f32,
  /** One over how far off a depth is: depth * x + y. */
  over: vec2f,
  /** The eye now, seen from where it was: px of the large picture times w, and w. */
  eye: vec3f,
  /** A sample's say by how far off it fell, to either side: x - y * distance, 0 to 1. */
  reach: vec2f,
  /** Samples a frame brings a pixel; the most a history counts where the picture moves. */
  share: f32,
  cap: f32,
  keep: f32,
  /** What the pictures of the motions holds in blue where it was written in this frame; 0: nothing moves. */
  moves: f32,
  frame: f32,
  /** Pixels of the small picture a pixel of the large one is wide and high; how many squares there are (tiles). */
  step: vec2f,
  squares: f32,
  spare: f32,
  /** What the noise goes by across the small picture's pixels, and down (tiles). */
  grain: vec2f,
  /** What was learned (netRows in gussNet.ts). */
  net: array<vec4f, 16>,
}
`;function xe(e){let t=e.half?`f16`:`f32`,n=e.half?`vec3h`:`vec3f`,r=e.half?`vec2h`:`vec2f`,i=e.half?`vec4h`:`vec4f`,a=t=>e.half?`${G(t)}h`:G(t);return`${e.half?`enable f16;
`:``}
${K}@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var color: texture_2d<f32>;
@group(0) @binding(2) var depth: texture_depth_2d;
@group(0) @binding(3) var mv: texture_2d<f32>;
@group(0) @binding(4) var past: texture_2d<f32>;
@group(0) @binding(5) var known: texture_2d<u32>;
@group(0) @binding(6) var nearest: sampler;
@group(0) @binding(7) var linear: sampler;
${e.skip?`@group(0) @binding(8) var laid: texture_2d<f32>;
`:``}${e.learned?l:``}
struct V { @builtin(position) at: vec4f, @location(0) uv: vec2f, @location(1) was: vec3f }
@vertex fn vs(@builtin(vertex_index) i: u32) -> V {
  let p = vec2f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0);
  var o: V;
  o.at = vec4f(p, 0.0, 1.0);
  o.uv = vec2f(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  // (Linear over the picture: worked out at its corners, a depth's part added in each pixel.)
  o.was = u.last * vec4f(p, 0.0, 1.0);
  return o;
}

struct O {
  @location(0) shown: vec4f,
  @location(1) past: vec4f,
  @location(2) known: u32,
  @builtin(frag_depth) depth: f32,
}

fn least(v: vec4f) -> f32 { return min(min(v.x, v.y), min(v.z, v.w)); }
fn most(v: vec4f) -> f32 { return max(max(v.x, v.y), max(v.z, v.w)); }
fn told(uv: vec2f) -> ${n} { return ${n}(textureSampleLevel(past, linear, uv, 0.0).rgb); }

// The history there, and how much more it is to stand out from what lies round it (brightness; nothing of what hardly does):
// read between its pixels, 4 x 4 of them in five reads, one after another (all five waited for at once are more than an
// integrated card has room for).
fn finer(uv: vec2f, went: f32) -> ${i} {
  var own: ${n};
  var about: ${t};
  if (went > 1e-4) {
    // What lies between two pixels, and so much more of it as it stands out from the two beyond them: those weighed so that a
    // slope cancels, wherever between the pixels it is asked for (Lagrange's cubic is this with a half for the sharpness).
    let p = uv * u.size - 0.5;
    let c = floor(p);
    let f = p - c;
    let s = ${G(e.learned?W.cubicLearned:W.cubic)} * f * (1.0 - f);
    let w12 = 1.0 + s;
    let far = f * ${G(1/3)} + ${G(1/3)};
    let near = 1.0 - far;
    // (What they add up to: (1 + x) (1 + y) - (1 + x) y - (1 + y) x.)
    let k = 1.0 / (1.0 - s.x * s.y);
    own = told(uv) * ${t}(w12.x * w12.y * k);
    var t = told(vec2f(uv.x, (c.y - 0.5) * u.texel.y));
    own -= t * ${t}(w12.x * s.y * near.y * k);
    about = t.y * ${t}(near.y);
    t = told(vec2f(uv.x, (c.y + 2.5) * u.texel.y));
    own -= t * ${t}(w12.x * s.y * far.y * k);
    about += t.y * ${t}(far.y);
    t = told(vec2f((c.x - 0.5) * u.texel.x, uv.y));
    own -= t * ${t}(w12.y * s.x * near.x * k);
    about += t.y * ${t}(near.x);
    t = told(vec2f((c.x + 2.5) * u.texel.x, uv.y));
    own -= t * ${t}(w12.y * s.x * far.x * k);
    about += t.y * ${t}(far.x);
    own = clamp(own, ${n}(${a(0)}), ${n}(${a(1)}));
    about = own.y - about * ${a(.5)};
  } else {
    // In a still picture the pixel as it is${e.keen?`, and the four beside it in two gathers.
    let a = ${i}(textureGather(1, past, nearest, uv + 0.5 * u.texel));
    let b = ${i}(textureGather(1, past, nearest, uv - 0.5 * u.texel));
    own = told(uv);
    about = own.y - ${a(.25)} * (a.x + a.z + b.x + b.z);`:`.
    own = told(uv);
    about = ${a(0)};`}
  }
  return ${i}(own, clamp(${t}(u.keen) * about * clamp(abs(about) * ${a(50)} / (own.y + ${a(.01)}) - ${a(.5)}, ${a(0)}, ${a(1)}), ${a(-W.keenMost)}, ${a(W.keenMost)}));
}

// How far off a thing is (one over it), to 1 %, in the last four bits how many frames it has; the sign: it moves by itself.
fn remember(near: f32, frames: f32, strides: bool) -> u32 {
  return ((pack2x16float(vec2f(1.0 / near, 0.0)) + 8u) & 0x7ff0u) | u32(clamp(frames, 1.0, 15.0)) | select(0u, 0x8000u, strides);
}

fn depthAt(far: f32) -> f32 { return clamp((1.0 / far - u.over.y) / u.over.x, 0.0, 1.0); }

@fragment fn fs(v: V) -> O {
  var o: O;
  // (In this order for the card's sake: what is held while the history is read costs registers, and past 128 of them an
  // integrated card works on eight pixels at once instead of sixteen. So the frame's own colour comes last.)
  // Where this pixel lies in the small picture, the sample nearest to it, and the corner of its square nearest to the pixel:
  // round that corner lie the four samples that say something of it.
  let px = v.uv * u.small - u.jitter;
  let n = floor(px);
  let side = step(n + 0.5, px);
  let corner = (n + side) * u.perSmall;
${e.skip?`  var z = textureGather(depth, nearest, corner);
  // Some were not drawn: the still world is as far off there as it was found to be when they were left out.
  let drawn = abs(z - ${G(U)}) > vec4f(1e-5);
  if (!all(drawn)) { z = select(textureGather(0, laid, nearest, corner), z, drawn); }
  let pair = select(drawn.xy, drawn.wz, side.y > 0.5);
  let left = !select(pair.y, pair.x, side.x > 0.5);
`:`  let z = textureGather(depth, nearest, corner);
`}  let row = select(z.xy, z.wz, side.y > 0.5);
  let d = select(row.y, row.x, side.x > 0.5);
  // Some of the four were not drawn: nothing may be mixed from between them.
  var beside = ${e.skip?`!all(drawn)`:`false`};
  // On a face the depth right at the pixel (it is straight across the screen there).
  let t = px - n - side + 0.5;
  var face = mix(mix(z.w, z.z, t.x), mix(z.x, z.y, t.x), t.y);
  let g = ${i}(textureGather(1, color, nearest, corner));
  // (What lies between them right here: worked out now, for all four would be in the way as long as the history is read.)
  let amid = mix(mix(g.w, g.z, ${t}(t.x)), mix(g.x, g.y, ${t}(t.x)), ${t}(t.y));
${e.learned?`  let two = select(g.xy, g.wz, side.y > 0.5);
  let mine = select(two.y, two.x, side.x > 0.5);
`:``}  var front = least(z);
  var behind = most(z);
${e.skip?`  var lo = ${t}(least(select(vec4f(1.0), vec4f(g), drawn)));
  var hi = ${t}(most(select(vec4f(0.0), vec4f(g), drawn)));
`:`  var lo = min(min(g.x, g.y), min(g.z, g.w));
  var hi = max(max(g.x, g.y), max(g.z, g.w));
`}${e.cross?`  // The three samples on the other side as well: the whole cross round the nearest one.
  let across = (n + 1.0 - side) * u.perSmall;
${e.deep&&!e.skip?``:`  var z2 = vec4f(1.0);
`}  let g2 = ${i}(textureGather(1, color, nearest, across));
${e.skip?`  z2 = textureGather(depth, nearest, across);
  let drawn2 = abs(z2 - ${G(U)}) > vec4f(1e-5);
  if (!all(drawn2)) { z2 = select(textureGather(0, laid, nearest, across), z2, drawn2); }
  lo = min(lo, ${t}(least(select(vec4f(1.0), vec4f(g2), drawn2))));
  hi = max(hi, ${t}(most(select(vec4f(0.0), vec4f(g2), drawn2))));
`:`  lo = min(lo, min(min(g2.x, g2.y), min(g2.z, g2.w)));
  hi = max(hi, max(max(g2.x, g2.y), max(g2.z, g2.w)));
`}${e.deep?`  // (As far as the range reaches, so far the nearer thing takes the history along: where it reached further, a pixel beside
  // an edge that moved took what the edge had left there for its own.)
${e.skip?``:`  let z2 = textureGather(depth, nearest, across);
`}  front = min(front, least(z2));
  behind = max(behind, most(z2));
`:``}`:``}  if (front < ${G(V)}) {
    // The gun stands before some of them: nothing of the world was drawn there.
    let open = z >= vec4f(${G(V)});
    front = least(select(vec4f(1.0), z, open));
    behind = most(select(vec4f(0.0), z, open));
    face = front;
    let seen = open${e.skip?` & drawn`:``};
    beside = !all(seen);
    lo = ${t}(least(select(vec4f(1.0), vec4f(g), seen)));
    hi = ${t}(most(select(vec4f(0.0), vec4f(g), seen)));
    if (d < ${G(V)}) {
      // Before this one. What lay here goes on with the view, as far off as it was, and shows again when the gun is gone.
      let far = unpack2x16float(textureLoad(known, vec2i(v.at.xy), 0).r & 0x7ff0u).x;
      var was = v.was + u.last[2] * depthAt(max(far, 0.05));
      let there = textureLoad(known, vec2i(clamp(was.xy / was.z, vec2f(0.0), vec2f(0.99999)) * u.size), 0).r;
      let z1 = depthAt(max(unpack2x16float(there & 0x7ff0u).x, 0.05));
      was = v.was + u.last[2] * z1;
      let uv = was.xy / was.z;
      if (u.keep > 0.0 && (there & 15u) != 0u && all(uv == clamp(uv, vec2f(0.0), vec2f(1.0)))) {
        let c = vec4f(vec3f(told(uv)), 1.0);
        o.shown = c;
        o.past = c;
        o.known = there & 0x7fffu;
        o.depth = z1;
        return o;
      }
      // Nothing is known of it: whatever is drawn beside the gun.
    }
  }
${e.skip?`  if (left) {
    lo = ${a(0)};
    hi = ${a(1)};
  }
`:``}  let over = vec2f(front, behind) * u.over.x + u.over.y;
  let edge = over.x > over.y * ${G(W.apart)} || d < ${G(V)};
  // The large picture's depth. (Behind the gun and nothing known of it: as far off as what shows beside it.)
  o.depth = select(face, select(d, front, d < ${G(V)}), edge);
  let was = v.was + u.last[2] * select(face, front, edge);
  let iw = 1.0 / was.z;
  var uv = was.xy * iw;
  var strides = false;
  var asked = u.moves > 0.0 && front < 1.0${e.skip?` && !left`:``};
${e.kinds?`  // (Its colour is read once more at the end: held until then it would take the room of eight registers.)
  if (asked && !edge) { asked = textureLoad(color, vec2i(clamp(px, vec2f(0.0), u.small - 1.0)), 0).a > 0.5; }
`:``}  if (asked) {
    // What moves by itself: where it was, written where it shows.
${e.cross&&e.deep?`    let other = front != least(z);
    let q = select(z, z2, other);
    let at = select(n + side, n + 1.0 - side, other);
`:`    let q = z;
    let at = n + side;
`}    let which = select(vec2f(0.0), vec2f(1.0), vec2<bool>(front == q.w || front == q.x, front == q.w || front == q.z));
    let m = textureLoad(mv, vec2i(clamp(at - which, vec2f(0.0), u.small - 1.0)), 0);
    if (m.a > 0.5 && m.b == u.moves) {
      let to = v.uv + vec2f(m.x, -m.y);
      let own = (to - uv) * u.size;
      strides = dot(own, own) > ${G(W.stride)};
      uv = to;
    }
  }
  // How many frames of the history count here (none: 0), what they are worth, and the history.
  var age = 0.0;
  var held = 0.0;
  o.known = remember(over.x, 1.0, strides);
  var h = ${n}(${a(0)});
${e.keen?`  var relief = 0.0;
`:``}  // What the frame's own sample says of this pixel, and how much of it is what lies between the samples: half, and all of it, where
  // there is nothing yet to fill up from.
  var say = 0.5;
  var between = 1.0;
  if (u.keep > 0.0 && was.z > 0.0 && all(uv == clamp(uv, vec2f(0.0), vec2f(1.0)))) {
    let there = vec2i(uv * u.size * 0.99999);
    let bits = textureLoad(known, there, 0).r;
    age = f32(bits & 15u);
    if (bits >= 0x8000u && !strides) { age = 0.0; }
    let far = max(unpack2x16float(bits & 0x7ff0u).x, 0.05) * iw;
${e.sky?`    // Sky that was sky. (Asked of the history too: a pole that all four samples fell beside stands there still.)
    if (front == 1.0 && far * was.z * over.x > 0.9) {
      age = 0.0;
    }
`:``}    if (age > 0.0) {
      // As far off as one of the two things that show here would have been?
      let share = abs(over * far - 1.0);
      let same = min(share.x, share.y) < ${G(W.sameWithin)} + ${G(W.sameNear)} * over.x;
      var missed = false;
      if (!same && age > 1.5 && !strides) {
        // Another thing than was here. Can the view's own movement have brought it out (have the two gone apart on the screen)?
        // If not, a wire or a slat that this frame's samples fell beside.
        let slip = (u.eye.xy - uv * u.size * u.eye.z) * (1.0 / far - over.x) * iw;
        missed = dot(slip, slip) < ${G(W.slip)};
      }
      if (same || missed || strides) {
${e.kinds?`        // A blade of grass in the wind tells nobody where it was: held against a long memory it comes apart.
        let kind = textureLoad(color, vec2i(clamp(px, vec2f(0.0), u.small - 1.0)), 0).a;
        if (${be(`kind`)}) { age = min(age, max(${G(W.sways)} / over.x, 1.0)); }
`:``}        let gone = (uv - v.uv) * u.size;
        let went = dot(gone, gone);
        // (Settled before the history is read, and in few numbers: every one that is held meanwhile costs two registers.)
        // What stood there: something else, what was missed, an edge, a surface.
        let stood = select(select(0.0, 1.0, missed), select(3.0, 2.0, edge), same);
        // 1 in a still picture, 0 in one that moves by more than a fifth of a pixel, or where two things show side by side.
        let calm = select(exp2(-went * ${G(W.settles*Math.LOG2E)}), 0.0, edge);
        // The nearest thing stays in mind while it is missed (minus), a little less every time.
        let near = select(over.x, -1.0 / far, missed && far * over.x < 1.0);
        ${e.cubic?`if (hi - lo > ${a(W.busy)} * hi) {
          let own = finer(uv, went);
          h = own.rgb;${e.keen?`
          relief = f32(own.a);`:``}
        } else {
          h = told(uv);
        }`:`h = told(uv);`}
        let g1 = clamp(h.y, lo, hi);
        let gap = abs(h.y - g1);
        // How much of what the range takes off is given back.
        var trust = ${a(0)};
        if (gap > ${a(W.off)} * hi) {
          let by = gap / (hi + ${a(.01)});
          if (!strides) {
            if (stood > 2.0) { age = min(age, mix(15.0, 1.0, clamp((f32(by) - ${G(W.light)}) * ${G(1/(W.lightAll-W.light))}, 0.0, 1.0))); }
            trust = ${a(W.trust)} - by * ${a(W.trust/W.trustWithin)} + ${t}(${G(W.calmTrust)} * calm);
          } else {
            age *= 1.0 - ${G(W.forget)} * min(${G(1/W.forgetAt)} * f32(by), 1.0);
            trust = ${a(-9)};
          }
        }
        o.known = remember(abs(near), age + ${e.skip?`select(1.0, 0.0, left)`:`1.0`} - select(0.0, ${G(e.learned?W.missLearned:W.miss)}, near < 0.0), strides);
        held = min(select(age, ${G(W.still)}, age > 14.5) * u.share, mix(u.cap, ${G(W.still)} * u.share, calm)) * (1.0 - ${G(W.haste)} * went / (went + ${G(W.hasteAt)}));
${e.learned?`        // What was learned (of a picture that moves: in a still one it held on to what had changed).
        var more = vec4f(0.0);
        if (hi - lo > ${a(W.busy)} * hi && !strides${e.skip?` && !left`:``}) {
          let bright = 1.0 / (f32(hi) + 0.01);
          let pace = paceOf(went);
          let aside = fract(px) - 0.5;
          var near = saturate(1.0 - vec2f(f32(abs(h.y - mine)), f32(gap)) * bright);
          near *= near;
          near *= near;
          let lean = leanOf(pace) + select(select(vec4f(0.0), u.net[14], stood == 2.0), u.net[12], stood == 1.0);
          let says = saysOf(pace) + select(select(vec4f(0.0), u.net[15], stood == 2.0), u.net[13], stood == 1.0);
          more = learned(vec4f(f32(hi - lo) * bright, near, dot(aside, aside)), lean, says) * (1.0 - calm);
        }
`:``}        let g2 = mix(g1, h.y, clamp(trust${e.learned?` + ${t}(more.y)`:``}, ${a(0)}, ${a(1)}));
${e.learned?`        held *= exp2(more.z);
`:``}        // By how far off it fell: all, or nothing. (A young pixel fills up from what lies between them.)
        let inside = clamp(u.reach.x - abs(fract(px) - 0.5) * u.reach.y, vec2f(0.0), vec2f(1.0));
        let young = clamp(1.0 - age * ${G(1/W.grown)}, 0.0, 1.0);
        say = ${e.learned?`max(mix(inside.x * inside.y, 0.5, young) + more.x, 0.0) + 1e-6`:`mix(inside.x * inside.y, 0.5, young)`};
        between = ${e.learned?`clamp(young + more.w, 0.0, 1.0)`:`young`};
${e.keen?`        relief *= 1.0 - young;
`:``}${W.back>0?`        var amends = ${n}(${a(0)});
        if (hi - lo > ${a(W.busy)} * hi && age > 3.5 && !strides${e.skip?` && !left`:``}) {
          // The sample didn't fall on the pixel but beside it. What the history has there is held against it, not what it has here:
          // M. Irani, S. Peleg, "Improving Resolution by Image Registration", 1991 (the back-projection of what is still wrong).
          let there = told(uv + (0.5 - fract(px)) * u.perSmall);
          amends = clamp((h - there) * ${a(W.back)}, ${n}(lo - hi), ${n}(hi - lo));
        }
`:``}        h = ${n}(h.x - h.y, g2, h.z - h.y);
${W.back>0?`        h += ${n}(amends.x - amends.y, amends.y, amends.z - amends.y) * ${t}(say / max(held, 0.1));
`:``}      } else {
        // Come out from behind something: nothing of the history is of this.
        age = 0.0;
      }
    }
  }
  var c = ${n}(${a(0)});
${e.skip?`  var count = 0.0;
  if (left) {
    // Nothing of this frame: the history as it lies there, and in its last two bits how many frames in a row that makes.
    // (Where it knew nothing of it, whatever it has.)
    if (age > 0.0) { c = ${n}(h.x + h.y, h.y, h.z + h.y); } else { c = told(uv); }
    count = textureLoad(past, vec2i(clamp(uv, vec2f(0.0), vec2f(0.99999)) * u.size), 0).a + ${G(1/3)};
  } else {
`:``}  if (held > 0.0 || beside) {
    c = ${n}(textureLoad(color, vec2i(clamp(px, vec2f(0.0), u.small - 1.0)), 0).rgb);
    // The history's tint, as far from the sample's as the range beside it is wide.
    let own = c.xz - c.yy;
    let wide = ${r}((hi - lo) * ${a(W.tintWide)} + ${a(W.tint)});
    h = ${n}(h.y + own.x + clamp(h.x - own.x, -wide.x, wide.x), h.y, h.y + own.y + clamp(h.z - own.y, -wide.y, wide.y));
  }
  if (!beside) {
    // What lies between the samples: by the four greens round the pixel, its tint the nearest one's; where there is nothing yet, all of it.
    if (held > 0.0) { c += (amid - c.y) * ${t}(between); }
    else { c = ${n}(textureSampleLevel(color, linear, px * u.perSmall, 0.0).rgb); }
  }
  c = (c * ${t}(say) + h * ${t}(held)) / ${t}(say + held);
${e.skip?`  }
`:``}  o.shown = vec4f(vec3f(c)${e.keen?` + relief`:``}, 1.0);
${e.dither?`  // (Half a step at most to either side, another pattern every frame: 10 bits hold more over the frames.)
  let q = fract(52.9829189 * fract(dot(v.at.xy + u.frame * 5.588238, vec2f(0.06711056, 0.00583715))));
  o.past = vec4f(vec3f(c) + (q - 0.5) * ${G(1/1023)}, ${e.skip?`count`:`1.0`});`:`  o.past = vec4f(vec3f(c), ${e.skip?`count`:`1.0`});`}
  return o;
}
`}var Se=(e=!0)=>`
${K}
struct Args { corners: u32, squares: atomic<u32>, first: u32, base: u32 }
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var depth: texture_depth_2d;
@group(0) @binding(2) var known: texture_2d<u32>;
@group(0) @binding(3) var before: texture_2d<f32>;
@group(0) @binding(4) var nearest: sampler;
@group(0) @binding(5) var<storage, read_write> args: Args;
@group(0) @binding(6) var<storage, read_write> list: array<u32>;
@group(0) @binding(7) var past: texture_2d<f32>;
@group(0) @binding(8) var laid: texture_storage_2d<r32float, write>;

// Of a square: how many of its sixteen fours of pixels fall out, whether it is to be drawn whatever they say, how far its
// picture moves (px a frame, squared, times 4096), how many frames in a row a part of it has gone without, and the answer.
var<workgroup> out: atomic<u32>;
var<workgroup> need: atomic<u32>;
var<workgroup> moved: atomic<u32>;
var<workgroup> without: atomic<u32>;
// How much its pixels differ from their neighbours, and how bright they are (sums, times 4096).
var<workgroup> rough: atomic<u32>;
var<workgroup> bright: atomic<u32>;
var<workgroup> leave: u32;

fn least(v: vec4f) -> f32 { return min(min(v.x, v.y), min(v.z, v.w)); }
fn most(v: vec4f) -> f32 { return max(max(v.x, v.y), max(v.z, v.w)); }
fn moves(at: vec2f) -> bool {
  let p = at * u.perSmall;
${e?`  // What may move by itself was there: did it? (A car that is parked goes on like a house.)
  if (most(textureGather(3, before, nearest, p)) < 0.7) { return false; }
`:``}  return textureLoad(known, vec2i(clamp(p, vec2f(0.0), vec2f(0.9999)) * u.size), 0).r >= 0x8000u;
}

@compute @workgroup_size(4, 4) fn choose(@builtin(workgroup_id) square: vec3u, @builtin(local_invocation_id) at: vec3u, @builtin(local_invocation_index) i: u32) {
  // Whose turn it is: of two by two squares one a frame, and the one across from it two frames later.
  let turn = (((square.x + square.y) & 1u) + 2u * (square.y & 1u) + u32(u.frame)) & 3u;
  if (u.keep == 0.0 || turn == 0u) { return; }
  // Four pixels each: how far off they are, and those two pixels to every side.
  let q = vec2i((square.xy * 4u + at.xy) * 2u);
  let c = vec2f(q) + 1.0;
  let z = textureGather(depth, nearest, c * u.perSmall);
  let zl = textureGather(depth, nearest, (c - vec2f(2.0, 0.0)) * u.perSmall);
  let zr = textureGather(depth, nearest, (c + vec2f(2.0, 0.0)) * u.perSmall);
  let zu = textureGather(depth, nearest, (c - vec2f(0.0, 2.0)) * u.perSmall);
  let zd = textureGather(depth, nearest, (c + vec2f(0.0, 2.0)) * u.perSmall);
  let front = least(z);
  // (The gun's: nothing is drawn there anyway. Its edge is.)
  if (most(z) >= ${G(V)}) {
    let own = (z * u.over.x + u.over.y) * ${G(1/W.thin)};
    let wide = min(zl, zr) * u.over.x + u.over.y;
    let high = min(zu, zd) * u.over.x + u.over.y;
    // (Bigger is nearer. The gun's own pixels are nobody's thin thing.)
    if (any((own > min(wide, high)) & (z >= vec4f(${G(V)})))) { atomicAdd(&need, 1u); }
    let uv = (c + u.jitter) * u.perSmall;
    let was = u.last * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, front, 1.0);
    let to = was.xy / was.z;
    let there = vec2i(clamp(to, vec2f(0.0), vec2f(0.99999)) * u.size);
    let gone = (to - uv) * u.size;
    atomicMax(&moved, u32(min(dot(gone, gone), 1e5) * 4096.0));
    let bits = textureLoad(known, there, 0).r;
    // (What was kept there is the nearest thing round it, or what lies behind that.)
    let over = vec3f(front, most(z), min(front, min(least(min(zl, zr)), least(min(zu, zd))))) * u.over.x + u.over.y;
    let far = max(unpack2x16float(bits & 0x7ff0u).x, 0.05);
    let off = abs(over * far / was.z - 1.0);
    var same = min(off.x, min(off.y, off.z)) < ${G(W.sameWithin)} + ${G(W.sameNear)} * over.x && (bits & 15u) >= ${W.trusted}u && bits < 0x8000u;
    if (front == 1.0) { same = far * over.x > 0.9; }
    if (!same || front < ${G(V)} || was.z <= 0.0 || any(to != clamp(to, vec2f(0.0), vec2f(1.0)))) { atomicAdd(&out, 1u); }
    let shown = textureGather(1, past, nearest, clamp(to, vec2f(0.0), vec2f(1.0)));
    atomicAdd(&rough, u32((most(shown) - least(shown)) * 4096.0));
    atomicAdd(&bright, u32(dot(shown, vec4f(1024.0))));
    if ((i & 5u) == 0u) { atomicMax(&without, u32(textureLoad(past, there, 0).a * 3.0 + 0.5)); }
  }
  // Over the square and as much again round it, for what is some pixels wide.
  let round = vec2f(square.xy * 8u) - ${G(8)} + vec2f(at.xy) * 6.0 + 2.0;
  if (moves(round) || moves(round + 3.0)) { atomicAdd(&need, 1u); }
  workgroupBarrier();
  if (i == 0u) {
    let differ = f32(atomicLoad(&rough)) / (f32(atomicLoad(&bright)) + ${G(3276.8)});
    // (L. Yang et al., "Visually Lossless Content and Motion Adaptive Shading in Games", I3D 2019: what a coarser square loses goes
    // by how much its pixels differ, held against how bright they are.)
    let stands = atomicLoad(&moved) < ${Math.round(W.stands*4096)}u;
    let easy = stands || differ < ${G(W.plain)};
    // (All of a square: with none allowed a pixel in twenty-five that falls out holds back half of them.)
    if (atomicLoad(&need) == 0u && atomicLoad(&out) <= ${W.outOf16}u && (turn != 2u || easy) && (stands || differ < ${G(W.rich)})
      && atomicLoad(&without) < select(${W.runs}u, ${W.runsStill}u, easy)) {
      leave = 1u;
      list[atomicAdd(&args.squares, 1u)] = square.x | (square.y << 16u);
    }
  }
  if (workgroupUniformLoad(&leave) == 1u) {
    textureStore(laid, q + vec2i(0, 1), vec4f(z.x));
    textureStore(laid, q + 1, vec4f(z.y));
    textureStore(laid, q + vec2i(1, 0), vec4f(z.z));
    textureStore(laid, q, vec4f(z.w));
  }
}
`,Ce=`
${K}
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var<storage, read> list: array<u32>;
@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> @builtin(position) vec4f {
  let s = vec2f(f32(list[i] & 0xffffu), f32(list[i] >> 16u));
  let c = vec2f(f32(v == 1u || v == 3u || v == 4u), f32(v == 2u || v == 4u || v == 5u));
  let p = min((s + c) * 8.0, u.small) * u.perSmall;
  return vec4f(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, ${G(U)}, 1.0);
}
@fragment fn fs() {}
`;function q(e,t){let n=0;for(let r=1/t;e>0;r/=t,e=Math.floor(e/t))n+=e%t*r;return n}var we=208,Te=we+256,Ee=class{device;pipe;layout;nearest;linear;buffer;data=new Float32Array(Te/4);still;pasts=[];groups=new Map;groupsFor=[];at=0;frame=0;phases=8;w=0;h=0;sw=0;sh=0;laid=null;tiles=null;skip=null;options;constructor(e,t,n=B,r=`depth24plus`){this.device=e;let i=this.options={...n,half:n.half&&e.features.has(`shader-f16`)},a=(e,t)=>({binding:e,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:t}});this.layout=e.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:`uniform`,minBindingSize:Te}},a(1,`float`),a(2,`depth`),a(3,`float`),a(4,`float`),a(5,`uint`),{binding:6,visibility:GPUShaderStage.FRAGMENT,sampler:{type:`non-filtering`}},{binding:7,visibility:GPUShaderStage.FRAGMENT,sampler:{type:`filtering`}},...i.skip?[a(8,`unfilterable-float`)]:[],...i.tiles?[{binding:10,visibility:GPUShaderStage.VERTEX,buffer:{type:`read-only-storage`}},{binding:11,visibility:GPUShaderStage.FRAGMENT,storageTexture:{access:`write-only`,format:`r32uint`,viewDimension:`2d-array`}}]:[]]}),this.begins=/^(arm|qualcomm|img-tec|apple|samsung|broadcom)$/.test(e.adapterInfo?.vendor??``)?`clear`:`load`;let o=[{format:t},{format:`rgb10a2unorm`},{format:`r16uint`}],s=e.createShaderModule({code:xe(i)});if(this.pipe=e.createRenderPipeline({layout:e.createPipelineLayout({bindGroupLayouts:[this.layout]}),vertex:{module:s,entryPoint:`vs`},fragment:{module:s,entryPoint:`fs`,targets:o},primitive:{topology:`triangle-list`},depthStencil:{format:r,depthWriteEnabled:!0,depthCompare:`always`}}),this.nearest=e.createSampler({magFilter:`nearest`,minFilter:`nearest`}),this.linear=e.createSampler({magFilter:`linear`,minFilter:`linear`}),this.buffer=e.createBuffer({size:Te,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.still=e.createTexture({size:[1,1],format:`rgba16float`,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST}),i.tiles&&(this.tiles=new ye(e,this.layout,o,i,r)),!i.skip)return;let c=e.createShaderModule({code:Ce});this.skip={choose:e.createComputePipeline({layout:`auto`,compute:{module:e.createShaderModule({code:Se(i.kinds)}),entryPoint:`choose`}}),leave:e.createRenderPipeline({layout:`auto`,vertex:{module:c,entryPoint:`vs`},fragment:{module:c,entryPoint:`fs`,targets:[{format:t,writeMask:0}]},primitive:{topology:`triangle-list`},depthStencil:{format:`depth24plus`,depthWriteEnabled:!0,depthCompare:`always`}}),args:e.createBuffer({size:16,usage:GPUBufferUsage.INDIRECT|GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC}),list:null,groups:new Map,leaves:null}}choose(e,t,n,r,i,a){let{skip:o,device:s}=this;if(!o)return;let[c,l]=[Math.ceil(this.sw/8),Math.ceil(this.sh/8)];if((!o.list||o.list.size<c*l*4)&&(o.list?.destroy(),o.list=s.createBuffer({size:c*l*4,usage:GPUBufferUsage.STORAGE}),o.groups.clear(),o.leaves=s.createBindGroup({layout:o.leave.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.buffer}},{binding:1,resource:{buffer:o.list}}]})),s.queue.writeBuffer(o.args,0,new Uint32Array([6,0,0,0])),this.tiles){let{knownView:n,colourView:r}=this.pasts[this.at];this.tiles.choose(e,{numbers:this.buffer,depth:t,known:n,past:r,before:i,laid:this.laid.view,args:o.args,list:o.list,timing:a});return}let u=`${r},${this.at}`,d=o.groups.get(u);if(d?.depth!==t||d.before!==n){let e=[{buffer:this.buffer},t,this.pasts[this.at].knownView,n,this.nearest,{buffer:o.args},{buffer:o.list},this.pasts[this.at].colourView,this.laid.view].map((e,t)=>({binding:t,resource:e})).filter(e=>this.options.kinds||e.binding!==3);d={group:s.createBindGroup({layout:o.choose.getBindGroupLayout(0),entries:e}),depth:t,before:n},o.groups.set(u,d)}let f=e.beginComputePass({timestampWrites:a});f.setPipeline(o.choose),f.setBindGroup(0,d.group),f.dispatchWorkgroups(c,l),f.end()}leaveOut(e){let{skip:t}=this;t?.leaves&&(e.setPipeline(t.leave),e.setBindGroup(0,t.leaves),e.drawIndirect(t.args,0))}resize(e,t,n,r){if(e===this.w&&t===this.h&&n===this.sw&&r===this.sh)return!1;[this.w,this.h,this.sw,this.sh]=[e,t,n,r];let i=n/e;this.phases=Math.ceil(8/(i*i)),this.data.set(c(i),we/4);for(let e of this.pasts)e.colour.destroy(),e.known.destroy();if(this.pasts=[0,1].map(()=>{let n=n=>this.device.createTexture({size:[e,t],format:n,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),[r,i]=[n(`rgb10a2unorm`),n(`r16uint`)];return{colour:r,known:i,colourView:r.createView(),knownView:i.createView()}}),this.laid?.texture.destroy(),this.skip||this.tiles){let e=this.device.createTexture({size:this.skip?[n,r]:[1,1],format:`r32float`,usage:GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.TEXTURE_BINDING});this.laid={texture:e,view:e.createView()}}return this.tiles?.resize(Math.ceil(n/8),Math.ceil(r/8)),this.groups.clear(),this.skip?.groups.clear(),!0}jitter(){if(this.options.skip){let[e,t]=[(this.frame>>2)%16+1,this.frame&3];return[(q(e,2)+(t===1||t===2?.5:0))%1-.5,(q(e,3)+(t>1?.5:0))%1-.5]}let e=this.frame%this.phases+1;return[q(e,2)-.5,q(e,3)-.5]}pour(e,t){this.write(t);let n=this.pasts[this.at],r=this.pasts[1-this.at],i=t.moves??this.stillView,a=[t.color,t.depth,i];a.some((e,t)=>e!==this.groupsFor[t])&&(this.groups.clear(),this.groupsFor=a);let o=this.groups.get(n.colourView);o||(o=this.device.createBindGroup({layout:this.layout,entries:[...[{buffer:this.buffer},t.color,t.depth,i,n.colourView,n.knownView,this.nearest,this.linear].map((e,t)=>({binding:t,resource:e})),...this.skip?[{binding:8,resource:this.laid.view}]:[],...this.tiles?[{binding:10,resource:{buffer:this.tiles.list}},{binding:11,resource:this.tiles.stirred.view}]:[]]}),this.groups.set(n.colourView,o)),this.tiles?.sort(e,{numbers:this.buffer,moves:i,depth:t.depth,laid:this.laid.view,color:t.color,timing:t.sorting});let s=e.beginRenderPass({colorAttachments:[{view:t.screen,loadOp:`clear`,storeOp:`store`},{view:r.colourView,loadOp:this.begins,storeOp:`store`},{view:r.knownView,loadOp:this.begins,storeOp:`store`}],depthStencilAttachment:{view:t.depthOut,depthLoadOp:`clear`,depthClearValue:1,depthStoreOp:`store`,...t.beside},timestampWrites:t.timing});s.setBindGroup(0,o),this.tiles?this.tiles.draw(s):(s.setPipeline(this.pipe),s.draw(3)),s.end(),this.at=1-this.at,this.frame++}begins;stillViewKept=null;get stillView(){return this.stillViewKept??=this.still.createView()}write(e){let{data:t,w:n,h:r,sw:i,sh:a}=this,o=e.toLast,s=(e,t)=>o[t*4+e],c=e=>{let t=t=>e===2?2*s(t,2):e===3?s(t,3)-s(t,2):s(t,e),[n,r,i]=[t(0),t(1),t(3)];return[.5*n+.5*i,-.5*r+.5*i,i]};for(let e=0;e<4;e++)t.set(c(e),e*4);let l=i/n,u=W.rim*l,[d,f,p]=e.eye;t.set([n,r,1/n,1/r,i,a,1/i,1/a,e.jitter[0],e.jitter[1],W.keen+W.keenNarrow*Math.max(0,2/3-l),this.frame%64*5.588238*.07294771%1,e.over[0],e.over[1]],16),t.set([(.5*d+.5*p)*n,(-.5*f+.5*p)*r,p,0,.5+.5/u,1/(u*l),l*l,W.moving*l,+!e.fresh,e.moves?e.stamp:0,this.frame%64,0,i/n,a/r,Math.ceil(i/8)*Math.ceil(a/8),0,.06711056*n/i,.00583715*r/a],32),this.device.queue.writeBuffer(this.buffer,0,t)}dispose(){for(let e of this.pasts)e.colour.destroy(),e.known.destroy();this.buffer.destroy(),this.still.destroy(),this.laid?.texture.destroy(),this.tiles?.dispose(),this.skip?.args.destroy(),this.skip?.list?.destroy()}},De={...B,skip:!0,tiles:!0},Oe=`depth24plus`,J=20,Y={plain:0,floor:1,brick:2,windows:3,sign:4,mover:5},ke=`
struct Look {
  viewProj: mat4x4f, before: mat4x4f, back: mat4x4f,
  eye: vec3f, time: f32,
  // How far the whole picture is laid aside (clip space); the small picture's share of the large one's width; rays to the sun a pixel.
  jitter: vec2f, share: f32, rays: f32,
}
struct Box {
  at: vec3f, look: f32,
  size: vec3f, kind: f32,
  // Cosine and sine of its turn about the upright axis, now and a frame ago, and where it stood then.
  turn: vec2f, turned: vec2f,
  stood: vec3f, spare: f32,
  colour: vec4f,
}
@group(0) @binding(0) var<uniform> u: Look;
@group(0) @binding(1) var<storage, read> boxes: array<Box>;
@group(0) @binding(2) var letters: texture_2d<f32>;
@group(0) @binding(3) var smooth_: sampler;

fn rotate(v: vec3f, t: vec2f) -> vec3f { return vec3f(t.x * v.x + t.y * v.z, v.y, t.x * v.z - t.y * v.x); }
fn aside(p: vec4f) -> vec4f { return vec4f(p.xy + u.jitter * p.w, p.zw); }
fn hash(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(12.9898, 78.233))) * 43758.5453); }

struct Corner { own: vec3f, normal: vec3f }
fn corner(i: u32) -> Corner {
  var square = array<vec2f, 6>(vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0), vec2f(-1.0, -1.0), vec2f(1.0, 1.0), vec2f(-1.0, 1.0));
  let side = (i / 6u) & 1u;
  let s = f32(side) * 2.0 - 1.0;
  let p = vec3f(s, square[i % 6u] * vec2f(s, 1.0));
  let n = vec3f(s, 0.0, 0.0);
  let axis = i / 12u;
  if (axis == 0u) { return Corner(p, n); }
  if (axis == 1u) { return Corner(p.zxy, n.zxy); }
  return Corner(p.yzx, n.yzx);
}

struct Seen {
  @invariant @builtin(position) at: vec4f,
  @location(0) place: vec3f,
  @location(1) own: vec3f,
  @location(2) @interpolate(flat) normal: vec3f,
  @location(3) @interpolate(flat) which: u32,
}
@vertex fn box(@builtin(vertex_index) i: u32, @builtin(instance_index) which: u32) -> Seen {
  let b = boxes[which];
  let c = corner(i);
  let place = b.at + rotate(c.own * b.size, b.turn);
  return Seen(aside(u.viewProj * vec4f(place, 1.0)), place, c.own * b.size, c.normal, which);
}

/** Whether the sun reaches a point: a ray against the boxes that throw a shadow. */
fn lit(p: vec3f, sun: vec3f) -> f32 {
  for (var i = 0u; i < CASTERS; i++) {
    let t = boxes[i].turn * vec2f(1.0, -1.0);
    let way = 1.0 / rotate(sun, t);
    let middle = -rotate(p - boxes[i].at, t) * way;
    let wide = abs(boxes[i].size * way);
    let near = middle - wide;
    let far = middle + wide;
    if (max(max(near.x, near.y), max(near.z, 0.02)) < min(min(far.x, far.y), far.z)) { return 0.0; }
  }
  return 1.0;
}
/** How much of it the bars of the fence let through: worked out, not asked ray by ray. */
fn bars(p: vec3f) -> f32 {
  let t = (FENCE.x - p.x) / SUN.x;
  let q = p + SUN * t;
  if (t < 0.05 || q.y > 1.5 || q.z > FENCE.y || q.z < FENCE.z) { return 1.0; }
  let away = distance(p, u.eye);
  return 1.0 - lines(vec2f(q.z / FENCE.w - 0.44), vec2f((0.02 * t + 0.0009 * away * away) / FENCE.w), vec2f(0.12)).x;
}
fn sunlight(p: vec3f, n: vec3f) -> f32 {
  let falls = dot(n, SUN);
  if (falls <= 0.0) { return 0.0; }
  // (The sun's disc, a little large: shadows with soft edges.)
  var sum = 0.0;
  for (var k = 0.0; k < u.rays; k += 1.0) {
    let a = k * 2.4;
    let r = 0.014 * sqrt((k + 0.5) / u.rays);
    sum += lit(p + n * 0.01, normalize(SUN + r * (cos(a) * vec3f(0.67, 0.0, -0.74) + sin(a) * vec3f(-0.6, 0.57, -0.56))));
  }
  return falls * sum / u.rays * bars(p);
}

const HAZE = vec3f(0.5, 0.6, 0.72);
/** What the screen shows of a light: tone mapped and in sRGB's steps, as GUSS wants it; and what it is of. */
fn shown(light: vec3f, far: f32, kind: f32) -> vec4f {
  let c = mix(HAZE, light, exp(-far * 0.005));
  return vec4f(pow(c * (1.0 + c * 0.2) / (1.0 + c * 0.9) * 1.25, vec3f(1.0 / 2.2)), kind);
}

/** How much of a stretch round x, w wide, lies on lines of width t, one at every whole number (the mean over a pixel: I. Quilez, "Filterable procedurals"). */
fn lines(x: vec2f, w: vec2f, t: vec2f) -> vec2f {
  let a = x - 0.5 * w;
  let b = x + 0.5 * w;
  return saturate((floor(b) * t + min(fract(b), t) - floor(a) * t - min(fract(a), t)) / w);
}
fn checker(x: vec2f, w: vec2f) -> f32 {
  let c = lines(x * 0.5, w * 0.5, vec2f(0.5));
  return c.x * c.y + (1.0 - c.x) * (1.0 - c.y);
}

@fragment fn boxes_(v: Seen) -> @location(0) vec4f {
  let b = boxes[v.which];
  let flat_ = abs(v.normal);
  let at = select(select(v.own.xy, v.own.xz, flat_.y > 0.5), v.own.zy, flat_.x > 0.5);
  // (A pixel of the large picture, not of the small one: what a mip bias of log2(share) is for a texture.)
  let w = max(abs(dpdx(at)), abs(dpdy(at))) * u.share + 1e-5;
  let words = textureSampleBias(letters, smooth_, vec2f(0.5, 0.5) + vec2f(0.5, -0.5) * v.own.xy / b.size.xy, log2(u.share)).rgb;
  var c = b.colour.rgb;
  switch u32(b.look) {
    case ${Y.floor}: {
      let joint = lines(at, w, vec2f(0.025));
      c *= mix(0.55, 1.0, checker(at, w)) * (1.0 - 0.6 * max(joint.x, joint.y));
    }
    case ${Y.brick}: {
      let brick = vec2f(0.25, 0.085);
      let p = at / brick;
      let q = vec2f(p.x + 0.5 * (floor(p.y) - 2.0 * floor(p.y * 0.5)), p.y);
      let joint = lines(q, w / brick, vec2f(0.05, 0.14));
      let tone = mix(0.75 + 0.5 * hash(floor(q)), 1.0, saturate(2.0 * max(w.x / brick.x, w.y / brick.y)));
      c = mix(c * tone, vec3f(0.5, 0.48, 0.45), max(joint.x, joint.y));
    }
    case ${Y.windows}: {
      let window = vec2f(1.6, 2.2);
      let glass = lines(at / window, w / window, vec2f(0.5, 0.55));
      c = mix(c, vec3f(0.05, 0.07, 0.1), glass.x * glass.y);
    }
    case ${Y.sign}: { if (v.normal.z > 0.5) { c = words; } }
    case ${Y.mover}: { c *= mix(0.25, 1.0, checker(at / 0.14, w / 0.14)); }
    default: {}
  }
  let normal = rotate(v.normal, b.turn);
  let light = c * (sunlight(v.place, normal) * vec3f(1.75, 1.6, 1.35) + vec3f(0.14, 0.18, 0.25) * (0.75 + 0.25 * normal.y));
  return shown(light, distance(v.place, u.eye), b.kind);
}

// Grass: tufts of two squares crossed, most of each cut away. The wind moves it in this shader, and nobody is told where it was.
struct Blade { @builtin(position) at: vec4f, @location(0) uv: vec2f, @location(1) place: vec3f, @location(2) @interpolate(flat) seed: f32 }
@vertex fn grass(@builtin(vertex_index) i: u32, @builtin(instance_index) which: u32) -> Blade {
  let n = f32(which);
  let seed = hash(vec2f(n, 1.0));
  let uv = vec2f(f32(i == 1u || i == 2u || i == 4u || i == 7u || i == 8u || i == 10u), f32(i == 2u || i == 4u || i == 5u || i == 8u || i == 10u || i == 11u));
  let a = seed * 6.28 + select(0.0, 1.57, i > 5u);
  let root = vec3f(-6.6 + 3.2 * hash(vec2f(n, 2.0)), 0.0, 4.0 - 40.0 * hash(vec2f(n, 3.0)));
  let bend = 0.07 * sin(u.time * 2.1 + root.x * 1.7 + root.z) * uv.y * uv.y;
  let place = root + vec3f((uv.x - 0.5) * 0.7 * cos(a) + bend, uv.y * (0.35 + 0.3 * seed), (uv.x - 0.5) * 0.7 * sin(a) + 0.4 * bend);
  return Blade(aside(u.viewProj * vec4f(place, 1.0)), uv, place, seed);
}
@fragment fn blades(v: Blade) -> @location(0) vec4f {
  var out = true;
  for (var k = 0.0; k < 9.0; k += 1.0) {
    let h = hash(vec2f(v.seed * 91.0, k));
    let middle = (k + 0.5 + 0.6 * (h - 0.5)) / 9.0 + (fract(h * 7.0) - 0.5) * 0.3 * v.uv.y * v.uv.y;
    if (v.uv.y < 0.5 + 0.5 * h && abs(v.uv.x - middle) < 0.028 * (1.0 - v.uv.y / (0.5 + 0.5 * h))) { out = false; }
  }
  if (out) { discard; }
  let light = mix(vec3f(0.02, 0.05, 0.015), vec3f(0.17, 0.32, 0.07), v.uv.y) * (0.35 + 1.5 * lit(v.place, SUN));
  return shown(light, distance(v.place, u.eye), ${H.loose});
}

struct Sky { @builtin(position) at: vec4f, @location(0) way: vec4f }
@vertex fn sky(@builtin(vertex_index) i: u32) -> Sky {
  let p = vec2f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0);
  return Sky(vec4f(p, 1.0, 1.0), u.back * vec4f(p - u.jitter, 1.0, 1.0));
}
@fragment fn air(v: Sky) -> @location(0) vec4f {
  let way = normalize(v.way.xyz / v.way.w - u.eye);
  let c = mix(HAZE, vec3f(0.07, 0.17, 0.42), pow(saturate(way.y), 0.55)) + vec3f(0.9, 0.7, 0.4) * pow(saturate(dot(way, SUN)), 60.0);
  return shown(c, 0.0, ${H.sky});
}

// Where what moves by itself was a frame ago: texture coordinates from the bottom left, less where it is now, both without the jitter.
struct Moved { @invariant @builtin(position) at: vec4f, @location(0) now: vec3f, @location(1) was: vec3f }
@vertex fn moving(@builtin(vertex_index) i: u32, @builtin(instance_index) which: u32) -> Moved {
  let b = boxes[which];
  let own = corner(i).own * b.size;
  let now = u.viewProj * vec4f(b.at + rotate(own, b.turn), 1.0);
  let was = u.before * vec4f(b.stood + rotate(own, b.turned), 1.0);
  return Moved(aside(now), now.xyw, was.xyw);
}
@fragment fn moved(v: Moved) -> @location(0) vec4f {
  return vec4f(0.5 * (v.was.xy / v.was.z - v.now.xy / v.now.z), 1.0, 1.0);
}
`;function Ae(){let e=[],t=(t,n,r,i=Y.plain,a=H.solid,o=0)=>e.push(...t,i,...n,a,Math.cos(o),Math.sin(o),Math.cos(o),Math.sin(o),...t,0,...r,1)/J;t([0,0,0],[.5,.5,.5],[.9,.35,.12],Y.mover,H.mover),t([0,0,0],[.28,.28,.28],[.95,.8,.2],Y.mover,H.mover),t([0,0,0],[.9,.5,.45],[.2,.55,.85],Y.mover,H.mover);let n=t([0,0,0],[.04,1.3,.04],[.9,.9,.9],Y.plain,H.mover);t([-7,2.2,-14],[.2,2.2,20],[.46,.2,.13],Y.brick),t([-2.3,1.75,-4.5],[1.7,1.1,.04],[.7,.7,.68],Y.sign,H.solid,.18);for(let e of[-3.9,-.7])t([e,.9,-4.58-(e+2.3)*.18],[.05,.9,.05],[.2,.2,.2]);for(let e=0;e<6;e++)t([8.2,3.6,1-e*13],[.09,3.6,.09],[.3,.24,.18]);let r=t([-4,7,-88],[26,7,6],[.62,.55,.45],Y.windows);for(let e of[6.3,6.6,6.9])t([8.2+(e-6.6)*1.5,e,-32],[.01,.01,34],[.05,.05,.05]);for(let e=0;e<5;e++)for(let n of[5.9,6.15])t([.6,n,1-e*13],[7.6,.01,.01],[.05,.05,.05]);for(let e of[.15,1.5])t([5.5,e,-20],[.02,.025,25],[.12,.14,.13]);for(let e=0;e<240;e++)t([5.5,.78,4.9-e*.2],[.012,.72,.012],[.12,.14,.13]);let i=t([0,-.5,-180],[220,.5,220],[.5,.47,.42],Y.floor);return{numbers:new Float32Array(e),movers:n,casters:r,all:i}}var je=e=>[[[2.4,1.1,-5],e*.9],[[2.4+1.5*Math.cos(e*1.6),1.1+.3*Math.sin(e*2.3),-5+1.5*Math.sin(e*1.6)],-e*2],[[3.4*Math.sin(e*.55),.5,-13],0],[[1.2+2*Math.sin(e*.8),1.3,-8.5],0]];function Me(e){let[t,n,r]=[1280,832,7],i=e.createTexture({size:[t,n],mipLevelCount:r,format:`rgba8unorm-srgb`,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT}),a=new OffscreenCanvas(t,n),o=a.getContext(`2d`);o.fillStyle=`#e9e4d6`,o.fillRect(0,0,t,n),o.fillStyle=`#15181c`;let s=20;for(let[e,n]of[[190,`GUSS  67 59 50`],[110,`a large picture out of`],[84,`a small one and the ones before`],[60,`The quick brown fox jumps over the lazy dog`],[44,`0123456789  How vexingly quick daft zebras jump  (&%$#@)`],[32,`Sphinx of black quartz, judge my vow. Pack my box with five dozen liquor jugs. 1lI| 0O 8B 5S`]])s+=e*1.08,o.font=`600 ${e}px "Segoe UI", system-ui, sans-serif`,o.fillText(n,48,s,t-96);for(let e=0;e<90;e++)o.fillRect(48+e*13,s+34,1+e/15,60);o.font=`600 64px "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`,o.fillText(`다람쥐 헌 쳇바퀴에 타고파`,48,s+178,t-96);for(let t=0;t<r;t++){e.queue.copyExternalImageToTexture({source:a},{texture:i,mipLevel:t},[a.width,a.height]);let n=new OffscreenCanvas(a.width>>1,a.height>>1);n.getContext(`2d`).drawImage(a,0,0,n.width,n.height),a=n}return i}var Ne=class{device;pipes;group;numbers;boxes;yard=Ae();time=null;before=null;constructor(e,t,n=1){this.device=e;let r=GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,i=e.createBindGroupLayout({entries:[{binding:0,visibility:r,buffer:{type:`uniform`}},{binding:1,visibility:r,buffer:{type:`read-only-storage`}},{binding:2,visibility:GPUShaderStage.FRAGMENT,texture:{}},{binding:3,visibility:GPUShaderStage.FRAGMENT,sampler:{}}]}),{numbers:a,casters:o}=this.yard,s=`const CASTERS = ${o}u;\nconst FENCE = vec4f(5.5, 5.0, -43.0, 0.2);\nconst SUN = vec3f(0.4634, 0.7723, 0.4344);\n${ke}`,c=e.createShaderModule({code:s}),l=(r,a,o,s=t,l=`back`)=>e.createRenderPipeline({layout:e.createPipelineLayout({bindGroupLayouts:[i]}),vertex:{module:c,entryPoint:r},fragment:a?{module:c,entryPoint:a,targets:[{format:s}]}:void 0,primitive:{topology:`triangle-list`,cullMode:l},depthStencil:{format:Oe,depthWriteEnabled:o,depthCompare:`less-equal`},multisample:{count:n}});this.pipes={first:l(`box`,null,!0),boxes:l(`box`,`boxes_`,!0),grass:l(`grass`,`blades`,!0,t,`none`),sky:l(`sky`,`air`,!1,t,`none`),moves:l(`moving`,`moved`,!1,`rgba16float`)},this.numbers=e.createBuffer({size:224,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.boxes=e.createBuffer({size:a.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),e.queue.writeBuffer(this.boxes,0,a);let u=e.createSampler({magFilter:`linear`,minFilter:`linear`,mipmapFilter:`linear`,maxAnisotropy:4});this.group=e.createBindGroup({layout:i,entries:[{buffer:this.numbers},{buffer:this.boxes},Me(e).createView(),u].map((e,t)=>({binding:t,resource:e}))})}look(e,t,n,r,i){let{device:a,yard:{numbers:o,movers:s}}=this,c=je(this.time??t);je(t).forEach(([e,t],n)=>{let[r,i]=c[n];o.set(e,n*J),o.set([Math.cos(t),Math.sin(t),Math.cos(i),Math.sin(i),...r],n*J+8)}),a.queue.writeBuffer(this.boxes,0,o,0,s*J),a.queue.writeBuffer(this.numbers,0,new Float32Array([...e.viewProj,...this.before??e.viewProj,...e.back,...e.eye,t,...n,r,i])),this.time=t,this.before=e.viewProj}first(e){let{movers:t,all:n}=this.yard;e.setBindGroup(0,this.group),e.setPipeline(this.pipes.first),e.draw(36,n-t,0,t)}shade(e){e.setBindGroup(0,this.group),e.setPipeline(this.pipes.boxes),e.draw(36,this.yard.all),e.setPipeline(this.pipes.grass),e.draw(12,2600),e.setPipeline(this.pipes.sky),e.draw(3)}moves(e){e.setBindGroup(0,this.group),e.setPipeline(this.pipes.moves),e.draw(36,this.yard.movers)}},Pe=[1,0,0,0,0,1,0,0,0,0,.5,0,0,0,.5,1],Fe=class{device;format;two;guss;views=null;textures=[];last=null;constructor(e,t,n){this.device=e,this.format=t,this.two=n,this.guss=new Ee(e,t,n?De:B)}draw(e,[r,i],a,o,s,c,l,u){let{guss:d,two:f,device:p}=this,[m,h]=[Math.round(r*a),Math.round(i*a)];(d.resize(r,i,m,h)||!this.views)&&this.make(r,i,m,h);let{color:g,depth:_,moves:v,large:y}=this.views,b=d.jitter();o.look(s,c,[-2*b[0]/m,2*b[1]/h],a,l);let x=p.createCommandEncoder(),S=x.beginRenderPass({colorAttachments:[],depthStencilAttachment:{view:_,depthLoadOp:`clear`,depthClearValue:1,depthStoreOp:`store`},timestampWrites:u.of(`world`)});o.first(S),S.end(),f&&d.choose(x,_,g,0,y,u.of(`choose`));let C=x.beginRenderPass({colorAttachments:[{view:g,loadOp:`clear`,storeOp:`store`}],depthStencilAttachment:{view:_,depthLoadOp:`load`,depthStoreOp:`store`},timestampWrites:u.of(`world`)});f&&d.leaveOut(C),o.shade(C),C.end();let w=x.beginRenderPass({colorAttachments:[{view:v,loadOp:`clear`,storeOp:`store`}],depthStencilAttachment:{view:_,depthReadOnly:!0},timestampWrites:u.of(`motion`)});o.moves(w),w.end();let T=this.last??s,[E,D,O]=s.eye,k=T.viewProj;d.pour(x,{screen:e,color:g,depth:_,moves:v,stamp:1,depthOut:y,jitter:b,toLast:t(t(T.viewProj,s.back),Pe),eye:[k[0]*E+k[4]*D+k[8]*O+k[12],k[1]*E+k[5]*D+k[9]*O+k[13],k[3]*E+k[7]*D+k[11]*O+k[15]],over:[1/500-1/n,1/n],fresh:!this.last,timing:u.of(`pour`),sorting:f?u.of(`sort`):void 0}),u.submit(x),this.last=s}make(e,t,n,r){this.textures.forEach(e=>e.destroy());let i=GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING,[a,o,s,c]=this.textures=[this.device.createTexture({size:[n,r],format:this.format,usage:i}),this.device.createTexture({size:[n,r],format:`depth24plus`,usage:i}),this.device.createTexture({size:[n,r],format:`rgba16float`,usage:i}),this.device.createTexture({size:[e,t],format:`depth24plus`,usage:i})];this.views={color:a.createView(),depth:o.createView(),moves:s.createView(),large:c.createView()},this.last=null}dispose(){this.guss.dispose(),this.textures.forEach(e=>e.destroy())}},Ie=new URLSearchParams(location.search),X={way:`guss2`,share:`67`,camera:`moves`,world:`costly`,left:`none`,...Object.fromEntries(Ie)},Le=Number(Ie.get(`frames`)??1/0),Z=e=>document.getElementById(e),Q=Z(`screen`),$=Z(`split`);async function Re(){let t=await navigator.gpu?.requestAdapter({powerPreference:Ie.has(`fast`)?`high-performance`:`low-power`});if(!t)throw Error(`This browser has no WebGPU, or no graphics card to run it on.`);let n=await t.requestDevice({requiredFeatures:t.features.has(`timestamp-query`)?[`timestamp-query`]:[]});n.addEventListener(`uncapturederror`,e=>console.error(e.error.message));let a=navigator.gpu.getPreferredCanvasFormat(),o=Q.getContext(`webgpu`);o.configure({device:n,format:a,alphaMode:`opaque`,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_DST}),Z(`card`).textContent=`${t.info.vendor} ${t.info.architecture}`;let s=new Ne(n,a,4),c=new Ne(n,a),l=new e(n,a),u=new i(n),d={of:()=>void 0,submit:e=>n.queue.submit([e.finish()])},f=null,p=new Map,m=(e,t,r,i,o=1)=>{let s=p.get(e);return(s?.width!==t||s.height!==r)&&(s?.destroy(),s=n.createTexture({size:[t,r],format:i,sampleCount:o,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING|(o===1&&i===a?GPUTextureUsage.COPY_SRC:0)}),p.set(e,s)),s},h=(e,t,n,r,i,o)=>{let s=i>1?m(`four`,...r,a,i).createView():n,c=m(`depth${i}`,...r,`depth24plus`,i).createView(),l=e.beginRenderPass({colorAttachments:[],depthStencilAttachment:{view:c,depthLoadOp:`clear`,depthClearValue:1,depthStoreOp:`store`},timestampWrites:o.of(`world`)});t.first(l),l.end();let u=e.beginRenderPass({colorAttachments:[{view:s,resolveTarget:i>1?n:void 0,loadOp:`clear`,storeOp:i>1?`discard`:`store`}],depthStencilAttachment:{view:c,depthLoadOp:`load`,depthStoreOp:`discard`},timestampWrites:o.of(`world`)});t.shade(u),u.end()},g=(e,t,r,i,o,u)=>{let d=Number(X.share)/100,p=X.world===`costly`?6:1;if(e.startsWith(`guss`))return f?.way!==e&&(f?.upscaled.dispose(),f={upscaled:new Fe(n,a,e===`guss2`),way:e}),f.upscaled.draw(t,r,d,c,i,o,p,u);let g=n.createCommandEncoder();if(e===`native`)s.look(i,o,[0,0],1,p),h(g,s,t,r,4,u);else{let e=[Math.round(r[0]*d),Math.round(r[1]*d)],n=m(`small`,...e,a).createView();c.look(i,o,[0,0],d,p),h(g,c,n,e,1,u),l.stretch(g,n,t,u.of(`stretch`))}u.submit(g)},_=[...document.querySelectorAll(`button[data-key]`)],v=()=>{for(let e of _)e.classList.toggle(`on`,X[e.dataset.key]===e.value);document.body.classList.toggle(`split`,X.left!==`none`),u.clear()};for(let e of _)e.onclick=()=>{X[e.dataset.key]=e.value,v()};v();let[y,b,x,S]=[0,0,performance.now(),performance.now()],C=e=>{let t=Le<1/0?1/60:Math.min((e-x)/1e3,.1);x=e,X.camera===`moves`&&(b+=t);let i=Le<1/0?y/60:e/1e3,s=[Math.max(8,Math.round(Q.clientWidth*devicePixelRatio)),Math.max(8,Math.round(Q.clientHeight*devicePixelRatio))];(Q.width!==s[0]||Q.height!==s[1])&&([Q.width,Q.height]=s);let c=r([.9*Math.sin(b*.27),1.7,4-2*Math.sin(b*.19)],.16*Math.sin(b*.37),.04,1,s[0]/s[1]),l=o.getCurrentTexture();g(X.way,l.createView(),s,c,i,u);let f=Math.round(s[0]*Number($.value));if(X.left!==`none`&&f>0){let e=m(`other`,...s,a);g(X.left,e.createView(),s,c,i,d);let t=n.createCommandEncoder();t.copyTextureToTexture({texture:e},{texture:l},[f,s[1]]),n.queue.submit([t.finish()])}if(++y%30==0){let t=[...u.ms].reduce((e,[,t])=>e+t,0);Z(`told`).textContent=`${s[0]} x ${s[1]}, ${(3e4/(e-S)).toFixed(0)} frames a second\n`+(u.ms.size?`${[...u.ms].map(([e,t])=>`${e} ${t.toFixed(2)}`).join(`  `)}\nthe card's passes together: ${t.toFixed(1)} ms`:`this browser does not tell what the card takes`),S=e}y<Le?requestAnimationFrame(C):document.body.dataset.done=`yes`};window.onkeydown=e=>{e.key===`h`&&document.body.classList.toggle(`bare`)},$.oninput=()=>document.body.style.setProperty(`--split`,$.value),requestAnimationFrame(C)}Re().catch(e=>{Z(`told`).textContent=e.message});