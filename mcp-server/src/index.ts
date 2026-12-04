// Zagon strežnika MCP "delavnica" prek stdio (zažene ga Claude Code iz .mcp.json).
// Poverilnice in URL backenda so v okoljskih spremenljivkah (ali v mcp-server/.env, ki ni v gitu).
// Na stdout gre samo protokol MCP, zato sporočila za človeka gredo na stderr.
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { DelavnicaApi, nastavitveIzOkolja } from './api.ts';
import { ustvariStreznik } from './streznik.ts';

const nastavitve = nastavitveIzOkolja();
const streznik = ustvariStreznik(new DelavnicaApi(nastavitve));
await streznik.connect(new StdioServerTransport());
console.error(`Strežnik MCP delavnica teče (stdio), backend: ${nastavitve.apiUrl}`);
