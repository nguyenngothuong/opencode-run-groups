import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {parse} from 'jsonc-parser';
import {configure,pluginPath} from '../scripts/configure.mjs';
import {pathToFileURL} from 'node:url';
test('cài thay upstream, giữ comment/config khác; gỡ chỉ fork',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'run-groups-install-'));
 try {
  const file=path.join(dir,'tui.jsonc');
  fs.writeFileSync(file,'{\n // keep comment\n "theme":"ayu", "plugin":["another-plugin","opencode-fold-tools@0.1.1"]\n}\n');
  const result=configure(file,'install');
  assert.ok(result.changed);assert.ok(fs.existsSync(result.backup));
  assert.match(fs.readFileSync(file,'utf8'),/keep comment/);
  assert.deepEqual(parse(fs.readFileSync(file,'utf8')).plugin,['another-plugin',pathToFileURL(pluginPath).href]);
  assert.equal(configure(file,'install').changed,false);
  configure(file,'uninstall');assert.deepEqual(parse(fs.readFileSync(file,'utf8')).plugin,['another-plugin']);
  fs.writeFileSync(file,JSON.stringify({plugin:['opencode-fold-tools@0.1.1']}));
  assert.equal(configure(file,'uninstall').changed,false);
 } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
test('config hỏng không bị ghi đè',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'run-groups-invalid-'));
 try {const file=path.join(dir,'tui.json');fs.writeFileSync(file,'{ broken');assert.throws(()=>configure(file,'install'));assert.equal(fs.readFileSync(file,'utf8'),'{ broken');}
 finally {fs.rmSync(dir,{recursive:true,force:true});}
});
