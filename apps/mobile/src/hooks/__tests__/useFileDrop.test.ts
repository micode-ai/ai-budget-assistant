import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { useFileDrop } from '../useFileDrop';

type Listener = (e: unknown) => void;

function fakeNode() {
  const listeners = new Map<string, Listener>();
  return {
    addEventListener: (type: string, fn: Listener) => listeners.set(type, fn),
    removeEventListener: (type: string) => listeners.delete(type),
    contains: () => false,
    fire(type: string, files: unknown[] = [{}], types = ['Files']) {
      const event = { preventDefault: jest.fn(), relatedTarget: null, dataTransfer: { types, files, dropEffect: 'copy' } };
      act(() => listeners.get(type)?.(event));
      return event;
    },
    listeners,
  };
}

function mount(options: Parameters<typeof useFileDrop>[0]) {
  const result = {} as ReturnType<typeof useFileDrop>;
  function Probe() {
    Object.assign(result, useFileDrop(options));
    return null;
  }
  const node = fakeNode();
  act(() => {
    TestRenderer.create(React.createElement(Probe));
  });
  act(() => result.dropRef(node));
  return { node, result };
}

describe('useFileDrop', () => {
  it('shows the drag and hands over the dropped files', () => {
    const onFiles = jest.fn();
    const { node, result } = mount({ onFiles });
    node.fire('dragover');
    expect(result.dragOver).toBe(true);
    const event = node.fire('drop', ['a', 'b']);
    expect(event.preventDefault).toHaveBeenCalled();
    expect(onFiles).toHaveBeenCalledWith(['a', 'b']);
    expect(result.dragOver).toBe(false);
  });

  it('leaves a drag without files alone', () => {
    const { node, result } = mount({ onFiles: jest.fn() });
    const event = node.fire('dragover', [], ['text/plain']);
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(result.dragOver).toBe(false);
  });

  it('blocked: cancels the browser default and refuses the files', () => {
    const onFiles = jest.fn();
    const { node, result } = mount({ onFiles, blocked: true });
    const over = node.fire('dragover');
    expect(over.preventDefault).toHaveBeenCalled();
    expect(over.dataTransfer.dropEffect).toBe('none');
    expect(result.dragOver).toBe(false);
    node.fire('drop');
    expect(onFiles).not.toHaveBeenCalled();
  });

  it('disabled: adds no listeners', () => {
    const { node } = mount({ onFiles: jest.fn(), enabled: false });
    expect(node.listeners.size).toBe(0);
  });
});
