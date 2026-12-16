import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({resolve(specifier,context,nextResolve) {
  if (specifier.startsWith('./') && !specifier.endsWith('.ts')) return nextResolve(specifier+'.ts',context);
  return nextResolve(specifier,context);
}});
const { finalCategory, imageMime, intakeTriage, parseSubmission } = await import('../../src/lib/civic/intake.ts');

const fields={category:'pothole',description:'Road damage',language:'en',wardId:'11111111-1111-4111-8111-111111111111',latitude:'22.58',longitude:'88.36',accuracyM:'20',clientRequestId:'22222222-2222-4222-8222-222222222222',captureMethod:'camera',consentAccepted:'true'};
test('intake rejects invalid coordinates and accepts explicit ward and GPS',()=>{
  assert.equal(parseSubmission(fields)?.wardId,fields.wardId);
  assert.equal(parseSubmission({...fields,latitude:'NaN'}),null);
  assert.equal(parseSubmission({...fields,wardId:'bad'}),null);
  assert.equal(parseSubmission({...fields,description:''}),null);
  assert.equal(parseSubmission({...fields,consentAccepted:'false'}),null);
});
test('image signatures are checked independently of declared MIME',()=>{
  assert.equal(imageMime(new Uint8Array([0xff,0xd8,0xff])),'image/jpeg');
  assert.equal(imageMime(new Uint8Array([1,2,3])),null);
});
test('provider failure goes to manual review and conservative high severity',()=>{
  const failed=intakeTriage(null,false);
  assert.equal(failed.valid,false);assert.equal(failed.decision.severity,'high');assert.equal(failed.decision.needsReview,true);
  assert.equal(finalCategory('pothole',failed.category),'pothole');
});
test('validated emergency overrides low and maps SQL category',()=>{
  const classified={category:'electrical_hazard',suggestedSeverity:'low',hazards:['possible_live_wire'],dangerToLife:false,confidence:0.5,reasons:['Possible exposed wire'],needsReview:true};
  const result=intakeTriage(classified,true);
  assert.equal(result.decision.severity,'critical');assert.equal(result.decision.emergency,true);
  assert.equal(finalCategory('other',result.category),'electrical');
});
