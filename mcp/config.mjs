// Print a local stdio configuration; do not change the user's MCP clients.
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const record=process.argv[2]==='--record'&&process.argv[3]?['--record',resolve(process.argv[3])]:[];
const config={mcpServers:{'paperverse-print-planner':{
  command:process.execPath,
  args:[fileURLToPath(new URL('./server.mjs', import.meta.url)),...record]
}}};
console.log(JSON.stringify(config,null,2));
