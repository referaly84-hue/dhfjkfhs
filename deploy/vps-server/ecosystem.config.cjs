module.exports = {
  apps: [
    {
      name: "virt-rpl",
      script: "./server.js",
      node_args: "--max-old-space-size=2048",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "1800M",
      env: {
        NODE_ENV: "production",
        PORT: 3000
      }
    }
  ]
};
