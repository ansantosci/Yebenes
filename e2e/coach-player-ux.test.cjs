'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const app=fs.readFileSync(path.resolve(__dirname,'../app.js'),'utf8');
const css=fs.readFileSync(path.resolve(__dirname,'../styles.css'),'utf8');
test('COACH PLAYER tabs isolate positions and notes, preserving active tab after reload',()=>{
  assert.match(app,/data-coach-player-tab="positions"/);
  assert.match(app,/data-coach-player-tab="notes"/);
  assert.match(app,/data-coach-player-panel="positions"/);
  assert.match(app,/data-coach-player-panel="notes" hidden/);
  assert.match(app,/coachPlayerSetTab\(dialog,dialog\.dataset\.coachPlayerTab\)/);
  assert.match(app,/panel\.hidden=panel\.dataset\.coachPlayerPanel!==selected/);
});
test('COACH PLAYER has visually selectable positions and stable predominant control',()=>{
  assert.match(app,/class="coach-player-position-choice"/);
  assert.match(css,/\.coach-player-position-choice:has\(input:checked\)/);
  assert.match(css,/#coachPlayerPrimary\{[^}]*width:min\(100%,340px\)/);
});
test('notes textarea is fixed-height with internal scroll',()=>{
  assert.match(css,/#coachPlayerNote\{[^}]*height:140px;min-height:140px;max-height:140px;resize:none;overflow-y:auto/);
});
test('success confirmation is shown only after successful RPC and existing reload',()=>{
  for(const name of ['guardar_posiciones_seguimiento_v1','anadir_nota_seguimiento_v1'])assert.match(app,new RegExp(name));
  assert.match(app,/if\(writeError\)throw writeError;[\s\S]{0,280}await reload\(\)/);
  assert.match(app,/mode:'info',tone:'success',eyebrow:'SEGUIMIENTO DEPORTIVO',title:'Posiciones guardadas'/);
  assert.match(app,/mode:'info',tone:'success',eyebrow:'SEGUIMIENTO DEPORTIVO',title:'Nota añadida'/);
});

test('authenticated browser regression covers tab navigation and fixed dimensions',()=>{
  const spec=fs.readFileSync(path.resolve(__dirname,'tests/21-yeb-coach-player.spec.js'),'utf8');
  assert.match(spec,/YEB-CP-05 @auth @coach/);
  assert.match(spec,/toHaveAttribute\('aria-selected','true'\)/);
  assert.match(spec,/toBeHidden\(\)/);
  assert.match(spec,/getComputedStyle\(el\)\.overflowY/);
  assert.match(spec,/Math\.abs\(changed\.width-initial\.width\)/);
});
