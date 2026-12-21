import { Server } from "@hocuspocus/server";

const PRESENCE_PREFIX = "assignment-presence:";

const server = new Server({
    port: 1234,

    async onConnect({ documentName }) {
        if (!documentName.startsWith(PRESENCE_PREFIX)) {
            throw new Error(`Unknown document: ${documentName}`);
        }
    },
});

server.listen();