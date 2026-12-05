import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { Button } from './button.jsx';

export function ConfirmDialog({ trigger, title, description, action, onConfirm, disabled }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="sdk-dialog-overlay" />
        <Dialog.Content className="sdk-dialog-content">
          <Dialog.Title className="sdk-dialog-title">{title}</Dialog.Title>
          <Dialog.Description className="sdk-dialog-description">{description}</Dialog.Description>
          <Dialog.Close asChild><Button variant="ghost" size="icon" className="sdk-dialog-close" aria-label="Close"><X size={16}/></Button></Dialog.Close>
          <div className="sdk-dialog-actions">
            <Dialog.Close asChild><Button variant="outline">Cancel</Button></Dialog.Close>
            <Dialog.Close asChild><Button disabled={disabled} onClick={onConfirm}>{action}</Button></Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
