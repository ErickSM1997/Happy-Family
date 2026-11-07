// Configuração do Metro: a padrão do Expo, mais uma condição para a web.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// O PowerSync publica uma versão própria para React Native Web (condição "react-native-web").
config.resolver.unstable_conditionsByPlatform = {
  ...config.resolver.unstable_conditionsByPlatform,
  web: [...(config.resolver.unstable_conditionsByPlatform?.web ?? []), 'react-native-web'],
};

module.exports = config;
