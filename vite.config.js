import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Hosts externos permitidos (túneis, proxy reverso etc.). O "." inicial libera
// o domínio e qualquer subdomínio. Os domínios do ngrok estão incluídos porque
// o endereço gratuito muda a cada sessão (ex.: xyz.ngrok-free.dev).
// Para usar outro túnel (Cloudflare Tunnel, localtunnel...), acrescente o
// domínio aqui — ou passe ALLOWED_HOSTS="meu.dominio.com,outro.com" no ambiente.
const ngrokHosts = ['.ngrok-free.dev', '.ngrok-free.app', '.ngrok.app', '.ngrok.dev', '.ngrok.io'];
const extraHosts = (process.env.ALLOWED_HOSTS || '')
  .split(',')
  .map((host) => host.trim())
  .filter(Boolean);
const allowedHosts = [...ngrokHosts, ...extraHosts];

// base './' permite servir o build a partir de qualquer subpasta (ex.: GitHub Pages)
export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    host: true,
    port: 5173,
    allowedHosts,
  },
  preview: {
    host: true,
    port: 4173,
    allowedHosts,
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2500,
  },
});
