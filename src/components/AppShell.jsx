import React, { useState } from 'react';
import { GitBranch, Search, Terminal, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Button } from './ui/button.jsx';

export default function AppShell({ tabs, tab, onNavigate, worker, children }) {
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState(false);
  const visibleTabs = tabs.filter(([title]) => title.toLowerCase().includes(search.trim().toLowerCase()));
  const mode = { render: 'Private cloud workspace', 'gcp-preview': 'Google Cloud preview', cloud: 'Cloud workspace' }[worker?.mode] || 'Local workspace';
  return (
    <div className={'shell' + (collapsed ? ' shell-collapsed' : '')} data-theme="sdk">
      <aside className="sidebar">
        <div className="brand"><div className="brand-icon"><Terminal size={19}/></div><div className="brand-copy">Root Lab<small>MANAGER SDK</small></div><Button size="icon" variant="ghost" className="sidebar-toggle" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => {setCollapsed(v => !v);setSearch('');}}>{collapsed ? <PanelLeftOpen size={16}/> : <PanelLeftClose size={16}/>}</Button></div>
        <label className="nav-search"><Search size={15}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search pages" aria-label="Search pages"/></label>
        <div className="nav-label">WORKSPACE</div>
        <nav aria-label="Workspace navigation">
          {visibleTabs.map(([title, Icon]) => <button type="button" key={title} className={'nav '+(tab===title?'active':'')} aria-label={title} title={title} aria-current={tab===title?'page':undefined} onClick={() => onNavigate(title)}><Icon size={17}/><span>{title}</span></button>)}
          {!visibleTabs.length && <small>No matching pages</small>}
        </nav>
        <div className="side-bottom"><span className={'status-dot '+(worker?.ready?'':'offline')}/><span>{mode}</span><small>Root Lab · engineering workspace</small></div>
      </aside>
      <main>
        <header><span><GitBranch size={15}/> main <span className="muted">/</span> {tab}</span><span className="workspace-status"><span className={'status-dot '+(worker?.ready?'':'offline')}/>{worker?.ready?'Manager worker available':worker?.execution?.diagnosticJobsConfigured?'On-demand diagnostics configured':'Worker unavailable'}</span></header>
        <div className="main-scroll">{children}</div>
        <div className="bottom"><span>{mode}</span><span>Device root: unverified</span></div>
      </main>
    </div>
  );
}
