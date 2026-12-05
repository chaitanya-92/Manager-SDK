import React from 'react';
import { ExternalLink, GitFork } from 'lucide-react';
import { forks, frameworks } from '../forks.mjs';
import AnimatedContent from '../AnimatedContent.jsx';
import { Button } from './ui/button.jsx';

export default function ForkLibrary({ selected, onSelect, onRelease }) {
  return <AnimatedContent trigger="mount" distance={6} duration={0.25} stagger={0.06} className="fork-grid">
    {forks.map(fork => <article className={'panel fork-card '+(selected===fork.id?'fork-selected':'')} key={fork.id}>
      <div className="fork-card-heading"><GitFork size={22}/><span className="fork-tag">{fork.customBuild?'Adapter unverified':'Adapter unavailable'}</span></div>
      <h2>{fork.name}</h2><p>{fork.description}</p>
      <small>{fork.repository}</small><small>Native build and device functionality: unverified</small>
      <div className="fork-actions"><Button size="sm" onClick={()=>onSelect(fork.id)}>Configure</Button><Button size="sm" variant="outline" onClick={()=>onRelease(fork.id)}>Releases</Button><Button asChild size="icon" variant="ghost"><a href={frameworks[fork.id]} target="_blank" rel="noreferrer" aria-label={'Open '+fork.name+' source'}><ExternalLink size={14}/></a></Button></div>
    </article>)}
  </AnimatedContent>;
}
