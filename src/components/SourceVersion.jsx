import React, {useEffect, useRef, useState} from 'react';
import {approvedVersions, isCommit, resolveLatestSource, sourceApproved} from '../source-versions.mjs';
import {Button} from './ui/button.jsx';
import {Loading} from './ui/loading.jsx';

export default function SourceVersion({framework, commit, approved, workerKnown, onChange}) {
  const [advanced, setAdvanced] = useState(false);
  const [state, setState] = useState({busy:false, error:'', tag:''});
  const [refresh, setRefresh] = useState(0);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const choices = approvedVersions(framework, approved);
  const preferred = choices[0] || '';
  useEffect(() => {
    setState({busy:false,error:'',tag:''});
    setAdvanced(false);
  }, [framework]);
  useEffect(() => {
    if (!workerKnown || advanced || commit) return;
    if (preferred) {
      onChangeRef.current(preferred);
      return;
    }
    const controller = new AbortController();
    setState({busy:true,error:'',tag:''});
    resolveLatestSource(framework, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setState({busy:false,error:'',tag:result.tag});
      onChangeRef.current(result.commit);
    }).catch(error => {
      if (!controller.signal.aborted) setState({busy:false,error:error.message,tag:''});
    });
    return () => controller.abort();
  }, [framework, commit, preferred, workerKnown, advanced, refresh]);
  const approvedCommit = sourceApproved(framework, commit, approved);
  return <div className="source-version">
    <div className="source-version-title"><label htmlFor={advanced?'source-commit':'source-choice'}>Source version</label><Button variant="ghost" size="sm" onClick={()=>setAdvanced(v=>!v)}>{advanced?'Simple':'Advanced'}</Button></div>
    {advanced ? <input id="source-commit" className="input w-full mono" value={commit} onChange={e=>onChange(e.target.value)} placeholder="Exact commit SHA"/> : choices.length ? <select id="source-choice" className="input w-full" value={choices.includes(commit)?commit:''} onChange={e=>onChange(e.target.value)}>{!choices.includes(commit)&&<option value="">Select approved version</option>}{choices.map((sha,i)=><option key={sha} value={sha}>{i===0?'Preferred reviewed version':'Reviewed version '+(i+1)} · {sha.slice(0,9)}</option>)}</select> : <div id="source-choice" className="source-summary" aria-live="polite">{state.busy||!workerKnown?<Loading label="Resolving source"/>:isCommit(commit)?<span>{state.tag?'Release '+state.tag:'Pinned source'} · <code>{commit.slice(0,9)}</code></span>:<span>Source not resolved</span>}</div>}
    {state.error && !commit && <small role="alert">{state.error}</small>}
    <small>{approvedCommit?'Reviewed by the workspace owner. Native/device tests are separate.':'Not approved for compilation. You can still prepare a project manifest.'}</small>
    {!advanced && !choices.length && <Button variant="outline" size="sm" disabled={state.busy} onClick={()=>{onChange('');setRefresh(v=>v+1);}}>Refresh upstream version</Button>}
  </div>;
}
