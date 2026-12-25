// The live side of a shared case (share.js): one room per share, a Durable Object that passes on what each person in it
// is doing (pointer, selection, the changes not saved yet) to the others, and says when there is a new chat message. It
// stores nothing: plans are saved through /api/sync as always, messages by share.js, and without the room the app still shows others' changes a little later.
//
// share.js lets only people of the case in and says who they are, so nobody can pass for someone else.

const MAX_MESSAGE = 300 * 1000;
const MAX_PEOPLE = 60;

export class CaseRoom {
  constructor(ctx) {
    this.ctx = ctx;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  others(not) { return this.ctx.getWebSockets().filter((ws) => ws !== not && ws.readyState === WebSocket.OPEN); }

  tell(not, message) {
    const text = JSON.stringify(message);
    for (const ws of this.others(not)) try { ws.send(text); } catch { /* just gone */ }
  }

  async fetch(request) {
    const url = new URL(request.url), email = url.searchParams.get('email');
    if (url.pathname === '/out') { // someone was taken out, or (without email) the case is no longer shared
      for (const ws of email ? this.ctx.getWebSockets(email) : this.ctx.getWebSockets()) ws.close(4001, 'Not shared any more');
      return new Response('ok');
    }
    if (url.pathname === '/chat') { this.tell(null, { t: 'chat' }); return new Response('ok'); }
    const here = this.others(null);
    if (here.length >= MAX_PEOPLE) return new Response('Full', { status: 503 });
    const [client, server] = Object.values(new WebSocketPair());
    const id = crypto.randomUUID();
    this.ctx.acceptWebSocket(server, [email]);
    server.serializeAttachment({ id, email });
    server.send(JSON.stringify({ t: 'people', people: here.map((ws) => ws.deserializeAttachment()) }));
    this.tell(server, { t: 'join', id, email });
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, text) {
    if (typeof text !== 'string' || text.length > MAX_MESSAGE) return;
    let m;
    try { m = JSON.parse(text); } catch { return; }
    this.tell(ws, { t: 'say', id: ws.deserializeAttachment().id, m });
  }

  webSocketClose(ws) { this.gone(ws); }
  webSocketError(ws) { this.gone(ws); }
  gone(ws) {
    try { ws.close(); } catch { /* closed already */ }
    this.tell(ws, { t: 'leave', id: ws.deserializeAttachment().id });
  }
}
