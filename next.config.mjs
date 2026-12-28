export default { poweredByHeader: false,
  headers: async () => [{ source: '/:p*', headers: [{key:'X-Frame-Options',value:'DENY'},{key:'X-Content-Type-Options',value:'nosniff'}] }] };
