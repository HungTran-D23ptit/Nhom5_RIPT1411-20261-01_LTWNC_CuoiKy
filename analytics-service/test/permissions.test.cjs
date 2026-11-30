const {test}=require('node:test');const assert=require('node:assert/strict');
const {AnalyticsPermissionsService,canReadReport}=require('../dist/common/access/analytics-permissions.service');
const {environmentValidationSchema}=require('../dist/common/config/environment.validation');
const user={id:'u',accountRole:'ADMIN'};
const service=values=>new AnalyticsPermissionsService({get:key=>values[key]});
test('development grants are restricted to fixture project and require explicit mode',async()=>{
 const s=service({ANALYTICS_DEV_MODE:true,NODE_ENV:'development'});
 assert.ok((await s.resolve(user,'demo-analytics')).permissions.includes('report.create'));
 await assert.rejects(()=>s.resolve(user,'real-project'),e=>e.status===403);
 await assert.rejects(()=>service({NODE_ENV:'development'}).resolve(user,'demo-analytics'),e=>e.status===503);
 await assert.rejects(()=>service({ANALYTICS_DEV_MODE:true,NODE_ENV:'production'}).resolve(user,'demo-analytics'),e=>e.status===503);
});
test('production configuration refuses development permission bypass',()=>{
 assert.ok(environmentValidationSchema.validate({NODE_ENV:'production',ANALYTICS_DEV_MODE:true,MONGO_URI:'mongodb://localhost/test'}).error);
});
test('read-all does not automatically permit unpublished reports',()=>{
 assert.equal(canReadReport({permissions:['report.read.all']},'u',{type:'PROJECT',status:'DRAFT'}),false);
 assert.equal(canReadReport({permissions:['report.read.all','report.read.draft']},'u',{type:'PROJECT',status:'DRAFT'}),true);
});


test('permission codes determine access independently of role names', () => {
  for (const role of ['Owner', 'Member', 'Viewer', 'custom-role']) {
    const report = { type: 'PERSONAL', status: 'PUBLISHED', subjectUserId: 'u' };
    assert.equal(canReadReport({ role, permissions: ['report.read.own'] }, 'u', report), true);
    assert.equal(canReadReport({ role, permissions: [] }, 'u', report), false);
    assert.equal(canReadReport({ role, permissions: ['report.read.own'] }, 'someone-else', report), false);
  }
});
