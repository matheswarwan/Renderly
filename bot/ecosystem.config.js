module.exports = {
  apps: [
    {
      name: 'renderly-bot',
      script: 'src/imapPoller.js',
      cwd: __dirname,
      watch: false,
      env_file: '.env',
      restart_delay: 5000,
      max_restarts: 10,
      exp_backoff_restart_delay: 100,
      log_file: '/var/log/renderly-bot-combined.log',
      out_file: '/var/log/renderly-bot.log',
      error_file: '/var/log/renderly-bot-error.log',
      time: true,
      autorestart: true,
      instances: 1,
    },
  ],
}
