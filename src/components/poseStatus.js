/**
 * Texto e estado do indicador de pose, compartilhado entre a barra de ações
 * (desktop/teclado) e os controles de toque (celular/tablet).
 */
export function getPoseStatus(pose, { touch = false } = {}) {
  const cameraOn = pose?.status === 'ready';
  if (!cameraOn) {
    return touch
      ? { state: 'touch', text: 'Toque nos botões para jogar' }
      : { state: 'keyboard', text: 'Modo teclado — use as teclas indicadas' };
  }
  if (!pose.detected) {
    return {
      state: 'wait',
      text: touch
        ? 'Câmera ligada — posicione-se de frente'
        : 'Posicione-se de frente para a câmera',
    };
  }
  if (!pose.calibrated) {
    return { state: 'wait', text: 'Fique no centro para calibrar sua posição…' };
  }
  return {
    state: 'ok',
    text: touch
      ? 'Pose ativa — mova o corpo ou use os botões!'
      : 'Pose ativa — mova o corpo para jogar!',
  };
}
