import assert from 'node:assert/strict';
import test from 'node:test';
import {createSimulation} from './simState.mjs';
import {createOrganismAdventure} from './organismAdventureBridge.mjs';

// Synthetic chart rules verify the authorization boundary, not Human Design mappings.
const charts=[1,2,3,4].map(n=>({id:'c'+n,system:'unresolved-source',address:'gate:'+n}));
const initialState=createSimulation({agents:[{id:'resident',charts,position:{x:0,y:0}}],world:{visited:false}});
const rules=[{id:'fixture-allow',source:'test-fixture-not-hd',chartId:'c1',address:'gate:1',actionId:'meal',effect:'allow'},
  {id:'fixture-deny',source:'test-fixture-not-hd',chartId:'c2',address:'gate:2',actionId:'meal',effect:'deny',when:{locked:true}}];
const scenes=[{id:'entry',choices:[{id:'eat',action:{id:'meal',effects:{world:{visited:true}}},nextScene:'garden'},
  {id:'unknown',action:{id:'unresolved'},nextScene:'garden'}]},{id:'garden',choices:[]}];
const bodyContracts=[{sceneId:'entry',choiceId:'eat',events:[{type:'feed',food:'fruit'},{type:'step'},{type:'step'}]},
  {sceneId:'entry',choiceId:'unknown',events:[{type:'feed',food:'water'}]}];
const args={initialState,rules,scenes,bodyContracts};
test('chart-gated adventure enacts metabolism on the recovered organism and replays it',()=>{
  const game=createOrganismAdventure(args);
  const initial=game.snapshot();
  assert.equal(initial.body.units,55);
  assert.equal(game.choose({agentId:'resident',choiceId:'eat',context:{locked:true}}).applied,false);
  assert.deepEqual(game.snapshot(),initial);
  assert.equal(game.choose({agentId:'resident',choiceId:'unknown'}).decision.status,'unresolved');
  assert.deepEqual(game.snapshot(),initial);
  const outcome=game.choose({agentId:'resident',choiceId:'eat',context:{locked:false}});
  assert.equal(outcome.applied,true);
  assert.equal(outcome.bodyReceipt.adventureTick,1);
  assert.equal(outcome.bodyReceipt.toBodyTick,2);
  assert.equal(outcome.body.intake,12);
  assert.ok(outcome.body.tissue>0);
  assert.ok(Math.abs(outcome.body.intake-outcome.body.tissue-outcome.body.reserve-outcome.body.spent-outcome.body.waste)<1e-8);
  assert.equal(outcome.snapshot.currentScene,'garden');
  const restored=createOrganismAdventure(args);
  restored.load(game.save());
  assert.deepEqual(restored.snapshot(),game.snapshot());
  console.log(JSON.stringify({adventureTick:outcome.bodyReceipt.adventureTick,bodyTick:outcome.body.tick,units:outcome.body.units,intake:outcome.body.intake,tissue:outcome.body.tissue}));
});
test('only explicit supported local body events are accepted',()=>{
  assert.throws(()=>createOrganismAdventure({...args,bodyContracts:[{sceneId:'entry',choiceId:'eat',events:[{type:'shell',command:'x'}]}]}),/Unsupported/);
  assert.throws(()=>createOrganismAdventure({...args,bodyContracts:[{sceneId:'entry',choiceId:'eat',events:[{type:'feed',food:'missing'}]}]}),/Unsupported/);
});
