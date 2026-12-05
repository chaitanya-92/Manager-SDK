import React from 'react';
import {Cpu} from 'lucide-react';
import {forks} from '../forks.mjs';
import {SelectField} from './ui/select.jsx';

export default function FrameworkSelect({value,onChange}) {
  return <SelectField id="framework" label="Framework" value={value} onChange={onChange} options={forks} icon={Cpu}/>;
}
