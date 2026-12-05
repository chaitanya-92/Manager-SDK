import React from 'react';
import * as Select from '@radix-ui/react-select';
import {Check, ChevronDown, ChevronUp} from 'lucide-react';

export function SelectField({id, label, value, onChange, options, icon: Icon, disabled=false, placeholder='Select an option'}) {
  return (
    <Select.Root value={value} onValueChange={onChange} disabled={disabled}>
      <Select.Trigger id={id} className="framework-trigger sdk-select-trigger" aria-label={label}>
        {Icon && <Icon size={16} aria-hidden="true" className="sdk-select-leading"/>}
        <span className="sdk-select-value"><Select.Value placeholder={placeholder}/></span>
        <Select.Icon className="sdk-select-chevron"><ChevronDown size={15} aria-hidden="true"/></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className="framework-menu sdk-select-menu" position="popper" sideOffset={6} collisionPadding={12}>
          <Select.ScrollUpButton className="select-scroll"><ChevronUp size={15}/></Select.ScrollUpButton>
          <Select.Viewport className="sdk-select-viewport">
            {options.map(option => (
              <Select.Item key={option.id} value={option.id} disabled={option.disabled} className="framework-option sdk-select-option">
                <div className="sdk-select-option-copy">
                  <Select.ItemText>{option.name}</Select.ItemText>
                  {option.description && <small>{option.description}</small>}
                </div>
                <span className="sdk-select-indicator"><Select.ItemIndicator><Check size={16}/></Select.ItemIndicator></span>
              </Select.Item>
            ))}
          </Select.Viewport>
          <Select.ScrollDownButton className="select-scroll"><ChevronDown size={15}/></Select.ScrollDownButton>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
