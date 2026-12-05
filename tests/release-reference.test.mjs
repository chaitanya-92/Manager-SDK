import test from 'node:test';
import assert from 'node:assert/strict';
import {kernelSuReference as reference} from '../src/release-reference.mjs';
test('pinned reference evidence never claims custom distribution or authorization',()=>{
 assert.match(reference.commit,/^[a-f0-9]{40}$/);
 assert.match(reference.sha256,/^[a-f0-9]{64}$/);
 assert.equal(reference.customDistributionVerified,false);
 assert.equal(reference.engineAuthorizationVerified,false);
 assert.equal(new URL(reference.releaseUrl).pathname,'/tiann/KernelSU/releases/tag/'+reference.tag);
 assert.equal(Object.isFrozen(reference),true);
});
