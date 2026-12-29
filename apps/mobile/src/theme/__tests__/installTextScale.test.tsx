/**
 * Renders the Text the app imports. The setting once did nothing on phones: the hook relied on
 * `Text.render`, which React Native had removed, and nothing noticed.
 */
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { useTextSizeStore } from '../../stores/textSizeStore';
import { installTextScale } from '../installTextScale';

installTextScale();

const host = (tree: any) => tree.toJSON();
const sizeOf = (tree: renderer.ReactTestRenderer) => StyleSheet.flatten(host(tree).props.style).fontSize;

function mount(el: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(el);
  });
  return tree;
}

afterEach(() => act(() => useTextSizeStore.setState({ level: 'default' })));

describe('installTextScale', () => {
  it('resizes a Text already on screen when the setting changes, and back', () => {
    const tree = mount(<Text style={{ fontSize: 10 }}>a</Text>);
    expect(sizeOf(tree)).toBe(10);
    act(() => useTextSizeStore.setState({ level: 'xlarge' }));
    expect(sizeOf(tree)).toBe(13);
    act(() => useTextSizeStore.setState({ level: 'default' }));
    expect(sizeOf(tree)).toBe(10);
  });

  it('leaves icon glyphs alone', () => {
    act(() => useTextSizeStore.setState({ level: 'xlarge' }));
    expect(sizeOf(mount(<Text allowFontScaling={false} style={{ fontSize: 10 }}>x</Text>))).toBe(10);
  });
});
