import { test } from 'node:test';
import assert from 'node:assert/strict';
import plugin from '../index.js';

class Node {
  constructor(_renderer, options={}) { Object.assign(this, {visible:true, children:[], height:1}, options); }
  get visible() { return this._visible; }
  set visible(value) { if (this._visible !== undefined && this._visible !== value) (this.transitions ??= []).push(value); this._visible=value; }
  get plainText() { return this.content ?? ''; }
  getChildren() { return this.children; }
  add(node) { node.parent=this; this.children.push(node); }
  insertBefore(node, anchor) {
    if(node.parent) node.parent.children=node.parent.children.filter(child=>child!==node);
    node.parent=this; this.children.splice(this.children.indexOf(anchor),0,node);
  }
  destroyRecursively() { for(const child of this.children) child.destroyRecursively(); this.isDestroyed=true; if(this.parent) this.parent.children=this.parent.children.filter(child=>child!==this); }
}

test('hai tầng click, thu gọn native output và khôi phục khi unload', async()=>{
  const root=new Node(), transcript=new Node(null,{stickyScroll:true,stickyStart:'bottom'});root.add(transcript);
  transcript.add(new Node(null,{id:'user'}));
  const interim = new Node(null,{content:'PROGRESS'}), thought = new Node(null,{content:'+ Thought: 1s'}), final = new Node(null,{content:'FINAL'});
  transcript.add(interim);transcript.add(thought);
  const parts=[0,1].map(i=>({id:`tool${i}`,type:'tool',tool:'bash',state:{status:'completed',input:{command:`echo ${i}`},output:`output ${i}`}}));
  const hosts=parts.map((part)=>{const host=new Node(),inner=new Node();inner.add(new Node(null,{content:`$ ${part.state.input.command}`}));host.add(inner);transcript.add(host);return host;});
  transcript.add(final);
  const callbacks=[];let dispose;
  const passes=new Set();
  const frame=()=>{callbacks[0](); for(const node of passes) node.onLifecyclePass?.();};
  const api={renderer:{root,registerLifecyclePass:n=>passes.add(n),unregisterLifecyclePass:n=>passes.delete(n),getLifecyclePasses:()=>passes,requestRender:()=>{}},route:{current:{name:'session',params:{sessionID:'session'}}},
    state:{path:{directory:'/tmp'},session:{messages:()=>[{id:'user',role:'user'},{id:'assistant',role:'assistant',parentID:'user',finish:'tool-calls'},{id:'last',role:'assistant',parentID:'user',finish:'stop',time:{completed:1}}]},part:id=>id==='assistant'?parts:id==='last'?[{type:'text',text:'FINAL'}]:[]},
    theme:{current:{text:'white',background:'black'}},kv:{get:()=>true},
    event:{on:(_name,fn)=>{callbacks.push(fn);return ()=>{};}},keymap:{registerLayer:()=>()=>{}},
    lifecycle:{onDispose:fn=>{dispose=fn;}}};
  await plugin.tui(api);
  try {
    frame();
    const run=transcript.children.find(node=>node.id?.startsWith('fold-run-'));
    assert.equal(interim.visible,false);assert.equal(thought.visible,false);assert.equal(final.visible,true);
    assert.ok(run);assert.match(run.children[0].content,/2 calls/);
    const tools=transcript.children.filter(node=>node.id?.startsWith('fold-tools-'));
    assert.equal(tools.length,2);assert.ok(tools.every(node=>!node.visible));assert.ok(hosts.every(node=>!node.visible));
    run.children[0].onMouseUp();assert.ok(interim.visible);assert.ok(thought.visible);assert.ok(final.visible);assert.ok(tools.every(node=>node.visible));
    tools[0].children[0].onMouseUp();assert.ok(tools[0].children[1].visible);assert.equal(tools[0].children[1].children[0].content,'output 0');
    run.children[0].onMouseUp();assert.ok(tools.every(node=>!node.visible));assert.ok(hosts.every(node=>!node.visible));
    interim.transitions=[]; thought.transitions=[];
    frame();assert.ok(tools.every(node=>!node.visible),'sweep không tự mở nhóm');
    assert.deepEqual(interim.transitions, [], 'không bật rồi tắt text đã thu gọn');
    assert.deepEqual(thought.transitions, [], 'không bật rồi tắt thinking đã thu gọn');
  } finally { dispose(); }
  assert.ok(hosts.every(node=>node.visible),'unload khôi phục output gốc');assert.ok(interim.visible);assert.ok(thought.visible);assert.ok(final.visible);assert.equal(passes.size,0,'unload gỡ lifecycle do plugin đăng ký');
});

test('streaming được ẩn trước layout; kết quả đến muộn không bật lại tiến trình', async()=>{
  const root=new Node(), transcript=new Node(null,{stickyScroll:true,stickyStart:'bottom'}); root.add(transcript);
  transcript.add(new Node(null,{id:'user',content:'QUESTION'}));
  const progress=new Node(null,{content:'PROGRESS'}); transcript.add(progress);
  const assistant={id:'assistant',role:'assistant',parentID:'user',time:{created:1}};
  let parts=[{type:'text',text:'PROGRESS'}], dispose, previousCalls=0;
  const previous=()=>{previousCalls++}; root.onLifecyclePass=previous;
  const passes=new Set([root]), events=new Map();
  const frame=()=>{for(const node of passes) node.onLifecyclePass?.()};
  const api={renderer:{root,registerLifecyclePass:n=>passes.add(n),unregisterLifecyclePass:n=>passes.delete(n),getLifecyclePasses:()=>passes,requestRender:()=>{}},
    route:{current:{name:'session',params:{sessionID:'session'}}},
    state:{path:{directory:'/tmp'},session:{messages:()=>[{id:'user',role:'user'},assistant]},part:()=>parts},
    theme:{current:{text:'white'}},kv:{get:()=>true},event:{on:(name,fn)=>{events.set(name,fn);return ()=>events.delete(name)}},
    keymap:{registerLayer:()=>()=>{}},lifecycle:{onDispose:fn=>{dispose=fn}}};
  await plugin.tui(api);
  try {
    frame(); assert.equal(progress.visible,false); progress.transitions=[];
    for(let i=0;i<100;i++) {
      // Sự kiện đến trước khi Solid chèn node mới; nhiều delta chung một frame.
      events.get('message.part.delta')(); events.get('message.part.updated')();
      const text=new Node(null,{content:`STREAM_${i}`}); transcript.add(text);
      frame(); assert.equal(text.visible,false,'không vẽ text mới ở frame đầu');
    }
    // Thay đổi cây giao diện không có event vẫn được bắt trước layout.
    const late=new Node(null,{content:'LATE'}); transcript.add(late); frame(); assert.equal(late.visible,false);
    assistant.finish='stop'; assistant.time.completed=2; parts=[{type:'reasoning',text:'THINK'},{type:'text',text:'FINAL'}];
    events.get('message.updated')(); frame();
    assert.equal(progress.visible,false,'chưa có node kết quả thì giữ phần đã thu gọn');
    const final=new Node(null,{content:'FINAL'}); transcript.add(final); frame();
    assert.equal(final.visible,true); assert.deepEqual(progress.transitions,[]);
    const run=transcript.children.find(n=>n.id?.startsWith('fold-run-'));
    run.children[0].onMouseUp(); assert.equal(progress.visible,true); assert.equal(final.visible,true);
    run.children[0].onMouseUp(); assert.equal(progress.visible,false);
    assistant.error={name:'TestError'}; events.get('message.updated')(); frame();
    assert.equal(progress.visible,true,'lỗi phải giữ giao diện gốc để kiểm tra');
    assert.ok(previousCalls>100,'giữ lifecycle của host');
  } finally {dispose()}
  assert.equal(root.onLifecyclePass,previous); assert.ok(passes.has(root)); assert.equal(events.size,0);
});
