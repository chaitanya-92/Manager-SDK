import test from 'node:test';
import assert from 'node:assert/strict';
import {suggestPackage,updateBranding,logoPresets} from '../src/branding.mjs';
import {validate} from '../src/model.mjs';

const config={framework:'kernelsu',name:'',package:'',commit:'a'.repeat(40),logo:null};
test('name suggestions are valid Android IDs and do not impersonate upstream',()=>{
 assert.equal(suggestPackage('Nova Manager'),'com.rootlab.novamanager');
 assert.equal(suggestPackage('123 Nova'),'com.rootlab.app123nova');
 assert.equal(suggestPackage('Café!'),'com.rootlab.cafe');
 assert.equal(suggestPackage('!!!'),'');
 assert.deepEqual(validate({...config,name:'Nova',package:suggestPackage('Nova')}),[]);
});
test('automatic names follow edits while manually entered IDs are retained',()=>{
 const first=updateBranding(config,'name','Nova');
 assert.equal(first.package,'com.rootlab.nova');
 assert.equal(updateBranding(first,'name','Orion').package,'com.rootlab.orion');
 assert.equal(updateBranding({...first,package:'org.example.manager'},'name','Orion').package,'org.example.manager');
});
test('existing fixed-package adapter restriction is preserved',()=>{
 const next=updateBranding({...config,name:'Nova'},'framework','next');
 assert.equal(next.package,'com.rifsxd.ksunext');
 assert.equal(updateBranding(next,'package','com.example.other').package,next.package);
 assert.equal(updateBranding(next,'framework','kernelsu').package,'com.rootlab.nova');
});
test('six distinct default logos',()=>{
 assert.equal(logoPresets.length,6);
 assert.equal(new Set(logoPresets.map(x=>x.id)).size,6);
 assert.equal(new Set(logoPresets.map(x=>x.path)).size,6);
});
