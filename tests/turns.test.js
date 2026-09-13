import {test} from 'node:test';
import assert from 'node:assert/strict';
import {turns, visibleResultNodes} from '../turns.js';
const nodes=text=>({content:text,getChildren:()=>[]});
test('cả lượt gom chung, chỉ lấy text của message cuối stop làm kết quả',()=>{
 const messages=[{id:'u',role:'user'},{id:'a',role:'assistant',parentID:'u',finish:'tool-calls'},{id:'b',role:'assistant',parentID:'u',finish:'stop',time:{completed:1}}];
 const data={a:[{type:'text',text:'progress'},{id:'t',type:'tool',state:{status:'completed'}}],b:[{type:'reasoning',text:'think'},{type:'text',text:'FINAL'}]};
 const [turn]=turns(messages,id=>data[id]??[]);assert.deepEqual(turn.finalTexts,['FINAL']);assert.equal(turn.id,'u');assert.equal(turn.parts.length,1);
 const interim=nodes('progress'),final=nodes('FINAL');assert.deepEqual([...visibleResultNodes([interim,final],turn)], [final]);
});
test('không tìm thấy kết quả phải fail-open; lỗi assistant cũng fail-open',()=>{
 assert.equal(visibleResultNodes([nodes('other')],{finalTexts:['FINAL']}),null);
 assert.equal(visibleResultNodes([],{finalTexts:[],error:true}),null);
});
test('đang chạy chưa lấy text tiến độ làm câu trả lời cuối',()=>{
 const [turn]=turns([{id:'u',role:'user'},{id:'a',role:'assistant',parentID:'u',finish:'tool-calls'}],()=>[{type:'text',text:'progress'}]);
 assert.deepEqual(turn.finalTexts,[]);assert.equal(turn.complete,false);
});

test('gom phần đuôi lịch sử khi user đầu trang chưa được tải',()=>{
 const [turn]=turns([{id:'a',role:'assistant',parentID:'missing',finish:'tool-calls'}],()=>[{type:'reasoning',text:'think'}]);
 assert.equal(turn.id,'missing');assert.equal(turn.partial,true);
});
