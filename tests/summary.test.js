import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runSummary} from '../summary.js';
const assistant=(id, extra={})=>({id,providerID:'example',modelID:'model-a',time:{created:1000,completed:3000},tokens:{input:100,output:20,reasoning:5,cache:{read:1000,write:0}},cost:.01,...extra});
test('tổng token mỗi assistant một lần, tổng tool và model, không cộng usage subagent',()=>{
 const run={complete:true,userTime:1000,messages:[assistant('a'),assistant('b',{modelID:'model-b'})],parts:[{tool:'bash',state:{status:'completed'}},{tool:'task',state:{status:'completed',metadata:{sessionId:'child'}}},{tool:'task',state:{status:'error',metadata:{sessionId:'child'}}}]};
 const view=runSummary(run,false,4000);
 assert.match(view.title,/3 calls · 2 turns/);assert.match(view.title,/task ×2/);assert.match(view.title,/1 lỗi/);
 assert.match(view.metrics,/↑200 ↓40 R2k/);assert.match(view.metrics,/took 2s/);assert.match(view.models,/model-a/);assert.match(view.models,/model-b/);assert.match(view.models,/subagents 2 calls · 1 session/);
});
test('thiếu usage hoặc thời gian không dựng số 0 giả',()=>{
 const view=runSummary({complete:true,messages:[{id:'a'}],parts:[]},false);
 assert.equal(view.metrics,'');assert.equal(view.models,'');assert.doesNotMatch(view.title,/undefined|NaN/);
});
test('lượt chưa đầy đủ gắn nhãn, dùng cache write và reasoning riêng',()=>{
 const view=runSummary({partial:true,complete:false,messages:[assistant('a')],parts:[]},true,4000);
 assert.match(view.title,/lịch sử chưa đủ/);assert.match(view.title,/đang chạy/);assert.match(view.metrics,/think 5/);
});
