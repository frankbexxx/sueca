import React from 'react';
import ReactDOM from 'react-dom/client';
import { F42aPrototype } from './F42aPrototype';

/** Dev-only entry. Production builds do not call this module. */
export function mountF42a(root: HTMLElement): void {
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <F42aPrototype />
    </React.StrictMode>
  );
}
