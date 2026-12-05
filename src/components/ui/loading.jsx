import React from 'react';
import AnimatedContent from '../../AnimatedContent.jsx';

export function Loading({ label = 'Loading' }) {
  return <span className="sdk-loading" role="status"><span className="sdk-loading-dots" aria-hidden="true"><i/><i/><i/></span><AnimatedContent trigger="mount" distance={3} duration={0.2}>{label}</AnimatedContent></span>;
}
