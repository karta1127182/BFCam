const {withInfoPlist} = require('expo/config-plugins');

module.exports = function withIOSLandscape(config) {
  return withInfoPlist(config, mod => {
    mod.modResults.UISupportedInterfaceOrientations = [
      'UIInterfaceOrientationPortrait',
      'UIInterfaceOrientationPortraitUpsideDown',
      'UIInterfaceOrientationLandscapeLeft',
      'UIInterfaceOrientationLandscapeRight',
    ];
    return mod;
  });
};
