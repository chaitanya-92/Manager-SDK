import React from 'react';
import {CheckCircle2, CircleAlert, RefreshCw} from 'lucide-react';
import {Button} from './ui/button.jsx';
export default function WorkerDiagnostics({worker,framework,onRefresh}) {
 const checks=worker?.frameworks?.[framework]?.checks||[];
 return <section className="panel fields mt-4" aria-label="Build worker diagnostics">
   <div className="release-head"><h2>Build worker diagnostics</h2><Button variant="outline" size="sm" onClick={onRefresh}><RefreshCw size={14}/> Refresh</Button></div>
   {!checks.length&&<p>{worker?.reason||'Worker status unavailable. Check the backend connection.'}</p>}
   {checks.map(check=><div className="gate" key={check.id}><span>{check.ok?<CheckCircle2 size={15} color="#a2e4bf"/>:<CircleAlert size={15} color="#f59a9a"/>} {check.label}</span><small>{check.ok?'Present':'Missing'}</small></div>)}
   {worker?.execution?.diagnosticJobsConfigured&&<div className="fields">
    <div className="gate"><span>On-demand execution</span><small>CircleCI configured</small></div>
    <div className="gate"><span>Custom manager jobs</span><small>Not enabled</small></div>
    <small>Diagnostic jobs run without a permanent worker. Complete manager compilation is not available through this runner.</small>
   </div>}
   <small>Prerequisite checks only. They do not certify compilation or device authorization.</small>
 </section>;
}
