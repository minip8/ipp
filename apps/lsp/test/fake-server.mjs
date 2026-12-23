// A language server that starts normally and then misbehaves as its argument says.
const mode = process.argv[2];
let buffer = '';
const hoard = [];
const send = (m) => {
  const body = JSON.stringify({ jsonrpc: '2.0', ...m });
  process.stdout.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
};
process.stdin.on('data', (d) => {
  buffer += d;
  for (;;) {
    const m = /^Content-Length: (\d+)\r\n\r\n/.exec(buffer);
    if (!m || buffer.length < m[0].length + Number(m[1])) return;
    const message = JSON.parse(buffer.slice(m[0].length, m[0].length + Number(m[1])));
    buffer = buffer.slice(m[0].length + Number(m[1]));
    if (message.method === 'initialize') send({ id: message.id, result: {} });
    else if (message.method === 'textDocument/didOpen') {
      const { uri, version } = message.params.textDocument;
      send({
        method: 'textDocument/publishDiagnostics',
        params: { uri, version, diagnostics: [] },
      });
      if (mode === 'hoard')
        setInterval(() => hoard.push(Buffer.alloc(20 * 1024 * 1024, 1).toString('latin1')), 5);
    } else if (message.id !== undefined && mode === 'nonsense')
      send({ id: message.id, result: { signatures: [null] } });
    else if (message.id !== undefined && mode !== 'hang') send({ id: message.id, result: null });
  }
});
