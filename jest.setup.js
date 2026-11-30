/* global jest */
// Configuração comum dos testes do app (projeto "app" do Jest).
require('react-native-reanimated').setUpTests();
// Gesture Handler: módulo nativo de mentira (o oficial da biblioteca) para os gestos renderizarem no Jest.
require('react-native-gesture-handler/jestSetup');
// O gesture-handler agenda a instalação do runtime de UI num microtask e chama getUIRuntimeHolder,
// que no Jest (implementação web do worklets) lança erro depois do teste. Aqui ele só devolve um objeto vazio.
jest.mock('react-native-worklets', () => ({
  ...jest.requireActual('react-native-worklets'),
  getUIRuntimeHolder: () => ({}),
}));

// Linha deslizável: nos testes, só o conteúdo (o Gesture Handler tenta ligar o runtime de UI nativo,
// que não existe no Jest). O gesto em si é testado no aparelho e nos testes de ponta a ponta.
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const React = require('react');
  const Swipeable = React.forwardRef(function Swipeable({ children }, _ref) {
    return children;
  });
  return { __esModule: true, default: Swipeable, SwipeDirection: { LEFT: 'left', RIGHT: 'right' } };
});
