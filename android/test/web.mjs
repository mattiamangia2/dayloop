// Runs JavaScript in the page of the debug app: node web.mjs "expression"
const page = (await (await fetch('http://localhost:9333/json')).json()).find((p) => p.type === 'page')
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((ok, no) => ((ws.onopen = ok), (ws.onerror = no)))
ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: process.argv[2], returnByValue: true } }))
const { result } = JSON.parse(await new Promise((ok) => (ws.onmessage = (m) => ok(m.data))))
ws.close()
if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description)
console.log(JSON.stringify(result.result.value ?? null))
