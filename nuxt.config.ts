export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  telemetry: false,
  devtools: { enabled: false },
  css: ['~/assets/css/main.css'],
  devServer: {
    host: process.env.HOST || '127.0.0.1',
    port: Number(process.env.PORT || 3000),
  },
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      title: 'Hack The Skill: Local Security Workbench',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: 'Local single-user Docker cybersecurity practice workbench.' },
      ],
    },
  },
  typescript: {
    strict: true,
    typeCheck: false,
  },
})
