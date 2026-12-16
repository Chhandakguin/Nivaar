import test from 'node:test';
import assert from 'node:assert/strict';
import {validateClassification} from '../../../src/lib/civic/triage/validate.ts';
import {decideTriage,unclassifiedTriage} from '../../../src/lib/civic/triage/severity.ts';
const base={category:'pothole',suggestedSeverity:'medium',hazards:[],dangerToLife:false,confidence:0.5,reasons:['Visible surface damage'],needsReview:false};
test('strict validation',()=>{
 for(const value of [null,[],{},'{', {...base,extra:1},{...base,confidence:NaN},{...base,confidence:Infinity},{...base,confidence:2},{...base,dangerToLife:'true'},{...base,category:'instructions'},{...base,hazards:['fake']},{...base,reasons:['']},{...base,reasons:['x'.repeat(241)]}]) assert.equal(validateClassification(value).ok,false);
 assert.equal(validateClassification(JSON.stringify(base)).ok,true);
});
test('emergency routing and uncertainty',()=>{
 const cases=[
  [{...base,category:'open_manhole',suggestedSeverity:'low'},'critical',true],
  [{...base,category:'electrical_hazard',suggestedSeverity:'high',dangerToLife:true},'critical',true],
  [{...base,hazards:['possible_live_wire']},'critical',true],
  [{...base,category:'unknown',suggestedSeverity:'low'},'high',false],
  [base,'medium',false],
  [{...base,category:'garbage',dangerToLife:true},'critical',true],
 ];
 for(const [value,severity,emergency] of cases){const decision=decideTriage(value);assert.equal(decision.severity,severity);assert.equal(decision.emergency,emergency);}
 assert.equal(unclassifiedTriage('Provider unavailable').severity,'high');
});

