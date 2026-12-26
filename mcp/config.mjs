// Print a local stdio configuration; do not change the user's MCP clients.
import {fileURLToPath} from 'node:url';
const config={mcpServers:{'paperverse-print-planner':{
  command:process.execPath,
  args:[fileURLToPath(new URL('./server.mjs', import.meta.url))]
}}};
console.log(JSON.stringify(config,null,2));
