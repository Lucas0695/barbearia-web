export default {
  '/api': {
    target: 'http://127.0.0.1:8080',
    rewrite: (caminho) => caminho.replace(/^\/api/, ''),
    configure: (proxy) => {
      // O IP do notebook muda e nao esta no CORS do backend. Aqui a chamada sai do proprio
      // notebook, entao a origem do navegador nao precisa ir junto.
      proxy.on('proxyReq', (requisicao) => requisicao.removeHeader('origin'));
    },
  },
};
