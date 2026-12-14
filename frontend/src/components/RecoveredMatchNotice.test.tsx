import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { RecoveredMatchNotice } from './RecoveredMatchNotice';

describe('RecoveredMatchNotice', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
  });

  it('U01 U02 shows the recovered match and a visible resume action', () => {
    const onResume = jest.fn();
    act(() => {
      ReactDOM.render(
        <RecoveredMatchNotice
          open
          title="Partida recuperada"
          message="Continua exactamente onde ficaste."
          actionLabel="Retomar partida"
          onResume={onResume}
        />,
        container
      );
    });
    const dialog = container.querySelector('[data-testid="recovered-match"]');
    const button = container.querySelector('[data-testid="resume-match"]');
    expect(dialog?.textContent).toContain('Partida recuperada');
    expect(dialog?.textContent).toContain('Continua exactamente onde ficaste.');
    expect(button?.textContent).toBe('Retomar partida');
    expect(container.textContent).not.toContain('Partida noutro separador');
    act(() => {
      if (button instanceof HTMLButtonElement) button.click();
    });
    expect(onResume).toHaveBeenCalledTimes(1);
  });
});
