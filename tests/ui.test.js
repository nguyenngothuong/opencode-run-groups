import { test } from 'node:test';
import assert from 'node:assert/strict';
import plugin from '../index.js';

class Node {
  constructor(_renderer, options={}) { Object.assign(this, {visible:true, children:[], height:1}, options); }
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
  const api={renderer:{root},route:{current:{name:'session',params:{sessionID:'session'}}},
    state:{path:{directory:'/tmp'},session:{messages:()=>[{id:'user',role:'user'},{id:'assistant',role:'assistant',parentID:'user',finish:'tool-calls'},{id:'last',role:'assistant',parentID:'user',finish:'stop',time:{completed:1}}]},part:id=>id==='assistant'?parts:id==='last'?[{type:'text',text:'FINAL'}]:[]},
    theme:{current:{text:'white',background:'black'}},kv:{get:()=>true},
    event:{on:(_name,fn)=>{callbacks.push(fn);return ()=>{};}},keymap:{registerLayer:()=>()=>{}},
    lifecycle:{onDispose:fn=>{dispose=fn;}}};
  await plugin.tui(api);
  try {
    callbacks[0]();
    const run=transcript.children.find(node=>node.id?.startsWith('fold-run-'));
    assert.equal(interim.visible,false);assert.equal(thought.visible,false);assert.equal(final.visible,true);
    assert.ok(run);assert.match(run.children[0].content,/2 calls/);
    const tools=transcript.children.filter(node=>node.id?.startsWith('fold-tools-'));
    assert.equal(tools.length,2);assert.ok(tools.every(node=>!node.visible));assert.ok(hosts.every(node=>!node.visible));
    run.children[0].onMouseUp();assert.ok(interim.visible);assert.ok(thought.visible);assert.ok(final.visible);assert.ok(tools.every(node=>node.visible));
    tools[0].children[0].onMouseUp();assert.ok(tools[0].children[1].visible);assert.equal(tools[0].children[1].children[0].content,'output 0');
    run.children[0].onMouseUp();assert.ok(tools.every(node=>!node.visible));assert.ok(hosts.every(node=>!node.visible));
    callbacks[0]();assert.ok(tools.every(node=>!node.visible),'sweep không tự mở nhóm');
  } finally { dispose(); }
  assert.ok(hosts.every(node=>node.visible),'unload khôi phục output gốc');assert.ok(interim.visible);assert.ok(thought.visible);assert.ok(final.visible);
});
