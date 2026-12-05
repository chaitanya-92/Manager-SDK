import React from 'react';
import {ShieldCheck} from 'lucide-react';

export default function EngineStatus({job}) {
  const artifactVerified=job?.status==='complete'&&job.report?.apkVerified===true;
  return <section className="panel fields mt-4" aria-label="Engine verification">
    <h2 className="engine-title"><ShieldCheck size={17}/> Engine verification</h2>
    <div className="gate"><span>APK integrity &amp; signature</span><small>{artifactVerified?'Verified by build worker':'Not verified'}</small></div>
    <div className="gate"><span>Kernel engine authorization</span><small>Device test required</small></div>
    <div className="gate"><span>Root management functionality</span><small>Device test required</small></div>
    <p className="engine-note">An APK with custom branding and signing is not automatically trusted by the selected engine. Use the upstream-supported authorization procedure on an owned, compatible device. Package suggestions do not establish authorization.</p>
    {artifactVerified&&<small>Verified artifact: {job.report.name} · {job.report.package}</small>}
  </section>;
}
