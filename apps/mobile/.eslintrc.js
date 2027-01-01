const rawControls = require('./eslint/raw-controls');

module.exports = {
  extends: 'expo',
  rules: {
    'import/no-unresolved': 'off',
    'no-console': ['error', { allow: ['warn', 'error'] }],
    ...rawControls.rules,
  },
  overrides: rawControls.overrides,
};
