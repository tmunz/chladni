module.exports = {
  roots: ['./src'],
  testRegex: 'spec\\.(j|t)sx?$',
  // the cleanup watches every access to a global: with as much Math as here the tests take twice as long
  testEnvironmentOptions: { globalsCleanup: 'off' },
};
