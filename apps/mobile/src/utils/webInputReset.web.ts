/**
 * A browser `<input>` has an automatic minimum width (about 20 characters), so a `flex: 1` field in
 * a row does not shrink on a phone and pushes whatever stands next to it out of the card.
 * react-native-web resets this for `View` but not for `TextInput`. An element selector is weaker
 * than the class rules react-native-web writes, so a field's own `minWidth` still wins.
 */
const STYLE_ID = 'web-input-reset';

if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = 'input,textarea{min-width:0}';
  document.head.appendChild(style);
}

export {};
