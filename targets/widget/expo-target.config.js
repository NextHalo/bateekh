// The bateekh home screen and lock screen widget: the pal's words through the day, and the
// Prophet's dua for rain when it rains where you are (Apple WeatherKit).
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'widget',
  name: 'BateekhWidget',
  displayName: 'bateekh',
  bundleIdentifier: '.widget',
  deploymentTarget: '17.0',
  frameworks: ['SwiftUI', 'WidgetKit', 'WeatherKit', 'CoreLocation'],
  colors: {
    $widgetBackground: '#FFF6EA',
    $accent: '#5DB862',
  },
  images: {
    palHappy: '../../assets/widget/pal-happy.png',
    palExcited: '../../assets/widget/pal-excited.png',
    palThinking: '../../assets/widget/pal-thinking.png',
    palSleepy: '../../assets/widget/pal-sleepy.png',
  },
  entitlements: {
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
    'com.apple.developer.weatherkit': true,
  },
});
