const { join } = require('node:path')

const root = __dirname

module.exports = {
  apps: [{
    name: 'nco-dashboard',
    script: join(root, 'server.cjs'),
    cwd: root,
    interpreter: process.execPath,
    instances: 1,
    exec_mode: 'fork',
    autorestart: true,
    watch: false,
    max_restarts: 10,
    restart_delay: 3000,
    env: {
      NODE_ENV: 'production',
      NCO_DASHBOARD_ROOT: join(root, 'dist'),
      NCO_DASHBOARD_HOST: '127.0.0.1',
      NCO_DASHBOARD_PORT: '5173',
    },
  }],
}
